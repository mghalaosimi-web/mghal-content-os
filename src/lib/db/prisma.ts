import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

export type StorageAdapterMode = 'POSTGRES' | 'LOCAL_JSON';

export class StorageUnavailableError extends Error {
  readonly code = 'STORAGE_UNAVAILABLE';

  constructor(message = 'قاعدة البيانات غير متاحة حالياً. تعذر إتمام العملية بأمان.') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/mghal_content_os?schema=public';

export const pool = new Pool({
  connectionString,
  connectionTimeoutMillis: 1500,
});

// Suppress unhandled error events when PostgreSQL server is offline
pool.on('error', () => {
  // Silent handler for background pool connection drops
});

const adapter = new PrismaPg(pool);

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  isDbAvailable: boolean | undefined;
  dbCheckedAt: number | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.DEBUG_PRISMA === 'true' ? ['error', 'warn'] : [],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

const CHECK_INTERVAL_MS = 60000;

export function isProductionRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    env.NODE_ENV === 'production' &&
    env.NEXT_PHASE !== 'phase-production-build' &&
    !env.VITEST
  );
}

export function hasConfiguredDatabaseUrl(env: NodeJS.ProcessEnv = process.env): boolean {
  const url = env.DATABASE_URL?.trim();
  if (!url) return false;
  if (url.includes('placeholder') || url.includes('your-')) return false;
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

/**
 * Explicitly resolves which storage adapter should be used.
 * Production ALWAYS requires PostgreSQL and never silently switches to local JSON.
 */
export function resolveStorageMode(env: NodeJS.ProcessEnv = process.env): StorageAdapterMode {
  if (isProductionRuntime(env)) {
    return 'POSTGRES';
  }

  if (
    env.NODE_ENV === 'test' ||
    Boolean(env.VITEST) ||
    env.NEXT_PHASE === 'phase-production-build' ||
    env.USE_LOCAL_STORAGE === 'true'
  ) {
    return 'LOCAL_JSON';
  }

  return hasConfiguredDatabaseUrl(env) ? 'POSTGRES' : 'LOCAL_JSON';
}

export function resetDbAvailabilityCache(): void {
  globalForPrisma.isDbAvailable = undefined;
  globalForPrisma.dbCheckedAt = undefined;
}

/**
 * Checks whether PostgreSQL is active.
 * In production, fails closed with StorageUnavailableError if DATABASE_URL is missing or unreachable.
 * In development/test, returns false when local JSON mode is selected or DB is offline.
 */
export async function isDatabaseAvailable(): Promise<boolean> {
  const prod = isProductionRuntime();
  const mode = resolveStorageMode();

  if (mode === 'LOCAL_JSON') {
    return false;
  }

  if (!hasConfiguredDatabaseUrl()) {
    if (prod) {
      throw new StorageUnavailableError(
        'قاعدة البيانات الإنتاجية (DATABASE_URL) غير مهيأة. تم إيقاف التخزين المحلي لمنع فقدان البيانات.'
      );
    }
    return false;
  }

  const now = Date.now();
  if (
    globalForPrisma.isDbAvailable !== undefined &&
    globalForPrisma.dbCheckedAt &&
    now - globalForPrisma.dbCheckedAt < CHECK_INTERVAL_MS
  ) {
    if (!globalForPrisma.isDbAvailable && prod) {
      throw new StorageUnavailableError();
    }
    return globalForPrisma.isDbAvailable;
  }

  try {
    const client = await Promise.race([
      pool.connect(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('PostgreSQL connection timeout')), 1200)
      ),
    ]);
    client.release();
    globalForPrisma.isDbAvailable = true;
    globalForPrisma.dbCheckedAt = now;
    return true;
  } catch {
    globalForPrisma.isDbAvailable = false;
    globalForPrisma.dbCheckedAt = now;

    if (prod) {
      throw new StorageUnavailableError(
        'تعذر الاتصال بقاعدة بيانات PostgreSQL الإنتاجية. لن يتم الحفظ في التخزين المؤقت.'
      );
    }

    console.info(
      '[Storage] PostgreSQL is not reachable in non-production mode. Operating in Local JSON Mode (data/local-store.json).'
    );
    return false;
  }
}

export default prisma;
