'use client';

import React, { useState } from 'react';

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
      className="min-h-screen flex items-center justify-center bg-[#070b12] text-zinc-100 px-4 font-['Cairo',sans-serif]"
    >
      <section
        aria-labelledby="owner-auth-heading"
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0b1220] p-8 shadow-2xl shadow-emerald-950/30"
      >
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <span className="text-xl font-black text-slate-950">M</span>
          </div>
          <div>
            <h1 id="owner-auth-heading" className="text-lg font-bold text-white">
              M.GH.AL Content Studio
            </h1>
            <p className="text-xs text-zinc-400">بوابة دخول المالك المحمية</p>
          </div>
        </div>

        {!configured ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200 leading-relaxed"
          >
            لم يتم تهيئة متغير البيئة <code className="font-mono text-amber-100">OWNER_ACCESS_SECRET</code>{' '}
            على الخادم. يرفض النظام الوصول افتراضياً لحماية بياناتك وحساباتك.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="owner-access-secret"
                className="block text-sm font-semibold text-zinc-200 mb-2"
              >
                مفتاح دخول المالك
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
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !secret.trim()}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3 text-sm font-bold text-slate-950 transition hover:opacity-95 disabled:opacity-50"
            >
              {submitting ? 'جارٍ التحقق...' : 'دخول إلى الاستوديو'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
