import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { GET } from '@/app/api/system/env-status/route';
import { createSessionToken, OWNER_SESSION_COOKIE_NAME } from '@/lib/security/owner-auth';

describe('/api/system/env-status security & adaptive key detection', () => {
  const originalSecret = process.env.OWNER_ACCESS_SECRET;
  const originalGemini = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.OWNER_ACCESS_SECRET = 'test-owner-secret-12345678';
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.OWNER_ACCESS_SECRET;
    else process.env.OWNER_ACCESS_SECRET = originalSecret;
    if (originalGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGemini;
  });

  it('rejects unauthenticated requests with 401', async () => {
    const req = new Request('http://localhost:3000/api/system/env-status', { method: 'GET' });
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it('returns key configuration status without exposing any secret value', async () => {
    process.env.GEMINI_API_KEY = 'AIzaSySUPER_SECRET_SHOULD_NEVER_LEAK';
    const token = createSessionToken();
    const req = new Request('http://localhost:3000/api/system/env-status', {
      method: 'GET',
      headers: { cookie: `${OWNER_SESSION_COOKIE_NAME}=${token}` },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const raw = await res.text();
    expect(raw).not.toContain('SUPER_SECRET_SHOULD_NEVER_LEAK');
    expect(raw).not.toContain('test-owner-secret-12345678');

    const json = JSON.parse(raw);
    expect(json.success).toBe(true);
    const geminiRow = json.keys.find((k: { key: string }) => k.key === 'GEMINI_API_KEY');
    expect(geminiRow?.configured).toBe(true);
  });
});
