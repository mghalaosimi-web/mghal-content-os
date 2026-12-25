'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { WorkflowRecord } from '@/modules/saas/types';
import { PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function AutomationPage() {
  const { workspaceId } = useUiPreferences();
  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('عند اعتماد محتوى جديد');
  const [condition, setCondition] = useState('القناة متصلة ومصرح لها');
  const [action, setAction] = useState('جدولة النشر وإرسال إشعار للمالك');
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/workflows?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.workflows)) setWorkflows(data.workflows);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch('/api/saas/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, name, trigger, condition, action, maxRunsPerHour: 15 }),
    });
    setName('');
    setNotice('تم إنشاء مسار الأتمتة بحد أقصى 15 تشغيلاً/ساعة لمنع الحلقات اللانهائية.');
    await load();
  };

  const handleAction = async (workflowId: string, mode: 'TOGGLE' | 'RUN') => {
    const res = await fetch('/api/saas/workflows', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, workflowId, mode }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) setNotice(data?.error || 'تعذر التشغيل.');
    else setNotice(mode === 'RUN' ? 'تم تنفيذ المسار بنجاح ضمن الحد الآمن.' : 'تم تحديث حالة المسار.');
    await load();
  };

  return (
    <AppShell titleAr="الأتمتة ومسارات العمل" titleEn="Workflow Automation">
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleCreate} className="exec-card space-y-3 p-5">
          <h2 className="text-base font-bold">إنشاء مسار أتمتة منضبط</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="اسم المسار" className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <input value={trigger} onChange={(e) => setTrigger(e.target.value)} placeholder="المُحفّز (Trigger)" className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <input value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="الشرط (Condition)" className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="الإجراء (Action)" className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <PrimaryButton type="submit" className="w-full">حفظ المسار</PrimaryButton>
        </form>

        <div className="space-y-3 lg:col-span-2">
          {notice && <div className="rounded-xl bg-blue-50 px-4 py-2.5 text-xs text-[#1B365D]">{notice}</div>}
          {workflows.map((wf) => (
            <div key={wf.id} className="exec-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">{wf.name}</h3>
                <StatusBadge variant={wf.enabled ? 'success' : 'neutral'}>
                  {wf.enabled ? 'نشط' : 'متوقف'} · {wf.runsThisHour}/{wf.maxRunsPerHour} ساعي
                </StatusBadge>
              </div>
              <div className="mt-2 space-y-1 text-xs text-[var(--text-secondary)]">
                <div><strong>المُحفّز:</strong> {wf.trigger}</div>
                <div><strong>الشرط:</strong> {wf.condition}</div>
                <div><strong>الإجراء:</strong> {wf.action}</div>
              </div>
              <div className="mt-3 flex gap-2">
                <PrimaryButton disabled={!wf.enabled} onClick={() => handleAction(wf.id, 'RUN')}>
                  تشغيل تجريبي آمن
                </PrimaryButton>
                <SecondaryButton onClick={() => handleAction(wf.id, 'TOGGLE')}>
                  {wf.enabled ? 'إيقاف مؤقت' : 'استئناف'}
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
