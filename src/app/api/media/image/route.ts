import { z } from 'zod';
import { ImageRenderer, type AspectRatio, type StudioTheme } from '@/modules/media/image-renderer';
import { ContentStorage } from '@/modules/content/storage';
import { StorageUnavailableError } from '@/lib/db/prisma';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const safeIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{1,80}$/, 'معرف المحتوى غير صالح');

const imageGenerateSchema = z
  .object({
    contentItemId: safeIdSchema.optional(),
    title: z.string().trim().min(3, 'العنوان الرئيسي يجب ألا يقل عن 3 أحرف').max(300),
    subtitle: z.string().trim().max(300).optional(),
    aspectRatio: z.enum(['1:1', '4:5', '9:16']).default('1:1'),
    theme: z.enum(['emerald-dark', 'royal-gold', 'midnight-teal', 'minimal-slate']).default('emerald-dark'),
    brandWatermark: z.string().trim().max(50).default('M.GH.AL'),
    categoryTag: z.string().trim().max(50).optional(),
  })
  .strict();

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const rawContentItemId = searchParams.get('contentItemId') || undefined;
    if (rawContentItemId && !safeIdSchema.safeParse(rawContentItemId).success) {
      return secureJsonResponse(
        { success: false, error: 'معرف المحتوى غير صالح.', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    const assets = await ContentStorage.getMediaAssets(rawContentItemId);
    return secureJsonResponse({ success: true, data: assets }, { status: 200 }, guard.requestId);
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل استرجاع الأصول البصرية.', status, guard.requestId);
  }
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const startTime = Date.now();
  try {
    const parsedBody = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = imageGenerateSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return secureJsonResponse(
        {
          success: false,
          error: 'فشل التحقق من مدخلات الصورة',
          issues: validation.error.issues.map((i) => ({
            field: i.path.join('.'),
            message: i.message,
          })),
          requestId: guard.requestId,
        },
        { status: 400 },
        guard.requestId
      );
    }

    const { contentItemId, title, subtitle, aspectRatio, theme, brandWatermark, categoryTag } =
      validation.data;

    const renderResult = await ImageRenderer.renderAndSave({
      id: contentItemId,
      title,
      subtitle,
      aspectRatio: aspectRatio as AspectRatio,
      theme: theme as StudioTheme,
      brandWatermark,
      categoryTag,
    });

    const verifiedMeta = await (await import('sharp')).default(renderResult.buffer).metadata();
    if (!verifiedMeta.width || !verifiedMeta.height) {
      throw new Error('فشل التحقق من أبعاد الصورة الفيزيائية عبر sharp');
    }

    let targetContentId = contentItemId;
    if (!targetContentId) {
      const autoItem = await ContentStorage.add({
        title,
        topic: subtitle || title,
        brief: `بطاقة محتوى بصرية تم توليدها برمجياً (${aspectRatio} - ${theme})`,
        contentType: 'MOTIVATIONAL',
        status: 'PENDING_APPROVAL',
        language: 'ar',
        platformVariants: [
          {
            id: '',
            contentItemId: '',
            platform: 'FACEBOOK',
            caption: `${title}\n\n${subtitle || ''}`,
            hashtags: ['#MghalStudio', '#محتوى_عربي'],
            status: 'READY_FOR_REVIEW',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: '',
            contentItemId: '',
            platform: 'INSTAGRAM',
            caption: `${title}\n\n${subtitle || ''}`,
            hashtags: ['#MghalStudio', '#محتوى_عربي', '#تصميم_رقمي'],
            status: 'READY_FOR_REVIEW',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: '',
            contentItemId: '',
            platform: 'TIKTOK',
            caption: `${title}\n\n${subtitle || ''}`,
            hashtags: ['#MghalStudio', '#fyp'],
            status: 'READY_FOR_REVIEW',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      });
      targetContentId = autoItem.id;
    }

    const mediaAsset = await ContentStorage.addMediaAsset({
      contentItemId: targetContentId,
      mediaType: 'IMAGE',
      storageKey: renderResult.storageKey,
      mediaUrl: renderResult.publicUrl,
      mimeType: 'image/png',
      metadata: {
        width: renderResult.width,
        height: renderResult.height,
        sizeBytes: renderResult.sizeBytes,
        format: renderResult.format,
        aspectRatio: renderResult.aspectRatio,
        theme: renderResult.theme,
        filename: renderResult.filename,
        title,
        subtitle,
        brandWatermark,
      },
    });

    const durationMs = Date.now() - startTime;
    await ContentStorage.recordAudit({
      action: 'IMAGE_ASSET_GENERATED',
      entityType: 'MediaAsset',
      entityId: mediaAsset.id,
      status: 'SUCCESS',
      durationMs,
      metadata: {
        publicUrl: renderResult.publicUrl,
        aspectRatio,
        theme,
        width: renderResult.width,
        height: renderResult.height,
        sizeBytes: renderResult.sizeBytes,
        contentItemId: targetContentId,
      },
    });

    return secureJsonResponse(
      {
        success: true,
        data: {
          assetId: mediaAsset.id,
          contentItemId: targetContentId,
          publicUrl: renderResult.publicUrl,
          storageKey: renderResult.storageKey,
          filename: renderResult.filename,
          width: renderResult.width,
          height: renderResult.height,
          sizeBytes: renderResult.sizeBytes,
          format: renderResult.format,
          aspectRatio: renderResult.aspectRatio,
          theme: renderResult.theme,
          durationMs,
        },
      },
      { status: 200 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(
      error,
      'حدث خطأ أثناء معالجة وتوليد الصورة',
      status,
      guard.requestId
    );
  }
}
