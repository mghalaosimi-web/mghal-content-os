'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EyeIcon, EyeOffIcon, ShieldCheckIcon } from '@/components/ui/LucideIcons';
import { PrimaryButton } from '@/components/ui/DesignSystem';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: password, email, remember }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.authenticated) {
        setError(data?.error || 'بيانات الدخول غير صحيحة.');
        return;
      }
      router.push('/app');
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="exec-card w-full max-w-md p-6">
        <div className="flex items-center gap-2 text-[#1B365D]">
          <ShieldCheckIcon size={22} />
          <h1 className="text-xl font-bold">تسجيل الدخول — M.GH.AL OS</h1>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          أدخل بريدك الإلكتروني وكلمة المرور أو مفتاح المالك الآمن (HttpOnly Session).
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold">
              البريد الإلكتروني
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@mghal.local"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block text-xs font-semibold">
              كلمة المرور / مفتاح المالك
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pe-11 ps-3 text-sm"
              />
              <button
                type="button"
                aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                onClick={() => setShowPass((v) => !v)}
                className="absolute end-2 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)]"
              >
                {showPass ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span>تذكر الجلسة بأمان</span>
            </label>
            <Link href="/forgot-password" className="font-semibold text-[#1B365D] hover:underline">
              نسيت كلمة المرور؟
            </Link>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          <PrimaryButton type="submit" loading={loading} className="w-full">
            دخول إلى مساحة العمل
          </PrimaryButton>
        </form>

        <div className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-center text-xs text-[var(--text-secondary)]">
          ليس لديك حساب؟{' '}
          <Link href="/register" className="font-bold text-[#1B365D] hover:underline">
            أنشئ حساباً مجانياً
          </Link>
        </div>
      </div>
    </main>
  );
}
