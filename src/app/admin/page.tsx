'use client';

import React, { useState } from 'react';
import Link from 'next/link';

const TENANTS = [
  { id: 't1', name: 'متجر النخبة للتجارة', type: 'نشاط تجاري', plan: 'FREE ($0)', status: 'نشط' },
  { id: 't2', name: 'استوديو صانع المحتوى', type: 'صانع محتوى', plan: 'FREE ($0)', status: 'نشط' },
  { id: 't3', name: 'وكالة أفق الرقمية', type: 'وكالة متعددة العملاء', plan: 'FREE ($0)', status: 'قيد المراجعة' },
];

export default function ExecutiveAdminConsolePage() {
  const [tenants, setTenants] = useState(TENANTS);

  const toggleStatus = (id: string) => {
    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: t.status === 'نشط' ? 'قيد المراجعة' : 'نشط' } : t))
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] pb-12">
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
                  الواجهة الإدارية العليا • منفصلة عن مساحة المستخدمين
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
            <div className="mt-1 text-2xl font-bold">{tenants.length}</div>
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
            <div className="text-xs text-[var(--text-muted)]">حالة العزل والأمان</div>
            <div className="mt-1 text-lg font-bold text-emerald-600">RBAC Active</div>
          </div>
        </section>

        {/* Tenants Management */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="text-base font-bold">إدارة المساحات والمستأجرين (Multi-Tenant)</h2>
          {tenants.map((tn) => (
            <div
              key={tn.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="text-sm font-bold">{tn.name}</div>
                <div className="text-xs text-[var(--text-muted)]">
                  {tn.type} • {tn.plan}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#0F1C2E] px-3 py-1 text-xs font-bold text-[#D4AF63]">
                  {tn.status}
                </span>
                <button
                  type="button"
                  onClick={() => toggleStatus(tn.id)}
                  className="rounded-xl border border-[#B48A3E]/50 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold"
                >
                  تبديل الحالة
                </button>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
