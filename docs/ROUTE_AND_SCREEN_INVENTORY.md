# M.GH.AL Content OS — Route & Screen Inventory

| Route | Layer | Backend APIs | Status |
|---|---|---|---|
| `/` | Public | `/api/auth/session` | Implemented & Built |
| `/pricing` | Public | `/api/billing/plans` | Implemented & Built |
| `/login` | Auth | `/api/auth/login` | Implemented & Built |
| `/register` | Auth | `/api/auth/register` | Implemented & Built |
| `/forgot-password` | Auth | `/api/auth/recovery` | Implemented & Built |
| `/reset-password` | Auth | `/api/auth/recovery` | Implemented & Built |
| `/verify-email` | Auth | `/api/auth/recovery` | Implemented & Built |
| `/accept-invitation` | Auth | `/api/auth/recovery` | Implemented & Built |
| `/onboarding` | Onboarding | `/api/saas/workspaces`, `/api/brand/profile`, `/api/saas/team` | Implemented & Built |
| `/app` | Core App | `/api/content`, `/api/saas/inbox`, `/api/crm/leads`, `/api/platforms/accounts` | Implemented & Built |
| `/app/create` | Core App | `/api/content/generate`, `/api/content` | Implemented & Built |
| `/app/content` | Core App | `/api/content`, `/api/content/[id]` | Implemented & Built |
| `/app/calendar` | Core App | `/api/content`, `/api/content/[id]` | Implemented & Built |
| `/app/inbox` | Core App | `/api/saas/inbox` | Implemented & Built |
| `/app/customers` | Core App | `/api/crm/leads` | Implemented & Built |
| `/app/campaigns` | Core App | `/api/saas/campaigns` | Implemented & Built |
| `/app/analytics` | Core App | `/api/content`, `/api/crm/leads`, `/api/saas/campaigns` | Implemented & Built |
| `/app/agents` | Intelligence | `/api/saas/agents` | Implemented & Built |
| `/app/automation` | Automation | `/api/saas/workflows` | Implemented & Built |
| `/app/brand` | Brand DNA | `/api/brand/profile` | Implemented & Built |
| `/app/media` | Media | `/api/saas/media` | Implemented & Built |
| `/app/channels` | Channels | `/api/platforms/accounts`, `/api/channels/telegram`, `/api/channels/whatsapp` | Implemented & Built |
| `/app/team` | Management | `/api/saas/team` | Implemented & Built |
| `/app/billing` | Management | `/api/saas/billing` | Implemented & Built |
| `/app/notifications` | Management | `/api/saas/notifications` | Implemented & Built |
| `/app/security` | Security | `/api/saas/security`, `/api/audit-logs` | Implemented & Built |
| `/app/settings` | Settings | `/api/saas/workspaces` | Implemented & Built |
