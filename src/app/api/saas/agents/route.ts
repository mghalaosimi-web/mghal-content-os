import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  listAgents,
  runAgentTask,
  updateAgentConfig,
} from '@/modules/saas/saas-store';

const patchSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  agentId: z.string().min(1),
  enabled: z.boolean().optional(),
  requireHumanApproval: z.boolean().optional(),
});

const runSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  agentId: z.string().min(1),
  taskPrompt: z.string().trim().min(3).max(1000),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const data = await listAgents(workspaceId);
  return secureJsonResponse({ success: true, ...data }, { status: 200 }, guard.requestId);
}

export async function PATCH(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = patchSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'بيانات تهيئة الوكيل غير صالحة.' }, { status: 400 }, guard.requestId);
  }
  try {
    const agent = await updateAgentConfig(parsed.data.workspaceId, 'OWNER', parsed.data.agentId, {
      enabled: parsed.data.enabled,
      requireHumanApproval: parsed.data.requireHumanApproval,
    });
    return secureJsonResponse({ success: true, agent }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تحديث الوكيل.', 400, guard.requestId);
  }
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = runSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'يرجى إدخال وصف المهمة للوكيل.' }, { status: 400 }, guard.requestId);
  }
  try {
    const execution = await runAgentTask(
      parsed.data.workspaceId,
      'OWNER',
      parsed.data.agentId,
      parsed.data.taskPrompt
    );
    return secureJsonResponse({ success: true, execution }, { status: 201 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تشغيل الوكيل (تحقق من التفعيل وحصة الاستهلاك).', 400, guard.requestId);
  }
}
