import crypto from 'node:crypto';
import { secureJsonResponse } from '@/lib/security/api-guard';
import { CloudMediaStorage } from '@/modules/media/cloud-storage';
import { isOwnerAuthConfigured } from '@/lib/security/owner-auth';

export async function GET() {
  const requestId = crypto.randomUUID();
  return secureJsonResponse(
    {
      status: 'ok',
      service: 'M.GH.AL Content Studio',
      timezone: 'Asia/Aden',
      nodeEnv: process.env.NODE_ENV || 'development',
      capabilities: {
        ownerAuthConfigured: isOwnerAuthConfigured(),
        databaseConfigured: Boolean(process.env.DATABASE_URL?.trim()),
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        mediaStorageMode: CloudMediaStorage.getMode(),
        pythonMediaWorkerConfigured: Boolean(process.env.PYTHON_MEDIA_WORKER_URL?.trim()),
        cronConfigured: Boolean(process.env.CRON_SECRET?.trim()),
        supportedPlatforms: ['FACEBOOK', 'INSTAGRAM', 'TIKTOK'],
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
    requestId
  );
}
