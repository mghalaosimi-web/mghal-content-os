'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { ActiveSessionRecord } from '@/modules/saas/types';
import { DestructiveButton, StatusBadge } from '@/components/ui/DesignSystem';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  status: string;
  createdAt: string;
}

export default function SecurityPage() {
  const { workspaceId } = useUiPreferences();
  const [sessions, setSessions] = useState<ActiveSessionRecord[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);

  const load = useCallback(async () => {
    const [sessRes, logRes] = await Promise.all([
      fetch(`/api/saas/security?workspaceId=${encodeURIComponent(workspaceId)}`).then((r) => r.json()).catch(() => null),
      fetch('/api/audit-logs').then((r) => r.json()).catch(() => null),
    ]);
    if (Array.isArray(sessRes?.sessions)) setSessions(sessRes.sessions);
    if (Array.isArray(logRes?.data)) setLogs(logRes.data);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const revoke = async (sessionId: string) => {
    await fetch('/api/saas/security', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, sessionId }),
    });
    await load();
  };

  return (
    <AppShell titleAr="التدقيق والأمان" titleEn="Audit & Security">
      <div className="space-y-6">
        <div className="exec-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">الجلسات النشطة</h2>
            <StatusBadge variant="success">تشفير AES-256-GCM نشط — لا يتم كشف أي مفاتيح</StatusBadge>
          </div>
          <div className="mt-3 space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                <div>
                  <div className="font-bold">{s.deviceLabel}</div>
                  <div className="text-[var(--text-muted)]">IP: {s.ipMasked}</div>
                </div>
                {s.revoked ? (
                  <StatusBadge variant="neutral">ملغاة</StatusBadge>
                ) : (
                  <DestructiveButton onClick={() => revoke(s.id)}>إنهاء الجلسة</DestructiveButton>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="exec-card p-5">
          <h2 className="text-base font-bold">سجل التدقيق الأمني (Audit Log)</h2>
          {logs.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">لا توجد أحداث تدقيق مسجلة حالياً.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {logs.slice(0, 20).map((row) => (
                <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] p-2.5 text-xs">
                  <span><strong>{row.action}</strong> ({row.entityType})</span>
                  <StatusBadge variant={row.status === 'FAILURE' ? 'error' : 'info'}>{row.status}</StatusBadge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
