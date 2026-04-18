# M1.5 — Test Infrastructure (Design Spec)

Status: **Draft** — 2026-04-14. Interstitial milestone inserted between M1 (Foundation) and M2 (Profile) to build the shared test-mock infrastructure every subsequent milestone's E2E suite depends on.

## Goal

Decouple Playwright E2E tests from the real backend at `http://10.0.0.10:8000`. Tests today can only pass on a VPN-connected machine and can only mock at the browser-request layer (`page.route()`), which does not intercept SvelteKit's server-side SDK calls. Starting with M2 (Profile), tests need to exercise full SSR data flow — load functions, form actions, `hooks.server.ts` — against a predictable programmable backend. This milestone delivers that backend and the test-side helpers that drive it.

Tests after M1.5 should:

- Run without VPN access.
- Never mutate state on the real backend.
- Be deterministic and parallel-safe (at least within `workers: 1`).
- Make every backend interaction explicit in the test body — no hidden defaults, no implicit state.

## Non-goals

- **Reimplementing backend semantics.** The mock does not know what a "user" is, what `PATCH /user/update` means, or how resources relate. It is a programmable stub that serves whatever the test tells it to serve.
- **Hand-coded default responses.** Every endpoint a test hits must be explicitly overridden in that test (or in a helper invoked by that test). Unmatched requests are a test failure, not a silent default.
- **Dev-mode mock use.** Achievable trivially (`NODE_ENV=test pnpm dev` plus `pnpm mock` in another shell) and will be documented as a convenience, but no automation around it.
- **Contract testing / spec-drift detection.** The mock is not a validation proxy. Contract drift surfaces via `pnpm gen` regeneration and downstream TypeScript errors.
- **Per-worker mock isolation for parallel Playwright.** `workers: 1` is fine at current scale. Revisit if the E2E suite grows past ~50 tests.
- **Migrating Vitest unit tests.** They already run without a backend.
- **Prism.** Evaluated and rejected (see "Design rationale" below).

## Architecture

```
Playwright browser
  └── HTTP → SvelteKit dev server (:5173)
              └── SSR fetches for /app/api/* → Vite proxy → mock server (:4010)
  └── HTTP → mock server (:4010) for /__test/* control endpoints
```

### Mock server (`scripts/mock-server.ts`)

A single-process Node script (Hono framework, ~150 LOC) listening on `localhost:4010`. It is a strict programmable stub:

1. **Override table.** In-memory `Map<"METHOD pathname" → {status, body, headers?}>`. Path is matched exactly (no `:param` capture — keeps the matcher trivial; tests register concrete paths like `/user/info/42`). When a request matches a registered override, the mock returns it verbatim.

2. **Request log.** Every request is recorded with `{method, path, query, body, headers}`. All inbound headers captured (cookies + authorization are useful for some assertions). Queryable via `GET /__test/requests?method=…&path=…` (query-string filter, both optional). Returns matches newest-first.

3. **Unmatched requests fail loudly.** If no override matches, the mock returns `500` with body `{status: 500, msg: "mock: no override for METHOD /path; register one in your test"}`. This surfaces missing test setup immediately — a test never silently hits a "default" it didn't declare.

4. **Crash-resilience.** Hono's top-level error handler converts any thrown error inside a route handler (e.g., a Zod validation throw on a malformed `POST /__test/override` payload) into a `500` with a diagnostic body. Errors never propagate out of the process — a single bad payload from a test cannot kill the mock and cascade-fail the suite.

5. **Control endpoints (under `/__test/`).**
   - `POST /__test/override` — body `{method, pathPattern, response: {status, body?, headers?}}`, validated against a Zod schema. Last writer wins for the same `{method, pathPattern}` key (so a test can replace a previous override mid-flow).
   - `DELETE /__test/override` — clears the override table and the request log.
   - `GET /__test/requests` — query params `method`, `path` (both optional) → returns recorded requests matching the filter, newest first.

The mock server has **no knowledge of backend semantics**. It does not stash PATCH bodies, does not merge state, does not generate schema-valid defaults. Its sole job is to return registered responses and record what it received. This keeps it transport-agnostic by construction — when the backend migrates to gRPC, only the wire layer changes.

### Vite proxy (mode-driven target)

`vite.config.ts` switches proxy target based on `NODE_ENV`:

```ts
const apiTarget = process.env.NODE_ENV === 'test'
  ? 'http://localhost:4010'
  : 'http://10.0.0.10:8000';

server: {
  proxy: { '/app/api': apiTarget }
}
```

`NODE_ENV=test` is set once at the npm-script level (`"test:e2e": "NODE_ENV=test playwright test"`). Everything downstream — Playwright's `webServer` spawning `pnpm dev`, the mock server, CI invocations of `pnpm test:e2e` — inherits it automatically. No env plumbing in `playwright.config.ts`, no CI-specific configuration. Local dev (`pnpm dev` without `NODE_ENV`) continues to hit the real backend over VPN.

Notes:

- `NODE_ENV=test` does not affect `import { dev } from '$app/environment'`, which is true for any `vite dev` run regardless of `NODE_ENV`. The dev-mode Turnstile bypass and magic-link auto-follow stay active during tests (which the migrated auth spec relies on).
- `NODE_ENV=test` during `vite dev` is unusual (Vite/SvelteKit's defaults are `development`/`production`). First implementation step verifies that `NODE_ENV=test pnpm dev` produces a functional dev build identical to `NODE_ENV=development` aside from the proxy target. If a plugin keys off the default pair and breaks, fall back to a bespoke env var (e.g., `USE_MOCK_API=1`) — same wiring shape, different name.

### Playwright configuration

`playwright.config.ts` switches to `webServer` array:

```ts
webServer: [
	{
		command: 'pnpm mock',
		port: 4010,
		reuseExistingServer: !process.env.CI
	},
	{
		command: 'pnpm dev',
		port: 5173,
		reuseExistingServer: !process.env.CI
	}
];
```

`workers: 1` explicit (shared mock state).

### Test-side helper API (`tests/e2e/helpers/mock.ts`)

Thin typed wrapper over the HTTP control endpoints:

```ts
export type RecordedRequest = {
	method: string;
	path: string;
	query: Record<string, string>;
	body: unknown;
	headers: Record<string, string>;
};

const MOCK = 'http://localhost:4010';
const post = (path: string, body: unknown) =>
	fetch(`${MOCK}${path}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});

export const mock = {
	/** Register a response for a given (method, pathPattern). Replaces any prior override for the same key. */
	override: (
		method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
		pathPattern: string,
		response: { status: number; body?: unknown; headers?: Record<string, string> }
	) => post('/__test/override', { method, pathPattern, response }),

	/** Return recorded requests matching the filter, newest first. */
	requests: (filter: { method?: string; path?: string } = {}) => {
		const qs = new URLSearchParams(
			Object.entries(filter).filter(([, v]) => v !== undefined) as [string, string][]
		);
		return fetch(`${MOCK}/__test/requests?${qs}`).then((r) => r.json()) as Promise<
			RecordedRequest[]
		>;
	},

	/** Clear override table + request log. Wired to `beforeEach` once in `fixtures.ts`; tests don't call it directly. */
	clear: () => fetch(`${MOCK}/__test/override`, { method: 'DELETE' })
};
```

Per-operation typed wrappers are opt-in — tests can call `mock.override(...)` directly with SDK-typed response bodies (via `satisfies GetUserInfoResponses[200]`), or define a small helper in a test file when the same pattern repeats within it. We intentionally do **not** ship an `mock.user.set(...)` convenience layer from M1.5: adding one risks reintroducing the "backend-like semantics" the mock server deliberately avoids. If a convenience helper proves needed in M2+, we add it then with full awareness of the trade-off.

### Login helper (`tests/e2e/helpers/auth.ts`)

Bypasses the magic-link UI by injecting the session cookies `hooks.server.ts` would otherwise have written, then registers the `/user/info` override the SSR boot will read:

```ts
export async function loginAsMockUser(
	page: Page,
	opts: { user?: Partial<ServiceUserUserInfo> } = {}
) {
	const user: ServiceUserUserInfo = {
		user_id: '1',
		email: 'alice@test.local',
		nickname: 'Alice',
		permission_level: 10,
		allow_public: true,
		...opts.user
	};

	await page.context().addCookies([
		{
			name: 'access_token',
			value: 'test-access',
			domain: 'localhost',
			path: '/app',
			httpOnly: true,
			sameSite: 'Lax'
		},
		{
			name: 'refresh_token',
			value: 'test-refresh',
			domain: 'localhost',
			path: '/app',
			httpOnly: true,
			sameSite: 'Lax'
		}
	]);
	await mock.override('GET', '/user/info', { status: 200, body: { status: 200, data: user } });

	return user;
}
```

The full magic-link → token-exchange → cookie-set pipeline is **not** re-run on every test. That pipeline is exercised end-to-end by the dedicated migrated `auth.spec.ts` test, which is the only place it needs to be tested. Other tests start in the authenticated state via cookie injection — orders of magnitude faster and free of any UI-flow brittleness.

Tests can override `GET /user/info` later in the same test (e.g., replace with Bob after a simulated PATCH); last-writer-wins semantics make this natural.

**Notes on cookie injection:**

- The injected cookies omit `secure: true`, while the real `setSessionCookies` (`src/lib/server/session.ts`) sets `secure: true`. Browsers drop `Secure` cookies on the `http://localhost` origin Playwright uses, so production cookie shape would be unusable here. This is intentional divergence — tests verify auth-gated behavior, not cookie flag plumbing (which is already covered by Vitest unit tests around session helpers).
- `addCookies` must run **before** the first `page.goto(...)`. The helper does not navigate; tests call it before any navigation. The `loggedInUser` fixture is built so that `await use(...)` happens before the test body runs, satisfying this ordering.

### Custom `test` fixture (`tests/e2e/helpers/fixtures.ts`)

`fixtures.ts` exports a customised `test` that (a) auto-clears mock state before every test and (b) provides a `loggedInUser` fixture for tests that need to start authenticated:

```ts
import { test as base, expect } from '@playwright/test';
import { mock } from './mock';
import { loginAsMockUser } from './auth';

export const test = base.extend<{ loggedInUser: ServiceUserUserInfo }>({
	loggedInUser: async ({ page }, use) => {
		const user = await loginAsMockUser(page);
		await use(user);
	}
});

test.beforeEach(async () => {
	await mock.clear();
});

export { expect };
```

All E2E tests `import { test, expect } from './helpers/fixtures'` — clearing happens automatically; tests that don't need auth simply don't request the `loggedInUser` fixture. This is the **single** mechanism for state reset; no per-test `mock.clear()` calls anywhere else.

## Testing convention (project-wide from M1.5 onward)

1. **Auth is the only thing hidden in a fixture.** `loggedInUser` injects session cookies and seeds the `/user/info` response. The full magic-link pipeline is tested once, in `auth.spec.ts`; everything else skips straight to the authenticated state.
2. **Every other endpoint the test hits is explicitly overridden in the test body.** No helpers, no fixtures — write the `mock.override(...)` call inline so readers see exactly what the backend returns for that test.
3. **Mutation tests chain overrides.** Set the initial GET response. Override the mutating endpoint to succeed. Override the follow-up GET to the post-mutation shape. Click through the UI. Assert on UI re-render + on recorded requests to verify the mutation carried the right body.
4. **Unmatched requests are a signal.** If a test fails with `mock: no override for METHOD /path`, the test is incomplete — register the missing override. Never add "safety default" overrides to prevent the failure.
5. **Reset between tests is automatic.** `tests/e2e/helpers/fixtures.ts` registers a `beforeEach` that calls `mock.clear()`. Tests `import { test } from './helpers/fixtures'` and never need to call `mock.clear()` directly.

## M1 auth smoke migration

`tests/e2e/auth.spec.ts` rewritten:

- **Test 1 (anonymous redirect):** drop the `page.route()` call — anonymous hits no backend endpoints (`hooks.server.ts` skips `getUserInfo` when `accessToken` is absent). Test gets simpler and no mock overrides are needed.

- **Test 2 (submit + auto-follow):** replace the fake 303 `page.route()` hack with the real dev-mode flow, registering the three overrides inline (no helper — this is the only test that exercises the full pipeline, so the overrides belong in the test body):

  ```ts
  await mock.override('POST', '/auth/magic', {
  	status: 200,
  	body: { status: 200, data: { uri: '/app/token?code=test-code' } }
  });
  await mock.override('POST', '/auth/token', {
  	status: 200,
  	body: { status: 200, data: { access_token: 'test-access', refresh_token: 'test-refresh' } }
  });
  await mock.override('GET', '/user/info', {
  	status: 200,
  	body: {
  		status: 200,
  		data: {
  			user_id: '1',
  			email: 'edolstra@gmail.com',
  			nickname: 'E',
  			permission_level: 10,
  			allow_public: true
  		}
  	}
  });
  await page.goto('/app/authorize');
  await page.getByPlaceholder('edolstra@gmail.com').fill('edolstra@gmail.com');
  await page.getByRole('button', { name: /发送登录链接/ }).click();
  await expect(page).toHaveURL(/\/app\/?$/);
  await expect(page.getByText('edolstra@gmail.com')).toBeVisible();
  ```

  This test exercises the entire SSR auth pipeline against the mock — a much stronger guarantee than the browser-level 303 stub it replaces, and the only place the full flow is verified.

## Deliverables

1. `scripts/mock-server.ts` — Hono app with override table, request log, control endpoints, unmatched-request 500. Logs each request to stderr in a single-line format (`[mock] METHOD /path → status`); no structured logger. ~150 LOC.
2. `vite.config.ts` — proxy target driven by `NODE_ENV === 'test'`.
3. `package.json` — new `mock` script (`tsx scripts/mock-server.ts`); `test:e2e` updated to `NODE_ENV=test playwright test`. Adds `tsx`, `hono`, and `@playwright/test`-compatible Hono runtime as direct devDependencies.
4. `playwright.config.ts` — `webServer` array + `workers: 1`.
5. `tests/e2e/helpers/mock.ts` — typed control-API wrapper (`override`, `requests`, `clear`).
6. `tests/e2e/helpers/auth.ts` — `loginAsMockUser` declaring the full auth-flow overrides.
7. `tests/e2e/helpers/fixtures.ts` — `loggedInUser` Playwright fixture (with auto-clear in `beforeEach`).
8. `tests/e2e/auth.spec.ts` — migrated to mock.
9. `README.md` / `CLAUDE.md` addition — "Writing E2E tests" section documenting the convention, the helper API, and the "unmatched request = test failure" rule.
10. `docs/superpowers/overview.md` — add M1.5 row to status table; mention mock infrastructure in the cross-cutting architecture section.

## Verification

- **NODE_ENV smoke check (first task).** `NODE_ENV=test pnpm dev` produces a functional dev build identical to `NODE_ENV=development pnpm dev` aside from the proxy target. If a plugin breaks, switch to `USE_MOCK_API=1` everywhere.
- **Mock-server round-trip.** `pnpm mock` starts on :4010; `curl -X POST http://localhost:4010/__test/override -d '{"method":"GET","pathPattern":"/user/info","response":{"status":200,"body":{}}}'` then `curl http://localhost:4010/user/info` returns `{}`. `curl http://localhost:4010/anything-else` returns `500 mock: no override for GET /anything-else`. Malformed override payload returns `500` with a diagnostic body, mock keeps running.
- **Reset works.** `curl -X DELETE http://localhost:4010/__test/override` then `curl http://localhost:4010/user/info` again returns the unmatched-request 500 (override gone). `curl 'http://localhost:4010/__test/requests'` returns `[]` (log empty).
- **Suite runs offline.** `pnpm test:e2e` passes with VPN disconnected — both migrated auth tests green.
- `pnpm check` passes. `pnpm lint` passes.

## Design rationale

**Why not Prism?** Considered and rejected. Prism's value is schema-driven default responses — but since this project's tests need known-value assertions, we'd override almost every endpoint anyway. Prism's net contribution reduces to serving a handful of endpoints with schema-valid stubs in helpers, which a test-side override does just as well. Meanwhile Prism is a runtime dependency, a second process, and is OpenAPI-specific — meaningful overhead given the backend may migrate to gRPC.

**Why no default responses or backend-like state?** Every default we add is a judgment call about backend semantics the mock doesn't actually know. PATCH handlers that mutate a GET response feel natural for one endpoint but require decisions (merge vs. replace? validate?) that duplicate backend logic. Across seven milestones those decisions pile up into "we rewrote the backend in Node". The override-only model sidesteps all of it: tests declare exactly what the backend returns at each step. Tests get more verbose; the mock stays ~150 LOC forever.

**Why unmatched-request-as-error (not silent default)?** A silent default is a trap — a test passes because the mock returned "something plausible" for a call the test didn't know was happening. When the test later breaks due to real backend shape changes, the cause is hidden. Failing loud on unmatched requests surfaces the undeclared-dependency immediately, while writing the test, when the fix is cheap.

**Why `workers: 1`?** Shared mock state. Per-worker mock instances (different ports, `worker.info()`-driven env vars) are feasible but premature — the E2E suite is <10 tests today and will be <50 at M7. Adding parallelism later is mechanical if it becomes a bottleneck.

## Attention points

- **`mock.clear()` must wipe both overrides and request log.** A bug where only one is cleared causes non-deterministic tests that pass in isolation and fail in suite. Cover both in an early manual verification step.
- **Last-writer-wins override semantics.** A later `mock.override('GET', '/user/info', ...)` replaces an earlier one. Tests rely on this for mutation flows (pre-state override → post-state override). Document this clearly in the helper JSDoc.
- **Request-log query returns newest-first.** Common case: "did my last PATCH carry the right body?" `mock.requests({method: 'PATCH', path: '/user/update'})[0]` is the freshest. Document this too.
- **Typed response bodies lean on SDK types.** Tests should write `mock.override('GET', '/user/info', { status: 200, body: {...} satisfies GetUserInfoResponses[200] })` so backend spec changes break tests at compile time. Lint rule unlikely to enforce this — convention in README.
- **Convenience helper temptation.** It will feel tempting in M2 to add `mock.user.set(...)`. Resist unless the same pattern genuinely repeats in 3+ places and the helper is a pure override-composition wrapper (not a hidden state machine).
- **`workers: 1` is a temporary constraint**, not a forever one. When revisited, migrate to per-worker mock instances rather than locking workers to 1.
- **Dev-mode auto-follow & Turnstile bypass stay in play.** Playwright runs `pnpm dev`, so both are active — the migrated auth test exercises the real dev-mode code paths (consistent with M1's attention points about Turnstile).
- **Migration to gRPC later.** The wire layer of the mock server changes; override model, request log, and test-side API do not. Plan the gRPC migration to include "rewrite mock-server.ts wire handling"; test files should not need to change.
- **401-triggered refresh requires its own override.** Any test that overrides an SDK call with `status: 401` will trigger `createApiClient`'s 401 interceptor, which calls `POST /auth/refresh`. Tests for that path must register a `/auth/refresh` override too — otherwise the request hits the unmatched-request 500 and the test fails for the wrong reason. M1.5 doesn't add tests for this path; M2+ will if needed.
- **`/auth/token` route bypasses `createApiClient`.** `src/routes/token/+page.server.ts` uses `event.fetch` directly (not the SDK), so its `/auth/token` request still flows through Vite's proxy to the mock. The auth.spec.ts override list reflects this.
- **Multi-request log assertions.** When chaining overrides for the pre-/post-mutation flow, `mock.requests({path: '/user/info'})` returns _all_ recorded GETs (newest first). For "did the UI re-fetch?" assertions, check `length === 2`, not just `[0]`.
- **`tsx` for running the mock server.** Add `tsx` as a direct devDependency rather than relying on transitive presence. CI without watch mode (`tsx scripts/mock-server.ts`); developers iterating on the mock can switch to `tsx watch` locally.

## Task breakdown (for writing-plans skill)

Rough outline; the implementation plan will decompose further with exact code:

1. `scripts/mock-server.ts` — Hono app with override table, request log, control endpoints, unmatched-request 500. Zod validation of override payloads.
2. `pnpm mock` script (tsx).
3. `vite.config.ts` — proxy target driven by `NODE_ENV === 'test'`.
4. `playwright.config.ts` — webServer array, `workers: 1`. `package.json` `test:e2e` script sets `NODE_ENV=test`.
5. `tests/e2e/helpers/mock.ts` — typed `override` / `requests` / `clear`.
6. `tests/e2e/helpers/auth.ts` — `loginAsMockUser` with full auth-flow overrides.
7. `tests/e2e/helpers/fixtures.ts` — `loggedInUser` fixture + auto `mock.clear()` in `beforeEach`.
8. Migrate `auth.spec.ts`; verify `pnpm test:e2e` passes without VPN.
9. Docs: README E2E section, `CLAUDE.md` pointer, `overview.md` M1.5 row.
