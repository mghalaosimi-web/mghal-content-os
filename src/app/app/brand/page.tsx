'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { PrimaryButton, SecondaryButton } from '@/components/ui/DesignSystem';

export default function BrandDnaPage() {
  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('');
  const [dialect, setDialect] = useState('العربية الفصحى الميسرة');
  const [tone, setTone] = useState('مؤسسي واضح وموثوق');
  const [forbiddenWords, setForbiddenWords] = useState('');
  const [sampleOutput, setSampleOutput] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch('/api/brand/profile')
        .then((r) => r.json())
        .then((d) => {
          const p = d?.profile;
          if (!p) return;
          if (p.businessName) setBusinessName(p.businessName);
          if (p.industry) setIndustry(p.industry);
          if (p.dialect) setDialect(p.dialect);
          if (p.tone) setTone(p.tone);
          if (Array.isArray(p.forbiddenWords)) setForbiddenWords(p.forbiddenWords.join(', '));
        })
        .catch(() => null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const res = await fetch('/api/brand/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: businessName || 'M.GH.AL',
        industry: industry || 'التجارة والمحتوى',
        dialect,
        tone,
        forbiddenWords: forbiddenWords.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    if (res.ok) setSavedMsg('تم حفظ ملف هوية العلامة التجارية (Brand DNA) المعزول لمساحتك.');
  };

  return (
    <AppShell titleAr="هوية العلامة التجارية (Brand DNA)" titleEn="Brand DNA">
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="exec-card space-y-3.5 p-5 lg:col-span-2">
          <h2 className="text-base font-bold">ملف الدماغ التجاري العربي (Arabic Business Brain)</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="اسم النشاط / العلامة" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
            <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="القطاع التجاري" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
            <select value={dialect} onChange={(e) => setDialect(e.target.value)} className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm">
              <option value="العربية الفصحى الميسرة">العربية الفصحى الميسرة</option>
              <option value="لهجة يمنية مهذبة">لهجة يمنية مهذبة</option>
              <option value="لهجة سعودية / خليجية">لهجة سعودية / خليجية</option>
            </select>
            <input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="نبرة الكتابة" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
          </div>
          <input
            value={forbiddenWords}
            onChange={(e) => setForbiddenWords(e.target.value)}
            placeholder="كلمات محظورة (افصل بينها بفاصلة مثل: مجاني مضمون، أرخص شيء)"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] px-3 text-sm"
          />
          {savedMsg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{savedMsg}</div>}
          <div className="flex flex-wrap gap-2">
            <PrimaryButton type="submit">حفظ الهوية</PrimaryButton>
            <SecondaryButton
              type="button"
              onClick={() =>
                setSampleOutput(
                  `[${businessName || 'علامتك'} — ${dialect} / ${tone}]: نقدّم لعملائنا حلولاً عملية واضحة بأسعار شفافة ومعتمدة دون مبالغات.`
                )
              }
            >
              اختبار أسلوب الكتابة
            </SecondaryButton>
          </div>
        </form>

        <div className="exec-card p-5">
          <h2 className="text-sm font-bold">معاينة أسلوب الكتابة</h2>
          <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
            {sampleOutput || 'اضغط "اختبار أسلوب الكتابة" لمعاينة تطبيق اللهجة والنبرة على نصوص علامتك.'}
          </p>
        </div>
      </div>
    </AppShell>
  );
}
