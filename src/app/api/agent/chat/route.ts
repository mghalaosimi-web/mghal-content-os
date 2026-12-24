import { z } from 'zod';
import { GeminiCommander } from '@/modules/agent/gemini-commander';
import { StorageUnavailableError } from '@/lib/db/prisma';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1, 'الرسالة لا يمكن أن تكون فارغة').max(2000),
  })
  .strict();

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const parsedBody = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = chatRequestSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return secureJsonResponse(
        {
          success: false,
          error: 'فشل التحقق من مدخلات المحادثة',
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

    const { message } = validation.data;
    const response = await GeminiCommander.processOwnerMessage(message);

    return secureJsonResponse(response, { status: 200 }, guard.requestId);
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(
      error,
      'حدث خطأ غير متوقع أثناء معالجة أمر الوكيل',
      status,
      guard.requestId
    );
  }
}
