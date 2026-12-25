import type { PlatformType } from '@/types';
import { ContentStorage } from '@/modules/content/storage';
import { LocalJsonStorage } from '@/modules/content/local-store';
import { redactText, redactUnknown } from '@/lib/security/redaction';
import { FacebookPublisher } from './facebook-publisher';
import { InstagramPublisher } from './instagram-publisher';
import { TikTokPublisher } from './tiktok-publisher';
import type {
  AccountConnectionStatus,
  PlatformCredential,
  PublishRequest,
  PublishResult,
} from './types';

export class PublisherService {
  private static readonly SUPPORTED_PLATFORMS: PlatformType[] = [
    'FACEBOOK',
    'INSTAGRAM',
    'TIKTOK',
  ];

  // In-flight lock keyed by `${contentItemId}:${platform}` to prevent concurrent double-publish
  private static readonly activePublishes = new Set<string>();

  /**
   * Helper to retrieve credential either from local storage or environment variables
   */
  static getCredential(platform: PlatformType): PlatformCredential | null {
    if (platform === ('WHATSAPP' as PlatformType)) {
      throw new Error('منصة WHATSAPP غير مدعومة ومحظورة نهائياً.');
    }

    // 1. Check encrypted local credential store
    const stored = LocalJsonStorage.getConnectedAccountByPlatform(platform);
    if (stored && stored.accessToken) {
      return stored;
    }

    // 2. Check environment variables as fallback
    if (platform === 'FACEBOOK') {
      const pageId = process.env.FACEBOOK_PAGE_ID;
      const accessToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
      if (pageId && accessToken) {
        return {
          platform: 'FACEBOOK',
          accountName: 'Facebook Page (Env)',
          accountId: pageId,
          accessToken,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    } else if (platform === 'INSTAGRAM') {
      const accountId = process.env.INSTAGRAM_ACCOUNT_ID;
      const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
      if (accountId && accessToken) {
        return {
          platform: 'INSTAGRAM',
          accountName: 'Instagram Business (Env)',
          accountId,
          accessToken,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    } else if (platform === 'TIKTOK') {
      const accessToken = process.env.TIKTOK_ACCESS_TOKEN;
      if (accessToken) {
        return {
          platform: 'TIKTOK',
          accountName: 'TikTok Creator (Env)',
          accountId: process.env.TIKTOK_CREATOR_ID || 'tiktok-env',
          accessToken,
          isActive: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    return null;
  }

  /**
   * Get connection status for all allowed platforms (never returns tokens/secrets)
   */
  static async getAccountStatuses(): Promise<AccountConnectionStatus[]> {
    const statuses: AccountConnectionStatus[] = [];

    for (const platform of this.SUPPORTED_PLATFORMS) {
      const cred = this.getCredential(platform);
      if (!cred) {
        statuses.push({
          platform,
          isConnected: false,
          details: 'غير متصل. يتطلب إدخال بيانات الاعتماد ورمز الوصول.',
        });
        continue;
      }

      statuses.push({
        platform,
        isConnected: cred.isActive,
        accountName: cred.accountName,
        accountId: cred.accountId,
        lastVerifiedAt: cred.lastVerifiedAt || cred.updatedAt,
        details: cred.isActive ? 'متصل وجاهز للنشر الحقيقي' : 'معطل',
      });
    }

    return statuses;
  }

  /**
   * Save and verify platform credentials
   */
  static async saveAndVerifyCredential(params: {
    platform: PlatformType;
    accountId?: string;
    accessToken: string;
    refreshToken?: string;
    expiresAt?: string;
    accountName?: string;
    appId?: string;
    appSecret?: string;
  }): Promise<{ success: boolean; accountName?: string; error?: string }> {
    const { platform, accountId, accessToken, refreshToken, expiresAt, appId, appSecret } = params;

    if (platform === ('WHATSAPP' as PlatformType)) {
      return { success: false, error: 'منصة WHATSAPP محظورة في هذا النظام.' };
    }

    if (!accessToken?.trim()) {
      return { success: false, error: 'رمز الوصول (Access Token) مطلوب.' };
    }

    let verifyResult: {
      success: boolean;
      accountName?: string;
      accountId?: string;
      error?: string;
    };

    if (platform === 'FACEBOOK') {
      if (!accountId?.trim()) {
        return { success: false, error: 'معرف الصفحة (Page ID) مطلوب لفيسبوك.' };
      }
      verifyResult = await FacebookPublisher.verifyConnection(accountId, accessToken);
    } else if (platform === 'INSTAGRAM') {
      if (!accountId?.trim()) {
        return { success: false, error: 'معرف حساب إنستغرام (Instagram Account ID) مطلوب.' };
      }
      verifyResult = await InstagramPublisher.verifyConnection(accountId, accessToken);
    } else if (platform === 'TIKTOK') {
      verifyResult = await TikTokPublisher.verifyConnection(accessToken);
    } else {
      return { success: false, error: `المنصة ${platform} غير مدعومة.` };
    }

    if (!verifyResult.success) {
      const safeErr = redactText(verifyResult.error || 'فشل التحقق من الحساب.');
      await ContentStorage.recordAudit({
        action: 'ACCOUNT_VERIFICATION_FAILED',
        entityType: 'PlatformCredential',
        entityId: platform,
        status: 'FAILURE',
        errorCode: 'VERIFY_ERROR',
        metadata: { platform, error: safeErr },
      });
      return { success: false, error: safeErr };
    }

    const finalAccountName =
      verifyResult.accountName || params.accountName || `${platform} Account`;
    const finalAccountId = verifyResult.accountId || accountId || platform.toLowerCase();

    const credential: PlatformCredential = {
      platform,
      accountName: finalAccountName,
      accountId: finalAccountId,
      accessToken: accessToken.trim(),
      ...(refreshToken?.trim() ? { refreshToken: refreshToken.trim() } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      appId: appId?.trim(),
      appSecret: appSecret?.trim(),
      isActive: true,
      lastVerifiedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    LocalJsonStorage.saveConnectedAccount(credential);

    await ContentStorage.recordAudit({
      action: 'ACCOUNT_CONNECTED',
      entityType: 'PlatformCredential',
      entityId: platform,
      status: 'SUCCESS',
      metadata: { platform, accountName: finalAccountName, accountId: finalAccountId },
    });

    return {
      success: true,
      accountName: finalAccountName,
    };
  }

  /**
   * Disconnect a platform account
   */
  static async disconnectAccount(platform: PlatformType): Promise<boolean> {
    const success = LocalJsonStorage.deleteConnectedAccount(platform);
    if (success) {
      await ContentStorage.recordAudit({
        action: 'ACCOUNT_DISCONNECTED',
        entityType: 'PlatformCredential',
        entityId: platform,
        status: 'SUCCESS',
        metadata: { platform },
      });
    }
    return success;
  }

  /**
   * Publish a post variant live to the specified platform.
   * Uses unified ContentStorage, prevents concurrent double-publish, and redacts provider responses.
   */
  static async publishLive(request: PublishRequest): Promise<PublishResult> {
    const { platform, contentItemId } = request;

    if (platform === ('WHATSAPP' as PlatformType)) {
      return {
        success: false,
        platform,
        durationMs: 0,
        error: 'منصة WHATSAPP محظورة في هذا النظام.',
      };
    }

    const lockKey = `${contentItemId}:${platform}`;
    if (this.activePublishes.has(lockKey)) {
      return {
        success: false,
        platform,
        durationMs: 0,
        error: 'عملية النشر لهذا المنشور على هذه المنصة قيد التنفيذ حالياً.',
      };
    }

    this.activePublishes.add(lockKey);

    try {
      const cred = this.getCredential(platform);
      if (!cred || !cred.isActive) {
        const errorMsg = `حساب منصة ${platform} غير مربوط حالياً. يرجى إدخال بيانات الاعتماد وتصريح الوصول (Access Token) في تبويب "ربط الحسابات" أولاً.`;

        await ContentStorage.recordAudit({
          action: 'REAL_PUBLISH_FAILED',
          entityType: 'PlatformVariant',
          entityId: `${contentItemId}-${platform}`,
          status: 'FAILURE',
          durationMs: 0,
          errorCode: 'CREDENTIAL_MISSING',
          metadata: { platform, contentItemId, error: errorMsg },
        });

        return {
          success: false,
          platform,
          durationMs: 0,
          error: errorMsg,
        };
      }

      await ContentStorage.recordAudit({
        action: 'REAL_PUBLISH_ATTEMPTED',
        entityType: 'PlatformVariant',
        entityId: `${contentItemId}-${platform}`,
        status: 'INFO',
        metadata: { platform, contentItemId },
      });

      let result: PublishResult;

      if (platform === 'FACEBOOK') {
        result = await FacebookPublisher.publish(request, cred);
      } else if (platform === 'INSTAGRAM') {
        result = await InstagramPublisher.publish(request, cred);
      } else if (platform === 'TIKTOK') {
        result = await TikTokPublisher.publish(request, cred);
      } else {
        result = {
          success: false,
          platform,
          durationMs: 0,
          error: `المنصة ${platform} غير مدعومة.`,
        };
      }

      // Redact any sensitive data from error/rawResponse before returning or logging
      const sanitizedResult: PublishResult = {
        ...result,
        error: result.error ? redactText(result.error) : undefined,
        rawResponse: undefined,
      };

      if (result.success) {
        await ContentStorage.updateVariant(contentItemId, platform, {
          status: 'PUBLISHED',
        });

        const item = await ContentStorage.getById(contentItemId);
        if (item) {
          const allPublished = item.platformVariants.every((v) => v.status === 'PUBLISHED');
          if (allPublished) {
            await ContentStorage.updateStatus(contentItemId, 'PUBLISHED');
          }
        }

        await ContentStorage.recordAudit({
          action: 'REAL_PUBLISH_SUCCESS',
          entityType: 'PlatformVariant',
          entityId: `${contentItemId}-${platform}`,
          status: 'SUCCESS',
          durationMs: result.durationMs,
          metadata: {
            platform,
            contentItemId,
            platformPostId: result.platformPostId,
            postUrl: result.postUrl,
          },
        });
      } else {
        await ContentStorage.updateVariant(contentItemId, platform, {
          status: 'FAILED',
        });

        await ContentStorage.recordAudit({
          action: 'REAL_PUBLISH_FAILED',
          entityType: 'PlatformVariant',
          entityId: `${contentItemId}-${platform}`,
          status: 'FAILURE',
          durationMs: result.durationMs,
          errorCode: 'PUBLISH_API_ERROR',
          metadata: {
            platform,
            contentItemId,
            error: sanitizedResult.error,
            providerSummary: redactUnknown(result.rawResponse),
          },
        });
      }

      return sanitizedResult;
    } finally {
      this.activePublishes.delete(lockKey);
    }
  }
}
