import { describe, it, expect, vi, afterEach } from 'vitest';
import { GeminiAdapter } from '@/lib/ai/adapters/gemini.adapter';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(function () {
    return {
      models: {
        generateContent: mockGenerateContent,
      },
    };
  }),
}));

const VALID_GEMINI_JSON = JSON.stringify({
  title: 'قوة الاستمرارية في بناء المهارات',
  brief: 'منشور تحفيزي عملي يركز على التراكم اليومي.',
  contentType: 'MOTIVATIONAL',
  language: 'ar',
  variants: [
    {
      platform: 'FACEBOOK',
      caption: 'الاستمرارية اليومية الهادئة تصنع نتائج استثنائية مع الوقت.',
      hashtags: ['#تطوير_الذات', '#استمرارية'],
      mediaSuggestion: 'بطاقة داكنة أنيقة',
      callToAction: 'شاركنا رأيك في التعليقات',
    },
    {
      platform: 'INSTAGRAM',
      caption: 'خطوة صغيرة كل يوم تصنع فارقاً كبيراً.',
      hashtags: ['#إلهام', '#انضباط'],
      mediaSuggestion: 'تصميم 4:5',
      callToAction: 'احفظ المنشور',
    },
    {
      platform: 'TIKTOK',
      caption: 'توقف لحظة: كيف تغير 20 دقيقة يومياً مسار مهاراتك؟',
      hashtags: ['#fyp', '#تطوير'],
      mediaSuggestion: 'فيديو عمودي 9:16',
      callToAction: 'تابعنا للمزيد',
    },
  ],
  suggestedVisualPrompt: 'Minimalist emerald dark studio lighting, 8k',
});

describe('GeminiAdapter — Mocked SDK Resilience, Retries, Validation & Redaction', () => {
  afterEach(() => {
    mockGenerateContent.mockReset();
  });

  it('parses and validates a live structured JSON response', async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: VALID_GEMINI_JSON });
    const adapter = new GeminiAdapter({ apiKey: 'AIzaFakeTestKey12345678901234567890' });

    const res = await adapter.generateContent({
      topic: 'الاستمرارية في التعلم',
      contentType: 'MOTIVATIONAL',
    });

    expect(res.mode).toBe('LIVE_GEMINI');
    expect(res.variants).toHaveLength(3);
    expect(res.variants.map((v) => v.platform)).toEqual(['FACEBOOK', 'INSTAGRAM', 'TIKTOK']);
  });

  it('rejects malformed JSON from the model', async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: '{ invalid json' });
    const adapter = new GeminiAdapter({
      apiKey: 'AIzaFakeTestKey12345678901234567890',
      maxRetries: 0,
    });

    await expect(
      adapter.generateContent({ topic: 'موضوع', contentType: 'MOTIVATIONAL' })
    ).rejects.toThrow(/Malformed JSON/);
  });

  it('rejects empty response from the model', async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: '' });
    const adapter = new GeminiAdapter({
      apiKey: 'AIzaFakeTestKey12345678901234567890',
      maxRetries: 0,
    });

    await expect(
      adapter.generateContent({ topic: 'موضوع', contentType: 'MOTIVATIONAL' })
    ).rejects.toThrow(/Empty response/);
  });

  it('retries once on transient 429 rate-limit error and succeeds', async () => {
    mockGenerateContent
      .mockRejectedValueOnce(new Error('429 rate limit exceeded'))
      .mockResolvedValueOnce({ text: VALID_GEMINI_JSON });

    const adapter = new GeminiAdapter({
      apiKey: 'AIzaFakeTestKey12345678901234567890',
      maxRetries: 2,
    });

    const res = await adapter.generateContent({
      topic: 'إدارة الوقت',
      contentType: 'MOTIVATIONAL',
    });

    expect(res.mode).toBe('LIVE_GEMINI');
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it('fails cleanly on safety block without retrying and redacts leaked keys', async () => {
    mockGenerateContent.mockRejectedValueOnce(
      new Error('Request failed for key AIzaFakeLeakedKey12345678901234567890')
    );
    const adapter = new GeminiAdapter({
      apiKey: 'AIzaFakeLeakedKey12345678901234567890',
      maxRetries: 0,
    });

    await expect(
      adapter.generateContent({ topic: 'موضوع', contentType: 'MOTIVATIONAL' })
    ).rejects.toThrow(/\[REDACTED_GEMINI_KEY\]/);
  });
});
