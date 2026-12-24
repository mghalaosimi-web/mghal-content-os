/**
 * Secret redaction utilities for logs, audit events, and sanitized API errors.
 */

const SECRET_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /(access_token=)[^&\s"']+/gi, replacement: '$1[REDACTED]' },
  { pattern: /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, replacement: '$1[REDACTED]' },
  { pattern: /(AIza[0-9A-Za-z_-]{20,})/g, replacement: '[REDACTED_GEMINI_KEY]' },
  { pattern: /(EAAG|EAA[A-Za-z0-9]{20,})/g, replacement: '[REDACTED_META_TOKEN]' },
  { pattern: /(act\.[A-Za-z0-9._-]{16,})/gi, replacement: '[REDACTED_TIKTOK_TOKEN]' },
  { pattern: /(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, replacement: '$1[REDACTED]$2' },
  { pattern: /(mghal_owner_session=)[^;\s]+/gi, replacement: '$1[REDACTED]' },
];

const SENSITIVE_KEY_PATTERN =
  /token|secret|password|authorization|cookie|apikey|api_key|credential|database_url|encryption_key/i;

export function redactText(input: string): string {
  let output = input;
  for (const { pattern, replacement } of SECRET_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

export function redactUnknown(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return '[TRUNCATED]';
  }
  if (typeof value === 'string') {
    return redactText(value);
  }
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactUnknown(item, depth + 1));
  }

  const record = value as Record<string, unknown>;
  const sanitized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = redactUnknown(val, depth + 1);
    }
  }
  return sanitized;
}

export function sanitizeErrorMessage(error: unknown, fallback = 'حدث خطأ داخلي في الخادم.'): string {
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    return fallback;
  }
  if (error instanceof Error) {
    const clean = redactText(error.message).split('\n')[0]?.trim();
    return clean || fallback;
  }
  if (typeof error === 'string') {
    const clean = redactText(error).split('\n')[0]?.trim();
    return clean || fallback;
  }
  return fallback;
}
