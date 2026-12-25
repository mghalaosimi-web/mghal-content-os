'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/shell/AppShell';

interface ApprovalItem {
  id: string;
  title: string;
  channels: string;
  author: string;
  scheduledFor: string;
  copy: string;
  status: 'PENDING' | 'APPROVED' | 'EDIT_REQUESTED' | 'REJECTED';
}

const INITIAL_QUEUE: ApprovalItem[] = [
  {
    id: 'apr-1',
    title: 'ريلز 20 ثانية: عرض العود الملكي الشتوي',
    channels: 'Instagram + TikTok',
    author: 'وكيل الريلز الذكي',
    scheduledFor: 'اليوم 08:30 م',
    copy: 'ابدأ مساءك بنفحة العود الملكي الأصيل مع خصم 20% وتوصيل سريع في نفس اليوم.',
    status: 'PENDING',
  },
  {
    id: 'apr-2',
    title: 'رسالة حملة تيليجرام وواتساب للعملاء المميزين',
    channels: 'Telegram + WhatsApp',
    author: 'وكيل المحتوى العربي',
    scheduledFor: 'غداً 04:00 م',
    copy: 'لعملائنا في قناة العروض المباشرة: باقة الهدايا التنفيذية متوفرة الآن مع رابط طلب مباشر.',
    status: 'PENDING',
  },
];

export default function ApprovalsPage() {
  const [queue, setQueue] = useState<ApprovalItem[]>(INITIAL_QUEUE);

  const decide = (id: string, status: ApprovalItem['status']) => {
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
  };

  const approveAll = () => {
    setQueue((prev) => prev.map((item) => (item.status === 'PENDING' ? { ...item, status: 'APPROVED' } : item)));
  };

  return (
    <AppShell
      titleAr="طابور الاعتماد السريع (نقرة واحدة)"
      titleEn="One-Tap Approval Queue"
      primaryAction={
        <button
          type="button"
          onClick={approveAll}
          className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-emerald-700"
        >
          اعتماد الكل دفعة واحدة
        </button>
      }
    >
      <div className="space-y-4">
        {queue.map((item) => (
          <div
            key={item.id}
            className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#B48A3E]">
                  {item.channels} • {item.scheduledFor}
                </div>
                <h2 className="mt-1 text-base font-bold">{item.title}</h2>
                <div className="text-xs text-[var(--text-muted)]">بواسطة: {item.author}</div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  item.status === 'APPROVED'
                    ? 'bg-emerald-500/15 text-emerald-700'
                    : item.status === 'REJECTED'
                      ? 'bg-rose-500/15 text-rose-700'
                      : item.status === 'EDIT_REQUESTED'
                        ? 'bg-[#B48A3E]/20 text-[#9A742F]'
                        : 'bg-[#0F1C2E] text-[#D4AF63]'
                }`}
              >
                {item.status === 'APPROVED'
                  ? 'معتمد'
                  : item.status === 'EDIT_REQUESTED'
                    ? 'طلب تعديل'
                    : item.status === 'REJECTED'
                      ? 'مرفوض'
                      : 'بانتظار قرارك'}
              </span>
            </div>
            <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 text-sm leading-relaxed">
              {item.copy}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => decide(item.id, 'APPROVED')}
                className="rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow hover:bg-emerald-700"
              >
                اعتماد فوري
              </button>
              <button
                type="button"
                onClick={() => decide(item.id, 'EDIT_REQUESTED')}
                className="rounded-xl border border-[#B48A3E]/60 bg-[#B48A3E]/15 py-3 text-xs font-bold text-[#9A742F]"
              >
                تعديل
              </button>
              <button
                type="button"
                onClick={() => decide(item.id, 'REJECTED')}
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 py-3 text-xs font-bold text-rose-700"
              >
                رفض
              </button>
            </div>
          </div>
        ))}

        <div className="flex justify-end">
          <Link href="/app/notifications" className="text-xs font-bold text-[#B48A3E] hover:underline">
            الانتقال إلى مركز التنبيهات الحية (SLA) ←
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
