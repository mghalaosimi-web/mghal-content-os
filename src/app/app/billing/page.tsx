'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { PlanDefinition } from '@/modules/saas/plans';
import type { UsageCounters } from '@/modules/saas/types';
import { MetricCard, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function BillingPage() {
  const { workspaceId } = useUiPreferences();
  const [currentPlan, setCurrentPlan] = useState<PlanDefinition | null>(null);
  const [usage, setUsage] = useState<UsageCounters | null>(null);
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/billing?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (data?.currentPlan) setCurrentPlan(data.currentPlan);
    if (data?.usage) setUsage(data.usage);
    if (Array.isArray(data?.plans)) setPlans(data.plans);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handlePlanRequest = async (targetTier: PlanDefinition['tier']) => {
    const res = await fetch('/api/saas/billing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, targetTier }),
    });
    const data = await res.json().catch(() => null);
    setMessage(data?.message || data?.error || 'تم استلام الطلب.');
    await load();
  };

  return (
    <AppShell titleAr="الاشتراك والاستهلاك (سياسة 0 ريال)" titleEn="Billing & Quotas">
      <div className="space-y-6">
        <div className="exec-card flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <StatusBadge variant="success">الخطة النشطة: {currentPlan?.nameAr || 'الخطة المجانية (صفر ريال)'}</StatusBadge>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              بوابة الدفع غير مفعّلة عمداً التزاماً بسياسة الصفر ريال؛ لا توجد أي رسوم أو خصومات أو محاكاة دفع وهمية.
            </p>
          </div>
          <div className="text-xl font-bold text-[#1B365D]">{currentPlan?.priceLabelAr || '0 ريال / شهرياً'}</div>
        </div>

        {usage && currentPlan && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard label="المحتوى الشهري" value={`${usage.contentItemsCreated} / ${currentPlan.limits.monthlyContentItems}`} sublabel={`الفترة: ${usage.periodKey}`} />
            <MetricCard label="توليد الذكاء الاصطناعي" value={`${usage.aiGenerationsUsed} / ${currentPlan.limits.monthlyAiGenerations}`} sublabel="تقييد تلقائي آمن" />
            <MetricCard label="مساحة التخزين" value={`${usage.storageUsedMb} / ${currentPlan.limits.storageMb} MB`} sublabel="ضمن الحد المجاني" />
            <MetricCard label="عمليات الأتمتة" value={`${usage.automationRuns} / ${currentPlan.limits.automationRunsPerMonth}`} sublabel="حماية الحلقات نشطة" />
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            {message}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          {plans.map((plan) => (
            <div key={plan.tier} className="exec-card flex flex-col justify-between p-4">
              <div>
                <div className="font-bold text-sm">{plan.nameAr}</div>
                <div className="mt-1 text-base font-bold text-[#1B365D]">{plan.priceLabelAr}</div>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{plan.descriptionAr}</p>
              </div>
              <div className="mt-4">
                <SecondaryButton className="w-full" onClick={() => handlePlanRequest(plan.tier)}>
                  {plan.tier === 'FREE' ? 'تثبيت الخطة المجانية' : 'فحص متطلبات الترقية'}
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
