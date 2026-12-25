'use client';

import React, { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => null);
    }

    const timer = window.setTimeout(() => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      setIsStandalone(standalone);

      const ua = window.navigator.userAgent || '';
      setIsIos(/iPhone|iPad|iPod/i.test(ua));
    }, 0);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        setDeferredPrompt(null);
        setIsStandalone(true);
      }
      return;
    }
    if (isIos) {
      setShowIosTip((prev) => !prev);
    }
  };

  return (
    <div
      dir="rtl"
      className="border-b border-[#B48A3E]/35 bg-[#0F1C2E] px-4 py-2 text-white"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt="M.GH.AL"
            className="h-8 w-8 rounded-lg border border-[#B48A3E]/60 object-cover"
          />
          <div className="text-xs">
            <span className="font-bold text-[#E6C57A]">M.GH.AL OS</span>
            <span className="mx-1.5 text-slate-300">—</span>
            <span className="text-slate-200">
              ثبّت التطبيق على جهازك للفتح الفوري بملء الشاشة
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleInstallClick}
            className="rounded-lg bg-[#B48A3E] px-3.5 py-1.5 text-xs font-bold text-[#0F1C2E] transition hover:bg-[#c99e4e]"
          >
            تثبيت التطبيق
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="إخفاء"
            className="rounded px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>
      </div>

      {showIosTip && (
        <div className="mx-auto mt-1.5 max-w-7xl text-center text-[11px] text-[#E6C57A]">
          على آيفون/آيباد: اضغط زر المشاركة (Share) في المتصفح ثم اختر «إضافة إلى الشاشة الرئيسية».
        </div>
      )}
    </div>
  );
}
