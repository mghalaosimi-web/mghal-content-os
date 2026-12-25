import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  inviteTeamMember,
  listTeam,
  mutateTeam,
} from '@/modules/saas/saas-store';
import { ROLE_PERMISSION_MATRIX } from '@/modules/saas/rbac';

const roleEnum = z.enum([
  'OWNER',
  'ADMIN',
  'MANAGER',
  'EDITOR',
  'PUBLISHER',
  'ANALYST',
  'SUPPORT_AGENT',
]);

const inviteSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  email: z.string().trim().email(),
  role: roleEnum,
});

const patchSchema = z.discriminatedUnion('type', [
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    type: z.literal('CHANGE_ROLE'),
    memberId: z.string().min(1),
    role: roleEnum,
  }),
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    type: z.literal('SUSPEND'),
    memberId: z.string().min(1),
  }),
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    type: z.literal('REMOVE'),
    memberId: z.string().min(1),
  }),
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    type: z.literal('REVOKE_INVITE'),
    inviteId: z.string().min(1),
  }),
]);

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const team = await listTeam(workspaceId);
  return secureJsonResponse(
    { success: true, ...team, rolePermissions: ROLE_PERMISSION_MATRIX },
    { status: 200 },
    guard.requestId
  );
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = inviteSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'البريد الإلكتروني أو الدور غير صالح.' }, { status: 400 }, guard.requestId);
  }
  try {
    const { invitation } = await inviteTeamMember(
      parsed.data.workspaceId,
      'OWNER',
      parsed.data.email,
      parsed.data.role
    );
    return secureJsonResponse({ success: true, invitation }, { status: 201 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر إرسال الدعوة.', 400, guard.requestId);
  }
}

export async function PATCH(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = patchSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'إجراء الفريق غير صالح.' }, { status: 400 }, guard.requestId);
  }
  try {
    const ok = await mutateTeam(parsed.data.workspaceId, 'OWNER', parsed.data);
    return secureJsonResponse({ success: ok }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تعديل صلاحيات الفريق.', 400, guard.requestId);
  }
}
