import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GET as oauthStartGet } from '@/app/api/platforms/oauth/[platform]/route';
import { POST as videoPost, GET as videoGet } from '@/app/api/media/video/route';
import { createSessionToken, OWNER_SESSION_COOKIE_NAME } from '@/lib/security/owner-auth';

describe('1-Click OAuth & Video Studio API Security', () => {
  const prevSecret = process.env.OWNER_ACCESS_SECRET;
  const prevMetaId = process.env.META_APP_ID;
  const prevMetaSecret = process.env.META_APP_SECRET;

  beforeEach(() => {
    process.env.OWNER_ACCESS_SECRET = 'test-owner-secret-for-oauth-video-12345';
  });

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.OWNER_ACCESS_SECRET;
    else process.env.OWNER_ACCESS_SECRET = prevSecret;
    if (prevMetaId === undefined) delete process.env.META_APP_ID;
    else process.env.META_APP_ID = prevMetaId;
    if (prevMetaSecret === undefined) delete process.env.META_APP_SECRET;
    else process.env.META_APP_SECRET = prevMetaSecret;
  });

  function authHeaders() {
    const token = createSessionToken();
    return {
      cookie: `${OWNER_SESSION_COOKIE_NAME}=${token}`,
      origin: 'http://localhost:3000',
    };
  }

  it('rejects unauthenticated OAuth start requests with 401', async () => {
    const req = new Request('http://localhost:3000/api/platforms/oauth/instagram?mode=json');
    const res = await oauthStartGet(req, { params: Promise.resolve({ platform: 'instagram' }) });
    expect(res.status).toBe(401);
  });

  it('strictly blocks WHATSAPP in OAuth start route with 400', async () => {
    const req = new Request('http://localhost:3000/api/platforms/oauth/whatsapp?mode=json', {
      headers: authHeaders(),
    });
    const res = await oauthStartGet(req, { params: Promise.resolve({ platform: 'whatsapp' }) });
    expect(res.status).toBe(400);
  });

  it('returns official Meta consent URL and sets HttpOnly state cookie when META_APP_ID/SECRET are set', async () => {
    process.env.META_APP_ID = '1234567890';
    process.env.META_APP_SECRET = 'meta-app-secret-test';
    const req = new Request('http://localhost:3000/api/platforms/oauth/instagram?mode=json', {
      headers: authHeaders(),
    });
    const res = await oauthStartGet(req, { params: Promise.resolve({ platform: 'instagram' }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.authorizeUrl).toContain('https://www.facebook.com/v21.0/dialog/oauth');
    expect(body.authorizeUrl).toContain('instagram_content_publish');
    expect(res.headers.get('set-cookie')).toContain('mghal_oauth_state=');
  });

  it('rejects unauthenticated video listing with 401', async () => {
    const req = new Request('http://localhost:3000/api/media/video');
    const res = await videoGet(req);
    expect(res.status).toBe(401);
  });

  it('rejects non-video file uploads with 400', async () => {
    const form = new FormData();
    form.append('file', new File(['not a video'], 'evil.txt', { type: 'text/plain' }));
    const req = new Request('http://localhost:3000/api/media/video', {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    });
    const res = await videoPost(req);
    expect(res.status).toBe(400);
  });

  it('uploads MP4 video and auto-prepares a multi-platform post', async () => {
    const form = new FormData();
    const fakeMp4 = new File([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], 'reel-demo.mp4', {
      type: 'video/mp4',
    });
    form.append('file', fakeMp4);
    form.append('title', 'فيديو اختبار تنفيذي');
    form.append('platform', 'TIKTOK');
    form.append('autoPrepare', 'true');

    const req = new Request('http://localhost:3000/api/media/video', {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    });
    const res = await videoPost(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.mediaUrl).toMatch(/^\/generated\/videos\/vid_.*\.mp4$/);
    expect(body.data.contentItem).toBeTruthy();
    expect(body.data.contentItem.platformVariants.length).toBe(3);
  });
});
