import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  OWNER_SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  clearRevokedSessions,
  createSessionToken,
  isOwnerAuthConfigured,
  revokeSessionToken,
  verifyOwnerSecret,
  verifySessionToken,
} from '@/lib/security/owner-auth';
import { verifyCsrfOrigin } from '@/lib/security/api-guard';
import { checkRateLimit, resetRateLimits } from '@/lib/security/rate-limit';
import { decryptSecret, encryptSecret, isEncryptedValue } from '@/lib/security/crypto';
import { redactText, redactUnknown } from '@/lib/security/redaction';
import {
  resolveSafePathInsideDir,
  sanitizeFileIdentifier,
  sanitizeReturnPath,
  validatePublicMediaUrl,
} from '@/lib/security/url-guard';

describe('Security Core — Auth, CSRF, Rate Limit, Crypto, Redaction, URL/Path Guard', () => {
  const originalSecret = process.env.OWNER_ACCESS_SECRET;
  const originalEncKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.OWNER_ACCESS_SECRET = 'test-owner-secret-value-at-least-32-chars-long';
    process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    clearRevokedSessions();
    resetRateLimits();
  });

  afterEach(() => {
    process.env.OWNER_ACCESS_SECRET = originalSecret;
    process.env.ENCRYPTION_KEY = originalEncKey;
    clearRevokedSessions();
    resetRateLimits();
  });

  it('validates owner secret with constant-time comparison and rejects missing/short secrets', () => {
    expect(isOwnerAuthConfigured()).toBe(true);
    expect(verifyOwnerSecret('test-owner-secret-value-at-least-32-chars-long')).toBe(true);
    expect(verifyOwnerSecret('wrong-secret')).toBe(false);

    process.env.OWNER_ACCESS_SECRET = 'short';
    expect(isOwnerAuthConfigured()).toBe(false);
    expect(verifyOwnerSecret('short')).toBe(false);
  });

  it('creates, verifies, expires, and revokes signed session tokens without embedding raw secret', () => {
    const now = 1_766_620_800_000;
    const token = createSessionToken(now, 3600);
    expect(token).not.toContain(process.env.OWNER_ACCESS_SECRET);

    const valid = verifySessionToken(token, now + 1000);
    expect(valid.valid).toBe(true);

    // Tampered token rejected
    const tampered = `${token.slice(0, -4)}XXXX`;
    expect(verifySessionToken(tampered, now + 1000).valid).toBe(false);

    // Expired token rejected
    const expired = verifySessionToken(token, now + 3601 * 1000);
    expect(expired.valid).toBe(false);

    // Revoked token rejected
    revokeSessionToken(token, now + 1000);
    const revoked = verifySessionToken(token, now + 2000);
    expect(revoked.valid).toBe(false);
  });

  it('sets HttpOnly and SameSite=Lax cookie headers and clears on logout', () => {
    const cookie = buildSessionCookieHeader('v1.1.2.n.sig', 3600);
    expect(cookie).toContain(`${OWNER_SESSION_COOKIE_NAME}=`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');

    const cleared = buildClearSessionCookieHeader();
    expect(cleared).toContain('Max-Age=0');
    expect(cleared).toContain('HttpOnly');
  });

  it('enforces CSRF Origin and Sec-Fetch-Site checks', () => {
    const sameOriginReq = new Request('http://localhost:3000/api/content', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(verifyCsrfOrigin(sameOriginReq).ok).toBe(true);

    const crossOriginReq = new Request('http://localhost:3000/api/content', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: 'https://evil.example.com',
      },
    });
    expect(verifyCsrfOrigin(crossOriginReq).ok).toBe(false);

    const crossSiteFetchReq = new Request('http://localhost:3000/api/content', {
      method: 'POST',
      headers: {
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'cross-site',
      },
    });
    expect(verifyCsrfOrigin(crossSiteFetchReq).ok).toBe(false);

    const missingOriginReq = new Request('http://localhost:3000/api/content', {
      method: 'POST',
      headers: { host: 'localhost:3000' },
    });
    expect(verifyCsrfOrigin(missingOriginReq).ok).toBe(false);
  });

  it('enforces sliding-window rate limits', () => {
    const now = 100_000;
    expect(checkRateLimit('ip:1', 2, 60_000, now).allowed).toBe(true);
    expect(checkRateLimit('ip:1', 2, 60_000, now + 1000).allowed).toBe(true);
    const blocked = checkRateLimit('ip:1', 2, 60_000, now + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Allowed again after window expires
    expect(checkRateLimit('ip:1', 2, 60_000, now + 61_000).allowed).toBe(true);
  });

  it('encrypts and decrypts credentials with AES-256-GCM and supports legacy plaintext read', () => {
    const fakeToken = 'fake-meta-token-1234567890';
    const cipher1 = encryptSecret(fakeToken);
    const cipher2 = encryptSecret(fakeToken);

    expect(isEncryptedValue(cipher1)).toBe(true);
    expect(cipher1).not.toContain(fakeToken);
    // Unique IV per encryption
    expect(cipher1).not.toBe(cipher2);
    expect(decryptSecret(cipher1)).toBe(fakeToken);
    expect(decryptSecret(cipher2)).toBe(fakeToken);

    // Backwards compatibility for legacy plaintext
    expect(decryptSecret('legacy-plain-token')).toBe('legacy-plain-token');
  });

  it('redacts tokens, connection strings, and sensitive object fields', () => {
    const raw =
      'Failed fetch https://graph.facebook.com/me?access_token=EAAG123456789012345678901234 and postgresql://user:supersecret@db.neon.tech/app';
    const redacted = redactText(raw);
    expect(redacted).not.toContain('EAAG123456789012345678901234');
    expect(redacted).not.toContain('supersecret');
    expect(redacted).toContain('[REDACTED]');

    const obj = redactUnknown({
      platform: 'FACEBOOK',
      accessToken: 'fake-secret',
      nested: { authorization: 'Bearer abc.def.ghi' },
    }) as Record<string, unknown>;
    expect(obj.accessToken).toBe('[REDACTED]');
    expect((obj.nested as Record<string, unknown>).authorization).toBe('[REDACTED]');
  });

  it('blocks SSRF URLs, path traversal, and open redirects', () => {
    expect(validatePublicMediaUrl('https://cdn.example.com/post.png').valid).toBe(true);
    expect(validatePublicMediaUrl('http://cdn.example.com/post.png').valid).toBe(false);
    expect(validatePublicMediaUrl('https://localhost/secret').valid).toBe(false);
    expect(validatePublicMediaUrl('https://127.0.0.1/secret').valid).toBe(false);
    expect(validatePublicMediaUrl('https://169.254.169.254/latest/meta-data/').valid).toBe(false);
    expect(validatePublicMediaUrl('https://10.0.0.5/internal').valid).toBe(false);
    expect(validatePublicMediaUrl('https://192.168.1.10/img.png').valid).toBe(false);
    expect(validatePublicMediaUrl('https://[::1]/img.png').valid).toBe(false);

    expect(resolveSafePathInsideDir('/app/public', 'generated/images/ok.png')).toBe(
      '/app/public/generated/images/ok.png'
    );
    expect(resolveSafePathInsideDir('/app/public', '../../etc/passwd')).toBeNull();
    expect(sanitizeFileIdentifier('item-123_abc')).toBe('item-123_abc');
    expect(sanitizeFileIdentifier('../evil')).toBeNull();

    expect(sanitizeReturnPath('/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnPath('//evil.com')).toBe('/');
    expect(sanitizeReturnPath('https://evil.com')).toBe('/');
  });
});
