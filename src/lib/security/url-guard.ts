import path from 'node:path';
import net from 'node:net';

/**
 * Validates that a resolved filesystem path remains strictly inside baseDir.
 * Prevents path traversal via `../`, null bytes, or absolute overrides.
 */
export function resolveSafePathInsideDir(baseDir: string, unsafeRelativePath: string): string | null {
  if (!unsafeRelativePath || unsafeRelativePath.includes('\0')) {
    return null;
  }

  const normalizedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(normalizedBase, unsafeRelativePath);

  if (resolvedTarget === normalizedBase) {
    return null;
  }

  const baseWithSep = normalizedBase.endsWith(path.sep)
    ? normalizedBase
    : `${normalizedBase}${path.sep}`;

  if (!resolvedTarget.startsWith(baseWithSep)) {
    return null;
  }

  return resolvedTarget;
}

/**
 * Sanitizes a user-supplied filename segment to prevent path traversal or special chars.
 */
export function sanitizeFileIdentifier(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts as [number, number, number, number];
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast/reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateIpv4(mapped);
    }
  }
  return false;
}

/**
 * Validates that an external media URL is safe against SSRF:
 * - Only HTTPS (or HTTP only when explicitly allowed in non-production)
 * - Blocks localhost, loopback, link-local, metadata IPs, private RFC1918/ULA ranges, and embedded credentials.
 */
export function validatePublicMediaUrl(
  rawUrl: string,
  options?: { allowHttp?: boolean }
): { valid: true; url: string } | { valid: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'رابط الوسائط غير صالح.' };
  }

  const allowHttp = options?.allowHttp ?? false;
  if (parsed.protocol !== 'https:' && !(allowHttp && parsed.protocol === 'http:')) {
    return { valid: false, reason: 'يجب أن يستخدم رابط الوسائط بروتوكول HTTPS الآمن.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'لا يُسمح بتضمين بيانات اعتماد داخل رابط الوسائط.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    return { valid: false, reason: 'لا يُسمح بعناوين محلية أو داخلية في رابط الوسائط.' };
  }

  const ipVersion = net.isIP(hostname);
  if (ipVersion === 4 && isPrivateIpv4(hostname)) {
    return { valid: false, reason: 'لا يُسمح بعناوين IP خاصة أو داخلية في رابط الوسائط.' };
  }
  if (ipVersion === 6 && isPrivateIpv6(hostname)) {
    return { valid: false, reason: 'لا يُسمح بعناوين IPv6 خاصة أو داخلية في رابط الوسائط.' };
  }

  return { valid: true, url: parsed.toString() };
}

/**
 * Validates same-origin relative redirect paths to prevent open redirects.
 */
export function sanitizeReturnPath(rawPath: string | null | undefined, fallback = '/'): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}
