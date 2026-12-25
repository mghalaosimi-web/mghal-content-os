import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  guardApiRequest,
  parseJsonBodySafe,
  secureJsonResponse,
} from '@/lib/security/api-guard';

export interface ArabicBusinessBrainProfile {
  businessName: string;
  sector: string;
  city: string;
  dialect: 'YEMENI' | 'SAUDI' | 'GULF' | 'MSA';
  tone: string;
  verifiedProductsCatalog: string;
  deliveryAndReturnPolicy: string;
  faqKnowledge: string;
  forbiddenWords: string[];
  updatedAt: string;
}

const DATA_FILE = path.join(process.cwd(), 'data', 'arabic-business-brain.json');

const DEFAULT_PROFILE: ArabicBusinessBrainProfile = {
  businessName: 'M.GH.AL Content Studio',
  sector: 'خدمات رقمية وتجارة إلكترونية',
  city: 'صنعاء / عدن',
  dialect: 'YEMENI',
  tone: 'رسمي واثق وواضح، بدون مبالغة أو وعود غير موثقة',
  verifiedProductsCatalog: 'باقة Starter (45$/شهرياً) | باقة Growth (129$/شهرياً) | باقة Business (249$/شهرياً)',
  deliveryAndReturnPolicy: 'تسليم التقارير أسبوعياً مع حق المراجعة قبل النشر عبر بوابة الاعتماد.',
  faqKnowledge: 'هل يمكن النشر على 5 منصات؟ نعم: فيسبوك، إنستغرام، تيك توك، تيليجرام، وواتساب للأعمال.',
  forbiddenWords: ['احتيال', 'مضمون 100%', 'ربح فوري'],
  updatedAt: new Date().toISOString(),
};

function readProfile(): ArabicBusinessBrainProfile {
  try {
    if (!fs.existsSync(DATA_FILE)) return DEFAULT_PROFILE;
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as Partial<ArabicBusinessBrainProfile>;
    return { ...DEFAULT_PROFILE, ...raw };
  } catch {
    return DEFAULT_PROFILE;
  }
}

const profileSchema = z
  .object({
    businessName: z.string().trim().min(2).max(120),
    sector: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(80),
    dialect: z.enum(['YEMENI', 'SAUDI', 'GULF', 'MSA']),
    tone: z.string().trim().min(2).max(300),
    verifiedProductsCatalog: z.string().trim().max(2000),
    deliveryAndReturnPolicy: z.string().trim().max(1000),
    faqKnowledge: z.string().trim().max(2000),
    forbiddenWords: z.array(z.string().trim().max(50)).max(50),
  })
  .strict();

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  return secureJsonResponse(
    { success: true, data: readProfile(), requestId: guard.requestId },
    { status: 200 },
    guard.requestId
  );
}

export async function PUT(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonBodySafe(request, 32 * 1024, guard.requestId);
  if (!parsed.ok) return parsed.response;

  const validation = profileSchema.safeParse(parsed.data);
  if (!validation.success) {
    return secureJsonResponse(
      { success: false, error: 'بيانات ذاكرة النشاط العربي غير صالحة.', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  }

  const saved: ArabicBusinessBrainProfile = {
    ...validation.data,
    updatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(saved, null, 2), 'utf8');

  return secureJsonResponse(
    {
      success: true,
      data: saved,
      message: 'تم حفظ ذاكرة النشاط العربي (Arabic Business Brain) بنجاح.',
      requestId: guard.requestId,
    },
    { status: 200 },
    guard.requestId
  );
}
