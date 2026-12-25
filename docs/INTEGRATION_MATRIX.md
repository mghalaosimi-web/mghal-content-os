# M.GH.AL Content OS — Integration & Zero-Riyal Cost Inventory Matrix

## Cost-First Infrastructure Inventory (Target: 0 SAR / Month)

| Provider | Purpose | Free Quota | Limitations | Fallback | Possible Paid Charges |
|---|---|---|---|---|---|
| **Vercel Hobby** | Next.js App & Serverless APIs | Free hobby hosting + 1 daily cron | Serverless read-only FS (handled via `/tmp` + Postgres); execution timeout | Self-hosted Node / Render Free | Only if upgrading to Pro ($20/mo) — **not required** |
| **Neon PostgreSQL** | Multi-tenant relational DB | 0.5 GB storage, 190 compute hrs/mo | Auto-suspend on idle | Supabase Free / Local Postgres | Only if exceeding 0.5 GB |
| **Google Gemini API** | AI content & commander | Free tier RPM/RPD limits | Rate-limited per minute/day | Graceful degradation + manual editor | Only if billing is explicitly attached in Google AI Studio |
| **GitHub Actions** | 24/7 Scheduled Publisher Cron | 2,000 min/mo (private) / Unlimited (public) | 5-min minimum cron granularity | Vercel Cron | None within free minutes |
| **Telegram Bot API** | Publishing & Inbox messaging | 100% Free unlimited standard bot traffic | Bot must be admin in target channel | N/A | **0 SAR** |
| **Meta Graph API (FB/IG)** | Publishing & Insights | 100% Free official API | Requires Meta App Review for live public permissions | Draft & manual export | **0 SAR** |
| **TikTok Content Posting API** | Short video publishing | 100% Free official API | Requires TikTok Developer App audit | Manual upload from Media Studio | **0 SAR** |
| **WhatsApp Business Cloud API** | Customer messaging | Free user-initiated service conversations (24h window) | Strict 24h window & template review | Telegram / Manual link | Meta charges per **business-initiated marketing/utility template** outside free service window (explicitly warned in UI) |
| **Python Media Worker** | MoviePy / Edge-TTS / Pillow / RSS | 100% Open-Source / Free | Needs container host (Render Free / HF Spaces Free / Local) | Built-in Next.js Sharp Image Studio | **0 SAR** |

## External Verification Status
- **Verified Internally (Code + Automated Tests):** All OAuth routes, PKCE/state validation, Telegram adapter, WhatsApp Cloud API adapter + cost estimator, CRM, Brand DNA, SaaS Multi-Tenant APIs.
- **Pending External Credentials (User Action Required):** Live OAuth tokens for Meta/TikTok, live `TELEGRAM_BOT_TOKEN`, live `WHATSAPP_ACCESS_TOKEN`, live `GEMINI_API_KEY`, and live `DATABASE_URL` on Neon.
