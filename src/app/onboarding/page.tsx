'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import { PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

const STEPS = [
  '1. الترحيب ونوع الحساب',
  '2. مساحة العمل',
  '3. هوية العلامة',
  '4. ربط القنوات',
  '5. دعوة الفريق',
  '6. الخطة والاشتراك',
  '7. الاكتمال',
];

export default function OnboardingPage() {
  const router = useRouter();
  const { workspaceId } = useUiPreferences();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [persona, setPersona] = useState<'CREATOR' | 'BUSINESS' | 'AGENCY' | 'ORGANIZATION'>('BUSINESS');
  const [wsName, setWsName] = useState('مساحة عمل M.GH.AL الرئيسية');
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('التجارة والمحتوى الرقمي');
  const [country, setCountry] = useState('اليمن');
  const [timezone, setTimezone] = useState('Asia/Aden');
  const [brandName, setBrandName] = useState('');
  const [dialect, setDialect] = useState('العربية الفصحى الميسرة');
  const [tone, setTone] = useState('مؤسسي واضح');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'EDITOR' | 'MANAGER' | 'SUPPORT_AGENT'>('EDITOR');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch(`/api/saas/workspaces?workspaceId=${encodeURIComponent(workspaceId)}`)
        .then((r) => r.json())
        .then((d) => {
          const active = d?.active;
          if (!active) return;
          if (active.onboardingStep) setStep(active.onboardingStep);
          if (active.persona) setPersona(active.persona);
          if (active.name) setWsName(active.name);
          if (active.businessName) setBusinessName(active.businessName);
          if (active.businessCategory) setCategory(active.businessCategory);
          if (active.country) setCountry(active.country);
          if (active.timezone) setTimezone(active.timezone);
        })
        .catch(() => null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [workspaceId]);

  const persistStep = async (nextStep: number, extra?: Record<string, unknown>) => {
    setSaving(true);
    setNotice(null);
    try {
      await fetch('/api/saas/workspaces', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          persona,
          name: wsName,
          businessName,
          businessCategory: category,
          country,
          timezone,
          onboardingStep: nextStep,
          onboardingCompleted: nextStep === 7,
          ...extra,
        }),
      });
      setStep(nextStep);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <StatusBadge variant="gold">رحلة الإعداد التأسيسية (قابلة للاستئناف)</StatusBadge>
          <h1 className="mt-2 text-2xl font-bold">إعداد مساحة عمل M.GH.AL Content OS</h1>
        </div>
        <Link href="/app" className="text-xs font-semibold text-[#1B365D] hover:underline">
          الانتقال المباشر للوحة التحكم
        </Link>
      </div>

      {/* Progress Bar */}
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {STEPS.map((label, i) => {
          const num = i + 1;
          const active = num === step;
          const done = num < step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(num)}
              className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                active
                  ? 'border-[#0F1C2E] bg-[#0F1C2E] text-white'
                  : done
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="exec-card p-6">
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">1. مرحباً بك — اختر طبيعة استخدامك</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { id: 'CREATOR', title: 'صانع محتوى فردي', desc: 'إنتاج ونشر المحتوى وجدولته من مكان واحد.' },
                { id: 'BUSINESS', title: 'صاحب نشاط تجاري / متجر', desc: 'تسويق المنتجات، استقبال العملاء، وتحويلهم لمبيعات.' },
                { id: 'AGENCY', title: 'وكالة تسويق', desc: 'إدارة عدة عملاء ومساحات عمل معزولة وبوابات اعتماد.' },
                { id: 'ORGANIZATION', title: 'مؤسسة / فريق عمل', desc: 'تعاون الفريق بصلاحيات RBAC وسجل تدقيق كامل.' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPersona(opt.id as typeof persona)}
                  className={`rounded-xl border p-4 text-start transition ${
                    persona === opt.id
                      ? 'border-[#B48A3E] bg-[#B48A3E]/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]'
                  }`}
                >
                  <div className="font-bold">{opt.title}</div>
                  <div className="mt-1 text-xs text-[var(--text-secondary)]">{opt.desc}</div>
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <PrimaryButton loading={saving} onClick={() => persistStep(2)}>
                حفظ والمتابعة
              </PrimaryButton>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">2. إعداد مساحة العمل</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={wsName} onChange={(e) => setWsName(e.target.value)} placeholder="اسم مساحة العمل" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
              <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="اسم النشاط التجاري (اختياري)" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="مجال النشاط" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
              <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="الدولة" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
              <input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="المنطقة الزمنية (Asia/Aden)" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
            </div>
            <div className="flex justify-between">
              <SecondaryButton onClick={() => setStep(1)}>السابق</SecondaryButton>
              <PrimaryButton loading={saving} onClick={() => persistStep(3, { onboardingChecklist: { workspaceCreated: true } })}>
                حفظ والمتابعة
              </PrimaryButton>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">3. هوية العلامة التجارية (Brand DNA)</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="اسم العلامة التجارية" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm" />
              <select value={dialect} onChange={(e) => setDialect(e.target.value)} className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm">
                <option value="العربية الفصحى الميسرة">العربية الفصحى الميسرة</option>
                <option value="لهجة يمنية مهذبة">لهجة يمنية مهذبة</option>
                <option value="لهجة خليجية / سعودية">لهجة خليجية / سعودية</option>
              </select>
              <input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="نبرة الكتابة" className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm sm:col-span-2" />
            </div>
            <div className="flex justify-between">
              <SecondaryButton onClick={() => setStep(2)}>السابق</SecondaryButton>
              <div className="flex gap-2">
                <SecondaryButton onClick={() => persistStep(4)}>تخطي الآن</SecondaryButton>
                <PrimaryButton
                  loading={saving}
                  onClick={async () => {
                    if (brandName.trim()) {
                      await fetch('/api/brand/profile', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          businessName: brandName,
                          industry: category,
                          dialect,
                          tone,
                        }),
                      }).catch(() => null);
                    }
                    await persistStep(4, { onboardingChecklist: { brandConfigured: Boolean(brandName.trim()) } });
                  }}
                >
                  حفظ والمتابعة
                </PrimaryButton>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">4. ربط القنوات الرسمية</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              جميع الربط عبر واجهات API الرسمية فقط. يمكنك الربط الآن أو لاحقاً من صفحة القنوات.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { name: 'Facebook Pages', req: 'صفحة أعمال + صلاحية pages_manage_posts', href: '/app/channels' },
                { name: 'Instagram Business', req: 'حساب أعمال مرتبط بصفحة فيسبوك', href: '/app/channels' },
                { name: 'TikTok', req: 'حساب TikTok Developer + Content Posting API', href: '/app/channels' },
                { name: 'Telegram Bot API', req: 'مجاني 100% — Bot Token عبر BotFather', href: '/app/channels' },
                { name: 'WhatsApp Business Cloud API', req: 'رسمي من Meta (رسوم Meta قد تنطبق على القوالب الصادرة)', href: '/app/channels' },
              ].map((ch) => (
                <div key={ch.name} className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                  <div className="font-bold text-sm">{ch.name}</div>
                  <div className="mt-1 text-xs text-[var(--text-secondary)]">{ch.req}</div>
                  <Link href={ch.href} className="mt-2 inline-block text-xs font-semibold text-[#1B365D] hover:underline">
                    فتح إعدادات الربط ←
                  </Link>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <SecondaryButton onClick={() => setStep(3)}>السابق</SecondaryButton>
              <PrimaryButton loading={saving} onClick={() => persistStep(5)}>
                المتابعة
              </PrimaryButton>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">5. دعوة أعضاء الفريق (اختياري)</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="member@company.com"
                className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as typeof inviteRole)}
                className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] px-3 text-sm"
              >
                <option value="EDITOR">محرر محتوى (EDITOR)</option>
                <option value="MANAGER">مدير حملات (MANAGER)</option>
                <option value="SUPPORT_AGENT">دعم عملاء (SUPPORT_AGENT)</option>
              </select>
            </div>
            {notice && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</div>}
            <div className="flex justify-between">
              <SecondaryButton onClick={() => setStep(4)}>السابق</SecondaryButton>
              <div className="flex gap-2">
                <SecondaryButton onClick={() => persistStep(6)}>تخطي</SecondaryButton>
                <PrimaryButton
                  loading={saving}
                  onClick={async () => {
                    if (inviteEmail.trim()) {
                      await fetch('/api/saas/team', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ workspaceId, email: inviteEmail, role: inviteRole }),
                      }).catch(() => null);
                      setNotice('تم تسجيل الدعوة.');
                    }
                    await persistStep(6, { onboardingChecklist: { teamInvited: Boolean(inviteEmail.trim()) } });
                  }}
                >
                  حفظ والمتابعة
                </PrimaryButton>
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold">6. تأكيد الخطة المجانية (0 ريال)</h2>
            <div className="rounded-xl border border-[#B48A3E]/50 bg-[#B48A3E]/10 p-4 text-sm">
              <div className="font-bold">الخطة المختارة: الخطة المجانية (0 ريال / شهرياً)</div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                لا يتم فرض أي رسوم أو طلب بطاقة ائتمان. تشمل مساحة عمل، 5 قنوات، 40 محتوى شهرياً، و60 توليد AI ضمن حدود البنية المجانية.
              </p>
            </div>
            <div className="flex justify-between">
              <SecondaryButton onClick={() => setStep(5)}>السابق</SecondaryButton>
              <PrimaryButton loading={saving} onClick={() => persistStep(7)}>
                تأكيد الخطة المجانية والمتابعة
              </PrimaryButton>
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4 text-center">
            <StatusBadge variant="success">اكتمل الإعداد الأولي بنجاح</StatusBadge>
            <h2 className="text-xl font-bold">مساحة عملك جاهزة للانطلاق</h2>
            <ul className="mx-auto max-w-md space-y-1.5 text-start text-sm">
              <li>✓ تم إنشاء مساحة العمل بتوقيت {timezone}</li>
              <li>✓ تم تفعيل الخطة المجانية (صفر ريال)</li>
              <li>✓ جميع الوحدات والقنوات والأدوات جاهزة داخل لوحة التحكم</li>
            </ul>
            <div className="pt-2">
              <PrimaryButton onClick={() => router.push('/app')}>
                الانتقال إلى لوحة القيادة
              </PrimaryButton>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
