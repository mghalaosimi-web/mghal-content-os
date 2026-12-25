'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import { ConfirmationDialog, DestructiveButton, PrimaryButton, SecondaryButton } from '@/components/ui/DesignSystem';

export default function SettingsPage() {
  const { workspaceId, lang, theme, setLang, setTheme } = useUiPreferences();
  const [wsName, setWsName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Aden');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch(`/api/saas/workspaces?workspaceId=${encodeURIComponent(workspaceId)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d?.active?.name) setWsName(d.active.name);
          if (d?.active?.timezone) setTimezone(d.active.timezone);
        })
        .catch(() => null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [workspaceId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/saas/workspaces', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId, name: wsName, timezone, language: lang }),
    });
    if (res.ok) setNotice('تم حفظ إعدادات مساحة العمل.');
  };

  const handleExport = async () => {
    const res = await fetch(`/api/saas/workspaces?workspaceId=${encodeURIComponent(workspaceId)}&export=1`);
    const data = await res.json().catch(() => null);
    if (!data?.bundle) return;
    const blob = new Blob([JSON.stringify(data.bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workspace-${workspaceId}-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteWorkspace = async () => {
    const res = await fetch(`/api/saas/workspaces?workspaceId=${encodeURIComponent(workspaceId)}`, {
      method: 'DELETE',
    });
    const data = await res.json().catch(() => null);
    setConfirmDeleteOpen(false);
    setNotice(res.ok ? 'تم حذف مساحة العمل.' : data?.error || 'لا يمكن حذف مساحة العمل الوحيدة.');
  };

  return (
    <AppShell titleAr="الإعدادات" titleEn="Settings">
      <div className="space-y-6">
        <form onSubmit={handleSave} className="exec-card space-y-4 p-5">
          <h2 className="text-base font-bold">ملف مساحة العمل واللغة والمظهر</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className="mb-1 block text-xs font-semibold">اسم مساحة العمل</label>
              <input id="set-name" value={wsName} onChange={(e) => setWsName(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="set-tz" className="mb-1 block text-xs font-semibold">المنطقة الزمنية</label>
              <input id="set-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm" />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <SecondaryButton type="button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
              اللغة الحالية: {lang === 'ar' ? 'العربية (RTL)' : 'English (LTR)'}
            </SecondaryButton>
            <SecondaryButton type="button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
              المظهر الحالي: {theme === 'light' ? 'فاتح (Light)' : 'داكن (Dark)'}
            </SecondaryButton>
          </div>

          {notice && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</div>}
          <PrimaryButton type="submit">حفظ الإعدادات</PrimaryButton>
        </form>

        <div className="exec-card flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-base font-bold">تصدير البيانات ومنطقة الخطر</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              يمكنك تصدير بيانات مساحتك بصيغة JSON في أي وقت، أو حذف مساحة العمل الثانوية بتأكيد صريح.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={handleExport}>تصدير بيانات المساحة (JSON)</SecondaryButton>
            <DestructiveButton onClick={() => setConfirmDeleteOpen(true)}>حذف مساحة العمل</DestructiveButton>
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmDeleteOpen}
        title="تأكيد حذف مساحة العمل"
        description="هذا الإجراء حساس ولا يمكن التراجع عنه (لا يسمح النظام بحذف مساحة العمل الوحيدة). هل تريد المتابعة؟"
        confirmLabel="تأكيد الحذف"
        onConfirm={handleDeleteWorkspace}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </AppShell>
  );
}
