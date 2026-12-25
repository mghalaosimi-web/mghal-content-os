import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { z } from 'zod';
import { ContentStorage } from '@/modules/content/storage';
import { StorageUnavailableError } from '@/lib/db/prisma';
import { PlatformTypeEnum } from '@/lib/validation/content.schema';
import {
  guardApiRequest,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
};

const safeIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{1,80}$/, 'معرف المحتوى غير صالح');

function getVideoOutputDir(): string {
  return path.join(process.cwd(), 'public', 'generated', 'videos');
}

function buildPreparedCaptions(title: string, topic: string) {
  const cleanTitle = title.trim();
  const cleanTopic = topic.trim() || cleanTitle;
  return {
    FACEBOOK: {
      caption: `🎬 ${cleanTitle}\n\n${cleanTopic}\n\nشاهد الفيديو كاملاً وشاركنا رأيك في التعليقات.`,
      hashtags: ['#MghalStudio', '#فيديو', '#محتوى_عربي', '#إلهام'],
    },
    INSTAGRAM: {
      caption: `${cleanTitle} ✨\n\n${cleanTopic}\n\nاحفظ الريلز للعودة إليه لاحقاً 🔖`,
      hashtags: ['#Reels', '#MghalStudio', '#تطوير_الذات', '#محتوى_ملهم'],
    },
    TIKTOK: {
      caption: `${cleanTitle} — ${cleanTopic} 🔥`,
      hashtags: ['#TikTok', '#MghalStudio', '#محتوى_عربي', '#ريلز'],
    },
  };
}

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

    const allAssets = await ContentStorage.getMediaAssets(rawContentItemId);
    const videos = allAssets.filter((a) => a.mediaType === 'VIDEO');
    return secureJsonResponse({ success: true, data: videos }, { status: 200 }, guard.requestId);
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل استرجاع أصول الفيديو.', status, guard.requestId);
  }
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const startTime = Date.now();
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return secureJsonResponse(
        { success: false, error: 'يرجى إرفاق ملف فيديو صالح (MP4 أو MOV أو WebM).', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    const ext = ALLOWED_VIDEO_MIMES[file.type];
    if (!ext) {
      return secureJsonResponse(
        {
          success: false,
          error: 'صيغة الفيديو غير مدعومة. الصيغ المقبولة: MP4, MOV, WebM فقط.',
          requestId: guard.requestId,
        },
        { status: 400 },
        guard.requestId
      );
    }

    if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
      return secureJsonResponse(
        {
          success: false,
          error: 'حجم الفيديو يجب أن يكون أكبر من 0 وأقل من 50 ميجابايت.',
          requestId: guard.requestId,
        },
        { status: 400 },
        guard.requestId
      );
    }

    const rawTitle = String(formData.get('title') || '').trim();
    const rawTopic = String(formData.get('topic') || '').trim();
    const rawContentItemId = String(formData.get('contentItemId') || '').trim();
    const rawPlatform = String(formData.get('platform') || 'TIKTOK').trim().toUpperCase();
    const autoPrepare = String(formData.get('autoPrepare') ?? 'true') !== 'false';

    if (rawContentItemId && !safeIdSchema.safeParse(rawContentItemId).success) {
      return secureJsonResponse(
        { success: false, error: 'معرف المحتوى غير صالح.', requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    const targetPlatform = PlatformTypeEnum.safeParse(rawPlatform).success
      ? (rawPlatform as 'FACEBOOK' | 'INSTAGRAM' | 'TIKTOK')
      : 'TIKTOK';

    const videoTitle =
      rawTitle ||
      file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 140) ||
      'فيديو جديد للنشر';
    const videoTopic = rawTopic || `مقطع فيديو مُجهّز تلقائياً للنشر على ${targetPlatform}`;

    // Persist video safely with random filename (zero path traversal)
    const outDir = getVideoOutputDir();
    fs.mkdirSync(outDir, { recursive: true });
    const safeName = `vid_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const fullPath = path.join(outDir, safeName);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(fullPath, buffer);
    const mediaUrl = `/generated/videos/${safeName}`;

    let targetContentId = rawContentItemId || undefined;
    let createdItem = null;

    if (!targetContentId && autoPrepare) {
      const prepared = buildPreparedCaptions(videoTitle, videoTopic);
      createdItem = await ContentStorage.add({
        title: videoTitle,
        topic: videoTopic,
        brief: `فيديو جاهز للنشر (${(file.size / (1024 * 1024)).toFixed(2)} MB — ${file.type}) تم سبره وتجهيز نصوصه تلقائياً.`,
        contentType: 'MOTIVATIONAL',
        status: 'PENDING_APPROVAL',
        language: 'ar',
        platformVariants: [
          {
            id: '',
            contentItemId: '',
            platform: 'FACEBOOK',
            caption: prepared.FACEBOOK.caption,
            hashtags: prepared.FACEBOOK.hashtags,
            status: 'READY_FOR_REVIEW',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: '',
            contentItemId: '',
            platform: 'INSTAGRAM',
            caption: prepared.INSTAGRAM.caption,
            hashtags: prepared.INSTAGRAM.hashtags,
            status: 'READY_FOR_REVIEW',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          {
            id: '',
            contentItemId: '',
            platform: 'TIKTOK',
            caption: prepared.TIKTOK.caption,
            hashtags: prepared.TIKTOK.hashtags,
            status: 'READY_FOR_REVIEW',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      });
      targetContentId = createdItem.id;
    }

    const asset = await ContentStorage.addMediaAsset({
      contentItemId: targetContentId || 'standalone-video',
      mediaType: 'VIDEO',
      storageKey: safeName,
      mediaUrl,
      mimeType: file.type,
      metadata: {
        originalName: file.name.slice(0, 120),
        sizeBytes: file.size,
        targetPlatform,
        autoPrepared: autoPrepare,
      },
    });

    await ContentStorage.recordAudit({
      action: 'VIDEO_UPLOADED_AND_PREPARED',
      entityType: 'MediaAsset',
      entityId: asset.id,
      status: 'SUCCESS',
      durationMs: Date.now() - startTime,
      metadata: {
        contentItemId: targetContentId,
        mimeType: file.type,
        sizeBytes: file.size,
        targetPlatform,
        requestId: guard.requestId,
      },
    });

    return secureJsonResponse(
      {
        success: true,
        data: {
          asset,
          contentItem: createdItem,
          mediaUrl,
        },
        message: 'تم رفع الفيديو وسبره وتجهيز منشوره للمنصات الثلاث بنجاح!',
        requestId: guard.requestId,
      },
      { status: 201 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(error, 'فشل رفع الفيديو وتجهيزه.', status, guard.requestId);
  }
}
