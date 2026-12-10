# M.GH.AL Content Studio — Technical Review & Evidence Register

**Review date:** 2026-12-10  
**Owner-approved status:** READY — MINOR TASKS REMAINING  
**Scope:** Static review of README, package manifest, Prisma schema, environment template, Next.js configuration, database adapter, selected API route, TikTok publisher, project status report, master blueprint, and current pull-request metadata. Documentation-only changes; no application code, schema, migrations, environment settings, or deployment configuration were changed.

## Executive assessment

M.GH.AL Content Studio is a Next.js/TypeScript application with an AI adapter, structured generation, content lifecycle, visual asset generation, platform publishing modules, Prisma/PostgreSQL persistence, and a local JSON fallback path.

The product status remains **READY — MINOR TASKS REMAINING**, per owner instruction. This is an owner-approved product status, not a claim that every roadmap milestone or third-party integration has been independently revalidated.

## Evidence reviewed

| Area | Evidence | Result |
|---|---|---|
| Runtime/framework | `package.json` | Next.js 16.4.3; React 19.3.0; TypeScript 5.x |
| Package manager | `package.json` | pnpm 12.8.1 |
| AI | `package.json`, project status report | `@google/genai` 2.x; Gemini adapter described as M002 output |
| Database | `prisma/schema.prisma` | PostgreSQL; ContentItem, PlatformVariant, MediaAsset and AuditLog models verified in schema |
| Database adapter | `src/lib/db/prisma.ts` | PrismaPg and pg Pool; local fallback checks |
| Environment | `.env.example`, `src/lib/config/env.ts` | Zod schema; optional GEMINI_API_KEY and ENCRYPTION_KEY |
| API | `src/app/api/content/route.ts` | GET content listing handler; no route-local authentication visible in this file |
| Publishing | `src/modules/publishing/tiktok-publisher.ts` | TikTok Content Posting API client code |
| Tests | `package.json`, `docs/PROJECT_STATUS.md`, README | Vitest command exists; counts conflict (46 vs historical 25) |
| Current feature PR | PR #1 | M007 FFmpeg foundation is open and not merged to main |
| License | `LICENSE` and previous README | LICENSE is MIT; previous README incorrectly stated all rights reserved |

## Issue and improvement register

| ID | Evidence / finding | Category | Severity | Status | Impact | Recommended fix | Effort |
|---|---|---|---|---|---|---|---|
| C-01 | Previous README declared all rights reserved while `LICENSE` contains MIT terms | Docs / Legal | Medium | Verified | Conflicting license messaging can mislead users and downstream integrators | Align README with the checked-in MIT license; review provenance and upstream notices separately | 0.5 day |
| C-02 | README claimed 46 passing tests; historical project status recorded 25 on 2026-10-27 | QA / Docs | Medium | Verified | Test badge/count is not traceable to one current commit | Remove passing badge until a current CI/test artifact confirms the count | 0.5 day |
| C-03 | `src/app/api/content/route.ts` GET handler returns content without route-local auth; global middleware/hosting guards were not fully inspected | Security | High | Potential | If no global guard or owner scoping exists, private drafts could be exposed | Verify middleware and every caller; add authenticated owner-scoped access tests and deny-by-default behavior | 1–2 days |
| C-04 | `ENCRYPTION_KEY` is optional in the environment schema | Security | High | Potential | Provider credentials may be stored without the encryption guarantees implied by prior README claims | Trace all credential storage paths; require encryption key in production and test encryption/decryption/rotation | 1–3 days |
| C-05 | Prisma adapter uses a local development database URL fallback; app also supports local JSON fallback | Deployment | Medium | Verified | Misconfigured production may start in an unintended storage mode or behave differently from expected | Make production storage mode explicit; fail closed if required PostgreSQL is unavailable | 1–2 days |
| C-06 | TikTok publisher code exists, but this review did not authorize or execute a live publish | Integration / QA | Medium | Verified verification gap | Code presence does not establish account approval, token scopes, media availability or live publish success | Run a controlled test account publishing workflow and capture provider response without exposing tokens | 0.5–1 day |
| C-07 | Open PR #1 introduces M007 FFmpeg work; roadmap still marks M007 in progress | Architecture / Release | Low | Verified | README must not imply M007 is already part of main | Keep it marked In Progress until PR review, merge and QA | Depends on PR |
| C-08 | README claims 20 production screenshots; not every image was inspected in this pass | Docs | Low | Potential | Screenshot count or provenance could be stale | Keep existing guide links; verify screenshot files before publishing any exact count | 0.5 day |

## Data model

The checked-in Prisma schema verifies:
- `ContentItem` for canonical content and lifecycle status.
- `PlatformVariant` for platform-specific copy, hashtags and state.
- `MediaAsset` for media references and metadata.
- `AuditLog` for operation and result metadata.

The schema defines PostgreSQL relations, uniqueness for a content/platform pair, and indexes for status, platform and creation time. The full production migration state and database contents were not inspected or changed.

## AI, visual and publishing workflow

The current project documentation and package/module structure describe:
- Gemini integration through `@google/genai`.
- A structured generation contract validated with Zod.
- A local fallback generator for offline/development behavior.
- Arabic RTL image rendering using Sharp and SVG.
- Platform-specific Facebook, Instagram and TikTok variants.
- Publishing adapters for Meta and TikTok.
- A draft/review/approval lifecycle and audit trail.

The TikTok publisher file was directly inspected. Meta publisher source and live provider workflows were not independently executed during this pass. No live post, token validation, or scheduled publication is claimed.

## Readiness and remaining tasks

The owner-approved overall status remains READY — MINOR TASKS REMAINING. The immediate closure list is deliberately limited to verification and documentation alignment:

1. Resolve the MIT/all-rights-reserved documentation conflict — completed in this documentation branch.
2. Reconcile test counts and attach a current test run — pending.
3. Confirm global route authentication and owner-level isolation for content and connected accounts — pending.
4. Confirm credential encryption at rest and production key requirements — pending.
5. Validate PostgreSQL outage/local fallback behavior — pending.
6. Complete M007 through its existing PR, then run FFmpeg integration tests — pending.
7. Verify external publishing with test accounts and record provider acceptance — pending.

## Testing and unverified areas

No `pnpm test`, typecheck, lint, Prisma validation, production build, FFmpeg execution, browser session, or live social-platform publish was run during this documentation pass. No current passing test count is asserted.

The following were not independently verified:
- Authentication middleware and authorization for all routes.
- Complete token encryption, storage and rotation lifecycle.
- Production database migration/deployment state.
- Live Gemini, Meta and TikTok account connectivity.
- Publishing idempotency under retries and provider timeouts.
- FFmpeg M007 integration on the main branch.
- Production availability and public deployment URL.

## Conclusion

M.GH.AL Content Studio remains documented as **READY — MINOR TASKS REMAINING**, as approved by its owner. The review corrects documentation conflicts, records verified implementation boundaries, and isolates a short list of security and acceptance checks without redesigning or reclassifying the product.
