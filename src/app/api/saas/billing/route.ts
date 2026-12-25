import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import { getConfigurablePlans, getPlanByTier } from '@/modules/saas/plans';
import {
  DEFAULT_WORKSPACE_ID,
  getUsageForWorkspace,
  getWorkspaceById,
  requestPlanChange,
} from '@/modules/saas/saas-store';

const changeSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  targetTier: z.enum(['FREE', 'CREATOR', 'BUSINESS', 'AGENCY', 'ENTERPRISE']),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const workspace = await getWorkspaceById(workspaceId);
  const usage = await getUsageForWorkspace(workspace.id);
  const currentPlan = getPlanByTier(workspace.planTier);
  return secureJsonResponse(
    {
      success: true,
      workspace,
      currentPlan,
      usage,
      plans: getConfigurablePlans(),
      invoices: [],
      paymentProviderConfigured: false,
    },
    { status: 200 },
    guard.requestId
  );
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = changeSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'خطة غير صالحة.' }, { status: 400 }, guard.requestId);
  }
  try {
    const result = await requestPlanChange(parsed.data.workspaceId, 'OWNER', parsed.data.targetTier);
    return secureJsonResponse({ success: true, ...result }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر معالجة طلب الخطة.', 400, guard.requestId);
  }
}
