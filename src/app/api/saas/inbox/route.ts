import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  listConversations,
  replyOrUpdateConversation,
} from '@/modules/saas/saas-store';

const actionSchema = z.discriminatedUnion('type', [
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    conversationId: z.string().min(1),
    type: z.literal('REPLY'),
    body: z.string().trim().min(1).max(2000),
    internalNote: z.boolean().optional(),
    aiSuggested: z.boolean().optional(),
  }),
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    conversationId: z.string().min(1),
    type: z.literal('STATUS'),
    status: z.enum(['OPEN', 'PENDING', 'RESOLVED']),
  }),
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    conversationId: z.string().min(1),
    type: z.literal('ASSIGN'),
    assignedTo: z.string().trim().min(1).max(100),
  }),
  z.object({
    workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
    conversationId: z.string().min(1),
    type: z.literal('TAG'),
    tag: z.string().trim().min(1).max(40),
  }),
]);

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const conversations = await listConversations(workspaceId);
  return secureJsonResponse({ success: true, conversations }, { status: 200 }, guard.requestId);
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const body = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!body.ok) return body.response;

  const parsed = actionSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse({ success: false, error: 'إجراء الصندوق الوارد غير صالح.' }, { status: 400 }, guard.requestId);
  }

  try {
    const data = parsed.data;
    const conversation = await replyOrUpdateConversation(
      data.workspaceId,
      'OWNER',
      data.conversationId,
      data
    );
    return secureJsonResponse({ success: true, conversation }, { status: 200 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تحديث المحادثة.', 400, guard.requestId);
  }
}
