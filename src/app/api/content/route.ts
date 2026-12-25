import { z } from 'zod';
import { ContentStorage } from '@/modules/content/storage';
import { StorageUnavailableError } from '@/lib/db/prisma';
import { ContentStatusEnum, ContentTypeEnum } from '@/lib/validation/content.schema';
import {
  guardApiRequest,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const listQuerySchema = z.object({
  status: ContentStatusEnum.optional(),
  contentType: ContentTypeEnum.optional(),
  search: z.string().trim().max(120).optional(),
});

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const parsedQuery = listQuerySchema.safeParse({
      status: searchParams.get('status') || undefined,
      contentType: searchParams.get('contentType') || undefined,
      search: searchParams.get('search') || undefined,
    });

    if (!parsedQuery.success) {
      return secureJsonResponse(
        {
          success: false,
          error: 'معلمات البحث أو التصفية غير صالحة.',
          requestId: guard.requestId,
        },
        { status: 400 },
        guard.requestId
      );
    }

    const items = await ContentStorage.getAll(parsedQuery.data);

    return secureJsonResponse(
      {
        success: true,
        data: items,
        total: items.length,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل استرجاع قائمة المحتوى.', status, guard.requestId);
  }
}
