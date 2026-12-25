'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PrimaryButton } from '@/components/ui/DesignSystem';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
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
        body: JSON.stringify({ action: 'reset', token, newPassword }),
      });
      const data = await res.json().catch(() => null);
      setMessage(data?.message || data?.error || 'تم معالجة الطلب.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="exec-card w-full max-w-md p-6">
        <h1 className="text-xl font-bold">تعيين كلمة مرور جديدة</h1>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="رمز الاستعادة"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="كلمة المرور الجديدة (8 أحرف فأكثر)"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          {message && <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-[#1B365D]">{message}</div>}
          <PrimaryButton type="submit" loading={loading} className="w-full">
            تحديث كلمة المرور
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
