import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GET as healthGet } from '@/app/api/health/route';
import { GET as cronGet } from '@/app/api/cron/publish/route';
import { POST as reelPost } from '@/app/api/media/reel/route';
import { createSessionToken, OWNER_SESSION_COOKIE_NAME } from '@/lib/security/owner-auth';

describe('Production Health, Cloud Cron & Python Reel Bridge', () => {
  const prevCron = process.env.CRON_SECRET;
  const prevOwner = process.env.OWNER_ACCESS_SECRET;
  const prevWorker = process.env.PYTHON_MEDIA_WORKER_URL;

  beforeEach(() => {
    process.env.OWNER_ACCESS_SECRET = 'test-owner-secret-for-prod-readiness-99';
    process.env.CRON_SECRET = 'test-cron-secret-token-xyz';
    delete process.env.PYTHON_MEDIA_WORKER_URL;
  });

  afterEach(() => {
    if (prevCron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prevCron;
    if (prevOwner === undefined) delete process.env.OWNER_ACCESS_SECRET;
    else process.env.OWNER_ACCESS_SECRET = prevOwner;
    if (prevWorker === undefined) delete process.env.PYTHON_MEDIA_WORKER_URL;
    else process.env.PYTHON_MEDIA_WORKER_URL = prevWorker;
  });

  it('returns production health status with supported platforms and zero secrets', async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.timezone).toBe('Asia/Aden');
    expect(body.capabilities.supportedPlatforms).toEqual(['FACEBOOK', 'INSTAGRAM', 'TIKTOK']);
    expect(JSON.stringify(body)).not.toContain('test-owner-secret');
    expect(JSON.stringify(body)).not.toContain('test-cron-secret');
  });

  it('rejects unauthorized cron trigger with 401', async () => {
    const req = new Request('http://localhost:3000/api/cron/publish');
    const res = await cronGet(req);
    expect(res.status).toBe(401);
  });

  it('returns 503 with clear guidance when Python Media Worker URL is not yet configured', async () => {
    const token = createSessionToken();
    const req = new Request('http://localhost:3000/api/media/reel', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie: `${OWNER_SESSION_COOKIE_NAME}=${token}`,
        origin: 'http://localhost:3000',
      },
      body: JSON.stringify({
        title: 'قاعدة الإنجاز التنفيذي',
        script: 'ابدأ يومك بأهم مهمة واحدة قبل فتح أي إشعارات أو تشتيت رقمي.',
      }),
    });
    const res = await reelPost(req);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.code).toBe('PYTHON_WORKER_NOT_CONFIGURED');
  });
});
