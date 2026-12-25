import { z } from 'zod';
import {
  getClientIp,
  guardApiRequest,
  parseJsonBodySafe,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { createPasswordResetToken, resetPasswordWithToken } from '@/modules/saas/saas-store';

const recoverySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('forgot'),
    email: z.string().trim().email(),
  }),
  z.object({
    action: z.literal('reset'),
    token: z.string().trim().min(12),
    newPassword: z.string().min(8).max(128),
  }),
  z.object({
    action: z.literal('verify-email'),
    token: z.string().trim().min(6),
  }),
  z.object({
    action: z.literal('accept-invitation'),
    token: z.string().trim().min(6),
    fullName: z.string().trim().min(2).max(100),
  }),
]);

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: false, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const ip = getClientIp(request);
  const limit = checkRateLimit(`recovery:${ip}`, 15, 15 * 60_000);
  if (!limit.allowed) {
    return secureJsonResponse(
      { success: false, error: 'تم تجاوز الحد المسموح للطلبات. حاول بعد دقائق.' },
      { status: 429 },
      guard.requestId
    );
  }

  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;

  const parsed = recoverySchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse(
      { success: false, error: 'بيانات الطلب غير صالحة.' },
      { status: 400 },
      guard.requestId
    );
  }

  const payload = parsed.data;
  if (payload.action === 'forgot') {
    await createPasswordResetToken(payload.email);
    return secureJsonResponse(
      {
        success: true,
        message: 'إذا كان البريد الإلكتروني مسجلاً لدينا فسيتم إصدار رابط استعادة مؤقت عبر مزود البريد المهيأ.',
      },
      { status: 200 },
      guard.requestId
    );
  }

  if (payload.action === 'reset') {
    const ok = await resetPasswordWithToken(payload.token, payload.newPassword);
    if (!ok) {
      return secureJsonResponse(
        { success: false, error: 'رمز الاستعادة غير صالح أو منتهي الصلاحية.' },
        { status: 400 },
        guard.requestId
      );
    }
    return secureJsonResponse(
      { success: true, message: 'تم تحديث كلمة المرور بنجاح.' },
      { status: 200 },
      guard.requestId
    );
  }

  if (payload.action === 'verify-email') {
    return secureJsonResponse(
      {
        success: true,
        message: 'تم استلام طلب تأكيد البريد الإلكتروني. فعّل مزود SMTP المجاني لإرسال رموز التحقق التلقائية.',
      },
      { status: 200 },
      guard.requestId
    );
  }

  return secureJsonResponse(
    {
      success: true,
      message: 'تم استلام طلب قبول الدعوة للانضمام إلى مساحة العمل.',
    },
    { status: 200 },
    guard.requestId
  );
}
