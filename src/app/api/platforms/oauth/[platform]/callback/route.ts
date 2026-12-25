import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { guardApiRequest } from '@/lib/security/api-guard';
import { PlatformTypeEnum } from '@/lib/validation/content.schema';
import { PublisherService } from '@/modules/publishing';
import { ContentStorage } from '@/modules/content/storage';
import { OAUTH_STATE_COOKIE, verifyOAuthState } from '../route';

function getCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return undefined;
}

function resolveBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function redirectWithStatus(baseUrl: string, params: Record<string, string>): NextResponse {
  const dest = new URL('/', baseUrl);
  dest.searchParams.set('tab', 'accounts');
  for (const [k, v] of Object.entries(params)) {
    dest.searchParams.set(k, v);
  }
  const res = NextResponse.redirect(dest);
  res.cookies.delete(OAUTH_STATE_COOKIE);
  return res;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ platform: string }> }
) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  const baseUrl = resolveBaseUrl(request);
  const { platform: rawPlatform } = await context.params;
  const parsedPlatform = PlatformTypeEnum.safeParse(rawPlatform.trim().toUpperCase());
  if (!parsedPlatform.success) {
    return redirectWithStatus(baseUrl, { oauth: 'error', reason: 'unsupported_platform' });
  }

  const platform = parsedPlatform.data;
  const url = new URL(request.url);
  const oauthError = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const stateParam = url.searchParams.get('state');

  if (oauthError) {
    return redirectWithStatus(baseUrl, {
      oauth: 'cancelled',
      platform,
      reason: oauthError.slice(0, 64),
    });
  }

  if (!code || !stateParam) {
    return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'missing_code' });
  }

  const rawCookie = getCookieValue(request.headers.get('cookie'), OAUTH_STATE_COOKIE);
  const verified = verifyOAuthState(rawCookie);
  if (!verified || verified.platform !== platform) {
    return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'invalid_state' });
  }

  const a = Buffer.from(verified.state);
  const b = Buffer.from(stateParam);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'state_mismatch' });
  }

  const callbackUrl = `${baseUrl}/api/platforms/oauth/${platform.toLowerCase()}/callback`;

  try {
    if (platform === 'FACEBOOK' || platform === 'INSTAGRAM') {
      const appId = process.env.META_APP_ID?.trim() || '';
      const appSecret = process.env.META_APP_SECRET?.trim() || '';
      if (!appId || !appSecret) {
        return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'missing_app_config' });
      }

      // 1) Exchange authorization code for short-lived user token
      const tokenParams = new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        redirect_uri: callbackUrl,
        code,
      });
      const tokenRes = await fetch(
        `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`,
        { signal: AbortSignal.timeout(15000) }
      );
      const tokenJson = (await tokenRes.json().catch(() => null)) as {
        access_token?: string;
        error?: { message?: string };
      } | null;

      if (!tokenRes.ok || !tokenJson?.access_token) {
        return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'token_exchange_failed' });
      }

      // 2) Upgrade to 60-day long-lived user token when available
      let userToken = tokenJson.access_token;
      const longParams = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: appId,
        client_secret: appSecret,
        fb_exchange_token: userToken,
      });
      const longRes = await fetch(
        `https://graph.facebook.com/v21.0/oauth/access_token?${longParams.toString()}`,
        { signal: AbortSignal.timeout(15000) }
      ).catch(() => null);
      if (longRes?.ok) {
        const longJson = (await longRes.json().catch(() => null)) as { access_token?: string } | null;
        if (longJson?.access_token) userToken = longJson.access_token;
      }

      // 3) Discover Pages and linked Instagram Business account automatically
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&access_token=${encodeURIComponent(userToken)}`,
        { signal: AbortSignal.timeout(15000) }
      );
      const pagesJson = (await pagesRes.json().catch(() => null)) as {
        data?: Array<{
          id: string;
          name: string;
          access_token?: string;
          instagram_business_account?: { id: string; username?: string };
        }>;
      } | null;

      const pages = pagesJson?.data || [];
      if (platform === 'FACEBOOK') {
        const primaryPage = pages[0];
        if (!primaryPage || !primaryPage.access_token) {
          return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'no_facebook_page_found' });
        }
        const saved = await PublisherService.saveAndVerifyCredential({
          platform: 'FACEBOOK',
          accountId: primaryPage.id,
          accountName: primaryPage.name,
          accessToken: primaryPage.access_token,
          appId,
        });
        if (!saved.success) {
          return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'verify_failed' });
        }
      } else {
        const pageWithIg = pages.find((p) => p.instagram_business_account?.id);
        if (!pageWithIg?.instagram_business_account?.id) {
          return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'no_instagram_business_linked' });
        }
        const ig = pageWithIg.instagram_business_account;
        const saved = await PublisherService.saveAndVerifyCredential({
          platform: 'INSTAGRAM',
          accountId: ig.id,
          accountName: ig.username ? `@${ig.username}` : pageWithIg.name,
          accessToken: pageWithIg.access_token || userToken,
          appId,
        });
        if (!saved.success) {
          return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'verify_failed' });
        }
      }
    } else {
      // TIKTOK
      const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim() || '';
      const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim() || '';
      if (!clientKey || !clientSecret || !verified.codeVerifier) {
        return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'missing_app_config' });
      }

      const body = new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: callbackUrl,
        code_verifier: verified.codeVerifier,
      });

      const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(15000),
      });
      const tokenJson = (await tokenRes.json().catch(() => null)) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        open_id?: string;
      } | null;

      if (!tokenRes.ok || !tokenJson?.access_token) {
        return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'token_exchange_failed' });
      }

      const expiresAt =
        typeof tokenJson.expires_in === 'number' && tokenJson.expires_in > 0
          ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
          : undefined;

      const saved = await PublisherService.saveAndVerifyCredential({
        platform: 'TIKTOK',
        accountId: tokenJson.open_id || '',
        accessToken: tokenJson.access_token,
        refreshToken: tokenJson.refresh_token?.trim() || undefined,
        expiresAt,
        appId: clientKey,
      });
      if (!saved.success) {
        return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'verify_failed' });
      }
    }

    await ContentStorage.recordAudit({
      action: 'OAUTH_ACCOUNT_CONNECTED',
      entityType: 'PlatformCredential',
      entityId: platform,
      status: 'SUCCESS',
      metadata: { platform, flow: 'one_click_oauth', requestId: guard.requestId },
    });

    return redirectWithStatus(baseUrl, { oauth: 'success', platform });
  } catch {
    return redirectWithStatus(baseUrl, { oauth: 'error', platform, reason: 'oauth_exchange_exception' });
  }
}
