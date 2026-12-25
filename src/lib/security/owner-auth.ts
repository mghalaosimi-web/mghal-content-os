import crypto from 'node:crypto';

export const OWNER_SESSION_COOKIE_NAME = 'mghal_owner_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const MIN_SECRET_LENGTH = 16;

// Bounded in-memory revocation set for logged-out session nonces (per-instance in serverless)
const revokedNonces = new Map<string, number>();
const MAX_REVOKED = 1000;

export function getOwnerAccessSecret(): string | null {
  const raw = process.env.OWNER_ACCESS_SECRET?.trim();
  if (!raw || raw.length < MIN_SECRET_LENGTH || raw.startsWith('your-')) {
    return null;
  }
  return raw;
}

export function isOwnerAuthConfigured(): boolean {
  return getOwnerAccessSecret() !== null;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Constant-time comparison of two arbitrary-length strings via SHA-256 digests.
 */
export function constantTimeStringEqual(a: string, b: string): boolean {
  const digestA = sha256Buffer(a);
  const digestB = sha256Buffer(b);
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Verifies the owner-submitted access secret against OWNER_ACCESS_SECRET.
 */
export function verifyOwnerSecret(candidate: string): boolean {
  const configured = getOwnerAccessSecret();
  if (!configured || !candidate) {
    return false;
  }
  return constantTimeStringEqual(candidate.trim(), configured);
}

function deriveSigningKey(secret: string): Buffer {
  return crypto.createHmac('sha256', secret).update('mghal-content-studio:session-v1').digest();
}

function signPayload(payload: string, secret: string): string {
  const key = deriveSigningKey(secret);
  return crypto.createHmac('sha256', key).update(payload, 'utf8').digest('base64url');
}

export interface SessionTokenPayload {
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

/**
 * Creates a signed session token (never embeds the raw owner secret).
 */
export function createSessionToken(nowMs = Date.now(), ttlSeconds = SESSION_TTL_SECONDS): string {
  const secret = getOwnerAccessSecret();
  if (!secret) {
    throw new Error('OWNER_ACCESS_SECRET is not configured.');
  }
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + ttlSeconds;
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload = `v1.${iat}.${exp}.${nonce}`;
  const sig = signPayload(payload, secret);
  return `${payload}.${sig}`;
}

/**
 * Verifies a signed session token, checking signature, expiration, and revocation.
 */
export function verifySessionToken(
  token: string | undefined | null,
  nowMs = Date.now()
): { valid: true; payload: SessionTokenPayload } | { valid: false; reason: string } {
  const secret = getOwnerAccessSecret();
  if (!secret) {
    return { valid: false, reason: 'AUTH_NOT_CONFIGURED' };
  }
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'MISSING_TOKEN' };
  }

  const parts = token.split('.');
  if (parts.length !== 5 || parts[0] !== 'v1') {
    return { valid: false, reason: 'MALFORMED_TOKEN' };
  }

  const [version, iatStr, expStr, nonce, providedSig] = parts as [
    string,
    string,
    string,
    string,
    string,
  ];
  const iat = Number(iatStr);
  const exp = Number(expStr);
  if (!Number.isInteger(iat) || !Number.isInteger(exp) || !nonce || !providedSig) {
    return { valid: false, reason: 'MALFORMED_TOKEN' };
  }

  const payload = `${version}.${iatStr}.${expStr}.${nonce}`;
  const expectedSig = signPayload(payload, secret);
  if (!constantTimeStringEqual(providedSig, expectedSig)) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (exp <= nowSec) {
    return { valid: false, reason: 'TOKEN_EXPIRED' };
  }

  const revokedExp = revokedNonces.get(nonce);
  if (revokedExp !== undefined) {
    return { valid: false, reason: 'TOKEN_REVOKED' };
  }

  return {
    valid: true,
    payload: {
      issuedAt: iat,
      expiresAt: exp,
      nonce,
    },
  };
}

/**
 * Revokes a session token in memory so subsequent requests with the same cookie are rejected.
 */
export function revokeSessionToken(token: string | undefined | null, nowMs = Date.now()): void {
  if (!token) return;
  const parts = token.split('.');
  if (parts.length !== 5 || parts[0] !== 'v1') return;
  const exp = Number(parts[2]);
  const nonce = parts[3];
  if (!nonce || !Number.isInteger(exp)) return;

  const nowSec = Math.floor(nowMs / 1000);
  if (revokedNonces.size >= MAX_REVOKED) {
    for (const [k, v] of revokedNonces.entries()) {
      if (v <= nowSec) {
        revokedNonces.delete(k);
      }
    }
  }
  revokedNonces.set(nonce, exp);
}

export function clearRevokedSessions(): void {
  revokedNonces.clear();
}

/**
 * Parses a named cookie from a raw Cookie header.
 */
export function getCookieFromRequest(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookieHeader(token: string, maxAgeSeconds = SESSION_TTL_SECONDS): string {
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${OWNER_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProd) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(): string {
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${OWNER_SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProd) {
    parts.push('Secure');
  }
  return parts.join('; ');
}
