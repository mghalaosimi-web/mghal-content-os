import {
  OWNER_SESSION_COOKIE_NAME,
  getCookieFromRequest,
  isOwnerAuthConfigured,
  verifySessionToken,
} from '@/lib/security/owner-auth';
import { createRequestId, secureJsonResponse } from '@/lib/security/api-guard';

export async function GET(request: Request) {
  const requestId = createRequestId(request);
  const configured = isOwnerAuthConfigured();

  if (!configured) {
    return secureJsonResponse(
      {
        success: true,
        authenticated: false,
        configured: false,
      },
      { status: 200 },
      requestId
    );
  }

  const token = getCookieFromRequest(request, OWNER_SESSION_COOKIE_NAME);
  const verified = verifySessionToken(token);

  return secureJsonResponse(
    {
      success: true,
      authenticated: verified.valid,
      configured: true,
      expiresAt: verified.valid ? new Date(verified.payload.expiresAt * 1000).toISOString() : null,
    },
    { status: 200 },
    requestId
  );
}
