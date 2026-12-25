import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  createCampaign,
  listCampaigns,
  updateCampaignStatus,
} from '@/modules/saas/saas-store';

const createSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  name: z.string().trim().min(2).max(120),
  type: z.enum(['CONTENT', 'PRODUCT', 'AWARENESS', 'SEASONAL', 'ENGAGEMENT']),
  goal: z.string().trim().min(3).max(400),
  audience: z.string().trim().max(200).default('الجمهور المستهدف'),
  channels: z.array(z.enum(['FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'TELEGRAM', 'WHATSAPP'])).min(1),
  status: z.enum(['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'COMPLETED']).default('DRAFT'),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
});

const patchSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  campaignId: z.string().min(1),
  status: z.enum(['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'COMPLETED']),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const campaigns = await listCampaigns(workspaceId);
  return secureJsonResponse({ success: true, campaigns }, { status: 200 }, guard.requestId);
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = createSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'بيانات الحملة غير مكتملة.' }, { status: 400 }, guard.requestId);
  }
  try {
    const { workspaceId, ...rest } = parsed.data;
    const campaign = await createCampaign(workspaceId, 'OWNER', rest);
    return secureJsonResponse({ success: true, campaign }, { status: 201 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر إنشاء الحملة.', 400, guard.requestId);
  }
}

export async function PATCH(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = patchSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'طلب تحديث الحملة غير صالح.' }, { status: 400 }, guard.requestId);
  }
  try {
    const campaign = await updateCampaignStatus(
      parsed.data.workspaceId,
      'OWNER',
      parsed.data.campaignId,
      parsed.data.status
    );
    return secureJsonResponse({ success: true, campaign }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تحديث حالة الحملة.', 400, guard.requestId);
  }
}
