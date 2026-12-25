'use client';

import React, { Suspense, useState } from 'react';
import { useParams } from 'next/navigation';

function CampaignQrLandingInner() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : 'winter-oud';
  const [customerName, setCustomerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOrder = async (channel: 'WHATSAPP' | 'TELEGRAM') => {
    setSubmitting(true);
    setErrorMsg(null);
    setResultMsg(null);
    try {
      const res = await fetch('/api/campaigns/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignSlug: slug.replace(/[^a-zA-Z0-9_-]/g, '-'),
          channel,
          customerName: customerName.trim().length >= 2 ? customerName.trim() : 'عميل حملة QR',
          contactHandle: `qr-${channel.toLowerCase()}`,
          inquiryText: `طلب مباشر من صفحة الحملة ${slug} عبر ${channel}`,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrorMsg(json?.error || 'تعذر تسجيل الطلب حالياً.');
      } else {
        setResultMsg(
          `تم تسجيل طلبك (Lead) للحملة (${slug}) عبر ${channel === 'WHATSAPP' ? 'واتساب' : 'تيليجرام'} بنجاح. لا يُسجّل أي إيراد إلا بعد تأكيد التاجر.`
        );
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم، يرجى المحاولة مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8">
      <section className="overflow-hidden rounded-3xl border border-[#B48A3E]/45 bg-[var(--bg-surface)] shadow-xl">
        <div className="relative bg-[#0F1C2E] p-6 text-white sm:p-8">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/crest.jpg"
              alt="M.GH.AL"
              className="h-12 w-12 rounded-xl border-2 border-[#B48A3E] object-cover"
            />
            <div>
              <div className="text-sm font-bold">M.GH.AL Content & Commerce OS</div>
              <div className="text-xs text-[#D4AF63]">حملة موثقة • {slug}</div>
            </div>
          </div>
          <h1 className="mt-5 text-2xl font-bold leading-snug">
            اطلب العرض مباشرة عبر قناتك المفضلة
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            سيتم ربط استفسارك تلقائياً بكود الحملة ({slug}) داخل البريد الموحد للتاجر لضمان سرعة الرد ودقة القياس.
          </p>
        </div>

        <div className="space-y-4 p-6 sm:p-8">
          <div>
            <label htmlFor="qr-name" className="mb-1.5 block text-xs font-bold">
              الاسم (اختياري لتسريع الرد)
            </label>
            <input
              id="qr-name"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="مثال: سالم العتيبي"
              className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-3 text-sm"
            />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleOrder('WHATSAPP')}
            className="w-full rounded-2xl bg-emerald-600 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? 'جارٍ التسجيل...' : 'اطلب الآن عبر واتساب مباشرة'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleOrder('TELEGRAM')}
            className="w-full rounded-2xl border-2 border-[#B48A3E]/70 bg-[#0F1C2E] py-4 text-sm font-bold text-white shadow-lg transition hover:bg-[#162842] disabled:opacity-60"
          >
            {submitting ? 'جارٍ التسجيل...' : 'اطلب عبر بوت تيليجرام السريع (مجاني 100%)'}
          </button>

          {resultMsg && (
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-700">
              {resultMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function CampaignQrLandingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
      <CampaignQrLandingInner />
    </Suspense>
  );
}
