'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/shell/AppShell';

interface ContentRow {
  id: string;
  title: string;
  body?: string;
  status: string;
  scheduledAt?: string | null;
}

export default function ApprovalsPage() {
  const [items, setItems] = useState<ContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    try {
      const res = await fetch('/api/content');
      const json = await res.json().catch(() => null);
      const list: ContentRow[] = Array.isArray(json?.data) ? json.data : [];
      setItems(list);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadQueue();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadQueue]);

  const updateStatus = async (id: string, status: 'SCHEDULED' | 'DRAFT' | 'ARCHIVED') => {
    setFeedback(null);
    const res = await fetch(`/api/content/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(() => null);

    if (res?.ok) {
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status } : it)));
      setFeedback(status === 'SCHEDULED' ? 'تم اعتماد المحتوى وجدولته بنجاح.' : 'تم تحديث حالة المحتوى.');
    } else {
      setFeedback('تعذر تحديث الحالة، يرجى المحاولة مرة أخرى.');
    }
  };

  return (
    <AppShell
      titleAr="طابور الاعتماد السريع (نقرة واحدة)"
      titleEn="One-Tap Approval Queue"
      primaryAction={
        <Link
          href="/app/create"
          className="rounded-xl bg-[#0F1C2E] px-4 py-2.5 text-xs font-bold text-[#D4AF63] ring-1 ring-[#B48A3E]/60"
        >
          + إنشاء محتوى جديد
        </Link>
      }
    >
      <div className="space-y-4">
        {feedback && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-700">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-xs font-semibold text-[var(--text-muted)]">
            جارٍ تحميل طابور الاعتماد من قاعدة البيانات...
          </div>
        ) : items.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
            <div className="text-sm font-bold">لا توجد منشورات بانتظار الاعتماد حالياً</div>
            <p className="text-xs text-[var(--text-muted)]">
              أنشئ أول مسودة من استوديو الإنشاء لتظهر هنا مباشرة للاعتماد بنقرة واحدة.
            </p>
            <Link
              href="/app/create"
              className="inline-flex rounded-xl bg-[#0F1C2E] px-5 py-3 text-xs font-bold text-white"
            >
              الانتقال إلى استوديو الإنشاء ←
            </Link>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">{item.title}</h2>
                  {item.scheduledAt && (
                    <div className="mt-0.5 text-xs font-semibold text-[#B48A3E]">
                      موعد النشر: {item.scheduledAt}
                    </div>
                  )}
                </div>
                <span className="rounded-full bg-[#0F1C2E] px-3 py-1 text-xs font-bold text-[#D4AF63]">
                  {item.status}
                </span>
              </div>
              {item.body && (
                <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 text-sm leading-relaxed">
                  {item.body}
                </p>
              )}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => void updateStatus(item.id, 'SCHEDULED')}
                  className="rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow hover:bg-emerald-700"
                >
                  اعتماد فوري
                </button>
                <button
                  type="button"
                  onClick={() => void updateStatus(item.id, 'DRAFT')}
                  className="rounded-xl border border-[#B48A3E]/60 bg-[#B48A3E]/15 py-3 text-xs font-bold text-[#9A742F]"
                >
                  إرجاع لمسودة
                </button>
                <button
                  type="button"
                  onClick={() => void updateStatus(item.id, 'ARCHIVED')}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 py-3 text-xs font-bold text-rose-700"
                >
                  أرشفة
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
