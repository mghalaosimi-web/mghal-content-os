import { z } from 'zod';
import {
  AutonomousScheduler,
  assertValidTimezone,
  parseTimeSlot,
} from '@/modules/agent/scheduler-engine';
import { GeminiCommander } from '@/modules/agent/gemini-commander';
import { ContentStorage } from '@/modules/content/storage';
import { StorageUnavailableError } from '@/lib/db/prisma';
import type { AutomationRule } from '@/modules/agent/types';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  try {
    const rule = AutonomousScheduler.getActiveRule();
    const scheduledJobs = ContentStorage.getScheduledJobs();
    const aiStatus = GeminiCommander.getAIStatus();
    const activeModel = GeminiCommander.getActiveModel();

    return secureJsonResponse(
      {
        success: true,
        aiStatus,
        activeModel,
        data: {
          rule,
          scheduledJobs,
          totalJobsCount: scheduledJobs.length,
        },
      },
      { status: 200 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(
      error,
      'فشل استرجاع بيانات الجدولة الذاتية',
      status,
      guard.requestId
    );
  }
}

const scheduleActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('RUN_TICK_NOW'),
      force: z.boolean().optional().default(true),
    })
    .strict(),
  z
    .object({
      action: z.literal('UPDATE_RULE'),
      rule: z
        .object({
          name: z.string().trim().min(1).max(160).optional(),
          cronOrTimes: z.array(z.string().trim().regex(/^([01]\d|2[0-3]):([0-5]\d)$/)).max(12).optional(),
          timezone: z.string().trim().min(1).max(80).optional(),
          topicsPool: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
          targetPlatforms: z.array(z.enum(['FACEBOOK', 'INSTAGRAM', 'TIKTOK'])).min(1).max(3).optional(),
          approvalPolicy: z.enum(['REQUIRE_APPROVAL', 'AUTO_PUBLISH']).optional(),
          isEnabled: z.boolean().optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      action: z.literal('TOGGLE_ENABLED'),
      isEnabled: z.boolean(),
    })
    .strict(),
]);

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  try {
    const parsedBody = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = scheduleActionSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return secureJsonResponse(
        {
          success: false,
          error: 'فشل التحقق من مدخلات الجدولة',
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

    const payload = validation.data;

    if (payload.action === 'RUN_TICK_NOW') {
      const result = await AutonomousScheduler.runAutonomousTick(payload.force);
      return secureJsonResponse(
        {
          success: true,
          message: 'تم تنفيذ دورة النشر الذاتية بنجاح',
          data: result,
        },
        { status: 200 },
        guard.requestId
      );
    }

    if (payload.action === 'UPDATE_RULE') {
      if (payload.rule.timezone) {
        try {
          assertValidTimezone(payload.rule.timezone);
        } catch {
          return secureJsonResponse(
            {
              success: false,
              error: 'المنطقة الزمنية غير صالحة (مثال صالح: Asia/Aden).',
              requestId: guard.requestId,
            },
            { status: 400 },
            guard.requestId
          );
        }
      }
      if (payload.rule.cronOrTimes) {
        try {
          payload.rule.cronOrTimes.forEach(parseTimeSlot);
        } catch {
          return secureJsonResponse(
            {
              success: false,
              error: 'تنسيق الوقت غير صالح. استخدم HH:mm.',
              requestId: guard.requestId,
            },
            { status: 400 },
            guard.requestId
          );
        }
      }

      const updated = AutonomousScheduler.saveRule(payload.rule as Partial<AutomationRule>);
      return secureJsonResponse(
        {
          success: true,
          message: 'تم حفظ وتحديث اتفاقية الجدولة بنجاح',
          data: updated,
        },
        { status: 200 },
        guard.requestId
      );
    }

    if (payload.action === 'TOGGLE_ENABLED') {
      const updated = AutonomousScheduler.saveRule({ isEnabled: payload.isEnabled });
      return secureJsonResponse(
        {
          success: true,
          message: payload.isEnabled ? 'تم تفعيل الأتمتة الذاتية' : 'تم إيقاف الأتمتة الذاتية مؤقتاً',
          data: updated,
        },
        { status: 200 },
        guard.requestId
      );
    }

    return secureJsonResponse(
      { success: false, error: 'إجراء غير معروف', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  } catch (error: unknown) {
    const status = error instanceof StorageUnavailableError ? 503 : 500;
    return safeErrorJsonResponse(
      error,
      'حدث خطأ أثناء معالجة الجدولة الذاتية',
      status,
      guard.requestId
    );
  }
}
