# M.GH.AL Content Studio — Deployment Runbook

## Hosting
- Vercel project: `mghal-content-studio`
- Git repository: `mghalaosimi-web/mghal-content-os`
- Production branch: `main`
- Framework: Next.js
- Install command: `pnpm install --frozen-lockfile`
- Build command: `pnpm prisma:generate && pnpm build`
- Runtime: Node.js 22.x
- Database provider: Neon PostgreSQL
- Neon project: `mghal-content-studio-db`
- Database: `mghal_content_studio`

## Required environment
Set `DATABASE_URL` as a sensitive Vercel environment variable for Production, Preview, and Development. Never commit the connection string or paste it into documentation, issues, or logs.

Optional integrations are enabled only when their credentials are configured:
- `GEMINI_API_KEY`
- Meta publishing credentials for Facebook and Instagram
- TikTok Content Posting API credentials
- `PUBLIC_IMAGE_BASE_URL` for provider-hosted image publishing where required

The app must remain usable in its documented local fallback mode when optional external provider credentials are absent.

## Database migrations
The initial migration is stored in:
`prisma/migrations/20261217000000_init/migration.sql`

For subsequent schema changes:
1. Add a new, reviewed SQL migration under `prisma/migrations/<timestamp>_<name>/migration.sql`.
2. Test it against a disposable Neon branch first.
3. Apply production migrations with `pnpm prisma migrate deploy` after approval.
4. Never use `prisma db push` against production.
5. Keep the migration SQL and database migration history in sync.

## Release verification
Before marking a release production-ready:
- Confirm the Vercel deployment reaches `READY`.
- Check the homepage and core content workflow.
- Confirm database reads/writes against the dedicated Content Studio database.
- Confirm optional integrations are disabled or configured intentionally.
- Check runtime logs for failed database connections and provider errors.
- Do not claim live social publishing until a real connected account test succeeds.

## Ownership and isolation
This database belongs only to M.GH.AL Content Studio. Do not reuse the M.GH.AL portfolio, WAYNAH, or any other project's database credentials or schema.
