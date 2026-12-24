# M.GH.AL Content Studio — Operations Runbook

## 1. Required & Optional Environment Variables (Names Only)

Configure these in your local `.env.local` (never committed) or Vercel Project Environment Variables:

### Required in Production
- `DATABASE_URL` — Dedicated Neon PostgreSQL connection string for `mghal_content_studio` (application fails closed with HTTP `503` if missing or unreachable in production).
- `OWNER_ACCESS_SECRET` — High-entropy owner login secret (minimum 16 characters; recommended 32+ random characters). Required to unlock the dashboard and APIs.
- `ENCRYPTION_KEY` — 64-character hex (32-byte) key for AES-256-GCM encryption of persisted social credentials.

### Optional Integrations
- `GEMINI_API_KEY` — Google Gemini API key for live Arabic content generation (`gemini-2.5-flash` default, override via `GEMINI_MODEL`).
- `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN` — Meta Graph API Facebook Page credentials.
- `INSTAGRAM_ACCOUNT_ID`, `INSTAGRAM_ACCESS_TOKEN` — Meta Instagram Professional account credentials.
- `TIKTOK_ACCESS_TOKEN`, `TIKTOK_CREATOR_ID` — TikTok Content Posting API credentials.
- `PUBLIC_IMAGE_BASE_URL` — Public HTTPS base URL required by Instagram/TikTok for image container/pull publishing.
- `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME` — Public application origin and display name.

> **WhatsApp Exclusion:** WhatsApp is permanently out of scope. Do not add WhatsApp credentials, routes, or tables.

---

## 2. Local Development Setup

```bash
pnpm install --frozen-lockfile
pnpm prisma:generate
pnpm prisma:validate
```

1. Copy `.env.example` to `.env.local` and set `OWNER_ACCESS_SECRET` (and `USE_LOCAL_STORAGE=true` if developing without PostgreSQL).
2. Run `pnpm dev` and sign in via the Arabic owner gate at `http://localhost:3000`.
3. Never commit `.env*` (other than `.env.example`), `data/local-store.json`, or generated media files.

---

## 3. Database Migrations & Backup / Restore

- **Schema & Migrations:** Stored in `prisma/schema.prisma` and `prisma/migrations/`.
- **Safe Migration Procedure:**
  1. Create a disposable Neon branch and verify the new SQL migration there first.
  2. Run `pnpm prisma migrate status` against the target environment.
  3. After owner approval, apply forward-only migrations with `pnpm prisma migrate deploy`.
  4. **Never** run `prisma db push`, `prisma migrate reset`, or destructive SQL against production.
- **Backup / Restore:** Use Neon Point-in-Time Recovery (PITR) / branching snapshots before any production migration.

---

## 4. Credential Handling & Rotation

- Prefer storing Meta and TikTok tokens in Vercel Environment Variables rather than local JSON files.
- Rotate `OWNER_ACCESS_SECRET` in Vercel Environment Variables if compromised; rotating it immediately invalidates all existing signed session cookies.
- If rotating `ENCRYPTION_KEY`, re-save any locally persisted credentials after updating the key.

---

## 5. Troubleshooting

- **HTTP `503 AUTH_NOT_CONFIGURED`:** `OWNER_ACCESS_SECRET` is unset or shorter than 16 characters.
- **HTTP `503 STORAGE_UNAVAILABLE` in Production:** `DATABASE_URL` is missing, malformed, or Neon PostgreSQL is unreachable. The system intentionally refuses to fall back to ephemeral local JSON to prevent silent data loss.
- **HTTP `409 APPROVAL_REQUIRED` on Publish:** Approve the content item (`APPROVED` or `SCHEDULED`) in the Drafts tab before publishing.
- **HTTP `403 CSRF_REJECTED`:** Ensure `NEXT_PUBLIC_APP_URL` matches the public origin serving the app.
