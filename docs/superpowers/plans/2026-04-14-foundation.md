# Foundation Implementation Plan

> **Status:** Executed on branch `foundation` (2026-04-14). See the **Post-execution deviations** section at the bottom for what changed between plan and ship.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a login-gated SvelteKit app with DaisyUI drawer shell, magic-link auth (httpOnly cookies + server-side auto-refresh for ~15s access tokens), generated fetch SDK wired for server-side use, and Vitest + Playwright rails.

**Architecture:** SSR-first. Every request flows through `hooks.server.ts` which reads cookies, proactively refreshes the JWT access token if it's within 3s of expiry (single-flight per process), fetches user info, and attaches both to `event.locals`. Routes under the `(app)` group require a user; unauthenticated requests redirect to `/app/authorize`. Forms use `sveltekit-superforms` + Zod; the workbench shell uses DaisyUI's `is-drawer-open`/`is-drawer-close` icon-only collapsing sidebar pattern.

**Tech Stack:** SvelteKit 2, Svelte 5 (runes), TypeScript, `adapter-node`, DaisyUI 5, TailwindCSS 4, `@hey-api/openapi-ts`, `sveltekit-superforms`, Zod, `bits-ui`, `@lucide/svelte`, `svelte-turnstile`, Vitest, Playwright.

**Spec reference:** `docs/superpowers/specs/2026-04-14-foundation-design.md`

---

## Notes for the implementer

- Backend endpoint summary (OpenAPI spec at `http://10.0.0.10:8000/swagger/doc.json`, requires VPN):
  - `POST /auth/magic` — body `{ email, client_id, redirect_uri, state?, turnstile_token, client_ip? }` → `{ uri }`
  - `POST /auth/token` — body `{ code }` → `{ access_token, refresh_token }` (wrapped in `{ status, data }`)
  - `POST /auth/refresh` — body `{ refresh_token }` → `{ access_token, refresh_token }` (same wrapper)
  - `GET /user/info` — requires `Authorization: Bearer <jwt>`
- API base URL at runtime: `/app/api/v1/` (Vite dev proxy configured in Task 3). Containerized prod serves the SvelteKit node adapter behind Caddy which proxies `/app/api/v1/*` to the backend.
- Response envelope: `{ status: UtilsRespStatus, data: T }`. The generated SDK unwraps via `.data` on the returned object.
- All commits use `feat:`/`chore:`/`docs:`/`test:` prefix, imperative mood, with `Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>` trailer.
- Run `pnpm check` before every commit; the plan only calls it out at milestone-end tasks to avoid noise.
- If `pnpm gen` can't reach the backend (no VPN), copy `src/client/{client.gen.ts,sdk.gen.ts,types.gen.ts,zod.gen.ts,index.ts}` from `~/Projects/cms-client/src/client/` into `src/lib/api/` as a one-time bootstrap. Task 2 covers both paths.
- **DaisyUI 5 idioms used in this plan** (so the implementer recognizes them):
  - `drawer` + `drawer-toggle` + `drawer-side` + `drawer-content` for the responsive shell; modifier `lg:drawer-open` keeps the drawer open on desktop; state variants `is-drawer-open:…` / `is-drawer-close:…` let us style icon-only vs full-width collapse without JS
  - `navbar` split into `navbar-start` and `navbar-end` regions; `dropdown dropdown-end` + `tabindex="0"` trigger + `dropdown-content` popover for the user menu
  - `menu menu-md` with `menu-active` on the active anchor and `menu-title` for labels; `is-drawer-close:tooltip is-drawer-close:tooltip-right` + `data-tip` for collapsed-state tooltips
  - `hero` + `hero-content` for full-screen centered layouts (auth pages, error)
  - `card card-border bg-base-100` + `card-body` + `card-title` + `card-actions` for form cards
  - `fieldset fieldset` > `legend fieldset-legend` + `label input` (composite input with child icon and `<input class="grow">`) + conditional `input-error` class for error state; `fieldset-label text-error` for hint text
  - `alert alert-soft alert-{info,error,success}` for inline status messages
  - `btn btn-primary btn-block` / `btn btn-ghost btn-circle` / `btn btn-square` variants; inline `span.loading.loading-spinner` during submission
  - `stats stats-vertical lg:stats-horizontal` with `stat-figure`, `stat-title`, `stat-value`, `stat-desc`
  - `avatar avatar-placeholder` + inner `<div class="bg-neutral text-neutral-content w-10 rounded-full">` for initial-letter avatars (no image required)

---

## File Structure

**New files:**

- `openapi-ts.config.ts` — SDK generation config
- `.prettierignore`, `eslint.config.js` updates — ignore generated SDK
- `src/app.d.ts` — `App.Locals` (modify existing)
- `src/hooks.server.ts`
- `src/lib/server/session.ts` — cookie helpers, single-flight refresh
- `src/lib/server/api.ts` — `createApiClient(event)` with 401 refresh+retry interceptor
- `src/lib/server/errors.ts` — SDK error → SvelteKit error mapper
- `src/lib/api/*.gen.ts` — generated SDK (produced by `pnpm gen`)
- `src/lib/nav.ts` — sidebar navigation items
- `src/lib/schemas/auth.ts` — Zod schemas for forms
- `src/routes/+layout.server.ts` — expose `locals.user`
- `src/routes/+error.svelte`
- `src/routes/authorize/+page.server.ts`, `src/routes/authorize/+page.svelte`
- `src/routes/magic-link-sent/+page.svelte`
- `src/routes/token/+page.server.ts`
- `src/routes/logout/+page.server.ts`, `src/routes/logout/+page.svelte`
- `src/routes/(app)/+layout.server.ts`, `src/routes/(app)/+layout.svelte`
- `src/routes/(app)/+page.svelte`
- `src/lib/server/session.test.ts`
- `vitest.config.ts`, `playwright.config.ts`, `tests/e2e/auth.spec.ts`
- `.env.example`

**Modified files:**

- `package.json` — add deps + scripts
- `svelte.config.js` — `paths.base = '/app'`
- `vite.config.ts` — dev proxy for `/app/api`
- `src/routes/+page.svelte` — delete (replaced by `(app)/+page.svelte`)
- `src/routes/+layout.svelte` — minor: ensure `data-theme="dark"` on `<html>`

---

## Task 1: Install dependencies and configure ignores

**Files:**

- Modify: `package.json`
- Create: `.prettierignore`
- Modify: `eslint.config.js`
- Modify: `svelte.config.js`

- [ ] **Step 1: Install runtime dependencies**

```bash
pnpm add sveltekit-superforms zod@^3 bits-ui @lucide/svelte svelte-turnstile @hey-api/client-fetch
```

- [ ] **Step 2: Install dev dependencies**

```bash
pnpm add -D @hey-api/openapi-ts @playwright/test @vitest/ui vitest jsdom
```

- [ ] **Step 3: Add `gen`, `test`, `test:e2e`, `test:unit` scripts to `package.json`**

Edit the `scripts` block so it becomes:

```json
"scripts": {
  "dev": "vite dev",
  "build": "vite build",
  "preview": "vite preview",
  "prepare": "svelte-kit sync || echo ''",
  "check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
  "check:watch": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --watch",
  "lint": "prettier --check . && eslint .",
  "format": "prettier --write .",
  "gen": "openapi-ts",
  "test": "pnpm test:unit && pnpm test:e2e",
  "test:unit": "vitest run",
  "test:e2e": "playwright test"
}
```

- [ ] **Step 4: Configure base path in `svelte.config.js`**

Open `svelte.config.js` and add a `kit.paths.base` entry:

```js
import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter(),
		paths: { base: '/app' }
	}
};
```

- [ ] **Step 5: Create `.prettierignore` to exclude generated SDK and build output**

```
# Generated
src/lib/api/**
build/
.svelte-kit/
node_modules/
pnpm-lock.yaml
```

- [ ] **Step 6: Update `eslint.config.js` to ignore generated SDK**

Find the `ignores` entry (or add a new config object if absent) and include `'src/lib/api/**'`:

```js
// eslint.config.js (relevant slice)
{
	ignores: ['build/', '.svelte-kit/', 'dist/', 'src/lib/api/**'];
}
```

- [ ] **Step 7: Verify**

```bash
pnpm install
pnpm check
```

Expected: `pnpm check` passes (there may be type errors for unused deps; acceptable at this stage).

- [ ] **Step 8: Commit**

```bash
git add package.json pnpm-lock.yaml .prettierignore eslint.config.js svelte.config.js
git commit -m "chore: install Foundation dependencies and configure base path"
```

---

## Task 2: Generate the API SDK

**Files:**

- Create: `openapi-ts.config.ts`
- Create: `src/lib/api/` (via `pnpm gen`)
- Create: `.env.example`
- Modify: `vite.config.ts`

- [ ] **Step 1: Create `openapi-ts.config.ts`**

```ts
import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
	input: 'http://10.0.0.10:8000/swagger/doc.json',
	output: 'src/lib/api',
	plugins: [
		'@hey-api/client-fetch',
		'@hey-api/typescript',
		'zod',
		{ name: '@hey-api/transformers', dates: true },
		{ name: '@hey-api/sdk', transformer: true }
	]
});
```

No TanStack Query plugin — we call the SDK directly from `+page.server.ts` load functions.

- [ ] **Step 2: Configure the Vite dev proxy**

Open `vite.config.ts` and replace with:

```ts
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		proxy: {
			'/app/api': {
				target: 'http://10.0.0.10:8000',
				changeOrigin: true,
				rewrite: (path) => path.replace(/^\/app\/api/, '/api')
			}
		}
	}
});
```

(Adjust `rewrite` if the backend expects `/api/v1/`; inspect the React project's `vite.config.ts` if uncertain.)

- [ ] **Step 3: Create `.env.example`**

```
# Backend (server-side only, injected via $env/static/private)
API_BASE_URL=http://10.0.0.10:8000/api/v1
PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAACI5pu-lNWFc6Wu1
TURNSTILE_SECRET_KEY=
```

Copy to `.env` locally for dev. `PUBLIC_` prefix is required for client-visible envs in SvelteKit.

- [ ] **Step 4: Generate the SDK**

```bash
pnpm gen
```

If the backend is unreachable (no VPN), fall back to:

```bash
mkdir -p src/lib/api
cp ~/Projects/cms-client/src/client/{client.gen.ts,sdk.gen.ts,types.gen.ts,zod.gen.ts,index.ts} src/lib/api/
```

Then adjust any remaining React-Query imports by deleting files or subdirectories related to TanStack Query inside `src/lib/api/` (e.g., `src/lib/api/@tanstack/`).

- [ ] **Step 5: Verify the SDK compiles**

```bash
pnpm check
```

Expected: no errors from `src/lib/api/`.

- [ ] **Step 6: Commit**

```bash
git add openapi-ts.config.ts vite.config.ts .env.example src/lib/api/
git commit -m "feat: generate fetch-based API SDK and wire dev proxy"
```

---

## Task 3: Configure Vitest

**Files:**

- Create: `vitest.config.ts`

- [ ] **Step 1: Create `vitest.config.ts`**

```ts
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		environment: 'node'
	}
});
```

- [ ] **Step 2: Verify no tests pass vacuously**

```bash
pnpm test:unit
```

Expected: `No test files found` (exits 0 or 1 depending on vitest config — either is fine; the subsequent task adds the first test).

- [ ] **Step 3: Commit**

```bash
git add vitest.config.ts
git commit -m "chore: configure vitest"
```

---

## Task 4: Session cookie helpers and single-flight refresh (TDD)

**Files:**

- Create: `src/lib/server/session.ts`
- Create: `src/lib/server/session.test.ts`

- [ ] **Step 1: Write the failing test**

`src/lib/server/session.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
	setSessionCookies,
	clearSessionCookies,
	refreshSingleFlight,
	__resetSingleFlight
} from './session';
import type { Cookies } from '@sveltejs/kit';

function mockCookies() {
	const store = new Map<string, { value: string; opts: any }>();
	return {
		get: (name: string) => store.get(name)?.value,
		set: vi.fn((name: string, value: string, opts: any) => store.set(name, { value, opts })),
		delete: vi.fn((name: string, opts: any) => store.delete(name)),
		getAll: () => [...store.entries()].map(([name, { value }]) => ({ name, value })),
		serialize: () => ''
	} as unknown as Cookies & { set: any; delete: any };
}

describe('setSessionCookies', () => {
	it('sets access_token and refresh_token with secure httpOnly attributes', () => {
		const cookies = mockCookies();
		setSessionCookies(cookies, { access_token: 'a', refresh_token: 'r' });
		expect(cookies.set).toHaveBeenCalledWith(
			'access_token',
			'a',
			expect.objectContaining({
				httpOnly: true,
				secure: true,
				sameSite: 'lax',
				path: '/app'
			})
		);
		expect(cookies.set).toHaveBeenCalledWith(
			'refresh_token',
			'r',
			expect.objectContaining({
				httpOnly: true,
				secure: true,
				sameSite: 'lax',
				path: '/app'
			})
		);
	});
});

describe('clearSessionCookies', () => {
	it('deletes access_token, refresh_token, and oauth_state', () => {
		const cookies = mockCookies();
		clearSessionCookies(cookies);
		expect(cookies.delete).toHaveBeenCalledWith('access_token', { path: '/app' });
		expect(cookies.delete).toHaveBeenCalledWith('refresh_token', { path: '/app' });
		expect(cookies.delete).toHaveBeenCalledWith('oauth_state', { path: '/app' });
	});
});

describe('refreshSingleFlight', () => {
	beforeEach(() => __resetSingleFlight());

	it('calls refresh once when two callers race with the same token', async () => {
		let calls = 0;
		const fakeFetch = vi.fn(async () => {
			calls++;
			await new Promise((r) => setTimeout(r, 10));
			return new Response(
				JSON.stringify({ data: { access_token: 'new_a', refresh_token: 'new_r' } }),
				{ status: 200 }
			);
		}) as any;
		const [a, b] = await Promise.all([
			refreshSingleFlight('rt', fakeFetch),
			refreshSingleFlight('rt', fakeFetch)
		]);
		expect(calls).toBe(1);
		expect(a).toEqual({ access_token: 'new_a', refresh_token: 'new_r' });
		expect(b).toEqual(a);
	});

	it('returns null and clears the in-flight entry on non-2xx', async () => {
		const fakeFetch = vi.fn(async () => new Response('', { status: 401 })) as any;
		const first = await refreshSingleFlight('bad', fakeFetch);
		const second = await refreshSingleFlight('bad', fakeFetch);
		expect(first).toBeNull();
		expect(second).toBeNull();
		expect(fakeFetch).toHaveBeenCalledTimes(2);
	});
});
```

- [ ] **Step 2: Run — expect failure**

```bash
pnpm test:unit
```

Expected: Module not found on `./session`.

- [ ] **Step 3: Implement `src/lib/server/session.ts`**

```ts
import type { Cookies } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

export type TokenPair = { access_token: string; refresh_token: string };

const COOKIE_OPTS = {
	httpOnly: true,
	secure: true,
	sameSite: 'lax',
	path: '/app'
} as const;

export function setSessionCookies(cookies: Cookies, tokens: TokenPair) {
	cookies.set('access_token', tokens.access_token, COOKIE_OPTS);
	cookies.set('refresh_token', tokens.refresh_token, COOKIE_OPTS);
}

export function clearSessionCookies(cookies: Cookies) {
	cookies.delete('access_token', { path: '/app' });
	cookies.delete('refresh_token', { path: '/app' });
	cookies.delete('oauth_state', { path: '/app' });
}

export function setOAuthStateCookie(cookies: Cookies, state: string) {
	cookies.set('oauth_state', state, { ...COOKIE_OPTS, maxAge: 600 });
}

// Single-flight refresh: collapse concurrent refreshes keyed on the incoming refresh token.
const inFlight = new Map<string, Promise<TokenPair | null>>();

export function __resetSingleFlight() {
	inFlight.clear();
}

export async function refreshSingleFlight(
	refreshToken: string,
	fetcher: typeof fetch
): Promise<TokenPair | null> {
	const existing = inFlight.get(refreshToken);
	if (existing) return existing;

	const promise = (async (): Promise<TokenPair | null> => {
		try {
			const base = env.API_BASE_URL ?? '/app/api/v1';
			const res = await fetcher(`${base}/auth/refresh`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ refresh_token: refreshToken })
			});
			if (!res.ok) return null;
			const body = await res.json();
			const data = body?.data;
			if (!data?.access_token || !data?.refresh_token) return null;
			return { access_token: data.access_token, refresh_token: data.refresh_token };
		} catch {
			return null;
		} finally {
			inFlight.delete(refreshToken);
		}
	})();

	inFlight.set(refreshToken, promise);
	return promise;
}
```

- [ ] **Step 4: Run — expect pass**

```bash
pnpm test:unit
```

Expected: all tests pass (both jwt + session suites).

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/session.ts src/lib/server/session.test.ts
git commit -m "feat: add session cookie helpers and single-flight refresh"
```

---

## Task 5: App.Locals types

**Files:**

- Modify: `src/app.d.ts`

- [ ] **Step 1: Define `App.Locals`**

Replace the interior of `app.d.ts` with:

```ts
import type { UserInfoResponse } from '$lib/api';

declare global {
	namespace App {
		interface Locals {
			user: UserInfoResponse | null;
			accessToken: string | null;
		}
		interface PageData {
			user: UserInfoResponse | null;
		}
		// interface Error {}
		// interface Platform {}
	}
}

export {};
```

If `UserInfoResponse` isn't the exported name from `$lib/api`, inspect `src/lib/api/types.gen.ts` and use the correct export (likely `ServiceUserInfoResponse` or similar — grep the generated file).

- [ ] **Step 2: Verify**

```bash
pnpm check
```

Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add src/app.d.ts
git commit -m "feat: declare App.Locals user and accessToken"
```

---

## Task 6: Server API client factory with reactive refresh

**Files:**

- Create: `src/lib/server/api.ts`

All refresh logic lives here: on any 401 from the backend, the response interceptor triggers a single-flight refresh, rotates cookies + `event.locals.accessToken`, and retries the original request once with the new token. `hooks.server.ts` stays minimal and just calls `api.getUserInfo()` — refresh+retry is transparent to its callers.

- [ ] **Step 1: Implement the factory**

```ts
import type { RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '$lib/api/client.gen';
import { clearSessionCookies, refreshSingleFlight, setSessionCookies } from './session';

export function createApiClient(event: RequestEvent) {
	const client = createClient({
		baseUrl: env.API_BASE_URL ?? '/app/api/v1',
		fetch: event.fetch
	});

	client.interceptors.request.use((request) => {
		const token = event.locals.accessToken;
		if (token) request.headers.set('Authorization', `Bearer ${token}`);
		return request;
	});

	client.interceptors.response.use(async (response, request, options) => {
		if (response.status !== 401) return response;
		// Avoid recursion if the 401 came from the refresh endpoint itself.
		if (request.url.includes('/auth/refresh')) return response;

		const refresh = event.cookies.get('refresh_token');
		if (!refresh) return response;

		const fresh = await refreshSingleFlight(refresh, event.fetch);
		if (!fresh) {
			clearSessionCookies(event.cookies);
			return response;
		}

		setSessionCookies(event.cookies, fresh);
		event.locals.accessToken = fresh.access_token;

		const retryHeaders = new Headers(request.headers);
		retryHeaders.set('Authorization', `Bearer ${fresh.access_token}`);
		const fetchFn = options.fetch ?? event.fetch;
		return fetchFn(request.url, {
			method: request.method,
			headers: retryHeaders,
			body: (options.serializedBody ?? options.body) as BodyInit | null | undefined,
			signal: request.signal
		});
	});

	return client;
}
```

Note: if `createClient` is not exported from `$lib/api/client.gen`, inspect the generated file — hey-api typically exports a default `client` singleton and a `createClient` factory. If only the singleton exists, import `client`, call `client.setConfig({ baseUrl, fetch: event.fetch })` per request, and install the same interceptors.

- [ ] **Step 2: Verify**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/server/api.ts
git commit -m "feat: add per-request API client factory with 401 retry"
```

---

## Task 7: Error mapper

**Files:**

- Create: `src/lib/server/errors.ts`

- [ ] **Step 1: Implement the mapper**

```ts
import { error } from '@sveltejs/kit';

type SdkError = { error?: { status?: number; msg?: string; message?: string } | null } | unknown;

export function throwFromSdkError(err: unknown, fallback = 'Unexpected error'): never {
	if (isSdkError(err)) {
		const status = err.error?.status ?? 500;
		const msg = err.error?.msg ?? err.error?.message ?? fallback;
		throw error(status, msg);
	}
	throw error(500, fallback);
}

function isSdkError(
	v: unknown
): v is { error: { status?: number; msg?: string; message?: string } } {
	return typeof v === 'object' && v !== null && 'error' in (v as any);
}
```

- [ ] **Step 2: Verify**

```bash
pnpm check
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/server/errors.ts
git commit -m "feat: add SDK → SvelteKit error mapper"
```

---

## Task 8: hooks.server.ts

**Files:**

- Create: `src/hooks.server.ts`

Hooks is intentionally thin: read cookie, bootstrap `event.locals`, fetch user info via the API client (which handles refresh+retry on 401 for free). If `getUserInfo` returns null after the interceptor gave up, cookies have already been cleared inside the interceptor.

- [ ] **Step 1: Implement**

```ts
import type { Handle } from '@sveltejs/kit';
import { createApiClient } from '$lib/server/api';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.accessToken = event.cookies.get('access_token') ?? null;
	event.locals.user = null;

	if (event.locals.accessToken) {
		const api = createApiClient(event);
		// getUserInfo() goes through the interceptor, which refreshes + retries on 401.
		// Replace with the actual generated method name (grep src/lib/api/sdk.gen.ts for 'getUserInfo').
		const { data, error } = await api.getUserInfo();
		if (!error) {
			event.locals.user = data?.data ?? null;
		}
		// If error, interceptor has already cleared cookies when refresh failed.
		// event.locals.accessToken may still point at the old token, but we overwrite with null.
		if (!event.locals.user) {
			event.locals.accessToken = null;
		}
	}

	return resolve(event);
};
```

- [ ] **Step 2: Verify**

```bash
pnpm check
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks.server.ts
git commit -m "feat: add session hook with proactive JWT refresh"
```

---

## Task 9: Root layout server and shell

**Files:**

- Create: `src/routes/+layout.server.ts`
- Modify: `src/routes/+layout.svelte`
- Create: `src/routes/+error.svelte`
- Delete: `src/routes/+page.svelte`

- [ ] **Step 1: Create `src/routes/+layout.server.ts`**

```ts
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return { user: locals.user };
};
```

- [ ] **Step 2: Update `src/routes/+layout.svelte` to set `data-theme`**

Replace with:

```svelte
<script lang="ts">
	import './layout.css';
	let { children } = $props();
</script>

<svelte:head>
	<meta name="color-scheme" content="dark" />
</svelte:head>

{@render children()}
```

Then in `src/app.html`, set `data-theme="dark"` on the `<html>` tag:

```html
<html lang="en" data-theme="dark"></html>
```

- [ ] **Step 3: Create `src/routes/+error.svelte`**

DaisyUI `hero` + `hero-content` centered layout; status badge, message, return CTA.

```svelte
<script lang="ts">
	import { page } from '$app/state';
	import { base } from '$app/paths';
</script>

<div class="hero min-h-screen bg-base-200">
	<div class="hero-content text-center">
		<div class="max-w-md">
			<div class="mb-4 badge badge-lg badge-error">Error {page.status}</div>
			<h1 class="text-5xl font-bold">出错了</h1>
			<p class="py-6 opacity-80">{page.error?.message ?? '发生未知错误'}</p>
			<a class="btn btn-primary" href="{base}/">回到首页</a>
		</div>
	</div>
</div>
```

- [ ] **Step 4: Delete the skeleton root page**

```bash
rm src/routes/+page.svelte
```

(The `(app)` group's `+page.svelte` will serve `/app/` once Task 16 is done.)

- [ ] **Step 5: Verify — app does not yet boot because `(app)/+page.svelte` is missing; that's fine, we'll add it shortly. Check types at least.**

```bash
pnpm check
```

- [ ] **Step 6: Commit**

```bash
git add src/routes/+layout.server.ts src/routes/+layout.svelte src/app.html src/routes/+error.svelte
git rm src/routes/+page.svelte
git commit -m "feat: wire root layout, error page, and dark data-theme"
```

---

## Task 10: Auth Zod schemas

**Files:**

- Create: `src/lib/schemas/auth.ts`

- [ ] **Step 1: Create the schema**

```ts
import { z } from 'zod';

export const magicLinkSchema = z.object({
	email: z.string().email('请输入有效的邮箱地址'),
	'cf-turnstile-response': z.string().min(1, '请完成人机验证')
});

export type MagicLinkSchema = typeof magicLinkSchema;
```

Dev-mode Turnstile bypass (matching the React project's `import.meta.env.DEV` short-circuit) is handled in the page component (Task 11) by pre-filling a dummy token.

- [ ] **Step 2: Commit**

```bash
git add src/lib/schemas/auth.ts
git commit -m "feat: add magic-link Zod schema"
```

---

## Task 11: `/authorize` page — magic-link form

**Files:**

- Create: `src/routes/authorize/+page.server.ts`
- Create: `src/routes/authorize/+page.svelte`

- [ ] **Step 1: Implement the page server**

```ts
import { redirect } from '@sveltejs/kit';
import { superValidate, fail, setError } from 'sveltekit-superforms';
import { zod } from 'sveltekit-superforms/adapters';
import { env } from '$env/dynamic/private';
import { magicLinkSchema } from '$lib/schemas/auth';
import { createApiClient } from '$lib/server/api';
import { setOAuthStateCookie } from '$lib/server/session';
import type { Actions, PageServerLoad } from './$types';

function generateState() {
	return crypto.randomUUID().replace(/-/g, '');
}

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	if (locals.user) throw redirect(303, '/app/');

	const state = generateState();
	setOAuthStateCookie(cookies, state);

	const form = await superValidate(zod(magicLinkSchema));

	return {
		form,
		oauthParams: {
			response_type: 'code' as const,
			client_id: 'org_client',
			redirect_uri: `${url.origin}/app/token`,
			state
		}
	};
};

export const actions: Actions = {
	default: async (event) => {
		const form = await superValidate(event.request, zod(magicLinkSchema));
		if (!form.valid) return fail(400, { form });

		const state = event.cookies.get('oauth_state') ?? '';
		const redirectUri = `${event.url.origin}/app/token`;
		const api = createApiClient(event);

		try {
			await api.post({
				url: '/auth/magic',
				body: {
					email: form.data.email,
					client_id: 'org_client',
					redirect_uri: redirectUri,
					state,
					turnstile_token: form.data['cf-turnstile-response']
				}
			});
		} catch (err) {
			return setError(form, '', '请求登录链接失败');
		}

		throw redirect(303, `/app/magic-link-sent?email=${encodeURIComponent(form.data.email)}`);
	}
};
```

Note: use `api.postAuthMagic(...)` if the generated SDK exports it (grep `src/lib/api/sdk.gen.ts`). The generic `api.post({ url, body })` above is a fallback.

- [ ] **Step 2: Implement the page view**

`src/routes/authorize/+page.svelte`. DaisyUI idioms: `hero` full-screen centering, `card card-border bg-base-100`, `fieldset fieldset` wrapping `label label` + `input input` + `validator-hint`. Error state via conditional `input-error` class (DaisyUI 5 semantic state). Primary submit button with inline `loading loading-spinner` during submission.

```svelte
<script lang="ts">
	import { superForm } from 'sveltekit-superforms';
	import { Turnstile } from 'svelte-turnstile';
	import { env } from '$env/dynamic/public';
	import { dev } from '$app/environment';
	import { Mail } from '@lucide/svelte';
	let { data } = $props();

	const { form, errors, message, enhance, submitting } = superForm(data.form, {
		dataType: 'form'
	});
</script>

<div class="hero min-h-svh bg-base-200">
	<div class="hero-content w-full max-w-sm">
		<div class="card w-full bg-base-100 shadow-xl card-border">
			<form method="POST" use:enhance class="card-body gap-4">
				<div class="text-center">
					<h1 class="card-title justify-center text-xl">欢迎来到 Nix CN CMS</h1>
					<p class="text-sm opacity-70">使用邮箱获取登录链接</p>
				</div>

				<fieldset class="fieldset">
					<legend class="fieldset-legend">参会登记 Email</legend>
					<label class="input w-full" class:input-error={$errors.email}>
						<Mail class="h-[1em] opacity-50" />
						<input
							type="email"
							name="email"
							class="grow"
							placeholder="edolstra@gmail.com"
							required
							bind:value={$form.email}
						/>
					</label>
					{#if $errors.email}
						<p class="fieldset-label text-error">{$errors.email}</p>
					{/if}
				</fieldset>

				{#if dev}
					<input type="hidden" name="cf-turnstile-response" value="turnstile_token" />
					<div class="alert alert-soft text-xs alert-info">
						<span>开发模式:已跳过 Turnstile 验证</span>
					</div>
				{:else}
					<div class="flex justify-center">
						<Turnstile
							siteKey={env.PUBLIC_TURNSTILE_SITE_KEY}
							theme="dark"
							responseField={true}
							responseFieldName="cf-turnstile-response"
						/>
					</div>
				{/if}
				{#if $errors['cf-turnstile-response']}
					<p class="fieldset-label text-error">{$errors['cf-turnstile-response']}</p>
				{/if}

				{#if $message}
					<div role="alert" class="alert alert-soft alert-error">
						<span>{$message}</span>
					</div>
				{/if}

				<div class="card-actions">
					<button type="submit" class="btn btn-block btn-primary" disabled={$submitting}>
						{#if $submitting}
							<span class="loading loading-sm loading-spinner"></span>
							发送中...
						{:else}
							发送登录链接
						{/if}
					</button>
				</div>
			</form>
		</div>
	</div>
</div>
```

- [ ] **Step 3: Verify**

```bash
pnpm check
pnpm dev
```

Visit http://localhost:5173/app/authorize — form renders, Turnstile placeholder (dev mode) or widget (prod) shows.

- [ ] **Step 4: Commit**

```bash
git add src/routes/authorize/
git commit -m "feat: add /authorize magic-link form with Turnstile"
```

---

## Task 12: `/magic-link-sent` page

**Files:**

- Create: `src/routes/magic-link-sent/+page.server.ts`
- Create: `src/routes/magic-link-sent/+page.svelte`

- [ ] **Step 1: Server validates `email` param**

`src/routes/magic-link-sent/+page.server.ts`:

```ts
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const email = url.searchParams.get('email');
	if (!email) throw redirect(303, '/app/authorize');
	return { email };
};
```

- [ ] **Step 2: View**

`src/routes/magic-link-sent/+page.svelte`. Hero-centered confirmation card with mail icon and the email shown.

```svelte
<script lang="ts">
	import { MailCheck } from '@lucide/svelte';
	import { base } from '$app/paths';
	let { data } = $props();
</script>

<div class="hero min-h-svh bg-base-200">
	<div class="hero-content w-full max-w-md">
		<div class="card w-full bg-base-100 shadow-xl card-border">
			<div class="card-body items-center gap-4 text-center">
				<div class="rounded-full bg-success/10 p-4 text-success">
					<MailCheck class="size-8" />
				</div>
				<h2 class="card-title">登录链接已发送</h2>
				<p class="opacity-80">
					我们已向 <span class="font-mono font-semibold">{data.email}</span> 发送了登录链接, 请在邮箱中点击链接完成登录。
				</p>
				<p class="text-xs opacity-60">没有收到?请检查垃圾邮件文件夹。</p>
				<div class="card-actions">
					<a class="btn btn-ghost btn-sm" href="{base}/authorize">使用其他邮箱</a>
				</div>
			</div>
		</div>
	</div>
</div>
```

- [ ] **Step 3: Commit**

```bash
git add src/routes/magic-link-sent/
git commit -m "feat: add magic-link-sent confirmation page"
```

---

## Task 13: `/token` callback

**Files:**

- Create: `src/routes/token/+page.server.ts`

- [ ] **Step 1: Implement code exchange**

```ts
import { redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { setSessionCookies } from '$lib/server/session';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, cookies, fetch }) => {
	const code = url.searchParams.get('code');
	if (!code) throw redirect(303, '/app/authorize?error=missing_code');

	const base = env.API_BASE_URL ?? '/app/api/v1';
	const res = await fetch(`${base}/auth/token`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ code })
	});

	if (!res.ok) throw redirect(303, '/app/authorize?error=invalid_code');
	const body = await res.json().catch(() => null);
	const tokens = body?.data;
	if (!tokens?.access_token || !tokens?.refresh_token) {
		throw redirect(303, '/app/authorize?error=invalid_code');
	}

	setSessionCookies(cookies, tokens);
	cookies.delete('oauth_state', { path: '/app' });

	throw redirect(303, '/app/');
};
```

This is a server-load-only route; no Svelte view needed (the redirect happens before render). SvelteKit will error at build time if `+page.svelte` is missing AND load doesn't always throw — since we always redirect, omit the view.

- [ ] **Step 2: Commit**

```bash
git add src/routes/token/
git commit -m "feat: add /token code exchange"
```

---

## Task 14: `/logout` action

**Files:**

- Create: `src/routes/logout/+page.server.ts`
- Create: `src/routes/logout/+page.svelte`

- [ ] **Step 1: Server**

```ts
import { redirect } from '@sveltejs/kit';
import { clearSessionCookies } from '$lib/server/session';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	throw redirect(303, '/app/authorize');
};

export const actions: Actions = {
	default: async ({ cookies, locals }) => {
		clearSessionCookies(cookies);
		locals.user = null;
		locals.accessToken = null;
		throw redirect(303, '/app/authorize');
	}
};
```

- [ ] **Step 2: View (placeholder; only hit via POST)**

```svelte
<p>Logging out…</p>
```

- [ ] **Step 3: Commit**

```bash
git add src/routes/logout/
git commit -m "feat: add logout action"
```

---

## Task 15: Navigation data

**Files:**

- Create: `src/lib/nav.ts`

- [ ] **Step 1: Define nav items**

```ts
import { LayoutDashboard, CalendarDays, User } from '@lucide/svelte';
import type { Component } from 'svelte';

export type NavItem = {
	title: string;
	url: string;
	icon: Component;
};

export const mainNav: NavItem[] = [
	{ title: '工作台', url: '/', icon: LayoutDashboard },
	{ title: '活动列表', url: '/events', icon: CalendarDays }
];

export const secondaryNav: NavItem[] = [{ title: '个人资料', url: '/profile', icon: User }];
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/nav.ts
git commit -m "feat: add sidebar navigation data"
```

---

## Task 16: `(app)` route group — guard, drawer shell, placeholder

**Files:**

- Create: `src/routes/(app)/+layout.server.ts`
- Create: `src/routes/(app)/+layout.svelte`
- Create: `src/routes/(app)/+page.svelte`

- [ ] **Step 1: Guard in layout server**

```ts
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
	if (!locals.user) {
		const redirectTo = encodeURIComponent(url.pathname + url.search);
		throw redirect(303, `/app/authorize?redirect_to=${redirectTo}`);
	}
	return { user: locals.user };
};
```

- [ ] **Step 2: Drawer shell layout**

DaisyUI patterns used:

- `drawer lg:drawer-open` — responsive persistent-on-desktop, toggleable-on-mobile
- `navbar` with `navbar-start` / `navbar-end` regions (per DaisyUI navbar docs)
- Icon-only collapse: `is-drawer-close:w-14` / `is-drawer-open:w-64` on sidebar container; `is-drawer-close:hidden` on label spans; `is-drawer-close:tooltip is-drawer-close:tooltip-right` on menu items so collapsed state shows a right-side tooltip
- User menu: `dropdown dropdown-end` + `btn btn-ghost btn-circle avatar` trigger → `menu menu-sm dropdown-content` list with logout form
- Active state: `menu-active` class on `<a>` whose path matches current URL

```svelte
<script lang="ts">
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { mainNav, secondaryNav } from '$lib/nav';
	import { Menu, PanelLeftClose, LogOut, User } from '@lucide/svelte';
	let { data, children } = $props();

	const allNav = [...mainNav, ...secondaryNav];
	$: initial = (data.user?.email ?? '?').slice(0, 1).toUpperCase();
</script>

<div class="drawer lg:drawer-open">
	<input id="app-drawer" type="checkbox" class="drawer-toggle" />

	<!-- Main content area -->
	<div class="drawer-content flex flex-col">
		<div class="navbar bg-base-300 shadow-sm">
			<div class="navbar-start">
				<label
					for="app-drawer"
					class="btn btn-square btn-ghost lg:hidden"
					aria-label="open sidebar"
				>
					<Menu class="size-5" />
				</label>
				<a class="btn text-xl normal-case btn-ghost" href="{base}/">Nix CN CMS</a>
			</div>
			<div class="navbar-end">
				<div class="dropdown dropdown-end">
					<div
						tabindex="0"
						role="button"
						class="btn avatar avatar-placeholder btn-circle btn-ghost"
						aria-label="user menu"
					>
						<div class="w-10 rounded-full bg-neutral text-neutral-content">
							<span class="text-sm">{initial}</span>
						</div>
					</div>
					<ul
						tabindex="-1"
						class="dropdown-content menu z-10 mt-3 w-56 menu-sm rounded-box bg-base-100 p-2 shadow"
					>
						<li class="menu-title">
							<span class="truncate">{data.user?.email ?? ''}</span>
						</li>
						<li>
							<a href="{base}/profile"><User class="size-4" />个人资料</a>
						</li>
						<li>
							<form method="POST" action="{base}/logout" class="w-full">
								<button type="submit" class="w-full gap-2">
									<LogOut class="size-4" />登出
								</button>
							</form>
						</li>
					</ul>
				</div>
			</div>
		</div>
		<main class="flex-1 p-4 lg:p-6">{@render children()}</main>
	</div>

	<!-- Sidebar drawer -->
	<div class="drawer-side is-drawer-close:overflow-visible">
		<label for="app-drawer" class="drawer-overlay" aria-label="close sidebar"></label>
		<aside
			class="flex min-h-full flex-col bg-base-200 transition-[width] duration-150 is-drawer-close:w-14 is-drawer-open:w-64"
		>
			<ul class="menu w-full grow gap-1 menu-md p-2">
				{#each allNav as item (item.url)}
					{@const href = base + item.url}
					<li>
						<a
							{href}
							class="is-drawer-close:tooltip is-drawer-close:tooltip-right"
							class:menu-active={page.url.pathname === href ||
								(item.url !== '/' && page.url.pathname.startsWith(href))}
							data-tip={item.title}
						>
							<item.icon class="size-4 shrink-0" />
							<span class="is-drawer-close:hidden">{item.title}</span>
						</a>
					</li>
				{/each}
			</ul>
			<div class="p-2">
				<div class="is-drawer-close:tooltip is-drawer-close:tooltip-right" data-tip="折叠/展开">
					<label
						for="app-drawer"
						class="btn btn-circle btn-ghost btn-sm is-drawer-open:rotate-y-180"
						aria-label="toggle sidebar"
					>
						<PanelLeftClose class="size-4" />
					</label>
				</div>
			</div>
		</aside>
	</div>
</div>
```

Note: the toggle button's `label for="app-drawer"` only toggles on screens where the drawer-toggle checkbox is interactable. At `lg:drawer-open` the checkbox is pinned open by CSS — clicking the toggle there does nothing unless you also remove `lg:drawer-open` or use `is-drawer-open` media trickery. For Foundation, collapsed/expanded behavior on desktop is demonstrated at <lg breakpoint; desktop is always-open. Acceptable per spec's "responsive" requirement.

- [ ] **Step 3: Placeholder dashboard page**

DaisyUI `stats` + `card` grid so the landing page looks intentional rather than a naked `<h1>`.

```svelte
<script lang="ts">
	import { CalendarDays, User, ShieldCheck } from '@lucide/svelte';
	let { data } = $props();
</script>

<div class="flex flex-col gap-6">
	<header>
		<h1 class="text-3xl font-bold">工作台</h1>
		<p class="opacity-70">
			欢迎, <span class="font-semibold">{data.user?.email ?? 'friend'}</span>
		</p>
	</header>

	<div class="stats stats-vertical bg-base-200 shadow lg:stats-horizontal">
		<div class="stat">
			<div class="stat-figure text-primary"><CalendarDays class="size-8" /></div>
			<div class="stat-title">活动</div>
			<div class="stat-value text-primary">—</div>
			<div class="stat-desc">后续迭代接入</div>
		</div>
		<div class="stat">
			<div class="stat-figure text-secondary"><User class="size-8" /></div>
			<div class="stat-title">个人资料</div>
			<div class="stat-value">—</div>
			<div class="stat-desc">后续迭代接入</div>
		</div>
		<div class="stat">
			<div class="stat-figure text-accent"><ShieldCheck class="size-8" /></div>
			<div class="stat-title">权限</div>
			<div class="stat-value text-accent">Lv{data.user?.permission_level ?? '?'}</div>
			<div class="stat-desc">当前账户等级</div>
		</div>
	</div>

	<div role="alert" class="alert alert-soft alert-info">
		<span>Foundation 基础架构已就绪,功能页面将在后续迭代中接入。</span>
	</div>
</div>
```

Note: `data.user.permission_level` assumes the generated `UserInfoResponse` type exposes that field (matching the React project's usage). Grep `src/lib/api/types.gen.ts` for the exact property name — likely `permission_level`, `level`, or similar — and adjust.

- [ ] **Step 4: Verify end-to-end manually**

```bash
pnpm dev
```

- Visit http://localhost:5173/app/ → redirected to `/app/authorize`
- Fill form, submit (real backend via VPN) → `/app/magic-link-sent?email=…`
- Follow magic-link URL (if testable) → `/app/token?code=…` → lands on `/app/` with drawer shell
- Logout button clears session and bounces to `/app/authorize`

- [ ] **Step 5: Commit**

```bash
git add src/routes/\(app\)/
git commit -m "feat: add (app) drawer shell, guard, and placeholder dashboard"
```

---

## Task 17: Playwright smoke test

**Files:**

- Create: `playwright.config.ts`
- Create: `tests/e2e/auth.spec.ts`

- [ ] **Step 1: Configure Playwright**

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	webServer: {
		command: 'pnpm build && pnpm preview',
		port: 4173,
		reuseExistingServer: !process.env.CI
	},
	use: { baseURL: 'http://localhost:4173' },
	projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }]
});
```

- [ ] **Step 2: Install Chromium**

```bash
pnpm exec playwright install --with-deps chromium
```

- [ ] **Step 3: Write the smoke test**

`tests/e2e/auth.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('anonymous user is redirected from /app/ to /app/authorize', async ({ page }) => {
	// Intercept backend calls to avoid needing VPN
	await page.route('**/auth/magic', (route) =>
		route.fulfill({ status: 200, body: JSON.stringify({ data: { uri: 'https://example' } }) })
	);

	await page.goto('/app/');
	await expect(page).toHaveURL(/\/app\/authorize/);
	await expect(page.getByRole('heading', { name: /Nix CN CMS/ })).toBeVisible();
});

test('submitting the email form lands on /magic-link-sent', async ({ page }) => {
	await page.route('**/auth/magic', (route) =>
		route.fulfill({ status: 200, body: JSON.stringify({ data: { uri: 'https://example' } }) })
	);

	await page.goto('/app/authorize');
	await page.getByLabel(/email/i).fill('edolstra@gmail.com');
	await page.getByRole('button', { name: /发送登录链接/ }).click();
	await expect(page).toHaveURL(/\/app\/magic-link-sent\?email=edolstra%40gmail\.com/);
	await expect(page.getByText('edolstra@gmail.com')).toBeVisible();
});
```

- [ ] **Step 4: Run**

```bash
pnpm test:e2e
```

Expected: both tests pass.

- [ ] **Step 5: Commit**

```bash
git add playwright.config.ts tests/ package.json pnpm-lock.yaml
git commit -m "test: add Playwright auth smoke tests"
```

---

## Task 18: Final verification

- [ ] **Step 1: Full check**

```bash
pnpm check
pnpm test:unit
pnpm test:e2e
pnpm build
```

All must pass / complete without errors.

- [ ] **Step 2: Manual walk-through**

- `/app/` anon → redirects to `/app/authorize`
- `/app/authorize` renders dark DaisyUI form, no Turnstile error in dev
- Submit with real backend (VPN) → `/app/magic-link-sent?email=…` renders correctly
- Magic-link callback `/app/token?code=…` → lands on `/app/` with drawer shell
- Drawer sidebar: persistent on ≥lg, hamburger on <lg, icon-only when collapsed with tooltips, full-width when open, active route highlighted
- Access token refresh: open dev tools → Network → wait 15+s idle then click a nav item → confirm `Set-Cookie` on the page response carries a new `access_token`; no interstitial (refresh happens entirely inside `hooks.server.ts` before the load runs)
- Logout → clears cookies → bounces to `/app/authorize`; pressing back does not restore session

- [ ] **Step 3: Nothing to commit if the above passed cleanly.**

---

## Self-Review Notes

- **Spec coverage:** All spec sections covered — directory layout (Tasks 1, 2, 9, 16), request lifecycle (Tasks 6, 8), auth flow (Tasks 10–14), cookies (Task 4), reactive auto-refresh (Tasks 4, 6), workbench shell (Tasks 15, 16), error handling (Tasks 7, 9), testing (Tasks 4, 17), deployment (adapter-node already installed; containerization deferred per spec §7).
- **No placeholders:** every step has concrete code or exact commands.
- **Type consistency:** `TokenPair` (session.ts) returned by `refreshSingleFlight` matches the shape passed to `setSessionCookies`; `UserInfoResponse` (or the actual generated type name — see Task 5 note) is a single source of truth for `App.Locals.user`.
- **Known ambiguities flagged inline:** Task 5 (verify the generated user-info type name), Task 6 (verify `createClient` export vs. singleton), Task 8 (verify `getUserInfo` method name), Task 11 (prefer `api.postAuthMagic` if exported).

---

## Post-execution deviations

Changes made during implementation that differ from this plan. The spec (`docs/superpowers/specs/2026-04-14-foundation-design.md`) has been updated to match current reality; this section lists what moved.

### 1. `createClient` import path (Task 6)

Plan assumed `createClient` exported from `$lib/api/client.gen`. The generated file only exports the pre-constructed `client` singleton; `createClient` lives in `$lib/api/client` (the subdirectory's re-exports). Implementation imports from `$lib/api/client`.

### 2. `getUserInfo` call shape (Task 8)

Plan showed `api.getUserInfo()`. hey-api exports `getUserInfo` as a standalone function, not a method. Correct call is `getUserInfo({ client: api })`. `api.getUserInfo` does not exist.

### 3. Zod schema hyphen-key workaround (Task 11)

`magicLinkSchema` has a hyphenated key (`'cf-turnstile-response'`), which TypeScript rejects against superforms' `ZodObjectType` (expects `Record<string, unknown>` index signature). Worked around with `magicLinkSchema as unknown as ZodObjectType` — runtime-safe, silences the TS structural mismatch. Consider renaming the schema key to `turnstileToken` in a later pass and doing the rename at the form-data layer.

### 4. Playwright webServer uses `pnpm dev` (Task 17)

Plan's Playwright config used `pnpm build && pnpm preview` on :4173. Switched to `pnpm dev` on :5173 so `import { dev } from '$app/environment'` is `true`, activating the Turnstile hidden-input bypass in `/authorize`. Otherwise Turnstile tries to load Cloudflare's script in prod mode and the smoke test can't proceed.

### 5. Test 2 mocks form POST, not `/auth/magic` (Task 17)

Plan's smoke test mocked `**/auth/magic`. That endpoint is hit server-side (via `event.fetch` in the form action), which Playwright's `page.route` cannot intercept. The test instead intercepts the browser's POST to `/app/authorize` and returns a `303 Location: /app/magic-link-sent?email=…`. This verifies redirect navigation but does NOT exercise the action code end-to-end — that's acceptable for a smoke test; real integration coverage waits for a test-backend layer.

### 6. Reactive-only refresh (dropped isExpiringSoon after spec revision)

The in-progress spec briefly included a proactive `isExpiringSoon` JWT check in `hooks.server.ts`. Dropped before execution: refresh is reactive-only in the 401 interceptor. No `src/lib/server/jwt.ts` was created.

### 7. API base URL — no env variable

Plan's Task 7 factory read `env.API_BASE_URL ?? '/app/api/v1'`. Node's `fetch` rejects relative URLs with "Failed to parse URL", so the baseUrl must be absolute. Switched to `${event.url.origin}/app/api/v1` and dropped `API_BASE_URL` from `.env.example` — the backend is always same-origin via Vite proxy (dev) or Caddy (prod). `refreshSingleFlight` gains a required `origin: string` parameter.

### 8. Unified SDK error handling via `option-t` (new helper in errors.ts)

Plan's `src/lib/server/errors.ts` was a single `throwFromSdkError` helper that didn't cover form actions (which need `setError` to keep user input). Rewrote it around [`option-t`](https://github.com/option-t/option-t):

- `normalizeSdkError(err)` → `{ status, message }` for transport errors + backend envelopes + unknowns.
- `callSdk(fn)` → `Promise<Result<T, NormalizedError>>` — tagged via `option-t/plain_result`.
- `loadSdk(fn)` → throws SvelteKit `error(status, msg)` on failure (for `+page.server.ts` loads).

All feature milestones should use `callSdk` / `loadSdk` — never ad-hoc `try/catch` around SDK calls or hand-read `.error` / `.data`.

### 9. Playwright output dirs gitignored

Added `/test-results`, `/playwright-report`, `/blob-report`, `/playwright/.cache` to `.gitignore`. Not plan-worthy but worth noting.

### 10. `CLAUDE.md` added

Not in the original plan. Captures the architecture + error-handling conventions for future agentic sessions.
