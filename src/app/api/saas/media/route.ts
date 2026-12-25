import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import {
  DEFAULT_WORKSPACE_ID,
  addMediaRecord,
  deleteMediaRecord,
  listMedia,
} from '@/modules/saas/saas-store';

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
]);

const createSchema = z.object({
  workspaceId: z.string().default(DEFAULT_WORKSPACE_ID),
  title: z.string().trim().min(2).max(120),
  folder: z.string().trim().min(1).max(60).default('عام'),
  mediaType: z.enum(['IMAGE', 'VIDEO', 'AUDIO']),
  mimeType: z.string().trim(),
  sizeKb: z.number().int().min(1).max(51200),
  url: z.string().trim().min(1).max(500),
  tags: z.array(z.string().trim().max(30)).max(10).default([]),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;
  const workspaceId = new URL(request.url).searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const items = await listMedia(workspaceId);
  return secureJsonResponse({ success: true, items }, { status: 200 }, guard.requestId);
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const body = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!body.ok) return body.response;
  const parsed = createSchema.safeParse(body.data);
  if (!parsed.success || !ALLOWED_MIMES.has(parsed.data.mimeType)) {
    return secureJsonResponse(
      { success: false, error: 'نوع الملف أو حجمه غير مسموح به أمنياً.' },
      { status: 400 },
      guard.requestId
    );
  }
  try {
    const { workspaceId, ...rest } = parsed.data;
    const item = await addMediaRecord(workspaceId, 'OWNER', rest);
    return secureJsonResponse({ success: true, item }, { status: 201 }, guard.requestId);
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر حفظ ملف الوسائط.', 400, guard.requestId);
  }
}

export async function DELETE(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;
  const url = new URL(request.url);
  const workspaceId = url.searchParams.get('workspaceId') || DEFAULT_WORKSPACE_ID;
  const mediaId = url.searchParams.get('mediaId') || '';
  if (!mediaId) {
    return secureJsonResponse({ success: false, error: 'معرّف الوسائط مطلوب.' }, { status: 400 }, guard.requestId);
  }
  const ok = await deleteMediaRecord(workspaceId, 'OWNER', mediaId);
  return secureJsonResponse({ success: ok }, { status: 200 }, guard.requestId);
}
