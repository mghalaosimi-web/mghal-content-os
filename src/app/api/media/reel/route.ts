import { z } from 'zod';
import { ContentStorage } from '@/modules/content/storage';
import { CloudMediaStorage } from '@/modules/media/cloud-storage';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const renderReelSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    script: z.string().trim().min(10).max(1200),
    voice: z.enum(['ar-YE-SalehNeural', 'ar-SA-HamedNeural', 'ar-EG-SalmaNeural']).default('ar-YE-SalehNeural'),
    watermark: z.string().trim().max(40).default('M.GH.AL'),
    durationSeconds: z.number().int().min(5).max(60).default(15),
  })
  .strict();

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!parsed.ok) return parsed.response;

  const validation = renderReelSchema.safeParse(parsed.data);
  if (!validation.success) {
    return secureJsonResponse(
      {
        success: false,
        error: 'بيانات توليد الريلز غير صالحة. يرجى إدخال العنوان والنص الصوتي.',
        requestId: guard.requestId,
      },
      { status: 400 },
      guard.requestId
    );
  }

  const workerUrl = process.env.PYTHON_MEDIA_WORKER_URL?.trim().replace(/\/+$/, '');
  if (!workerUrl) {
    return secureJsonResponse(
      {
        success: false,
        code: 'PYTHON_WORKER_NOT_CONFIGURED',
        error:
          'محرك بايثون لتوليد الفيديو الصوتي (python-media-worker) غير مربوط بعد. ارفع مجلد python-media-worker على Render أو Railway ثم أضف PYTHON_MEDIA_WORKER_URL في متغيرات البيئة.',
        requestId: guard.requestId,
      },
      { status: 503 },
      guard.requestId
    );
  }

  try {
    const workerSecret = process.env.PYTHON_MEDIA_WORKER_SECRET?.trim() || '';
    const workerRes = await fetch(`${workerUrl}/render-reel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(workerSecret ? { 'X-Worker-Secret': workerSecret } : {}),
      },
      body: JSON.stringify(validation.data),
      signal: AbortSignal.timeout(90_000),
    });

    if (!workerRes.ok) {
      const errText = await workerRes.text().catch(() => '');
      return secureJsonResponse(
        {
          success: false,
          error: `تعذر توليد الفيديو عبر محرك بايثون (HTTP ${workerRes.status}). ${errText.slice(0, 120)}`,
          requestId: guard.requestId,
        },
        { status: 502 },
        guard.requestId
      );
    }

    const mp4Buffer = Buffer.from(await workerRes.arrayBuffer());
    const stored = await CloudMediaStorage.saveBuffer({
      buffer: mp4Buffer,
      folder: 'videos',
      extension: '.mp4',
      mimeType: 'video/mp4',
      prefix: 'reel',
    });

    const createdItem = await ContentStorage.add({
      title: validation.data.title,
      topic: validation.data.script.slice(0, 200),
      brief: 'فيديو ريلز عمودي (1080x1920) مولّد آلياً بمحرك Python (MoviePy + Edge-TTS + Pillow).',
      contentType: 'MOTIVATIONAL',
      status: 'PENDING_APPROVAL',
      language: 'ar',
      platformVariants: [
        {
          id: '',
          contentItemId: '',
          platform: 'TIKTOK',
          caption: `${validation.data.title}\n\n${validation.data.script.slice(0, 240)}`,
          hashtags: ['#MghalStudio', '#ريلز', '#تيك_توك'],
          status: 'READY_FOR_REVIEW',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '',
          contentItemId: '',
          platform: 'INSTAGRAM',
          caption: `${validation.data.title}\n\n${validation.data.script.slice(0, 240)}`,
          hashtags: ['#Reels', '#MghalStudio', '#محتوى_عربي'],
          status: 'READY_FOR_REVIEW',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '',
          contentItemId: '',
          platform: 'FACEBOOK',
          caption: `${validation.data.title}\n\n${validation.data.script}`,
          hashtags: ['#MghalStudio', '#فيديو'],
          status: 'READY_FOR_REVIEW',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    const asset = await ContentStorage.addMediaAsset({
      contentItemId: createdItem.id,
      mediaType: 'VIDEO',
      storageKey: stored.storageKey,
      mediaUrl: stored.mediaUrl,
      mimeType: 'video/mp4',
      metadata: {
        engine: 'python-moviepy-edgetts',
        voice: validation.data.voice,
        storageMode: stored.storageMode,
      },
    });

    return secureJsonResponse(
      {
        success: true,
        data: { asset, contentItem: createdItem, mediaUrl: stored.mediaUrl },
        message: 'تم توليد فيديو الريلز بالصوت العربي وتجهيز منشوره بنجاح!',
        requestId: guard.requestId,
      },
      { status: 201 },
      guard.requestId
    );
  } catch (err) {
    return safeErrorJsonResponse(err, 'فشل الاتصال بمحرك توليد الفيديو.', 502, guard.requestId);
  }
}
