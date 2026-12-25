import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { POST as trendPost } from '@/app/api/agent/trends/route';
import { POST as commentPost } from '@/app/api/agent/comments/route';
import { createSessionToken, OWNER_SESSION_COOKIE_NAME } from '@/lib/security/owner-auth';

describe('Free Autonomous Agent Stack (RSS Trends & Comments Auto-Reply)', () => {
  const prevOwner = process.env.OWNER_ACCESS_SECRET;

  beforeEach(() => {
    process.env.OWNER_ACCESS_SECRET = 'test-owner-secret-free-agent-2026';
  });

  afterEach(() => {
    if (prevOwner === undefined) delete process.env.OWNER_ACCESS_SECRET;
    else process.env.OWNER_ACCESS_SECRET = prevOwner;
  });

  function authHeaders() {
    const token = createSessionToken();
    return {
      'Content-Type': 'application/json',
      cookie: `${OWNER_SESSION_COOKIE_NAME}=${token}`,
      origin: 'http://localhost:3000',
    };
  }

  it('rejects unauthenticated trend conversion with 401', async () => {
    const req = new Request('http://localhost:3000/api/agent/trends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'عنوان اختبار' }),
    });
    const res = await trendPost(req);
    expect(res.status).toBe(401);
  });

  it('converts an RSS trend into a 3-platform post ready for approval', async () => {
    const req = new Request('http://localhost:3000/api/agent/trends', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        title: 'أدوات الذكاء الاصطناعي المجانية لإدارة الحسابات في 2026',
        source: 'Google News Arabic',
      }),
    });
    const res = await trendPost(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.platformVariants.length).toBe(3);
  });

  it('blocks auto-reply when comment contains Brand DNA forbidden words', async () => {
    const req = new Request('http://localhost:3000/api/agent/comments', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        platform: 'INSTAGRAM',
        commentText: 'هذا عرض مضمون 100% احتيال',
        forbiddenWords: ['احتيال'],
      }),
    });
    const res = await commentPost(req);
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.code).toBe('FORBIDDEN_CONTENT_DETECTED');
  });

  it('drafts a compliant Arabic auto-reply for valid comments', async () => {
    const req = new Request('http://localhost:3000/api/agent/comments', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        platform: 'FACEBOOK',
        commentText: 'كم سعر الخدمة وكيف أبدأ؟',
        authorName: 'أحمد',
        brandName: 'M.GH.AL',
        forbiddenWords: ['ممنوع'],
      }),
    });
    const res = await commentPost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.suggestedReply).toContain('أحمد');
    expect(body.suggestedReply).toContain('M.GH.AL');
  });
});
