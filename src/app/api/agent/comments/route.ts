import { z } from 'zod';
import { ContentStorage } from '@/modules/content/storage';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const draftReplySchema = z
  .object({
    platform: z.enum(['FACEBOOK', 'INSTAGRAM']),
    commentText: z.string().trim().min(1).max(1000),
    authorName: z.string().trim().max(80).optional(),
    brandName: z.string().trim().max(80).default('M.GH.AL'),
    forbiddenWords: z.array(z.string().trim().max(40)).max(30).default([]),
    commentId: z.string().trim().max(120).optional(),
    sendLive: z.boolean().default(false),
  })
  .strict();

function buildSafeArabicReply(commentText: string, authorName: string | undefined, brandName: string): string {
  const greeting = authorName ? `أهلاً بك يا ${authorName}، ` : 'أهلاً بك، ';
  const lower = commentText.toLowerCase();

  if (lower.includes('سعر') || lower.includes('كم') || lower.includes('تكلفة') || lower.includes('price')) {
    return `${greeting}شكراً لاهتمامك بـ ${brandName}. جميع التفاصيل والخطط متوفرة لدينا، يسعدنا تواصلك معنا عبر الرسائل المباشرة لتزويدك بالتفاصيل الدقيقة فوراً.`;
  }
  if (lower.includes('كيف') || lower.includes('رابط') || lower.includes('طريقة') || lower.includes('link')) {
    return `${greeting}يسعدنا مساعدتك! يمكنك الاطلاع على التفاصيل والخطوات الكاملة في الرابط المثبت في الصفحة، وإذا احتجت أي توضيح إضافي نحن هنا دائماً — فريق ${brandName}.`;
  }
  return `${greeting}شكراً جزيلاً لتفاعلك الجميل ومشاركتك القيمة معنا في ${brandName}. نسعد دائماً بآرائكم واقتراحاتكم للمحتوى القادم!`;
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!parsed.ok) return parsed.response;

  const validation = draftReplySchema.safeParse(parsed.data);
  if (!validation.success) {
    return secureJsonResponse(
      { success: false, error: 'بيانات التعليق غير صالحة.', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  }

  try {
    const { platform, commentText, authorName, brandName, forbiddenWords, commentId, sendLive } =
      validation.data;

    // Enforce Brand DNA forbidden words guard before drafting/sending
    const matchedForbidden = forbiddenWords.find(
      (w) => w.length > 0 && commentText.toLowerCase().includes(w.toLowerCase())
    );
    if (matchedForbidden) {
      await ContentStorage.recordAudit({
        action: 'COMMENT_FLAGGED_FORBIDDEN_WORD',
        entityType: 'CommentReply',
        entityId: commentId || platform,
        status: 'WARNING',
        metadata: { platform, requestId: guard.requestId },
      });
      return secureJsonResponse(
        {
          success: false,
          code: 'FORBIDDEN_CONTENT_DETECTED',
          error: 'تم رصد كلمة محظورة في التعليق وفق سياسة الهوية؛ يُنصح بالمراجعة اليدوية أو الإخفاء وعدم الرد التلقائي.',
          requestId: guard.requestId,
        },
        { status: 409 },
        guard.requestId
      );
    }

    const suggestedReply = buildSafeArabicReply(commentText, authorName, brandName);

    let liveSent = false;
    let liveError: string | undefined;

    if (sendLive && commentId) {
      const token =
        platform === 'FACEBOOK'
          ? process.env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim()
          : process.env.INSTAGRAM_ACCESS_TOKEN?.trim();

      if (!token) {
        liveError = `لم يتم ضبط توكن ${platform} بعد؛ تم تجهيز الرد كمسودة جاهزة للنسخ.`;
      } else {
        const endpoint =
          platform === 'FACEBOOK'
            ? `https://graph.facebook.com/v21.0/${encodeURIComponent(commentId)}/comments`
            : `https://graph.facebook.com/v21.0/${encodeURIComponent(commentId)}/replies`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ message: suggestedReply, access_token: token }).toString(),
          signal: AbortSignal.timeout(12_000),
        });
        if (res.ok) {
          liveSent = true;
        } else {
          liveError = `تعذر الإرسال الفوري عبر Meta Graph API (HTTP ${res.status}).`;
        }
      }
    }

    await ContentStorage.recordAudit({
      action: liveSent ? 'COMMENT_AUTO_REPLY_SENT' : 'COMMENT_AUTO_REPLY_DRAFTED',
      entityType: 'CommentReply',
      entityId: commentId || platform,
      status: 'SUCCESS',
      metadata: { platform, liveSent, requestId: guard.requestId },
    });

    return secureJsonResponse(
      {
        success: true,
        platform,
        suggestedReply,
        liveSent,
        liveError,
        requestId: guard.requestId,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (err) {
    return safeErrorJsonResponse(err, 'فشل معالجة الرد التلقائي على التعليق.', 500, guard.requestId);
  }
}
