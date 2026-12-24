import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  OWNER_SESSION_COOKIE_NAME,
  getCookieFromRequest,
  isOwnerAuthConfigured,
  verifySessionToken,
} from './owner-auth';
import { sanitizeErrorMessage } from './redaction';

const DEFAULT_MAX_BODY_BYTES = 64 * 1024; // 64 KB
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface ApiGuardOptions {
  requireAuth?: boolean;
  requireCsrf?: boolean;
  maxBodyBytes?: number;
}

export interface ApiGuardSuccess {
  ok: true;
  requestId: string;
}

export interface ApiGuardFailure {
  ok: false;
  requestId: string;
  response: NextResponse;
}

export function createRequestId(request?: Request): string {
  const incoming = request?.headers.get('x-request-id')?.trim();
  if (incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming)) {
    return incoming;
  }
  return crypto.randomUUID();
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function secureJsonResponse(
  body: unknown,
  init?: { status?: number; headers?: Record<string, string> },
  requestId?: string
): NextResponse {
  const headers = new Headers(init?.headers);
  headers.set('Cache-Control', 'private, no-store, max-age=0');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (requestId) {
    headers.set('X-Request-Id', requestId);
  }
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers,
  });
}

export function safeErrorJsonResponse(
  error: unknown,
  fallbackMessage: string,
  status = 500,
  requestId?: string
): NextResponse {
  return secureJsonResponse(
    {
      success: false,
      error: sanitizeErrorMessage(error, fallbackMessage),
      requestId,
    },
    { status },
    requestId
  );
}

/**
 * Verifies same-origin Origin/Referer and Sec-Fetch-Site headers for CSRF protection
 * on cookie-authenticated state-changing requests.
 */
export function verifyCsrfOrigin(request: Request): { ok: true } | { ok: false; reason: string } {
  const secFetchSite = request.headers.get('sec-fetch-site')?.toLowerCase();
  if (secFetchSite && secFetchSite === 'cross-site') {
    return { ok: false, reason: 'Cross-site request blocked by Sec-Fetch-Site policy.' };
  }

  const hostHeader =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim();

  const allowedHosts = new Set<string>();
  if (hostHeader) {
    allowedHosts.add(hostHeader.toLowerCase());
  }
  try {
    const reqUrl = new URL(request.url);
    if (reqUrl.host) {
      allowedHosts.add(reqUrl.host.toLowerCase());
    }
  } catch {
    // Ignore malformed request URL
  }
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredAppUrl) {
    try {
      allowedHosts.add(new URL(configuredAppUrl).host.toLowerCase());
    } catch {
      // Ignore malformed env URL
    }
  }

  const origin = request.headers.get('origin')?.trim();
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (!allowedHosts.has(originHost)) {
        return { ok: false, reason: 'Origin header does not match allowed host.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: 'Invalid Origin header.' };
    }
  }

  const referer = request.headers.get('referer')?.trim();
  if (referer) {
    try {
      const refererHost = new URL(referer).host.toLowerCase();
      if (!allowedHosts.has(refererHost)) {
        return { ok: false, reason: 'Referer header does not match allowed host.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: 'Invalid Referer header.' };
    }
  }

  // Require Origin or Referer on browser state-changing requests
  return { ok: false, reason: 'Missing Origin or Referer header for state-changing request.' };
}

/**
 * Enforces owner authentication and CSRF protection on an API Route Handler.
 */
export function guardApiRequest(
  request: Request,
  options: ApiGuardOptions = {}
): ApiGuardSuccess | ApiGuardFailure {
  const requestId = createRequestId(request);
  const requireAuth = options.requireAuth ?? true;
  const requireCsrf = options.requireCsrf ?? STATE_CHANGING_METHODS.has(request.method.toUpperCase());

  if (requireAuth) {
    if (!isOwnerAuthConfigured()) {
      return {
        ok: false,
        requestId,
        response: secureJsonResponse(
          {
            success: false,
            error: 'لم يتم تهيئة مفتاح دخول المالك (OWNER_ACCESS_SECRET) على الخادم.',
            code: 'AUTH_NOT_CONFIGURED',
            requestId,
          },
          { status: 503 },
          requestId
        ),
      };
    }

    const token = getCookieFromRequest(request, OWNER_SESSION_COOKIE_NAME);
    const verification = verifySessionToken(token);
    if (!verification.valid) {
      return {
        ok: false,
        requestId,
        response: secureJsonResponse(
          {
            success: false,
            error: 'غير مصرح. يرجى تسجيل الدخول بحساب المالك أولاً.',
            code: 'UNAUTHORIZED',
            requestId,
          },
          { status: 401 },
          requestId
        ),
      };
    }
  }

  if (requireCsrf && STATE_CHANGING_METHODS.has(request.method.toUpperCase())) {
    const csrfResult = verifyCsrfOrigin(request);
    if (!csrfResult.ok) {
      return {
        ok: false,
        requestId,
        response: secureJsonResponse(
          {
            success: false,
            error: 'تم رفض الطلب بسبب فشل التحقق من المصدر (CSRF/Origin).',
            code: 'CSRF_REJECTED',
            requestId,
          },
          { status: 403 },
          requestId
        ),
      };
    }
  }

  return { ok: true, requestId };
}

/**
 * Parses JSON request body while enforcing Content-Type and maximum payload byte size.
 */
export async function parseJsonBodySafe(
  request: Request,
  maxBytes = DEFAULT_MAX_BODY_BYTES,
  requestId?: string
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      response: secureJsonResponse(
        {
          success: false,
          error: 'نوع المحتوى غير مدعوم. يجب إرسال application/json.',
          code: 'UNSUPPORTED_MEDIA_TYPE',
          requestId,
        },
        { status: 415 },
        requestId
      ),
    };
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredSize = Number(contentLengthHeader);
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      return {
        ok: false,
        response: secureJsonResponse(
          {
            success: false,
            error: 'حجم الطلب يتجاوز الحد المسموح به.',
            code: 'PAYLOAD_TOO_LARGE',
            requestId,
          },
          { status: 413 },
          requestId
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: secureJsonResponse(
        {
          success: false,
          error: 'تعذر قراءة جسم الطلب.',
          code: 'BAD_REQUEST',
          requestId,
        },
        { status: 400 },
        requestId
      ),
    };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return {
      ok: false,
      response: secureJsonResponse(
        {
          success: false,
          error: 'حجم الطلب يتجاوز الحد المسموح به.',
          code: 'PAYLOAD_TOO_LARGE',
          requestId,
        },
        { status: 413 },
        requestId
      ),
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      response: secureJsonResponse(
        {
          success: false,
          error: 'تنسيق JSON غير صالح.',
          code: 'INVALID_JSON',
          requestId,
        },
        { status: 400 },
        requestId
      ),
    };
  }
}
