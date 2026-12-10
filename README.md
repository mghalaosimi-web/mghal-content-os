<p align="center">
  <img src="docs/brand/mghal-ecosystem-cover.svg" alt="M.GH.AL Content Studio — M.GH.AL Ecosystem" width="100%" />
</p>

<h1 align="center">M.GH.AL Content Studio</h1>
<p align="center"><strong>Arabic-first AI content creation, visual design and social publishing workspace</strong></p>
<p align="center">
  <img src="https://img.shields.io/badge/Owner%20status-Ready%20%7C%20Minor%20tasks%20remaining-315A85?style=flat-square" alt="Owner status" />
  <img src="https://img.shields.io/badge/Next.js-16.4.3-172B4D?style=flat-square" alt="Next.js 16.4.3" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-315A85?style=flat-square" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Prisma-7.10.1-B69A62?style=flat-square" alt="Prisma 7.10.1" />
  <img src="https://img.shields.io/badge/License-MIT-315A85?style=flat-square" alt="MIT License" />
</p>

> **Project status:** READY — MINOR TASKS REMAINING, as confirmed by the project owner. The product is documented as ready; remaining roadmap work and the open M007 implementation PR are tracked separately and do not automatically reclassify the entire product as unfinished.

## Owner's Declaration / إقرار المالك

**العربية:** أنا، محمد غالب العصيمي، أعددت هذا التوثيق واعتمدت ما ورد فيه بصفتي مالك هذه المشاريع. أتحمل المسؤولية عن المعلومات والأوصاف وحالات التنفيذ التي أقرّها هنا، وعن تصحيحها عند تغير واقع المشاريع. أميز في هذا المستند بين ما يظهر في ملفات المصدر، وما تم التحقق منه تشغيلياً، وما لا يزال بحاجة إلى اختبار؛ ولا أعدّ وجود الكود وحده دليلاً على نجاح التشغيل أو الجاهزية للإنتاج.

**English:** I, Mohammed Ghaleb Alaosimi, authored and approved this documentation as the owner of these projects. I take responsibility for the information, descriptions, and implementation statuses stated here, and for correcting them as the projects evolve. This document distinguishes source-level implementation from operationally verified behavior and items that still require testing; the presence of code alone is not presented as proof of successful operation or production readiness.


## Project identity

| Field | Value |
|---|---|
| Product | M.GH.AL Content Studio |
| Category | Arabic AI content creation and publishing workflow |
| Owner-approved status | READY — MINOR TASKS REMAINING |
| Repository | `mghal-content-os` |
| Stack | Next.js 16.4.3, React 19.3.0, TypeScript, Prisma 7.10.1 |
| Package manager | pnpm 12.8.1 |
| License | MIT (see `LICENSE`) |
| Ecosystem | M.GH.AL |

## Overview and purpose

M.GH.AL Content Studio brings Arabic content ideation, AI-assisted generation, platform-specific adaptation, visual asset creation, review, scheduling and publishing workflows into one workspace.

It is designed for content creators and brand operators who need consistent Arabic copy and visuals across Facebook, Instagram and TikTok without treating the three platforms as identical publishing targets.

## Verified and implemented capabilities

| Capability | Classification | Evidence boundary |
|---|---|---|
| Next.js application and TypeScript codebase | **Verified in source** | Package manifest and App Router structure |
| Arabic RTL interface and content workflow | **Implemented — Needs Verification** | Existing UI and project documentation; full accessibility/device QA not rerun |
| Gemini provider adapter and structured output validation | **Implemented — Needs Verification** | `@google/genai`, adapter and Zod schema are documented in project status |
| Local AI fallback mode | **Implemented — Needs Verification** | Fallback generator is present in the repository; live provider behavior is not claimed as verified here |
| Platform-specific Facebook, Instagram and TikTok variants | **Implemented — Needs Verification** | Content generation and publisher modules |
| Arabic image rendering using Sharp/SVG | **Implemented — Needs Verification** | Sharp dependency and media module documentation |
| Draft, review and approval lifecycle | **Verified in data model / documented workflow** | Prisma status enums and content workflow |
| Meta and TikTok publishing adapters | **Implemented — Needs Verification** | Publisher code and API integration descriptions; live account publishing not tested |
| Audit logging | **Verified in data model** | Prisma `AuditLog` model |
| FFmpeg video assembly and subtitle burn-in | **In Progress** | M007 is represented by the open PR #1; not merged to `main` |
| Advanced audience analytics | **Planned** | M008 roadmap item |

## Architecture

```mermaid
flowchart TB
  USER[Owner / Content Operator] --> UI[Next.js App Router UI]
  UI --> API[Next.js Route Handlers]
  API --> AGENT[Agent and Content Modules]
  AGENT --> AI[AI Provider Adapter]
  AI --> GEMINI[Google Gemini API]
  AI --> FALLBACK[Local Fallback Generator]
  AGENT --> MEDIA[Sharp / SVG Media Renderer]
  API --> STORE[Content Storage Layer]
  STORE --> DB[(PostgreSQL via Prisma)]
  STORE --> LOCAL[Local JSON Fallback]
  API --> REVIEW[Draft and Approval Workflow]
  REVIEW --> PUBLISH[Publishing Adapters]
  PUBLISH --> META[Meta Graph API]
  PUBLISH --> TIKTOK[TikTok Content Posting API]
  API --> AUDIT[(Audit Log)]
```

The repository uses the Next.js App Router for the application and server endpoints, a modular AI/content/media/publishing structure, Prisma with the PostgreSQL adapter, and a local JSON storage fallback when PostgreSQL is unavailable or intentionally disabled.

## Technology stack

| Layer | Repository evidence |
|---|---|
| Application | Next.js 16.4.3, React 19.3.0 |
| Language | TypeScript 5.x |
| Styling | Tailwind CSS 4 |
| AI integration | `@google/genai` 2.x |
| Database | PostgreSQL through Prisma 7.10.1 and `@prisma/adapter-pg` |
| Validation | Zod 4 |
| Media | Sharp 0.35.x and SVG rendering |
| Testing | Vitest 5 |
| Tooling | ESLint 9, pnpm 12.8.1 |
| Optional media pipeline | FFmpeg work tracked in M007 |

Dependency versions are taken from `package.json`. Ranges marked with `^` may resolve to newer compatible releases; the package manager lockfile is the install-time resolution source.

## Content and data model

The checked-in Prisma schema defines relational content entities including:
- `ContentItem`: canonical content, topic, language, type and lifecycle status.
- `PlatformVariant`: per-platform captions, hashtags and publishing status.
- `MediaAsset`: media type, storage reference, MIME type and metadata.
- `AuditLog`: action, entity, result status, duration and metadata.

The schema uses PostgreSQL and defines indexes and relations for common status/platform queries. The application also contains a local JSON storage path for development or database-unavailable operation. The exact production persistence mode must be selected and monitored explicitly.

## AI and publishing integrations

The project documentation and source structure describe:
- Gemini-backed generation through an adapter abstraction.
- Structured response validation through Zod.
- A local fallback generator for offline/development workflows.
- Facebook and Instagram publishing through Meta Graph API integrations.
- TikTok publishing through the Content Posting API.
- Platform-specific content variants rather than one shared caption copied to every platform.

External publishing requires valid platform app configuration, account permissions, tokens, media URLs and provider approval. I do not present the presence of an integration as proof of successful production publishing. Live publishing depends on valid platform app configuration, account permissions, tokens, media URLs, and provider approval.

## Workflow

1. The operator defines a content idea or request.
2. The AI layer generates structured Arabic content and platform variants.
3. The visual renderer creates media assets where requested.
4. Content is saved as a draft and moves through review/approval states.
5. Approved variants can be scheduled or submitted to configured platform adapters.
6. The system records operation metadata in the audit log.

## Security and privacy

The repository includes Zod-based environment validation, a Prisma/PostgreSQL adapter, and platform publishing modules. The presence of an `ENCRYPTION_KEY` environment field does not by itself prove that every token is encrypted at rest. Before production integrations:
- Confirm credential encryption and key rotation end to end.
- Keep platform tokens and Gemini keys server-side only.
- Verify authentication and authorization on every data and publishing route.
- Ensure content and account records are scoped to the correct owner.
- Avoid returning raw provider errors or sensitive metadata to clients.
- Review idempotency and retry behavior to prevent duplicate publishing.

See [Technical Review](docs/MGHAL_ECOSYSTEM_REVIEW.md) for specific findings and verification boundaries.

## Testing and quality assurance

The package defines these checks:

```bash
pnpm test
pnpm run typecheck
pnpm run lint
pnpm run prisma:validate
pnpm run build
```

I do not publish a passing-test total because this document does not include a current test execution result tied to a specific commit. Any future QA report should record the exact command output and commit SHA.

## Installation and local development

Prerequisites: Node.js compatible with the checked-in Next.js version, pnpm 12.8.1, and PostgreSQL when using the database-backed mode.

```bash
git clone https://github.com/mghalaosimi-web/mghal-content-os.git
cd mghal-content-os
pnpm install
cp .env.example .env
pnpm run dev
```

Open `http://localhost:3000`. Configure only the environment values required for the features being exercised. Do not commit `.env` or provider credentials.

Optional PostgreSQL setup:

```bash
docker compose up -d
pnpm run prisma:generate
```

## Deployment and operations

The project is a Next.js application with server-side integrations. Production deployment must provide:
- A supported Node.js runtime and reproducible pnpm install.
- A persistent PostgreSQL database and verified Prisma client generation.
- Server-only AI and social-platform credentials.
- A public media origin where required by platform APIs.
- Secure token storage, operational logging and publishing idempotency.
- A tested fallback policy if PostgreSQL or external providers are unavailable.

I have not listed a public production URL because I have not approved a current canonical deployment URL for publication.

## Current status and roadmap

I confirm the product status as **READY — MINOR TASKS REMAINING**.

| Milestone | Status |
|---|---|
| M001 — Foundation and database model | Completed per project status documentation |
| M002 — Gemini adapter and structured generation | Completed per project status documentation |
| M003 — RTL dashboard and content workflow | Implemented; further QA may remain |
| M004 — Arabic image rendering | Implemented; further QA may remain |
| M005 — Meta/TikTok publishing adapters | Implemented in source; live provider acceptance remains environment-dependent |
| M006 — Commander and scheduling workflow | Documented as implemented; live scheduling acceptance should be rechecked |
| M007 — FFmpeg video assembly and Arabic subtitle burn-in | In Progress; see [open PR #1](https://github.com/mghalaosimi-web/mghal-content-os/pull/1) |
| M008 — Advanced audience analytics | Planned |

## Known limitations

- External account publishing cannot be guaranteed without valid provider credentials and permissions.
- No current passing-test total is claimed without a test result tied to a specific commit.
- Database-backed and local JSON fallback behavior must be tested under failure and restart conditions.
- M007 is not part of the current `main` branch until its PR is reviewed and merged.
- Security review of token encryption, route authorization and owner-level data isolation remains necessary.

## License

This project is distributed under the MIT License. See [LICENSE](LICENSE). The README and license file should remain consistent; this repository's license file is the authoritative license text.

---

## M.GH.AL Technology Ecosystem | منظومة M.GH.AL التقنية

**Part of the M.GH.AL Technology Ecosystem**  
**Developed and maintained by Mohammed Ghaleb Alaosimi (M.GH.AL).**

An independent project identity within the M.GH.AL technology ecosystem.

This repository represents its own product and retains its product name, purpose, and visual identity while being documented under the M.GH.AL parent identity.

### Official Developer & Contact Links | الروابط الرسمية للمطور

- **Official Portfolio:** https://mghalaosimi-web.vercel.app
- **GitHub:** https://github.com/mghalaosimi-web
- **LinkedIn:** https://www.linkedin.com/in/mohammed-alaosimi-038155443/
- **ORCID:** https://orcid.org/0009-0000-6007-3170
- **Credly:** https://www.credly.com/users/mohammed-ghaleb-al-aosimi
- **Instagram:** https://www.instagram.com/q_v94/
- **TikTok:** https://www.tiktok.com/@m.gh.al.2006

---

<p align="center"><strong>Part of the M.GH.AL Technology Ecosystem</strong></p>
<p align="center">Developed and maintained by <strong>Mohammed Ghaleb Alaosimi</strong>.</p>
<p align="center">جزء من منظومة M.GH.AL التقنية — تطوير وصيانة محمد غالب العصيمي.</p>
