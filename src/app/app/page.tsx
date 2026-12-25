'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import {
  CalendarDaysIcon,
  FilesIcon,
  InboxIcon,
  PlugIcon,
  PlusSquareIcon,
  UsersIcon,
} from '@/components/ui/LucideIcons';
import { MetricCard, StatusBadge } from '@/components/ui/DesignSystem';

interface ContentRow {
  id: string;
  title: string;
  status: string;
  updatedAt?: string;
}

export default function AppHomePage() {
  const { workspaceId } = useUiPreferences();
  const [items, setItems] = useState<ContentRow[]>([]);
  const [inboxCount, setInboxCount] = useState(0);
  const [leadsCount, setLeadsCount] = useState(0);
  const [connectedCount, setConnectedCount] = useState(0);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d'>('30d');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        fetch('/api/content').then((r) => r.json()).catch(() => null),
        fetch(`/api/saas/inbox?workspaceId=${encodeURIComponent(workspaceId)}`).then((r) => r.json()).catch(() => null),
        fetch('/api/crm/leads').then((r) => r.json()).catch(() => null),
        fetch('/api/platforms/accounts').then((r) => r.json()).catch(() => null),
      ]).then(([c, inb, crm, plat]) => {
        if (Array.isArray(c?.data)) setItems(c.data);
        if (Array.isArray(inb?.conversations)) setInboxCount(inb.conversations.length);
        if (Array.isArray(crm?.leads)) setLeadsCount(crm.leads.length);
        if (Array.isArray(plat?.accounts)) {
          setConnectedCount(plat.accounts.filter((a: { connected?: boolean }) => a.connected).length);
        }
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [workspaceId]);

  const published = items.filter((i) => i.status === 'PUBLISHED').length;
  const scheduled = items.filter((i) => i.status === 'SCHEDULED').length;
  const pending = items.filter((i) => i.status === 'PENDING_APPROVAL' || i.status === 'DRAFT').length;

  return (
    <AppShell
      titleAr="لوحة القيادة التنفيذية"
      titleEn="Executive Home"
      primaryAction={
        <Link
          href="/app/create"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F1C2E] px-4 text-sm font-semibold text-white hover:bg-[#1B365D]"
        >
          <PlusSquareIcon size={16} />
          <span>إنشاء محتوى</span>
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="exec-card relative overflow-hidden bg-[#0F1C2E] text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/hero-command-center.jpg"
            alt="مركز القيادة التنفيذي"
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="max-w-xl">
              <div className="inline-flex rounded-full border border-[#B48A3E]/50 bg-[#B48A3E]/20 px-3 py-1 text-[11px] font-bold text-[#E5C17B]">
                مركز القيادة التنفيذي الموحد · Asia/Aden · خطة 0 ريال
              </div>
              <h2 className="mt-2.5 text-xl font-bold lg:text-2xl">M.GH.AL Content &amp; Commerce OS</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                جميع المؤشرات مستمدة مباشرة من بيانات مساحتك الفعلية دون أرقام تقديرية مخترعة.
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/crest.jpg"
              alt="شعار M.GH.AL الرسمي"
              className="hidden h-20 w-20 rounded-2xl border-2 border-[#B48A3E]/70 object-cover shadow-xl sm:block"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <select
            aria-label="الفترة الزمنية"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
            className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold"
          >
            <option value="7d">آخر 7 أيام</option>
            <option value="30d">آخر 30 يوماً</option>
            <option value="90d">آخر 90 يوماً</option>
          </select>
        </div>

        {/* KPI Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <MetricCard label="منشورات منشورة" value={published} sublabel={`النطاق: ${dateRange}`} icon={<FilesIcon size={18} />} />
          <MetricCard label="منشورات مجدولة" value={scheduled} sublabel="توقيت Asia/Aden" icon={<CalendarDaysIcon size={18} />} />
          <MetricCard label="بانتظار الاعتماد" value={pending} sublabel="مسودات ومراجعة" icon={<FilesIcon size={18} />} />
          <MetricCard label="محادثات الوارد" value={inboxCount} sublabel="الصندوق الموحد" icon={<InboxIcon size={18} />} />
          <MetricCard label="العملاء المحتملون" value={leadsCount} sublabel="سجل CRM" icon={<UsersIcon size={18} />} />
          <MetricCard label="القنوات المتصلة" value={`${connectedCount} / 5`} sublabel="صحة التكاملات" icon={<PlugIcon size={18} />} />
        </div>

        {/* Quick Actions & Status Panels */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="exec-card p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">أحدث عناصر المحتوى والاعتمادات</h2>
              <Link href="/app/content" className="text-xs font-semibold text-[#1B365D] hover:underline">
                فتح المكتبة ←
              </Link>
            </div>
            {items.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                لا توجد منشورات بعد. ابدأ بإنشاء أول محتوى من الاستوديو.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
                {items.slice(0, 5).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <span className="truncate font-medium">{item.title}</span>
                    <StatusBadge variant={item.status === 'PUBLISHED' ? 'success' : 'info'}>
                      {item.status}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="exec-card p-5">
            <h2 className="text-base font-bold">إجراءات سريعة</h2>
            <div className="mt-4 flex flex-col gap-2">
              {[
                { href: '/app/create', label: 'إنشاء محتوى جديد' },
                { href: '/app/calendar', label: 'فتح التقويم التحريري' },
                { href: '/app/inbox', label: 'عرض الصندوق الوارد الموحد' },
                { href: '/app/channels', label: 'ربط قناة رسمية جديدة' },
                { href: '/app/analytics', label: 'عرض تقرير الأداء' },
                { href: '/app/billing', label: 'مراقبة حصص الخطة المجانية (0 ريال)' },
              ].map((act) => (
                <Link
                  key={act.href}
                  href={act.href}
                  className="flex min-h-[42px] items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 text-xs font-semibold hover:border-[#B48A3E]"
                >
                  <span>{act.label}</span>
                  <span>←</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
