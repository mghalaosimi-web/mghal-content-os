'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PrimaryButton } from '@/components/ui/DesignSystem';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirm) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    if (!acceptTerms) {
      setError('يرجى الموافقة على الشروط وسياسة الخصوصية.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, password, acceptTerms: true }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || 'تعذر إنشاء الحساب.');
        return;
      }
      setSuccess(data.message || 'تم إنشاء الحساب بنجاح.');
      window.setTimeout(() => router.push('/onboarding'), 900);
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="exec-card w-full max-w-md p-6">
        <h1 className="text-xl font-bold">إنشاء حساب جديد (مجاني — 0 ريال)</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          يتم تشفير كلمة المرور عبر Scrypt ولا تُحفظ كنص صريح أبداً.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="reg-name" className="mb-1 block text-xs font-semibold">الاسم الكامل</label>
            <input
              id="reg-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="mb-1 block text-xs font-semibold">البريد الإلكتروني</label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-pass" className="mb-1 block text-xs font-semibold">كلمة المرور (8 أحرف فأكثر)</label>
            <input
              id="reg-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-confirm" className="mb-1 block text-xs font-semibold">تأكيد كلمة المرور</label>
            <input
              id="reg-confirm"
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>

          <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-1"
            />
            <span>أوافق على شروط الاستخدام وسياسة الخصوصية وحصص الخطة المجانية.</span>
          </label>

          {error && <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{error}</div>}
          {success && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{success}</div>}

          <PrimaryButton type="submit" loading={loading} className="w-full">
            إنشاء الحساب ومساحة العمل
          </PrimaryButton>
        </form>

        <div className="mt-4 text-center text-xs text-[var(--text-secondary)]">
          لديك حساب بالفعل؟{' '}
          <Link href="/login" className="font-bold text-[#1B365D] hover:underline">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    </main>
  );
}
