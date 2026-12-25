import crypto from 'node:crypto';
import { readJsonFileSafe, writeJsonFileSafe } from '@/lib/storage/serverless-json-store';
import { getPlanByTier } from './plans';
import { assertPermission, assertTenantScope } from './rbac';
import type {
  ActiveSessionRecord,
  AgentConfigRecord,
  AgentExecutionRecord,
  CampaignRecord,
  InboxConversationRecord,
  MediaLibraryItem,
  NotificationRecord,
  PlanTier,
  SaasUser,
  SaasWorkspace,
  UsageCounters,
  WorkflowRecord,
  WorkspaceInviteRecord,
  WorkspaceMemberRecord,
  WorkspaceRole,
} from './types';

interface PasswordResetTokenRecord {
  email: string;
  tokenHash: string;
  expiresAt: string;
  used: boolean;
}

interface SaasState {
  users: SaasUser[];
  workspaces: SaasWorkspace[];
  members: WorkspaceMemberRecord[];
  invitations: WorkspaceInviteRecord[];
  usage: UsageCounters[];
  conversations: InboxConversationRecord[];
  campaigns: CampaignRecord[];
  agents: AgentConfigRecord[];
  agentExecutions: AgentExecutionRecord[];
  workflows: WorkflowRecord[];
  notifications: NotificationRecord[];
  media: MediaLibraryItem[];
  sessions: ActiveSessionRecord[];
  resetTokens: PasswordResetTokenRecord[];
}

const STORE_FILE = 'saas-platform-state.json';
export const DEFAULT_WORKSPACE_ID = 'ws_mghal_main';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function currentPeriodKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function buildDefaultAgents(workspaceId: string): AgentConfigRecord[] {
  return [
    {
      id: `${workspaceId}_ag_research`,
      workspaceId,
      roleId: 'research',
      nameAr: 'وكيل البحث والترندات',
      nameEn: 'Research Agent',
      purposeAr: 'رصد الاتجاهات العربية والمصادر المفتوحة عبر RSS المجاني دون تكاليف API.',
      purposeEn: 'Tracks Arabic market trends via free RSS feeds.',
      allowedTools: ['rss:fetch', 'brand:read'],
      permissionLevel: 'READ_ONLY',
      enabled: true,
      requireHumanApproval: false,
      dailyLimit: 30,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_strategist`,
      workspaceId,
      roleId: 'strategist',
      nameAr: 'المخطط الاستراتيجي للمحتوى',
      nameEn: 'Content Strategist',
      purposeAr: 'تحويل الأهداف التجارية وملف Brand DNA إلى خطة محتوى أسبوعية.',
      purposeEn: 'Converts business goals and Brand DNA into weekly plans.',
      allowedTools: ['brand:read', 'content:draft'],
      permissionLevel: 'DRAFT_ONLY',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 20,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_copywriter`,
      workspaceId,
      roleId: 'copywriter',
      nameAr: 'كاتب النصوص التسويقية',
      nameEn: 'Copywriter',
      purposeAr: 'صياغة نصوص مخصصة لكل منصة بلهجة النشاط وتجنب الكلمات المحظورة.',
      purposeEn: 'Drafts platform-tailored Arabic copy aligned to brand rules.',
      allowedTools: ['brand:read', 'content:draft'],
      permissionLevel: 'DRAFT_ONLY',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 40,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_creative`,
      workspaceId,
      roleId: 'creative',
      nameAr: 'المساعد الإبداعي والمرئيات',
      nameEn: 'Creative Assistant',
      purposeAr: 'تجهيز البطاقات البصرية وسيناريوهات الريلز بالتكامل مع محرك الوسائط المجاني.',
      purposeEn: 'Prepares visual assets and reel scripts with free media tools.',
      allowedTools: ['media:render', 'brand:read'],
      permissionLevel: 'DRAFT_ONLY',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 20,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_publisher`,
      workspaceId,
      roleId: 'publisher',
      nameAr: 'مساعد النشر والجدولة',
      nameEn: 'Publishing Assistant',
      purposeAr: 'التحقق من صلاحية الحسابات والموافقة المسبقة قبل إدراج أي منشور في الصف.',
      purposeEn: 'Validates channel health and approval gates prior to queuing.',
      allowedTools: ['publish:validate', 'publish:queue'],
      permissionLevel: 'APPROVAL_REQUIRED',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 25,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_analyst`,
      workspaceId,
      roleId: 'analyst',
      nameAr: 'محلل الأداء والتقارير',
      nameEn: 'Analytics Analyst',
      purposeAr: 'قراءة مؤشرات المحتوى الفعلية وتلخيص التوصيات بدون تلفيق أرقام.',
      purposeEn: 'Summarizes real content metrics without fabricated attribution.',
      allowedTools: ['analytics:read', 'content:read'],
      permissionLevel: 'READ_ONLY',
      enabled: true,
      requireHumanApproval: false,
      dailyLimit: 15,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_community`,
      workspaceId,
      roleId: 'community',
      nameAr: 'مساعد إدارة المجتمع',
      nameEn: 'Community Assistant',
      purposeAr: 'تصنيف التعليقات واقتراح ردود متزنة تُعرض للاعتماد البشري.',
      purposeEn: 'Classifies comments and drafts responses for human review.',
      allowedTools: ['inbox:read', 'inbox:suggest'],
      permissionLevel: 'APPROVAL_REQUIRED',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 30,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_support`,
      workspaceId,
      roleId: 'support',
      nameAr: 'مساعد دعم العملاء والمبيعات',
      nameEn: 'Customer Support Assistant',
      purposeAr: 'تأهيل العملاء المحتملين واقتراح ردود مستندة فقط إلى ملف Brand DNA المعتمد.',
      purposeEn: 'Qualifies leads and suggests replies grounded in Brand DNA.',
      allowedTools: ['inbox:read', 'inbox:suggest', 'crm:read'],
      permissionLevel: 'APPROVAL_REQUIRED',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 30,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_campaign`,
      workspaceId,
      roleId: 'campaign_planner',
      nameAr: 'مخطط الحملات التسويقية',
      nameEn: 'Campaign Planner',
      purposeAr: 'تنظيم الحملات الموسمية وحملات المنتجات وربطها بمخرجات المحتوى.',
      purposeEn: 'Structures seasonal and product campaigns across channels.',
      allowedTools: ['campaigns:draft', 'brand:read'],
      permissionLevel: 'DRAFT_ONLY',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 15,
      runsToday: 0,
    },
    {
      id: `${workspaceId}_ag_workflow`,
      workspaceId,
      roleId: 'workflow_coordinator',
      nameAr: 'منسّق مسارات الأتمتة',
      nameEn: 'Workflow Coordinator',
      purposeAr: 'مراقبة المسارات المؤتمتة ومنع التكرار أو الحلقات غير المنضبطة.',
      purposeEn: 'Coordinates bounded workflows and prevents runaway loops.',
      allowedTools: ['workflows:read', 'audit:read'],
      permissionLevel: 'APPROVAL_REQUIRED',
      enabled: true,
      requireHumanApproval: true,
      dailyLimit: 20,
      runsToday: 0,
    },
  ];
}

function buildInitialState(): SaasState {
  const now = new Date().toISOString();
  const wsId = DEFAULT_WORKSPACE_ID;

  return {
    users: [
      {
        id: 'usr_owner_main',
        email: 'owner@mghal.local',
        fullName: 'المالك التنفيذي — M.GH.AL',
        passwordHash: hashPassword('owner-managed-via-env'),
        emailVerified: true,
        preferredLang: 'ar',
        createdAt: now,
      },
    ],
    workspaces: [
      {
        id: wsId,
        name: 'مساحة عمل M.GH.AL الرئيسية',
        businessName: 'M.GH.AL Content & Commerce OS',
        businessCategory: 'إدارة المحتوى والتجارة الرقمية',
        persona: 'BUSINESS',
        country: 'اليمن',
        timezone: 'Asia/Aden',
        language: 'ar',
        planTier: 'FREE',
        billingInterval: 'monthly',
        onboardingStep: 1,
        onboardingCompleted: false,
        onboardingChecklist: {
          workspaceCreated: true,
          brandConfigured: false,
          channelsConnected: false,
          teamInvited: false,
          firstContentCreated: false,
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    members: [
      {
        id: 'mem_owner_main',
        workspaceId: wsId,
        userId: 'usr_owner_main',
        email: 'owner@mghal.local',
        fullName: 'المالك التنفيذي — M.GH.AL',
        role: 'OWNER',
        suspended: false,
        joinedAt: now,
      },
    ],
    invitations: [],
    usage: [
      {
        workspaceId: wsId,
        periodKey: currentPeriodKey(),
        contentItemsCreated: 0,
        aiGenerationsUsed: 0,
        storageUsedMb: 4,
        automationRuns: 0,
        inboxMessagesSent: 0,
      },
    ],
    conversations: [
      {
        id: 'conv_welcome_tg',
        workspaceId: wsId,
        customerName: 'عميل تجريبي (تيليجرام)',
        customerHandle: '@demo_inquiry',
        channel: 'TELEGRAM',
        status: 'OPEN',
        priority: 'NORMAL',
        unreadCount: 1,
        tags: ['استفسار-مبيعات'],
        capabilityNote: 'يتطلب تفعيل TELEGRAM_BOT_TOKEN لإرسال ردود فعلية عبر Telegram Bot API.',
        canSendDirectReply: Boolean(process.env.TELEGRAM_BOT_TOKEN),
        messages: [
          {
            id: 'msg_1',
            senderType: 'CUSTOMER',
            senderName: 'عميل تجريبي',
            body: 'السلام عليكم، كيف يمكنني ربط متجري ومنشوراتي بالمنصة بدون تكاليف شهرية؟',
            createdAt: now,
          },
        ],
        updatedAt: now,
      },
    ],
    campaigns: [
      {
        id: 'camp_launch_q1',
        workspaceId: wsId,
        name: 'حملة الإطلاق التأسيسية (عضوية — صفر ريال)',
        type: 'CONTENT',
        goal: 'نشر محتوى منتظم عبر القنوات الخمس وتأهيل العملاء المحتملين عضوياً.',
        audience: 'أصحاب المتاجر وصناع المحتوى العرب',
        channels: ['FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'TELEGRAM'],
        status: 'DRAFT',
        startDate: now.slice(0, 10),
        endDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
        contentCount: 0,
        createdAt: now,
        updatedAt: now,
      },
    ],
    agents: buildDefaultAgents(wsId),
    agentExecutions: [],
    workflows: [
      {
        id: 'wf_approved_publish',
        workspaceId: wsId,
        name: 'نشر تلقائي بعد الاعتماد البشري',
        trigger: 'عند تغيير حالة المحتوى إلى APPROVED',
        condition: 'القناة متصلة ومفاتيحها صالحة',
        action: 'إدراج في صف الجدولة بتوقيت Asia/Aden وإشعار المالك',
        enabled: true,
        maxRunsPerHour: 20,
        runsThisHour: 0,
        requireApproval: true,
        createdAt: now,
      },
      {
        id: 'wf_inbox_triage',
        workspaceId: wsId,
        name: 'تصنيف رسائل العملاء واقتراح رد',
        trigger: 'عند وصول رسالة جديدة في الصندوق الموحد',
        condition: 'الرسالة غير مقروءة',
        action: 'تصنيف النية وتجهيز رد مقترح ينتظر الموافقة البشرية',
        enabled: true,
        maxRunsPerHour: 30,
        runsThisHour: 0,
        requireApproval: true,
        createdAt: now,
      },
    ],
    notifications: [
      {
        id: 'notif_init_security',
        workspaceId: wsId,
        category: 'SECURITY',
        title: 'بيئة الصفر ريال مفعّلة',
        body: 'تم تفعيل الخطة المجانية مع حماية الجلسات وقيود الاستهلاك الآمنة.',
        href: '/app/billing',
        read: false,
        createdAt: now,
      },
    ],
    media: [
      {
        id: 'media_brand_crest',
        workspaceId: wsId,
        title: 'شعار المنصة الرسمي (Crest)',
        folder: 'الهوية البصرية',
        mediaType: 'IMAGE',
        mimeType: 'image/jpeg',
        sizeKb: 534,
        url: '/brand/crest.jpg',
        tags: ['شعار', 'هوية'],
        createdAt: now,
      },
      {
        id: 'media_brand_hero',
        workspaceId: wsId,
        title: 'غلاف مركز القيادة',
        folder: 'الهوية البصرية',
        mediaType: 'IMAGE',
        mimeType: 'image/jpeg',
        sizeKb: 601,
        url: '/brand/hero-command-center.jpg',
        tags: ['غلاف', 'لوحة'],
        createdAt: now,
      },
    ],
    sessions: [
      {
        id: 'sess_current',
        workspaceId: wsId,
        deviceLabel: 'الجلسة الحالية (HttpOnly Session)',
        ipMasked: '127.0.0.*',
        createdAt: now,
        lastActiveAt: now,
        revoked: false,
      },
    ],
    resetTokens: [],
  };
}

async function loadState(): Promise<SaasState> {
  const existing = await readJsonFileSafe<SaasState | null>(STORE_FILE, null);
  if (existing && Array.isArray(existing.workspaces) && existing.workspaces.length > 0) {
    return existing;
  }
  const initial = buildInitialState();
  await writeJsonFileSafe(STORE_FILE, initial);
  return initial;
}

async function saveState(state: SaasState): Promise<void> {
  await writeJsonFileSafe(STORE_FILE, state);
}

export async function getWorkspaces(): Promise<SaasWorkspace[]> {
  const state = await loadState();
  return state.workspaces;
}

export async function getWorkspaceById(workspaceId: string): Promise<SaasWorkspace> {
  const state = await loadState();
  const found = state.workspaces.find((w) => w.id === workspaceId) ?? state.workspaces[0];
  return found;
}

export async function createWorkspace(input: {
  name: string;
  businessName?: string;
  businessCategory?: string;
  persona?: SaasWorkspace['persona'];
  country?: string;
  timezone?: string;
  language?: 'ar' | 'en';
  ownerEmail?: string;
  ownerName?: string;
}): Promise<SaasWorkspace> {
  const state = await loadState();
  const now = new Date().toISOString();
  const id = `ws_${crypto.randomBytes(4).toString('hex')}`;
  const ws: SaasWorkspace = {
    id,
    name: input.name.trim(),
    businessName: input.businessName?.trim(),
    businessCategory: input.businessCategory?.trim() || 'تجارة ومحتوى رقمي',
    persona: input.persona ?? 'BUSINESS',
    country: input.country?.trim() || 'اليمن',
    timezone: input.timezone?.trim() || 'Asia/Aden',
    language: input.language ?? 'ar',
    planTier: 'FREE',
    billingInterval: 'monthly',
    onboardingStep: 2,
    onboardingCompleted: false,
    onboardingChecklist: {
      workspaceCreated: true,
      brandConfigured: false,
      channelsConnected: false,
      teamInvited: false,
      firstContentCreated: false,
    },
    createdAt: now,
    updatedAt: now,
  };
  state.workspaces.push(ws);
  state.members.push({
    id: `mem_${crypto.randomBytes(4).toString('hex')}`,
    workspaceId: id,
    userId: 'usr_owner_main',
    email: input.ownerEmail || 'owner@mghal.local',
    fullName: input.ownerName || 'المالك التنفيذي',
    role: 'OWNER',
    suspended: false,
    joinedAt: now,
  });
  state.usage.push({
    workspaceId: id,
    periodKey: currentPeriodKey(),
    contentItemsCreated: 0,
    aiGenerationsUsed: 0,
    storageUsedMb: 0,
    automationRuns: 0,
    inboxMessagesSent: 0,
  });
  state.agents.push(...buildDefaultAgents(id));
  await saveState(state);
  return ws;
}

export async function updateWorkspace(
  workspaceId: string,
  role: WorkspaceRole,
  patch: Partial<
    Pick<
      SaasWorkspace,
      | 'name'
      | 'businessName'
      | 'businessCategory'
      | 'persona'
      | 'country'
      | 'timezone'
      | 'language'
      | 'onboardingStep'
      | 'onboardingCompleted'
      | 'onboardingChecklist'
    >
  >
): Promise<SaasWorkspace> {
  assertPermission(role, 'workspace:update');
  const state = await loadState();
  const ws = state.workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new Error('WORKSPACE_NOT_FOUND');
  assertTenantScope(workspaceId, ws.id);

  Object.assign(ws, {
    ...patch,
    onboardingChecklist: patch.onboardingChecklist
      ? { ...ws.onboardingChecklist, ...patch.onboardingChecklist }
      : ws.onboardingChecklist,
    updatedAt: new Date().toISOString(),
  });
  await saveState(state);
  return ws;
}

export async function deleteWorkspace(workspaceId: string, role: WorkspaceRole): Promise<boolean> {
  assertPermission(role, 'workspace:delete');
  const state = await loadState();
  if (state.workspaces.length <= 1) {
    throw new Error('CANNOT_DELETE_LAST_WORKSPACE');
  }
  const idx = state.workspaces.findIndex((w) => w.id === workspaceId);
  if (idx === -1) return false;
  state.workspaces.splice(idx, 1);
  state.members = state.members.filter((m) => m.workspaceId !== workspaceId);
  state.campaigns = state.campaigns.filter((c) => c.workspaceId !== workspaceId);
  state.conversations = state.conversations.filter((c) => c.workspaceId !== workspaceId);
  state.agents = state.agents.filter((a) => a.workspaceId !== workspaceId);
  state.workflows = state.workflows.filter((w) => w.workspaceId !== workspaceId);
  state.notifications = state.notifications.filter((n) => n.workspaceId !== workspaceId);
  state.media = state.media.filter((m) => m.workspaceId !== workspaceId);
  await saveState(state);
  return true;
}

export async function registerUserAccount(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ user: Omit<SaasUser, 'passwordHash'>; workspace: SaasWorkspace }> {
  const state = await loadState();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (state.users.some((u) => u.email === normalizedEmail)) {
    throw new Error('EMAIL_ALREADY_REGISTERED');
  }
  const now = new Date().toISOString();
  const user: SaasUser = {
    id: `usr_${crypto.randomBytes(5).toString('hex')}`,
    email: normalizedEmail,
    fullName: input.fullName.trim(),
    passwordHash: hashPassword(input.password),
    emailVerified: false,
    preferredLang: 'ar',
    createdAt: now,
  };
  state.users.push(user);
  await saveState(state);
  const workspace = await createWorkspace({
    name: `مساحة ${user.fullName}`,
    ownerEmail: user.email,
    ownerName: user.fullName,
  });
  const { passwordHash: _ignored, ...safeUser } = user;
  void _ignored;
  return { user: safeUser, workspace };
}

export async function createPasswordResetToken(email: string): Promise<{ issued: boolean }> {
  const state = await loadState();
  const normalized = email.trim().toLowerCase();
  const exists = state.users.some((u) => u.email === normalized);
  if (!exists) {
    // Never leak whether email exists
    return { issued: false };
  }
  const rawToken = crypto.randomBytes(24).toString('hex');
  state.resetTokens.push({
    email: normalized,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
    used: false,
  });
  await saveState(state);
  return { issued: true };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string): Promise<boolean> {
  const state = await loadState();
  const hashed = hashToken(rawToken);
  const record = state.resetTokens.find(
    (r) => r.tokenHash === hashed && !r.used && new Date(r.expiresAt).getTime() > Date.now()
  );
  if (!record) return false;
  const user = state.users.find((u) => u.email === record.email);
  if (!user) return false;
  user.passwordHash = hashPassword(newPassword);
  record.used = true;
  await saveState(state);
  return true;
}

export async function getUsageForWorkspace(workspaceId: string): Promise<UsageCounters> {
  const state = await loadState();
  const periodKey = currentPeriodKey();
  let record = state.usage.find((u) => u.workspaceId === workspaceId && u.periodKey === periodKey);
  if (!record) {
    record = {
      workspaceId,
      periodKey,
      contentItemsCreated: 0,
      aiGenerationsUsed: 0,
      storageUsedMb: 0,
      automationRuns: 0,
      inboxMessagesSent: 0,
    };
    state.usage.push(record);
    await saveState(state);
  }
  return record;
}

export async function checkAndConsumeQuota(
  workspaceId: string,
  metric: 'contentItemsCreated' | 'aiGenerationsUsed' | 'automationRuns'
): Promise<{ allowed: boolean; remaining: number; limit: number }> {
  const state = await loadState();
  const ws = state.workspaces.find((w) => w.id === workspaceId) ?? state.workspaces[0];
  const plan = getPlanByTier(ws.planTier);
  const periodKey = currentPeriodKey();
  let usage = state.usage.find((u) => u.workspaceId === ws.id && u.periodKey === periodKey);
  if (!usage) {
    usage = {
      workspaceId: ws.id,
      periodKey,
      contentItemsCreated: 0,
      aiGenerationsUsed: 0,
      storageUsedMb: 0,
      automationRuns: 0,
      inboxMessagesSent: 0,
    };
    state.usage.push(usage);
  }

  const limitMap = {
    contentItemsCreated: plan.limits.monthlyContentItems,
    aiGenerationsUsed: plan.limits.monthlyAiGenerations,
    automationRuns: plan.limits.automationRunsPerMonth,
  };
  const limit = limitMap[metric];
  if (usage[metric] >= limit) {
    return { allowed: false, remaining: 0, limit };
  }
  usage[metric] += 1;
  await saveState(state);
  return { allowed: true, remaining: Math.max(0, limit - usage[metric]), limit };
}

export async function requestPlanChange(
  workspaceId: string,
  role: WorkspaceRole,
  targetTier: PlanTier
): Promise<{
  applied: boolean;
  workspace: SaasWorkspace;
  message: string;
}> {
  assertPermission(role, 'billing:manage');
  const state = await loadState();
  const ws = state.workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new Error('WORKSPACE_NOT_FOUND');

  if (targetTier === 'FREE') {
    ws.planTier = 'FREE';
    ws.updatedAt = new Date().toISOString();
    await saveState(state);
    return {
      applied: true,
      workspace: ws,
      message: 'تم تثبيت الخطة المجانية (صفر ريال) بنجاح.',
    };
  }

  // Never simulate paid payment or silently activate a paid tier
  return {
    applied: false,
    workspace: ws,
    message:
      'لم يتم تفعيل أي اشتراك مدفوع: لا توجد بوابة دفع مفعّلة ولا يتم خصم أي مبالغ أو محاكاة مدفوعات. تبقى مساحتك على الخطة المجانية (صفر ريال).',
  };
}

// --- INBOX ---
export async function listConversations(workspaceId: string): Promise<InboxConversationRecord[]> {
  const state = await loadState();
  return state.conversations
    .filter((c) => c.workspaceId === workspaceId)
    .map((c) => ({
      ...c,
      canSendDirectReply:
        c.channel === 'TELEGRAM'
          ? Boolean(process.env.TELEGRAM_BOT_TOKEN)
          : c.channel === 'WHATSAPP'
            ? Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
            : false,
    }));
}

export async function replyOrUpdateConversation(
  workspaceId: string,
  role: WorkspaceRole,
  conversationId: string,
  action:
    | { type: 'REPLY'; body: string; internalNote?: boolean; aiSuggested?: boolean }
    | { type: 'STATUS'; status: InboxConversationRecord['status'] }
    | { type: 'ASSIGN'; assignedTo: string }
    | { type: 'TAG'; tag: string }
): Promise<InboxConversationRecord> {
  assertPermission(role, 'inbox:reply');
  const state = await loadState();
  const conv = state.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new Error('CONVERSATION_NOT_FOUND');
  assertTenantScope(workspaceId, conv.workspaceId);

  const now = new Date().toISOString();
  if (action.type === 'REPLY') {
    conv.messages.push({
      id: `msg_${crypto.randomBytes(4).toString('hex')}`,
      senderType: 'AGENT',
      senderName: action.internalNote ? 'ملاحظة داخلية للفريق' : 'فريق الرد',
      body: action.body.trim(),
      internalNote: Boolean(action.internalNote),
      aiSuggested: Boolean(action.aiSuggested),
      createdAt: now,
    });
    conv.unreadCount = 0;
  } else if (action.type === 'STATUS') {
    conv.status = action.status;
  } else if (action.type === 'ASSIGN') {
    conv.assignedTo = action.assignedTo.trim();
  } else if (action.type === 'TAG') {
    const clean = action.tag.trim();
    if (clean && !conv.tags.includes(clean)) conv.tags.push(clean);
  }
  conv.updatedAt = now;
  await saveState(state);
  return conv;
}

// --- CAMPAIGNS ---
export async function listCampaigns(workspaceId: string): Promise<CampaignRecord[]> {
  const state = await loadState();
  return state.campaigns.filter((c) => c.workspaceId === workspaceId);
}

export async function createCampaign(
  workspaceId: string,
  role: WorkspaceRole,
  input: Omit<CampaignRecord, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt' | 'contentCount'>
): Promise<CampaignRecord> {
  assertPermission(role, 'campaigns:manage');
  const state = await loadState();
  const now = new Date().toISOString();
  const rec: CampaignRecord = {
    ...input,
    id: `camp_${crypto.randomBytes(4).toString('hex')}`,
    workspaceId,
    contentCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  state.campaigns.unshift(rec);
  await saveState(state);
  return rec;
}

export async function updateCampaignStatus(
  workspaceId: string,
  role: WorkspaceRole,
  campaignId: string,
  status: CampaignRecord['status']
): Promise<CampaignRecord> {
  assertPermission(role, 'campaigns:manage');
  const state = await loadState();
  const camp = state.campaigns.find((c) => c.id === campaignId);
  if (!camp) throw new Error('CAMPAIGN_NOT_FOUND');
  assertTenantScope(workspaceId, camp.workspaceId);
  camp.status = status;
  camp.updatedAt = new Date().toISOString();
  await saveState(state);
  return camp;
}

// --- AGENTS ---
export async function listAgents(workspaceId: string): Promise<{
  agents: AgentConfigRecord[];
  executions: AgentExecutionRecord[];
}> {
  const state = await loadState();
  let agents = state.agents.filter((a) => a.workspaceId === workspaceId);
  if (agents.length === 0) {
    agents = buildDefaultAgents(workspaceId);
    state.agents.push(...agents);
    await saveState(state);
  }
  const executions = state.agentExecutions
    .filter((e) => e.workspaceId === workspaceId)
    .slice(0, 30);
  return { agents, executions };
}

export async function updateAgentConfig(
  workspaceId: string,
  role: WorkspaceRole,
  agentId: string,
  patch: { enabled?: boolean; requireHumanApproval?: boolean }
): Promise<AgentConfigRecord> {
  assertPermission(role, 'agents:configure');
  const state = await loadState();
  const agent = state.agents.find((a) => a.id === agentId);
  if (!agent) throw new Error('AGENT_NOT_FOUND');
  assertTenantScope(workspaceId, agent.workspaceId);
  if (typeof patch.enabled === 'boolean') agent.enabled = patch.enabled;
  if (typeof patch.requireHumanApproval === 'boolean') {
    agent.requireHumanApproval = patch.requireHumanApproval;
  }
  await saveState(state);
  return agent;
}

export async function runAgentTask(
  workspaceId: string,
  role: WorkspaceRole,
  agentId: string,
  taskPrompt: string
): Promise<AgentExecutionRecord> {
  assertPermission(role, 'agents:run');
  const state = await loadState();
  const agent = state.agents.find((a) => a.id === agentId);
  if (!agent) throw new Error('AGENT_NOT_FOUND');
  assertTenantScope(workspaceId, agent.workspaceId);

  if (!agent.enabled) {
    throw new Error('AGENT_DISABLED');
  }
  if (agent.runsToday >= agent.dailyLimit) {
    throw new Error('AGENT_DAILY_LIMIT_REACHED');
  }

  const quota = await checkAndConsumeQuota(workspaceId, 'aiGenerationsUsed');
  if (!quota.allowed) {
    throw new Error('WORKSPACE_AI_QUOTA_EXCEEDED');
  }

  const now = new Date().toISOString();
  agent.runsToday += 1;
  agent.lastRunAt = now;
  const status: AgentExecutionRecord['status'] = agent.requireHumanApproval
    ? 'PENDING_APPROVAL'
    : 'COMPLETED';
  agent.lastStatus = status === 'COMPLETED' ? 'SUCCESS' : 'PENDING_APPROVAL';

  const exec: AgentExecutionRecord = {
    id: `exec_${crypto.randomBytes(4).toString('hex')}`,
    workspaceId,
    roleId: agent.roleId,
    taskPrompt: taskPrompt.trim(),
    status,
    resultSummary: agent.requireHumanApproval
      ? `تم تجهيز مسودة المهمة بواسطة (${agent.nameAr}) ضمن صلاحية ${agent.permissionLevel} وتنتظر اعتمادك البشري قبل أي إجراء خارجي.`
      : `تم تنفيذ مهمة القراءة والتحليل بنجاح بواسطة (${agent.nameAr}) ضمن الأدوات المصرح بها: ${agent.allowedTools.join(', ')}.`,
    createdAt: now,
  };
  state.agentExecutions.unshift(exec);
  await saveState(state);
  return exec;
}

// --- WORKFLOWS ---
export async function listWorkflows(workspaceId: string): Promise<WorkflowRecord[]> {
  const state = await loadState();
  return state.workflows.filter((w) => w.workspaceId === workspaceId);
}

export async function createWorkflow(
  workspaceId: string,
  role: WorkspaceRole,
  input: { name: string; trigger: string; condition: string; action: string; maxRunsPerHour?: number }
): Promise<WorkflowRecord> {
  assertPermission(role, 'automation:manage');
  const state = await loadState();
  const boundedMax = Math.min(Math.max(1, Number(input.maxRunsPerHour ?? 15)), 50);
  const wf: WorkflowRecord = {
    id: `wf_${crypto.randomBytes(4).toString('hex')}`,
    workspaceId,
    name: input.name.trim(),
    trigger: input.trigger.trim(),
    condition: input.condition.trim(),
    action: input.action.trim(),
    enabled: true,
    maxRunsPerHour: boundedMax,
    runsThisHour: 0,
    requireApproval: true,
    createdAt: new Date().toISOString(),
  };
  state.workflows.unshift(wf);
  await saveState(state);
  return wf;
}

export async function toggleOrRunWorkflow(
  workspaceId: string,
  role: WorkspaceRole,
  workflowId: string,
  mode: 'TOGGLE' | 'RUN'
): Promise<WorkflowRecord> {
  assertPermission(role, 'automation:manage');
  const state = await loadState();
  const wf = state.workflows.find((w) => w.id === workflowId);
  if (!wf) throw new Error('WORKFLOW_NOT_FOUND');
  assertTenantScope(workspaceId, wf.workspaceId);

  if (mode === 'TOGGLE') {
    wf.enabled = !wf.enabled;
  } else {
    if (!wf.enabled) throw new Error('WORKFLOW_PAUSED');
    if (wf.runsThisHour >= wf.maxRunsPerHour) {
      wf.lastStatus = 'RATE_LIMITED';
      await saveState(state);
      throw new Error('WORKFLOW_LOOP_GUARD_LIMIT');
    }
    const quota = await checkAndConsumeQuota(workspaceId, 'automationRuns');
    if (!quota.allowed) throw new Error('WORKSPACE_AUTOMATION_QUOTA_EXCEEDED');
    wf.runsThisHour += 1;
    wf.lastRunAt = new Date().toISOString();
    wf.lastStatus = 'SUCCESS';
  }
  await saveState(state);
  return wf;
}

// --- TEAM & INVITATIONS ---
export async function listTeam(workspaceId: string): Promise<{
  members: WorkspaceMemberRecord[];
  invitations: WorkspaceInviteRecord[];
}> {
  const state = await loadState();
  return {
    members: state.members.filter((m) => m.workspaceId === workspaceId),
    invitations: state.invitations.filter((i) => i.workspaceId === workspaceId),
  };
}

export async function inviteTeamMember(
  workspaceId: string,
  actorRole: WorkspaceRole,
  email: string,
  targetRole: WorkspaceRole
): Promise<{ invitation: WorkspaceInviteRecord; inviteToken: string }> {
  assertPermission(actorRole, 'team:manage');
  if (targetRole === 'OWNER' && actorRole !== 'OWNER') {
    throw new Error('ONLY_OWNER_CAN_ASSIGN_OWNER');
  }
  const state = await loadState();
  const rawToken = crypto.randomBytes(16).toString('hex');
  const inv: WorkspaceInviteRecord = {
    id: `inv_${crypto.randomBytes(4).toString('hex')}`,
    workspaceId,
    email: email.trim().toLowerCase(),
    role: targetRole,
    tokenHash: hashToken(rawToken),
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
    createdAt: new Date().toISOString(),
  };
  state.invitations.unshift(inv);
  await saveState(state);
  return { invitation: inv, inviteToken: rawToken };
}

export async function mutateTeam(
  workspaceId: string,
  actorRole: WorkspaceRole,
  action:
    | { type: 'CHANGE_ROLE'; memberId: string; role: WorkspaceRole }
    | { type: 'SUSPEND'; memberId: string }
    | { type: 'REMOVE'; memberId: string }
    | { type: 'REVOKE_INVITE'; inviteId: string }
): Promise<boolean> {
  assertPermission(actorRole, 'team:manage');
  const state = await loadState();
  if (action.type === 'REVOKE_INVITE') {
    const inv = state.invitations.find((i) => i.id === action.inviteId);
    if (!inv) return false;
    assertTenantScope(workspaceId, inv.workspaceId);
    inv.status = 'REVOKED';
    await saveState(state);
    return true;
  }
  const member = state.members.find((m) => m.id === action.memberId);
  if (!member) return false;
  assertTenantScope(workspaceId, member.workspaceId);
  if (member.role === 'OWNER' && actorRole !== 'OWNER') {
    throw new Error('CANNOT_MODIFY_OWNER');
  }
  if (action.type === 'CHANGE_ROLE') member.role = action.role;
  if (action.type === 'SUSPEND') member.suspended = !member.suspended;
  if (action.type === 'REMOVE') {
    if (member.role === 'OWNER') throw new Error('CANNOT_REMOVE_OWNER');
    state.members = state.members.filter((m) => m.id !== member.id);
  }
  await saveState(state);
  return true;
}

// --- NOTIFICATIONS ---
export async function listNotifications(workspaceId: string): Promise<NotificationRecord[]> {
  const state = await loadState();
  return state.notifications.filter((n) => n.workspaceId === workspaceId);
}

export async function markNotificationsRead(
  workspaceId: string,
  notificationId?: string
): Promise<NotificationRecord[]> {
  const state = await loadState();
  for (const n of state.notifications) {
    if (n.workspaceId !== workspaceId) continue;
    if (!notificationId || n.id === notificationId) {
      n.read = true;
    }
  }
  await saveState(state);
  return state.notifications.filter((n) => n.workspaceId === workspaceId);
}

// --- MEDIA ---
export async function listMedia(workspaceId: string): Promise<MediaLibraryItem[]> {
  const state = await loadState();
  return state.media.filter((m) => m.workspaceId === workspaceId);
}

export async function addMediaRecord(
  workspaceId: string,
  role: WorkspaceRole,
  item: Omit<MediaLibraryItem, 'id' | 'workspaceId' | 'createdAt'>
): Promise<MediaLibraryItem> {
  assertPermission(role, 'content:create');
  const state = await loadState();
  const created: MediaLibraryItem = {
    ...item,
    id: `med_${crypto.randomBytes(4).toString('hex')}`,
    workspaceId,
    createdAt: new Date().toISOString(),
  };
  state.media.unshift(created);
  await saveState(state);
  return created;
}

export async function deleteMediaRecord(
  workspaceId: string,
  role: WorkspaceRole,
  mediaId: string
): Promise<boolean> {
  assertPermission(role, 'content:delete');
  const state = await loadState();
  const target = state.media.find((m) => m.id === mediaId);
  if (!target) return false;
  assertTenantScope(workspaceId, target.workspaceId);
  state.media = state.media.filter((m) => m.id !== mediaId);
  await saveState(state);
  return true;
}

// --- SECURITY SESSIONS & DATA EXPORT ---
export async function listSessions(workspaceId: string): Promise<ActiveSessionRecord[]> {
  const state = await loadState();
  return state.sessions.filter((s) => s.workspaceId === workspaceId);
}

export async function revokeSession(
  workspaceId: string,
  role: WorkspaceRole,
  sessionId: string
): Promise<boolean> {
  assertPermission(role, 'security:audit');
  const state = await loadState();
  const sess = state.sessions.find((s) => s.id === sessionId);
  if (!sess) return false;
  assertTenantScope(workspaceId, sess.workspaceId);
  sess.revoked = true;
  await saveState(state);
  return true;
}

export async function exportWorkspaceBundle(workspaceId: string, role: WorkspaceRole) {
  assertPermission(role, 'workspace:read');
  const state = await loadState();
  const ws = state.workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new Error('WORKSPACE_NOT_FOUND');
  return {
    exportedAt: new Date().toISOString(),
    workspace: ws,
    members: state.members.filter((m) => m.workspaceId === workspaceId),
    campaigns: state.campaigns.filter((c) => c.workspaceId === workspaceId),
    workflows: state.workflows.filter((w) => w.workspaceId === workspaceId),
    agents: state.agents.filter((a) => a.workspaceId === workspaceId),
    notifications: state.notifications.filter((n) => n.workspaceId === workspaceId),
  };
}
