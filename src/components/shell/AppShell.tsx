'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { OwnerAuthGate } from '@/components/OwnerAuthGate';
import { useUiPreferences } from './UiPreferencesContext';
import {
  BellIcon,
  BrainCircuitIcon,
  CalendarDaysIcon,
  ChartIcon,
  CircleHelpIcon,
  ContactIcon,
  CreditCardIcon,
  FilesIcon,
  HouseIcon,
  ImageIcon,
  InboxIcon,
  LanguagesIcon,
  LogOutIcon,
  MegaphoneIcon,
  MoonIcon,
  MoreHorizontalIcon,
  PaletteIcon,
  PlugIcon,
  PlusSquareIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SunIcon,
  UsersIcon,
  WorkflowIcon,
  XIcon,
} from '@/components/ui/LucideIcons';
import { IconButton } from '@/components/ui/DesignSystem';

interface NavItem {
  href: string;
  labelAr: string;
  labelEn: string;
  icon: React.ReactNode;
}

interface NavGroup {
  titleAr: string;
  titleEn: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    titleAr: 'الرئيسية',
    titleEn: 'Main',
    items: [
      { href: '/app', labelAr: 'لوحة القيادة', labelEn: 'Dashboard', icon: <HouseIcon size={18} /> },
      { href: '/app/create', labelAr: 'استوديو الإنشاء', labelEn: 'Content Studio', icon: <PlusSquareIcon size={18} /> },
    ],
  },
  {
    titleAr: 'التسويق والمحتوى',
    titleEn: 'Marketing & Content',
    items: [
      { href: '/app/content', labelAr: 'مكتبة المحتوى', labelEn: 'Content Library', icon: <FilesIcon size={18} /> },
      { href: '/app/calendar', labelAr: 'التقويم التحريري', labelEn: 'Calendar', icon: <CalendarDaysIcon size={18} /> },
      { href: '/app/campaigns', labelAr: 'الحملات', labelEn: 'Campaigns', icon: <MegaphoneIcon size={18} /> },
      { href: '/app/media', labelAr: 'مكتبة الوسائط', labelEn: 'Media Library', icon: <ImageIcon size={18} /> },
      { href: '/app/brand', labelAr: 'هوية العلامة (Brand DNA)', labelEn: 'Brand DNA', icon: <PaletteIcon size={18} /> },
    ],
  },
  {
    titleAr: 'التواصل والعملاء',
    titleEn: 'Customer Communication',
    items: [
      { href: '/app/inbox', labelAr: 'الصندوق الوارد الموحد', labelEn: 'Unified Inbox', icon: <InboxIcon size={18} /> },
      { href: '/app/customers', labelAr: 'العملاء والليدز', labelEn: 'Customers & Leads', icon: <ContactIcon size={18} /> },
      { href: '/app/channels', labelAr: 'القنوات والتكاملات', labelEn: 'Channels', icon: <PlugIcon size={18} /> },
    ],
  },
  {
    titleAr: 'الذكاء والأتمتة',
    titleEn: 'Intelligence & Automation',
    items: [
      { href: '/app/agents', labelAr: 'الوكلاء الأذكياء (10)', labelEn: 'AI Agents', icon: <BrainCircuitIcon size={18} /> },
      { href: '/app/automation', labelAr: 'مسارات الأتمتة', labelEn: 'Automation', icon: <WorkflowIcon size={18} /> },
    ],
  },
  {
    titleAr: 'التحليلات',
    titleEn: 'Analytics',
    items: [
      { href: '/app/analytics', labelAr: 'التحليلات والتقارير', labelEn: 'Analytics', icon: <ChartIcon size={18} /> },
    ],
  },
  {
    titleAr: 'إدارة مساحة العمل',
    titleEn: 'Workspace Management',
    items: [
      { href: '/app/team', labelAr: 'الفريق والصلاحيات', labelEn: 'Team & RBAC', icon: <UsersIcon size={18} /> },
      { href: '/app/billing', labelAr: 'الاشتراك والاستهلاك', labelEn: 'Billing & Quotas', icon: <CreditCardIcon size={18} /> },
      { href: '/app/notifications', labelAr: 'الإشعارات', labelEn: 'Notifications', icon: <BellIcon size={18} /> },
      { href: '/app/security', labelAr: 'التدقيق والأمان', labelEn: 'Audit & Security', icon: <ShieldCheckIcon size={18} /> },
      { href: '/app/settings', labelAr: 'الإعدادات', labelEn: 'Settings', icon: <SettingsIcon size={18} /> },
    ],
  },
];

interface WorkspaceSummary {
  id: string;
  name: string;
  planTier: string;
}

export function AppShell({
  titleAr,
  titleEn,
  primaryAction,
  children,
}: {
  titleAr: string;
  titleEn: string;
  primaryAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, theme, workspaceId, setLang, setTheme, setWorkspaceId } = useUiPreferences();
  const [authState, setAuthState] = useState<'CHECKING' | 'UNCONFIGURED' | 'UNAUTHENTICATED' | 'AUTHENTICATED'>('CHECKING');
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [globalQuery, setGlobalQuery] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);

  const loadShellData = useCallback(async () => {
    try {
      const sessionRes = await fetch('/api/auth/session');
      const sessionData = await sessionRes.json().catch(() => null);
      if (!sessionData?.configured) {
        setAuthState('UNCONFIGURED');
        return;
      }
      if (!sessionData?.authenticated) {
        setAuthState('UNAUTHENTICATED');
        return;
      }
      setAuthState('AUTHENTICATED');

      const [wsRes, notifRes] = await Promise.all([
        fetch(`/api/saas/workspaces?workspaceId=${encodeURIComponent(workspaceId)}`),
        fetch(`/api/saas/notifications?workspaceId=${encodeURIComponent(workspaceId)}`),
      ]);
      const wsJson = await wsRes.json().catch(() => null);
      const notifJson = await notifRes.json().catch(() => null);
      if (wsJson?.workspaces) setWorkspaces(wsJson.workspaces);
      if (Array.isArray(notifJson?.notifications)) {
        setUnreadCount(notifJson.notifications.filter((n: { read: boolean }) => !n.read).length);
      }
    } catch {
      setAuthState('UNAUTHENTICATED');
    }
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadShellData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadShellData]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    setAuthState('UNAUTHENTICATED');
  };

  if (authState === 'CHECKING') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
        <div className="exec-card px-6 py-4 text-sm font-semibold">
          {lang === 'ar' ? 'جارٍ التحقق من الجلسة الآمنة...' : 'Verifying secure session...'}
        </div>
      </div>
    );
  }

  if (authState === 'UNCONFIGURED' || authState === 'UNAUTHENTICATED') {
    return (
      <OwnerAuthGate
        configured={authState !== 'UNCONFIGURED'}
        onAuthenticated={() => {
          setAuthState('AUTHENTICATED');
          void loadShellData();
        }}
      />
    );
  }

  const pageTitle = lang === 'ar' ? titleAr : titleEn;

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        aria-label={lang === 'ar' ? 'القائمة الرئيسية' : 'Primary navigation'}
        className="hidden w-72 shrink-0 flex-col border-e border-[var(--border-subtle)] bg-[#0F1C2E] text-slate-100 lg:flex"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link href="/app" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/crest.jpg"
              alt="M.GH.AL Crest"
              className="h-9 w-9 rounded-lg border border-[#B48A3E]/60 object-cover"
            />
            <div>
              <div className="text-sm font-bold tracking-tight text-white">M.GH.AL OS</div>
              <div className="text-[11px] text-slate-300">Content & Commerce</div>
            </div>
          </Link>
        </div>

        {/* Workspace Switcher */}
        <div className="border-b border-white/10 px-4 py-3">
          <label htmlFor="ws-select" className="mb-1 block text-[11px] font-semibold text-slate-400">
            {lang === 'ar' ? 'مساحة العمل النشطة' : 'Active Workspace'}
          </label>
          <select
            id="ws-select"
            value={workspaceId}
            onChange={(e) => setWorkspaceId(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#162842] px-3 py-2 text-xs font-semibold text-white"
          >
            {workspaces.length === 0 ? (
              <option value={workspaceId}>مساحة عمل M.GH.AL الرئيسية</option>
            ) : (
              workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.planTier})
                </option>
              ))
            )}
          </select>
        </div>

        {/* Nav Groups */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.titleEn}>
              <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-wide text-slate-400">
                {lang === 'ar' ? group.titleAr : group.titleEn}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                          active
                            ? 'bg-[#1B365D] text-white shadow-sm ring-1 ring-[#B48A3E]/50'
                            : 'text-slate-200 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className={active ? 'text-[#B48A3E]' : 'text-slate-400'}>{item.icon}</span>
                        <span>{lang === 'ar' ? item.labelAr : item.labelEn}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* User Profile Footer */}
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-white">
                {lang === 'ar' ? 'المالك التنفيذي' : 'Workspace Owner'}
              </div>
              <div className="truncate text-[11px] text-[#B48A3E]">
                {lang === 'ar' ? 'الخطة المجانية (0 ريال)' : 'Free Plan ($0)'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign out'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <LogOutIcon size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 lg:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Link href="/app" className="hover:underline">
                  M.GH.AL OS
                </Link>
                <span>/</span>
                <span className="font-semibold text-[var(--text-secondary)]">{pageTitle}</span>
              </nav>
              <h1 className="truncate text-lg font-bold text-[var(--text-primary)] lg:text-xl">
                {pageTitle}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (globalQuery.trim()) {
                    router.push(`/app/content?q=${encodeURIComponent(globalQuery.trim())}`);
                  }
                }}
                className="relative hidden md:block"
              >
                <SearchIcon size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={globalQuery}
                  onChange={(e) => setGlobalQuery(e.target.value)}
                  placeholder={lang === 'ar' ? 'بحث في المنصة...' : 'Global search...'}
                  className="h-10 w-56 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] pe-3 ps-9 text-xs text-[var(--text-primary)]"
                />
              </form>

              <IconButton
                label={lang === 'ar' ? 'تبديل اللغة (AR/EN)' : 'Switch Language (AR/EN)'}
                onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              >
                <LanguagesIcon size={18} />
              </IconButton>

              <IconButton
                label={lang === 'ar' ? 'تبديل الوضع الفاتح/الداكن' : 'Toggle Light/Dark theme'}
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              >
                {theme === 'light' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
              </IconButton>

              <Link
                href="/onboarding"
                aria-label={lang === 'ar' ? 'دليل الإعداد والمساعدة' : 'Onboarding & Help'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              >
                <CircleHelpIcon size={18} />
              </Link>

              <Link
                href="/app/notifications"
                aria-label={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              >
                <BellIcon size={18} />
                {unreadCount > 0 && (
                  <span className="absolute end-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B91C1C] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>

              {primaryAction}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label={lang === 'ar' ? 'التنقل السفلي للهاتف' : 'Mobile bottom navigation'}
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:hidden"
      >
        <div className="grid grid-cols-5 items-center px-1 py-1.5">
          {[
            { href: '/app', label: lang === 'ar' ? 'الرئيسية' : 'Home', icon: <HouseIcon size={20} /> },
            { href: '/app/calendar', label: lang === 'ar' ? 'التقويم' : 'Calendar', icon: <CalendarDaysIcon size={20} /> },
            { href: '/app/create', label: lang === 'ar' ? 'إنشاء' : 'Create', icon: <PlusSquareIcon size={22} />, prominent: true },
            { href: '/app/inbox', label: lang === 'ar' ? 'الوارد' : 'Inbox', icon: <InboxIcon size={20} /> },
          ].map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold ${
                  tab.prominent
                    ? 'bg-[#0F1C2E] text-[#B48A3E]'
                    : active
                      ? 'text-[#1B365D]'
                      : 'text-[var(--text-muted)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold text-[var(--text-muted)]"
          >
            <MoreHorizontalIcon size={20} />
            <span>{lang === 'ar' ? 'المزيد' : 'More'}</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 lg:hidden">
          <div className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-2xl bg-[var(--bg-surface)] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold">
                {lang === 'ar' ? 'كافة أقسام المنصة' : 'All Platform Modules'}
              </h2>
              <IconButton label="إغلاق" onClick={() => setMoreOpen(false)}>
                <XIcon size={18} />
              </IconButton>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_GROUPS.flatMap((g) => g.items).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2.5 text-xs font-semibold"
                >
                  <span className="text-[#1B365D]">{item.icon}</span>
                  <span>{lang === 'ar' ? item.labelAr : item.labelEn}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
