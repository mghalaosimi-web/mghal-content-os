'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { AgentConfigRecord, AgentExecutionRecord } from '@/modules/saas/types';
import { PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function AgentsPage() {
  const { workspaceId } = useUiPreferences();
  const [agents, setAgents] = useState<AgentConfigRecord[]>([]);
  const [executions, setExecutions] = useState<AgentExecutionRecord[]>([]);
  const [promptMap, setPromptMap] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/agents?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.agents)) setAgents(data.agents);
    if (Array.isArray(data?.executions)) setExecutions(data.executions);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const patchAgent = async (agentId: string, patch: { enabled?: boolean; requireHumanApproval?: boolean }) => {
    await fetch('/api/saas/agents', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, agentId, ...patch }),
    });
    await load();
  };

  const runTask = async (agentId: string) => {
    const taskPrompt = promptMap[agentId]?.trim() || 'تحليل وتجهيز مقترح لمساحة العمل الحالية';
    const res = await fetch('/api/saas/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, agentId, taskPrompt }),
    });
    const data = await res.json().catch(() => null);
    setNotice(data?.execution?.resultSummary || data?.error || 'تم التنفيذ.');
    await load();
  };

  return (
    <AppShell titleAr="مركز التحكم بالوكلاء الأذكياء (10 وكلاء)" titleEn="AI Agents Control Center">
      <div className="space-y-6">
        {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">{notice}</div>}

        <div className="grid gap-4 md:grid-cols-2">
          {agents.map((ag) => (
            <div key={ag.id} className="exec-card space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">{ag.nameAr}</h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{ag.purposeAr}</p>
                </div>
                <StatusBadge variant={ag.enabled ? 'success' : 'neutral'}>
                  {ag.enabled ? 'مفعّل' : 'متوقف'}
                </StatusBadge>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <StatusBadge variant="info">الصلاحية: {ag.permissionLevel}</StatusBadge>
                <StatusBadge variant="gold">الاستخدام اليومي: {ag.runsToday}/{ag.dailyLimit}</StatusBadge>
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                الأدوات المصرح بها: {ag.allowedTools.join(' · ')}
              </div>
              <div className="flex gap-2">
                <input
                  value={promptMap[ag.id] ?? ''}
                  onChange={(e) => setPromptMap((prev) => ({ ...prev, [ag.id]: e.target.value }))}
                  placeholder="أدخل مهمة قصيرة لهذا الوكيل..."
                  className="min-h-[40px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs"
                />
                <PrimaryButton disabled={!ag.enabled} onClick={() => runTask(ag.id)}>
                  تشغيل
                </PrimaryButton>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2">
                <SecondaryButton onClick={() => patchAgent(ag.id, { enabled: !ag.enabled })}>
                  {ag.enabled ? 'تعطيل الوكيل' : 'تفعيل الوكيل'}
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => patchAgent(ag.id, { requireHumanApproval: !ag.requireHumanApproval })}
                >
                  {ag.requireHumanApproval ? 'الموافقة البشرية: إلزامية' : 'الموافقة البشرية: اختيارية'}
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>

        <div className="exec-card p-5">
          <h2 className="text-base font-bold">سجل تنفيذ الوكلاء</h2>
          {executions.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">لا توجد عمليات تنفيذ مسجلة بعد.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {executions.map((ex) => (
                <li key={ex.id} className="rounded-lg border border-[var(--border-subtle)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <strong>{ex.roleId}</strong>
                    <StatusBadge variant={ex.status === 'COMPLETED' ? 'success' : 'warning'}>{ex.status}</StatusBadge>
                  </div>
                  <div className="mt-1 text-[var(--text-secondary)]">{ex.resultSummary}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}
