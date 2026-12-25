'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { OwnerAuthGate } from '@/components/OwnerAuthGate';
import { useUiPreferences } from './UiPreferencesContext';
import {
  BellIcon,
  BrainCircuitIcon,
  CalendarDaysIcon,
  ChartIcon,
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
    titleAr: 'مساحة المستخدم',
    titleEn: 'User Workspace',
    items: [
      { href: '/app', labelAr: 'لوحة القيادة', labelEn: 'Dashboard', icon: <HouseIcon size={18} /> },
      { href: '/app/create', labelAr: 'استوديو الإنشاء', labelEn: 'Content Studio', icon: <PlusSquareIcon size={18} /> },
      { href: '/app/approvals', labelAr: 'الاعتماد السريع', labelEn: 'One-Tap Approvals', icon: <ShieldCheckIcon size={18} /> },
    ],
  },
  {
    titleAr: 'التسويق والمحتوى',
    titleEn: 'Marketing & Content',
    items: [
      { href: '/app/content', labelAr: 'مكتبة المحتوى', labelEn: 'Content Library', icon: <FilesIcon size={18} /> },
      { href: '/app/calendar', labelAr: 'التقويم التحريري', labelEn: 'Calendar', icon: <CalendarDaysIcon size={18} /> },
      { href: '/app/campaigns', labelAr: 'الحملات وروابط QR', labelEn: 'Campaigns & QR', icon: <MegaphoneIcon size={18} /> },
      { href: '/app/media', labelAr: 'مكتبة الوسائط', labelEn: 'Media Library', icon: <ImageIcon size={18} /> },
      { href: '/app/brand', labelAr: 'هوية العلامة (Brand DNA)', labelEn: 'Brand DNA', icon: <PaletteIcon size={18} /> },
    ],
  },
  {
    titleAr: 'التواصل والربط (5 قنوات)',
    titleEn: '5-Channel Hub',
    items: [
      { href: '/app/inbox', labelAr: 'الصندوق الوارد الموحد', labelEn: 'Unified Inbox', icon: <InboxIcon size={18} /> },
      { href: '/app/customers', labelAr: 'العملاء والليدز', labelEn: 'Customers & Leads', icon: <ContactIcon size={18} /> },
      { href: '/app/channels', labelAr: 'مركز ربط المنصات الـ 5', labelEn: 'Channels Connect', icon: <PlugIcon size={18} /> },
    ],
  },
  {
    titleAr: 'الذكاء والأتمتة',
    titleEn: 'Intelligence & Automation',
    items: [
      { href: '/app/agents', labelAr: 'الوكلاء الأذكياء (10)', labelEn: 'AI Agents', icon: <BrainCircuitIcon size={18} /> },
      { href: '/app/automation', labelAr: 'مسارات الأتمتة', labelEn: 'Automation', icon: <WorkflowIcon size={18} /> },
      { href: '/app/analytics', labelAr: 'التحليلات والتقارير', labelEn: 'Analytics', icon: <ChartIcon size={18} /> },
    ],
  },
  {
    titleAr: 'الإدارة والحوكمة',
    titleEn: 'Workspace & Admin',
    items: [
      { href: '/admin', labelAr: 'الواجهة الإدارية العليا', labelEn: 'Executive Admin', icon: <ShieldCheckIcon size={18} /> },
      { href: '/app/team', labelAr: 'الفريق والصلاحيات', labelEn: 'Team & RBAC', icon: <UsersIcon size={18} /> },
      { href: '/app/billing', labelAr: 'الباقة المجانية (0 ريال)', labelEn: 'Free Plan ($0)', icon: <CreditCardIcon size={18} /> },
      { href: '/app/notifications', labelAr: 'التنبيهات الحية', labelEn: 'Live Alerts', icon: <BellIcon size={18} /> },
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
  const { lang, theme, workspaceId, setLang, setTheme, setWorkspaceId } = useUiPreferences();
  const [authState, setAuthState] = useState<'CHECKING' | 'UNCONFIGURED' | 'UNAUTHENTICATED' | 'AUTHENTICATED'>('CHECKING');
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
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
      {/* Desktop Sidebar (Zero Top Bar Architecture) */}
      <aside
        aria-label={lang === 'ar' ? 'القائمة الرئيسية' : 'Primary navigation'}
        className="hidden w-72 shrink-0 flex-col border-e border-[#B48A3E]/25 bg-[#0F1C2E] text-slate-100 lg:flex"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link href="/app" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/crest.jpg"
              alt="M.GH.AL Crest"
              className="h-10 w-10 rounded-xl border border-[#B48A3E]/70 object-cover"
            />
            <div>
              <div className="text-sm font-bold tracking-tight text-white">M.GH.AL OS</div>
              <div className="text-[11px] text-[#D4AF63]">Content & Commerce</div>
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
            className="w-full rounded-xl border border-[#B48A3E]/35 bg-[#162842] px-3 py-2 text-xs font-semibold text-white"
          >
            {workspaces.length === 0 ? (
              <option value={workspaceId}>مساحة عمل M.GH.AL الرئيسية (FREE)</option>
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
                        className={`flex min-h-[40px] items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                          active
                            ? 'bg-[#1B365D] text-white shadow-sm ring-1 ring-[#B48A3E]/60'
                            : 'text-slate-200 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className={active ? 'text-[#B48A3E]' : 'text-slate-400'}>{item.icon}</span>
                          <span>{lang === 'ar' ? item.labelAr : item.labelEn}</span>
                        </span>
                        {item.href === '/app/notifications' && unreadCount > 0 && (
                          <span className="rounded-full bg-[#B91C1C] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {unreadCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Controls & User Profile Footer (Replaces Top Bar Controls) */}
        <div className="space-y-3 border-t border-white/10 bg-[#0B1422] p-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-bold text-slate-200 hover:border-[#B48A3E]"
            >
              <LanguagesIcon size={14} />
              <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-bold text-slate-200 hover:border-[#B48A3E]"
            >
              {theme === 'light' ? <MoonIcon size={14} /> : <SunIcon size={14} />}
              <span>{lang === 'ar' ? 'المظهر' : 'Theme'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-white">
                {lang === 'ar' ? 'المالك التنفيذي' : 'Workspace Owner'}
              </div>
              <div className="truncate text-[11px] text-[#D4AF63]">
                {lang === 'ar' ? 'الخطة المجانية (0 ريال)' : 'Free Plan ($0)'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label={lang === 'ar' ? 'تسجيل الخروج' : 'Sign out'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <LogOutIcon size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Column (No Sticky Top Bar) */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-6">
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-4 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="truncate text-lg font-bold text-[var(--text-primary)] lg:text-2xl">
              {pageTitle}
            </h1>
            {primaryAction && <div className="shrink-0">{primaryAction}</div>}
          </div>
          {children}
        </main>
      </div>

      {/* Arranged Mobile Bottom Navigation (5 Slots) */}
      <nav
        aria-label={lang === 'ar' ? 'التنقل السفلي للهاتف' : 'Mobile bottom navigation'}
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#B48A3E]/30 bg-[var(--bg-surface)]/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5 items-center px-1 py-1.5">
          {[
            { href: '/app', label: lang === 'ar' ? 'الرئيسية' : 'Home', icon: <HouseIcon size={20} /> },
            { href: '/app/create', label: lang === 'ar' ? 'إنشاء' : 'Create', icon: <PlusSquareIcon size={22} />, prominent: true },
            { href: '/app/inbox', label: lang === 'ar' ? 'الوارد' : 'Inbox', icon: <InboxIcon size={20} /> },
            { href: '/app/channels', label: lang === 'ar' ? 'الربط' : 'Connect', icon: <PlugIcon size={20} /> },
          ].map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold ${
                  tab.prominent
                    ? 'bg-[#0F1C2E] text-[#D4AF63] ring-1 ring-[#B48A3E]/50'
                    : active
                      ? 'text-[#B48A3E]'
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
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold text-[var(--text-muted)]"
          >
            <MoreHorizontalIcon size={20} />
            <span>{lang === 'ar' ? 'المزيد' : 'More'}</span>
          </button>
        </div>
      </nav>

      {/* Mobile Luxury More Drawer */}
      {moreOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden">
          <div className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-3xl border-t-2 border-[#B48A3E] bg-[var(--bg-surface)] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/crest.jpg" alt="M.GH.AL" className="h-9 w-9 rounded-lg border border-[#B48A3E]/60 object-cover" />
                <h2 className="text-base font-bold">
                  {lang === 'ar' ? 'كافة أقسام المنصة' : 'All Platform Modules'}
                </h2>
              </div>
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
            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                className="rounded-xl bg-[#0F1C2E] py-3 text-xs font-bold text-white"
              >
                {lang === 'ar' ? 'تبديل المظهر' : 'Toggle Theme'}
              </button>
              <button
                type="button"
                onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] py-3 text-xs font-bold"
              >
                {lang === 'ar' ? 'English' : 'العربية'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
