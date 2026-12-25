# M.GH.AL Content OS — Testing & Acceptance Criteria

## Automated Verification Suite
1. `pnpm prisma:validate` — Validates complete multi-tenant PostgreSQL schema (`prisma/schema.prisma`).
2. `pnpm typecheck` — Strict TypeScript verification (`tsc --noEmit`).
3. `pnpm lint` — ESLint 9 + React 19 hooks & Next.js rules.
4. `pnpm test` — Vitest automated test suite covering:
   - Existing 20 test files (95 tests): Auth, CSRF, Rate Limit, Crypto AES-256-GCM, SSRF/Path guards, `Asia/Aden` scheduler timezone, Gemini resilience, OAuth, Video Studio, Free RSS/Comments agent stack, Telegram & WhatsApp V2 adapters.
   - New SaaS suite (`tests/saas/saas-platform.test.ts`): Server-side RBAC matrix, workspace tenant isolation, `scrypt` password hashing, configurable Free $0 plan, no-fake-payment enforcement, 10 permissioned agents, disabled/approval gates, workflow hourly loop guard, and owner escalation block.
5. `pnpm build` — Full production Next.js 16 Turbopack build (`prisma generate && next build`) verifying all public, auth, onboarding, `/app/*` (18 screens), and API routes compile cleanly.

## Known Limitations & Honest Status
- **Playwright Live Browser E2E:** Sandbox environment blocks Chromium access to `127.0.0.1` (`ERR_BLOCKED_BY_ADMINISTRATOR`), so live Playwright browser E2E against a local server is **Blocked in sandbox** and should be executed in GitHub Actions CI or local developer machine after pushing.
- **SMTP Email Delivery:** Password reset and email verification tokens are generated and hashed server-side, but outbound email dispatch requires configuring a free SMTP provider (e.g., Resend Free / Brevo Free).
- **External Platform Live Publish:** Requires user's real Meta, TikTok, Telegram, and WhatsApp credentials in Vercel Environment Variables.
