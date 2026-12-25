# M.GH.AL Content OS — Information Architecture

## Public Surface (Unauthenticated)
- `/` — Public Landing Page (10 enterprise sections, zero fabricated testimonials/stats)
- `/pricing` — Dynamic server-configured plan & quota comparison
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/accept-invitation` — Authentication & recovery flows
- `/onboarding` — 7-step resumable workspace onboarding journey

## Authenticated Application Shell (`/app/*`)
Desktop RTL right-side sidebar (LTR left-side in English) organized into 6 logical groups across 18 screens:
1. **Main**: `/app` (Home), `/app/create` (Content Studio)
2. **Marketing & Content**: `/app/content`, `/app/calendar`, `/app/campaigns`, `/app/media`, `/app/brand`
3. **Customer Communication**: `/app/inbox`, `/app/customers`, `/app/channels`
4. **Intelligence & Automation**: `/app/agents`, `/app/automation`
5. **Analytics**: `/app/analytics`
6. **Workspace Management**: `/app/team`, `/app/billing`, `/app/notifications`, `/app/security`, `/app/settings`

## Mobile-First Navigation
5-slot bottom bar: **Home**, **Calendar**, **Create** (visually prominent), **Inbox**, **More** (drawer exposing all remaining modules with >= 44px touch targets and zero horizontal overflow).
