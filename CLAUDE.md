# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # Start Vite dev server (http://localhost:5173/app/)
pnpm build        # TypeScript check + Vite bundle
pnpm lint         # ESLint with auto-fix
pnpm gen          # Regenerate API client (requires VPN/internal network at 10.0.0.10:8000)
pnpm storybook    # Start component workbench on port 6006
pnpm test         # Run Vitest (headless browser)
```

Pre-commit runs ESLint auto-fix on staged files via lint-staged.

## Architecture

**Stack**: React 19, TypeScript, Vite, TanStack Router + Query + Form, Tailwind CSS 4, Shadcn/UI, Zustand.

**App base path**: `/app/` — all routes and links must respect this prefix.

### Key Layers

- **`src/client/`** — Auto-generated OpenAPI-TS client + TanStack Query hooks. **Never edit manually.** Regenerate with `pnpm gen`.
- **`src/routes/`** — File-based routing via TanStack Router. `__root.tsx` is the app shell (QueryClient, ThemeProvider, Toaster). `_workbenchLayout.tsx` is the main UI shell (sidebar + header). Underscore-prefixed files create pathless layout routes. `routeTree.gen.ts` is auto-generated — never edit it.
- **`src/components/`** — Feature components. `ui/` contains Shadcn/UI primitives (ESLint ignores this dir). `events/` is the most complex subsystem.
- **`src/hooks/data/`** — Custom data-fetching hooks wrapping generated query hooks.
- **`src/lib/client.ts`** — Axios instance with JWT refresh interceptors (auto-retry on 401).

### State Management

- **Server state**: TanStack Query — use generated hooks from `@/client/@tanstack/react-query/`
- **Complex local state**: Zustand — created per-instance (not global) to avoid state leakage
- **Global UI**: React Context (theme, sidebar)

Prefer TanStack Query hooks inside components over router loaders. Use `Suspense` boundaries for data-fetching components.

### Events & KYC System (`src/components/events/`)

Container-View architecture. `EventGridContainer` orchestrates data and branches based on `eventInfo.requireKyc`:
- `true` → `KycDialogContainer` (Zustand state machine: `prompt → methodSelection → pending → success/failed`)
- `false` → `EventJoinDialogContainer`

Invalidate `useEvents` query after successful KYC or event joining. KYC store must reset on dialog close to avoid stale state.

## Conventions

- **Imports**: Use `@/` alias for `src/`
- **Style**: Antfu ESLint — 2 spaces, single quotes, semicolons
- **Types**: `any` is forbidden; use `unknown` or proper types
- **Tests**: Create `.stories.tsx` files in `src/stories/` — no separate test folder
- **API calls**: Always use generated hooks from `@/client`, never raw fetch/axios
- **`src/App.tsx`**: Unused — ignore it

## Development Notes

- API proxy: `/app/api/*` → `http://10.0.0.10:8000` (internal network/VPN required for `pnpm gen` and full API access)
- Auth: Managed via JWT + refresh tokens; `useUserInfo` suspense query handles auth state
- Production: Multi-stage Docker build (Node builder → Caddy runtime), Caddy serves at port 3000
