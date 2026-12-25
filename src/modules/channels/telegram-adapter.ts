import { readJsonFileSafe, removeJsonFileSafe, writeJsonFileSafe } from '@/lib/storage/serverless-json-store';
import { encryptSecret, decryptSecret } from '@/lib/security/crypto';
import { redactText } from '@/lib/security/redaction';

export interface TelegramConfig {
  botToken: string;
  botUsername: string;
  botName: string;
  defaultChannelId: string;
  connectedAt: string;
}

interface StoredTelegramRecord {
  encryptedToken: string;
  botUsername: string;
  botName: string;
  defaultChannelId: string;
  connectedAt: string;
}

function readStored(): StoredTelegramRecord | null {
  const raw = readJsonFileSafe<StoredTelegramRecord | null>('telegram-channel.json', null);
  if (raw?.encryptedToken) return raw;
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const envChannel = process.env.TELEGRAM_CHANNEL_ID?.trim();
  if (envToken && envChannel) {
    return {
      encryptedToken: encryptSecret(envToken),
      botUsername: process.env.TELEGRAM_BOT_USERNAME?.trim() || '@mghal_bot',
      botName: 'M.GH.AL Telegram Bot (Env)',
      defaultChannelId: envChannel,
      connectedAt: new Date().toISOString(),
    };
  }
  return null;
}

export class TelegramChannelAdapter {
  private static readonly API_BASE = 'https://api.telegram.org';

  static getStatus(): {
    connected: boolean;
    botUsername?: string;
    botName?: string;
    defaultChannelId?: string;
    connectedAt?: string;
  } {
    const rec = readStored();
    if (!rec) return { connected: false };
    return {
      connected: true,
      botUsername: rec.botUsername,
      botName: rec.botName,
      defaultChannelId: rec.defaultChannelId,
      connectedAt: rec.connectedAt,
    };
  }

  static async verifyAndConnect(params: {
    botToken: string;
    defaultChannelId: string;
  }): Promise<{ success: boolean; botUsername?: string; botName?: string; error?: string }> {
    const token = params.botToken.trim();
    const channelId = params.defaultChannelId.trim();
    if (!token || !channelId) {
      return { success: false, error: 'رمز البوت (Bot Token) ومعرّف القناة (Channel ID) مطلوبان.' };
    }

    try {
      const res = await fetch(`${this.API_BASE}/bot${encodeURIComponent(token)}/getMe`, {
        method: 'GET',
        signal: AbortSignal.timeout(12_000),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        description?: string;
        result?: { username?: string; first_name?: string };
      } | null;

      if (!res.ok || !json?.ok || !json.result) {
        return {
          success: false,
          error: `فشل التحقق من بوت تيليجرام عبر getMe: ${json?.description || `HTTP ${res.status}`}`,
        };
      }

      const record: StoredTelegramRecord = {
        encryptedToken: encryptSecret(token),
        botUsername: json.result.username ? `@${json.result.username}` : 'telegram_bot',
        botName: json.result.first_name || 'M.GH.AL Bot',
        defaultChannelId: channelId,
        connectedAt: new Date().toISOString(),
      };

      writeJsonFileSafe('telegram-channel.json', record);

      return {
        success: true,
        botUsername: record.botUsername,
        botName: record.botName,
      };
    } catch (err) {
      return {
        success: false,
        error: `خطأ اتصال بواجهة Telegram Bot API: ${redactText(err instanceof Error ? err.message : String(err))}`,
      };
    }
  }

  static disconnect(): boolean {
    return removeJsonFileSafe('telegram-channel.json');
  }

  static async publishMessage(params: {
    text: string;
    channelId?: string;
    photoUrl?: string;
    ctaLabel?: string;
    ctaUrl?: string;
  }): Promise<{ success: boolean; messageId?: number; error?: string }> {
    const rec = readStored();
    if (!rec) {
      return { success: false, error: 'قناة تيليجرام غير مربوطة بعد. اربط Bot Token أولاً.' };
    }

    const token = decryptSecret(rec.encryptedToken);
    const chatId = params.channelId?.trim() || rec.defaultChannelId;
    const replyMarkup =
      params.ctaLabel && params.ctaUrl
        ? {
            inline_keyboard: [[{ text: params.ctaLabel.trim(), url: params.ctaUrl.trim() }]],
          }
        : undefined;

    try {
      const endpoint = params.photoUrl
        ? `${this.API_BASE}/bot${encodeURIComponent(token)}/sendPhoto`
        : `${this.API_BASE}/bot${encodeURIComponent(token)}/sendMessage`;

      const payload = params.photoUrl
        ? {
            chat_id: chatId,
            photo: params.photoUrl,
            caption: params.text,
            parse_mode: 'HTML',
            ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
          }
        : {
            chat_id: chatId,
            text: params.text,
            parse_mode: 'HTML',
            ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        description?: string;
        result?: { message_id?: number };
      } | null;

      if (!res.ok || !json?.ok) {
        return {
          success: false,
          error: `فشل النشر على تيليجرام: ${json?.description || `HTTP ${res.status}`}`,
        };
      }

      return { success: true, messageId: json.result?.message_id };
    } catch (err) {
      return {
        success: false,
        error: `خطأ أثناء النشر على تيليجرام: ${redactText(err instanceof Error ? err.message : String(err))}`,
      };
    }
  }
}
