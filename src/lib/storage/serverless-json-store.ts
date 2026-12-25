import fs from 'node:fs';
import path from 'node:path';

/**
 * Serverless-safe JSON storage helper:
 * - On Vercel / read-only container filesystems, writes to /tmp/mghal-data instead of process.cwd()/data
 *   so it NEVER crashes with EROFS.
 * - Locally / Docker / VPS, persists in <cwd>/data/<filename>.
 */
export function resolveWritableDataFile(filename: string): string {
  const isServerlessReadOnly =
    Boolean(process.env.VERCEL) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
    Boolean(process.env.NETLIFY);
  const baseDir = isServerlessReadOnly
    ? path.join('/tmp', 'mghal-data')
    : path.join(process.cwd(), 'data');
  return path.join(baseDir, filename);
}

export function readJsonFileSafe<T>(filename: string, fallback: T): T {
  try {
    const filePath = resolveWritableDataFile(filename);
    if (!fs.existsSync(filePath)) return fallback;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export function writeJsonFileSafe<T>(filename: string, data: T): boolean {
  try {
    const filePath = resolveWritableDataFile(filename);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

export function removeJsonFileSafe(filename: string): boolean {
  try {
    const filePath = resolveWritableDataFile(filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
}
