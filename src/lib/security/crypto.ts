import crypto from 'node:crypto';

const CIPHERTEXT_PREFIX = 'v1:';
const IV_BYTES = 12;

function getEncryptionKeyBuffer(): Buffer | null {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (!raw || raw.length < 16) {
    return null;
  }
  // Support 64-char hex (32 bytes) directly, otherwise derive deterministic 32-byte key via SHA-256
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export function isEncryptionConfigured(): boolean {
  return getEncryptionKeyBuffer() !== null;
}

export function isEncryptedValue(value: string): boolean {
  return value.startsWith(CIPHERTEXT_PREFIX) && value.split(':').length === 4;
}

/**
 * Encrypts a secret using AES-256-GCM with a unique random 96-bit IV.
 * Output format: v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>
 */
export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKeyBuffer();
  if (!key) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('ENCRYPTION_KEY is required in production to persist credentials securely.');
    }
    return plaintext;
  }

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${CIPHERTEXT_PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts a versioned AES-256-GCM ciphertext.
 * Preserves backwards compatibility with legacy unencrypted entries so existing credentials are not lost.
 */
export function decryptSecret(storedValue: string): string {
  if (!isEncryptedValue(storedValue)) {
    return storedValue;
  }

  const key = getEncryptionKeyBuffer();
  if (!key) {
    throw new Error('ENCRYPTION_KEY is required to decrypt stored credentials.');
  }

  const parts = storedValue.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Unsupported encrypted credential format.');
  }

  const iv = Buffer.from(parts[1]!, 'base64');
  const authTag = Buffer.from(parts[2]!, 'base64');
  const ciphertext = Buffer.from(parts[3]!, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
