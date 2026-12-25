'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PrimaryButton } from '@/components/ui/DesignSystem';

export default function AcceptInvitationPage() {
  const [token, setToken] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept-invitation', token, fullName }),
      });
      const data = await res.json().catch(() => null);
      setMessage(data?.message || data?.error || 'تم قبول الدعوة.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="exec-card w-full max-w-md p-6">
        <h1 className="text-xl font-bold">قبول دعوة الانضمام لمساحة العمل</h1>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="الاسم الكامل"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="رمز الدعوة"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          {message && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{message}</div>}
          <PrimaryButton type="submit" loading={loading} className="w-full">
            قبول الدعوة والانضمام
          </PrimaryButton>
        </form>
        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="font-semibold text-[#1B365D] hover:underline">
            الانتقال لتسجيل الدخول
          </Link>
        </div>
      </div>
    </main>
  );
}
