'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { WorkspaceInviteRecord, WorkspaceMemberRecord, WorkspaceRole } from '@/modules/saas/types';
import { PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

const ROLES: WorkspaceRole[] = [
  'OWNER',
  'ADMIN',
  'MANAGER',
  'EDITOR',
  'PUBLISHER',
  'ANALYST',
  'SUPPORT_AGENT',
];

export default function TeamPage() {
  const { workspaceId } = useUiPreferences();
  const [members, setMembers] = useState<WorkspaceMemberRecord[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInviteRecord[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<WorkspaceRole>('EDITOR');
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/team?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.members)) setMembers(data.members);
    if (Array.isArray(data?.invitations)) setInvitations(data.invitations);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    const res = await fetch('/api/saas/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, email, role }),
    });
    if (res.ok) {
      setEmail('');
      setNotice('تم إنشاء الدعوة بصلاحية خادمية موثقة.');
      await load();
    }
  };

  const revokeInvite = async (inviteId: string) => {
    await fetch('/api/saas/team', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, type: 'REVOKE_INVITE', inviteId }),
    });
    await load();
  };

  return (
    <AppShell titleAr="الفريق والأدوار (RBAC)" titleEn="Team & Permissions">
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleInvite} className="exec-card space-y-3 p-5">
          <h2 className="text-base font-bold">دعوة عضو جديد</h2>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="member@company.com"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as WorkspaceRole)}
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm"
          >
            {ROLES.filter((r) => r !== 'OWNER').map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <PrimaryButton type="submit" className="w-full">إرسال دعوة</PrimaryButton>
          {notice && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</div>}
        </form>

        <div className="space-y-4 lg:col-span-2">
          <div className="exec-card p-5">
            <h2 className="text-base font-bold">الأعضاء الحاليون</h2>
            <div className="mt-3 space-y-2">
              {members.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-sm">
                  <div>
                    <div className="font-bold">{m.fullName}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{m.email}</div>
                  </div>
                  <StatusBadge variant="gold">{m.role}</StatusBadge>
                </div>
              ))}
            </div>
          </div>

          <div className="exec-card p-5">
            <h2 className="text-base font-bold">الدعوات المعلقة</h2>
            {invitations.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">لا توجد دعوات معلقة.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {invitations.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                    <div>
                      <strong>{inv.email}</strong> — {inv.role}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge variant={inv.status === 'PENDING' ? 'warning' : 'neutral'}>{inv.status}</StatusBadge>
                      {inv.status === 'PENDING' && (
                        <SecondaryButton onClick={() => revokeInvite(inv.id)}>إلغاء الدعوة</SecondaryButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
