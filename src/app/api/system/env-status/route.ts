import { guardApiRequest, secureJsonResponse } from '@/lib/security/api-guard';

export interface EnvKeyDescriptor {
  key: string;
  labelAr: string;
  category: 'SECURITY' | 'AI' | 'DATABASE' | 'GOOGLE' | 'SOCIAL';
  configured: boolean;
  requiredInProd: boolean;
  helpAr: string;
  portalUrl: string | null;
  portalLabel: string | null;
}

function isSet(name: string): boolean {
  const val = process.env[name];
  return typeof val === 'string' && val.trim().length > 0;
}

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  const keys: EnvKeyDescriptor[] = [
    {
      key: 'OWNER_ACCESS_SECRET',
      labelAr: 'رمز دخول المالك السري',
      category: 'SECURITY',
      configured: isSet('OWNER_ACCESS_SECRET'),
      requiredInProd: true,
      helpAr: 'كلمة سر قوية (16 حرفاً فأكثر) لحماية بوابة المالك وجلسات HttpOnly.',
      portalUrl: 'https://vercel.com/dashboard',
      portalLabel: 'إعدادات Vercel',
    },
    {
      key: 'ENCRYPTION_KEY',
      labelAr: 'مفتاح تشفير التوكنات (AES-256-GCM)',
      category: 'SECURITY',
      configured: isSet('ENCRYPTION_KEY'),
      requiredInProd: true,
      helpAr: 'مفتاح سداسي من 64 خانة (32 بايت) لتشفير توكنات المنصات قبل حفظها.',
      portalUrl: null,
      portalLabel: null,
    },
    {
      key: 'DATABASE_URL',
      labelAr: 'رابط قاعدة بيانات PostgreSQL',
      category: 'DATABASE',
      configured: isSet('DATABASE_URL'),
      requiredInProd: true,
      helpAr: 'رابط اتصال Neon أو Supabase PostgreSQL المطلوب لتشغيل الإنتاج الآمن.',
      portalUrl: 'https://console.neon.tech/',
      portalLabel: 'Neon Console',
    },
    {
      key: 'GEMINI_API_KEY',
      labelAr: 'مفتاح Google Gemini API',
      category: 'AI',
      configured: isSet('GEMINI_API_KEY'),
      requiredInProd: false,
      helpAr: 'يُفعّل التوليد الحقيقي والأوامر الذكية داخل قائد الذكاء والوكلاء العشرة.',
      portalUrl: 'https://aistudio.google.com/app/apikey',
      portalLabel: 'Google AI Studio',
    },
    {
      key: 'GOOGLE_CLIENT_ID',
      labelAr: 'معرّف تسجيل الدخول عبر Google OAuth',
      category: 'GOOGLE',
      configured: isSet('GOOGLE_CLIENT_ID') && isSet('GOOGLE_CLIENT_SECRET'),
      requiredInProd: false,
      helpAr: 'اختياري لتسهيل دخول المالك بحساب Google المعتمد مع OWNER_EMAIL.',
      portalUrl: 'https://console.cloud.google.com/apis/credentials',
      portalLabel: 'Google Cloud Console',
    },
    {
      key: 'OWNER_EMAIL',
      labelAr: 'البريد المعتمد للمالك (Google Sign-In)',
      category: 'GOOGLE',
      configured: isSet('OWNER_EMAIL'),
      requiredInProd: false,
      helpAr: 'حصر الدخول عبر Google ببريد المالك الشخصي فقط.',
      portalUrl: null,
      portalLabel: null,
    },
    {
      key: 'META_APP_ID',
      labelAr: 'معرّف تطبيق Meta (فيسبوك وإنستغرام)',
      category: 'SOCIAL',
      configured: isSet('META_APP_ID') && isSet('META_APP_SECRET'),
      requiredInProd: false,
      helpAr: 'يُستخدم لربط صفحات فيسبوك وحسابات إنستغرام للأعمال وتجديد التوكنات.',
      portalUrl: 'https://developers.facebook.com/apps/',
      portalLabel: 'Meta for Developers',
    },
    {
      key: 'TIKTOK_CLIENT_KEY',
      labelAr: 'مفتاح تطبيق TikTok Creator API',
      category: 'SOCIAL',
      configured: isSet('TIKTOK_CLIENT_KEY') && isSet('TIKTOK_CLIENT_SECRET'),
      requiredInProd: false,
      helpAr: 'يُستخدم لتصريح النشر المباشر على حساب تيك توك عبر OAuth 2.0.',
      portalUrl: 'https://developers.tiktok.com/apps/',
      portalLabel: 'TikTok Developers',
    },
  ];

  const configuredCount = keys.filter((k) => k.configured).length;

  return secureJsonResponse(
    {
      success: true,
      summary: {
        total: keys.length,
        configured: configuredCount,
        missing: keys.length - configuredCount,
        timezone: process.env.APP_TIMEZONE || 'Asia/Aden',
        nodeEnv: process.env.NODE_ENV || 'development',
      },
      keys,
    },
    { status: 200 },
    guard.requestId
  );
}
