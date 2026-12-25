'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PrimaryButton } from '@/components/ui/DesignSystem';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'forgot', email }),
      });
      const data = await res.json().catch(() => null);
      setMessage(data?.message || data?.error || 'تم استلام الطلب.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="exec-card w-full max-w-md p-6">
        <h1 className="text-xl font-bold">استعادة كلمة المرور</h1>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="البريد الإلكتروني المسجل"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          {message && <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-[#1B365D]">{message}</div>}
          <PrimaryButton type="submit" loading={loading} className="w-full">
            إرسال رابط الاستعادة
          </PrimaryButton>
        </form>
        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="font-semibold text-[#1B365D] hover:underline">
            العودة لتسجيل الدخول
          </Link>
        </div>
      </div>
    </main>
  );
}
