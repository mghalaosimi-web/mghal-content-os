import { z } from 'zod';
import { ContentStorage } from '@/modules/content/storage';
import { StorageUnavailableError } from '@/lib/db/prisma';
import { ContentStatusEnum, PlatformTypeEnum } from '@/lib/validation/content.schema';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const idParamSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid content item ID');

const updateActionSchema = z
  .object({
    status: ContentStatusEnum.optional(),
    platformUpdate: z
      .object({
        platform: PlatformTypeEnum,
        caption: z.string().max(5000).optional(),
        hashtags: z.array(z.string().trim().max(60)).max(30).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((val) => val.status !== undefined || val.platformUpdate !== undefined, {
    message: 'At least one update field is required',
  });

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  try {
    const { id } = await params;
    const validId = idParamSchema.safeParse(id);
    if (!validId.success) {
      return secureJsonResponse(
        { success: false, error: 'معرف المحتوى غير صالح.', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    const item = await ContentStorage.getById(validId.data);
    if (!item) {
      return secureJsonResponse(
        { success: false, error: 'Item not found', requestId: guard.requestId },
        { status: 404 },
        guard.requestId
      );
    }

    return secureJsonResponse({ success: true, data: item }, { status: 200 }, guard.requestId);
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل استرجاع عنصر المحتوى.', status, guard.requestId);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const { id } = await params;
    const validId = idParamSchema.safeParse(id);
    if (!validId.success) {
      return secureJsonResponse(
        { success: false, error: 'معرف المحتوى غير صالح.', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    const parsedBody = await parseJsonBodySafe(request, 64 * 1024, guard.requestId);
    if (!parsedBody.ok) return parsedBody.response;

    const validated = updateActionSchema.safeParse(parsedBody.data);
    if (!validated.success) {
      return secureJsonResponse(
        { success: false, error: 'Invalid update body', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    let updatedItem = null;

    if (validated.data.status) {
      updatedItem = await ContentStorage.updateStatus(validId.data, validated.data.status);
    }

    if (validated.data.platformUpdate) {
      const { platform, caption, hashtags } = validated.data.platformUpdate;
      await ContentStorage.updateVariant(validId.data, platform, { caption, hashtags });
      updatedItem = await ContentStorage.getById(validId.data);
    }

    if (!updatedItem) {
      return secureJsonResponse(
        { success: false, error: 'Item not found or update failed', requestId: guard.requestId },
        { status: 404 },
        guard.requestId
      );
    }

    return secureJsonResponse(
      { success: true, data: updatedItem },
      { status: 200 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل تحديث عنصر المحتوى.', status, guard.requestId);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const { id } = await params;
    const validId = idParamSchema.safeParse(id);
    if (!validId.success) {
      return secureJsonResponse(
        { success: false, error: 'معرف المحتوى غير صالح.', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    const success = await ContentStorage.delete(validId.data);
    if (!success) {
      return secureJsonResponse(
        { success: false, error: 'Item not found', requestId: guard.requestId },
        { status: 404 },
        guard.requestId
      );
    }

    return secureJsonResponse(
      { success: true, message: 'Item deleted successfully' },
      { status: 200 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل حذف عنصر المحتوى.', status, guard.requestId);
  }
}
