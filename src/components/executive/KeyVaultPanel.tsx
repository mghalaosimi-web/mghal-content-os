'use client';

import React, { useState } from 'react';
import type { EnvStatusResponse } from './types';
import { GoogleBrandIcon, KeyIcon, ShieldCheckIcon } from './Icons';

interface KeyVaultPanelProps {
  envStatus: EnvStatusResponse | null;
  onRefreshEnv: () => Promise<void>;
  onNotify: (msg: string, tone: 'success' | 'error' | 'info') => void;
}

function generateHex64(): string {
  const bytes = new Uint8Array(32);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 32; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function KeyVaultPanel({ envStatus, onRefreshEnv, onNotify }: KeyVaultPanelProps) {
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshEnv();
      onNotify('تم تحديث حالة مفاتيح البيئة من الخادم.', 'info');
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportEnv = () => {
    const keys = envStatus?.keys ?? [];
    const lines = [
      '# M.GH.AL Content Studio — Production Environment (.env.production)',
      'NODE_ENV=production',
      `APP_TIMEZONE=${envStatus?.summary.timezone || 'Asia/Aden'}`,
    ];

    for (const item of keys) {
      const userVal = (draftValues[item.key] || '').trim();
      if (userVal) {
        lines.push(`${item.key}=${userVal}`);
      } else if (item.configured) {
        lines.push(`# ${item.key}=<CONFIGURED_ON_SERVER>`);
      } else {
        lines.push(`${item.key}=REPLACE_WITH_${item.key}`);
      }
    }

    const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mghal.env.production';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('تم تنزيل ملف mghal.env.production الجاهز للنشر على Vercel.', 'success');
  };

  const keys = envStatus?.keys ?? [];

  return (
    <div className="space-y-5">
      <div className="exec-card p-5 bg-[#0F1C2E] text-white border-[#162842] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyIcon className="w-4 h-4 text-[#B48A3E]" />
            <h2 className="text-sm font-bold">خزنة المفاتيح الذكية ومعالج الربط (Adaptive Key Vault)</h2>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            يفحص النظام متغيرات البيئة تلقائياً: المفاتيح المضبوطة تعمل مباشرة بحالة «متصل ونشط»، وأي مفتاح ناقص تُفتح له خانة إعداد فورية مع رابطه الرسمي المباشر وتصدير ملف <code className="font-mono text-[#F4EBD3]">.env.production</code>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3.5 py-2 rounded-lg bg-[#162842] hover:bg-[#1B365D] text-slate-100 border border-[#24477A] text-xs font-semibold transition"
          >
            {refreshing ? 'جاري الفحص...' : 'إعادة فحص البيئة'}
          </button>
          <button
            type="button"
            onClick={handleExportEnv}
            className="px-4 py-2 rounded-lg bg-[#9A722E] hover:bg-[#7D5B22] text-white text-xs font-bold transition"
          >
            تنزيل .env.production
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="exec-card p-4">
          <div className="text-xs text-slate-500">إجمالي المفاتيح</div>
          <div className="text-xl font-bold text-[#0F1C2E] tabular-nums mt-1">{envStatus?.summary.total ?? 0}</div>
        </div>
        <div className="exec-card p-4">
          <div className="text-xs text-slate-500">مضبوط ونشط</div>
          <div className="text-xl font-bold text-emerald-700 tabular-nums mt-1">{envStatus?.summary.configured ?? 0}</div>
        </div>
        <div className="exec-card p-4">
          <div className="text-xs text-slate-500">بانتظار الإدخال</div>
          <div className="text-xl font-bold text-amber-700 tabular-nums mt-1">{envStatus?.summary.missing ?? 0}</div>
        </div>
        <div className="exec-card p-4">
          <div className="text-xs text-slate-500">بيئة التشغيل</div>
          <div className="text-sm font-mono font-bold text-[#1B365D] mt-2">{envStatus?.summary.nodeEnv || 'development'}</div>
        </div>
      </div>

      {/* Adaptive Key Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {keys.map((item) => (
          <div key={item.key} className="exec-card p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  {item.category === 'GOOGLE' && <GoogleBrandIcon className="w-3.5 h-3.5 text-[#1B365D]" />}
                  <h3 className="text-xs font-bold text-[#0F1C2E]">{item.labelAr}</h3>
                </div>
                <code className="text-[11px] font-mono text-slate-500">{item.key}</code>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                  item.configured
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : item.requiredInProd
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {item.configured ? 'متصل ونشط' : item.requiredInProd ? 'مطلوب للإنتاج' : 'غير مضبوط'}
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{item.helpAr}</p>

            {!item.configured ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    value={draftValues[item.key] || ''}
                    onChange={(e) =>
                      setDraftValues((prev) => ({ ...prev, [item.key]: e.target.value }))
                    }
                    placeholder={`أدخل قيمة ${item.key} لتضمينها في ملف .env...`}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20 focus:border-[#1B365D]"
                  />
                  {item.key === 'ENCRYPTION_KEY' && (
                    <button
                      type="button"
                      onClick={() => {
                        const hex = generateHex64();
                        setDraftValues((prev) => ({ ...prev, ENCRYPTION_KEY: hex }));
                        onNotify('تم توليد مفتاح AES-256 آمن (64 حرفاً).', 'success');
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1B365D] hover:bg-[#162842] text-white text-xs font-semibold shrink-0 transition"
                    >
                      توليد آمن
                    </button>
                  )}
                </div>
                {item.portalUrl && (
                  <a
                    href={item.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B365D] hover:text-[#9A722E] underline"
                  >
                    <span>فتح {item.portalLabel || 'المصدر الرسمي'} لاستخراج المفتاح ←</span>
                  </a>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                <ShieldCheckIcon className="w-4 h-4 shrink-0" />
                <span>المفتاح مضبوط ومفعّل في بيئة الخادم (لا يُعرض نص السر لحماية الأمان).</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
