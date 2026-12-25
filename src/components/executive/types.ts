import type { AspectRatio, StudioTheme } from '@/modules/media/image-renderer';
import type { AccountConnectionStatus } from '@/modules/publishing/types';

export type ExecutiveTab =
  | 'overview'
  | 'inbox'
  | 'swarm'
  | 'commander'
  | 'studio'
  | 'content'
  | 'calendar'
  | 'brand'
  | 'accounts'
  | 'vault'
  | 'audit'
  | 'health';

export type PlatformKey = 'FACEBOOK' | 'INSTAGRAM' | 'TIKTOK';

export interface ContentVariantItem {
  id: string;
  platform: PlatformKey;
  caption: string;
  hashtags?: string[];
  status: string;
  publishedPostId?: string | null;
}

export interface ContentItemRecord {
  id: string;
  title: string;
  body: string;
  contentType: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
  variants?: ContentVariantItem[];
  mediaAssets?: MediaAssetRecord[];
}

export interface MediaAssetRecord {
  id: string;
  contentItemId?: string | null;
  mediaType: string;
  mediaUrl: string | null;
  storageKey?: string | null;
  mimeType?: string;
  aspectRatio?: AspectRatio;
  theme?: StudioTheme;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  entityType?: string;
  entityId?: string | null;
  details?: string | null;
  createdAt: string;
}

export interface SchedulerRuleRecord {
  enabled: boolean;
  timezone: string;
  scheduleSlots: string[];
  approvalPolicy: string;
  nextRunAt?: string | null;
  lastRunAt?: string | null;
}

export interface EnvKeyItem {
  key: string;
  labelAr: string;
  category: 'SECURITY' | 'AI' | 'DATABASE' | 'GOOGLE' | 'SOCIAL';
  configured: boolean;
  requiredInProd: boolean;
  helpAr: string;
  portalUrl: string | null;
  portalLabel: string | null;
}

export interface EnvStatusResponse {
  success: boolean;
  summary: {
    total: number;
    configured: number;
    missing: number;
    timezone: string;
    nodeEnv: string;
  };
  keys: EnvKeyItem[];
}

export interface BrandDnaConfig {
  name: string;
  slogan: string;
  hashtags: string;
  forbiddenWords: string;
}

export type ConnectedAccountStatus = AccountConnectionStatus;
