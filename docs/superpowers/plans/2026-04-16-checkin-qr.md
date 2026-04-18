# Check-in / QR Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the full check-in surface — a Lv20+ staff scanner page at `/checkin` and an attendee QR display dialog on the event detail page.

**Architecture:** Staff scanner lives under a new `(staff-lv20)` route group gated at Lv20+; the scanner page uses `@zxing/browser` for camera decoding and a bespoke `OtpInput.svelte` for manual code entry, both submitting to a `?/submit` form action. Attendee QR display is a Bits UI dialog on the event detail page that fetches a code from two new `+server.ts` proxy routes, renders a QR via the `qrcode` package, and polls every 3 s for confirmation.

**Tech Stack:** `@zxing/browser` (QR camera decode), `qrcode` (QR image generation), Svelte 5 runes, SvelteKit form actions, Bits UI Dialog, DaisyUI 5, Playwright + Hono mock server for E2E.

---

## File Map

**Create:**

- `src/routes/(app)/(staff-lv20)/+layout.server.ts` — Lv20 permission gate
- `src/routes/(app)/(staff-lv20)/checkin/+page.server.ts` — `?/submit` form action
- `src/routes/(app)/(staff-lv20)/checkin/+page.svelte` — scanner page
- `src/routes/(app)/checkin-code/+server.ts` — GET proxy → `getEventCheckin`
- `src/routes/(app)/checkin-code/query/+server.ts` — GET proxy → `getEventCheckinQuery`
- `src/lib/components/OtpInput.svelte` — 6-box OTP input (scanner only)
- `src/lib/components/CheckinScanner.svelte` — `@zxing/browser` camera component
- `src/lib/components/CheckinQrDialog.svelte` — attendee QR display dialog
- `tests/e2e/checkin.spec.ts` — E2E tests for both flows

**Modify:**

- `src/routes/(app)/+layout.svelte` — add "扫码签到" sidebar entry for Lv20+
- `src/routes/(app)/events/[eventId]/+page.svelte` — wire up "签到" button + `CheckinQrDialog`
- `tests/e2e/helpers/fixtures.ts` — add `staffUser` fixture (Lv20)

---

### Task 1: Install dependencies

**Files:**

- Modify: `package.json` (via pnpm)

- [ ] **Install packages**

```bash
pnpm add @zxing/browser qrcode
pnpm add -D @types/qrcode
```

- [ ] **Verify install**

```bash
pnpm check
```

Expected: no new type errors.

- [ ] **Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore(deps): add @zxing/browser and qrcode for M6 check-in"
```

---

### Task 2: `(staff-lv20)` permission gate + form action

**Files:**

- Create: `src/routes/(app)/(staff-lv20)/+layout.server.ts`
- Create: `src/routes/(app)/(staff-lv20)/checkin/+page.server.ts`

- [ ] **Create layout gate**

`src/routes/(app)/(staff-lv20)/+layout.server.ts`:

```ts
import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user || locals.user.permission_level < 20) {
		error(403, '权限不足');
	}
};
```

- [ ] **Create form action**

`src/routes/(app)/(staff-lv20)/checkin/+page.server.ts`:

```ts
import { fail } from '@sveltejs/kit';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { postEventCheckinSubmit } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import type { Actions } from './$types';

export const actions: Actions = {
	submit: async (event) => {
		const fd = await event.request.formData();
		const checkin_code = fd.get('checkin_code') as string;

		if (!checkin_code || !/^\d{6}$/.test(checkin_code)) {
			return fail(400, { message: '请输入6位签到码' });
		}

		const api = createApiClient(event);
		const result = await callSdk(() =>
			postEventCheckinSubmit({ client: api, body: { checkin_code } })
		);

		if (isErr(result)) return fail(400, { message: unwrapErr(result).message });
		return { success: true };
	}
};
```

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes (no page.svelte yet but server files are valid).

- [ ] **Commit**

```bash
git add src/routes/'(app)'/'(staff-lv20)'/
git commit -m "feat(checkin): (staff-lv20) gate and submit form action"
```

---

### Task 3: `staffUser` fixture + E2E tests (write first — expect failures)

**Files:**

- Modify: `tests/e2e/helpers/fixtures.ts`
- Create: `tests/e2e/checkin.spec.ts`

- [ ] **Add `staffUser` fixture**

In `tests/e2e/helpers/fixtures.ts`, add `staffUser` alongside `superAdminUser`:

```ts
export const test = base.extend<{
	_autoResetMock: void;
	loggedInUser: ServiceUserUserInfoData;
	superAdminUser: ServiceUserUserInfoData;
	staffUser: ServiceUserUserInfoData; // ← add this
}>({
	_autoResetMock: [
		// eslint-disable-next-line no-empty-pattern
		async ({}, use) => {
			await mock.clear();
			await use();
		},
		{ auto: true }
	],

	loggedInUser: async ({ page, _autoResetMock }, use) => {
		void _autoResetMock;
		const user = await loginAsMockUser(page);
		await use(user);
	},

	superAdminUser: async ({ page, _autoResetMock }, use) => {
		void _autoResetMock;
		const user = await loginAsMockUser(page, {
			user: { permission_level: 40, email: 'admin@test.local', username: 'superadmin' }
		});
		await use(user);
	},

	staffUser: async ({ page, _autoResetMock }, use) => {
		// ← add this
		void _autoResetMock;
		const user = await loginAsMockUser(page, {
			user: { permission_level: 20, email: 'staff@test.local', username: 'staff' }
		});
		await use(user);
	}
});
```

- [ ] **Write E2E tests**

`tests/e2e/checkin.spec.ts`:

```ts
import { expect } from '@playwright/test';
import { test } from './helpers/fixtures';
import { mock } from './helpers/mock';

// ─── Staff scanner ────────────────────────────────────────────────────────────

test('Lv10 user is blocked from /checkin with 403', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await page.goto('/app/checkin');
	await page.waitForLoadState('networkidle');
	await expect(page.getByText('权限不足')).toBeVisible();
});

test('staff scanner: valid code shows success alert', async ({ page, staffUser }) => {
	void staffUser;
	await mock.override('POST', '/event/checkin/submit', {
		status: 200,
		body: { status: 200, data: {} }
	});

	await page.goto('/app/checkin');
	await page.waitForLoadState('networkidle');

	// Fill OTP boxes — 6 individual inputs
	const boxes = page.locator('[data-otp-input] input');
	const digits = ['4', '8', '3', '9', '1', '7'];
	for (let i = 0; i < 6; i++) {
		await boxes.nth(i).fill(digits[i]);
	}

	// Last digit fill auto-submits; wait for success alert
	await expect(page.getByText('签到成功')).toBeVisible({ timeout: 5000 });
});

test('staff scanner: backend error shows error alert', async ({ page, staffUser }) => {
	void staffUser;
	await mock.override('POST', '/event/checkin/submit', {
		status: 400,
		body: { status: 400, msg: '签到码无效或已过期' }
	});
	// Also need refresh override in case of 401 cascade
	await mock.override('POST', '/auth/refresh', {
		status: 200,
		body: { status: 200, data: { access_token: 'new-token', refresh_token: 'new-refresh' } }
	});

	await page.goto('/app/checkin');
	await page.waitForLoadState('networkidle');

	const boxes = page.locator('[data-otp-input] input');
	for (let i = 0; i < 6; i++) await boxes.nth(i).fill('0');

	await expect(page.getByText('签到码无效或已过期')).toBeVisible({ timeout: 5000 });
});

// ─── Attendee QR dialog ───────────────────────────────────────────────────────

test('attendee QR dialog shows code and QR image', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await mock.override('GET', '/event/checkin', {
		status: 200,
		body: { status: 200, data: { checkin_code: '483917' } }
	});
	await mock.override('GET', '/event/checkin/query', {
		status: 200,
		body: { status: 200, data: { checkin_at: null } }
	});
	await mock.override('GET', '/event/info', {
		status: 200,
		body: {
			status: 200,
			data: {
				event_id: 'evt1',
				name: 'Test Event',
				subtitle: '',
				type: 'official',
				start_time: new Date(Date.now() - 3600_000).toISOString(),
				end_time: new Date(Date.now() + 3600_000).toISOString(),
				enable_kyc: false,
				is_joined: true,
				is_checked_in: false,
				is_agenda_published: false
			}
		}
	});

	await page.goto('/app/events/evt1');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: '签到' }).click();

	await expect(page.getByText('483917')).toBeVisible({ timeout: 5000 });
	await expect(page.locator('img[alt="checkin-qr"]')).toBeVisible();
});

test('attendee QR dialog shows success when poll detects check-in', async ({
	page,
	loggedInUser
}) => {
	void loggedInUser;
	await mock.override('GET', '/event/checkin', {
		status: 200,
		body: { status: 200, data: { checkin_code: '111111' } }
	});
	// First poll returns checked in immediately
	await mock.override('GET', '/event/checkin/query', {
		status: 200,
		body: { status: 200, data: { checkin_at: '2026-04-16T12:00:00Z' } }
	});
	await mock.override('GET', '/event/info', {
		status: 200,
		body: {
			status: 200,
			data: {
				event_id: 'evt1',
				name: 'Test Event',
				subtitle: '',
				type: 'official',
				start_time: new Date(Date.now() - 3600_000).toISOString(),
				end_time: new Date(Date.now() + 3600_000).toISOString(),
				enable_kyc: false,
				is_joined: true,
				is_checked_in: false,
				is_agenda_published: false
			}
		}
	});

	await page.goto('/app/events/evt1');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: '签到' }).click();

	await expect(page.getByText('签到成功')).toBeVisible({ timeout: 6000 });
});

test('attendee QR dialog shows error when code fetch fails', async ({ page, loggedInUser }) => {
	void loggedInUser;
	await mock.override('GET', '/event/checkin', {
		status: 500,
		body: { status: 500, msg: '服务器错误' }
	});
	await mock.override('GET', '/event/info', {
		status: 200,
		body: {
			status: 200,
			data: {
				event_id: 'evt1',
				name: 'Test Event',
				subtitle: '',
				type: 'official',
				start_time: new Date(Date.now() - 3600_000).toISOString(),
				end_time: new Date(Date.now() + 3600_000).toISOString(),
				enable_kyc: false,
				is_joined: true,
				is_checked_in: false,
				is_agenda_published: false
			}
		}
	});

	await page.goto('/app/events/evt1');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: '签到' }).click();

	await expect(page.getByText('获取签到码失败')).toBeVisible({ timeout: 5000 });
});
```

- [ ] **Run tests — expect failures**

```bash
pnpm test:e2e -g 'checkin'
```

Expected: all fail (page and dialog don't exist yet). Confirm failures are route-not-found / permission / element-not-found, not test infrastructure issues.

- [ ] **Commit test file**

```bash
git add tests/e2e/checkin.spec.ts tests/e2e/helpers/fixtures.ts
git commit -m "test(e2e): checkin scanner and QR dialog tests (failing)"
```

---

### Task 4: `OtpInput.svelte`

**Files:**

- Create: `src/lib/components/OtpInput.svelte`

- [ ] **Create component**

`src/lib/components/OtpInput.svelte`:

```svelte
<script lang="ts">
	let { onComplete }: { onComplete: (code: string) => void } = $props();

	let digits = $state<string[]>(['', '', '', '', '', '']);
	let inputs: HTMLInputElement[] = [];

	function handleInput(i: number, e: Event) {
		const raw = (e.target as HTMLInputElement).value.replace(/\D/g, '');
		// Take only last char (handles paste or accidental double-type)
		digits[i] = raw.slice(-1);
		if (digits[i] && i < 5) {
			inputs[i + 1]?.focus();
		}
		if (digits.every((d) => d.length === 1)) {
			onComplete(digits.join(''));
		}
	}

	function handleKeydown(i: number, e: KeyboardEvent) {
		if (e.key === 'Backspace' && !digits[i] && i > 0) {
			digits[i - 1] = '';
			inputs[i - 1]?.focus();
		}
	}

	function handlePaste(e: ClipboardEvent) {
		e.preventDefault();
		const text = (e.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 6);
		for (let i = 0; i < 6; i++) {
			digits[i] = text[i] ?? '';
		}
		if (text.length === 6) onComplete(text);
		else inputs[text.length]?.focus();
	}
</script>

<div class="flex gap-2" data-otp-input>
	{#each digits as digit, i}
		<input
			bind:this={inputs[i]}
			type="text"
			inputmode="numeric"
			maxlength="2"
			class="input w-10 text-center font-mono text-lg"
			value={digit}
			oninput={(e) => handleInput(i, e)}
			onkeydown={(e) => handleKeydown(i, e)}
			onpaste={handlePaste}
			aria-label={`签到码第 ${i + 1} 位`}
		/>
	{/each}
</div>
```

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes.

- [ ] **Commit**

```bash
git add src/lib/components/OtpInput.svelte
git commit -m "feat(checkin): OtpInput.svelte — 6-box digit input with auto-advance"
```

---

### Task 5: `CheckinScanner.svelte`

**Files:**

- Create: `src/lib/components/CheckinScanner.svelte`

- [ ] **Create component**

`src/lib/components/CheckinScanner.svelte`:

```svelte
<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount, onDestroy } from 'svelte';

	let { onScan }: { onScan: (code: string) => void } = $props();

	let videoEl: HTMLVideoElement | undefined = $state();
	let error = $state('');

	onMount(async () => {
		if (!browser) return;
		try {
			const { BrowserMultiFormatReader } = await import('@zxing/browser');
			const reader = new BrowserMultiFormatReader();

			const devices = await BrowserMultiFormatReader.listVideoInputDevices();
			if (devices.length === 0) {
				error = '未检测到摄像头';
				return;
			}
			// Prefer rear-facing camera on mobile
			const rear =
				devices.find((d) => /back|rear|environment/i.test(d.label)) ?? devices[devices.length - 1];

			await reader.decodeFromVideoDevice(rear.deviceId ?? null, videoEl!, (result, err) => {
				if (result) {
					const text = result.getText().replace(/\D/g, '').slice(0, 6);
					if (/^\d{6}$/.test(text)) onScan(text);
				}
				// err is thrown continuously while no QR in frame — ignore
				void err;
			});

			onDestroy(() => {
				BrowserMultiFormatReader.releaseAllStreams();
			});
		} catch (e) {
			error = e instanceof Error ? e.message : '摄像头初始化失败';
		}
	});
</script>

{#if error}
	<div class="alert alert-soft alert-error">
		<span>{error}</span>
	</div>
{:else}
	<div class="relative w-full overflow-hidden rounded-box bg-base-300" style="aspect-ratio: 1;">
		<!-- Corner brackets as viewfinder guides -->
		<div class="pointer-events-none absolute inset-0 z-10">
			<div
				class="absolute top-4 left-4 h-6 w-6 rounded-tl border-t-2 border-l-2 border-base-content/40"
			></div>
			<div
				class="absolute top-4 right-4 h-6 w-6 rounded-tr border-t-2 border-r-2 border-base-content/40"
			></div>
			<div
				class="absolute bottom-4 left-4 h-6 w-6 rounded-bl border-b-2 border-l-2 border-base-content/40"
			></div>
			<div
				class="absolute right-4 bottom-4 h-6 w-6 rounded-br border-r-2 border-b-2 border-base-content/40"
			></div>
		</div>
		<!-- svelte-ignore a11y_media_has_caption -->
		<video bind:this={videoEl} class="h-full w-full object-cover" playsinline autoplay muted
		></video>
	</div>
{/if}
```

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes.

- [ ] **Commit**

```bash
git add src/lib/components/CheckinScanner.svelte
git commit -m "feat(checkin): CheckinScanner.svelte — @zxing/browser camera decoder"
```

---

### Task 6: `/checkin/+page.svelte` — scanner page

**Files:**

- Create: `src/routes/(app)/(staff-lv20)/checkin/+page.svelte`

- [ ] **Create scanner page**

`src/routes/(app)/(staff-lv20)/checkin/+page.svelte`:

```svelte
<script lang="ts">
	import { browser } from '$app/environment';
	import { enhance } from '$app/forms';
	import CheckinScanner from '$lib/components/CheckinScanner.svelte';
	import OtpInput from '$lib/components/OtpInput.svelte';
	import type { ActionData } from './$types';

	const { form }: { form: ActionData } = $props();

	let formEl: HTMLFormElement | undefined = $state();
	let codeInput: HTMLInputElement | undefined = $state();
	let resetToken = $state(0); // bump to remount OtpInput and clear its digits
	let resultMsg = $state('');
	let resultKind: 'success' | 'error' | '' = $state('');
	let resetTimer: ReturnType<typeof setTimeout> | null = null;

	function showResult(kind: 'success' | 'error', msg: string) {
		resultKind = kind;
		resultMsg = msg;
		if (resetTimer) clearTimeout(resetTimer);
		resetTimer = setTimeout(() => {
			resultKind = '';
			resultMsg = '';
			resetToken++; // remounts OtpInput → clears digits
		}, 3000);
	}

	function handleScan(code: string) {
		if (!codeInput || !formEl) return;
		codeInput.value = code;
		formEl.requestSubmit();
	}

	function handleOtpComplete(code: string) {
		if (!codeInput || !formEl) return;
		codeInput.value = code;
		formEl.requestSubmit();
	}

	$effect(() => {
		if (!form) return;
		if ('success' in form && form.success) {
			showResult('success', '签到成功');
		} else if ('message' in form && form.message) {
			showResult('error', form.message as string);
		}
	});
</script>

<div class="mx-auto max-w-sm px-4 py-8">
	<h1 class="mb-6 font-sans text-xl font-semibold">扫码签到</h1>

	{#if resultKind === 'success'}
		<div class="mb-4 alert alert-soft alert-success">签到成功</div>
	{:else if resultKind === 'error'}
		<div class="mb-4 alert alert-soft alert-error">{resultMsg}</div>
	{/if}

	<form bind:this={formEl} method="POST" action="?/submit" use:enhance class="flex flex-col gap-6">
		<!-- Hidden input holds the assembled code from scanner or OTP -->
		<input bind:this={codeInput} type="hidden" name="checkin_code" />

		{#if browser}
			<CheckinScanner onScan={handleScan} />
		{:else}
			<div class="flex aspect-square w-full items-center justify-center rounded-box bg-base-300">
				<span class="text-sm text-base-content/40">摄像头加载中…</span>
			</div>
		{/if}

		<div class="flex items-center gap-3">
			<div class="h-px flex-1 bg-base-300"></div>
			<span class="text-xs text-base-content/40">或手动输入</span>
			<div class="h-px flex-1 bg-base-300"></div>
		</div>

		<div class="flex flex-col items-center gap-4">
			{#key resetToken}
				<OtpInput onComplete={handleOtpComplete} />
			{/key}
			<button type="submit" class="btn w-full btn-primary">提交</button>
		</div>
	</form>
</div>
```

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes.

- [ ] **Run scanner E2E tests**

```bash
pnpm test:e2e -g 'staff scanner'
```

Expected: the two scanner tests pass. The Lv10 gate test should also pass now.

- [ ] **Commit**

```bash
git add src/routes/'(app)'/'(staff-lv20)'/checkin/+page.svelte
git commit -m "feat(checkin): scanner page — camera viewfinder + OTP manual fallback"
```

---

### Task 7: Sidebar nav entry for Lv20+

**Files:**

- Modify: `src/routes/(app)/+layout.svelte`

- [ ] **Add nav entry**

In `src/routes/(app)/+layout.svelte`, add `QrCode` to the import and insert a new conditional block. The full modified script and the new sidebar block:

Add `QrCode` to the lucide import line (existing imports: `BarChart2, Menu, LogOut, User, Settings, Users`):

```svelte
import {(BarChart2, Menu, LogOut, User, Settings, Users, QrCode)} from '@lucide/svelte';
```

Insert after the closing `{/if}` of the `permission_level >= 30` block (after line 116) and before the `{#if data.user?.permission_level >= 40}` block:

```svelte
{#if data.user?.permission_level >= 20}
    {@const checkinHref = resolve('/checkin' as '/')}
    <li class="mt-2 menu-title">
        <span class="font-mono text-[0.6rem] tracking-[0.15em] uppercase opacity-40">签到</span>
    </li>
    <li>
        <a
            href={checkinHref}
            class:menu-active={page.url.pathname.startsWith(checkinHref)}
            onclick={() => (drawerOpen = false)}
        >
            <QrCode class="size-4 shrink-0" />
            <span>扫码签到</span>
        </a>
    </li>
{/if}
```

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes.

- [ ] **Commit**

```bash
git add src/routes/'(app)'/+layout.svelte
git commit -m "feat(checkin): add 扫码签到 sidebar entry for Lv20+ users"
```

---

### Task 8: Server proxy routes for attendee QR

**Files:**

- Create: `src/routes/(app)/checkin-code/+server.ts`
- Create: `src/routes/(app)/checkin-code/query/+server.ts`

- [ ] **Create code-fetch proxy**

`src/routes/(app)/checkin-code/+server.ts`:

```ts
import { error, json } from '@sveltejs/kit';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import { getEventCheckin } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const event_id = event.url.searchParams.get('event_id');
	if (!event_id) error(400, 'event_id required');

	const api = createApiClient(event);
	const result = await callSdk(() => getEventCheckin({ client: api, query: { event_id } }));

	if (isErr(result)) error(500, unwrapErr(result).message);
	return json({ checkin_code: unwrapOk(result).data?.checkin_code });
};
```

- [ ] **Create poll proxy**

`src/routes/(app)/checkin-code/query/+server.ts`:

```ts
import { error, json } from '@sveltejs/kit';
import { isErr, unwrapErr, unwrapOk } from 'option-t/plain_result';
import { getEventCheckinQuery } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const event_id = event.url.searchParams.get('event_id');
	if (!event_id) error(400, 'event_id required');

	const api = createApiClient(event);
	const result = await callSdk(() => getEventCheckinQuery({ client: api, query: { event_id } }));

	if (isErr(result)) error(500, unwrapErr(result).message);
	return json({ checkin_at: unwrapOk(result).data?.checkin_at ?? null });
};
```

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes.

- [ ] **Commit**

```bash
git add src/routes/'(app)'/checkin-code/
git commit -m "feat(checkin): server proxy routes for check-in code and poll"
```

---

### Task 9: `CheckinQrDialog.svelte`

**Files:**

- Create: `src/lib/components/CheckinQrDialog.svelte`

- [ ] **Create dialog component**

`src/lib/components/CheckinQrDialog.svelte`:

```svelte
<script lang="ts">
	import { Dialog } from 'bits-ui';
	import { base } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import QRCode from 'qrcode';

	let { eventId, children }: { eventId: string; children: import('svelte').Snippet } = $props();

	let open = $state(false);
	type Phase = 'loading' | 'ready' | 'success' | 'error';
	let phase: Phase = $state('loading');
	let checkinCode = $state('');
	let qrDataUrl = $state('');
	let errorMsg = $state('');
	let pollTimer: ReturnType<typeof setInterval> | null = null;

	async function fetchCode() {
		phase = 'loading';
		errorMsg = '';
		try {
			const res = await fetch(`${base}/checkin-code?event_id=${encodeURIComponent(eventId)}`);
			if (!res.ok) throw new Error('获取签到码失败，请稍后重试');
			const data: { checkin_code: string } = await res.json();
			checkinCode = data.checkin_code;
			qrDataUrl = await QRCode.toDataURL(checkinCode, { width: 200, margin: 1 });
			phase = 'ready';
			startPolling();
		} catch (e) {
			errorMsg = e instanceof Error ? e.message : '获取签到码失败，请稍后重试';
			phase = 'error';
		}
	}

	function startPolling() {
		pollTimer = setInterval(async () => {
			try {
				const res = await fetch(
					`${base}/checkin-code/query?event_id=${encodeURIComponent(eventId)}`
				);
				if (!res.ok) return;
				const data: { checkin_at: string | null } = await res.json();
				if (data.checkin_at) {
					stopPolling();
					phase = 'success';
					await invalidateAll();
					setTimeout(() => {
						open = false;
					}, 1500);
				}
			} catch {
				// Poll failure is non-fatal — keep trying
			}
		}, 3000);
	}

	function stopPolling() {
		if (pollTimer) clearInterval(pollTimer);
		pollTimer = null;
	}

	$effect(() => {
		if (open) {
			fetchCode();
		} else {
			stopPolling();
		}
		return () => stopPolling();
	});
</script>

<Dialog.Root bind:open>
	{@render children()}

	<Dialog.Portal>
		<Dialog.Overlay class="fixed inset-0 z-50 bg-base-content/20 backdrop-blur-sm" />
		<Dialog.Content
			class="fixed top-1/2 left-1/2 z-50 w-full max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-box bg-base-100 p-6 shadow-xl"
		>
			<Dialog.Title class="mb-4 font-sans text-base font-medium">签到</Dialog.Title>

			{#if phase === 'loading'}
				<div class="flex flex-col items-center gap-4 py-8">
					<span class="loading loading-md loading-spinner text-base-content/40"></span>
					<p class="text-sm text-base-content/40">正在获取签到码…</p>
				</div>
			{:else if phase === 'ready'}
				<div class="flex flex-col items-center gap-4">
					<img src={qrDataUrl} alt="checkin-qr" class="rounded" width="200" height="200" />
					<p class="font-mono text-2xl tracking-[0.2em] text-base-content">{checkinCode}</p>
					<p class="text-center text-xs text-base-content/40">请将二维码出示给工作人员扫描</p>
					<div class="flex items-center gap-2">
						<span class="inline-block h-1.5 w-1.5 rounded-full bg-base-content/20"></span>
						<span class="text-xs text-base-content/30">等待签到确认…</span>
					</div>
				</div>
			{:else if phase === 'success'}
				<div class="flex flex-col items-center gap-4 py-8">
					<div
						class="flex h-16 w-16 items-center justify-center rounded-full border border-base-300 bg-base-200"
					>
						<span class="text-2xl text-base-content/60">✓</span>
					</div>
					<p class="font-sans text-base text-base-content/80">签到成功</p>
				</div>
			{:else if phase === 'error'}
				<div class="flex flex-col items-center gap-4 py-8">
					<p class="text-center text-sm text-base-content/60">{errorMsg}</p>
					<button class="btn btn-ghost btn-sm" onclick={fetchCode}>重试</button>
				</div>
			{/if}

			{#if phase !== 'success'}
				<Dialog.Close class="btn mt-4 w-full btn-ghost btn-sm">关闭</Dialog.Close>
			{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
```

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes.

- [ ] **Commit**

```bash
git add src/lib/components/CheckinQrDialog.svelte
git commit -m "feat(checkin): CheckinQrDialog — QR display with polling and success state"
```

---

### Task 10: Wire event detail page

**Files:**

- Modify: `src/routes/(app)/events/[eventId]/+page.svelte`

- [ ] **Wire up the checkin button and dialog**

The event detail page already has the button skeleton. Replace lines 132–149 with the wired version. Full modified sidebar section (the entire `<aside>` block):

```svelte
<script lang="ts">
	import { browser } from '$app/environment';
	import dayjs from 'dayjs';
	import { ShieldCheck, Ticket, FileText } from '@lucide/svelte';
	import JoinDialog from '$lib/components/JoinDialog.svelte';
	import KycDialog from '$lib/components/KycDialog.svelte';
	import CheckinQrDialog from '$lib/components/CheckinQrDialog.svelte';
	import { createKycState } from '$lib/stores/kyc.svelte';
	import { Dialog } from 'bits-ui';
	import type { PageData } from './$types';

	const { data }: { data: PageData } = $props();
	const ev = $derived(data.ev);
	const kyc = createKycState(ev.event_id);
	let joinOpen = $state(false);

	const startStr = $derived(dayjs(ev.start_time).format('YYYY年MM月DD日'));
	const endStr = $derived(dayjs(ev.end_time).format('YYYY年MM月DD日'));

	// Check-in is active only while the event is ongoing (client clock).
	// SSR renders "未到签到时间" as a safe default; $derived updates on mount.
	const inRange = $derived(
		browser ? new Date(ev.start_time) <= new Date() && new Date() <= new Date(ev.end_time) : false
	);
</script>
```

Replace the three-way button block inside `<aside>`:

```svelte
{#if !ev.is_joined}
	<button
		type="button"
		class="btn w-full btn-primary"
		onclick={() => {
			if (ev.enable_kyc) kyc.setOpen(true);
			else joinOpen = true;
		}}
	>
		立即加入
	</button>
{:else if ev.is_checked_in}
	<button class="btn w-full" disabled>已签到</button>
{:else if inRange}
	<CheckinQrDialog eventId={ev.event_id}>
		<Dialog.Trigger class="btn w-full btn-primary">签到</Dialog.Trigger>
	</CheckinQrDialog>
{:else}
	<button class="btn w-full" disabled>未到签到时间</button>
{/if}
```

Keep the rest of the file unchanged (`JoinDialog`, `KycDialog` at bottom).

- [ ] **Run check**

```bash
pnpm check
```

Expected: passes.

- [ ] **Run full checkin E2E suite**

```bash
pnpm test:e2e -g 'checkin'
```

Expected: all 6 tests pass.

- [ ] **Run full E2E suite for regressions**

```bash
pnpm test:e2e
```

Expected: all existing tests still pass.

- [ ] **Run lint**

```bash
pnpm lint:fix
```

- [ ] **Commit**

```bash
git add src/routes/'(app)'/events/'[eventId]'/+page.svelte
git commit -m "feat(checkin): wire CheckinQrDialog into event detail page

Replaces the M6 placeholder button with the live check-in dialog.
inRange computed client-side so SSR renders a safe disabled state.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

### Task 11: Update overview + final check

**Files:**

- Modify: `docs/superpowers/overview.md`

- [ ] **Update overview status table**

In `docs/superpowers/overview.md`, update M6 row:

```markdown
| 6 | Check-in / QR | ✅ shipped | [2026-04-16-checkin-qr-design.md](specs/2026-04-16-checkin-qr-design.md) | [2026-04-16-checkin-qr.md](plans/2026-04-16-checkin-qr.md) | `main` |
```

And update the M6 roadmap blurb:

```markdown
**M6 — Check-in / QR (shipped).** `/checkin` staff scanner page (Lv20+, `(staff-lv20)` route group) with `@zxing/browser` camera viewfinder and 6-box `OtpInput.svelte` manual fallback; `?/submit` form action calls `POST /event/checkin/submit`. Attendee QR dialog on event detail page: fetches code via server proxy, renders QR with `qrcode` package, polls every 3 s, auto-closes on check-in. "扫码签到" sidebar entry for Lv20+. 6 E2E tests.
```

- [ ] **Final pnpm check + test:unit**

```bash
pnpm check && pnpm test:unit
```

Expected: both pass.

- [ ] **Commit**

```bash
git add docs/superpowers/overview.md docs/superpowers/plans/2026-04-16-checkin-qr.md
git commit -m "docs(plan): M6 check-in / QR implementation plan

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```
