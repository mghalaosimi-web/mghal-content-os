import { z } from 'zod';
import {
  buildSessionCookieHeader,
  createSessionToken,
  isOwnerAuthConfigured,
  verifyOwnerSecret,
} from '@/lib/security/owner-auth';
import {
  createRequestId,
  getClientIp,
  parseJsonBodySafe,
  secureJsonResponse,
  verifyCsrfOrigin,
} from '@/lib/security/api-guard';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { sanitizeReturnPath } from '@/lib/security/url-guard';
import { ContentStorage } from '@/modules/content/storage';

const loginSchema = z.object({
  secret: z.string().min(1, 'مفتاح الدخول مطلوب').max(256),
  returnTo: z.string().max(256).optional(),
});

const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  const requestId = createRequestId(request);

  const csrf = verifyCsrfOrigin(request);
  if (!csrf.ok) {
    return secureJsonResponse(
      {
        success: false,
        error: 'تم رفض طلب تسجيل الدخول بسبب فشل التحقق من المصدر.',
        code: 'CSRF_REJECTED',
        requestId,
      },
      { status: 403 },
      requestId
    );
  }

  if (!isOwnerAuthConfigured()) {
    return secureJsonResponse(
      {
        success: false,
        error: 'لم يتم ضبط مفتاح دخول المالك (OWNER_ACCESS_SECRET) في إعدادات الخادم.',
        code: 'AUTH_NOT_CONFIGURED',
        requestId,
      },
      { status: 503 },
      requestId
    );
  }

  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(`login:${clientIp}`, MAX_LOGIN_ATTEMPTS, LOGIN_WINDOW_MS);
  if (!rateLimit.allowed) {
    return secureJsonResponse(
      {
        success: false,
        error: 'تم تجاوز عدد محاولات تسجيل الدخول المسموحة. حاول لاحقاً.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: rateLimit.retryAfterSeconds,
        requestId,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
      },
      requestId
    );
  }

  const parsedBody = await parseJsonBodySafe(request, 4096, requestId);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = loginSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return secureJsonResponse(
      {
        success: false,
        error: 'بيانات تسجيل الدخول غير صالحة.',
        requestId,
      },
      { status: 400 },
      requestId
    );
  }

  const isValid = verifyOwnerSecret(validated.data.secret);
  if (!isValid) {
    try {
      await ContentStorage.recordAudit({
        action: 'OWNER_LOGIN_FAILED',
        entityType: 'OwnerSession',
        entityId: null,
        status: 'FAILURE',
        errorCode: 'INVALID_SECRET',
        metadata: { requestId },
      });
    } catch {
      // Do not mask auth response if audit storage is unavailable
    }

    return secureJsonResponse(
      {
        success: false,
        error: 'مفتاح الدخول غير صحيح.',
        code: 'INVALID_CREDENTIALS',
        requestId,
      },
      { status: 401 },
      requestId
    );
  }

  const token = createSessionToken();
  const returnTo = sanitizeReturnPath(validated.data.returnTo, '/');

  try {
    await ContentStorage.recordAudit({
      action: 'OWNER_LOGIN_SUCCESS',
      entityType: 'OwnerSession',
      entityId: null,
      status: 'SUCCESS',
      metadata: { requestId },
    });
  } catch {
    // Non-blocking audit log on login
  }

  return secureJsonResponse(
    {
      success: true,
      authenticated: true,
      returnTo,
      requestId,
    },
    {
      status: 200,
      headers: {
        'Set-Cookie': buildSessionCookieHeader(token),
      },
    },
    requestId
  );
}
