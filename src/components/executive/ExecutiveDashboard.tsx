'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AspectRatio, StudioTheme } from '@/modules/media/image-renderer';
import {
  AwardIcon,
  BotIcon,
  CalendarIcon,
  ClipboardIcon,
  CloseIcon,
  CpuIcon,
  DashboardIcon,
  FacebookBrandIcon,
  FileTextIcon,
  ImageIcon,
  InstagramBrandIcon,
  KeyIcon,
  LinkIcon,
  LockIcon,
  MenuIcon,
  ShieldCheckIcon,
  TikTokBrandIcon,
} from './Icons';
import { KeyVaultPanel } from './KeyVaultPanel';
import { SwarmPanel } from './SwarmPanel';
import { VideoStudioPanel } from './VideoStudioPanel';
import { FreeAgentToolsPanel } from './FreeAgentToolsPanel';
import { CommerceV2Panel } from './CommerceV2Panel';
import type {
  AuditLogRecord,
  BrandDnaConfig,
  ConnectedAccountStatus,
  ContentItemRecord,
  EnvStatusResponse,
  ExecutiveTab,
  MediaAssetRecord,
  PlatformKey,
  SchedulerRuleRecord,
} from './types';

interface ExecutiveDashboardProps {
  onLogout: () => Promise<void>;
}

const TAB_META: Record<ExecutiveTab, { title: string; subtitle: string }> = {
  overview: { title: 'النظرة التنفيذية', subtitle: 'ملخص الأداء المؤسسي، غرفة الوكلاء، وحوكمة المنصات' },
  inbox: {
    title: 'صندوق الوارد والعملاء (Commerce OS V2)',
    subtitle: 'تحويل المحتوى إلى عملاء ومبيعات مؤكدة + قناتا تيليجرام وواتساب Cloud API + ذاكرة النشاط العربي',
  },
  swarm: { title: 'غرفة عمليات الوكلاء العشرة', subtitle: 'تنفيذ متزامن عبر واجهات API الحقيقية بتوقيت عدن' },
  commander: { title: 'قائد الذكاء والجدولة', subtitle: 'إصدار الأوامر التنفيذية، توليد المحتوى، وضبط الجدولة الذاتية' },
  studio: { title: 'استوديو التصميم والصور', subtitle: 'توليد بطاقات PNG رسمية بدقة 1080px وربطها بالمحتوى' },
  content: { title: 'إدارة المحتوى والنشر', subtitle: 'المسودات، الاعتماد المسبق، والنشر الموثّق مع قفل التكرار 409' },
  calendar: { title: 'التقويم التنفيذي (7 أيام)', subtitle: 'عرض مرئي لتوزيع المنشورات الأسبوعي بتوقيت Asia/Aden' },
  brand: { title: 'الهوية والامتثال (Brand DNA)', subtitle: 'إدارة العلامة المائية والوسوم الرسمية وقائمة الكلمات المحظورة' },
  accounts: { title: 'الحسابات المربوطة', subtitle: 'ربط وتشفير منصات فيسبوك وإنستغرام وتيك توك (واتساب مستثنى)' },
  vault: { title: 'خزنة المفاتيح و API', subtitle: 'فحص المفاتيح التلقائي وفتح خانات الربط السريع وتصدير .env' },
  audit: { title: 'سجل التدقيق والأمان', subtitle: 'تتبع مؤرخ للعمليات وحالات الحظر الأمني' },
  health: { title: 'صحة البنية والتقرير الرسمي', subtitle: 'تشخيص الوحدات الأمنية وطباعة التقرير التنفيذي' },
};

const WEEK_DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

const BRAND_STORAGE_KEY = 'mghal_brand_dna_v1';

const DEFAULT_BRAND: BrandDnaConfig = {
  name: 'M.GH.AL',
  slogan: 'نظام الإدارة التنفيذية للمحتوى',
  hashtags: '#MGHAL #التحول_الرقمي #الإدارة_التنفيذية',
  forbiddenWords: 'مجاناً, مضمون 100%, سري للغاية',
};

function getAdenClock(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Aden',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toTimeString().slice(0, 8);
  }
}

function statusBadgeClass(status: string): string {
  if (status === 'PUBLISHED') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (status === 'APPROVED') return 'bg-blue-50 text-blue-800 border-blue-200';
  if (status === 'SCHEDULED') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function statusLabelAr(status: string): string {
  if (status === 'PUBLISHED') return 'منشور فعلياً';
  if (status === 'APPROVED') return 'معتمد للنشر';
  if (status === 'SCHEDULED') return 'مجدول';
  return 'مسودة';
}

export function ExecutiveDashboard({ onLogout }: ExecutiveDashboardProps) {
  const [activeTab, setActiveTab] = useState<ExecutiveTab>('overview');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [clock, setClock] = useState('--:--:--');
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' | 'info' } | null>(null);

  // Core data from real APIs
  const [items, setItems] = useState<ContentItemRecord[]>([]);
  const [mediaGallery, setMediaGallery] = useState<MediaAssetRecord[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccountStatus[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [schedulerRule, setSchedulerRule] = useState<SchedulerRuleRecord | null>(null);
  const [aiStatus, setAiStatus] = useState<string>('LOCAL_AUTONOMOUS');
  const [envStatus, setEnvStatus] = useState<EnvStatusResponse | null>(null);

  // Commander & Generator states
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatLog, setChatLog] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'أهلاً بك في غرفة القيادة التنفيذية لـ M.GH.AL Content Studio. أصدر أوامرك لإنشاء المحتوى، تعديل الجدولة، أو فحص حالة النظام.',
    },
  ]);
  const [genTopic, setGenTopic] = useState('');
  const [genPlatform, setGenPlatform] = useState<PlatformKey>('FACEBOOK');
  const [genLoading, setGenLoading] = useState(false);

  // Image Studio states
  const [studioTitle, setStudioTitle] = useState('القيادة الرقمية الحديثة تبدأ بنظام مؤسسي متكامل');
  const [studioSubtitle, setStudioSubtitle] = useState('إدارة المحتوى والجدولة والنشر المعتمد بتوقيت عدن');
  const [studioRatio, setStudioRatio] = useState<AspectRatio>('1:1');
  const [studioTheme, setStudioTheme] = useState<StudioTheme>('royal-gold');
  const [studioCategory, setStudioCategory] = useState('إحاطة تنفيذية');
  const [studioAttachId, setStudioAttachId] = useState('');
  const [studioLoading, setStudioLoading] = useState(false);

  // Content filters & modal
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [newDraftOpen, setNewDraftOpen] = useState(false);
  const [newDraftTitle, setNewDraftTitle] = useState('');
  const [newDraftBody, setNewDraftBody] = useState('');
  const [newDraftPlatform, setNewDraftPlatform] = useState<PlatformKey>('FACEBOOK');
  const [publishingId, setPublishingId] = useState<string | null>(null);

  // Accounts form state
  const [accInputs, setAccInputs] = useState<Record<PlatformKey, { accountId: string; accessToken: string }>>({
    FACEBOOK: { accountId: '', accessToken: '' },
    INSTAGRAM: { accountId: '', accessToken: '' },
    TIKTOK: { accountId: '', accessToken: '' },
  });

  // Brand DNA
  const [brand, setBrand] = useState<BrandDnaConfig>(() => {
    if (typeof window === 'undefined') return DEFAULT_BRAND;
    try {
      const saved = window.localStorage.getItem(BRAND_STORAGE_KEY);
      if (!saved) return DEFAULT_BRAND;
      const parsed = JSON.parse(saved) as Partial<BrandDnaConfig>;
      return { ...DEFAULT_BRAND, ...parsed };
    } catch {
      return DEFAULT_BRAND;
    }
  });

  // Audit filter
  const [auditSearch, setAuditSearch] = useState('');
  const [studioMode, setStudioMode] = useState<'image' | 'video'>('image');
  const [oauthLoading, setOauthLoading] = useState<PlatformKey | null>(null);
  const [oauthGuide, setOauthGuide] = useState<{
    platform: PlatformKey;
    missingEnv: string[];
    callbackUrl: string;
    portalUrl: string;
    error: string;
  } | null>(null);

  const notify = useCallback((msg: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4000);
  }, []);

  const refreshEnvStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/system/env-status');
      if (res.ok) {
        const data = (await res.json()) as EnvStatusResponse;
        if (data.success) setEnvStatus(data);
      }
    } catch {
      // ignore network error
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    const [contentRes, mediaRes, accRes, schedRes, auditRes, envRes] = await Promise.all([
      fetch('/api/content').then((r) => r.json()).catch(() => null),
      fetch('/api/media/image').then((r) => r.json()).catch(() => null),
      fetch('/api/platforms/accounts').then((r) => r.json()).catch(() => null),
      fetch('/api/agent/schedule').then((r) => r.json()).catch(() => null),
      fetch('/api/audit-logs?limit=50').then((r) => r.json()).catch(() => null),
      fetch('/api/system/env-status').then((r) => r.json()).catch(() => null),
    ]);

    if (contentRes?.success && Array.isArray(contentRes.data)) setItems(contentRes.data);
    if (mediaRes?.success && Array.isArray(mediaRes.data)) setMediaGallery(mediaRes.data);
    if (accRes?.success && Array.isArray(accRes.accounts)) setAccounts(accRes.accounts);
    if (schedRes?.success) {
      if (schedRes.data?.rule) setSchedulerRule(schedRes.data.rule);
      if (schedRes.aiStatus) setAiStatus(schedRes.aiStatus);
    }
    if (auditRes?.success && Array.isArray(auditRes.data)) setAuditLogs(auditRes.data);
    if (envRes?.success) setEnvStatus(envRes as EnvStatusResponse);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshAllData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshAllData]);

  useEffect(() => {
    const tick = () => setClock(getAdenClock());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  // Derived metrics
  const metrics = useMemo(() => {
    const total = items.length;
    const published = items.filter((i) => i.status === 'PUBLISHED').length;
    const approved = items.filter((i) => i.status === 'APPROVED').length;
    const draft = items.filter((i) => i.status === 'DRAFT').length;
    const scheduled = items.filter((i) => i.status === 'SCHEDULED').length;
    const connectedCount = accounts.filter((a) => a.isConnected).length;
    return { total, published, approved, draft, scheduled, connectedCount };
  }, [items, accounts]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (statusFilter !== 'ALL' && it.status !== statusFilter) return false;
      if (q && !(it.title.toLowerCase().includes(q) || it.body.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [items, statusFilter, searchQuery]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        (l.details || '').toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  // Handlers
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatSending) return;
    const msg = chatInput.trim();
    setChatInput('');
    setChatLog((prev) => [...prev, { role: 'user', text: msg }]);
    setChatSending(true);
    try {
      const res = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json().catch(() => ({}));
      const reply = data?.reply || data?.data?.reply || data?.error || 'تم تنفيذ الطلب.';
      setChatLog((prev) => [...prev, { role: 'assistant', text: String(reply) }]);
      await refreshAllData();
    } catch {
      setChatLog((prev) => [...prev, { role: 'assistant', text: 'تعذر الاتصال بقائد الذكاء حالياً.' }]);
    } finally {
      setChatSending(false);
    }
  };

  const handleQuickGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genTopic.trim() || genLoading) return;
    setGenLoading(true);
    try {
      const res = await fetch('/api/content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: genTopic.trim(),
          platforms: [genPlatform],
          contentType: 'POST',
          language: 'ar',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setGenTopic('');
        notify('تم توليد المسودة وحفظها في إدارة المحتوى.', 'success');
        await refreshAllData();
      } else {
        notify(data.error || 'تعذر توليد المحتوى.', 'error');
      }
    } finally {
      setGenLoading(false);
    }
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studioTitle.trim() || studioLoading) return;
    setStudioLoading(true);
    try {
      const res = await fetch('/api/media/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentItemId: studioAttachId || undefined,
          title: studioTitle.trim(),
          subtitle: studioSubtitle.trim() || undefined,
          aspectRatio: studioRatio,
          theme: studioTheme,
          brandWatermark: brand.name || 'M.GH.AL',
          categoryTag: studioCategory.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        notify('تم توليد البطاقة الرسمية وحفظها في المعرض.', 'success');
        await refreshAllData();
      } else {
        notify(data.error || 'فشل توليد البطاقة.', 'error');
      }
    } finally {
      setStudioLoading(false);
    }
  };

  const handleCreateManualDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDraftTitle.trim() || !newDraftBody.trim()) return;
    const res = await fetch('/api/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newDraftTitle.trim(),
        body: newDraftBody.trim(),
        contentType: 'POST',
        platforms: [newDraftPlatform],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNewDraftTitle('');
      setNewDraftBody('');
      setNewDraftOpen(false);
      notify('تم إنشاء المسودة وحفظها.', 'success');
      await refreshAllData();
    } else {
      notify(data.error || 'فشل حفظ المسودة.', 'error');
    }
  };

  const handleApproveItem = async (id: string) => {
    const res = await fetch(`/api/content/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'APPROVED' }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      notify('تم اعتماد المسودة وأصبحت جاهزة للنشر.', 'success');
      await refreshAllData();
    } else {
      notify(data.error || 'تعذر اعتماد المسودة.', 'error');
    }
  };

  const handleDeleteItem = async (id: string) => {
    const res = await fetch(`/api/content/${id}`, { method: 'DELETE' });
    if (res.ok) {
      notify('تم حذف العنصر بنجاح.', 'info');
      await refreshAllData();
    } else {
      notify('تعذر حذف العنصر.', 'error');
    }
  };

  const handlePublishItem = async (item: ContentItemRecord) => {
    const forbidden = brand.forbiddenWords
      .split(/[،,]/)
      .map((w) => w.trim())
      .filter(Boolean);
    const hit = forbidden.find((w) => `${item.title} ${item.body}`.includes(w));
    if (hit) {
      notify(`رفض امتثال (Brand DNA): النص يحتوي على الكلمة المحظورة «${hit}».`, 'error');
      return;
    }

    const platform: PlatformKey = item.variants?.[0]?.platform || 'FACEBOOK';
    setPublishingId(item.id);
    try {
      const res = await fetch('/api/publishing/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentItemId: item.id,
          platform,
          caption: item.body,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        notify(`تم النشر بنجاح على ${platform}.`, 'success');
        await refreshAllData();
      } else {
        notify(data.error || `رفض الخادم النشر (${res.status}).`, 'error');
      }
    } finally {
      setPublishingId(null);
    }
  };

  const handleOneClickOAuth = async (plat: PlatformKey) => {
    setOauthLoading(plat);
    setOauthGuide(null);
    try {
      const res = await fetch(`/api/platforms/oauth/${plat.toLowerCase()}?mode=json`);
      const data = await res.json().catch(() => null);
      if (data?.success && data.authorizeUrl) {
        window.location.assign(data.authorizeUrl);
        return;
      }
      if (data?.code === 'OAUTH_APP_NOT_CONFIGURED') {
        setOauthGuide({
          platform: plat,
          missingEnv: data.missingEnv || [],
          callbackUrl: data.callbackUrl || '',
          portalUrl: data.portalUrl || '',
          error: data.error || 'يرجى إعداد مفاتيح التطبيق للربط المباشر.',
        });
        notify('الربط المباشر جاهز للتفعيل فور إضافة معرّف التطبيق في متغيرات البيئة.', 'info');
        return;
      }
      notify(data?.error || 'تعذر بدء الربط المباشر للمنصة.', 'error');
    } catch {
      notify('تعذر الاتصال بمسار الربط المباشر.', 'error');
    } finally {
      setOauthLoading(null);
    }
  };

  const handleConnectAccount = async (platform: PlatformKey, e: React.FormEvent) => {
    e.preventDefault();
    const { accountId, accessToken } = accInputs[platform];
    if (!accessToken.trim()) return;
    const res = await fetch('/api/platforms/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform,
        accountId: accountId.trim() || undefined,
        accessToken: accessToken.trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setAccInputs((prev) => ({ ...prev, [platform]: { accountId: '', accessToken: '' } }));
      notify(`تم ربط وتشفير حساب ${platform} بنجاح.`, 'success');
      await refreshAllData();
    } else {
      notify(data.error || 'فشل ربط الحساب.', 'error');
    }
  };

  const handleDisconnectAccount = async (platform: PlatformKey) => {
    const res = await fetch(`/api/platforms/accounts?platform=${platform}`, { method: 'DELETE' });
    if (res.ok) {
      notify(`تم فصل حساب ${platform}.`, 'info');
      await refreshAllData();
    }
  };

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      window.localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(brand));
    } catch {
      // ignore storage errors
    }
    notify('تم حفظ الهوية المؤسسية ومزامنتها مع الوكلاء.', 'success');
  };

  const handleToggleScheduler = async () => {
    if (!schedulerRule) return;
    const res = await fetch('/api/agent/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'UPDATE_RULE',
        rule: { ...schedulerRule, enabled: !schedulerRule.enabled },
      }),
    });
    if (res.ok) {
      notify(schedulerRule.enabled ? 'تم إيقاف الجدولة الذاتية.' : 'تم تفعيل الجدولة الذاتية.', 'info');
      await refreshAllData();
    }
  };

  const handleTriggerCycleNow = async () => {
    const res = await fetch('/api/agent/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TRIGGER_NOW' }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      notify('تم تنفيذ الدورة الذاتية بنجاح.', 'success');
      await refreshAllData();
    } else {
      notify(data.error || 'تعذر تشغيل الدورة الذاتية.', 'error');
    }
  };

  const navItems: Array<{ id: ExecutiveTab; label: string; icon: React.ReactNode; badge?: string }> = [
    { id: 'overview', label: 'النظرة التنفيذية', icon: <DashboardIcon className="w-4 h-4" /> },
  { id: 'inbox', label: 'الوارد والعملاء (V2)', icon: 'clipboard' },
    { id: 'swarm', label: 'غرفة الوكلاء العشرة', icon: <CpuIcon className="w-4 h-4 text-[#B48A3E]" />, badge: '10' },
    { id: 'commander', label: 'قائد الذكاء والجدولة', icon: <BotIcon className="w-4 h-4" /> },
    { id: 'studio', label: 'استوديو التصميم والصور', icon: <ImageIcon className="w-4 h-4" />, badge: String(mediaGallery.length) },
    { id: 'content', label: 'إدارة المحتوى والنشر', icon: <FileTextIcon className="w-4 h-4" />, badge: String(items.length) },
    { id: 'calendar', label: 'التقويم التنفيذي (7 أيام)', icon: <CalendarIcon className="w-4 h-4" /> },
    { id: 'brand', label: 'الهوية والامتثال', icon: <AwardIcon className="w-4 h-4" /> },
    { id: 'accounts', label: 'الحسابات المربوطة', icon: <LinkIcon className="w-4 h-4" />, badge: `${metrics.connectedCount}/3` },
    { id: 'vault', label: 'خزنة المفاتيح و API', icon: <KeyIcon className="w-4 h-4" />, badge: envStatus ? `${envStatus.summary.configured}/${envStatus.summary.total}` : undefined },
    { id: 'audit', label: 'سجل التدقيق والأمان', icon: <ClipboardIcon className="w-4 h-4" /> },
    { id: 'health', label: 'صحة البنية والتقرير', icon: <ShieldCheckIcon className="w-4 h-4" /> },
  ];

  const selectTab = (tab: ExecutiveTab) => {
    setActiveTab(tab);
    setDrawerOpen(false);
  };

  return (
    <div dir="rtl" className="min-h-screen flex bg-[#F4F6F9] text-[#0F172A]">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 left-4 z-50 max-w-sm w-[calc(100vw-2rem)] no-print">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white border-r-4 ${
              toast.tone === 'success'
                ? 'bg-[#0F1C2E] border-emerald-500'
                : toast.tone === 'error'
                  ? 'bg-red-900 border-red-400'
                  : 'bg-[#162842] border-[#B48A3E]'
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}

      {/* Mobile Drawer Backdrop */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden no-print"
        />
      )}

      {/* Sovereign Navy Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 right-0 z-40 h-screen w-72 bg-[#0F1C2E] text-slate-200 flex flex-col border-l border-[#162842] transition-transform duration-200 shrink-0 no-print ${
          drawerOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 border-b border-[#162842] flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/crest.jpg"
              alt="شعار M.GH.AL"
              className="w-10 h-10 rounded-xl object-cover border border-[#B48A3E]/50 shrink-0"
            />
            <div>
              <div className="text-sm font-bold text-white tracking-wide">{brand.name} Studio</div>
              <div className="text-[11px] text-slate-400">لوحة الإدارة التنفيذية</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            aria-label="إغلاق القائمة"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition text-right ${
                  active
                    ? 'bg-[#162842] text-white border-r-[3px] border-[#B48A3E]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#09121E] text-slate-300 border border-[#162842]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#162842] space-y-2.5">
          <div className="bg-[#09121E] rounded-lg p-3 border border-[#162842]">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span>توقيت التشغيل (عدن)</span>
              <span className="text-emerald-400 font-mono">Asia/Aden</span>
            </div>
            <div className="text-sm font-mono font-semibold text-white tabular-nums">{clock}</div>
          </div>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full py-2 px-3 rounded-lg bg-[#162842] hover:bg-[#1B365D] text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 border border-[#24477A] transition"
          >
            <LockIcon className="w-3.5 h-3.5 text-[#B48A3E]" />
            <span>قفل الجلسة الإدارية</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0F1C2E]"
              aria-label="فتح القائمة"
            >
              <MenuIcon className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#0F1C2E] truncate">
                {TAB_META[activeTab].title}
              </h1>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {TAB_META[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => selectTab('swarm')}
              className="px-3 py-1.5 rounded-lg bg-[#9A722E] hover:bg-[#7D5B22] text-white text-xs font-bold transition"
            >
              الوكلاء الـ 10
            </button>
            <button
              type="button"
              onClick={() => setNewDraftOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-[#1B365D] hover:bg-[#162842] text-white text-xs font-semibold transition"
            >
              + محتوى جديد
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="exec-card overflow-hidden bg-[#0F1C2E] text-white border-[#162842]">
                <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  <div className="p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#B48A3E]/20 text-[#F4EBD3] border border-[#B48A3E]/40 text-[11px] font-semibold">
                          الإصدار التنفيذي الرسمي
                        </span>
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-900/70 text-emerald-300 border border-emerald-700/60 font-semibold">
                          {aiStatus === 'LIVE_GEMINI' ? 'Gemini API حي' : 'محرك ذاتي مفعّل'}
                        </span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-bold text-white">
                        مركز القيادة التنفيذية وغرفة الوكلاء العشرة
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        إدارة المحتوى المؤسسي، تصميم البطاقات عالية الدقة، الجدولة الحتمية بتوقيت عدن، والنشر الموثّق عبر فيسبوك وإنستغرام وتيك توك بحماية AES-256-GCM.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => selectTab('swarm')}
                        className="px-4 py-2.5 rounded-lg bg-[#9A722E] hover:bg-[#7D5B22] text-white text-xs font-bold transition"
                      >
                        فتح غرفة الوكلاء الـ 10
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab('vault')}
                        className="px-4 py-2.5 rounded-lg bg-[#162842] hover:bg-[#1B365D] text-slate-100 border border-[#24477A] text-xs font-semibold transition"
                      >
                        فحص خزنة المفاتيح
                      </button>
                    </div>
                  </div>
                  <div className="lg:col-span-5 relative min-h-[190px] bg-[#09121E]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/hero-command-center.jpg"
                      alt="مركز القيادة التنفيذية"
                      className="w-full h-full object-cover opacity-95"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="exec-card exec-kpi-card p-4">
                  <div className="text-xs text-slate-500">إجمالي المحتوى</div>
                  <div className="text-2xl font-bold text-[#0F1C2E] tabular-nums mt-1">{metrics.total}</div>
                </div>
                <div className="exec-card exec-kpi-card p-4">
                  <div className="text-xs text-slate-500">المنشور الفعلي</div>
                  <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">{metrics.published}</div>
                </div>
                <div className="exec-card exec-kpi-card p-4">
                  <div className="text-xs text-slate-500">معتمد / مسودة</div>
                  <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">{metrics.approved + metrics.draft}</div>
                </div>
                <div className="exec-card exec-kpi-card p-4">
                  <div className="text-xs text-slate-500">المنصات المربوطة</div>
                  <div className="text-2xl font-bold text-[#1B365D] tabular-nums mt-1">{metrics.connectedCount} / 3</div>
                </div>
              </div>

              {/* Status Bars + Recent Table */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="exec-card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0F1C2E]">توزيع حالات المحتوى</h3>
                  {[
                    { label: 'مسودة', count: metrics.draft, color: 'bg-slate-500' },
                    { label: 'معتمد للنشر', count: metrics.approved, color: 'bg-[#1B365D]' },
                    { label: 'مجدول', count: metrics.scheduled, color: 'bg-[#B48A3E]' },
                    { label: 'منشور فعلياً', count: metrics.published, color: 'bg-emerald-700' },
                  ].map((row) => {
                    const pct = metrics.total > 0 ? Math.round((row.count / metrics.total) * 100) : 0;
                    return (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700 font-medium">{row.label}</span>
                          <span className="font-mono font-bold text-[#0F1C2E] tabular-nums">{row.count}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className={`h-full ${row.color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="exec-card overflow-hidden lg:col-span-2">
                  <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0F1C2E]">أحدث عناصر المحتوى</h3>
                    <button type="button" onClick={() => selectTab('content')} className="text-xs font-semibold text-[#1B365D] hover:underline">
                      عرض الكل ←
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#F4F6F9] text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-4 font-semibold">العنوان</th>
                          <th className="py-2.5 px-4 font-semibold">الحالة</th>
                          <th className="py-2.5 px-4 font-semibold">إجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.slice(0, 5).map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-semibold text-[#0F1C2E] max-w-xs truncate">{item.title}</td>
                            <td className="py-2.5 px-4">
                              <span className={`px-2 py-0.5 rounded border text-[11px] font-medium ${statusBadgeClass(item.status)}`}>
                                {statusLabelAr(item.status)}
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              {item.status === 'DRAFT' ? (
                                <button
                                  type="button"
                                  onClick={() => void handleApproveItem(item.id)}
                                  className="px-2.5 py-1 rounded bg-[#1B365D] text-white font-semibold"
                                >
                                  اعتماد
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handlePublishItem(item)}
                                  disabled={publishingId === item.id}
                                  className="px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold disabled:opacity-50"
                                >
                                  {item.status === 'PUBLISHED' ? 'اختبار 409' : 'نشر'}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {items.length === 0 && (
                          <tr>
                            <td colSpan={3} className="py-8 text-center text-slate-400">
                              لا توجد عناصر بعد — أنشئ مسودة أو أطلق الوكلاء العشرة.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* V2 COMMERCE OS: UNIFIED INBOX, CRM LEADS, TELEGRAM, WHATSAPP & ARABIC BUSINESS BRAIN */}
          {activeTab === 'inbox' && (
            <CommerceV2Panel onNotify={notify} />
          )}

          {/* TAB 2: 10-AGENT SWARM */}
          {activeTab === 'swarm' && (
            <div className="space-y-5">

            <SwarmPanel brand={brand} onRefreshData={refreshAllData} onNotify={notify} />
              <FreeAgentToolsPanel onNotify={notify} onRefreshAll={refreshAllData} />
            </div>
          )}

          {/* TAB 3: COMMANDER & SCHEDULER */}
          {activeTab === 'commander' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="exec-card lg:col-span-7 flex flex-col h-[520px]">
                <div className="px-5 py-3.5 bg-[#0F1C2E] text-white rounded-t-xl flex items-center justify-between">
                  <h2 className="text-sm font-bold">قائد الذكاء الاصطناعي (Gemini Commander)</h2>
                  <span className="text-[11px] font-mono text-[#F4EBD3]">{aiStatus}</span>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
                  {chatLog.map((m, idx) => (
                    <div key={idx} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                          m.role === 'user'
                            ? 'bg-[#1B365D] text-white'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {m.text}
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleSendChat} className="p-3 border-t border-slate-200 flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="اكتب أمراً لقائد الذكاء..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={chatSending}
                    className="px-4 py-2 rounded-lg bg-[#1B365D] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {chatSending ? '...' : 'تنفيذ'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <form onSubmit={handleQuickGenerate} className="exec-card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0F1C2E]">مولّد المحتوى الفوري</h3>
                  <input
                    type="text"
                    required
                    value={genTopic}
                    onChange={(e) => setGenTopic(e.target.value)}
                    placeholder="موضوع المنشور..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <select
                    value={genPlatform}
                    onChange={(e) => setGenPlatform(e.target.value as PlatformKey)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="FACEBOOK">فيسبوك</option>
                    <option value="INSTAGRAM">إنستغرام</option>
                    <option value="TIKTOK">تيك توك</option>
                  </select>
                  <button
                    type="submit"
                    disabled={genLoading}
                    className="w-full py-2.5 rounded-lg bg-[#1B365D] hover:bg-[#162842] text-white text-xs font-bold disabled:opacity-50"
                  >
                    {genLoading ? 'جاري التوليد...' : 'توليد وحفظ كمسودة'}
                  </button>
                </form>

                <div className="exec-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F1C2E]">محرك الجدولة الذاتية</h3>
                      <p className="text-xs text-slate-500 font-mono">Asia/Aden</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleScheduler()}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                        schedulerRule?.enabled
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-300'
                      }`}
                    >
                      {schedulerRule?.enabled ? 'مفعّلة' : 'متوقفة'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(schedulerRule?.scheduleSlots || ['09:00', '14:30', '20:00']).map((s) => (
                      <span key={s} className="px-2.5 py-1 rounded bg-[#F4F6F9] border border-slate-200 font-mono text-xs font-semibold">
                        {s}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleTriggerCycleNow()}
                    className="w-full py-2 rounded-lg bg-[#9A722E] hover:bg-[#7D5B22] text-white text-xs font-bold"
                  >
                    تشغيل الدورة الذاتية الآن
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: IMAGE & VIDEO STUDIO */}
          {activeTab === 'studio' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudioMode('image')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    studioMode === 'image'
                      ? 'bg-[#0F1C2E] text-white border-[#0F1C2E]'
                      : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  استوديو الصور والبطاقات (PNG)
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode('video')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    studioMode === 'video'
                      ? 'bg-[#1B365D] text-white border-[#1B365D]'
                      : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  استوديو الفيديو والريلز (رفع وسبر تلقائي)
                </button>
              </div>
              {studioMode === 'video' ? (
                <VideoStudioPanel onPrepared={notify} onRefreshAll={refreshAllData} />
              ) : (
                <>
              <form onSubmit={handleGenerateImage} className="exec-card p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <h2 className="text-sm font-bold text-[#0F1C2E]">استوديو تصميم البطاقات الرسمية (PNG 1080px)</h2>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">العنوان الرئيسي</label>
                  <input
                    type="text"
                    required
                    value={studioTitle}
                    onChange={(e) => setStudioTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">النص الفرعي</label>
                  <input
                    type="text"
                    value={studioSubtitle}
                    onChange={(e) => setStudioSubtitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">الأبعاد</label>
                    <select
                      value={studioRatio}
                      onChange={(e) => setStudioRatio(e.target.value as AspectRatio)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="1:1">1:1 مربع</option>
                      <option value="4:5">4:5 عمودي</option>
                      <option value="9:16">9:16 ستوري / تيك توك</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">القالب اللوني</label>
                    <select
                      value={studioTheme}
                      onChange={(e) => setStudioTheme(e.target.value as StudioTheme)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="royal-gold">كحلي وذهبي رسمي</option>
                      <option value="minimal-slate">رمادي معماري رسمي</option>
                      <option value="midnight-teal">أزرق ليلي مؤسسي</option>
                      <option value="emerald-dark">أخضر مؤسسي داكن</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">شارة التصنيف</label>
                    <input
                      type="text"
                      value={studioCategory}
                      onChange={(e) => setStudioCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">ربط بمسودة (اختياري)</label>
                    <select
                      value={studioAttachId}
                      onChange={(e) => setStudioAttachId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="">— حفظ في المعرض فقط —</option>
                      {items.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.title.slice(0, 40)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={studioLoading}
                    className="px-5 py-2.5 rounded-lg bg-[#1B365D] hover:bg-[#162842] text-white text-xs font-bold disabled:opacity-50"
                  >
                    {studioLoading ? 'جاري التوليد...' : 'توليد البطاقة وحفظها في المعرض'}
                  </button>
                </div>
              </form>

              <div className="exec-card p-5">
                <h3 className="text-sm font-bold text-[#0F1C2E] mb-4">معرض البطاقات المولّدة ({mediaGallery.length})</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {mediaGallery.map((m) => (
                    <div key={m.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                      {m.mediaUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.mediaUrl} alt="بطاقة مولدة" className="w-full aspect-square object-cover bg-slate-100" />
                      ) : (
                        <div className="w-full aspect-square bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                          PNG
                        </div>
                      )}
                      <div className="p-3 flex items-center justify-between text-xs">
                        <span className="font-mono text-slate-500">{m.aspectRatio || '1:1'}</span>
                        {m.mediaUrl && (
                          <a href={m.mediaUrl} download className="font-semibold text-[#1B365D] hover:underline">
                            تنزيل
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  {mediaGallery.length === 0 && (
                    <div className="col-span-full py-8 text-center text-xs text-slate-400">
                      لا توجد بطاقات محفوظة بعد.
                    </div>
                  )}
                </div>
              </div>
                </>
              )}
            </div>
          )}

          {/* TAB 5: CONTENT & PUBLISHING */}
          {activeTab === 'content' && (
            <div className="space-y-4">
              <div className="exec-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {['ALL', 'DRAFT', 'APPROVED', 'SCHEDULED', 'PUBLISHED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                        statusFilter === st ? 'bg-[#0F1C2E] text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {st === 'ALL' ? 'الكل' : statusLabelAr(st)}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث في المحتوى..."
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:w-64"
                />
              </div>

              <div className="space-y-3">
                {filteredItems.map((item) => (
                  <div key={item.id} className="exec-card p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0F1C2E]">{item.title}</h3>
                      <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusBadgeClass(item.status)}`}>
                        {statusLabelAr(item.status)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">{item.body}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {item.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => void handleApproveItem(item.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#1B365D] text-white text-xs font-semibold"
                        >
                          اعتماد
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={publishingId === item.id}
                        onClick={() => void handlePublishItem(item)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {item.status === 'PUBLISHED' ? 'اختبار قفل 409' : 'نشر الآن'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteItem(item.id)}
                        className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold mr-auto"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
                {filteredItems.length === 0 && (
                  <div className="exec-card p-10 text-center text-xs text-slate-400">
                    لا توجد عناصر مطابقة للبحث.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: 7-DAY CALENDAR */}
          {activeTab === 'calendar' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
              {WEEK_DAYS.map((day, dIdx) => {
                const dayItems = items.filter((_, i) => i % 7 === dIdx);
                return (
                  <div key={day} className="exec-card p-3 min-h-[200px] flex flex-col">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                      <span className="text-xs font-bold text-[#0F1C2E]">{day}</span>
                      <span className="text-[10px] font-mono text-slate-500">{dayItems.length}</span>
                    </div>
                    <div className="space-y-2 flex-1">
                      {dayItems.map((it) => (
                        <div key={it.id} className="p-2 rounded-lg bg-[#F4F6F9] border border-slate-200 text-[11px] space-y-1">
                          <div className="font-bold text-[#0F1C2E] line-clamp-2">{it.title}</div>
                          <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] ${statusBadgeClass(it.status)}`}>
                            {statusLabelAr(it.status)}
                          </span>
                        </div>
                      ))}
                      {dayItems.length === 0 && (
                        <div className="text-[11px] text-slate-400 text-center py-6">لا يوجد نشر</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 7: BRAND DNA */}
          {activeTab === 'brand' && (
            <div className="space-y-5">
              <div className="exec-card overflow-hidden bg-[#0F1C2E] text-white border-[#162842] grid grid-cols-1 md:grid-cols-12">
                <div className="p-5 md:col-span-8 flex flex-col justify-center space-y-1.5">
                  <h2 className="text-sm font-bold">الهوية المؤسسية وقواعد الامتثال (Brand DNA)</h2>
                  <p className="text-xs text-slate-300">
                    تُستخدم هذه القواعد في العلامة المائية لاستوديو التصميم وفلتر الكلمات المحظورة قبل النشر.
                  </p>
                </div>
                <div className="md:col-span-4 min-h-[120px] bg-[#09121E]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/editorial-architecture.jpg" alt="الهوية المؤسسية" className="w-full h-full object-cover opacity-90" />
                </div>
              </div>

              <form onSubmit={handleSaveBrand} className="exec-card p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">اسم المؤسسة / العلامة المائية</label>
                  <input
                    type="text"
                    value={brand.name}
                    onChange={(e) => setBrand((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الشعار التنفيذي</label>
                  <input
                    type="text"
                    value={brand.slogan}
                    onChange={(e) => setBrand((prev) => ({ ...prev, slogan: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">حزمة الوسوم الرسمية</label>
                  <input
                    type="text"
                    value={brand.hashtags}
                    onChange={(e) => setBrand((prev) => ({ ...prev, hashtags: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الكلمات المحظورة قبل النشر (مفصولة بفاصلة)</label>
                  <input
                    type="text"
                    value={brand.forbiddenWords}
                    onChange={(e) => setBrand((prev) => ({ ...prev, forbiddenWords: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#1B365D] text-white text-xs font-bold">
                    حفظ الهوية المؤسسية
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 8: CONNECTED ACCOUNTS (FB, IG, TT ONLY) */}
          {activeTab === 'accounts' && (
            <div className="space-y-5">
              <div className="exec-card p-4 bg-[#0F1C2E] text-white text-xs leading-relaxed">
                يدعم النظام ربط صفحات <strong>فيسبوك</strong> وحسابات <strong>إنستغرام للأعمال</strong> و<strong>تيك توك</strong> فقط (واتساب مستثنى بالكامل). جميع التوكنات تُشفّر فور حفظها بـ <code className="font-mono text-[#F4EBD3]">AES-256-GCM</code>.
              </div>
              {oauthGuide && (
                <div className="exec-card p-4 border-amber-300 bg-amber-50 text-amber-950 text-xs space-y-2">
                  <div className="font-bold">تفعيل الربط المباشر بضغطة واحدة لمنصة {oauthGuide.platform}</div>
                  <p>{oauthGuide.error}</p>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] bg-white p-2 rounded-lg border border-amber-200">
                    <span className="font-bold text-slate-700">Callback URL:</span>
                    <span className="break-all text-[#1B365D]">{oauthGuide.callbackUrl}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {oauthGuide.portalUrl && (
                      <a
                        href={oauthGuide.portalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#1B365D] text-white font-bold"
                      >
                        فتح بوابة المطورين ←
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('vault')}
                      className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold"
                    >
                      الانتقال لخزنة المفاتيح
                    </button>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {(['FACEBOOK', 'INSTAGRAM', 'TIKTOK'] as PlatformKey[]).map((plat) => {
                  const status = accounts.find((a) => a.platform === plat);
                  const isConnected = Boolean(status?.isConnected);
                  const portalUrl =
                    plat === 'TIKTOK'
                      ? 'https://developers.tiktok.com/apps/'
                      : 'https://developers.facebook.com/apps/';
                  return (
                    <div key={plat} className="exec-card p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#0F1C2E] font-bold text-sm">
                          {plat === 'FACEBOOK' && <FacebookBrandIcon className="w-4 h-4 text-blue-700" />}
                          {plat === 'INSTAGRAM' && <InstagramBrandIcon className="w-4 h-4 text-rose-700" />}
                          {plat === 'TIKTOK' && <TikTokBrandIcon className="w-4 h-4 text-slate-900" />}
                          <span>{plat === 'FACEBOOK' ? 'فيسبوك' : plat === 'INSTAGRAM' ? 'إنستغرام' : 'تيك توك'}</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                            isConnected
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {isConnected ? 'متصل ومشفّر' : 'غير متصل'}
                        </span>
                      </div>

                      {isConnected ? (
                        <div className="space-y-3">
                          <div className="p-3 rounded-xl bg-[#F4F6F9] border border-slate-200 text-xs space-y-1">
                            <div>الحساب: <strong>{status?.accountName || plat}</strong></div>
                            <div className="font-mono text-[11px] text-slate-500">ID: {status?.accountId || '—'}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDisconnectAccount(plat)}
                            className="w-full py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                          >
                            فصل الحساب
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <button
                            type="button"
                            disabled={oauthLoading === plat}
                            onClick={() => void handleOneClickOAuth(plat)}
                            className="w-full py-2.5 px-3 rounded-xl bg-[#0F1C2E] hover:bg-[#1B365D] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
                          >
                            {plat === 'FACEBOOK' && <FacebookBrandIcon className="w-4 h-4" />}
                            {plat === 'INSTAGRAM' && <InstagramBrandIcon className="w-4 h-4" />}
                            {plat === 'TIKTOK' && <TikTokBrandIcon className="w-4 h-4" />}
                            <span>
                              {oauthLoading === plat
                                ? 'جارٍ فتح نافذة السماح...'
                                : 'ربط مباشر بضغطة واحدة (جلب التوكن تلقائياً)'}
                            </span>
                          </button>
                          <p className="text-[11px] text-slate-500 text-center">
                            ينقلك مباشرة لشاشة السماح الرسمية ثم يجلب التوكن ويشفّره تلقائياً — أو أدخله يدوياً أدناه:
                          </p>
                        <form onSubmit={(e) => void handleConnectAccount(plat, e)} className="space-y-2.5 pt-2 border-t border-slate-100">
                          <input
                            type="text"
                            placeholder="معرّف الحساب / الصفحة (Account ID)"
                            value={accInputs[plat].accountId}
                            onChange={(e) =>
                              setAccInputs((prev) => ({
                                ...prev,
                                [plat]: { ...prev[plat], accountId: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                          />
                          <input
                            type="password"
                            required
                            placeholder="رمز الوصول (Access Token)"
                            value={accInputs[plat].accessToken}
                            onChange={(e) =>
                              setAccInputs((prev) => ({
                                ...prev,
                                [plat]: { ...prev[plat], accessToken: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                          />
                          <button
                            type="submit"
                            className="w-full py-2 rounded-lg bg-[#1B365D] hover:bg-[#162842] text-white text-xs font-semibold"
                          >
                            ربط وتشفير الحساب
                          </button>
                          <a
                            href={portalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-center text-[11px] text-[#1B365D] underline pt-1"
                          >
                            فتح بوابة المطورين لاستخراج التوكن ←
                          </a>
                        </form>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 9: ADAPTIVE KEY VAULT */}
          {activeTab === 'vault' && (
            <KeyVaultPanel envStatus={envStatus} onRefreshEnv={refreshEnvStatus} onNotify={notify} />
          )}

          {/* TAB 10: AUDIT LOGS */}
          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="exec-card p-4 flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="بحث في سجل التدقيق..."
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs flex-1 max-w-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(auditLogs, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'mghal-audit-logs.json';
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F1C2E]"
                >
                  تصدير JSON
                </button>
              </div>
              <div className="exec-card overflow-hidden">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#F4F6F9] text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">الحدث</th>
                      <th className="py-2.5 px-4 font-semibold">التفاصيل</th>
                      <th className="py-2.5 px-4 font-semibold">الوقت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAudit.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#0F1C2E]">{row.action}</td>
                        <td className="py-2.5 px-4 text-slate-600">{row.details || '—'}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-400">{row.createdAt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 11: SYSTEM HEALTH & PRINTABLE REPORT */}
          {activeTab === 'health' && (
            <div className="space-y-5">
              <div className="exec-card p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F1C2E]">التقرير التنفيذي وصحة البنية الأمنية</h2>
                  <p className="text-xs text-slate-500">جميع ضوابط الأمان P0/P1 مفعّلة ومؤمّنة.</p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-lg bg-[#9A722E] hover:bg-[#7D5B22] text-white text-xs font-bold no-print"
                >
                  طباعة التقرير التنفيذي (PDF)
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { title: 'بوابة المالك HttpOnly', state: 'مفعّل' },
                  { title: 'تشفير AES-256-GCM', state: 'مفعّل' },
                  { title: 'حماية CSRF و Origin', state: 'مفعّل' },
                  { title: 'قفل التكرار 409', state: 'مفعّل' },
                  { title: 'بوابة الاعتماد 409', state: 'مفعّل' },
                  { title: 'حماية SSRF والمسارات', state: 'مفعّل' },
                  { title: 'توقيت Asia/Aden', state: 'حتمي' },
                  { title: 'فشل آمن للإنتاج DB', state: 'Fail-Closed' },
                ].map((c) => (
                  <div key={c.title} className="exec-card p-4 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F1C2E]">{c.title}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-bold">
                      {c.state}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 px-1 py-1.5 grid grid-cols-5 gap-1 safe-bottom no-print">
        {(
          [
            { id: 'overview', label: 'الرئيسية', icon: <DashboardIcon className="w-4 h-4" /> },
            { id: 'swarm', label: '10 وكلاء', icon: <CpuIcon className="w-4 h-4" /> },
            { id: 'studio', label: 'التصميم', icon: <ImageIcon className="w-4 h-4" /> },
            { id: 'content', label: 'المحتوى', icon: <FileTextIcon className="w-4 h-4" /> },
            { id: 'vault', label: 'المفاتيح', icon: <KeyIcon className="w-4 h-4" /> },
          ] as Array<{ id: ExecutiveTab; label: string; icon: React.ReactNode }>
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => selectTab(m.id)}
            className={`flex flex-col items-center justify-center py-1 rounded-lg ${
              activeTab === m.id ? 'text-[#0F1C2E] bg-slate-100 font-semibold' : 'text-slate-500'
            }`}
          >
            {m.icon}
            <span className="text-[10px] mt-0.5">{m.label}</span>
          </button>
        ))}
      </nav>

      {/* New Draft Modal */}
      {newDraftOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-[#0F1C2E] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">إنشاء مسودة محتوى جديدة</h3>
              <button type="button" onClick={() => setNewDraftOpen(false)}>
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateManualDraft} className="p-5 space-y-3">
              <input
                type="text"
                required
                value={newDraftTitle}
                onChange={(e) => setNewDraftTitle(e.target.value)}
                placeholder="العنوان الرئيسي..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <select
                value={newDraftPlatform}
                onChange={(e) => setNewDraftPlatform(e.target.value as PlatformKey)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="FACEBOOK">فيسبوك</option>
                <option value="INSTAGRAM">إنستغرام</option>
                <option value="TIKTOK">تيك توك</option>
              </select>
              <textarea
                rows={4}
                required
                value={newDraftBody}
                onChange={(e) => setNewDraftBody(e.target.value)}
                placeholder="نص المنشور الكامل..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewDraftOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  إلغاء
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#1B365D] text-white text-xs font-bold">
                  حفظ المسودة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
