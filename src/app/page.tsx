'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUiPreferences } from '@/components/shell/UiPreferencesContext';
import {
  BrainCircuitIcon,
  CalendarDaysIcon,
  ChartIcon,
  CheckIcon,
  InboxIcon,
  LanguagesIcon,
  MoonIcon,
  PlugIcon,
  ShieldCheckIcon,
  SunIcon,
  WorkflowIcon,
} from '@/components/ui/LucideIcons';
import { IconButton, StatusBadge } from '@/components/ui/DesignSystem';

export default function PublicLandingPage() {
  const { lang, theme, setLang, setTheme } = useUiPreferences();
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetch('/api/auth/session')
        .then((r) => r.json())
        .then((d) => {
          if (d?.authenticated) setAuthenticated(true);
        })
        .catch(() => null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const ar = lang === 'ar';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* 1. Public Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 lg:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="M.GH.AL Crest"
              className="h-9 w-9 rounded-lg border border-[#B48A3E]/60 object-cover"
            />
            <span className="text-base font-bold text-[#0F1C2E] dark:text-white">
              M.GH.AL Content OS
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--text-secondary)] md:flex">
            <a href="#capabilities" className="hover:text-[var(--text-primary)]">
              {ar ? 'القدرات' : 'Capabilities'}
            </a>
            <a href="#how-it-works" className="hover:text-[var(--text-primary)]">
              {ar ? 'كيف يعمل' : 'How it works'}
            </a>
            <a href="#integrations" className="hover:text-[var(--text-primary)]">
              {ar ? 'التكاملات' : 'Integrations'}
            </a>
            <Link href="/pricing" className="hover:text-[var(--text-primary)]">
              {ar ? 'الأسعار' : 'Pricing'}
            </Link>
            <a href="#faq" className="hover:text-[var(--text-primary)]">
              {ar ? 'الأسئلة الشائعة' : 'FAQ'}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <IconButton label="AR/EN" onClick={() => setLang(ar ? 'en' : 'ar')}>
              <LanguagesIcon size={17} />
            </IconButton>
            <IconButton label="Theme" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
              {theme === 'light' ? <MoonIcon size={17} /> : <SunIcon size={17} />}
            </IconButton>
            {authenticated ? (
              <Link
                href="/app"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F1C2E] px-4 text-sm font-semibold text-white hover:bg-[#1B365D]"
              >
                {ar ? 'لوحة التحكم' : 'Open Dashboard'}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-subtle)] px-4 text-sm font-semibold hover:bg-[var(--bg-surface-muted)]"
                >
                  {ar ? 'دخول' : 'Login'}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F1C2E] px-4 text-sm font-semibold text-white hover:bg-[#1B365D]"
                >
                  {ar ? 'ابدأ مجاناً' : 'Start Free'}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Hero */}
      <section className="mx-auto max-w-7xl px-4 py-10 lg:px-6 lg:py-14">
        <div className="mb-8 flex flex-col items-center justify-center rounded-3xl border border-[#B48A3E]/35 bg-gradient-to-b from-[#0F1C2E] to-[#162742] p-6 text-center text-white shadow-xl sm:flex-row sm:justify-start sm:gap-6 sm:text-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-512.png"
            alt="M.GH.AL Institutional App Icon"
            className="h-28 w-28 shrink-0 rounded-3xl border-2 border-[#B48A3E] object-cover shadow-2xl sm:h-32 sm:w-32"
          />
          <div className="mt-4 sm:mt-0">
            <div className="text-xs font-bold tracking-[0.2em] text-[#E6C57A]">
              M.GH.AL INSTITUTIONAL OS
            </div>
            <div className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {ar ? 'مرحباً بكم في M.GH.AL Content OS' : 'Welcome to M.GH.AL Content OS'}
            </div>
            <p className="mt-1.5 text-sm text-slate-300">
              {ar
                ? 'نظام تشغيل المحتوى والتجارة والربط الرسمي للقنوات — نسخة الويب والتطبيق المثبّت'
                : 'Unified Arabic Content, Commerce & Official Channels OS — Installable Web App'}
            </p>
          </div>
        </div>

        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <StatusBadge variant="gold">
              {ar ? 'نظام تشغيل عربي للمحتوى والتجارة — خطة مجانية 0 ريال' : 'Arabic Content & Commerce OS — Free $0 Plan'}
            </StatusBadge>
            <h1 className="mt-4 text-3xl font-bold leading-tight text-[var(--text-primary)] lg:text-4xl">
              {ar
                ? 'أدر المحتوى والنشر والصندوق الوارد والعملاء من منصة واحدة موحدة'
                : 'Manage content, publishing, inbox, and customer workflows from one unified platform'}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
              {ar
                ? 'M.GH.AL Content OS منصة SaaS عربية متعددة المساحات تجمع صناعة المحتوى بالذكاء الاصطناعي، الجدولة بتوقيت عدن، الصندوق الوارد الموحد، وإدارة الفريق والصلاحيات — مصممة للعمل بأقل تكلفة تشغيلية ممكنة.'
                : 'A multi-tenant Arabic-first SaaS platform unifying AI content creation, reliable scheduling, unified inbox, RBAC team workflows, and cost-first free-tier infrastructure.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex min-h-[48px] items-center rounded-lg bg-[#0F1C2E] px-6 text-sm font-semibold text-white hover:bg-[#1B365D]"
              >
                {ar ? 'ابدأ مجاناً (0 ريال)' : 'Start Free ($0)'}
              </Link>
              <a
                href="#capabilities"
                className="inline-flex min-h-[48px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 text-sm font-semibold hover:bg-[var(--bg-surface-muted)]"
              >
                {ar ? 'استكشف القدرات' : 'Explore Features'}
              </a>
              <Link
                href="/app"
                className="inline-flex min-h-[48px] items-center rounded-lg border border-[#B48A3E]/50 px-5 text-sm font-semibold text-[#8A6421]"
              >
                {ar ? 'دخول لوحة الإدارة' : 'Admin Console'}
              </Link>
            </div>
          </div>

          <div className="exec-card overflow-hidden p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/hero-command-center.jpg"
              alt={ar ? 'معاينة مركز قيادة M.GH.AL Content OS' : 'M.GH.AL Content OS command center preview'}
              className="w-full rounded-lg object-cover"
            />
          </div>
        </div>
      </section>

      {/* 3. Product Capabilities */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 py-12 lg:px-6">
        <h2 className="text-2xl font-bold">{ar ? 'قدرات المنصة الأساسية' : 'Core Capabilities'}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: <BrainCircuitIcon size={20} />,
              title: ar ? 'صناعة المحتوى بالذكاء الاصطناعي' : 'AI Content Engine',
              desc: ar ? 'توليد نصوص عربية بلهجتك وهوية Brand DNA، مع تعديل كامل قبل النشر.' : 'Generate editable platform variants grounded in your Brand DNA.',
            },
            {
              icon: <CalendarDaysIcon size={20} />,
              title: ar ? 'النشر والجدولة الموثوقة' : 'Reliable Social Publishing',
              desc: ar ? 'مسار اعتماد بشري، حماية ضد التكرار (Idempotency)، وجدولة دقيقة بتوقيت Asia/Aden.' : 'Approval gates, idempotency protection, and timezone-accurate scheduling.',
            },
            {
              icon: <InboxIcon size={20} />,
              title: ar ? 'الصندوق الوارد الموحد' : 'Unified Inbox',
              desc: ar ? 'إدارة محادثات العملاء، التوزيع للفريق، الملاحظات الداخلية، واقتراحات الردود بموافقة.' : 'Centralize customer conversations, assignments, internal notes, and supervised AI drafts.',
            },
            {
              icon: <WorkflowIcon size={20} />,
              title: ar ? 'الأتمتة والوكلاء العشرة' : 'Automation & 10 AI Agents',
              desc: ar ? 'سجل صلاحيات محكم لكل وكيل، حدود تشغيل ساعية، وبدون حلقات غير منضبطة.' : 'Permissioned agent registry with hourly loop guards and human approval gates.',
            },
            {
              icon: <ChartIcon size={20} />,
              title: ar ? 'تحليلات شفافة بدون تلفيق' : 'Honest Analytics',
              desc: ar ? 'مؤشرات فعلية من المحتوى والقنوات مع فصل واضح بين البيانات الحقيقية وغير المفعّلة.' : 'Real metrics from actual content and channels with zero fabricated attribution.',
            },
            {
              icon: <ShieldCheckIcon size={20} />,
              title: ar ? 'أمان مؤسسي وتعدد مساحات' : 'Multi-Tenant Security',
              desc: ar ? 'عزل المساحات، تشفير AES-256-GCM للمفاتيح، جلسات HttpOnly، وصلاحيات RBAC خادمية.' : 'Workspace isolation, AES-256-GCM encryption, HttpOnly sessions, and server-side RBAC.',
            },
          ].map((cap) => (
            <div key={cap.title} className="exec-card p-5">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F1C2E]/10 text-[#1B365D]">
                {cap.icon}
              </div>
              <h3 className="text-base font-bold">{cap.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{cap.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-12 lg:px-6">
        <h2 className="text-2xl font-bold">{ar ? 'كيف تعمل المنصة؟' : 'How It Works'}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ar ? '1. اربط القنوات الرسمية' : '1. Connect Channels',
            ar ? '2. أنشئ المحتوى والوسائط' : '2. Create Content',
            ar ? '3. راجع واعتمد المحتوى' : '3. Approve',
            ar ? '4. انشر أو جدول بدقة' : '4. Publish',
            ar ? '5. حلّل الأداء والعملاء' : '5. Analyze',
          ].map((step) => (
            <div key={step} className="exec-card p-4 text-sm font-bold text-[#1B365D]">
              {step}
            </div>
          ))}
        </div>
      </section>

      {/* 5. Integrations & 6. Security */}
      <section id="integrations" className="mx-auto max-w-7xl px-4 py-12 lg:px-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="exec-card p-6">
            <div className="flex items-center gap-2 text-[#1B365D]">
              <PlugIcon size={20} />
              <h2 className="text-xl font-bold">{ar ? 'التكاملات الرسمية المدعومة' : 'Official API Integrations'}</h2>
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {ar
                ? 'نعتمد على واجهات البرمجة الرسمية فقط مع توضيح الصلاحيات المطلوبة لكل منصة.'
                : 'Built exclusively on official provider APIs with transparent scope disclosures.'}
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              {['Facebook Pages Graph API', 'Instagram Business Graph API', 'TikTok Content Posting API', 'Telegram Bot API (مجاني 100%)', 'WhatsApp Business Cloud API (رسمي من Meta)'].map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <CheckIcon size={16} className="text-emerald-700" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="exec-card p-6">
            <div className="flex items-center gap-2 text-[#1B365D]">
              <ShieldCheckIcon size={20} />
              <h2 className="text-xl font-bold">{ar ? 'الأمان والخصوصية والتكلفة الصفرية' : 'Security, Privacy & Cost-First'}</h2>
            </div>
            <ul className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
              <li>• {ar ? 'تشفير رموز القنوات عبر AES-256-GCM وحظر كشف الأسرار في الواجهة.' : 'AES-256-GCM token encryption with strict secret redaction.'}</li>
              <li>• {ar ? 'حماية CSRF ومعدل الطلبات Rate Limiting وعزل كامل بين مساحات العمل.' : 'CSRF validation, rate limiting, and strict tenant isolation.'}</li>
              <li>• {ar ? 'لا يوجد تفعيل تلقائي لأي خدمة مدفوعة أو خصم مالي بدون موافقة صريحة.' : 'No silent paid upgrades or simulated billing transactions.'}</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 7. Pricing Preview & 8. FAQ */}
      <section id="faq" className="mx-auto max-w-7xl px-4 py-12 lg:px-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="exec-card p-6">
            <h2 className="text-xl font-bold">{ar ? 'معاينة الأسعار' : 'Pricing Preview'}</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {ar
                ? 'ابدأ مجاناً بتكلفة 0 ريال شهرياً مع حصص مستدامة مبنية على البنية المجانية، وتوسّع لاحقاً فقط عند الحاجة.'
                : 'Start on the Free $0 plan with sustainable quotas and expand only when needed.'}
            </p>
            <div className="mt-4">
              <Link
                href="/pricing"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-[#0F1C2E] px-5 text-sm font-semibold text-white hover:bg-[#1B365D]"
              >
                {ar ? 'مقارنة الخطط والحدود' : 'Compare Plans & Quotas'}
              </Link>
            </div>
          </div>

          <div className="exec-card p-6">
            <h2 className="text-xl font-bold">{ar ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}</h2>
            <div className="mt-3 space-y-3 text-sm">
              <div>
                <div className="font-bold">{ar ? 'هل أحتاج لدفع أي مبلغ للبدء والتشغيل؟' : 'Do I need to pay anything to start?'}</div>
                <p className="text-[var(--text-secondary)]">
                  {ar
                    ? 'لا. الخطة المجانية مفعّلة افتراضياً بتكلفة 0 ريال على Vercel Hobby وNeon Free وGemini Free Tier وTelegram Bot API المجاني.'
                    : 'No. The Free plan runs at $0 using free tiers of Vercel, Neon, Gemini API, and Telegram.'}
                </p>
              </div>
              <div>
                <div className="font-bold">{ar ? 'هل واتساب للأعمال مجاني بالكامل؟' : 'Is WhatsApp Business Cloud API completely free?'}</div>
                <p className="text-[var(--text-secondary)]">
                  {ar
                    ? 'محادثات خدمة العملاء التي يبدأها العميل مجانية ضمن سياسة Meta، بينما قوالب التسويق الصادرة قد تفرض عليها Meta رسوماً؛ لذلك تعرض المنصة تقديراً شفافاً قبل أي إرسال.'
                    : 'User-initiated service conversations are free under Meta policy, while outbound marketing templates may incur Meta fees; the app discloses this transparently.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Final CTA & 10. Footer */}
      <footer className="mt-10 border-t border-[var(--border-subtle)] bg-[#0F1C2E] text-slate-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-10 text-center sm:flex-row sm:text-start lg:px-6">
          <div>
            <div className="text-lg font-bold text-white">M.GH.AL Content & Commerce OS</div>
            <div className="mt-1 text-xs text-slate-400">
              {ar ? 'منصة عربية موحدة للمحتوى والتسويق والتواصل بأقل تكلفة تشغيلية.' : 'Unified Arabic-first Content & Commerce SaaS.'}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className="rounded-lg bg-[#B48A3E] px-4 py-2.5 text-sm font-bold text-[#0F1C2E]">
              {ar ? 'أنشئ مساحتك مجاناً' : 'Create Free Workspace'}
            </Link>
            <Link href="/pricing" className="rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white">
              {ar ? 'الخطط' : 'Plans'}
            </Link>
            <Link href="/login" className="rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white">
              {ar ? 'تسجيل الدخول' : 'Sign In'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
