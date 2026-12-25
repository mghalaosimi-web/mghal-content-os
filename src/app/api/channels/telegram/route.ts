import { z } from 'zod';
import { TelegramChannelAdapter } from '@/modules/channels/telegram-adapter';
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
    botToken: z.string().trim().min(10).max(200),
    defaultChannelId: z.string().trim().min(2).max(120),
  })
  .strict();

const publishSchema = z
  .object({
    action: z.literal('publish'),
    text: z.string().trim().min(2).max(4096),
    channelId: z.string().trim().max(120).optional(),
    photoUrl: z.string().trim().url().max(500).optional(),
    ctaLabel: z.string().trim().max(60).optional(),
    ctaUrl: z.string().trim().url().max(500).optional(),
  })
  .strict();

const bodySchema = z.discriminatedUnion('action', [connectSchema, publishSchema]);

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  return secureJsonResponse(
    {
      success: true,
      channel: 'TELEGRAM',
      ...TelegramChannelAdapter.getStatus(),
      botFatherUrl: 'https://t.me/BotFather',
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
      { success: false, error: 'بيانات تيليجرام غير صالحة.', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  }

  try {
    if (validation.data.action === 'connect') {
      const result = await TelegramChannelAdapter.verifyAndConnect(validation.data);
      if (!result.success) {
        return secureJsonResponse(
          { success: false, error: result.error, requestId: guard.requestId },
          { status: 400 },
          guard.requestId
        );
      }

      await ContentStorage.recordAudit({
        action: 'TELEGRAM_BOT_CONNECTED',
        entityType: 'Channel',
        entityId: 'TELEGRAM',
        status: 'SUCCESS',
        metadata: { botUsername: result.botUsername, requestId: guard.requestId },
      });

      return secureJsonResponse(
        {
          success: true,
          botUsername: result.botUsername,
          botName: result.botName,
          message: `تم ربط بوت تيليجرام (${result.botUsername}) وتشفير رمزه بنجاح!`,
          requestId: guard.requestId,
        },
        { status: 200 },
        guard.requestId
      );
    }

    const pub = await TelegramChannelAdapter.publishMessage(validation.data);
    if (!pub.success) {
      return secureJsonResponse(
        { success: false, error: pub.error, requestId: guard.requestId },
        { status: 400 },
        guard.requestId
      );
    }

    await ContentStorage.recordAudit({
      action: 'TELEGRAM_MESSAGE_PUBLISHED',
      entityType: 'Channel',
      entityId: String(pub.messageId || 'TELEGRAM'),
      status: 'SUCCESS',
      metadata: { messageId: pub.messageId, requestId: guard.requestId },
    });

    return secureJsonResponse(
      {
        success: true,
        messageId: pub.messageId,
        message: 'تم النشر على قناة تيليجرام بنجاح!',
        requestId: guard.requestId,
      },
      { status: 200 },
      guard.requestId
    );
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر تنفيذ عملية تيليجرام.', 500, guard.requestId);
  }
}

export async function DELETE(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  TelegramChannelAdapter.disconnect();
  return secureJsonResponse(
    { success: true, message: 'تم فصل قناة تيليجرام بنجاح.', requestId: guard.requestId },
    { status: 200 },
    guard.requestId
  );
}
