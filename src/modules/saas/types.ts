export type WorkspaceRole =
  | 'OWNER'
  | 'ADMIN'
  | 'MANAGER'
  | 'EDITOR'
  | 'PUBLISHER'
  | 'ANALYST'
  | 'SUPPORT_AGENT';

export type PlanTier = 'FREE' | 'CREATOR' | 'BUSINESS' | 'AGENCY' | 'ENTERPRISE';

export type SaasChannelKind = 'FACEBOOK' | 'INSTAGRAM' | 'TIKTOK' | 'TELEGRAM' | 'WHATSAPP';

export type AccountPersona = 'CREATOR' | 'BUSINESS' | 'AGENCY' | 'ORGANIZATION';

export interface SaasUser {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  emailVerified: boolean;
  preferredLang: 'ar' | 'en';
  createdAt: string;
}

export interface SaasWorkspace {
  id: string;
  name: string;
  businessName?: string;
  businessCategory: string;
  persona: AccountPersona;
  country: string;
  timezone: string;
  language: 'ar' | 'en';
  planTier: PlanTier;
  billingInterval: 'monthly' | 'yearly';
  onboardingStep: number;
  onboardingCompleted: boolean;
  onboardingChecklist: {
    workspaceCreated: boolean;
    brandConfigured: boolean;
    channelsConnected: boolean;
    teamInvited: boolean;
    firstContentCreated: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMemberRecord {
  id: string;
  workspaceId: string;
  userId: string;
  email: string;
  fullName: string;
  role: WorkspaceRole;
  suspended: boolean;
  joinedAt: string;
}

export interface WorkspaceInviteRecord {
  id: string;
  workspaceId: string;
  email: string;
  role: WorkspaceRole;
  tokenHash: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED';
  expiresAt: string;
  createdAt: string;
}

export interface UsageCounters {
  workspaceId: string;
  periodKey: string;
  contentItemsCreated: number;
  aiGenerationsUsed: number;
  storageUsedMb: number;
  automationRuns: number;
  inboxMessagesSent: number;
}

export interface InboxMessageRecord {
  id: string;
  senderType: 'CUSTOMER' | 'AGENT' | 'SYSTEM';
  senderName: string;
  body: string;
  internalNote?: boolean;
  aiSuggested?: boolean;
  createdAt: string;
}

export interface InboxConversationRecord {
  id: string;
  workspaceId: string;
  customerName: string;
  customerHandle: string;
  channel: SaasChannelKind;
  status: 'OPEN' | 'PENDING' | 'RESOLVED';
  priority: 'LOW' | 'NORMAL' | 'HIGH';
  assignedTo?: string;
  unreadCount: number;
  tags: string[];
  capabilityNote: string;
  canSendDirectReply: boolean;
  messages: InboxMessageRecord[];
  updatedAt: string;
}

export interface CampaignRecord {
  id: string;
  workspaceId: string;
  name: string;
  type: 'CONTENT' | 'PRODUCT' | 'AWARENESS' | 'SEASONAL' | 'ENGAGEMENT';
  goal: string;
  audience: string;
  channels: SaasChannelKind[];
  status: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  startDate: string;
  endDate: string;
  contentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentConfigRecord {
  id: string;
  workspaceId: string;
  roleId:
    | 'research'
    | 'strategist'
    | 'copywriter'
    | 'creative'
    | 'publisher'
    | 'analyst'
    | 'community'
    | 'support'
    | 'campaign_planner'
    | 'workflow_coordinator';
  nameAr: string;
  nameEn: string;
  purposeAr: string;
  purposeEn: string;
  allowedTools: string[];
  permissionLevel: 'READ_ONLY' | 'DRAFT_ONLY' | 'APPROVAL_REQUIRED';
  enabled: boolean;
  requireHumanApproval: boolean;
  dailyLimit: number;
  runsToday: number;
  lastRunAt?: string;
  lastStatus?: 'SUCCESS' | 'PENDING_APPROVAL' | 'BLOCKED' | 'FAILED';
}

export interface AgentExecutionRecord {
  id: string;
  workspaceId: string;
  roleId: AgentConfigRecord['roleId'];
  taskPrompt: string;
  status: 'COMPLETED' | 'PENDING_APPROVAL' | 'BLOCKED' | 'FAILED';
  resultSummary: string;
  createdAt: string;
}

export interface WorkflowRecord {
  id: string;
  workspaceId: string;
  name: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
  maxRunsPerHour: number;
  runsThisHour: number;
  requireApproval: boolean;
  lastRunAt?: string;
  lastStatus?: 'SUCCESS' | 'SKIPPED' | 'RATE_LIMITED' | 'FAILED';
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  workspaceId: string;
  category: 'PUBLISHING' | 'APPROVALS' | 'MESSAGES' | 'AUTOMATION' | 'TEAM' | 'BILLING' | 'SECURITY';
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: string;
}

export interface MediaLibraryItem {
  id: string;
  workspaceId: string;
  title: string;
  folder: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'AUDIO';
  mimeType: string;
  sizeKb: number;
  url: string;
  tags: string[];
  createdAt: string;
}

export interface ActiveSessionRecord {
  id: string;
  workspaceId: string;
  deviceLabel: string;
  ipMasked: string;
  createdAt: string;
  lastActiveAt: string;
  revoked: boolean;
}
