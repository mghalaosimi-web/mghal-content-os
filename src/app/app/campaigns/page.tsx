'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { CampaignRecord } from '@/modules/saas/types';
import { PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function CampaignsPage() {
  const { workspaceId } = useUiPreferences();
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [name, setName] = useState('');
  const [type, setType] = useState<CampaignRecord['type']>('CONTENT');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/campaigns?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.campaigns)) setCampaigns(data.campaigns);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !goal.trim()) return;
    setBusy(true);
    try {
      await fetch('/api/saas/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          name,
          type,
          goal,
          audience: 'الجمهور العربي المستهدف',
          channels: ['FACEBOOK', 'INSTAGRAM', 'TELEGRAM'],
          status: 'DRAFT',
          startDate: new Date().toISOString().slice(0, 10),
          endDate: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
        }),
      });
      setName('');
      setGoal('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (campaignId: string, status: CampaignRecord['status']) => {
    await fetch('/api/saas/campaigns', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, campaignId, status }),
    });
    await load();
  };

  return (
    <AppShell titleAr="الحملات التسويقية العضوية" titleEn="Campaigns">
      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        ملاحظة فصل الصلاحيات: هذه الوحدة مخصصة للحملات العضوية والمحتوى فقط (تكلفة 0 ريال)، ولا تتصل بأي حسابات إعلانات مدفوعة دون تكامل إعلاني رسمي منفصل.
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleCreate} className="exec-card space-y-3 p-5">
          <h2 className="text-base font-bold">إنشاء حملة جديدة</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="اسم الحملة" className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <select value={type} onChange={(e) => setType(e.target.value as CampaignRecord['type'])} className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm">
            <option value="CONTENT">حملة محتوى</option>
            <option value="PRODUCT">ترويج منتج</option>
            <option value="AWARENESS">حملة وعي</option>
            <option value="SEASONAL">حملة موسمية</option>
            <option value="ENGAGEMENT">حملة تفاعل</option>
          </select>
          <textarea rows={3} value={goal} onChange={(e) => setGoal(e.target.value)} required placeholder="هدف الحملة..." className="w-full rounded-lg border border-[var(--border-subtle)] p-3 text-sm" />
          <PrimaryButton type="submit" loading={busy} className="w-full">إنشاء الحملة</PrimaryButton>
        </form>

        <div className="space-y-3 lg:col-span-2">
          {campaigns.map((camp) => (
            <div key={camp.id} className="exec-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold">{camp.name}</h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{camp.goal}</p>
                </div>
                <StatusBadge variant={camp.status === 'ACTIVE' ? 'success' : camp.status === 'PAUSED' ? 'warning' : 'info'}>
                  {camp.status}
                </StatusBadge>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {camp.status !== 'ACTIVE' && (
                  <PrimaryButton onClick={() => setStatus(camp.id, 'ACTIVE')}>تفعيل</PrimaryButton>
                )}
                {camp.status === 'ACTIVE' && (
                  <SecondaryButton onClick={() => setStatus(camp.id, 'PAUSED')}>إيقاف مؤقت</SecondaryButton>
                )}
                {camp.status !== 'COMPLETED' && (
                  <SecondaryButton onClick={() => setStatus(camp.id, 'COMPLETED')}>إتمام الحملة</SecondaryButton>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
