'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import type { InboxConversationRecord } from '@/modules/saas/types';
import { PrimaryButton, SearchInput, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function UnifiedInboxPage() {
  const { workspaceId } = useUiPreferences();
  const [conversations, setConversations] = useState<InboxConversationRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [replyText, setReplyText] = useState('');
  const [internalNote, setInternalNote] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/saas/inbox?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.conversations)) {
      setConversations(data.conversations);
      setSelectedId((prev) => prev ?? data.conversations[0]?.id ?? null);
    }
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const active = conversations.find((c) => c.id === selectedId) ?? conversations[0] ?? null;

  const sendAction = async (payload: Record<string, unknown>) => {
    if (!active) return;
    setBusy(true);
    try {
      await fetch('/api/saas/inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, conversationId: active.id, ...payload }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const filtered = conversations.filter(
    (c) => !query.trim() || `${c.customerName} ${c.customerHandle}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AppShell titleAr="الصندوق الوارد الموحد" titleEn="Unified Inbox">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Panel 1: Conversation List */}
        <div className="exec-card p-4 lg:col-span-4">
          <SearchInput value={query} onChange={setQuery} placeholder="بحث في المحادثات..." />
          <div className="mt-3 space-y-2">
            {filtered.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setSelectedId(conv.id)}
                className={`w-full rounded-xl border p-3 text-start transition ${
                  active?.id === conv.id
                    ? 'border-[#1B365D] bg-[#1B365D]/5'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">{conv.customerName}</span>
                  <StatusBadge variant={conv.status === 'RESOLVED' ? 'success' : 'info'}>{conv.channel}</StatusBadge>
                </div>
                <div className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                  {conv.messages[conv.messages.length - 1]?.body}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Panel 2: Thread */}
        <div className="exec-card flex flex-col justify-between p-4 lg:col-span-5">
          {active ? (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <div>
                    <div className="font-bold text-sm">{active.customerName}</div>
                    <div className="text-xs text-[var(--text-muted)]">{active.customerHandle}</div>
                  </div>
                  <SecondaryButton
                    loading={busy}
                    onClick={() =>
                      sendAction({
                        type: 'STATUS',
                        status: active.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED',
                      })
                    }
                  >
                    {active.status === 'RESOLVED' ? 'إعادة فتح' : 'تحديد كمحلولة'}
                  </SecondaryButton>
                </div>

                <div className="my-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {active.capabilityNote}
                </div>

                <div className="max-h-80 space-y-2.5 overflow-y-auto py-2">
                  {active.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl p-3 text-xs ${
                        m.internalNote
                          ? 'border border-amber-300 bg-amber-50 text-amber-950'
                          : m.senderType === 'AGENT'
                            ? 'bg-[#0F1C2E] text-white'
                            : 'bg-[var(--bg-surface-muted)]'
                      }`}
                    >
                      <div className="mb-1 font-bold opacity-80">{m.senderName}</div>
                      <div>{m.body}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={internalNote ? 'اكتب ملاحظة داخلية للفريق...' : 'اكتب ردك هنا (لا يُرسل بالذكاء الاصطناعي دون موافقتك)...'}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs">
                    <input type="checkbox" checked={internalNote} onChange={(e) => setInternalNote(e.target.checked)} />
                    <span>ملاحظة داخلية</span>
                  </label>
                  <div className="flex gap-2">
                    <SecondaryButton
                      onClick={() =>
                        setReplyText(
                          'مرحباً بك! يمكنك بدء الاستخدام على الخطة المجانية (0 ريال) عبر ربط قنواتك الرسمية وإعداد Brand DNA في دقائق.'
                        )
                      }
                    >
                      اقتراح رد AI (للمراجعة)
                    </SecondaryButton>
                    <PrimaryButton
                      loading={busy}
                      onClick={async () => {
                        if (!replyText.trim()) return;
                        await sendAction({ type: 'REPLY', body: replyText, internalNote });
                        setReplyText('');
                      }}
                    >
                      إرسال
                    </PrimaryButton>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-[var(--text-secondary)]">اختر محادثة للعرض.</div>
          )}
        </div>

        {/* Panel 3: Customer Context */}
        <div className="exec-card p-4 lg:col-span-3">
          <h2 className="text-sm font-bold">تفاصيل العميل</h2>
          {active && (
            <div className="mt-3 space-y-3 text-xs">
              <div>القناة: <strong>{active.channel}</strong></div>
              <div>الحالة: <strong>{active.status}</strong></div>
              <div>الأولوية: <strong>{active.priority}</strong></div>
              <div>
                الوسوم:
                <div className="mt-1 flex flex-wrap gap-1">
                  {active.tags.map((t) => (
                    <StatusBadge key={t} variant="neutral">{t}</StatusBadge>
                  ))}
                </div>
              </div>
              <SecondaryButton
                className="w-full"
                onClick={() => sendAction({ type: 'TAG', tag: 'عميل-مهتم' })}
              >
                + إضافة وسم عميل-مهتم
              </SecondaryButton>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
