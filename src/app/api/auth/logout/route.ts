import {
  OWNER_SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  getCookieFromRequest,
  revokeSessionToken,
} from '@/lib/security/owner-auth';
import {
  createRequestId,
  secureJsonResponse,
  verifyCsrfOrigin,
} from '@/lib/security/api-guard';
import { ContentStorage } from '@/modules/content/storage';

export async function POST(request: Request) {
  const requestId = createRequestId(request);

  const csrf = verifyCsrfOrigin(request);
  if (!csrf.ok) {
    return secureJsonResponse(
      {
        success: false,
        error: 'تم رفض طلب تسجيل الخروج بسبب فشل التحقق من المصدر.',
        code: 'CSRF_REJECTED',
        requestId,
      },
      { status: 403 },
      requestId
    );
  }

  const token = getCookieFromRequest(request, OWNER_SESSION_COOKIE_NAME);
  revokeSessionToken(token);

  try {
    await ContentStorage.recordAudit({
      action: 'OWNER_LOGOUT',
      entityType: 'OwnerSession',
      entityId: null,
      status: 'SUCCESS',
      metadata: { requestId },
    });
  } catch {
    // Non-blocking audit log on logout
  }

  return secureJsonResponse(
    {
      success: true,
      authenticated: false,
      requestId,
    },
    {
      status: 200,
      headers: {
        'Set-Cookie': buildClearSessionCookieHeader(),
      },
    },
    requestId
  );
}
