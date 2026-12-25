import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  createWorkspace,
  deleteWorkspace,
  exportWorkspaceBundle,
  getWorkspaceById,
  getWorkspaces,
  updateWorkspace,
} from '@/modules/saas/saas-store';

const createSchema = z.object({
  name: z.string().trim().min(2).max(100),
  businessName: z.string().trim().max(120).optional(),
  businessCategory: z.string().trim().max(100).optional(),
  persona: z.enum(['CREATOR', 'BUSINESS', 'AGENCY', 'ORGANIZATION']).optional(),
  country: z.string().trim().max(60).optional(),
  timezone: z.string().trim().max(60).optional(),
  language: z.enum(['ar', 'en']).optional(),
});

const patchSchema = z.object({
  workspaceId: z.string().trim().min(1).default(DEFAULT_WORKSPACE_ID),
  name: z.string().trim().min(2).max(100).optional(),
  businessName: z.string().trim().max(120).optional(),
  businessCategory: z.string().trim().max(100).optional(),
  persona: z.enum(['CREATOR', 'BUSINESS', 'AGENCY', 'ORGANIZATION']).optional(),
  country: z.string().trim().max(60).optional(),
  timezone: z.string().trim().max(60).optional(),
  language: z.enum(['ar', 'en']).optional(),
  onboardingStep: z.number().int().min(1).max(7).optional(),
  onboardingCompleted: z.boolean().optional(),
  onboardingChecklist: z
    .object({
      workspaceCreated: z.boolean().optional(),
      brandConfigured: z.boolean().optional(),
      channelsConnected: z.boolean().optional(),
      teamInvited: z.boolean().optional(),
      firstContentCreated: z.boolean().optional(),
    })
    .optional(),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const workspaceId = url.searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const exportMode = url.searchParams.get('export') === '1';

  try {
    if (exportMode) {
      const bundle = await exportWorkspaceBundle(workspaceId, 'OWNER');
      return secureJsonResponse({ success: true, bundle }, { status: 200 }, guard.requestId);
    }
    const workspaces = await getWorkspaces();
    const active = await getWorkspaceById(workspaceId);
    return secureJsonResponse({ success: true, workspaces, active }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تحميل مساحات العمل.', 500, guard.requestId);
  }
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const body = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!body.ok) return body.response;

  const parsed = createSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'بيانات مساحة العمل غير صالحة.' }, { status: 400 }, guard.requestId);
  }

  try {
    const workspace = await createWorkspace(parsed.data);
    return secureJsonResponse({ success: true, workspace }, { status: 201 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر إنشاء مساحة العمل.', 500, guard.requestId);
  }
}

export async function PATCH(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const body = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!body.ok) return body.response;

  const parsed = patchSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'بيانات التحديث غير صالحة.' }, { status: 400 }, guard.requestId);
  }

  try {
    const { workspaceId, onboardingChecklist, ...rest } = parsed.data;
    const current = await getWorkspaceById(workspaceId);
    const mergedChecklist = onboardingChecklist
      ? { ...current.onboardingChecklist, ...onboardingChecklist }
      : undefined;
    const workspace = await updateWorkspace(workspaceId, 'OWNER', {
      ...rest,
      onboardingChecklist: mergedChecklist,
    });
    return secureJsonResponse({ success: true, workspace }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تحديث مساحة العمل.', 500, guard.requestId);
  }
}

export async function DELETE(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const workspaceId = url.searchParams.get('workspaceId') || '';
  if (!workspaceId) {
    return secureJsonResponse({ success: false, error: 'معرّف مساحة العمل مطلوب.' }, { status: 400 }, guard.requestId);
  }

  try {
    const deleted = await deleteWorkspace(workspaceId, 'OWNER');
    return secureJsonResponse({ success: deleted }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'لا يمكن حذف مساحة العمل الوحيدة أو تعذر الحذف.', 400, guard.requestId);
  }
}
