'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/shell/AppShell';
import {
  ConfirmationDialog,
  EmptyState,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  StatusBadge,
  Tabs,
} from '@/components/ui/DesignSystem';

interface LibraryItem {
  id: string;
  title: string;
  topic: string;
  status: string;
  updatedAt?: string;
}

const STATUS_TABS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'DRAFT', label: 'مسودات' },
  { id: 'PENDING_APPROVAL', label: 'بانتظار الاعتماد' },
  { id: 'APPROVED', label: 'معتمد' },
  { id: 'SCHEDULED', label: 'مجدول' },
  { id: 'PUBLISHED', label: 'منشور' },
  { id: 'REJECTED', label: 'مرفوض/مؤرشف' },
];

export default function ContentLibraryPage() {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [activeTab, setActiveTab] = useState('ALL');
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LibraryItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/content').catch(() => null);
    const data = await res?.json().catch(() => null);
    if (Array.isArray(data?.data)) setItems(data.data);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const updateStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/content/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFeedback(`تم تحديث الحالة إلى ${status}.`);
      await load();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/content/${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' });
    setDeleteTarget(null);
    setFeedback('تم حذف العنصر بعد التأكيد.');
    await load();
  };

  const filtered = items.filter((item) => {
    if (activeTab !== 'ALL' && item.status !== activeTab) return false;
    if (query.trim() && !`${item.title} ${item.topic}`.toLowerCase().includes(query.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <AppShell
      titleAr="مكتبة المحتوى"
      titleEn="Content Library"
      primaryAction={
        <Link href="/app/create" className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F1C2E] px-4 text-sm font-semibold text-white">
          + محتوى جديد
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={query} onChange={setQuery} placeholder="ابحث في العناوين والموضوعات..." className="w-full sm:w-80" />
          {feedback && <StatusBadge variant="success">{feedback}</StatusBadge>}
        </div>

        <Tabs items={STATUS_TABS} active={activeTab} onChange={setActiveTab} />

        {filtered.length === 0 ? (
          <EmptyState
            title="لا توجد عناصر مطابقة"
            description="جرّب تغيير الفلتر أو أنشئ محتوى جديداً من الاستوديو."
            action={
              <Link href="/app/create" className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F1C2E] px-5 text-sm font-semibold text-white">
                إنشاء أول محتوى
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3">
            {filtered.map((item) => (
              <div key={item.id} className="exec-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="font-bold text-sm">{item.title}</div>
                  <div className="mt-0.5 text-xs text-[var(--text-secondary)]">{item.topic}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge variant={item.status === 'PUBLISHED' ? 'success' : item.status === 'APPROVED' ? 'gold' : 'info'}>
                    {item.status}
                  </StatusBadge>
                  {item.status !== 'APPROVED' && item.status !== 'PUBLISHED' && (
                    <PrimaryButton onClick={() => updateStatus(item.id, 'APPROVED')}>اعتماد</PrimaryButton>
                  )}
                  <SecondaryButton onClick={() => setDeleteTarget(item)}>حذف</SecondaryButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="تأكيد حذف المحتوى"
        description={`هل تريد حذف "${deleteTarget?.title}" نهائياً من مكتبة المحتوى؟`}
        confirmLabel="نعم، احذف"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
