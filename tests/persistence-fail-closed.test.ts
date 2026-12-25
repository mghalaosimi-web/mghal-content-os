import { describe, it, expect, afterEach } from 'vitest';
import {
  StorageUnavailableError,
  isDatabaseAvailable,
  isProductionRuntime,
  resetDbAvailabilityCache,
  resolveStorageMode,
} from '@/lib/db/prisma';

describe('Persistence & Storage Adapter Selection — Production Fail-Closed', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetDbAvailabilityCache();
  });

  it('always selects POSTGRES in production runtime and never silently switches to LOCAL_JSON', () => {
    const prodEnv = {
      NODE_ENV: 'production',
      USE_LOCAL_STORAGE: 'true',
      DATABASE_URL: '',
    } as unknown as NodeJS.ProcessEnv;

    expect(isProductionRuntime(prodEnv)).toBe(true);
    expect(resolveStorageMode(prodEnv)).toBe('POSTGRES');
  });

  it('selects LOCAL_JSON in test/dev when USE_LOCAL_STORAGE=true or DATABASE_URL is absent', () => {
    const devLocal = {
      NODE_ENV: 'development',
      USE_LOCAL_STORAGE: 'true',
    } as unknown as NodeJS.ProcessEnv;
    expect(resolveStorageMode(devLocal)).toBe('LOCAL_JSON');

    const devNoDb = {
      NODE_ENV: 'development',
    } as unknown as NodeJS.ProcessEnv;
    expect(resolveStorageMode(devNoDb)).toBe('LOCAL_JSON');

    const devWithDb = {
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    } as unknown as NodeJS.ProcessEnv;
    expect(resolveStorageMode(devWithDb)).toBe('POSTGRES');
  });

  it('fails closed with StorageUnavailableError in production when DATABASE_URL is missing', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.VITEST;
    delete process.env.NEXT_PHASE;
    process.env.DATABASE_URL = '';
    resetDbAvailabilityCache();

    await expect(isDatabaseAvailable()).rejects.toBeInstanceOf(StorageUnavailableError);
  });
});
