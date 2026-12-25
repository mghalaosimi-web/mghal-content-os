import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { guardApiRequest, secureJsonResponse } from '@/lib/security/api-guard';
import { getOwnerAccessSecret } from '@/lib/security/owner-auth';
import { PlatformTypeEnum } from '@/lib/validation/content.schema';

export const OAUTH_STATE_COOKIE = 'mghal_oauth_state';
const OAUTH_TTL_MS = 10 * 60 * 1000;

interface OAuthStatePayload {
  state: string;
  platform: 'FACEBOOK' | 'INSTAGRAM' | 'TIKTOK';
  codeVerifier?: string;
  exp: number;
}

function getSigningKey(): string {
  return getOwnerAccessSecret() || process.env.ENCRYPTION_KEY || 'mghal-dev-oauth-state-key';
}

export function signOAuthState(payload: OAuthStatePayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(rawCookie: string | undefined): OAuthStatePayload | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function resolveBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ platform: string }> }
) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  const { platform: rawPlatform } = await context.params;
  const normalized = rawPlatform.trim().toUpperCase();
  const parsedPlatform = PlatformTypeEnum.safeParse(normalized);

  if (!parsedPlatform.success) {
    return secureJsonResponse(
      {
        success: false,
        error: 'المنصة غير مدعومة للربط المباشر. المنصات المعتمدة فقط: FACEBOOK, INSTAGRAM, TIKTOK.',
        requestId: guard.requestId,
      },
      { status: 400 },
      guard.requestId
    );
  }

  const platform = parsedPlatform.data;
  const reqUrl = new URL(request.url);
  const mode = reqUrl.searchParams.get('mode') || 'redirect';
  const baseUrl = resolveBaseUrl(request);
  const callbackUrl = `${baseUrl}/api/platforms/oauth/${platform.toLowerCase()}/callback`;

  const state = crypto.randomBytes(24).toString('hex');
  let authorizeUrl = '';
  let codeVerifier: string | undefined;
  let missingEnv: string[] = [];
  let portalUrl = '';

  if (platform === 'FACEBOOK' || platform === 'INSTAGRAM') {
    const appId = process.env.META_APP_ID?.trim();
    const appSecret = process.env.META_APP_SECRET?.trim();
    portalUrl = 'https://developers.facebook.com/apps/';
    if (!appId || !appSecret) {
      missingEnv = [
        ...(!appId ? ['META_APP_ID'] : []),
        ...(!appSecret ? ['META_APP_SECRET'] : []),
      ];
    } else {
      const scopes =
        platform === 'FACEBOOK'
          ? 'pages_show_list,pages_read_engagement,pages_manage_posts'
          : 'instagram_basic,instagram_content_publish,pages_show_list,pages_read_engagement';
      const params = new URLSearchParams({
        client_id: appId,
        redirect_uri: callbackUrl,
        state,
        response_type: 'code',
        scope: scopes,
      });
      authorizeUrl = `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
    }
  } else {
    // TIKTOK
    const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim();
    portalUrl = 'https://developers.tiktok.com/apps/';
    if (!clientKey || !clientSecret) {
      missingEnv = [
        ...(!clientKey ? ['TIKTOK_CLIENT_KEY'] : []),
        ...(!clientSecret ? ['TIKTOK_CLIENT_SECRET'] : []),
      ];
    } else {
      codeVerifier = crypto.randomBytes(32).toString('base64url');
      const codeChallenge = crypto
        .createHash('sha256')
        .update(codeVerifier)
        .digest('base64url');
      const params = new URLSearchParams({
        client_key: clientKey,
        scope: 'user.info.basic,video.publish,video.upload',
        response_type: 'code',
        redirect_uri: callbackUrl,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
      });
      authorizeUrl = `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;
    }
  }

  if (missingEnv.length > 0) {
    if (mode === 'json') {
      return secureJsonResponse(
        {
          success: false,
          code: 'OAUTH_APP_NOT_CONFIGURED',
          platform,
          missingEnv,
          callbackUrl,
          portalUrl,
          error: `لتفعيل الربط المباشر بضغطة واحدة لمنصة ${platform}، أضف (${missingEnv.join(' و ')}) في متغيرات البيئة ثم أضف رابط العودة (Callback URL) في بوابة المطورين.`,
          requestId: guard.requestId,
        },
        { status: 200 },
        guard.requestId
      );
    }
    const fallbackUrl = new URL('/', baseUrl);
    fallbackUrl.searchParams.set('tab', 'accounts');
    fallbackUrl.searchParams.set('oauth_missing', platform);
    return NextResponse.redirect(fallbackUrl);
  }

  const signedState = signOAuthState({
    state,
    platform,
    codeVerifier,
    exp: Date.now() + OAUTH_TTL_MS,
  });

  const response =
    mode === 'json'
      ? secureJsonResponse(
          {
            success: true,
            platform,
            authorizeUrl,
            callbackUrl,
            requestId: guard.requestId,
          },
          { status: 200 },
          guard.requestId
        )
      : NextResponse.redirect(authorizeUrl);

  response.cookies.set(OAUTH_STATE_COOKIE, signedState, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(OAUTH_TTL_MS / 1000),
  });

  return response;
}
