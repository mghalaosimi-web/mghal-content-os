import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  OWNER_SESSION_COOKIE_NAME,
  clearRevokedSessions,
  createSessionToken,
} from '@/lib/security/owner-auth';
import { resetRateLimits } from '@/lib/security/rate-limit';
import { ContentStorage } from '@/modules/content/storage';
import { GET as getSession } from '@/app/api/auth/session/route';
import { POST as postLogin } from '@/app/api/auth/login/route';
import { POST as postLogout } from '@/app/api/auth/logout/route';
import { GET as getContent } from '@/app/api/content/route';
import {
  GET as getContentById,
  PATCH as patchContentById,
  DELETE as deleteContentById,
} from '@/app/api/content/[id]/route';
import {
  GET as getGenerateStatus,
  POST as postGenerate,
} from '@/app/api/content/generate/route';
import { POST as postPublish } from '@/app/api/publishing/publish/route';
import { GET as getAuditLogs } from '@/app/api/audit-logs/route';
import {
  GET as getSchedule,
  POST as postSchedule,
} from '@/app/api/agent/schedule/route';
import { POST as postChat } from '@/app/api/agent/chat/route';
import {
  GET as getMediaImages,
  POST as postMediaImage,
} from '@/app/api/media/image/route';
import {
  GET as getAccounts,
  POST as postAccounts,
  DELETE as deleteAccounts,
} from '@/app/api/platforms/accounts/route';

const TEST_SECRET = 'test-owner-secret-value-at-least-32-chars-long';

function makeRequest(
  url: string,
  options?: {
    method?: string;
    cookie?: string;
    origin?: string;
    contentType?: string;
    body?: string;
  }
): Request {
  const headers: Record<string, string> = {
    host: 'localhost:3000',
  };
  if (options?.cookie) headers.cookie = options.cookie;
  if (options?.origin) headers.origin = options.origin;
  if (options?.contentType) headers['content-type'] = options.contentType;

  return new Request(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body,
  });
}

describe('API Security Matrix — Auth, CSRF, Validation, Approval & Publish Safeguards', () => {
  const originalSecret = process.env.OWNER_ACCESS_SECRET;
  const originalFbId = process.env.FACEBOOK_PAGE_ID;
  const originalFbToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;

  beforeEach(() => {
    process.env.OWNER_ACCESS_SECRET = TEST_SECRET;
    clearRevokedSessions();
    resetRateLimits();
  });

  afterEach(() => {
    process.env.OWNER_ACCESS_SECRET = originalSecret;
    process.env.FACEBOOK_PAGE_ID = originalFbId;
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN = originalFbToken;
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated requests across all protected API routes with 401', async () => {
    const routes: Array<() => Promise<Response>> = [
      () => getContent(makeRequest('http://localhost:3000/api/content')),
      () =>
        getContentById(makeRequest('http://localhost:3000/api/content/item-1'), {
          params: Promise.resolve({ id: 'item-1' }),
        }),
      () =>
        patchContentById(
          makeRequest('http://localhost:3000/api/content/item-1', {
            method: 'PATCH',
            origin: 'http://localhost:3000',
            contentType: 'application/json',
            body: JSON.stringify({ status: 'APPROVED' }),
          }),
          { params: Promise.resolve({ id: 'item-1' }) }
        ),
      () =>
        deleteContentById(
          makeRequest('http://localhost:3000/api/content/item-1', {
            method: 'DELETE',
            origin: 'http://localhost:3000',
          }),
          { params: Promise.resolve({ id: 'item-1' }) }
        ),
      () => getGenerateStatus(makeRequest('http://localhost:3000/api/content/generate')),
      () =>
        postGenerate(
          makeRequest('http://localhost:3000/api/content/generate', {
            method: 'POST',
            origin: 'http://localhost:3000',
            contentType: 'application/json',
            body: JSON.stringify({ topic: 'اختبار' }),
          })
        ),
      () =>
        postPublish(
          makeRequest('http://localhost:3000/api/publishing/publish', {
            method: 'POST',
            origin: 'http://localhost:3000',
            contentType: 'application/json',
            body: JSON.stringify({ contentItemId: 'item-1', platform: 'FACEBOOK' }),
          })
        ),
      () => getAuditLogs(makeRequest('http://localhost:3000/api/audit-logs')),
      () => getSchedule(makeRequest('http://localhost:3000/api/agent/schedule')),
      () =>
        postSchedule(
          makeRequest('http://localhost:3000/api/agent/schedule', {
            method: 'POST',
            origin: 'http://localhost:3000',
            contentType: 'application/json',
            body: JSON.stringify({ action: 'TOGGLE_ENABLED', isEnabled: false }),
          })
        ),
      () =>
        postChat(
          makeRequest('http://localhost:3000/api/agent/chat', {
            method: 'POST',
            origin: 'http://localhost:3000',
            contentType: 'application/json',
            body: JSON.stringify({ message: 'مرحبا' }),
          })
        ),
      () => getMediaImages(makeRequest('http://localhost:3000/api/media/image')),
      () =>
        postMediaImage(
          makeRequest('http://localhost:3000/api/media/image', {
            method: 'POST',
            origin: 'http://localhost:3000',
            contentType: 'application/json',
            body: JSON.stringify({ title: 'عنوان تجريبي' }),
          })
        ),
      () => getAccounts(makeRequest('http://localhost:3000/api/platforms/accounts')),
      () =>
        postAccounts(
          makeRequest('http://localhost:3000/api/platforms/accounts', {
            method: 'POST',
            origin: 'http://localhost:3000',
            contentType: 'application/json',
            body: JSON.stringify({ platform: 'FACEBOOK', accessToken: 'fake' }),
          })
        ),
      () =>
        deleteAccounts(
          makeRequest('http://localhost:3000/api/platforms/accounts?platform=FACEBOOK', {
            method: 'DELETE',
            origin: 'http://localhost:3000',
          })
        ),
    ];

    for (const invoke of routes) {
      const res = await invoke();
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toContain('no-store');
      expect(res.headers.get('x-request-id')).toBeTruthy();
    }
  });

  it('supports login, session check, authenticated GET, and logout revocation', async () => {
    const loginRes = await postLogin(
      makeRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        origin: 'http://localhost:3000',
        contentType: 'application/json',
        body: JSON.stringify({ secret: TEST_SECRET }),
      })
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    expect(setCookie).toContain(`${OWNER_SESSION_COOKIE_NAME}=`);
    expect(setCookie).toContain('HttpOnly');

    const cookiePair = setCookie.split(';')[0]!;

    const sessionRes = await getSession(
      makeRequest('http://localhost:3000/api/auth/session', { cookie: cookiePair })
    );
    const sessionBody = await sessionRes.json();
    expect(sessionBody.authenticated).toBe(true);

    const contentRes = await getContent(
      makeRequest('http://localhost:3000/api/content', { cookie: cookiePair })
    );
    expect(contentRes.status).toBe(200);
    expect(contentRes.headers.get('cache-control')).toContain('no-store');

    const logoutRes = await postLogout(
      makeRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        origin: 'http://localhost:3000',
        cookie: cookiePair,
      })
    );
    expect(logoutRes.status).toBe(200);

    // Same cookie is now revoked
    const afterLogoutRes = await getContent(
      makeRequest('http://localhost:3000/api/content', { cookie: cookiePair })
    );
    expect(afterLogoutRes.status).toBe(401);
  });

  it('blocks CSRF cross-origin mutations, wrong Content-Type (415), and oversized bodies (413)', async () => {
    const token = createSessionToken();
    const cookie = `${OWNER_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const csrfRes = await postSchedule(
      makeRequest('http://localhost:3000/api/agent/schedule', {
        method: 'POST',
        cookie,
        origin: 'https://attacker.example',
        contentType: 'application/json',
        body: JSON.stringify({ action: 'TOGGLE_ENABLED', isEnabled: false }),
      })
    );
    expect(csrfRes.status).toBe(403);

    const wrongTypeRes = await postChat(
      makeRequest('http://localhost:3000/api/agent/chat', {
        method: 'POST',
        cookie,
        origin: 'http://localhost:3000',
        contentType: 'text/plain',
        body: 'hello',
      })
    );
    expect(wrongTypeRes.status).toBe(415);

    const oversizedRes = await postChat(
      makeRequest('http://localhost:3000/api/agent/chat', {
        method: 'POST',
        cookie,
        origin: 'http://localhost:3000',
        contentType: 'application/json',
        body: JSON.stringify({ message: 'a'.repeat(20_000) }),
      })
    );
    expect(oversizedRes.status).toBe(413);
  });

  it('enforces approval gate and prevents duplicate publishing on /api/publishing/publish', async () => {
    const token = createSessionToken();
    const cookie = `${OWNER_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;

    // Create an unapproved DRAFT item
    const draftItem = await ContentStorage.add({
      title: 'مسودة غير معتمدة للاختبار',
      topic: 'اختبار الاعتماد',
      brief: 'وصف',
      contentType: 'MOTIVATIONAL',
      status: 'DRAFT',
      language: 'ar',
      platformVariants: [
        {
          id: '',
          contentItemId: '',
          platform: 'FACEBOOK',
          caption: 'نص اختباري لفيسبوك',
          hashtags: ['#اختبار'],
          status: 'DRAFT',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    // 1. Unapproved item must be blocked with 409
    const unapprovedRes = await postPublish(
      makeRequest('http://localhost:3000/api/publishing/publish', {
        method: 'POST',
        cookie,
        origin: 'http://localhost:3000',
        contentType: 'application/json',
        body: JSON.stringify({ contentItemId: draftItem.id, platform: 'FACEBOOK' }),
      })
    );
    expect(unapprovedRes.status).toBe(409);
    const unapprovedBody = await unapprovedRes.json();
    expect(unapprovedBody.code).toBe('APPROVAL_REQUIRED');

    // 2. Approve the item, mock Meta Graph API fetch, and publish once
    await ContentStorage.updateStatus(draftItem.id, 'APPROVED');
    process.env.FACEBOOK_PAGE_ID = 'fake-page-id';
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN = 'EAAGfake_secret_token_never_leak_1234567890';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ id: 'fb_post_999', post_id: 'fb_page_999' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const publishRes = await postPublish(
      makeRequest('http://localhost:3000/api/publishing/publish', {
        method: 'POST',
        cookie,
        origin: 'http://localhost:3000',
        contentType: 'application/json',
        body: JSON.stringify({ contentItemId: draftItem.id, platform: 'FACEBOOK' }),
      })
    );
    expect(publishRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const publishText = await publishRes.text();
    expect(publishText).not.toContain('EAAGfake_secret_token_never_leak_1234567890');

    // 3. Second publish attempt for the same variant must be blocked with 409 ALREADY_PUBLISHED
    const dupRes = await postPublish(
      makeRequest('http://localhost:3000/api/publishing/publish', {
        method: 'POST',
        cookie,
        origin: 'http://localhost:3000',
        contentType: 'application/json',
        body: JSON.stringify({ contentItemId: draftItem.id, platform: 'FACEBOOK' }),
      })
    );
    expect(dupRes.status).toBe(409);
    const dupBody = await dupRes.json();
    expect(dupBody.code).toBe('ALREADY_PUBLISHED');
  });

  it('rejects path traversal in /api/media/image contentItemId', async () => {
    const token = createSessionToken();
    const cookie = `${OWNER_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const res = await postMediaImage(
      makeRequest('http://localhost:3000/api/media/image', {
        method: 'POST',
        cookie,
        origin: 'http://localhost:3000',
        contentType: 'application/json',
        body: JSON.stringify({
          contentItemId: '../../../tmp/pwn',
          title: 'عنوان اختباري آمن',
        }),
      })
    );
    expect(res.status).toBe(400);
  });
});
