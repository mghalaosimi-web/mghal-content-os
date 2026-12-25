export interface FreeMailPayload {
  to: string;
  subject: string;
  text: string;
}

export interface FreeMailResult {
  sent: boolean;
  provider: 'resend' | 'none';
  reason?: string;
}

/**
 * Optional zero-cost transactional email helper.
 * Uses Resend's free tier HTTP API only when RESEND_API_KEY is configured.
 * Gracefully degrades without throwing when unconfigured.
 */
export async function sendFreeTransactionalEmail(
  payload: FreeMailPayload
): Promise<FreeMailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim() || 'M.GH.AL Content OS <onboarding@resend.dev>';

  if (!apiKey) {
    return {
      sent: false,
      provider: 'none',
      reason: 'RESEND_API_KEY غير مهيأ — تم حفظ الرمز محلياً دون إرسال بريد خارجي.',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        text: payload.text,
      }),
    });

    if (!res.ok) {
      return { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    }
    return { sent: true, provider: 'resend' };
  } catch {
    return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
  }
}
