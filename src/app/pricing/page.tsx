'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PlanDefinition } from '@/modules/saas/plans';
import { LoadingSkeleton, StatusBadge } from '@/components/ui/DesignSystem';

export default function PricingPage() {
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch('/api/billing/plans')
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d?.plans)) setPlans(d.plans);
        })
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <StatusBadge variant="gold">سياسة الصفر ريال أولاً — بدون اشتراكات مفاجئة</StatusBadge>
          <h1 className="mt-3 text-3xl font-bold">خطط وحدود الاستخدام في M.GH.AL Content OS</h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
            الأسعار والحصص قابلة للتهيئة من الخادم وليست ثابتة في الواجهة. الخطة المجانية مفعّلة افتراضياً بتكلفة 0 ريال، ولا يتم تفعيل أي خطة مدفوعة دون موافقة صريحة وبوابة دفع معتمدة.
          </p>
        </div>
        <Link href="/" className="rounded-lg border border-[var(--border-subtle)] px-4 py-2.5 text-sm font-semibold">
          العودة للرئيسية
        </Link>
      </div>

      {loading ? (
        <div className="mt-8">
          <LoadingSkeleton rows={4} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.tier}
              className={`exec-card flex flex-col justify-between p-6 ${
                plan.zeroCostCompatible ? 'ring-2 ring-[#B48A3E]' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold">{plan.nameAr}</h2>
                  {plan.zeroCostCompatible && <StatusBadge variant="success">مجانية 0 ريال</StatusBadge>}
                </div>
                <div className="mt-2 text-2xl font-bold text-[#1B365D]">{plan.priceLabelAr}</div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">{plan.descriptionAr}</p>
                <ul className="mt-4 space-y-1.5 border-t border-[var(--border-subtle)] pt-4 text-xs">
                  <li>مساحات العمل: <strong>{plan.limits.workspaces}</strong></li>
                  <li>الأعضاء: <strong>{plan.limits.members}</strong></li>
                  <li>القنوات المتصلة: <strong>{plan.limits.channels}</strong></li>
                  <li>المحتوى الشهري: <strong>{plan.limits.monthlyContentItems}</strong></li>
                  <li>حصص الذكاء الاصطناعي: <strong>{plan.limits.monthlyAiGenerations}</strong></li>
                  <li>مساحة التخزين: <strong>{plan.limits.storageMb} MB</strong></li>
                  <li>عمليات الأتمتة: <strong>{plan.limits.automationRunsPerMonth} / شهر</strong></li>
                  <li>الصندوق الوارد: {plan.capabilities.inbox}</li>
                  <li>التحليلات: {plan.capabilities.analytics}</li>
                  <li>الدعم: {plan.capabilities.support}</li>
                </ul>
              </div>
              <div className="mt-6">
                <Link
                  href="/register"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#0F1C2E] px-4 text-sm font-semibold text-white hover:bg-[#1B365D]"
                >
                  {plan.zeroCostCompatible ? 'ابدأ بالخطة المجانية الآن' : 'سجّل وابدأ مجاناً'}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
