import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { POST as captureCampaignLead } from '@/app/api/campaigns/lead/route';

describe('Final Production Hardening: Admin Auth Gate & Public Campaign QR Attribution', () => {
  it('enforces OwnerAuthGate protection on /admin console', () => {
    const adminPath = path.join(process.cwd(), 'src/app/admin/page.tsx');
    const source = fs.readFileSync(adminPath, 'utf-8');
    expect(source).toContain('OwnerAuthGate');
    expect(source).toContain('/api/auth/session');
  });

  it('records a verified LEAD with zero fake revenue from /api/campaigns/lead', async () => {
    const req = new Request('http://localhost/api/campaigns/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.41' },
      body: JSON.stringify({
        campaignSlug: 'winter-oud-2026',
        channel: 'WHATSAPP',
        customerName: 'سالم العتيبي',
      }),
    });
    const res = await captureCampaignLead(req);
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.success).toBe(true);
    expect(json.data.stage).toBe('LEAD');
    expect(json.data.confirmedRevenueUsd).toBe(0);
    expect(json.data.sourceCampaign).toBe('winter-oud-2026');
  });

  it('rejects invalid campaign slugs and unknown fields strictly', async () => {
    const req = new Request('http://localhost/api/campaigns/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.42' },
      body: JSON.stringify({
        campaignSlug: '../bad/slug',
        channel: 'TELEGRAM',
        confirmedRevenueUsd: 9999,
      }),
    });
    const res = await captureCampaignLead(req);
    expect(res.status).toBe(400);
  });
});
