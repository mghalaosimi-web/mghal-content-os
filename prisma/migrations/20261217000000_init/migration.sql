CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'SCHEDULED', 'PUBLISHED');
CREATE TYPE "ContentType" AS ENUM ('MOTIVATIONAL', 'SELF_DEVELOPMENT', 'CONTEMPLATIVE', 'EDUCATIONAL', 'STORY', 'AWARENESS', 'QUOTE_COMMENTARY');
CREATE TYPE "PlatformType" AS ENUM ('FACEBOOK', 'INSTAGRAM', 'TIKTOK');
CREATE TYPE "VariantStatus" AS ENUM ('DRAFT', 'READY_FOR_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'FAILED', 'CANCELLED');
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO', 'AUDIO', 'SUBTITLE', 'THUMBNAIL');
CREATE TYPE "AuditStatus" AS ENUM ('SUCCESS', 'FAILURE', 'WARNING', 'INFO');

CREATE TABLE "content_items" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "brief" TEXT,
  "contentType" "ContentType" NOT NULL DEFAULT 'MOTIVATIONAL',
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "language" TEXT NOT NULL DEFAULT 'ar',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "content_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "platform_variants" (
  "id" TEXT NOT NULL,
  "contentItemId" TEXT NOT NULL,
  "platform" "PlatformType" NOT NULL,
  "caption" TEXT NOT NULL,
  "hashtags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "status" "VariantStatus" NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "platform_variants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "media_assets" (
  "id" TEXT NOT NULL,
  "contentItemId" TEXT NOT NULL,
  "mediaType" "MediaType" NOT NULL,
  "storageKey" TEXT,
  "mediaUrl" TEXT,
  "mimeType" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_logs" (
  "id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "status" "AuditStatus" NOT NULL DEFAULT 'INFO',
  "durationMs" INTEGER,
  "errorCode" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "platform_variants_contentItemId_platform_key" ON "platform_variants"("contentItemId", "platform");
CREATE INDEX "content_items_status_idx" ON "content_items"("status");
CREATE INDEX "content_items_contentType_idx" ON "content_items"("contentType");
CREATE INDEX "content_items_createdAt_idx" ON "content_items"("createdAt");
CREATE INDEX "platform_variants_platform_status_idx" ON "platform_variants"("platform", "status");
CREATE INDEX "platform_variants_createdAt_idx" ON "platform_variants"("createdAt");
CREATE INDEX "media_assets_contentItemId_idx" ON "media_assets"("contentItemId");
CREATE INDEX "media_assets_mediaType_idx" ON "media_assets"("mediaType");
CREATE INDEX "media_assets_createdAt_idx" ON "media_assets"("createdAt");
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");
CREATE INDEX "audit_logs_status_idx" ON "audit_logs"("status");
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

ALTER TABLE "platform_variants" ADD CONSTRAINT "platform_variants_contentItemId_fkey"
FOREIGN KEY ("contentItemId") REFERENCES "content_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_contentItemId_fkey"
FOREIGN KEY ("contentItemId") REFERENCES "content_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
