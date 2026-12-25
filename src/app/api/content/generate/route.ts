import { z } from 'zod';
import { ContentTypeEnum } from '@/lib/validation/content.schema';
import { AIContentGenerator } from '@/modules/content/ai-generator';
import { StorageUnavailableError } from '@/lib/db/prisma';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const generateRequestSchema = z
  .object({
    topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(300),
    contentType: ContentTypeEnum.default('MOTIVATIONAL'),
    tone: z.string().trim().max(100).optional(),
    targetAudience: z.string().trim().max(150).optional(),
    keywords: z.array(z.string().trim().max(50)).max(10).optional(),
    saveToDatabase: z.boolean().optional().default(true),
  })
  .strict();

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  const rawKey = process.env.GEMINI_API_KEY;
  const isKeyConfigured = Boolean(
    rawKey && rawKey.trim().length > 10 && !rawKey.startsWith('your-') && rawKey !== 'undefined'
  );

  const aiStatus = isKeyConfigured ? 'LIVE_GEMINI' : 'AWAITING_GEMINI_KEY';

  return secureJsonResponse(
    {
      success: true,
      aiStatus,
      data: {
        mode: aiStatus,
        aiStatus,
        hasValidApiKey: isKeyConfigured,
        activeModel: isKeyConfigured
          ? process.env.GEMINI_MODEL || 'gemini-2.5-flash'
          : 'محاكي محلي (AWAITING_GEMINI_KEY - لم يُضبط المفتاح في .env)',
      },
    },
    { status: 200 },
    guard.requestId
  );
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const parsedBody = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = generateRequestSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return secureJsonResponse(
        {
          success: false,
          error: 'Validation failed',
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

    const { topic, contentType, tone, targetAudience, keywords, saveToDatabase } = validation.data;

    const result = await AIContentGenerator.generate({
      topic,
      contentType,
      tone,
      targetAudience,
      keywords,
      saveToDatabase,
    });

    return secureJsonResponse(
      {
        success: true,
        mode: result.mode,
        data: result,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(
      error,
      'حدث خطأ داخلي أثناء توليد المحتوى.',
      status,
      guard.requestId
    );
  }
}
