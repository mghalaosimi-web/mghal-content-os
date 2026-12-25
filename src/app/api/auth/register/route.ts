import { z } from 'zod';
import {
  getClientIp,
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { registerUserAccount } from '@/modules/saas/saas-store';

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  password: z.string().min(8).max(128),
  acceptTerms: z.literal(true),
});

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: false, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const ip = getClientIp(request);
  const limit = checkRateLimit(`register:${ip}`, 10, 15 * 60_000);
  if (!limit.allowed) {
    return secureJsonResponse(
      { success: false, error: 'تم تجاوز عدد محاولات التسجيل. حاول لاحقاً.' },
      { status: 429 },
      guard.requestId
    );
  }

  const body = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!body.ok) return body.response;

  const parsed = registerSchema.safeParse(body.data);
  if (!parsed.success) {
    return secureJsonResponse(
      { success: false, error: 'بيانات التسجيل غير مكتملة أو كلمة المرور أقل من 8 أحرف.' },
      { status: 400 },
      guard.requestId
    );
  }

  try {
    const result = await registerUserAccount({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
    });
    return secureJsonResponse(
      {
        success: true,
        user: result.user,
        workspace: result.workspace,
        message: 'تم إنشاء الحساب ومساحة العمل بنجاح مع تشفير كلمة المرور.',
      },
      { status: 201 },
      guard.requestId
    );
  } catch (err) {
    const msg = err instanceof Error && err.message === 'EMAIL_ALREADY_REGISTERED'
      ? 'البريد الإلكتروني مسجل مسبقاً.'
      : 'تعذر إنشاء الحساب حالياً.';
    const status = err instanceof Error && err.message === 'EMAIL_ALREADY_REGISTERED' ? 409 : 500;
    return safeErrorJsonResponse(new Error(msg), msg, status, guard.requestId);
  }
}
