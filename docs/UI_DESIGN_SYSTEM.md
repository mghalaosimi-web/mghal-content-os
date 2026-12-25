# M.GH.AL Content OS — UI Design System

## Color Tokens
- **Navy Primary**: `#0F1C2E`
- **Royal Blue**: `#1B365D`
- **Antique Gold Accent**: `#B48A3E`
- **Light Canvas / Surface**: `#F4F6F9` / `#FFFFFF`
- **Dark Canvas / Surface**: `#0B1320` / `#111D30` (`[data-theme="dark"]`)
- **Semantic Colors**: Success `#047857`, Warning `#B45309`, Error `#B91C1C`

## Typography & Direction
- Arabic RTL primary font: `IBM Plex Sans Arabic`
- English LTR companion font: `Inter`
- Runtime RTL/LTR switching via `UiPreferencesProvider` (`document.documentElement.dir` and `lang`).

## Icons & Reusable Components
- Unified Lucide-geometry SVG icon family (`src/components/ui/LucideIcons.tsx`) with `strokeWidth=1.75` and accessible ARIA labels.
- Core components (`src/components/ui/DesignSystem.tsx`): `PrimaryButton`, `SecondaryButton`, `DestructiveButton`, `IconButton`, `StatusBadge`, `MetricCard`, `EmptyState`, `LoadingSkeleton`, `SearchInput`, `Tabs`, `ConfirmationDialog`.
- Accessibility: WCAG 2.2 AA focus-visible gold outlines, `prefers-reduced-motion` support, minimum 44×44px interactive touch targets.
