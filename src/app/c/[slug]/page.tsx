'use client';

import React, { Suspense, useState } from 'react';
import { useParams } from 'next/navigation';

function CampaignQrLandingInner() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : 'winter-oud';
  const [channelClicked, setChannelClicked] = useState<string | null>(null);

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
          <p className="mt-2 text-xs text-slate-300 leading-relaxed">
            سيتم ربط استفسارك تلقائياً بكود الحملة ({slug}) داخل البريد الموحد للتاجر لضمان سرعة الرد ودقة القياس.
          </p>
        </div>

        <div className="space-y-4 p-6 sm:p-8">
          <button
            type="button"
            onClick={() => setChannelClicked('WhatsApp')}
            className="w-full rounded-2xl bg-emerald-600 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-700"
          >
            اطلب الآن عبر واتساب مباشرة
          </button>
          <button
            type="button"
            onClick={() => setChannelClicked('Telegram')}
            className="w-full rounded-2xl border-2 border-[#B48A3E]/70 bg-[#0F1C2E] py-4 text-sm font-bold text-white shadow-lg transition hover:bg-[#162842]"
          >
            اطلب عبر بوت تيليجرام السريع (مجاني 100%)
          </button>

          {channelClicked && (
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs font-semibold text-emerald-700">
              تم تسجيل Lead جديد للحملة ({slug}) عبر {channelClicked}. لا يُحتسب أي إيراد إلا بعد تأكيد الطلب من صاحب النشاط.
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
