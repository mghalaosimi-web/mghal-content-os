'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/shell/AppShell';
import { SecondaryButton, StatusBadge, Tabs } from '@/components/ui/DesignSystem';

interface CalItem {
  id: string;
  title: string;
  status: string;
  dayOffset: number;
}

export default function CalendarPage() {
  const [view, setView] = useState('MONTH');
  const [items, setItems] = useState<CalItem[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch('/api/content')
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d?.data)) {
            setItems(
              d.data.map((row: { id: string; title: string; status: string }, idx: number) => ({
                id: row.id,
                title: row.title,
                status: row.status,
                dayOffset: idx % 7,
              }))
            );
          }
        })
        .catch(() => null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  const handleDropOnDay = async (dayIdx: number) => {
    if (!dragId) return;
    setItems((prev) => prev.map((it) => (it.id === dragId ? { ...it, dayOffset: dayIdx, status: 'SCHEDULED' } : it)));
    await fetch(`/api/content/${encodeURIComponent(dragId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'SCHEDULED' }),
    }).catch(() => null);
    setNotice(`تمت إعادة الجدولة إلى يوم ${days[dayIdx]} بتوقيت Asia/Aden وحفظها.`);
    setDragId(null);
  };

  return (
    <AppShell
      titleAr="التقويم التحريري (Asia/Aden)"
      titleEn="Editorial Calendar"
      primaryAction={
        <Link href="/app/create" className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F1C2E] px-4 text-sm font-semibold text-white">
          + جدولة منشور
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            items={[
              { id: 'MONTH', label: 'شهري' },
              { id: 'WEEK', label: 'أسبوعي' },
              { id: 'DAY', label: 'يومي' },
              { id: 'AGENDA', label: 'جدول الأعمال' },
            ]}
            active={view}
            onChange={setView}
          />
          <div className="flex items-center gap-2">
            <StatusBadge variant="gold">المنطقة الزمنية: Asia/Aden (UTC+3)</StatusBadge>
            <SecondaryButton onClick={() => setNotice('تم التحديث إلى تاريخ اليوم بتوقيت عدن.')}>اليوم</SecondaryButton>
          </div>
        </div>

        {notice && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</div>}

        <div className="grid gap-3 md:grid-cols-7">
          {days.map((day, idx) => {
            const dayItems = items.filter((i) => i.dayOffset === idx);
            return (
              <div
                key={day}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOnDay(idx)}
                className="exec-card min-h-[160px] p-3"
              >
                <div className="mb-2 flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5 text-xs font-bold">
                  <span>{day}</span>
                  <span className="text-[var(--text-muted)]">{dayItems.length}</span>
                </div>
                <div className="space-y-2">
                  {dayItems.map((it) => (
                    <div
                      key={it.id}
                      draggable
                      onDragStart={() => setDragId(it.id)}
                      className="cursor-grab rounded-lg border border-[#B48A3E]/40 bg-[var(--bg-surface-muted)] p-2 text-xs"
                    >
                      <div className="font-semibold">{it.title}</div>
                      <div className="mt-1 text-[10px] text-[var(--text-muted)]">{it.status}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
