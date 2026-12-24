import { ContentStorage } from '@/modules/content/storage';
import { StorageUnavailableError } from '@/lib/db/prisma';
import {
  guardApiRequest,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get('limit') || '30');
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, Math.floor(rawLimit)), 100) : 30;

    const logs = await ContentStorage.getAuditLogs(limit);
    return secureJsonResponse({ success: true, data: logs }, { status: 200 }, guard.requestId);
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل استرجاع سجل التدقيق.', status, guard.requestId);
  }
}
