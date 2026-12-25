import { z } from 'zod';
import { guardApiRequest, parseJsonBodySafe, secureJsonResponse } from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  listNotifications,
  markNotificationsRead,
} from '@/modules/saas/saas-store';

const patchSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  notificationId: z.string().optional(),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const notifications = await listNotifications(workspaceId);
  return secureJsonResponse({ success: true, notifications }, { status: 200 }, guard.requestId);
}

export async function PATCH(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = patchSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'طلب غير صالح.' }, { status: 400 }, guard.requestId);
  }
  const notifications = await markNotificationsRead(
    parsed.data.workspaceId,
    parsed.data.notificationId
  );
  return secureJsonResponse({ success: true, notifications }, { status: 200 }, guard.requestId);
}
