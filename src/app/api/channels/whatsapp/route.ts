import { z } from 'zod';
import { WhatsAppCloudAdapter } from '@/modules/channels/whatsapp-adapter';
import { ContentStorage } from '@/modules/content/storage';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

const connectSchema = z
  .object({
    action: z.literal('connect'),
    phoneNumberId: z.string().trim().min(5).max(80),
    businessAccountId: z.string().trim().max(80).optional(),
    displayName: z.string().trim().max(100).optional(),
    accessToken: z.string().trim().min(10).max(1024),
  })
  .strict();

const estimateSchema = z
  .object({
    action: z.literal('estimate'),
    recipientCount: z.number().int().min(1).max(100000),
    category: z.enum(['SERVICE_24H', 'UTILITY', 'MARKETING']),
    market: z.enum(['YEMEN', 'SAUDI', 'GCC']).default('YEMEN'),
  })
  .strict();

const sendReplySchema = z
  .object({
    action: z.literal('send_service_reply'),
    toPhoneE164: z.string().trim().min(8).max(20),
    messageText: z.string().trim().min(1).max(2000),
  })
  .strict();

const bodySchema = z.discriminatedUnion('action', [connectSchema, estimateSchema, sendReplySchema]);

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  return secureJsonResponse(
    {
      success: true,
      channel: 'WHATSAPP_CLOUD',
      ...WhatsAppCloudAdapter.getStatus(),
      docsUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api/',
      pricingUrl: 'https://whatsappbusiness.com/products/platform-pricing/',
      requestId: guard.requestId,
    },
    { status: 200 },
    guard.requestId
  );
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!parsed.ok) return parsed.response;

  const validation = bodySchema.safeParse(parsed.data);
  if (!validation.success) {
    return secureJsonResponse(
      { success: false, error: 'بيانات واتساب للأعمال غير صالحة.', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  }

  try {
    if (validation.data.action === 'estimate') {
      const estimate = WhatsAppCloudAdapter.estimateCampaignCost(validation.data);
      return secureJsonResponse(
        { success: true, estimate, requestId: guard.requestId },
        { status: 200 },
        guard.requestId
      );
    }

    if (validation.data.action === 'connect') {
      const res = WhatsAppCloudAdapter.connect(validation.data);
      await ContentStorage.recordAudit({
        action: 'WHATSAPP_CLOUD_CONNECTED',
        entityType: 'Channel',
        entityId: 'WHATSAPP_CLOUD',
        status: 'SUCCESS',
        metadata: { displayName: res.displayName, requestId: guard.requestId },
      });
      return secureJsonResponse(
        {
          success: true,
          displayName: res.displayName,
          message: 'تم ربط WhatsApp Business Cloud API وتشفير رمز الوصول بنجاح!',
          requestId: guard.requestId,
        },
        { status: 200 },
        guard.requestId
      );
    }

    const sent = await WhatsAppCloudAdapter.sendServiceReply(validation.data);
    if (!sent.success) {
      return secureJsonResponse(
        { success: false, error: sent.error, requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    return secureJsonResponse(
      {
        success: true,
        messageId: sent.messageId,
        message: 'تم إرسال الرد عبر WhatsApp Cloud API بنجاح.',
        requestId: guard.requestId,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تنفيذ عملية WhatsApp Cloud API.', 500, guard.requestId);
  }
}

export async function DELETE(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  WhatsAppCloudAdapter.disconnect();
  return secureJsonResponse(
    { success: true, message: 'تم فصل حساب WhatsApp Business Cloud API.', requestId: guard.requestId },
    { status: 200 },
    guard.requestId
  );
}
