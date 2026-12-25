import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GET as tgGet } from '@/app/api/channels/telegram/route';
import { POST as waPost } from '@/app/api/channels/whatsapp/route';
import { GET as leadsGet, POST as leadsPost, PATCH as leadsPatch } from '@/app/api/crm/leads/route';
import { GET as brainGet, PUT as brainPut } from '@/app/api/brand/profile/route';
import { createSessionToken, OWNER_SESSION_COOKIE_NAME } from '@/lib/security/owner-auth';

describe('V2 Content & Commerce OS (Telegram, WhatsApp Cloud, CRM Leads & Arabic Business Brain)', () => {
  const prevSecret = process.env.OWNER_ACCESS_SECRET;

  beforeEach(() => {
    process.env.OWNER_ACCESS_SECRET = 'test-owner-secret-v2-commerce-2026';
  });

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.OWNER_ACCESS_SECRET;
    else process.env.OWNER_ACCESS_SECRET = prevSecret;
  });

  function authHeaders() {
    const token = createSessionToken();
    return {
      'Content-Type': 'application/json',
      cookie: `${OWNER_SESSION_COOKIE_NAME}=${token}`,
      origin: 'http://localhost:3000',
    };
  }

  it('rejects unauthenticated Telegram channel status with 401', async () => {
    const res = await tgGet(new Request('http://localhost:3000/api/channels/telegram'));
    expect(res.status).toBe(401);
  });

  it('calculates transparent WhatsApp Cloud API costs (24h service free vs marketing paid)', async () => {
    const freeRes = await waPost(
      new Request('http://localhost:3000/api/channels/whatsapp', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'estimate', recipientCount: 100, category: 'SERVICE_24H', market: 'YEMEN' }),
      })
    );
    expect(freeRes.status).toBe(200);
    const freeBody = await freeRes.json();
    expect(freeBody.estimate.estimatedTotalUsd).toBe(0);
    expect(freeBody.estimate.requiresOptIn).toBe(false);

    const paidRes = await waPost(
      new Request('http://localhost:3000/api/channels/whatsapp', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'estimate', recipientCount: 100, category: 'MARKETING', market: 'SAUDI' }),
      })
    );
    expect(paidRes.status).toBe(200);
    const paidBody = await paidRes.json();
    expect(paidBody.estimate.estimatedTotalUsd).toBeGreaterThan(0);
    expect(paidBody.estimate.requiresOptIn).toBe(true);
  });

  it('tracks Content-to-Revenue lead lifecycle without fabricating revenue prior to confirmation', async () => {
    const createRes = await leadsPost(
      new Request('http://localhost:3000/api/crm/leads', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          customerName: 'سالم العدني',
          contactHandle: '+967770000000',
          channel: 'WHATSAPP',
          sourceCampaign: 'حملة ريلز الافتتاح',
          inquiryText: 'أرغب بالاشتراك في باقة الأعمال',
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.data.stage).toBe('LEAD');
    expect(created.data.confirmedRevenueUsd).toBe(0);

    const patchRes = await leadsPatch(
      new Request('http://localhost:3000/api/crm/leads', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          id: created.data.id,
          stage: 'PAID_ORDER',
          confirmedRevenueUsd: 129,
        }),
      })
    );
    expect(patchRes.status).toBe(200);
    const updated = await patchRes.json();
    expect(updated.data.stage).toBe('PAID_ORDER');
    expect(updated.data.confirmedRevenueUsd).toBe(129);

    const listRes = await leadsGet(
      new Request('http://localhost:3000/api/crm/leads', { headers: authHeaders() })
    );
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.summary.confirmedRevenueUsd).toBeGreaterThanOrEqual(129);
  });

  it('saves and retrieves Arabic Business Brain profile with dialect and verified pricing', async () => {
    const putRes = await brainPut(
      new Request('http://localhost:3000/api/brand/profile', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          businessName: 'متجر عدن الذكي',
          sector: 'إلكترونيات',
          city: 'عدن',
          dialect: 'YEMENI',
          tone: 'ودود ومهني',
          verifiedProductsCatalog: 'سماعة ذكية 25$ | ساعة ذكية 40$',
          deliveryAndReturnPolicy: 'توصيل خلال 24 ساعة داخل عدن',
          faqKnowledge: 'الدفع عند الاستلام متاح',
          forbiddenWords: ['احتيال', 'مضمون 100%'],
        }),
      })
    );
    expect(putRes.status).toBe(200);

    const getRes = await brainGet(
      new Request('http://localhost:3000/api/brand/profile', { headers: authHeaders() })
    );
    expect(getRes.status).toBe(200);
    const body = await getRes.json();
    expect(body.data.dialect).toBe('YEMENI');
    expect(body.data.businessName).toBe('متجر عدن الذكي');
  });
});
