'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { OwnerAuthGate } from '@/components/OwnerAuthGate';

interface WorkspaceRow {
  id: string;
  name: string;
  planTier: string;
  slug?: string;
}

interface SecurityEventRow {
  id: string;
  action: string;
  actor?: string;
  createdAt?: string;
  details?: string;
}

export default function ExecutiveAdminConsolePage() {
  const [authState, setAuthState] = useState<'CHECKING' | 'UNCONFIGURED' | 'UNAUTHENTICATED' | 'AUTHENTICATED'>('CHECKING');
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);
  const [auditEvents, setAuditEvents] = useState<SecurityEventRow[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'tenants' | 'security'>('overview');

  const loadAdminData = useCallback(async () => {
    try {
      const sessionRes = await fetch('/api/auth/session');
      const sessionJson = await sessionRes.json().catch(() => null);
      if (!sessionJson?.configured) {
        setAuthState('UNCONFIGURED');
        return;
      }
      if (!sessionJson?.authenticated) {
        setAuthState('UNAUTHENTICATED');
        return;
      }
      setAuthState('AUTHENTICATED');

      const [wsRes, secRes] = await Promise.all([
        fetch('/api/saas/workspaces'),
        fetch('/api/saas/security'),
      ]);
      const wsJson = await wsRes.json().catch(() => null);
      const secJson = await secRes.json().catch(() => null);
      if (Array.isArray(wsJson?.workspaces)) setWorkspaces(wsJson.workspaces);
      if (Array.isArray(secJson?.events)) setAuditEvents(secJson.events);
    } catch {
      setAuthState('UNAUTHENTICATED');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAdminData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAdminData]);

  if (authState === 'CHECKING') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
        <div className="rounded-2xl border border-[#B48A3E]/40 bg-[var(--bg-surface)] px-6 py-4 text-sm font-bold">
          جارٍ التحقق من صلاحيات الإدارة العليا...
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
          void loadAdminData();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] pb-24 text-[var(--text-primary)] lg:pb-12">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Executive Admin Hero (No Top Bar) */}
        <section className="relative overflow-hidden rounded-3xl border border-[#B48A3E]/50 bg-[#0F1C2E] p-6 text-white shadow-xl sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/crest.jpg"
                alt="M.GH.AL Admin"
                className="h-16 w-16 rounded-2xl border-2 border-[#B48A3E] object-cover shadow-lg"
              />
              <div>
                <div className="text-xs font-bold text-[#D4AF63]">
                  الواجهة الإدارية العليا المحمية • منفصلة عن مساحة المستخدمين
                </div>
                <h1 className="mt-1 text-xl font-bold sm:text-2xl">
                  غرفة الحوكمة والرقابة التنفيذية لـ M.GH.AL
                </h1>
              </div>
            </div>
            <Link
              href="/app"
              className="rounded-xl border border-[#B48A3E]/60 bg-white/10 px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-white/15"
            >
              العودة لمساحة المستخدم (/app)
            </Link>
          </div>
        </section>

        {/* Governance KPIs */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">المساحات المسجلة</div>
            <div className="mt-1 text-2xl font-bold">{workspaces.length}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">التكلفة الشهرية للبنية</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">0 ريال</div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">القنوات الموحدة</div>
            <div className="mt-1 text-2xl font-bold text-[#B48A3E]">5 / 5</div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="text-xs text-[var(--text-muted)]">أحداث سجل التدقيق</div>
            <div className="mt-1 text-2xl font-bold text-emerald-600">{auditEvents.length}</div>
          </div>
        </section>

        {/* Tab Switcher */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5">
          {[
            { id: 'overview', label: 'نظرة عامة' },
            { id: 'tenants', label: 'المساحات والمستأجرون' },
            { id: 'security', label: 'الأمان وسجل التدقيق' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'overview' | 'tenants' | 'security')}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                activeTab === tab.id ? 'bg-[#0F1C2E] text-[#D4AF63]' : 'text-[var(--text-muted)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2">
              <h2 className="text-sm font-bold">انضباط التكلفة الصفرية (0 ريال)</h2>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                تعمل المنصة على Vercel Hobby + Neon Free PostgreSQL + Gemini Free Tier + Telegram Bot API مجاناً بالكامل. ردود خدمة العملاء الواردة على WhatsApp مجانية، وقد تفرض Meta رسوماً فقط على قوالب التسويق الصادرة.
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2">
              <h2 className="text-sm font-bold">عزل الواجهة الإدارية عن مساحة المستخدم</h2>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                هذا المسار (/admin) محمي ببوابة جلسة المالك (OwnerAuthGate) ومعزول عن شاشات النشر والإنشاء اليومية في (/app) لضمان الاستقرار ومنع تضارب الصلاحيات.
              </p>
            </div>
          </section>
        )}

        {activeTab === 'tenants' && (
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-bold">المساحات المسجلة (بيانات حية من الخادم)</h2>
            {workspaces.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">لا توجد مساحات إضافية مسجلة حالياً.</p>
            ) : (
              workspaces.map((ws) => (
                <div
                  key={ws.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4"
                >
                  <div>
                    <div className="text-sm font-bold">{ws.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">المعرّف: {ws.id}</div>
                  </div>
                  <span className="rounded-full bg-[#0F1C2E] px-3 py-1 text-xs font-bold text-[#D4AF63]">
                    {ws.planTier}
                  </span>
                </div>
              ))
            )}
          </section>
        )}

        {activeTab === 'security' && (
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-bold">سجل التدقيق الأمني المباشر</h2>
            {auditEvents.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">السجل نظيف ولا توجد أحداث أمنية طارئة.</p>
            ) : (
              auditEvents.slice(0, 15).map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3.5 text-xs"
                >
                  <div className="font-bold">{ev.action}</div>
                  {ev.details && <div className="mt-1 text-[var(--text-muted)]">{ev.details}</div>}
                </div>
              ))
            )}
          </section>
        )}
      </div>

      {/* Arranged Mobile Bottom Bar for Admin */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#B48A3E]/35 bg-[var(--bg-surface)]/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-3 px-2 py-1.5 text-xs font-bold">
          <button type="button" onClick={() => setActiveTab('overview')} className={`py-2.5 ${activeTab === 'overview' ? 'text-[#B48A3E]' : 'text-[var(--text-muted)]'}`}>
            القيادة
          </button>
          <button type="button" onClick={() => setActiveTab('tenants')} className={`py-2.5 ${activeTab === 'tenants' ? 'text-[#B48A3E]' : 'text-[var(--text-muted)]'}`}>
            المساحات
          </button>
          <button type="button" onClick={() => setActiveTab('security')} className={`py-2.5 ${activeTab === 'security' ? 'text-[#B48A3E]' : 'text-[var(--text-muted)]'}`}>
            الأمان
          </button>
        </div>
      </nav>
    </div>
  );
}
