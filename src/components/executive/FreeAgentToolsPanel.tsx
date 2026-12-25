'use client';

import React, { useState } from 'react';
import { SparklesIcon } from './Icons';

interface TrendRecord {
  id: string;
  title: string;
  source: string;
  link: string;
  publishedAt: string;
}

interface FreeAgentToolsPanelProps {
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onRefreshAll: () => Promise<void>;
}

export function FreeAgentToolsPanel({ onNotify, onRefreshAll }: FreeAgentToolsPanelProps) {
  // 1) Free RSS Trend Hunter state
  const [category, setCategory] = useState<'tech' | 'business' | 'general'>('tech');
  const [trends, setTrends] = useState<TrendRecord[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // 2) Free Comments Auto-Reply Agent state
  const [replyPlatform, setReplyPlatform] = useState<'FACEBOOK' | 'INSTAGRAM'>('INSTAGRAM');
  const [authorName, setAuthorName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [draftedReply, setDraftedReply] = useState<string | null>(null);
  const [draftingReply, setDraftingReply] = useState(false);

  const handleFetchTrends = async () => {
    setLoadingTrends(true);
    try {
      const res = await fetch(`/api/agent/trends?category=${category}`);
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.trends)) {
        setTrends(data.trends);
        onNotify(`تم جلب ${data.trends.length} ترند مجاني جاهز للتحويل إلى منشورات.`, 'success');
      } else {
        onNotify(data?.error || 'تعذر جلب الترندات.', 'error');
      }
    } catch {
      onNotify('تعذر الاتصال بخدمة صيد الترندات.', 'error');
    } finally {
      setLoadingTrends(false);
    }
  };

  const handleConvertTrend = async (trend: TrendRecord) => {
    setConvertingId(trend.id);
    try {
      const res = await fetch('/api/agent/trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trend.title, source: trend.source, link: trend.link }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        onNotify(data?.error || 'تعذر تحويل الترند.', 'error');
        return;
      }
      onNotify(data.message || 'تم تحويل الترند إلى منشور للمنصات الثلاث.', 'success');
      await onRefreshAll();
    } catch {
      onNotify('تعذر الاتصال بالخادم.', 'error');
    } finally {
      setConvertingId(null);
    }
  };

  const handleDraftReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setDraftingReply(true);
    setDraftedReply(null);
    try {
      const res = await fetch('/api/agent/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: replyPlatform,
          commentText: commentText.trim(),
          authorName: authorName.trim() || undefined,
          brandName: 'M.GH.AL',
          forbiddenWords: ['احتيال', 'مضمون 100%', 'نصب'],
          sendLive: false,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        onNotify(data?.error || 'تم حظر الرد التلقائي بسبب سياسة الامتثال.', 'error');
        return;
      }
      setDraftedReply(data.suggestedReply);
      onNotify('تمت صياغة رد متوافق مع هوية العلامة بنجاح.', 'success');
    } catch {
      onNotify('تعذر الاتصال بوكيل الردود.', 'error');
    } finally {
      setDraftingReply(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Free RSS Trend Hunter */}
      <div className="exec-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1C2E]">صيّاد الترندات المجاني (RSS)</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              يجلب أحدث الأخبار العربية مجاناً بدون مفاتيح ويحوّل أي خبر لمنشور لـ FB + IG + TikTok بضغطة واحدة.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
            مجاني 100%
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'tech', label: 'التقنية والذكاء' },
              { id: 'business', label: 'الأعمال والريادة' },
              { id: 'general', label: 'أخبار عامة' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                category === c.id
                  ? 'bg-[#0F1C2E] text-white border-[#0F1C2E]'
                  : 'bg-white text-[#334155] border-[#E2E8F0]'
              }`}
            >
              {c.label}
            </button>
          ))}
          <button
            type="button"
            disabled={loadingTrends}
            onClick={() => void handleFetchTrends()}
            className="ms-auto px-3.5 py-1.5 rounded-lg bg-[#1B365D] hover:bg-[#0F1C2E] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>{loadingTrends ? 'جارٍ الصيد...' : 'جلب الترندات الآن'}</span>
          </button>
        </div>

        {trends.length > 0 && (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {trends.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0F1C2E] leading-snug">{t.title}</div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">{t.source}</div>
                </div>
                <button
                  type="button"
                  disabled={convertingId === t.id}
                  onClick={() => void handleConvertTrend(t)}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-[#B48A3E] hover:bg-[#96702D] disabled:opacity-50 text-white text-[11px] font-bold"
                >
                  {convertingId === t.id ? 'جارٍ...' : 'حوّله لمنشور'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Free Comments Auto-Reply Agent */}
      <form onSubmit={handleDraftReply} className="exec-card p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1C2E]">وكيل الرد التلقائي على التعليقات</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              يفحص التعليق ضد الكلمات المحظورة في الهوية ويصيغ رداً رسمياً فورياً لفيسبوك وإنستغرام.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#F4EBD3] text-[#8C6826] text-[11px] font-bold">
            Brand DNA Guard
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={replyPlatform}
            onChange={(e) => setReplyPlatform(e.target.value as 'FACEBOOK' | 'INSTAGRAM')}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#0F1C2E]"
          >
            <option value="INSTAGRAM">إنستغرام (Instagram)</option>
            <option value="FACEBOOK">فيسبوك (Facebook)</option>
          </select>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="اسم صاحب التعليق (اختياري)"
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F1C2E]"
          />
        </div>

        <textarea
          rows={2}
          required
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder="الصق تعليق متابع هنا لاختبار الرد التلقائي وفحص الامتثال..."
          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F1C2E]"
        />

        <button
          type="submit"
          disabled={draftingReply}
          className="w-full py-2.5 rounded-xl bg-[#0F1C2E] hover:bg-[#1B365D] disabled:opacity-50 text-white text-xs font-bold"
        >
          {draftingReply ? 'جارٍ صياغة الرد وفحص الامتثال...' : 'توليد رد ذكي متوافق مع الهوية'}
        </button>

        {draftedReply && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 leading-relaxed">
            <div className="font-bold mb-1">الرد المقترح الجاهز:</div>
            <p>{draftedReply}</p>
          </div>
        )}
      </form>
    </div>
  );
}
