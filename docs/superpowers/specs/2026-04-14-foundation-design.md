# Foundation — Design

**Date:** 2026-04-14
**Milestone:** #1 of the cms-client → SvelteKit rewrite
**Status:** Approved

## Context

The existing `~/Projects/cms-client` is a React 19 SPA using TanStack Router + Query + Form, shadcn/UI, Radix, Zustand, and an OpenAPI-generated axios client. It is being rewritten (not ported 1:1) into this SvelteKit project.

The rewrite is decomposed into seven sequential milestones, each with its own spec → plan → implementation cycle:

1. **Foundation** (this spec) — app shell, API client, auth, workbench layout
2. Profile
3. Events (user-facing)
4. Admin events
5. Admin users & stats
6. Check-in / QR scanner
7. Polish (Storybook-equivalent, container/Caddy updates, etc.)

## Goal

Ship a login-gated SvelteKit app that later milestones can slot features into. Foundation delivers: working auth (magic link + httpOnly cookies + auto-refresh), the workbench shell (DaisyUI drawer sidebar + navbar), the generated API client wired for server-side use, and basic testing rails. No feature routes yet — just the frame.

## Stack

- **SvelteKit 2** on **Svelte 5** (runes), `adapter-node`, `paths.base = '/app'`
- **DaisyUI 5** with the existing custom dark theme in `src/routes/layout.css`; dark-only, no toggle
- **API**: `@hey-api/openapi-ts` generating a plain fetch SDK (no TanStack Query equivalent); called from `+page.server.ts` loads and form actions
- **Auth**: httpOnly cookies for access + refresh tokens, read in `hooks.server.ts`, auto-refresh server-side (access token is short-lived — ~15s)
- **Forms**: `sveltekit-superforms` + Zod
- **UI primitives**: `bits-ui` for behavior, DaisyUI classes for style
- **Icons**: `@lucide/svelte`
- **CAPTCHA**: `svelte-turnstile` for Cloudflare Turnstile
- **Result types**: `option-t` (`Result<T, E>` via `plain_result`) for unified SDK error handling
- **Testing**: Vitest + Playwright. Storybook-equivalent not considered.

## Directory Layout

```
src/
├── app.d.ts                    # App.Locals: user, accessToken
├── app.html
├── hooks.server.ts             # Session read + proactive refresh + guard
├── lib/
│   ├── api/                    # Generated SDK (pnpm gen target — DO NOT EDIT; prettier + eslint ignored)
│   │   ├── client.gen.ts
│   │   ├── sdk.gen.ts
│   │   ├── types.gen.ts
│   │   └── zod.gen.ts
│   ├── server/
│   │   ├── api.ts              # createApiClient(event) — SDK + 401 interceptor + refresh/retry
│   │   ├── session.ts          # cookie helpers + single-flight refresh
│   │   └── errors.ts           # SDK error → SvelteKit error() / fail() mapper
│   ├── components/
│   │   └── ui/                 # Bits UI + DaisyUI wrappers (added as feature milestones need them)
│   ├── nav.ts                  # Sidebar nav items (mirrors React navData.ts)
│   ├── stores/                 # Svelte 5 runes classes (replaces Zustand; empty in Foundation)
│   └── utils/                  # cn(), formatters (empty/minimal in Foundation)
├── routes/
│   ├── +layout.svelte          # <html data-theme="dark">, Toaster slot
│   ├── +layout.server.ts       # surfaces locals.user to all pages
│   ├── +error.svelte           # global error page
│   ├── authorize/
│   │   ├── +page.server.ts     # superforms load + magic-link action
│   │   └── +page.svelte        # email + Turnstile form
│   ├── token/
│   │   └── +page.server.ts     # code exchange → set cookies → redirect
│   ├── magic-link-sent/
│   │   └── +page.svelte        # "check your email"
│   ├── logout/
│   │   └── +page.server.ts     # POST action: clear cookies → redirect
│   └── (app)/
│       ├── +layout.server.ts   # requireUser(); returns user + nav
│       ├── +layout.svelte      # DaisyUI drawer shell (navbar + sidebar)
│       └── +page.svelte        # placeholder dashboard
├── static/
└── openapi-ts.config.ts        # adapted from React project
```

## Request Lifecycle

```
Browser → SvelteKit node server
  hooks.server.ts
    1. Read access_token cookie → event.locals.accessToken
    2. If token present: api.getUserInfo() (interceptor refreshes+retries on 401)
    3. Set event.locals.user from result (or null on failure)
  +layout.server.ts (root)
    return { user: locals.user }
  (app)/+layout.server.ts
    if (!locals.user) throw redirect(303, '/app/authorize?redirect_to=…')
  +page.server.ts (per route)
    const api = createApiClient(event)    // injects Authorization + event.fetch
    return { data: await loadSdk(() => someEndpoint({ client: api })) }
  +page.svelte
    renders server-provided data; zero client fetching in the golden path
```

Form submissions: `+page.server.ts` `actions` → superforms validates → SDK call → `redirect(303)` or typed `fail()` back to the form.

## Auth Flow

### Magic-link OAuth (preserved from React app)

1. **`/authorize`** — login form.
   - `load`: if `locals.user` exists, `redirect(303, '/')`. Else build OAuth params (`client_id='org_client'`, `response_type='code'`, `redirect_uri=${origin}/app/token`, freshly-generated `state`), store `state` in an httpOnly `oauth_state` cookie (CSRF pin), and return a superforms instance seeded with a Zod email schema.
   - Form action: validates `{ email, turnstile_token }`, calls `api.postAuthMagicLink({ email, turnstile_token, client_id, redirect_uri, state })`, redirects to `/app/magic-link-sent?email=…`.
   - Turnstile widget on the client via `svelte-turnstile`; token posted as a hidden form field. In dev, short-circuits to the literal string `turnstile_token` (matching React behavior).
2. **`/magic-link-sent`** — static screen. If `email` search param missing, redirect to `/authorize`.
3. **`/token?code=…`** — magic-link callback.
   - `load`: validates `code`, reads `oauth_state` cookie (backend validates `state` on its side too), calls `api.postAuthToken({ code })`. On success: `setSessionCookies(cookies, { access_token, refresh_token })` then `redirect(303, validatedRedirectTo ?? '/')`. On failure: `redirect(303, '/app/authorize?error=invalid_code')`.
4. **`/logout`** — POST-only form action: clear cookies → `redirect(303, '/app/authorize')`.

### Cookies

| Name            | Attributes                                              | Purpose                      |
| --------------- | ------------------------------------------------------- | ---------------------------- |
| `access_token`  | httpOnly, secure, sameSite=lax, path=/app               | short-lived bearer (~15s)    |
| `refresh_token` | httpOnly, secure, sameSite=lax, path=/app               | long-lived refresh           |
| `oauth_state`   | httpOnly, secure, sameSite=lax, path=/app, maxAge=10min | CSRF pin for magic-link flow |

### Auto-refresh (15-second access tokens)

**Reactive-only.** Refresh happens inside `createApiClient(event)`'s response interceptor: on 401, single-flight refresh, update cookies + `event.locals.accessToken`, retry the request once. `hooks.server.ts` stays minimal and does not decode the JWT — the backend's 401 is the single source of truth for token validity.

```ts
// hooks.server.ts
export const handle: Handle = async ({ event, resolve }) => {
	event.locals.accessToken = event.cookies.get('access_token') ?? null;
	event.locals.user = null;
	if (event.locals.accessToken) {
		const api = createApiClient(event);
		// This call itself triggers refresh+retry via the interceptor if the token is stale.
		event.locals.user = await api
			.getUserInfo()
			.then((r) => r.data?.data ?? null)
			.catch(() => null);
	}
	return resolve(event);
};
```

```ts
// lib/server/api.ts — relevant interceptor
client.interceptors.response.use(async (response, request, options) => {
	if (response.status !== 401 || request.url.includes('/auth/refresh')) return response;
	const refresh = event.cookies.get('refresh_token');
	if (!refresh) return response;
	const fresh = await refreshSingleFlight(refresh, event.fetch);
	if (!fresh) {
		clearSessionCookies(event.cookies);
		return response;
	}
	setSessionCookies(event.cookies, fresh);
	event.locals.accessToken = fresh.access_token;
	const headers = new Headers(request.headers);
	headers.set('Authorization', `Bearer ${fresh.access_token}`);
	return event.fetch(request.url, {
		method: request.method,
		headers,
		body: options.serializedBody ?? options.body,
		signal: request.signal
	});
});
```

**Single-flight refresh** — an in-memory `Map<refresh_token, Promise<TokenPair>>` in `lib/server/session.ts` collapses concurrent refreshes within a single Node process to one backend call. Fine for `adapter-node` single-process deployment. Entries are deleted on settle.

**No JWT decoding.** Cookie-vs-JWT desync bugs are impossible because we never attempt to predict validity — we just try, and react to the backend's verdict.

**Backend assumption** — refresh-token rotation must tolerate at least one grace use of an old refresh token to avoid racing two near-simultaneous tabs into a deadlock. Documented here as an integration requirement.

## Workbench Shell

The `(app)/+layout.svelte` renders the DaisyUI drawer pattern the user specified — responsive, icon-only when collapsed, full-width when open, `lg:drawer-open` so it's persistent on desktop and toggleable on mobile:

```svelte
<script lang="ts">
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { mainNav, secondaryNav } from '$lib/nav';
	let { data, children } = $props();
</script>

<div class="drawer lg:drawer-open">
	<input id="app-drawer" type="checkbox" class="drawer-toggle" />
	<div class="drawer-content flex flex-col">
		<nav class="navbar w-full bg-base-300">
			<label for="app-drawer" class="btn btn-square btn-ghost lg:hidden" aria-label="open sidebar">
				<!-- hamburger -->
			</label>
			<div class="px-4">Nix CN CMS</div>
			<div class="ml-auto">
				<!-- user avatar menu (bits-ui DropdownMenu with logout form) -->
			</div>
		</nav>
		<main class="p-4">{@render children()}</main>
	</div>

	<div class="drawer-side is-drawer-close:overflow-visible">
		<label for="app-drawer" class="drawer-overlay" aria-label="close sidebar"></label>
		<div class="flex min-h-full flex-col bg-base-200 is-drawer-close:w-14 is-drawer-open:w-64">
			<ul class="menu w-full grow">
				{#each mainNav as item (item.url)}
					<li>
						<a
							href="{base}{item.url}"
							class="is-drawer-close:tooltip is-drawer-close:tooltip-right"
							class:menu-active={page.url.pathname === base + item.url}
							data-tip={item.title}
						>
							<item.icon class="size-4" />
							<span class="is-drawer-close:hidden">{item.title}</span>
						</a>
					</li>
				{/each}
			</ul>
			<div class="m-2 is-drawer-close:tooltip is-drawer-close:tooltip-right" data-tip="Toggle">
				<label for="app-drawer" class="btn btn-circle btn-ghost is-drawer-open:rotate-y-180">
					<!-- toggle icon -->
				</label>
			</div>
		</div>
	</div>
</div>
```

`src/lib/nav.ts` mirrors the React `navData.ts` (main: 工作台, 活动列表; secondary: 个人资料). Admin nav items are permission-gated and added in milestone 4.

## Error Handling

All hey-api SDK calls go through helpers in `lib/server/errors.ts` so error normalization is a single code path.

**Primitives**:

- `normalizeSdkError(err)` → `{ status, message }`. Handles three cases: transport errors (fetch threw) are prefixed `网络错误: …`; backend envelopes `{ status, msg?, message? }` are unwrapped as-is; unknown shapes fall back to `status=500`.
- `callSdk(() => sdkFn(...))` → `Promise<Result<T, NormalizedError>>` using `option-t`'s `plain_result`. Collapses the SDK's `{ data?, error? }` shape + transport `try/catch` into one tagged value.
- `loadSdk(() => sdkFn(...))` → `Promise<T>`. Convenience for load functions: throws SvelteKit `error(status, message)` on failure.

**Usage**:

```ts
// In a form action — keep user input, surface inline
const result = await callSdk(() => postAuthMagic({ client: api, body }));
if (isErr(result)) return setError(form, '', unwrapErr(result).message);
const data = unwrapOk(result);

// In a load function — trigger the +error.svelte boundary
const data = await loadSdk(() => getEvents({ client: api }));
```

**Rule**: never read `result.error` / `result.data` directly from an SDK call, and never hand-roll `try/catch` around one. Always go through `callSdk` / `loadSdk`.

- `+error.svelte` at the root renders a DaisyUI-styled error page.
- Client runtime errors caught by the nearest `+error.svelte` boundary.

## Tooling

- **`src/lib/api/`** is generated code. Add to `.prettierignore` and `eslint.config.js` ignore patterns so regeneration doesn't produce lint noise or formatting churn.

## Testing

- **Vitest** — unit tests for `lib/server/session.ts` (cookie helpers, single-flight semantics).
- **Playwright** — one smoke test: anonymous visit to `/app/` redirects to `/app/authorize`, submitting an email (with mocked backend) lands on `/app/magic-link-sent`.
- Storybook / component-story tooling deferred to milestone 7.

## Deployment

- `adapter-node` builds to `build/`, runs via `node build` on port 3000.
- Containerfile + Caddy config updates are out of scope for Foundation; kept in a later polish milestone once feature parity is closer.

## Verification (what "done" looks like)

- `pnpm dev` serves `/app/`; anonymous visit redirects to `/app/authorize`.
- `/app/authorize` renders email form + Turnstile; submit (against real or mocked backend) lands on `/app/magic-link-sent?email=…`.
- `/app/token?code=…` exchanges the code, sets cookies, redirects into the app.
- Authenticated `/app/` renders the DaisyUI drawer shell; sidebar persistent on ≥lg, hamburger-toggleable below; icon-only collapsed state with tooltips; expanded state shows labels; active route highlighted.
- Reload while logged in: still logged in, no flash.
- Access token expiring mid-session triggers transparent server-side refresh; no user-visible loading.
- Logout clears cookies; back button does not restore a session.
- `pnpm gen` regenerates `src/lib/api/` from the backend OpenAPI spec.
- `pnpm check` passes (svelte-check + tsc).
- One Vitest test and one Playwright smoke test pass.
- Dark theme renders; no FOUC on reload.

## Out of Scope (deferred to later milestones)

- Feature routes: events, profile, admin, check-in
- Light theme / theme toggle
- Admin-gated nav items
- Storybook-equivalent component workbench
- Charts, markdown editor, QR scanner, DnD (evaluated per feature milestone)
- Container / Caddy config updates
- Acting as an OAuth provider for external clients
- Password or social login
- Session revocation UI
- Horizontal scaling of the Node server (single-flight refresh is per-process)

## API Base URL

The backend is always reachable via the SvelteKit app's own origin — the Vite dev proxy (`vite.config.ts`) and Caddy in production both route `/app/api/*` to the upstream. So `createApiClient` hardcodes `baseUrl = ${event.url.origin}/app/api/v1`; there is no `API_BASE_URL` env variable. If the backend ever needs to be hit from a different origin without a reverse proxy, reintroduce an env override then.

## Integration Assumptions (backend)

- `/auth/magic`, `/auth/token`, `/auth/refresh`, `/user/info` exist and match the current React client's expectations.
- Access token is a JWT with an `exp` claim (confirmed).
- Refresh-token rotation tolerates one grace use of the previous refresh_token to handle concurrent-tab races.
