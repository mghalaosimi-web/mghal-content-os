import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface StoredMediaResult {
  storageMode: 'vercel-blob' | 'local';
  mediaUrl: string;
  storageKey: string;
}

/**
 * Unified Media Storage Adapter:
 * - In Production with BLOB_READ_WRITE_TOKEN: uploads directly to Vercel Blob via HTTPS REST API
 *   so Meta Graph API (Instagram Reels/Photos) and TikTok PULL_FROM_URL get a permanent public HTTPS URL.
 * - Otherwise: persists safely to local public/generated/<folder>/ with randomized filenames.
 */
export class CloudMediaStorage {
  static getMode(): 'vercel-blob' | 'local' {
    return process.env.BLOB_READ_WRITE_TOKEN?.trim() ? 'vercel-blob' : 'local';
  }

  static async saveBuffer(params: {
    buffer: Buffer;
    folder: 'images' | 'videos';
    extension: string;
    mimeType: string;
    prefix?: string;
  }): Promise<StoredMediaResult> {
    const ext = params.extension.startsWith('.') ? params.extension : `.${params.extension}`;
    const safePrefix = (params.prefix || params.folder.slice(0, 3)).replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `${safePrefix}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

    if (blobToken) {
      const pathname = `mghal-studio/${params.folder}/${filename}`;
      const uploadRes = await fetch(`https://blob.vercel-storage.com/${pathname}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${blobToken}`,
          'Content-Type': params.mimeType,
          'x-api-version': '7',
        },
        body: new Uint8Array(params.buffer),
        signal: AbortSignal.timeout(30_000),
      });

      if (uploadRes.ok) {
        const data = (await uploadRes.json().catch(() => null)) as { url?: string } | null;
        if (data?.url) {
          return {
            storageMode: 'vercel-blob',
            mediaUrl: data.url,
            storageKey: pathname,
          };
        }
      }
    }

    // Fallback to safe local disk storage
    const outDir = path.join(process.cwd(), 'public', 'generated', params.folder);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, filename), params.buffer);

    return {
      storageMode: 'local',
      mediaUrl: `/generated/${params.folder}/${filename}`,
      storageKey: filename,
    };
  }
}
