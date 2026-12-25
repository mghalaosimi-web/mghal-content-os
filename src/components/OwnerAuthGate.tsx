'use client';

import React, { useState } from 'react';
import { ShieldCheckIcon } from './executive/Icons';

interface OwnerAuthGateProps {
  configured: boolean;
  onAuthenticated: () => void;
}

export function OwnerAuthGate({ configured, onAuthenticated }: OwnerAuthGateProps) {
  const [secret, setSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secret.trim() || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: secret.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'فشل التحقق من مفتاح دخول المالك.');
        return;
      }

      setSecret('');
      onAuthenticated();
    } catch {
      setError('تعذر الاتصال بالخادم للتحقق من الجلسة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      dir="rtl"
      className="min-h-screen flex items-center justify-center bg-[#0F1C2E] px-4 py-8"
    >
      <section
        aria-labelledby="owner-auth-heading"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-2xl"
      >
        <div className="flex items-center gap-3.5 mb-6 pb-5 border-b border-slate-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/crest.jpg"
            alt="شعار M.GH.AL الرسمي"
            className="w-12 h-12 rounded-xl object-cover border border-[#B48A3E]/50 shadow-sm shrink-0"
          />
          <div>
            <h1 id="owner-auth-heading" className="text-lg font-bold text-[#0F1C2E]">
              M.GH.AL Content Studio
            </h1>
            <p className="text-xs text-slate-500">بوابة المصادقة التنفيذية المحمية</p>
          </div>
        </div>

        {!configured ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed space-y-2"
          >
            <p className="font-bold">لم يتم ضبط متغير البيئة OWNER_ACCESS_SECRET</p>
            <p>
              يرفض النظام الوصول افتراضياً لحماية بياناتك وحساباتك. أضف{' '}
              <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
                OWNER_ACCESS_SECRET
              </code>{' '}
              في ملف <code className="font-mono">.env</code> أو إعدادات Vercel ثم أعد التشغيل.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="owner-access-secret"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                رمز المالك السري (OWNER_ACCESS_SECRET)
              </label>
              <input
                id="owner-access-secret"
                name="secret"
                type="password"
                autoComplete="current-password"
                required
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="أدخل مفتاح الدخول الخاص بالمالك..."
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-[#0F1C2E] placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 font-medium"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !secret.trim()}
              className="w-full rounded-xl bg-[#1B365D] hover:bg-[#162842] py-3 px-4 text-sm font-bold text-white transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ShieldCheckIcon className="w-4 h-4 text-[#F4EBD3]" />
              <span>{submitting ? 'جارٍ التحقق الأمني...' : 'فتح الجلسة الإدارية'}</span>
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
