import { z } from 'zod';
import { ContentStorage } from '@/modules/content/storage';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

export interface TrendItem {
  id: string;
  title: string;
  source: string;
  link: string;
  publishedAt: string;
  category: string;
}

const RSS_FEEDS: Record<string, { label: string; url: string }> = {
  tech: {
    label: 'التقنية والذكاء الاصطناعي',
    url: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=ar&gl=YE&ceid=YE:ar',
  },
  business: {
    label: 'الأعمال والريادة',
    url: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=ar&gl=YE&ceid=YE:ar',
  },
  general: {
    label: 'الأخبار العربية العامة',
    url: 'https://news.google.com/rss?hl=ar&gl=YE&ceid=YE:ar',
  },
};

const createFromTrendSchema = z
  .object({
    title: z.string().trim().min(5).max(200),
    source: z.string().trim().max(120).optional(),
    link: z.string().trim().max(500).optional(),
  })
  .strict();

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssItems(xml: string, category: string): TrendItem[] {
  const items: TrendItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = itemRegex.exec(xml)) !== null && items.length < 10) {
    const block = match[1];
    const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(block);
    const linkMatch = /<link>([\s\S]*?)<\/link>/i.exec(block);
    const pubDateMatch = /<pubDate>([\s\S]*?)<\/pubDate>/i.exec(block);
    const sourceMatch = /<source[^>]*>([\s\S]*?)<\/source>/i.exec(block);

    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    if (!title) continue;
    items.push({
      id: `trend_${category}_${++idx}`,
      title,
      source: sourceMatch ? decodeXmlEntities(sourceMatch[1]) : 'Google News Arabic',
      link: linkMatch ? decodeXmlEntities(linkMatch[1]) : '',
      publishedAt: pubDateMatch ? decodeXmlEntities(pubDateMatch[1]) : new Date().toISOString(),
      category,
    });
  }

  return items;
}

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const rawCat = (searchParams.get('category') || 'tech').toLowerCase();
  const category = rawCat in RSS_FEEDS ? rawCat : 'tech';
  const feed = RSS_FEEDS[category];

  try {
    const res = await fetch(feed.url, {
      headers: { 'User-Agent': 'MGHAL-Content-Studio-TrendHunter/1.0' },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      throw new Error(`RSS HTTP ${res.status}`);
    }

    const xml = await res.text();
    const trends = parseRssItems(xml, category);

    return secureJsonResponse(
      {
        success: true,
        category,
        categoryLabel: feed.label,
        sourceMode: 'live-rss-free',
        trends,
        requestId: guard.requestId,
      },
      { status: 200 },
      guard.requestId
    );
  } catch {
    // Graceful offline fallback so UI remains functional without external network
    return secureJsonResponse(
      {
        success: true,
        category,
        categoryLabel: feed.label,
        sourceMode: 'offline-fallback',
        trends: [
          {
            id: 'trend_fallback_1',
            title: 'كيف تضاعف إنتاجيتك اليومية باستخدام وكلاء الذكاء الاصطناعي المجانيين',
            source: 'M.GH.AL Trend Engine',
            link: '',
            publishedAt: new Date().toISOString(),
            category,
          },
          {
            id: 'trend_fallback_2',
            title: 'أهم 3 قواعد لبناء محتوى ريلز وتيك توك عربي يحقق انتشاراً عضوياً',
            source: 'M.GH.AL Trend Engine',
            link: '',
            publishedAt: new Date().toISOString(),
            category,
          },
        ],
        requestId: guard.requestId,
      },
      { status: 200 },
      guard.requestId
    );
  }
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!parsed.ok) return parsed.response;

  const validation = createFromTrendSchema.safeParse(parsed.data);
  if (!validation.success) {
    return secureJsonResponse(
      { success: false, error: 'عنوان الترند غير صالح.', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  }

  try {
    const { title, source } = validation.data;
    const item = await ContentStorage.add({
      title,
      topic: `منشور مواكب للترند (${source || 'RSS المجاني'}): ${title}`,
      brief: `تم التقاط هذا الترند تلقائياً عبر صياد الترندات المجاني (RSS) وتحويله لمنشور جاهز للاعتماد.`,
      contentType: 'EDUCATIONAL',
      status: 'PENDING_APPROVAL',
      language: 'ar',
      platformVariants: [
        {
          id: '',
          contentItemId: '',
          platform: 'FACEBOOK',
          caption: `📌 حديث الساعة: ${title}\n\nما رأيك في هذا التطور وكيف ترى أثره في مجالنا؟ شاركنا وجهة نظرك في التعليقات.`,
          hashtags: ['#ترند', '#MghalStudio', '#محتوى_عربي'],
          status: 'READY_FOR_REVIEW',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '',
          contentItemId: '',
          platform: 'INSTAGRAM',
          caption: `⚡ ${title}\n\nملخص سريع في أقل من دقيقة — احفظ المنشور للعودة إليه 🔖`,
          hashtags: ['#ترند_اليوم', '#Reels', '#MghalStudio'],
          status: 'READY_FOR_REVIEW',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: '',
          contentItemId: '',
          platform: 'TIKTOK',
          caption: `${title} 🔥 رأيك في 10 ثوانٍ؟`,
          hashtags: ['#تيك_توك', '#ترند', '#MghalStudio'],
          status: 'READY_FOR_REVIEW',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    await ContentStorage.recordAudit({
      action: 'TREND_CONVERTED_TO_POST',
      entityType: 'ContentItem',
      entityId: item.id,
      status: 'SUCCESS',
      metadata: { source: source || 'RSS', requestId: guard.requestId },
    });

    return secureJsonResponse(
      {
        success: true,
        data: item,
        message: 'تم تحويل الترند إلى منشور متكامل للمنصات الثلاث وإرساله لقائمة الاعتماد!',
        requestId: guard.requestId,
      },
      { status: 201 },
      guard.requestId
    );
  } catch (err) {
    return safeErrorJsonResponse(err, 'فشل تحويل الترند إلى منشور.', 500, guard.requestId);
  }
}
