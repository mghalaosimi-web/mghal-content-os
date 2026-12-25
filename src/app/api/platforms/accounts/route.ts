import { z } from 'zod';
import { PublisherService } from '@/modules/publishing';
import { StorageUnavailableError } from '@/lib/db/prisma';
import { PlatformTypeEnum } from '@/lib/validation/content.schema';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const connectAccountSchema = z
  .object({
    platform: PlatformTypeEnum,
    accountId: z.string().trim().max(120).optional(),
    accessToken: z.string().trim().min(1, 'رمز تصريح الوصول (Access Token) مطلوب.').max(2048),
    accountName: z.string().trim().max(120).optional(),
    appId: z.string().trim().max(120).optional(),
    appSecret: z.string().trim().max(256).optional(),
  })
  .strict();

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  try {
    const statuses = await PublisherService.getAccountStatuses();
    return secureJsonResponse(
      {
        success: true,
        accounts: statuses,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (err) {
    const status = err instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(err, 'فشل استرجاع حالة الحسابات المربوطة.', status, guard.requestId);
  }
}

export async function POST(req: Request) {
  const guard = guardApiRequest(req, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const parsedBody = await parseJsonBodySafe(req, 16 * 1024, guard.requestId);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = connectAccountSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return secureJsonResponse(
        {
          success: false,
          error: 'بيانات ربط الحساب غير صالحة. المنصات المدعومة: FACEBOOK, INSTAGRAM, TIKTOK فقط.',
          requestId: guard.requestId,
        },
        { status: 400 },
        guard.requestId
      );
    }

    const result = await PublisherService.saveAndVerifyCredential(validation.data);
    if (!result.success) {
      return secureJsonResponse(
        { success: false, error: result.error, requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    return secureJsonResponse(
      {
        success: true,
        accountName: result.accountName,
        message: `تم ربط حساب ${validation.data.platform} والتحقق منه بنجاح!`,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (err) {
    const status = err instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(err, 'فشل حفظ بيانات ربط الحساب.', status, guard.requestId);
  }
}

export async function DELETE(req: Request) {
  const guard = guardApiRequest(req, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(req.url);
    const parsedPlatform = PlatformTypeEnum.safeParse(searchParams.get('platform'));
    if (!parsedPlatform.success) {
      return secureJsonResponse(
        { success: false, error: 'المنصة غير صالحة.', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    const success = await PublisherService.disconnectAccount(parsedPlatform.data);
    return secureJsonResponse(
      {
        success,
        message: `تم إلغاء ربط منصة ${parsedPlatform.data}.`,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (err) {
    const status = err instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(err, 'فشل إلغاء ربط الحساب.', status, guard.requestId);
  }
}
