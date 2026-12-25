import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  createWorkflow,
  listWorkflows,
  toggleOrRunWorkflow,
} from '@/modules/saas/saas-store';

const createSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  name: z.string().trim().min(2).max(120),
  trigger: z.string().trim().min(3).max(200),
  condition: z.string().trim().min(2).max(200),
  action: z.string().trim().min(3).max(200),
  maxRunsPerHour: z.number().int().min(1).max(50).optional(),
});

const patchSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  workflowId: z.string().min(1),
  mode: z.enum(['TOGGLE', 'RUN']),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const workflows = await listWorkflows(workspaceId);
  return secureJsonResponse({ success: true, workflows }, { status: 200 }, guard.requestId);
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = createSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'بيانات مسار الأتمتة غير صالحة.' }, { status: 400 }, guard.requestId);
  }
  try {
    const { workspaceId, ...rest } = parsed.data;
    const workflow = await createWorkflow(workspaceId, 'OWNER', rest);
    return secureJsonResponse({ success: true, workflow }, { status: 201 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر إنشاء مسار الأتمتة.', 400, guard.requestId);
  }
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
  try {
    const workflow = await toggleOrRunWorkflow(
      parsed.data.workspaceId,
      'OWNER',
      parsed.data.workflowId,
      parsed.data.mode
    );
    return secureJsonResponse({ success: true, workflow }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تشغيل مسار الأتمتة (تحقق من الحد الساعي أو التفعيل).', 400, guard.requestId);
  }
}
