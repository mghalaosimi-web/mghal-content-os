# M.GH.AL Content Studio — Security Review & Route Matrix

**Review Date:** 2026-12-25  
**Target Branch:** `fix/content-studio-security-reliability-2026-12-25` (from `main` @ `c2b3340`)  
**Scope:** Full-stack API, authentication, CSRF, publishing safeguards, credential storage, persistence, SSRF/path safety, Gemini/social adapters, and PR #1 (M007) review.

---

## 1. Trust Model & Controls Implemented

M.GH.AL Content Studio is a **single-owner private studio** (not multi-tenant).

### Implemented Controls
1. **Owner-Only Authentication (`src/lib/security/owner-auth.ts`)**:
   - Uses a high-entropy `OWNER_ACCESS_SECRET` stored exclusively in server environment variables (never hardcoded, never shipped to client bundles).
   - **Fail-Closed by Default**: If `OWNER_ACCESS_SECRET` is missing or shorter than 16 characters, all protected routes return `503 AUTH_NOT_CONFIGURED` and login refuses access.
   - Constant-time comparison via `crypto.timingSafeEqual` over SHA-256 digests.
   - Signed HMAC-SHA256 session cookie (`mghal_owner_session`, format `v1.<iat>.<exp>.<nonce>.<sig>`) — raw secret is never stored in the cookie.
   - Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=43200`, plus `Secure` in `NODE_ENV=production`.
   - Logout (`POST /api/auth/logout`) clears the cookie (`Max-Age=0`) and revokes the token nonce in memory.
2. **CSRF & Origin Protection (`src/lib/security/api-guard.ts`)**:
   - All state-changing methods (`POST`, `PATCH`, `DELETE`) enforce `Sec-Fetch-Site !== cross-site` and strict same-origin `Origin`/`Referer` host matching against `Host`/`X-Forwarded-Host`/`NEXT_PUBLIC_APP_URL`.
3. **Abuse & Payload Controls**:
   - Sliding-window rate limiter on `POST /api/auth/login` (10 attempts / 15 minutes per client IP).
   - Strict `Content-Type: application/json` enforcement (`415`) and payload byte-size caps (`413`).
   - Strict Zod `.strict()` schemas on all mutating routes (prevents mass assignment).
   - `Cache-Control: private, no-store, max-age=0`, `X-Content-Type-Options: nosniff`, and `X-Request-Id` on all API responses.
4. **Publishing Safeguards (`src/app/api/publishing/publish/route.ts`, `src/modules/publishing/publisher-service.ts`)**:
   - Unified on `ContentStorage` (eliminates split-brain `LocalJsonStorage` vs PostgreSQL reads).
   - Enforces server-side approval policy (`APPROVED` or `SCHEDULED` required; blocks `DRAFT`/`PENDING_APPROVAL`/`REJECTED` with `409 APPROVAL_REQUIRED`).
   - Prevents duplicate publishing (`409 ALREADY_PUBLISHED`) and concurrent double-publish via in-flight lock.
   - Redacts provider responses and tokens from API responses and audit logs.
5. **Credential Protection (`src/lib/security/crypto.ts`, `src/modules/content/local-store.ts`)**:
   - Versioned AES-256-GCM encryption (`v1:<iv>:<authTag>:<ciphertext>`) with unique 96-bit IV per write using `ENCRYPTION_KEY`.
   - Production refuses plaintext persistence if `ENCRYPTION_KEY` is absent; decryption remains backwards-compatible with legacy plaintext entries so existing data is preserved.
   - Provider tokens are never returned to client components.
6. **SSRF, Path Traversal & Open Redirect Guards (`src/lib/security/url-guard.ts`)**:
   - `validatePublicMediaUrl()` requires `https://` and blocks `localhost`, loopback (`127.0.0.0/8`, `::1`), RFC1918 private IPs, link-local/cloud metadata (`169.254.169.254`), and embedded URL credentials.
   - `resolveSafePathInsideDir()` and `sanitizeFileIdentifier()` block path traversal in `ImageRenderer.renderAndSave()` and `FacebookPublisher.publish()`.
   - `sanitizeReturnPath()` prevents open redirects in login `returnTo`.

---

## 2. API Security Matrix

| Route | Method | Sensitivity / Impact | Auth | CSRF/Origin | Validation & Size Limit | Rate Limit | Audit Event | Automated Tests |
|---|---|---|---|---|---|---|---|---|
| `/api/auth/session` | `GET` | Low (boolean auth status) | Public | No | None | No | No | `api-security-matrix.test.ts` |
| `/api/auth/login` | `POST` | Critical (session issuance) | Secret verify | Yes | Zod strict, 4 KB, JSON | 10 / 15m per IP | `OWNER_LOGIN_SUCCESS` / `OWNER_LOGIN_FAILED` | `api-security-matrix.test.ts` |
| `/api/auth/logout` | `POST` | Medium (session revocation) | Cookie (optional) | Yes | None | No | `OWNER_LOGOUT` | `api-security-matrix.test.ts` |
| `/api/content` | `GET` | High (owner content) | Owner cookie | No | Zod query enums | No | No | `api-security-matrix.test.ts` |
| `/api/content/[id]` | `GET` | High (owner content) | Owner cookie | No | Safe ID regex | No | No | `api-security-matrix.test.ts` |
| `/api/content/[id]` | `PATCH` | High (approval/edit) | Owner cookie | Yes | Zod strict, 64 KB, JSON | No | `CONTENT_STATUS_UPDATED` / `PLATFORM_VARIANT_EDITED` | `api-security-matrix.test.ts` |
| `/api/content/[id]` | `DELETE` | High (destructive delete) | Owner cookie | Yes | Safe ID regex | No | `CONTENT_DELETED` | `api-security-matrix.test.ts` |
| `/api/content/generate` | `GET` | Low (AI status metadata) | Owner cookie | No | None | No | No | `api-security-matrix.test.ts` |
| `/api/content/generate` | `POST` | High (AI quota + DB write) | Owner cookie | Yes | Zod strict, 32 KB, JSON | No | `CONTENT_GENERATED` | `api-security-matrix.test.ts` |
| `/api/publishing/publish` | `POST` | Critical (live social post) | Owner cookie | Yes | Zod strict, 64 KB, approval + dedupe + SSRF | In-flight lock | `REAL_PUBLISH_*` | `api-security-matrix.test.ts` |
| `/api/agent/chat` | `POST` | High (autonomous tool exec) | Owner cookie | Yes | Zod strict, 16 KB, JSON | No | Tool-level audits | `api-security-matrix.test.ts` |
| `/api/agent/schedule` | `GET` | Medium (rules & jobs) | Owner cookie | No | None | No | No | `api-security-matrix.test.ts` |
| `/api/agent/schedule` | `POST` | High (automation & tick) | Owner cookie | Yes | Zod union, IANA TZ, `HH:mm`, 32 KB | Tick mutex | `AUTOMATION_RULE_UPDATED` / `AUTONOMOUS_CYCLE_EXECUTED` | `api-security-matrix.test.ts` |
| `/api/media/image` | `GET` | Medium (media metadata) | Owner cookie | No | Safe ID regex | No | No | `api-security-matrix.test.ts` |
| `/api/media/image` | `POST` | High (disk write + sharp) | Owner cookie | Yes | Zod strict, safe ID, 32 KB | No | `IMAGE_ASSET_GENERATED` | `api-security-matrix.test.ts` |
| `/api/platforms/accounts` | `GET` | Medium (connection status) | Owner cookie | No | None | No | No | `api-security-matrix.test.ts` |
| `/api/platforms/accounts` | `POST` | Critical (credential write) | Owner cookie | Yes | Zod strict, 16 KB, JSON | No | `ACCOUNT_CONNECTED` / `ACCOUNT_VERIFICATION_FAILED` | `api-security-matrix.test.ts` |
| `/api/platforms/accounts` | `DELETE` | High (credential removal) | Owner cookie | Yes | Platform enum | No | `ACCOUNT_DISCONNECTED` | `api-security-matrix.test.ts` |
| `/api/audit-logs` | `GET` | High (operational history) | Owner cookie | No | Bounded `limit` (1–100) | No | No | `api-security-matrix.test.ts` |

---

## 3. Dependency Audit Summary (`pnpm audit --prod`)

- **Critical (1):** `pnpm@12.8.1` (`GHSA-jg5c-8mvg-5wph`, patched in `>=12.10.0`) — build-time package manager store traversal; upgrade `packageManager` to `pnpm@12.10.0+` in a dedicated dependency PR.
- **High (1):** `ws` transitive via `@google/genai` (`GHSA-37g9-w4hg-h9qr`, patched in `>=8.23.0`) — WebSocket pong memory exhaustion; low exploitability here since the app does not expose a WebSocket server and uses REST for `generateContent`.
- **Moderate (9):** `next@16.4.3` (7 advisories patched in `>=16.4.5`) and `semver` (2 ReDoS advisories via `sharp`/`next`). Recommend patching Next.js to `>=16.4.5` in a follow-up PR with lockfile regeneration.

---

## 4. Residual Risks & Operational Limitations

1. **In-Memory Rate Limit & Logout Revocation on Serverless**: In multi-instance serverless runtimes (Vercel), in-memory rate limits, revoked session nonces, and the in-flight publish/tick locks are per warm instance. Pair with Vercel Firewall / Edge rate limiting for distributed enforcement.
2. **Automation Rules, Scheduled Jobs & Connected Accounts Storage**: The current Prisma schema (`prisma/schema.prisma`) contains `ContentItem`, `PlatformVariant`, `MediaAsset`, and `AuditLog`, but does not yet have tables for `AutomationRule`, `ScheduledPublishJob`, or `PlatformCredential`. Those still persist via `LocalJsonStorage` (or env vars for credentials), which is ephemeral on serverless hosting. Keep production social credentials in Vercel environment variables until a reviewed Prisma migration adds dedicated encrypted tables.
3. **PR #1 (M007 FFmpeg)**: Remains unmerged and blocked due to unauthenticated routes, missing execution timeouts/resource caps, raw stderr/path disclosure, and Vercel serverless incompatibility (no bundled `ffmpeg` binary and ephemeral `/tmp`).
