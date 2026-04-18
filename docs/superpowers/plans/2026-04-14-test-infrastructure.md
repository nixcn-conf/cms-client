# M1.5 Test Infrastructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a programmable mock backend for Playwright E2E tests so the suite runs offline, deterministically, and never mutates the real backend at `10.0.0.10:8000`.

**Architecture:** A single Node process (Hono on `:4010`) acts as a strict programmable stub — registered overrides only, no defaults, no state, no backend semantics. Every test declares the responses it depends on; unmatched requests fail loudly. Vite's proxy flips to the mock when `NODE_ENV=test`. Test-side typed helpers wrap the mock's HTTP control surface; a custom Playwright `test` fixture auto-clears mock state between tests and exposes a cookie-injection login helper.

**Tech Stack:** Hono (Node adapter), tsx, Zod, Playwright, SvelteKit, Vite.

## Reference

- Spec: `docs/superpowers/specs/2026-04-14-test-infrastructure-design.md`
- Cookie shape: `src/lib/server/session.ts`
- Existing E2E: `tests/e2e/auth.spec.ts`
- SDK: `src/lib/api/`

---

## File structure

| File                            | Action  | Responsibility                                                                                                            |
| ------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| `scripts/mock-server.ts`        | Create  | Hono app: override table, request log, control endpoints, unmatched-500, error handler                                    |
| `tests/e2e/helpers/mock.ts`     | Create  | Typed wrapper over `/__test/*` HTTP control surface (`override`, `requests`, `clear`)                                     |
| `tests/e2e/helpers/auth.ts`     | Create  | `loginAsMockUser`: cookie injection + `/user/info` override                                                               |
| `tests/e2e/helpers/fixtures.ts` | Create  | Custom `test`: `loggedInUser` fixture + auto-clear `beforeEach`                                                           |
| `tests/e2e/auth.spec.ts`        | Rewrite | Migrate to mock; full pipeline E2E in test 2                                                                              |
| `vite.config.ts`                | Modify  | Proxy target switches on `NODE_ENV === 'test'`                                                                            |
| `playwright.config.ts`          | Modify  | `webServer` array (mock + dev), `workers: 1`                                                                              |
| `package.json`                  | Modify  | New deps (`hono`, `@hono/node-server`, `tsx`); new scripts (`mock`); update `test:e2e` to `NODE_ENV=test playwright test` |
| `CLAUDE.md`                     | Modify  | Add "Writing E2E tests" section                                                                                           |
| `docs/superpowers/overview.md`  | Modify  | Add M1.5 row + cross-cutting mention                                                                                      |

---

## Task 1: NODE_ENV smoke check

Verify `NODE_ENV=test pnpm dev` produces a functional dev build. If a plugin breaks, the rest of the plan switches to a `USE_MOCK_API=1` env var instead. This task gates whether we proceed with the spec's chosen mechanism.

**Files:** none modified — manual verification only.

- [ ] **Step 1: Run dev server with NODE_ENV=test**

```bash
cd /home/nvirellia/Projects/cms-client-svelte
NODE_ENV=test pnpm dev
```

Expected: server starts on `http://localhost:5173/app/`, no warnings about NODE_ENV, no plugin errors. Wait ~5 seconds for Vite to settle.

- [ ] **Step 2: Smoke-test a route in the browser**

In another shell:

```bash
curl -sI http://localhost:5173/app/authorize | head -5
```

Expected: `HTTP/1.1 200 OK` with `content-type: text/html`.

- [ ] **Step 3: Stop the dev server**

`Ctrl-C` the dev server. No commit (nothing changed).

- [ ] **Step 4: Decision gate**

If steps 1–2 succeeded, proceed to Task 2 with `NODE_ENV=test`.

If a plugin broke (Tailwind, SvelteKit, anything keying off the standard `development`/`production` pair), STOP. Replace every `NODE_ENV === 'test'` reference in remaining tasks with `process.env.USE_MOCK_API === '1'`, and replace `NODE_ENV=test` in `test:e2e` with `USE_MOCK_API=1`. Otherwise the rest of the plan stands.

---

## Task 2: Add devDependencies + mock script

**Files:**

- Modify: `package.json`

- [ ] **Step 1: Install Hono + tsx**

```bash
cd /home/nvirellia/Projects/cms-client-svelte
pnpm add -D hono @hono/node-server tsx
```

Expected: `package.json` updated; `pnpm-lock.yaml` updated.

- [ ] **Step 2: Add mock script to package.json**

Edit `package.json`. Inside `"scripts"`, add `"mock": "tsx scripts/mock-server.ts"` after the existing `"test:e2e"` line. The `"scripts"` block should look like:

```json
"scripts": {
    "dev": "vite dev",
    "build": "vite build",
    "preview": "vite preview",
    "prepare": "svelte-kit sync || echo ''",
    "check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
    "check:watch": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --watch",
    "lint": "prettier --check . && eslint .",
    "lint:fix": "prettier --write . && eslint --fix .",
    "gen": "openapi-ts",
    "test": "pnpm test:unit && pnpm test:e2e",
    "test:unit": "vitest run",
    "test:e2e": "NODE_ENV=test playwright test",
    "mock": "tsx scripts/mock-server.ts"
},
```

Note the `test:e2e` line also gains the `NODE_ENV=test` prefix.

- [ ] **Step 3: Verify pnpm recognizes the new scripts**

```bash
pnpm run | grep -E '^  (mock|test:e2e)'
```

Expected output includes both `mock` and `test:e2e`.

- [ ] **Step 4: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "$(cat <<'EOF'
chore(test): add hono + tsx for mock server; wire mock + NODE_ENV scripts

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Mock server — skeleton + crash-resilience

Create the bare Hono app: listens on `:4010`, has a health route, and a top-level error handler that converts any thrown error into a `500` with a diagnostic body.

**Files:**

- Create: `scripts/mock-server.ts`

- [ ] **Step 1: Write the mock server skeleton**

Create `scripts/mock-server.ts`:

```ts
import { serve } from '@hono/node-server';
import { Hono } from 'hono';

const app = new Hono();

// Top-level error handler: any thrown error becomes a 500 with a diagnostic body.
// Prevents a single malformed test payload from killing the process and
// cascade-failing the whole Playwright suite.
app.onError((err, c) => {
	console.error(`[mock] handler error: ${err.message}`);
	return c.json({ status: 500, msg: `mock: handler error: ${err.message}` }, 500);
});

// Health endpoint for manual smoke checks.
app.get('/__test/health', (c) => c.json({ ok: true }));

const port = 4010;
serve({ fetch: app.fetch, port }, ({ port }) => {
	console.error(`[mock] listening on http://localhost:${port}`);
});
```

- [ ] **Step 2: Run the mock and curl health**

Shell A:

```bash
pnpm mock
```

Expected stderr: `[mock] listening on http://localhost:4010`.

Shell B:

```bash
curl -s http://localhost:4010/__test/health
```

Expected: `{"ok":true}`.

- [ ] **Step 3: Stop the mock**

`Ctrl-C` shell A.

- [ ] **Step 4: Commit**

```bash
git add scripts/mock-server.ts
git commit -m "$(cat <<'EOF'
feat(test): mock server skeleton with crash-resilient error handler

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Mock server — override table + matcher + unmatched 500

Add the override `Map`, the request-matching middleware, and the unmatched-request 500.

**Files:**

- Modify: `scripts/mock-server.ts`

- [ ] **Step 1: Extend the mock server**

Replace `scripts/mock-server.ts` with:

```ts
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { z } from 'zod';

type OverrideResponse = { status: number; body?: unknown; headers?: Record<string, string> };

const overrides = new Map<string, OverrideResponse>();
const overrideKey = (method: string, path: string) => `${method.toUpperCase()} ${path}`;

const overrideSchema = z.object({
	method: z.enum(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']),
	pathPattern: z.string().min(1),
	response: z.object({
		status: z.number().int().min(100).max(599),
		body: z.unknown().optional(),
		headers: z.record(z.string()).optional()
	})
});

const app = new Hono();

app.onError((err, c) => {
	console.error(`[mock] handler error: ${err.message}`);
	return c.json({ status: 500, msg: `mock: handler error: ${err.message}` }, 500);
});

// Health for manual smoke checks.
app.get('/__test/health', (c) => c.json({ ok: true }));

// Register an override. Last writer wins for the same {method, pathPattern} key.
app.post('/__test/override', async (c) => {
	const parsed = overrideSchema.parse(await c.req.json());
	overrides.set(overrideKey(parsed.method, parsed.pathPattern), parsed.response);
	console.error(
		`[mock] override registered: ${parsed.method} ${parsed.pathPattern} → ${parsed.response.status}`
	);
	return c.json({ ok: true });
});

// Clear all overrides (request log added in the next task).
app.delete('/__test/override', (c) => {
	overrides.clear();
	console.error(`[mock] overrides cleared`);
	return c.json({ ok: true });
});

// Catch-all: serve override or 500 unmatched. Must come last.
app.all('*', (c) => {
	const method = c.req.method;
	const path = new URL(c.req.url).pathname;
	const override = overrides.get(overrideKey(method, path));

	if (override) {
		console.error(`[mock] ${method} ${path} → ${override.status}`);
		const headers = override.headers ?? {};
		return new Response(override.body === undefined ? null : JSON.stringify(override.body), {
			status: override.status,
			headers: { 'content-type': 'application/json', ...headers }
		});
	}

	const msg = `mock: no override for ${method} ${path}; register one in your test`;
	console.error(`[mock] ${method} ${path} → 500 (unmatched)`);
	return c.json({ status: 500, msg }, 500);
});

const port = 4010;
serve({ fetch: app.fetch, port }, ({ port }) => {
	console.error(`[mock] listening on http://localhost:${port}`);
});
```

- [ ] **Step 2: Run the mock**

Shell A: `pnpm mock`.

- [ ] **Step 3: Verify unmatched returns 500**

Shell B:

```bash
curl -is http://localhost:4010/anything-else | head -3
```

Expected first lines:

```
HTTP/1.1 500 Internal Server Error
content-type: application/json
```

And body contains `mock: no override for GET /anything-else; register one in your test`.

- [ ] **Step 4: Verify override round-trip**

```bash
curl -s -X POST http://localhost:4010/__test/override \
  -H 'content-type: application/json' \
  -d '{"method":"GET","pathPattern":"/user/info","response":{"status":200,"body":{"hello":"alice"}}}'
```

Expected: `{"ok":true}`.

```bash
curl -s http://localhost:4010/user/info
```

Expected: `{"hello":"alice"}`.

- [ ] **Step 5: Verify malformed payload fails gracefully**

```bash
curl -is -X POST http://localhost:4010/__test/override \
  -H 'content-type: application/json' \
  -d '{"method":"INVALID"}' | head -3
```

Expected: `HTTP/1.1 500`. Mock keeps running (no crash). Body contains `mock: handler error: …`. Confirm by running `curl -s http://localhost:4010/__test/health` again — still `{"ok":true}`.

- [ ] **Step 6: Verify clear works**

```bash
curl -s -X DELETE http://localhost:4010/__test/override
curl -is http://localhost:4010/user/info | head -1
```

Expected: `{"ok":true}` then `HTTP/1.1 500` (override gone).

- [ ] **Step 7: Stop mock; commit**

`Ctrl-C` shell A.

```bash
git add scripts/mock-server.ts
git commit -m "$(cat <<'EOF'
feat(test): mock server override table with last-writer-wins matcher

Adds Zod-validated /__test/override (POST/DELETE), exact-path matching
keyed on "METHOD pathname", and a catch-all that returns 500 with a
diagnostic message when no override matches — surfacing missing test
setup loudly instead of silently serving a fake default.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Mock server — request log + GET /\_\_test/requests

Record every inbound request (excluding `/__test/*` control endpoints), serve via `GET /__test/requests` with optional `method` + `path` query filters. Include log clearing in `DELETE /__test/override`.

**Files:**

- Modify: `scripts/mock-server.ts`

- [ ] **Step 1: Extend the mock server**

Replace `scripts/mock-server.ts` with the version below (full file shown — copy verbatim):

```ts
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { z } from 'zod';

type OverrideResponse = { status: number; body?: unknown; headers?: Record<string, string> };
type RecordedRequest = {
	method: string;
	path: string;
	query: Record<string, string>;
	body: unknown;
	headers: Record<string, string>;
};

const overrides = new Map<string, OverrideResponse>();
const requestLog: RecordedRequest[] = [];
const overrideKey = (method: string, path: string) => `${method.toUpperCase()} ${path}`;

const overrideSchema = z.object({
	method: z.enum(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']),
	pathPattern: z.string().min(1),
	response: z.object({
		status: z.number().int().min(100).max(599),
		body: z.unknown().optional(),
		headers: z.record(z.string()).optional()
	})
});

const app = new Hono();

app.onError((err, c) => {
	console.error(`[mock] handler error: ${err.message}`);
	return c.json({ status: 500, msg: `mock: handler error: ${err.message}` }, 500);
});

app.get('/__test/health', (c) => c.json({ ok: true }));

app.post('/__test/override', async (c) => {
	const parsed = overrideSchema.parse(await c.req.json());
	overrides.set(overrideKey(parsed.method, parsed.pathPattern), parsed.response);
	console.error(
		`[mock] override registered: ${parsed.method} ${parsed.pathPattern} → ${parsed.response.status}`
	);
	return c.json({ ok: true });
});

app.delete('/__test/override', (c) => {
	overrides.clear();
	requestLog.length = 0;
	console.error(`[mock] overrides + request log cleared`);
	return c.json({ ok: true });
});

// Returns recorded requests newest-first, optionally filtered by method/path.
app.get('/__test/requests', (c) => {
	const method = c.req.query('method')?.toUpperCase();
	const path = c.req.query('path');
	const filtered = requestLog
		.filter((r) => (method ? r.method === method : true))
		.filter((r) => (path ? r.path === path : true));
	// Newest first — log is appended in arrival order, so reverse for output.
	return c.json([...filtered].reverse());
});

// Catch-all: record then serve override or 500 unmatched.
app.all('*', async (c) => {
	const method = c.req.method;
	const url = new URL(c.req.url);
	const path = url.pathname;

	// Don't log /__test/* control traffic (would noise up assertions).
	if (!path.startsWith('/__test/')) {
		const query: Record<string, string> = {};
		url.searchParams.forEach((v, k) => (query[k] = v));
		const headers: Record<string, string> = {};
		c.req.raw.headers.forEach((v, k) => (headers[k] = v));
		let body: unknown = undefined;
		if (method !== 'GET' && method !== 'HEAD') {
			const text = await c.req.text();
			if (text) {
				try {
					body = JSON.parse(text);
				} catch {
					body = text;
				}
			}
		}
		requestLog.push({ method, path, query, body, headers });
	}

	const override = overrides.get(overrideKey(method, path));
	if (override) {
		console.error(`[mock] ${method} ${path} → ${override.status}`);
		const headers = override.headers ?? {};
		return new Response(override.body === undefined ? null : JSON.stringify(override.body), {
			status: override.status,
			headers: { 'content-type': 'application/json', ...headers }
		});
	}

	const msg = `mock: no override for ${method} ${path}; register one in your test`;
	console.error(`[mock] ${method} ${path} → 500 (unmatched)`);
	return c.json({ status: 500, msg }, 500);
});

const port = 4010;
serve({ fetch: app.fetch, port }, ({ port }) => {
	console.error(`[mock] listening on http://localhost:${port}`);
});
```

- [ ] **Step 2: Smoke-test the request log**

Shell A: `pnpm mock`.

Shell B:

```bash
# Empty log
curl -s 'http://localhost:4010/__test/requests'
# Expected: []

# Make a logged request (will 500 because no override, but should be logged)
curl -s http://localhost:4010/user/info > /dev/null
curl -s http://localhost:4010/user/info?id=42 > /dev/null
curl -s -X POST http://localhost:4010/auth/magic -H 'content-type: application/json' -d '{"email":"a@b.c"}' > /dev/null

# Filter
curl -s 'http://localhost:4010/__test/requests?path=/user/info'
# Expected: array of 2 entries, newest first (the ?id=42 one first)

curl -s 'http://localhost:4010/__test/requests?method=POST'
# Expected: array of 1 entry (the /auth/magic POST), with body: {"email":"a@b.c"}
```

- [ ] **Step 3: Verify clear wipes the log too**

```bash
curl -s -X DELETE http://localhost:4010/__test/override
curl -s 'http://localhost:4010/__test/requests'
# Expected: []
```

- [ ] **Step 4: Stop mock; commit**

`Ctrl-C` shell A.

```bash
git add scripts/mock-server.ts
git commit -m "$(cat <<'EOF'
feat(test): mock server request log with GET /__test/requests filter

Records every inbound non-control request (method, path, query, body,
headers) and exposes them newest-first via a query-string filterable
GET endpoint. DELETE /__test/override now wipes both the override
table and the request log so beforeEach has a single reset path.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Test helper `mock.ts`

Typed wrappers around the mock's HTTP control surface. Used by every E2E test.

**Files:**

- Create: `tests/e2e/helpers/mock.ts`

- [ ] **Step 1: Write the helper**

Create `tests/e2e/helpers/mock.ts`:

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
	/**
	 * Register a response for a given (method, pathPattern). Last writer wins
	 * for the same key — a later override replaces an earlier one mid-test.
	 */
	override: (
		method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
		pathPattern: string,
		response: { status: number; body?: unknown; headers?: Record<string, string> }
	) => post('/__test/override', { method, pathPattern, response }),

	/**
	 * Return recorded requests matching the filter, newest first.
	 * For "did the UI re-fetch?" assertions, check `.length`, not just `[0]`.
	 */
	requests: (filter: { method?: string; path?: string } = {}): Promise<RecordedRequest[]> => {
		const qs = new URLSearchParams(
			Object.entries(filter).filter(([, v]) => v !== undefined) as [string, string][]
		);
		return fetch(`${MOCK}/__test/requests?${qs}`).then((r) => r.json());
	},

	/**
	 * Clear override table + request log. Wired to `beforeEach` once in
	 * `fixtures.ts`; tests don't call this directly.
	 */
	clear: () => fetch(`${MOCK}/__test/override`, { method: 'DELETE' })
};
```

- [ ] **Step 2: Type-check**

```bash
pnpm check
```

Expected: 0 errors. (The new file has no consumers yet — passes by construction.)

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/helpers/mock.ts
git commit -m "$(cat <<'EOF'
feat(test): typed mock helper wrapping /__test control surface

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: Login helper `auth.ts`

Cookie injection + `/user/info` override. Bypasses the magic-link UI for every test except the dedicated auth spec.

**Files:**

- Create: `tests/e2e/helpers/auth.ts`

- [ ] **Step 1: Write the helper**

Create `tests/e2e/helpers/auth.ts`:

```ts
import type { Page } from '@playwright/test';
import type { ServiceUserUserInfo } from '$lib/api';
import { mock } from './mock';

/**
 * Inject session cookies + register the GET /user/info override. The full
 * magic-link → token-exchange → cookie-set pipeline is NOT re-run; that path
 * is exercised end-to-end exactly once in auth.spec.ts. Other tests skip
 * straight to the authenticated state.
 *
 * Cookies omit `secure: true` (real cookies in src/lib/server/session.ts use
 * it) — browsers drop Secure cookies on http://localhost. Intentional
 * divergence; tests verify auth-gated behavior, not cookie flag plumbing.
 *
 * Must run BEFORE the first page.goto(). The `loggedInUser` fixture in
 * fixtures.ts ensures this ordering.
 */
export async function loginAsMockUser(
	page: Page,
	opts: { user?: Partial<ServiceUserUserInfo> } = {}
): Promise<ServiceUserUserInfo> {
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

	await mock.override('GET', '/user/info', {
		status: 200,
		body: { status: 200, data: user }
	});

	return user;
}
```

- [ ] **Step 2: Type-check**

```bash
pnpm check
```

Expected: 0 errors. If `ServiceUserUserInfo` is missing required fields beyond what the helper sets, the literal will fail to type-check — extend the spread with the required ones (consult `src/lib/api/types.gen.ts`). Make the minimal change to satisfy the type and re-run.

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/helpers/auth.ts
git commit -m "$(cat <<'EOF'
feat(test): loginAsMockUser cookie-injection helper

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 8: Custom `test` fixture `fixtures.ts`

Re-export Playwright's `test` extended with `loggedInUser` + auto `mock.clear()` in `beforeEach`. This is the **single** state-reset mechanism.

**Files:**

- Create: `tests/e2e/helpers/fixtures.ts`

- [ ] **Step 1: Write the fixture**

Create `tests/e2e/helpers/fixtures.ts`:

```ts
import { test as base, expect } from '@playwright/test';
import type { ServiceUserUserInfo } from '$lib/api';
import { mock } from './mock';
import { loginAsMockUser } from './auth';

export const test = base.extend<{ loggedInUser: ServiceUserUserInfo }>({
	loggedInUser: async ({ page }, use) => {
		const user = await loginAsMockUser(page);
		await use(user);
	}
});

// Single source of truth for state reset. Tests never call mock.clear() directly.
test.beforeEach(async () => {
	await mock.clear();
});

export { expect };
```

- [ ] **Step 2: Type-check**

```bash
pnpm check
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/helpers/fixtures.ts
git commit -m "$(cat <<'EOF'
feat(test): custom Playwright test fixture with auto mock.clear

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 9: Vite proxy switching

Switch the proxy target based on `NODE_ENV === 'test'`.

**Files:**

- Modify: `vite.config.ts`

- [ ] **Step 1: Update vite.config.ts**

Replace the entire contents of `vite.config.ts`:

```ts
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const apiTarget =
	process.env.NODE_ENV === 'test' ? 'http://localhost:4010' : 'http://10.0.0.10:8000';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		proxy: {
			'/app/api': apiTarget
		}
	}
});
```

- [ ] **Step 2: Verify dev (real backend) still works**

```bash
pnpm dev &
sleep 3
curl -sI http://localhost:5173/app/authorize | head -1
kill %1
```

Expected: `HTTP/1.1 200 OK`. (Backend not consulted on this route — load function makes no SDK calls; we're just verifying the dev server boots.)

- [ ] **Step 3: Verify test mode points at mock**

Shell A: `pnpm mock` (in one terminal).
Shell B:

```bash
# Override /user/info on the mock first
curl -s -X POST http://localhost:4010/__test/override \
  -H 'content-type: application/json' \
  -d '{"method":"GET","pathPattern":"/user/info","response":{"status":200,"body":{"hello":"via vite"}}}'

# Start dev server in test mode
NODE_ENV=test pnpm dev &
sleep 3

# Hit the SvelteKit-proxied path; should reach the mock
curl -s http://localhost:5173/app/api/v1/user/info
# Expected: {"hello":"via vite"}

kill %1
```

Then `Ctrl-C` shell A.

- [ ] **Step 4: Commit**

```bash
git add vite.config.ts
git commit -m "$(cat <<'EOF'
feat(test): vite proxy targets mock when NODE_ENV=test

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 10: Playwright config — webServer array + workers: 1

**Files:**

- Modify: `playwright.config.ts`

- [ ] **Step 1: Update playwright.config.ts**

Replace the entire contents:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	workers: 1, // Mock server holds shared state; revisit when suite grows past ~50 tests.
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
	],
	use: { baseURL: 'http://localhost:5173' },
	projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }]
});
```

- [ ] **Step 2: Verify Playwright still parses the config**

```bash
pnpm exec playwright test --list
```

Expected: lists existing tests (`auth.spec.ts` tests) without errors. Don't run them yet — `auth.spec.ts` isn't migrated.

- [ ] **Step 3: Commit**

```bash
git add playwright.config.ts
git commit -m "$(cat <<'EOF'
chore(test): playwright webServer array (mock + dev), workers: 1

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 11: Migrate `auth.spec.ts`

Rewrite both tests against the mock. Test 1 drops the `page.route` call entirely; test 2 declares the full auth-flow overrides inline (this is the only test that exercises the full pipeline, so the overrides belong here, not in a helper).

**Files:**

- Rewrite: `tests/e2e/auth.spec.ts`

- [ ] **Step 1: Replace auth.spec.ts**

Overwrite `tests/e2e/auth.spec.ts`:

```ts
import { test, expect } from './helpers/fixtures';
import { mock } from './helpers/mock';

test('anonymous user is redirected from /app/ to /app/authorize', async ({ page }) => {
	// hooks.server.ts skips getUserInfo when no access_token cookie is present,
	// so this path makes zero backend calls — no overrides needed.
	await page.goto('/app/');
	await expect(page).toHaveURL(/\/app\/authorize/);
	await expect(page.getByRole('heading', { name: /Nix CN CMS/ })).toBeVisible();
});

test('full magic-link → token → dashboard flow against mock', async ({ page }) => {
	// The dev-mode auto-follow path: /auth/magic returns a uri that the form
	// action redirects to → /token exchanges code for tokens → cookies set →
	// hooks.server.ts loads the user → dashboard renders.
	await mock.override('POST', '/auth/magic', {
		status: 200,
		body: { status: 200, data: { uri: '/app/token?code=test-code' } }
	});
	await mock.override('POST', '/auth/token', {
		status: 200,
		body: {
			status: 200,
			data: { access_token: 'test-access', refresh_token: 'test-refresh' }
		}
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
	// Avatar dropdown trigger is always visible; the email lives inside the
	// dropdown content which is CSS-hidden until interaction. Open it first.
	await page.getByRole('button', { name: 'user menu' }).click();
	await expect(page.getByText('edolstra@gmail.com')).toBeVisible();
});
```

- [ ] **Step 2: Type-check**

```bash
pnpm check
```

Expected: 0 errors. If the `data` object in the user override is missing required `ServiceUserUserInfo` fields, the test won't compile — consult `src/lib/api/types.gen.ts` and add them.

- [ ] **Step 3: Run the suite without VPN**

Disconnect from VPN if connected (or just trust that Vite proxy → `localhost:4010` won't escape):

```bash
pnpm test:e2e
```

Expected: both tests pass. Mock server is auto-started by Playwright's `webServer` array.

If a test fails:

- `mock: no override for METHOD /path` → the test triggered an SDK call we didn't anticipate. Read the failure carefully, add the missing override, rerun. Don't add a "safety default" — the loud failure is doing its job.
- `addCookies` complaint → ensure `loginAsMockUser` isn't being invoked here; this test doesn't use the fixture.
- Layout/timing flakes → bump assertions to use Playwright's auto-retrying matchers (`.toHaveURL`, `.toBeVisible` already retry).

- [ ] **Step 4: Verify M1 lint + check still pass**

```bash
pnpm check && pnpm lint
```

Expected: both clean.

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/auth.spec.ts
git commit -m "$(cat <<'EOF'
test(e2e): migrate auth smoke tests to mock backend

Test 1 (anonymous redirect) drops the page.route() stub — the
anonymous path makes no backend calls. Test 2 rewires to exercise
the complete dev-mode pipeline against the mock: magic → uri
auto-follow → token exchange → cookies → hooks.server.ts → user
info → dashboard. This is now the single end-to-end check of the
full auth flow; everything else uses cookie injection via the
loggedInUser fixture.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 12: Document the convention

Add a short "Writing E2E tests" section to `CLAUDE.md` so future agentic sessions immediately know how the mock works and what conventions to follow.

**Files:**

- Modify: `CLAUDE.md`

- [ ] **Step 1: Append the section**

Open `CLAUDE.md`. Find the existing `## Conventions` section. Add a new top-level section **after** `## Conventions` and **before** `## Milestone workflow`:

```markdown
## Writing E2E tests

E2E tests run against a programmable mock backend at `http://localhost:4010` (Hono in `scripts/mock-server.ts`). Vite's proxy auto-targets the mock when `NODE_ENV=test` (set by the `test:e2e` script). No real backend is involved.

**Conventions:**

1. **Import the customized `test`** from `tests/e2e/helpers/fixtures` — never `@playwright/test` directly. The custom test wraps `mock.clear()` in `beforeEach`, so tests start with empty overrides + empty request log.

2. **Auth ceremony lives in the `loggedInUser` fixture.** Tests that need to start authenticated request the fixture: `test('foo', async ({ page, loggedInUser }) => { ... })`. This injects session cookies and registers a `GET /user/info` override. The full magic-link UI flow is verified exactly once, in `auth.spec.ts`.

3. **Every other endpoint the test hits, override inline.** Use `mock.override(METHOD, PATH, { status, body })` in the test body. Don't hide overrides in helpers — readers should see what the backend returns for that test without chasing dependencies.

4. **Mutation tests chain overrides.** Set the pre-mutation GET override → trigger the UI action that PATCHes → set the post-mutation GET override → assert on UI re-render → assert on `mock.requests({method, path})` to verify the PATCH carried the right body.

5. **Unmatched requests are a signal, not a bug to suppress.** If a test fails with `mock: no override for METHOD /path`, the test is incomplete — add the missing override. Never add safety defaults to silence the failure.

6. **401-triggered refresh.** Any test that overrides an SDK call with `status: 401` will trigger `createApiClient`'s 401 interceptor and call `POST /auth/refresh` — register a `/auth/refresh` override too, otherwise the refresh hits the unmatched-500 and the test fails for the wrong reason.

See `docs/superpowers/specs/2026-04-14-test-infrastructure-design.md` for the full design.
```

- [ ] **Step 2: Verify formatting**

```bash
pnpm lint
```

Expected: clean (Prettier may reflow whitespace; if so, run `pnpm lint:fix`).

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md
git commit -m "$(cat <<'EOF'
docs: add Writing E2E tests section to CLAUDE.md

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Task 13: Update overview.md

**Files:**

- Modify: `docs/superpowers/overview.md`

- [ ] **Step 1: Add M1.5 row to the status table**

Open `docs/superpowers/overview.md`. Find the milestone table near the top (the one with rows for M1, M2, …). Insert a new row between M1 and M2:

```markdown
| 1.5 | Test infrastructure | ✅ shipped | [2026-04-14-test-infrastructure-design.md](specs/2026-04-14-test-infrastructure-design.md) | [2026-04-14-test-infrastructure.md](plans/2026-04-14-test-infrastructure.md) | `foundation` |
```

(Use whatever branch name you're on if not `foundation`.)

- [ ] **Step 2: Add the cross-cutting note**

Find the "Cross-cutting architecture (invariants)" section. Append this bullet at the end of the bulleted list:

```markdown
- **E2E tests run against a programmable mock backend** (`scripts/mock-server.ts`, `tests/e2e/helpers/`). Vite proxy auto-flips when `NODE_ENV=test`. Tests never hit the real backend — see `CLAUDE.md` "Writing E2E tests" and `docs/superpowers/specs/2026-04-14-test-infrastructure-design.md`.
```

- [ ] **Step 3: Add an M1.5 paragraph in the milestone roadmap**

Find the "Milestone roadmap" section. Insert this paragraph between M1 and M2:

```markdown
**M1.5 — Test infrastructure (shipped).** Programmable mock backend (Hono on `:4010`) with override-only semantics — no defaults, no state, no backend semantics. Vite proxy switches to the mock when `NODE_ENV=test`. Test-side typed helpers (`mock.override`, `mock.requests`, `mock.clear`); custom Playwright `test` fixture auto-clears mock state and exposes a cookie-injection `loggedInUser` fixture. M1's auth smoke migrated; full magic-link pipeline verified end-to-end against the mock. Out of scope: backend-like state in the mock, openapi-driven defaults (Prism evaluated and rejected), per-worker mock isolation.
```

- [ ] **Step 4: Verify formatting**

```bash
pnpm lint
```

Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/overview.md
git commit -m "$(cat <<'EOF'
docs: add M1.5 to overview status table + roadmap

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Final verification

After all tasks land, run the full check:

- [ ] **Step 1: Disconnect from VPN (or block 10.0.0.10)**

```bash
# Confirm the real backend is unreachable
curl --max-time 2 -sI http://10.0.0.10:8000/swagger/doc.json && echo "STILL CONNECTED" || echo "OFFLINE OK"
```

Expected: `OFFLINE OK`.

- [ ] **Step 2: Run the full test suite**

```bash
pnpm test
```

Expected: `pnpm test:unit` passes (M1 unit tests), then `pnpm test:e2e` passes (both migrated tests). Total runtime ~10–20 seconds.

- [ ] **Step 3: Verify lint + check**

```bash
pnpm check && pnpm lint
```

Expected: both clean.

- [ ] **Step 4: Inspect git log**

```bash
git log --oneline -15
```

Expected: 12 new commits (Tasks 2 through 13), all with Claude co-author trailer.

If anything's wrong, debug at the failing layer (mock server logs to stderr — Playwright captures and surfaces them on failure).
