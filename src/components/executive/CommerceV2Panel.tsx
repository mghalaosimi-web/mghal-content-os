'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircleIcon, SparklesIcon } from './Icons';

interface LeadItem {
  id: string;
  customerName: string;
  contactHandle: string;
  channel: 'FACEBOOK' | 'INSTAGRAM' | 'TIKTOK' | 'TELEGRAM' | 'WHATSAPP';
  sourceCampaign: string;
  inquiryText: string;
  stage: 'LEAD' | 'QUALIFIED' | 'CONFIRMED_ORDER' | 'PAID_ORDER' | 'ARCHIVED';
  confirmedRevenueUsd: number;
  createdAt: string;
}

interface LeadSummary {
  totalLeads: number;
  qualifiedLeads: number;
  confirmedOrders: number;
  paidOrders: number;
  confirmedRevenueUsd: number;
}

interface CommerceV2PanelProps {
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function CommerceV2Panel({ onNotify }: CommerceV2PanelProps) {
  const [subTab, setSubTab] = useState<'inbox' | 'channels' | 'brain'>('inbox');

  // CRM Leads state
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [summary, setSummary] = useState<LeadSummary>({
    totalLeads: 0,
    qualifiedLeads: 0,
    confirmedOrders: 0,
    paidOrders: 0,
    confirmedRevenueUsd: 0,
  });
  const [leadName, setLeadName] = useState('');
  const [leadHandle, setLeadHandle] = useState('');
  const [leadChannel, setLeadChannel] = useState<LeadItem['channel']>('WHATSAPP');
  const [leadCampaign, setLeadCampaign] = useState('حملة الإطلاق الأسبوعية');
  const [leadInquiry, setLeadInquiry] = useState('');

  // Telegram state
  const [tgConnected, setTgConnected] = useState(false);
  const [tgBotName, setTgBotName] = useState('');
  const [tgToken, setTgToken] = useState('');
  const [tgChannelId, setTgChannelId] = useState('');
  const [tgText, setTgText] = useState('');

  // WhatsApp Cloud state
  const [waConnected, setWaConnected] = useState(false);
  const [waPhoneId, setWaPhoneId] = useState('');
  const [waToken, setWaToken] = useState('');
  const [waRecipients, setWaRecipients] = useState(250);
  const [waCategory, setWaCategory] = useState<'SERVICE_24H' | 'UTILITY' | 'MARKETING'>('SERVICE_24H');
  const [waMarket, setWaMarket] = useState<'YEMEN' | 'SAUDI' | 'GCC'>('YEMEN');
  const [waEstimate, setWaEstimate] = useState<{
    estimatedTotalUsd: number;
    policyNoteAr: string;
  } | null>(null);

  // Arabic Business Brain state
  const [brain, setBrain] = useState({
    businessName: 'M.GH.AL Content Studio',
    sector: 'خدمات رقمية وتجارة إلكترونية',
    city: 'صنعاء / عدن',
    dialect: 'YEMENI' as 'YEMENI' | 'SAUDI' | 'GULF' | 'MSA',
    tone: 'رسمي واثق وواضح',
    verifiedProductsCatalog: '',
    deliveryAndReturnPolicy: '',
    faqKnowledge: '',
    forbiddenWordsText: 'احتيال, مضمون 100%, ربح فوري',
  });

  const loadAllV2 = async () => {
    const [leadsRes, tgRes, waRes, brainRes] = await Promise.all([
      fetch('/api/crm/leads').then((r) => r.json()).catch(() => null),
      fetch('/api/channels/telegram').then((r) => r.json()).catch(() => null),
      fetch('/api/channels/whatsapp').then((r) => r.json()).catch(() => null),
      fetch('/api/brand/profile').then((r) => r.json()).catch(() => null),
    ]);
    if (leadsRes?.success) {
      setLeads(leadsRes.data || []);
      if (leadsRes.summary) setSummary(leadsRes.summary);
    }
    if (tgRes?.success) {
      setTgConnected(Boolean(tgRes.connected));
      setTgBotName(tgRes.botUsername || '');
    }
    if (waRes?.success) {
      setWaConnected(Boolean(waRes.connected));
    }
    if (brainRes?.success && brainRes.data) {
      setBrain({
        businessName: brainRes.data.businessName || '',
        sector: brainRes.data.sector || '',
        city: brainRes.data.city || '',
        dialect: brainRes.data.dialect || 'YEMENI',
        tone: brainRes.data.tone || '',
        verifiedProductsCatalog: brainRes.data.verifiedProductsCatalog || '',
        deliveryAndReturnPolicy: brainRes.data.deliveryAndReturnPolicy || '',
        faqKnowledge: brainRes.data.faqKnowledge || '',
        forbiddenWordsText: Array.isArray(brainRes.data.forbiddenWords)
          ? brainRes.data.forbiddenWords.join(', ')
          : '',
      });
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadAllV2();
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/crm/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: leadName,
        contactHandle: leadHandle,
        channel: leadChannel,
        sourceCampaign: leadCampaign,
        inquiryText: leadInquiry,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      onNotify(data?.error || 'تعذر إضافة العميل المحتمل.', 'error');
      return;
    }
    setLeadName('');
    setLeadHandle('');
    setLeadInquiry('');
    onNotify('تم تسجيل العميل المحتمل وربطه بالحملة بنجاح.', 'success');
    await loadAllV2();
  };

  const handleAdvanceLead = async (lead: LeadItem, nextStage: LeadItem['stage'], revenue?: number) => {
    const res = await fetch('/api/crm/leads', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: lead.id,
        stage: nextStage,
        ...(revenue !== undefined ? { confirmedRevenueUsd: revenue } : {}),
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success) {
      onNotify('تم تحديث مرحلة العميل في مسار المبيعات.', 'success');
      await loadAllV2();
    }
  };

  const handleConnectTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/channels/telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'connect', botToken: tgToken, defaultChannelId: tgChannelId }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      onNotify(data?.error || 'فشل ربط بوت تيليجرام.', 'error');
      return;
    }
    setTgToken('');
    onNotify(data.message || 'تم ربط تيليجرام بنجاح.', 'success');
    await loadAllV2();
  };

  const handlePublishTelegram = async () => {
    if (!tgText.trim()) return;
    const res = await fetch('/api/channels/telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'publish', text: tgText.trim() }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      onNotify(data?.error || 'فشل النشر على تيليجرام.', 'error');
      return;
    }
    setTgText('');
    onNotify('تم النشر على قناة تيليجرام بنجاح!', 'success');
  };

  const handleEstimateWhatsApp = async () => {
    const res = await fetch('/api/channels/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'estimate',
        recipientCount: waRecipients,
        category: waCategory,
        market: waMarket,
      }),
    });
    const data = await res.json().catch(() => null);
    if (data?.success && data.estimate) {
      setWaEstimate(data.estimate);
    }
  };

  const handleConnectWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/channels/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'connect',
        phoneNumberId: waPhoneId,
        accessToken: waToken,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      onNotify(data?.error || 'فشل ربط WhatsApp Cloud API.', 'error');
      return;
    }
    setWaToken('');
    onNotify(data.message || 'تم ربط واتساب للأعمال بنجاح.', 'success');
    await loadAllV2();
  };

  const handleSaveBrain = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/brand/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: brain.businessName,
        sector: brain.sector,
        city: brain.city,
        dialect: brain.dialect,
        tone: brain.tone,
        verifiedProductsCatalog: brain.verifiedProductsCatalog,
        deliveryAndReturnPolicy: brain.deliveryAndReturnPolicy,
        faqKnowledge: brain.faqKnowledge,
        forbiddenWords: brain.forbiddenWordsText
          .split(/[,،]/)
          .map((w) => w.trim())
          .filter(Boolean),
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      onNotify(data?.error || 'تعذر حفظ ذاكرة النشاط العربي.', 'error');
      return;
    }
    onNotify('تم حفظ ذاكرة النشاط العربي (Arabic Business Brain) بنجاح.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation for V2 Commerce OS */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'inbox', label: 'صندوق الوارد والعملاء (Content-to-Revenue CRM)' },
            { id: 'channels', label: 'قناتا تيليجرام وواتساب Cloud API' },
            { id: 'brain', label: 'ذاكرة النشاط العربي (Arabic Business Brain)' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
              subTab === t.id
                ? 'bg-[#0F1C2E] text-white border-[#0F1C2E]'
                : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: UNIFIED INBOX & LEADS CRM */}
      {subTab === 'inbox' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="exec-kpi-card p-4">
              <div className="text-xs text-slate-500">إجمالي العملاء المحتملين</div>
              <div className="text-2xl font-extrabold text-[#0F1C2E] tabular-nums mt-1">{summary.totalLeads}</div>
            </div>
            <div className="exec-kpi-card p-4">
              <div className="text-xs text-slate-500">عملاء مؤهّلون (Qualified)</div>
              <div className="text-2xl font-extrabold text-[#1B365D] tabular-nums mt-1">{summary.qualifiedLeads}</div>
            </div>
            <div className="exec-kpi-card p-4">
              <div className="text-xs text-slate-500">طلبات مؤكدة / مدفوعة</div>
              <div className="text-2xl font-extrabold text-[#B48A3E] tabular-nums mt-1">{summary.confirmedOrders}</div>
            </div>
            <div className="exec-kpi-card p-4">
              <div className="text-xs text-slate-500">الإيرادات المؤكدة ($)</div>
              <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                ${summary.confirmedRevenueUsd}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form onSubmit={handleAddLead} className="lg:col-span-5 exec-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F1C2E]">تسجيل عميل محتمل من حملة</h3>
              <p className="text-[11px] text-slate-500">
                لا يتم احتساب أي إيراد إلا بعد تأكيد الطلب من المالك (Lead → Qualified → Confirmed Order → Paid).
              </p>
              <input
                type="text"
                required
                placeholder="اسم العميل"
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="الرقم أو الحساب"
                  value={leadHandle}
                  onChange={(e) => setLeadHandle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <select
                  value={leadChannel}
                  onChange={(e) => setLeadChannel(e.target.value as LeadItem['channel'])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="WHATSAPP">واتساب للأعمال</option>
                  <option value="TELEGRAM">تيليجرام</option>
                  <option value="INSTAGRAM">إنستغرام</option>
                  <option value="FACEBOOK">فيسبوك</option>
                  <option value="TIKTOK">تيك توك</option>
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="الحملة أو المنشور المصدر"
                value={leadCampaign}
                onChange={(e) => setLeadCampaign(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <textarea
                rows={2}
                required
                placeholder="ملخص استفسار العميل..."
                value={leadInquiry}
                onChange={(e) => setLeadInquiry(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#0F1C2E] text-white text-xs font-bold"
              >
                تسجيل في مسار المبيعات (CRM)
              </button>
            </form>

            <div className="lg:col-span-7 exec-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F1C2E]">العملاء والمحادثات المنسوبة للحملات</h3>
              {leads.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                  لا يوجد عملاء مسجلون بعد — أضف أول عميل من النموذج المجاور لقياس التحويل من المحتوى إلى المبيعات.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {leads.map((l) => (
                    <div key={l.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#0F1C2E]">
                          {l.customerName} <span className="text-slate-500 font-normal">({l.contactHandle})</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold">
                            {l.channel}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#F4EBD3] text-[#8C6826] text-[10px] font-bold">
                            {l.stage}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-slate-700">{l.inquiryText}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <span className="text-slate-500">الحملة: {l.sourceCampaign}</span>
                        <div className="flex gap-1.5">
                          {l.stage === 'LEAD' && (
                            <button
                              type="button"
                              onClick={() => void handleAdvanceLead(l, 'QUALIFIED')}
                              className="px-2.5 py-1 rounded-lg bg-[#1B365D] text-white font-bold"
                            >
                              تأهيل العميل
                            </button>
                          )}
                          {(l.stage === 'LEAD' || l.stage === 'QUALIFIED') && (
                            <button
                              type="button"
                              onClick={() => void handleAdvanceLead(l, 'CONFIRMED_ORDER', 45)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold"
                            >
                              تأكيد طلب ($45)
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: TELEGRAM BOT API & WHATSAPP CLOUD API */}
      {subTab === 'channels' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Telegram Card */}
          <div className="exec-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F1C2E]">تيليجرام (Telegram Bot API)</h3>
                <p className="text-[11px] text-slate-500">نشر مجاني 100% للصور والفيديو والأزرار في القنوات والمجموعات.</p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  tgConnected ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tgConnected ? `متصل (${tgBotName})` : 'غير مربوط'}
              </span>
            </div>

            {!tgConnected ? (
              <form onSubmit={handleConnectTelegram} className="space-y-2.5">
                <input
                  type="password"
                  required
                  placeholder="رمز البوت من BotFather (Bot Token)"
                  value={tgToken}
                  onChange={(e) => setTgToken(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="معرّف القناة (مثال: @my_channel أو -1001234567)"
                  value={tgChannelId}
                  onChange={(e) => setTgChannelId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#0F1C2E] text-white text-xs font-bold"
                >
                  تحقق عبر getMe وربط قناة تيليجرام
                </button>
              </form>
            ) : (
              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  placeholder="اكتب رسالة لنشرها فوراً على قناة تيليجرام..."
                  value={tgText}
                  onChange={(e) => setTgText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handlePublishTelegram()}
                  className="w-full py-2.5 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
                >
                  نشر فوري على قناة تيليجرام
                </button>
              </div>
            )}
          </div>

          {/* WhatsApp Cloud API Card */}
          <div className="exec-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F1C2E]">واتساب للأعمال (WhatsApp Cloud API)</h3>
                <p className="text-[11px] text-slate-500">واجهة Meta الرسمية لخدمة العملاء مع حاسبة تكلفة شفافة قبل الإرسال.</p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  waConnected ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                }`}
              >
                {waConnected ? 'متصل ومشفّر' : 'غير مربوط'}
              </span>
            </div>

            <form onSubmit={handleConnectWhatsApp} className="space-y-2.5">
              <input
                type="text"
                required
                placeholder="معرّف رقم الهاتف (Phone Number ID)"
                value={waPhoneId}
                onChange={(e) => setWaPhoneId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
              />
              <input
                type="password"
                required
                placeholder="رمز Meta Cloud API Access Token"
                value={waToken}
                onChange={(e) => setWaToken(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#1B365D] text-white text-xs font-bold"
              >
                ربط وتشفير WhatsApp Cloud API
              </button>
            </form>

            {/* Transparent Cost Estimator */}
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#0F1C2E]">حاسبة التكلفة الشفافة قبل أي حملة واتساب</div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  value={waRecipients}
                  onChange={(e) => setWaRecipients(Number(e.target.value) || 1)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
                <select
                  value={waCategory}
                  onChange={(e) => setWaCategory(e.target.value as 'SERVICE_24H' | 'UTILITY' | 'MARKETING')}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 text-[11px] bg-white"
                >
                  <option value="SERVICE_24H">خدمي 24 ساعة</option>
                  <option value="UTILITY">تحديث طلب</option>
                  <option value="MARKETING">حملة تسويقية</option>
                </select>
                <select
                  value={waMarket}
                  onChange={(e) => setWaMarket(e.target.value as 'YEMEN' | 'SAUDI' | 'GCC')}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 text-[11px] bg-white"
                >
                  <option value="YEMEN">اليمن</option>
                  <option value="SAUDI">السعودية</option>
                  <option value="GCC">الخليج</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => void handleEstimateWhatsApp()}
                className="w-full py-1.5 rounded-lg bg-[#0F1C2E] text-white text-xs font-bold"
              >
                احسب التكلفة التقديرية
              </button>
              {waEstimate && (
                <div className="text-xs bg-white p-2.5 rounded-lg border border-slate-200">
                  <div>
                    التكلفة التقديرية: <strong className="text-[#1B365D]">${waEstimate.estimatedTotalUsd}</strong>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{waEstimate.policyNoteAr}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ARABIC BUSINESS BRAIN */}
      {subTab === 'brain' && (
        <form onSubmit={handleSaveBrain} className="exec-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F1C2E]">ذاكرة النشاط العربي (Arabic Business Brain)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                المصدر الوحيد الموثوق للهجة والأسعار والسياسات — يمنع الذكاء الاصطناعي من اختراع أسعار أو وعود غير معتمدة.
              </p>
            </div>
            <SparklesIcon className="w-5 h-5 text-[#B48A3E]" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="اسم النشاط"
              value={brain.businessName}
              onChange={(e) => setBrain({ ...brain, businessName: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="text"
              required
              placeholder="مجال النشاط"
              value={brain.sector}
              onChange={(e) => setBrain({ ...brain, sector: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="text"
              required
              placeholder="المدينة / السوق"
              value={brain.city}
              onChange={(e) => setBrain({ ...brain, city: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
            <select
              value={brain.dialect}
              onChange={(e) => setBrain({ ...brain, dialect: e.target.value as typeof brain.dialect })}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold bg-white"
            >
              <option value="YEMENI">اللهجة: يمنية</option>
              <option value="SAUDI">اللهجة: سعودية</option>
              <option value="GULF">اللهجة: خليجية</option>
              <option value="MSA">اللهجة: عربية فصحى</option>
            </select>
          </div>

          <textarea
            rows={2}
            placeholder="المنتجات والأسعار المعتمدة (لا يُسمح للذكاء بتجاوزها)..."
            value={brain.verifiedProductsCatalog}
            onChange={(e) => setBrain({ ...brain, verifiedProductsCatalog: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />
          <textarea
            rows={2}
            placeholder="سياسة التوصيل والإرجاع والأسئلة الشائعة..."
            value={brain.deliveryAndReturnPolicy}
            onChange={(e) => setBrain({ ...brain, deliveryAndReturnPolicy: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />
          <input
            type="text"
            placeholder="الكلمات المحظورة (مفصولة بفاصلة)"
            value={brain.forbiddenWordsText}
            onChange={(e) => setBrain({ ...brain, forbiddenWordsText: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0F1C2E] hover:bg-[#1B365D] text-white text-xs font-bold flex items-center gap-2"
          >
            <CheckCircleIcon className="w-4 h-4" />
            <span>حفظ ذاكرة النشاط العربي</span>
          </button>
        </form>
      )}
    </div>
  );
}
