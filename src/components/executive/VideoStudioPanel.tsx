'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircleIcon,
  FacebookBrandIcon,
  InstagramBrandIcon,
  PlayIcon,
  SparklesIcon,
  TikTokBrandIcon,
  UploadIcon,
} from './Icons';
import type { MediaAssetRecord, PlatformKey } from './types';

interface VideoStudioPanelProps {
  onPrepared: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onRefreshAll: () => Promise<void>;
}

export function VideoStudioPanel({ onPrepared, onRefreshAll }: VideoStudioPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [targetPlatform, setTargetPlatform] = useState<PlatformKey>('TIKTOK');
  const [autoPrepare, setAutoPrepare] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [videos, setVideos] = useState<MediaAssetRecord[]>([]);

  const loadVideos = async () => {
    try {
      const res = await fetch('/api/media/video');
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.data)) {
        setVideos(data.data);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadVideos();
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim());
      }
    } else {
      setPreviewUrl(null);
    }
  };

  const handleUploadAndPrepare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      onPrepared('اختر ملف فيديو أولاً (MP4 أو MOV أو WebM).', 'error');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', title.trim());
      formData.append('topic', topic.trim());
      formData.append('platform', targetPlatform);
      formData.append('autoPrepare', String(autoPrepare));

      const res = await fetch('/api/media/video', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        onPrepared(data?.error || 'فشل رفع الفيديو وتجهيزه.', 'error');
        return;
      }

      onPrepared(data.message || 'تم رفع الفيديو وسبره وتجهيز منشوره بنجاح.', 'success');
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setTitle('');
      setTopic('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await Promise.all([loadVideos(), onRefreshAll()]);
    } catch {
      onPrepared('تعذر الاتصال بالخادم أثناء رفع الفيديو.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Upload & Auto-Prepare Form */}
      <form onSubmit={handleUploadAndPrepare} className="lg:col-span-6 exec-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#0F1C2E]">رفع الفيديو وسبره تلقائياً</h3>
            <p className="text-xs text-[#475569] mt-0.5">
              أرفق مقطع فيديو من هاتفك أو جهازك ليقوم النظام بحفظه وتجهيز نصوصه ووسومه لـ TikTok وInstagram Reels وFacebook Video.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#F4EBD3] text-[#8C6826] text-[11px] font-bold">
            MP4 / MOV / WebM
          </span>
        </div>

        {/* File Drop / Mobile Picker */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer rounded-xl border-2 border-dashed border-[#CBD5E1] hover:border-[#1B365D] bg-[#F8FAFC] p-5 text-center transition"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#0F1C2E] text-white flex items-center justify-center mb-2.5">
            <UploadIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#0F1C2E]">
            {selectedFile ? selectedFile.name : 'اضغط لاختيار فيديو من الهاتف أو الحاسوب'}
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            {selectedFile
              ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB — جاهز للسبر والتجهيز`
              : 'الحد الأقصى 50 ميجابايت · يدعم الريلز والفيديو العمودي والأفقي'}
          </p>
        </div>

        {previewUrl && (
          <div className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#0F1C2E]">
            <video src={previewUrl} controls playsInline className="w-full max-h-60 object-contain" />
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-[#0F1C2E] mb-1">عنوان الفيديو / المنشور</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: 3 قواعد للتركيز التنفيذي اليومي"
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F1C2E] focus:outline-none focus:ring-2 focus:ring-[#1B365D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F1C2E] mb-1">وصف مختصر أو فكرة الفيديو (اختياري)</label>
            <textarea
              rows={2}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="اذكر الفكرة الأساسية ليصيغ النظام الوصف والهاشتاقات المناسبة لكل منصة..."
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F1C2E] focus:outline-none focus:ring-2 focus:ring-[#1B365D]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F1C2E] mb-1.5">المنصة الأساسية المستهدفة</label>
            <div className="grid grid-cols-3 gap-2">
              {(['TIKTOK', 'INSTAGRAM', 'FACEBOOK'] as PlatformKey[]).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setTargetPlatform(plat)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    targetPlatform === plat
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {plat === 'FACEBOOK' && <FacebookBrandIcon className="w-3.5 h-3.5" />}
                  {plat === 'INSTAGRAM' && <InstagramBrandIcon className="w-3.5 h-3.5" />}
                  {plat === 'TIKTOK' && <TikTokBrandIcon className="w-3.5 h-3.5" />}
                  <span>{plat === 'FACEBOOK' ? 'فيسبوك' : plat === 'INSTAGRAM' ? 'ريلز IG' : 'تيك توك'}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={autoPrepare}
              onChange={(e) => setAutoPrepare(e.target.checked)}
              className="rounded border-[#CBD5E1]"
            />
            <span>تجهيز منشور كامل تلقائياً بنصوص وهاشتاقات لفيسبوك وإنستغرام وتيك توك ووضعه في قائمة الاعتماد</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={uploading || !selectedFile}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#1B365D] hover:bg-[#0F1C2E] disabled:opacity-50 text-white font-bold text-sm py-3 px-4 transition"
        >
          <SparklesIcon className="w-4 h-4" />
          <span>{uploading ? 'جارٍ رفع الفيديو وسبره...' : 'رفع الفيديو وسبره وتجهيزه للنشر'}</span>
        </button>
      </form>

      {/* Video Library */}
      <div className="lg:col-span-6 exec-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F1C2E]">مكتبة الفيديوهات المجهّزة</h3>
          <span className="text-xs font-bold text-[#475569] tabular-nums">{videos.length} فيديو</span>
        </div>

        {videos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
            <PlayIcon className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#334155]">لا توجد فيديوهات مرفوعة بعد</p>
            <p className="text-xs text-[#64748B] mt-1">
              ارفع أول مقطع فيديو من اللوحة المجاورة ليظهر هنا جاهزاً للمعاينة والنشر المباشر.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
            {videos.map((vid) => (
              <div key={vid.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5">
                {vid.mediaUrl && (
                  <video
                    src={vid.mediaUrl}
                    controls
                    playsInline
                    className="w-full max-h-48 rounded-lg bg-[#0F1C2E] object-contain"
                  />
                )}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-[#15803D] font-bold">
                    <CheckCircleIcon className="w-4 h-4" />
                    <span>مرتبط بالمنشور: {vid.contentItemId}</span>
                  </div>
                  <span className="text-[#64748B] font-mono">{vid.mimeType}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
