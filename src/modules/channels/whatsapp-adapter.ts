import { readJsonFileSafe, removeJsonFileSafe, writeJsonFileSafe } from '@/lib/storage/serverless-json-store';
import { encryptSecret, decryptSecret } from '@/lib/security/crypto';
import { redactText } from '@/lib/security/redaction';

interface StoredWhatsAppRecord {
  phoneNumberId: string;
  businessAccountId: string;
  displayName: string;
  encryptedToken: string;
  connectedAt: string;
}

function readStored(): StoredWhatsAppRecord | null {
  const raw = readJsonFileSafe<StoredWhatsAppRecord | null>('whatsapp-cloud.json', null);
  if (raw?.encryptedToken) return raw;
  const envPhone = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const envToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (envPhone && envToken) {
    return {
      phoneNumberId: envPhone,
      businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim() || 'waba-env',
      displayName: 'WhatsApp Business Cloud (Env)',
      encryptedToken: encryptSecret(envToken),
      connectedAt: new Date().toISOString(),
    };
  }
  return null;
}

export class WhatsAppCloudAdapter {
  private static readonly GRAPH_BASE = 'https://graph.facebook.com/v21.0';

  static getStatus() {
    const rec = readStored();
    if (!rec) {
      return {
        connected: false,
        pricingNoteAr:
          'الردود الخدمية ضمن نافذة 24 ساعة مجانية وفق سياسة Meta، بينما الرسائل التسويقية والقوالب لها تسعيرة رسمية حسب السوق.',
      };
    }
    return {
      connected: true,
      phoneNumberId: rec.phoneNumberId,
      businessAccountId: rec.businessAccountId,
      displayName: rec.displayName,
      connectedAt: rec.connectedAt,
      pricingNoteAr:
        'الردود الخدمية ضمن نافذة 24 ساعة مجانية وفق سياسة Meta، بينما الرسائل التسويقية والقوالب لها تسعيرة رسمية حسب السوق.',
    };
  }

  /**
   * Transparent pre-send cost estimator (never hides Meta Cloud API pricing)
   */
  static estimateCampaignCost(params: {
    recipientCount: number;
    category: 'SERVICE_24H' | 'UTILITY' | 'MARKETING';
    market: 'YEMEN' | 'SAUDI' | 'GCC';
  }) {
    const rateMap: Record<string, Record<string, number>> = {
      SERVICE_24H: { YEMEN: 0, SAUDI: 0, GCC: 0 },
      UTILITY: { YEMEN: 0.014, SAUDI: 0.011, GCC: 0.015 },
      MARKETING: { YEMEN: 0.034, SAUDI: 0.045, GCC: 0.045 },
    };
    const unitUsd = rateMap[params.category]?.[params.market] ?? 0.04;
    const estimatedUsd = Number((unitUsd * params.recipientCount).toFixed(2));
    return {
      recipientCount: params.recipientCount,
      category: params.category,
      market: params.market,
      unitRateUsd: unitUsd,
      estimatedTotalUsd: estimatedUsd,
      requiresOptIn: params.category !== 'SERVICE_24H',
      policyNoteAr:
        params.category === 'SERVICE_24H'
          ? 'رد خدمي داخل نافذة 24 ساعة — مجاني وفق سياسة Meta الحالية.'
          : 'رسالة تجارية تتطلب موافقة المستلم (Opt-In) وقالب معتمد من Meta قبل الإرسال.',
    };
  }

  static connect(params: {
    phoneNumberId: string;
    businessAccountId?: string;
    displayName?: string;
    accessToken: string;
  }) {
    const record: StoredWhatsAppRecord = {
      phoneNumberId: params.phoneNumberId.trim(),
      businessAccountId: params.businessAccountId?.trim() || 'waba-configured',
      displayName: params.displayName?.trim() || 'WhatsApp Business Cloud',
      encryptedToken: encryptSecret(params.accessToken.trim()),
      connectedAt: new Date().toISOString(),
    };
    writeJsonFileSafe('whatsapp-cloud.json', record);
    return { success: true, displayName: record.displayName };
  }

  static disconnect(): boolean {
    return removeJsonFileSafe('whatsapp-cloud.json');
  }

  static async sendServiceReply(params: {
    toPhoneE164: string;
    messageText: string;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const rec = readStored();
    if (!rec) {
      return { success: false, error: 'حساب WhatsApp Business Cloud API غير مربوط بعد.' };
    }

    const token = decryptSecret(rec.encryptedToken);
    try {
      const res = await fetch(`${this.GRAPH_BASE}/${encodeURIComponent(rec.phoneNumberId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.toPhoneE164.replace(/[^\d]/g, ''),
          type: 'text',
          text: { body: params.messageText },
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => null)) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      } | null;

      if (!res.ok || json?.error) {
        return {
          success: false,
          error: `فشل الإرسال عبر WhatsApp Cloud API: ${json?.error?.message || `HTTP ${res.status}`}`,
        };
      }

      return { success: true, messageId: json?.messages?.[0]?.id };
    } catch (err) {
      return {
        success: false,
        error: `خطأ اتصال بـ WhatsApp Cloud API: ${redactText(err instanceof Error ? err.message : String(err))}`,
      };
    }
  }
}
