'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import { MetricCard, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function AnalyticsPage() {
  const { workspaceId } = useUiPreferences();
  const [contentCount, setContentCount] = useState(0);
  const [publishedCount, setPublishedCount] = useState(0);
  const [leadsCount, setLeadsCount] = useState(0);
  const [campaignCount, setCampaignCount] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        fetch('/api/content').then((r) => r.json()).catch(() => null),
        fetch('/api/crm/leads').then((r) => r.json()).catch(() => null),
        fetch(`/api/saas/campaigns?workspaceId=${encodeURIComponent(workspaceId)}`).then((r) => r.json()).catch(() => null),
      ]).then(([c, l, camp]) => {
        if (Array.isArray(c?.data)) {
          setContentCount(c.data.length);
          setPublishedCount(c.data.filter((x: { status: string }) => x.status === 'PUBLISHED').length);
        }
        if (Array.isArray(l?.leads)) setLeadsCount(l.leads.length);
        if (Array.isArray(camp?.campaigns)) setCampaignCount(camp.campaigns.length);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [workspaceId]);

  const exportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workspaceId,
      verifiedMetrics: { contentCount, publishedCount, leadsCount, campaignCount },
      externalAttribution: 'NOT_CONFIGURED — لا توجد أرقام إيرادات أو وصول خارجي مختلقة.',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mghal-analytics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      titleAr="التحليلات والتقارير الشفافة"
      titleEn="Analytics & Reports"
      primaryAction={<SecondaryButton onClick={exportReport}>تصدير التقرير JSON</SecondaryButton>}
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="إجمالي المحتوى الفعلي" value={contentCount} sublabel="بيانات محققة" />
          <MetricCard label="المنشور فعلياً" value={publishedCount} sublabel="بيانات محققة" />
          <MetricCard label="الحملات المسجلة" value={campaignCount} sublabel="بيانات محققة" />
          <MetricCard label="العملاء المحتملون (CRM)" value={leadsCount} sublabel="بيانات محققة" />
        </div>

        <div className="exec-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">مؤشرات الوصول والتحويل الخارجي</h2>
            <StatusBadge variant="warning">غير مفعّل خارجياً بعد</StatusBadge>
          </div>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            تلتزم المنصة بعدم تلفيق أرقام الوصول (Reach) أو الإيرادات (Revenue Attribution). ستظهر مؤشرات التفاعل الخارجي تلقائياً فور ربط رموز الوصول الرسمية للقنوات (Facebook/Instagram Insights وTikTok API)، وتُحسب الإيرادات فقط بعد تأكيد الطلبات في سجل CRM.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
