import { z } from 'zod';
import { guardApiRequest, parseJsonBodySafe, secureJsonResponse } from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  listSessions,
  revokeSession,
} from '@/modules/saas/saas-store';

const revokeSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  sessionId: z.string().min(1),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const sessions = await listSessions(workspaceId);
  return secureJsonResponse({ success: true, sessions }, { status: 200 }, guard.requestId);
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = revokeSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'معرّف الجلسة مطلوب.' }, { status: 400 }, guard.requestId);
  }
  const ok = await revokeSession(parsed.data.workspaceId, 'OWNER', parsed.data.sessionId);
  return secureJsonResponse({ success: ok }, { status: 200 }, guard.requestId);
}
