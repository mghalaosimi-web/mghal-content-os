'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { PrimaryButton, SearchInput, StatusBadge } from '@/components/ui/DesignSystem';

interface LeadRow {
  id: string;
  name: string;
  channel: string;
  contact: string;
  stage: string;
  campaignTag?: string;
}

export default function CustomersPage() {
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [channel, setChannel] = useState('TELEGRAM');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/crm/leads').catch(() => null);
    const data = await res?.json().catch(() => null);
    if (Array.isArray(data?.leads)) setLeads(data.leads);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim()) return;
    setBusy(true);
    try {
      await fetch('/api/crm/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, contact, channel, stage: 'LEAD' }),
      });
      setName('');
      setContact('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const filtered = leads.filter(
    (l) => !query.trim() || `${l.name} ${l.contact}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AppShell titleAr="العملاء والليدز (CRM)" titleEn="Customers & Leads">
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleAdd} className="exec-card space-y-3 p-5">
          <h2 className="text-base font-bold">إضافة جهة اتصال / عميل محتمل</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="الاسم" className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <input value={contact} onChange={(e) => setContact(e.target.value)} required placeholder="المعرّف أو رقم التواصل" className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          <select value={channel} onChange={(e) => setChannel(e.target.value)} className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm">
            <option value="TELEGRAM">Telegram</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="INSTAGRAM">Instagram</option>
          </select>
          <PrimaryButton type="submit" loading={busy} className="w-full">حفظ العميل</PrimaryButton>
        </form>

        <div className="exec-card space-y-4 p-5 lg:col-span-2">
          <SearchInput value={query} onChange={setQuery} placeholder="ابحث في العملاء..." />
          {filtered.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">لا توجد جهات اتصال مسجلة بعد.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3">
                  <div>
                    <div className="text-sm font-bold">{l.name}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{l.contact}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge variant="info">{l.channel}</StatusBadge>
                    <StatusBadge variant="gold">{l.stage}</StatusBadge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
