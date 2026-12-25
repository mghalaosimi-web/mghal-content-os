'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { MediaLibraryItem } from '@/modules/saas/types';
import { ConfirmationDialog, PrimaryButton, SearchInput, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function MediaLibraryPage() {
  const { workspaceId } = useUiPreferences();
  const [items, setItems] = useState<MediaLibraryItem[]>([]);
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('/brand/editorial-architecture.jpg');
  const [deleteTarget, setDeleteTarget] = useState<MediaLibraryItem | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/media?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.items)) setItems(data.items);
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await fetch('/api/saas/media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId,
        title,
        folder: 'أصول الحملة',
        mediaType: 'IMAGE',
        mimeType: 'image/jpeg',
        sizeKb: 420,
        url,
        tags: ['محتوى'],
      }),
    });
    setTitle('');
    await load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/saas/media?workspaceId=${encodeURIComponent(workspaceId)}&mediaId=${encodeURIComponent(deleteTarget.id)}`, {
      method: 'DELETE',
    });
    setDeleteTarget(null);
    await load();
  };

  const filtered = items.filter((i) => !query.trim() || i.title.toLowerCase().includes(query.toLowerCase()));
  const totalMb = (items.reduce((acc, i) => acc + i.sizeKb, 0) / 1024).toFixed(2);

  return (
    <AppShell titleAr="مكتبة الوسائط" titleEn="Media Library">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput value={query} onChange={setQuery} placeholder="بحث في الوسائط..." className="w-full sm:w-72" />
          <StatusBadge variant="gold">استهلاك التخزين: {totalMb} MB / 250 MB (مجاني)</StatusBadge>
        </div>

        <form onSubmit={handleAdd} className="exec-card flex flex-wrap gap-2 p-4">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="اسم الأصل المرئي" className="min-h-[44px] flex-1 rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <input value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="مسار الملف الموثوق" className="min-h-[44px] flex-1 rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <PrimaryButton type="submit">إضافة للمكتبة</PrimaryButton>
        </form>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div key={item.id} className="exec-card overflow-hidden">
              {item.mediaType === 'IMAGE' && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.url} alt={item.title} className="h-40 w-full object-cover" />
              )}
              <div className="p-4">
                <div className="font-bold text-sm">{item.title}</div>
                <div className="mt-1 text-xs text-[var(--text-muted)]">
                  {item.folder} · {item.mimeType} · {item.sizeKb} KB
                </div>
                <div className="mt-3 flex gap-2">
                  <SecondaryButton onClick={() => setDeleteTarget(item)}>حذف</SecondaryButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="حذف ملف وسائط"
        description={`هل تريد حذف "${deleteTarget?.title}" من مكتبة الوسائط؟`}
        confirmLabel="حذف"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
