'use client';

import React, { useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui/DesignSystem';

const CREATION_TYPES = [
  'منشور اجتماعي',
  'منشور بصورة',
  'كاروسيل',
  'فيديو قصير',
  'ريلز',
  'قصة (Story)',
  'منشور نصي فقط',
  'محتوى حملة',
];

const CHANNELS = ['FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'TELEGRAM', 'WHATSAPP'] as const;

export default function ContentStudioPage() {
  const [creationType, setCreationType] = useState(CREATION_TYPES[0]);
  const [selectedChannels, setSelectedChannels] = useState<string[]>(['FACEBOOK', 'INSTAGRAM']);
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('العملاء العرب والمهتمون بالتطوير والتجارة');
  const [dialect, setDialect] = useState('العربية الفصحى الميسرة');
  const [tone, setTone] = useState('مؤسسي واضح ومقنع');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('#MGHAL #محتوى_عربي');
  const [previewChannel, setPreviewChannel] = useState<string>('FACEBOOK');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const toggleChannel = (ch: string) => {
    setSelectedChannels((prev) =>
      prev.includes(ch) ? (prev.length > 1 ? prev.filter((c) => c !== ch) : prev) : [...prev, ch]
    );
  };

  const handleGenerate = async (modifier?: string) => {
    if (!topic.trim()) {
      setErrorMsg('يرجى إدخال الموضوع أو الفكرة أولاً.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const promptTopic = modifier ? `${topic} (${modifier})` : topic;
      const res = await fetch('/api/content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: promptTopic,
          contentType: 'EDUCATIONAL',
          brief: `نوع المحتوى: ${creationType} | الجمهور: ${audience} | اللهجة: ${dialect} | النبرة: ${tone}`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || 'تعذر توليد النص (تحقق من مفتاح GEMINI_API_KEY في الإعدادات).');
        return;
      }
      const firstVariant = data?.data?.platformVariants?.[0];
      if (firstVariant?.caption) setCaption(firstVariant.caption);
      if (Array.isArray(firstVariant?.hashtags) && firstVariant.hashtags.length > 0) {
        setHashtags(firstVariant.hashtags.join(' '));
      }
      if (data?.data?.id) setSavedId(data.data.id);
      setStatusMsg('تم توليد المحتوى وحفظه كمسودة قابلة للتعديل الكامل.');
    } catch {
      setErrorMsg('حدث خطأ أثناء الاتصال بمحرك التوليد.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async (targetStatus: 'DRAFT' | 'PENDING_APPROVAL') => {
    if (!topic.trim() || !caption.trim()) {
      setErrorMsg('أدخل العنوان ونص المحتوى قبل الحفظ.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: topic.slice(0, 100),
          topic,
          contentType: 'EDUCATIONAL',
          status: targetStatus,
          platformVariants: [
            {
              platform: 'FACEBOOK',
              caption,
              hashtags: hashtags.split(/\s+/).filter(Boolean),
            },
          ],
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || 'تعذر حفظ المسودة.');
        return;
      }
      setSavedId(data?.data?.id ?? null);
      setStatusMsg(
        targetStatus === 'PENDING_APPROVAL'
          ? 'تم إرسال المحتوى لبوابة الاعتماد البشري بنجاح.'
          : 'تم حفظ المسودة في مكتبة المحتوى بنجاح.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell titleAr="استوديو إنشاء المحتوى" titleEn="Content Studio">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="exec-card space-y-4 p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold">إعداد المحتوى</h2>
            <StatusBadge variant="gold">كل مخرجات AI قابلة للتعديل الكامل</StatusBadge>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CREATION_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setCreationType(t)}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold ${
                  creationType === t
                    ? 'border-[#0F1C2E] bg-[#0F1C2E] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold">القنوات المستهدفة</div>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleChannel(ch)}
                  className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold ${
                    selectedChannels.includes(ch)
                      ? 'border-[#B48A3E] bg-[#B48A3E]/15 text-[#0F1C2E]'
                      : 'border-[var(--border-subtle)]'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="موضوع المنشور أو العرض التجاري..."
              className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm sm:col-span-2"
            />
            <input
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="الجمهور المستهدف"
              className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            />
            <select
              value={dialect}
              onChange={(e) => setDialect(e.target.value)}
              className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
            >
              <option value="العربية الفصحى الميسرة">العربية الفصحى الميسرة</option>
              <option value="لهجة يمنية مهذبة">لهجة يمنية مهذبة</option>
              <option value="لهجة خليجية / سعودية">لهجة خليجية / سعودية</option>
              <option value="English Professional">English Professional</option>
            </select>
            <input
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="نبرة الكتابة"
              className="min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm sm:col-span-2"
            />
          </div>

          {/* AI Action Bar */}
          <div className="flex flex-wrap gap-2">
            <PrimaryButton loading={busy} onClick={() => handleGenerate()}>
              توليد بالذكاء الاصطناعي
            </PrimaryButton>
            <SecondaryButton disabled={busy} onClick={() => handleGenerate('إعادة صياغة أقوى')}>
              تحسين الصياغة
            </SecondaryButton>
            <SecondaryButton disabled={busy} onClick={() => handleGenerate('اختصار النص')}>
              اختصار
            </SecondaryButton>
            <SecondaryButton disabled={busy} onClick={() => handleGenerate('توسيع مع تفاصيل')}>
              توسيع
            </SecondaryButton>
            <SecondaryButton disabled={busy} onClick={() => handleGenerate('ترجمة للإنجليزية')}>
              ترجمة
            </SecondaryButton>
          </div>

          <div>
            <label htmlFor="studio-caption" className="mb-1 block text-xs font-semibold">
              نص المنشور (محرر قابل للتعديل)
            </label>
            <textarea
              id="studio-caption"
              rows={6}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="سيظهر النص المولّد هنا أو يمكنك كتابته يدوياً..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-sm"
            />
          </div>

          <input
            value={hashtags}
            onChange={(e) => setHashtags(e.target.value)}
            placeholder="الوسوم (Hashtags)"
            className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm"
          />

          {errorMsg && <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{errorMsg}</div>}
          {statusMsg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{statusMsg}</div>}

          <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
            <SecondaryButton loading={busy} onClick={() => handleSaveDraft('DRAFT')}>
              حفظ كمسودة
            </SecondaryButton>
            <PrimaryButton loading={busy} onClick={() => handleSaveDraft('PENDING_APPROVAL')}>
              إرسال للاعتماد البشري
            </PrimaryButton>
            {savedId && <StatusBadge variant="info">معرّف محفوظ</StatusBadge>}
          </div>
        </div>

        {/* Live Platform Preview */}
        <div className="exec-card p-5">
          <h2 className="text-base font-bold">معاينة المنصة</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {selectedChannels.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setPreviewChannel(ch)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  previewChannel === ch ? 'bg-[#1B365D] text-white' : 'bg-[var(--bg-surface-muted)]'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-bold text-[var(--text-primary)]">M.GH.AL Official</span>
              <span>{previewChannel}</span>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">
              {caption || 'ابدأ بكتابة أو توليد النص لمعاينة شكله الفعلي على المنصة المختارة.'}
            </p>
            <div className="mt-3 text-xs font-semibold text-[#1B365D]">{hashtags}</div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
