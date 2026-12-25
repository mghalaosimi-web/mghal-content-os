import crypto from 'node:crypto';
import { z } from 'zod';
import { readJsonFileSafe, writeJsonFileSafe } from '@/lib/storage/serverless-json-store';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';
import type { LeadRecord } from '@/app/api/crm/leads/route';

const publicCampaignLeadSchema = z
  .object({
    campaignSlug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid campaign slug'),
    channel: z.enum(['WHATSAPP', 'TELEGRAM']),
    customerName: z.string().trim().min(2).max(100).default('عميل حملة QR'),
    contactHandle: z.string().trim().min(2).max(120).default('qr-landing'),
    inquiryText: z.string().trim().min(2).max(500).default('طلب مباشر عبر صفحة الحملة ورمز QR'),
  })
  .strict();

export async function POST(request: Request) {
  const guard = guardApiRequest(request, {
    requireAuth: false,
    requireCsrf: false,
    maxBodyBytes: 16 * 1024,
  });
  if (!guard.ok) return guard.response;

  const parsedBody = await parseJsonBodySafe(request, 16 * 1024);
  if (!parsedBody.ok) {
    return safeErrorJsonResponse(null, 'بيانات الطلب غير صالحة.', 400, guard.requestId);
  }

  const validated = publicCampaignLeadSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return safeErrorJsonResponse(null, 'يرجى التحقق من كود الحملة والقناة.', 400, guard.requestId);
  }

  const now = new Date().toISOString();
  const lead: LeadRecord = {
    id: `lead_${crypto.randomBytes(6).toString('hex')}`,
    customerName: validated.data.customerName,
    contactHandle: validated.data.contactHandle,
    channel: validated.data.channel,
    sourceCampaign: validated.data.campaignSlug,
    inquiryText: validated.data.inquiryText,
    stage: 'LEAD',
    confirmedRevenueUsd: 0,
    notes: 'تم التسجيل تلقائياً من صفحة الحملة /c/[slug] — الإيراد يبقى 0 حتى تأكيد صاحب النشاط.',
    createdAt: now,
    updatedAt: now,
  };

  const existing = readJsonFileSafe<LeadRecord[]>('crm-leads.json', []);
  const leads = Array.isArray(existing) ? existing : [];
  leads.unshift(lead);
  writeJsonFileSafe('crm-leads.json', leads.slice(0, 500));

  return secureJsonResponse(
    {
      success: true,
      data: {
        id: lead.id,
        stage: lead.stage,
        sourceCampaign: lead.sourceCampaign,
        channel: lead.channel,
        confirmedRevenueUsd: 0,
      },
      requestId: guard.requestId,
    },
    { status: 201 },
    guard.requestId
  );
}
