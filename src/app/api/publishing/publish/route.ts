import { z } from 'zod';
import { PublisherService } from '@/modules/publishing';
import { ContentStorage } from '@/modules/content/storage';
import { StorageUnavailableError } from '@/lib/db/prisma';
import { PlatformTypeEnum } from '@/lib/validation/content.schema';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import { validatePublicMediaUrl } from '@/lib/security/url-guard';

const publishBodySchema = z
  .object({
    contentItemId: z
      .string()
      .trim()
      .min(1, 'معرف المنشور (contentItemId) مطلوب.')
      .max(100)
      .regex(/^[a-zA-Z0-9_-]+$/, 'معرف المنشور غير صالح.'),
    platform: PlatformTypeEnum,
    caption: z.string().trim().max(5000).optional(),
    hashtags: z.array(z.string().trim().max(60)).max(30).optional(),
    imageUrl: z.string().trim().max(500).optional(),
    videoUrl: z.string().trim().max(500).optional(),
  })
  .strict();

const PUBLISHABLE_CONTENT_STATUSES = new Set(['APPROVED', 'SCHEDULED']);
const PUBLISHABLE_VARIANT_STATUSES = new Set(['APPROVED', 'SCHEDULED']);

export async function POST(req: Request) {
  const guard = guardApiRequest(req, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const parsedBody = await parseJsonBodySafe(req, 64 * 1024, guard.requestId);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = publishBodySchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return secureJsonResponse(
        {
          success: false,
          error: 'بيانات النشر غير صالحة. تأكد من معرف المنشور والمنصة (FACEBOOK, INSTAGRAM, TIKTOK فقط).',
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

    const { contentItemId, platform } = validation.data;

    // Resolve item strictly from unified authoritative ContentStorage
    const item = await ContentStorage.getById(contentItemId);
    if (!item) {
      return secureJsonResponse(
        {
          success: false,
          error: `المنشور برقم ${contentItemId} غير موجود.`,
          requestId: guard.requestId,
        },
        { status: 404 },
        guard.requestId
      );
    }

    const variant = item.platformVariants.find((v) => v.platform === platform);

    // Prevent duplicate publishing
    if (variant?.status === 'PUBLISHED') {
      return secureJsonResponse(
        {
          success: false,
          error: `تم نشر هذا المنشور مسبقاً على منصة ${platform}. يمنع تكرار النشر.`,
          code: 'ALREADY_PUBLISHED',
          requestId: guard.requestId,
        },
        { status: 409 },
        guard.requestId
      );
    }

    // Enforce server-side approval policy (never trust client-provided approval flags)
    const isApproved =
      PUBLISHABLE_CONTENT_STATUSES.has(item.status) ||
      (variant !== undefined && PUBLISHABLE_VARIANT_STATUSES.has(variant.status));

    if (!isApproved) {
      await ContentStorage.recordAudit({
        action: 'REAL_PUBLISH_BLOCKED_UNAPPROVED',
        entityType: 'ContentItem',
        entityId: contentItemId,
        status: 'WARNING',
        errorCode: 'APPROVAL_REQUIRED',
        metadata: {
          platform,
          contentStatus: item.status,
          variantStatus: variant?.status ?? null,
          requestId: guard.requestId,
        },
      });

      return secureJsonResponse(
        {
          success: false,
          error: 'لا يمكن النشر قبل اعتماد المنشور (APPROVED أو SCHEDULED).',
          code: 'APPROVAL_REQUIRED',
          requestId: guard.requestId,
        },
        { status: 409 },
        guard.requestId
      );
    }

    const caption = validation.data.caption || variant?.caption || item.title;
    const hashtags = validation.data.hashtags || variant?.hashtags || [];

    // Resolve image safely: only allow validated HTTPS URLs or stored MediaAsset paths
    let imageUrl: string | undefined;
    if (validation.data.imageUrl) {
      if (
        validation.data.imageUrl.startsWith('http://') ||
        validation.data.imageUrl.startsWith('https://')
      ) {
        const urlCheck = validatePublicMediaUrl(validation.data.imageUrl);
        if (!urlCheck.valid) {
          return secureJsonResponse(
            {
              success: false,
              error: urlCheck.reason,
              code: 'INVALID_MEDIA_URL',
              requestId: guard.requestId,
            },
            { status: 400 },
            guard.requestId
          );
        }
        imageUrl = urlCheck.url;
      } else if (validation.data.imageUrl.startsWith('/generated/images/')) {
        imageUrl = validation.data.imageUrl;
      } else {
        return secureJsonResponse(
          {
            success: false,
            error: 'مسار الصورة غير مسموح به.',
            code: 'INVALID_MEDIA_URL',
            requestId: guard.requestId,
          },
          { status: 400 },
          guard.requestId
        );
      }
    } else {
      const mediaAssets = await ContentStorage.getMediaAssets(contentItemId);
      const imageAsset = mediaAssets.find((a) => a.mediaType === 'IMAGE');
      if (imageAsset) {
        imageUrl = imageAsset.mediaUrl || imageAsset.storageKey || undefined;
      }
    }

    // Resolve video safely: only allow validated HTTPS URLs or stored /generated/videos/ paths
    let videoUrl: string | undefined;
    if (validation.data.videoUrl) {
      if (
        validation.data.videoUrl.startsWith('http://') ||
        validation.data.videoUrl.startsWith('https://')
      ) {
        const urlCheck = validatePublicMediaUrl(validation.data.videoUrl);
        if (!urlCheck.valid) {
          return secureJsonResponse(
            { success: false, error: urlCheck.reason, code: 'INVALID_MEDIA_URL', requestId: guard.requestId },
            { status: 400 },
            guard.requestId
          );
        }
        videoUrl = urlCheck.url;
      } else if (validation.data.videoUrl.startsWith('/generated/videos/')) {
        videoUrl = validation.data.videoUrl;
      } else {
        return secureJsonResponse(
          { success: false, error: 'مسار الفيديو غير مسموح به.', code: 'INVALID_MEDIA_URL', requestId: guard.requestId },
          { status: 400 },
          guard.requestId
        );
      }
    } else {
      const mediaAssets = await ContentStorage.getMediaAssets(contentItemId);
      const videoAsset = mediaAssets.find((a) => a.mediaType === 'VIDEO');
      if (videoAsset) {
        videoUrl = videoAsset.mediaUrl || videoAsset.storageKey || undefined;
      }
    }

    const publishResult = await PublisherService.publishLive({
      contentItemId,
      platform,
      caption,
      hashtags,
      imageUrl,
      videoUrl,
    });

    if (!publishResult.success) {
      return secureJsonResponse(
        {
          success: false,
          error: publishResult.error,
          result: {
            success: false,
            platform: publishResult.platform,
            durationMs: publishResult.durationMs,
            error: publishResult.error,
          },
          requestId: guard.requestId,
        },
        { status: 400 },
        guard.requestId
      );
    }

    return secureJsonResponse(
      {
        success: true,
        result: {
          success: true,
          platform: publishResult.platform,
          platformPostId: publishResult.platformPostId,
          postUrl: publishResult.postUrl,
          durationMs: publishResult.durationMs,
        },
        message: `تم نشر المنشور بنجاح على منصة ${platform}!`,
        requestId: guard.requestId,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (err) {
    const status = err instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(err, 'حدث خطأ أثناء تنفيذ عملية النشر.', status, guard.requestId);
  }
}
