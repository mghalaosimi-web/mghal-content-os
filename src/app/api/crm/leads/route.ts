import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { ContentStorage } from '@/modules/content/storage';
import {
  guardApiRequest,
  parseJsonBodySafe,
  safeErrorJsonResponse,
  secureJsonResponse,
} from '@/lib/security/api-guard';

export type LeadStage = 'LEAD' | 'QUALIFIED' | 'CONFIRMED_ORDER' | 'PAID_ORDER' | 'ARCHIVED';
export type LeadChannel = 'FACEBOOK' | 'INSTAGRAM' | 'TIKTOK' | 'TELEGRAM' | 'WHATSAPP';

export interface LeadRecord {
  id: string;
  customerName: string;
  contactHandle: string;
  channel: LeadChannel;
  sourceCampaign: string;
  inquiryText: string;
  stage: LeadStage;
  confirmedRevenueUsd: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

const DATA_FILE = path.join(process.cwd(), 'data', 'crm-leads.json');

function loadLeads(): LeadRecord[] {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(raw) ? (raw as LeadRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLeads(leads: LeadRecord[]) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(leads, null, 2), 'utf8');
}

const createLeadSchema = z
  .object({
    customerName: z.string().trim().min(2).max(100),
    contactHandle: z.string().trim().min(2).max(120),
    channel: z.enum(['FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'TELEGRAM', 'WHATSAPP']),
    sourceCampaign: z.string().trim().min(2).max(140),
    inquiryText: z.string().trim().min(2).max(1000),
    notes: z.string().trim().max(500).default(''),
  })
  .strict();

const updateLeadSchema = z
  .object({
    id: z.string().trim().min(4).max(80),
    stage: z.enum(['LEAD', 'QUALIFIED', 'CONFIRMED_ORDER', 'PAID_ORDER', 'ARCHIVED']),
    confirmedRevenueUsd: z.number().min(0).max(1_000_000).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export async function GET(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: false });
  if (!guard.ok) return guard.response;

  const leads = loadLeads();
  const summary = {
    totalLeads: leads.length,
    qualifiedLeads: leads.filter((l) => l.stage === 'QUALIFIED' || l.stage === 'CONFIRMED_ORDER' || l.stage === 'PAID_ORDER').length,
    confirmedOrders: leads.filter((l) => l.stage === 'CONFIRMED_ORDER' || l.stage === 'PAID_ORDER').length,
    paidOrders: leads.filter((l) => l.stage === 'PAID_ORDER').length,
    confirmedRevenueUsd: Number(
      leads
        .filter((l) => l.stage === 'CONFIRMED_ORDER' || l.stage === 'PAID_ORDER')
        .reduce((acc, l) => acc + (l.confirmedRevenueUsd || 0), 0)
        .toFixed(2)
    ),
  };

  return secureJsonResponse(
    { success: true, summary, data: leads, requestId: guard.requestId },
    { status: 200 },
    guard.requestId
  );
}

export async function POST(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!parsed.ok) return parsed.response;

  const validation = createLeadSchema.safeParse(parsed.data);
  if (!validation.success) {
    return secureJsonResponse(
      { success: false, error: 'بيانات العميل المحتمل غير صالحة.', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  }

  try {
    const now = new Date().toISOString();
    const lead: LeadRecord = {
      id: `lead_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      ...validation.data,
      stage: 'LEAD',
      confirmedRevenueUsd: 0, // Never fabricate revenue before owner confirms order
      createdAt: now,
      updatedAt: now,
    };

    const leads = loadLeads();
    leads.unshift(lead);
    saveLeads(leads);

    await ContentStorage.recordAudit({
      action: 'CRM_LEAD_CREATED',
      entityType: 'Lead',
      entityId: lead.id,
      status: 'SUCCESS',
      metadata: { channel: lead.channel, campaign: lead.sourceCampaign, requestId: guard.requestId },
    });

    return secureJsonResponse(
      { success: true, data: lead, message: 'تم تسجيل العميل المحتمل وربطه بالحملة بنجاح.', requestId: guard.requestId },
      { status: 201 },
      guard.requestId
    );
  } catch (err) {
    return safeErrorJsonResponse(err, 'تعذر حفظ العميل المحتمل.', 500, guard.requestId);
  }
}

export async function PATCH(request: Request) {
  const guard = guardApiRequest(request, { requireAuth: true, requireCsrf: true });
  if (!guard.ok) return guard.response;

  const parsed = await parseJsonBodySafe(request, 16 * 1024, guard.requestId);
  if (!parsed.ok) return parsed.response;

  const validation = updateLeadSchema.safeParse(parsed.data);
  if (!validation.success) {
    return secureJsonResponse(
      { success: false, error: 'بيانات تحديث العميل غير صالحة.', requestId: guard.requestId },
      { status: 400 },
      guard.requestId
    );
  }

  const leads = loadLeads();
  const idx = leads.findIndex((l) => l.id === validation.data.id);
  if (idx === -1) {
    return secureJsonResponse(
      { success: false, error: 'العميل المحتمل غير موجود.', requestId: guard.requestId },
      { status: 404 },
      guard.requestId
    );
  }

  const existing = leads[idx];
  const canRecordRevenue =
    validation.data.stage === 'CONFIRMED_ORDER' || validation.data.stage === 'PAID_ORDER';

  leads[idx] = {
    ...existing,
    stage: validation.data.stage,
    confirmedRevenueUsd: canRecordRevenue
      ? (validation.data.confirmedRevenueUsd ?? existing.confirmedRevenueUsd)
      : 0,
    notes: validation.data.notes ?? existing.notes,
    updatedAt: new Date().toISOString(),
  };
  saveLeads(leads);

  return secureJsonResponse(
    { success: true, data: leads[idx], message: 'تم تحديث مرحلة العميل والمبيعات المؤكدة.', requestId: guard.requestId },
    { status: 200 },
    guard.requestId
  );
}
