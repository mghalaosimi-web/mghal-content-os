import crypto from 'node:crypto';
import { AutonomousScheduler } from '@/modules/agent/scheduler-engine';
import { ContentStorage } from '@/modules/content/storage';
import { safeErrorJsonResponse, secureJsonResponse } from '@/lib/security/api-guard';

function verifyCronSecret(request: Request): boolean {
  const configured = process.env.CRON_SECRET?.trim();
  if (!configured) return false;
  const auth = request.headers.get('authorization')?.trim() || '';
  const expected = `Bearer ${configured}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const requestId = crypto.randomUUID();
  if (!verifyCronSecret(request)) {
    return secureJsonResponse(
      {
        success: false,
        error: 'غير مصرح بتشغيل مجدول Cron. يرجى ضبط CRON_SECRET.',
        requestId,
      },
      { status: 401 },
      requestId
    );
  }

  const start = Date.now();
  try {
    const result = await AutonomousScheduler.runAutonomousTick();
    await ContentStorage.recordAudit({
      action: 'CLOUD_CRON_TICK_EXECUTED',
      entityType: 'SchedulerRule',
      entityId: 'vercel-cron',
      status: 'SUCCESS',
      durationMs: Date.now() - start,
      metadata: {
        resultSummary: typeof result === 'object' && result !== null ? Object.keys(result) : [],
        requestId,
      },
    });

    return secureJsonResponse(
      {
        success: true,
        timezone: 'Asia/Aden',
        durationMs: Date.now() - start,
        result,
        requestId,
      },
      { status: 200 },
      requestId
    );
  } catch (err) {
    return safeErrorJsonResponse(err, 'فشل تنفيذ دورة النشر المجدول التلقائي.', 500, requestId);
  }
}
