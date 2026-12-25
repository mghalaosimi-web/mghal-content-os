'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { PrimaryButton, StatusBadge } from '@/components/ui/DesignSystem';

interface ChannelCardState {
  id: string;
  name: string;
  connected: boolean;
  publishCapable: string;
  messagingCapable: string;
  costNote: string;
  oauthPath?: string;
}

export default function ChannelsPage() {
  const [channels, setChannels] = useState<ChannelCardState[]>([
    {
      id: 'FACEBOOK',
      name: 'Facebook Pages (Graph API)',
      connected: false,
      publishCapable: 'منشورات نصية وصور وفيديو عبر pages_manage_posts',
      messagingCapable: 'يتطلب صلاحية pages_messaging المعتمدة من Meta',
      costNote: 'مجاني 100%',
      oauthPath: '/api/platforms/oauth/facebook',
    },
    {
      id: 'INSTAGRAM',
      name: 'Instagram Business (Graph API)',
      connected: false,
      publishCapable: 'صور وريلز عبر حساب أعمال مرتبط بصفحة فيسبوك',
      messagingCapable: 'يتطلب صلاحية instagram_manage_messages',
      costNote: 'مجاني 100%',
      oauthPath: '/api/platforms/oauth/instagram',
    },
    {
      id: 'TIKTOK',
      name: 'TikTok (Content Posting API)',
      connected: false,
      publishCapable: 'نشر فيديو قصير وفق موافقة TikTok Developer App',
      messagingCapable: 'غير مدعوم في واجهة الرسائل المباشرة العامة',
      costNote: 'مجاني 100%',
      oauthPath: '/api/platforms/oauth/tiktok',
    },
    {
      id: 'TELEGRAM',
      name: 'Telegram Bot API',
      connected: false,
      publishCapable: 'نشر فوري للقنوات والمجموعات بدون قيود',
      messagingCapable: 'دعم كامل للرسائل والردود والويب هوك',
      costNote: 'مجاني 100% — الخيار الأول للتشغيل الصفري',
    },
    {
      id: 'WHATSAPP',
      name: 'WhatsApp Business Cloud API',
      connected: false,
      publishCapable: 'إرسال إشعارات وقوالب معتمدة من Meta',
      messagingCapable: 'استقبال والرد داخل نافذة الـ 24 ساعة',
      costNote: 'ردود خدمة العملاء مجانية؛ القوالب التسويقية الصادرة قد تخضع لرسوم Meta',
    },
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        fetch('/api/platforms/accounts').then((r) => r.json()).catch(() => null),
        fetch('/api/channels/telegram').then((r) => r.json()).catch(() => null),
        fetch('/api/channels/whatsapp').then((r) => r.json()).catch(() => null),
      ]).then(([plat, tg, wa]) => {
        setChannels((prev) =>
          prev.map((ch) => {
            if (ch.id === 'TELEGRAM') return { ...ch, connected: Boolean(tg?.configured) };
            if (ch.id === 'WHATSAPP') return { ...ch, connected: Boolean(wa?.configured) };
            const found = Array.isArray(plat?.accounts)
              ? plat.accounts.find((a: { platform: string; connected?: boolean }) => a.platform === ch.id)
              : null;
            return { ...ch, connected: Boolean(found?.connected) };
          })
        );
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AppShell titleAr="القنوات والتكاملات الرسمية" titleEn="Connected Channels">
      <div className="grid gap-4 md:grid-cols-2">
        {channels.map((ch) => (
          <div key={ch.id} className="exec-card space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">{ch.name}</h2>
              <StatusBadge variant={ch.connected ? 'success' : 'warning'}>
                {ch.connected ? 'متصل وموثّق' : 'غير متصل'}
              </StatusBadge>
            </div>
            <div className="space-y-1 text-xs text-[var(--text-secondary)]">
              <div><strong>قدرة النشر:</strong> {ch.publishCapable}</div>
              <div><strong>قدرة المحادثات:</strong> {ch.messagingCapable}</div>
              <div><strong>التكلفة:</strong> {ch.costNote}</div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {ch.oauthPath ? (
                <PrimaryButton onClick={() => window.location.assign(ch.oauthPath!)}>
                  {ch.connected ? 'إعادة الربط (OAuth)' : 'ربط رسمي بنقرة واحدة'}
                </PrimaryButton>
              ) : (
                <StatusBadge variant="info">
                  يُفعّل عبر متغيرات البيئة في Vercel (بدون كشف المفاتيح في الواجهة)
                </StatusBadge>
              )}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
