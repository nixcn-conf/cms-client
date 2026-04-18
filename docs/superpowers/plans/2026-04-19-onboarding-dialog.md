# Onboarding Dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a mandatory, non-dismissable dialog to any logged-in user whose `username` is still the UUID assigned at registration, forcing them to set a real username and nickname before using the app.

**Architecture:** Detection lives in `(app)/+layout.server.ts` (UUID regex on `locals.user.username`); a named layout action `?/completeProfile` calls `patchUserUpdate`; the `OnboardingDialog` component receives `needsOnboarding` + `onboardingForm` props from the layout and closes itself via `invalidateAll()` on success.

**Tech Stack:** SvelteKit layout actions, sveltekit-superforms v2, Bits UI `Dialog`, DaisyUI 5, Zod, Playwright E2E

---

## File map

| File | Action | Purpose |
|---|---|---|
| `src/lib/schemas/onboarding.ts` | **Create** | Zod schema: required username + nickname |
| `src/routes/(app)/+layout.server.ts` | **Modify** | Add UUID detection, form init, named action |
| `src/lib/components/OnboardingDialog.svelte` | **Create** | Non-dismissable Bits UI dialog with superform |
| `src/routes/(app)/+layout.svelte` | **Modify** | Import + render `<OnboardingDialog>` |
| `tests/e2e/onboarding.spec.ts` | **Create** | 3 E2E tests covering happy path + error path |

---

## Task 1: Onboarding schema

**Files:**
- Create: `src/lib/schemas/onboarding.ts`

- [ ] **Step 1: Create the schema file**

```ts
import { z } from 'zod';

export const onboardingSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, '用户名至少 3 个字符')
    .max(32, '用户名最长 32 个字符')
    .regex(/^[a-zA-Z0-9_]+$/, '用户名只能包含字母、数字和下划线'),
  nickname: z.string().trim().min(1, '请输入昵称').max(64, '昵称最长 64 个字符'),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
```

- [ ] **Step 2: Verify types**

Run: `pnpm check`
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/schemas/onboarding.ts
git commit -m "feat(onboarding): add onboarding Zod schema"
```

---

## Task 2: Layout server — detection, form init, and action

**Files:**
- Modify: `src/routes/(app)/+layout.server.ts`

Current file (11 lines):
```ts
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url, cookies }) => {
  if (!locals.user) {
    const redirectTo = encodeURIComponent(url.pathname + url.search);
    throw redirect(303, `/app/authorize?redirect_to=${redirectTo}`);
  }
  const theme = (cookies.get('theme') as 'dark' | 'light') ?? 'dark';
  return { user: locals.user, theme };
};
```

- [ ] **Step 1: Replace the layout server file**

```ts
import { redirect, fail } from '@sveltejs/kit';
import { isErr, unwrapErr } from 'option-t/plain_result';
import { zod } from 'sveltekit-superforms/adapters';
import { setError, superValidate } from 'sveltekit-superforms';
import { patchUserUpdate } from '$lib/api';
import { createApiClient } from '$lib/server/api';
import { callSdk } from '$lib/server/errors';
import { onboardingSchema } from '$lib/schemas/onboarding';
import type { LayoutServerLoad, Actions } from './$types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: LayoutServerLoad = async ({ locals, url, cookies }) => {
  if (!locals.user) {
    const redirectTo = encodeURIComponent(url.pathname + url.search);
    throw redirect(303, `/app/authorize?redirect_to=${redirectTo}`);
  }
  const theme = (cookies.get('theme') as 'dark' | 'light') ?? 'dark';
  const needsOnboarding = UUID_RE.test(locals.user.username);
  const onboardingForm = await superValidate(zod(onboardingSchema));
  return { user: locals.user, theme, needsOnboarding, onboardingForm };
};

export const actions: Actions = {
  completeProfile: async (event) => {
    const onboardingForm = await superValidate(event.request, zod(onboardingSchema));
    if (!onboardingForm.valid) return fail(400, { onboardingForm });
    const api = createApiClient(event);
    const result = await callSdk(() =>
      patchUserUpdate({
        client: api,
        body: { username: onboardingForm.data.username, nickname: onboardingForm.data.nickname }
      })
    );
    if (isErr(result)) return setError(onboardingForm, '', unwrapErr(result).message);
    return { onboardingForm };
  }
};
```

- [ ] **Step 2: Verify types**

Run: `pnpm check`
Expected: no errors. If TypeScript complains that `Actions` is not exported from `./$types`, change `export const actions: Actions = {` to `export const actions = {` (remove the explicit type — TypeScript will infer it).

- [ ] **Step 3: Commit**

```bash
git add src/routes/(app)/+layout.server.ts
git commit -m "feat(onboarding): detect UUID username and add completeProfile layout action"
```

---

## Task 3: OnboardingDialog component

**Files:**
- Create: `src/lib/components/OnboardingDialog.svelte`

- [ ] **Step 1: Create the component**

```svelte
<script lang="ts">
  import { untrack } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import { superForm } from 'sveltekit-superforms';
  import { zod } from 'sveltekit-superforms/adapters';
  import { Dialog } from 'bits-ui';
  import type { SuperValidated } from 'sveltekit-superforms';
  import { onboardingSchema } from '$lib/schemas/onboarding';

  let {
    needsOnboarding,
    onboardingForm
  }: {
    needsOnboarding: boolean;
    onboardingForm: SuperValidated<typeof onboardingSchema>;
  } = $props();

  const {
    form,
    errors,
    enhance,
    submitting
  } = untrack(() =>
    superForm(onboardingForm, {
      dataType: 'form',
      validators: zod(onboardingSchema),
      onResult: ({ result }) => {
        if (result.type === 'success') {
          invalidateAll();
        }
      }
    })
  );
</script>

<Dialog.Root open={needsOnboarding}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="modal-open modal">
      <div class="modal-box">
        <Dialog.Title class="text-lg font-bold">完善个人资料</Dialog.Title>
        <p class="mt-1 text-sm text-base-content/50">请在继续使用前设置您的用户名和昵称。</p>

        <form method="POST" action="?/completeProfile" use:enhance class="mt-4 flex flex-col gap-4">
          {#if $errors._errors?.[0]}
            <div class="alert alert-soft alert-error text-sm">{$errors._errors[0]}</div>
          {/if}

          <fieldset class="fieldset">
            <legend class="fieldset-legend">用户名 *</legend>
            <label class="input w-full" class:input-error={$errors.username}>
              <span class="opacity-40">@</span>
              <input
                type="text"
                name="username"
                class="grow"
                placeholder="alice_chen"
                bind:value={$form.username}
                disabled={$submitting}
              />
            </label>
            {#if $errors.username}
              <p class="fieldset-label text-error">{$errors.username}</p>
            {:else}
              <p class="fieldset-label font-mono text-[0.72rem] opacity-40">3–32 字符，仅限字母 / 数字 / 下划线</p>
            {/if}
          </fieldset>

          <fieldset class="fieldset">
            <legend class="fieldset-legend">昵称 *</legend>
            <label class="input w-full" class:input-error={$errors.nickname}>
              <input
                type="text"
                name="nickname"
                class="grow"
                placeholder="Alice"
                bind:value={$form.nickname}
                disabled={$submitting}
              />
            </label>
            {#if $errors.nickname}
              <p class="fieldset-label text-error">{$errors.nickname}</p>
            {:else}
              <p class="fieldset-label font-mono text-[0.72rem] opacity-40">最多 64 字符，显示为您的展示名称</p>
            {/if}
          </fieldset>

          <div class="modal-action mt-2">
            <button type="submit" class="btn btn-block btn-primary" disabled={$submitting}>
              {#if $submitting}
                <span class="loading loading-sm loading-spinner"></span>
              {/if}
              保存并继续
            </button>
          </div>
        </form>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
```

- [ ] **Step 2: Verify types**

Run: `pnpm check`
Expected: no errors

---

## Task 4: Wire component into app layout

**Files:**
- Modify: `src/routes/(app)/+layout.svelte`

- [ ] **Step 1: Add import at the top of the `<script>` block**

In `src/routes/(app)/+layout.svelte`, add one import after the existing imports (before `let { data, children } = $props();`):

```ts
import OnboardingDialog from '$lib/components/OnboardingDialog.svelte';
```

The full import block should look like:

```svelte
<script lang="ts">
  import { page } from '$app/state';
  import { resolve, base } from '$app/paths';
  import { mainNav, secondaryNav } from '$lib/nav';
  import {
    BarChart2,
    Menu,
    LogOut,
    QrCode,
    User,
    Settings,
    Users,
    Sun,
    Moon
  } from '@lucide/svelte';
  import OnboardingDialog from '$lib/components/OnboardingDialog.svelte';
  let { data, children } = $props();
  // ... rest unchanged
</script>
```

- [ ] **Step 2: Render the dialog at the bottom of the template**

Add `<OnboardingDialog>` as the very last element inside the root `<div class="drawer lg:drawer-open">`, after the `<div class="drawer-side ...">` block:

```svelte
  <!-- existing drawer-side block ends here -->
  </div>

  <OnboardingDialog needsOnboarding={data.needsOnboarding} onboardingForm={data.onboardingForm} />
</div>
```

The closing `</div>` is the one that closes `<div class="drawer lg:drawer-open">` at line 24 of the original file.

- [ ] **Step 3: Verify types and run lint**

Run: `pnpm check`
Expected: no errors

Run: `pnpm lint:fix`

- [ ] **Step 4: Commit**

```bash
git add src/lib/components/OnboardingDialog.svelte src/routes/(app)/+layout.svelte
git commit -m "feat(onboarding): add OnboardingDialog component and wire into app layout"
```

---

## Task 5: E2E tests

**Files:**
- Create: `tests/e2e/onboarding.spec.ts`

Three tests:
1. Dialog appears when username is a UUID
2. Successful submit closes the dialog
3. Backend error (username taken) shows the error alert and keeps dialog open

The workbench page (`/app/`) is used as the landing page. It requires a `GET /event/list` mock (same as `workbench.spec.ts`).

- [ ] **Step 1: Create the test file**

```ts
import { test, expect } from './helpers/fixtures';
import { mock } from './helpers/mock';

const UUID_USERNAME = '550e8400-e29b-41d4-a716-446655440000';

const emptyEventList = {
  status: 200,
  body: { status: 200, data: { items: [] } }
};

test('dialog appears for UUID username and is not dismissable', async ({ page, loggedInUser }) => {
  void loggedInUser;
  // Override user/info AFTER fixture runs (last writer wins)
  await mock.override('GET', '/user/info', {
    status: 200,
    body: { status: 200, data: { ...loggedInUser, username: UUID_USERNAME } }
  });
  await mock.override('GET', '/event/list', emptyEventList);

  await page.goto('/app/');
  await page.waitForLoadState('networkidle');

  // Dialog is visible
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('完善个人资料')).toBeVisible();

  // Pressing Escape does not close it (non-dismissable)
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('successful submit closes the dialog', async ({ page, loggedInUser }) => {
  void loggedInUser;
  await mock.override('GET', '/user/info', {
    status: 200,
    body: { status: 200, data: { ...loggedInUser, username: UUID_USERNAME } }
  });
  await mock.override('GET', '/event/list', emptyEventList);

  await page.goto('/app/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('dialog')).toBeVisible();

  // Register success responses before submitting
  await mock.override('PATCH', '/user/update', { status: 200, body: { status: 200 } });
  await mock.override('GET', '/user/info', {
    status: 200,
    body: { status: 200, data: { ...loggedInUser, username: 'alice_real', nickname: 'Alice Real' } }
  });

  const dialog = page.getByRole('dialog');
  await dialog.locator('input[name="username"]').fill('alice_real');
  await dialog.locator('input[name="nickname"]').fill('Alice Real');
  await page.getByRole('button', { name: /保存并继续/i }).click();

  await expect(page.getByRole('dialog')).not.toBeVisible();

  // Verify PATCH body
  const patches = await mock.requests({ method: 'PATCH', path: '/user/update' });
  expect(patches).toHaveLength(1);
  expect(patches[0].body).toMatchObject({ username: 'alice_real', nickname: 'Alice Real' });
});

test('backend error shows alert and keeps dialog open', async ({ page, loggedInUser }) => {
  void loggedInUser;
  await mock.override('GET', '/user/info', {
    status: 200,
    body: { status: 200, data: { ...loggedInUser, username: UUID_USERNAME } }
  });
  await mock.override('GET', '/event/list', emptyEventList);

  await page.goto('/app/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('dialog')).toBeVisible();

  await mock.override('PATCH', '/user/update', {
    status: 409,
    body: { status: 409, msg: '用户名已被使用' }
  });

  const dialog = page.getByRole('dialog');
  await dialog.locator('input[name="username"]').fill('taken_name');
  await dialog.locator('input[name="nickname"]').fill('Alice');
  await page.getByRole('button', { name: /保存并继续/i }).click();

  // Error alert is shown
  await expect(page.getByText('用户名已被使用')).toBeVisible();
  // Dialog remains open
  await expect(page.getByRole('dialog')).toBeVisible();
});
```

- [ ] **Step 2: Run the E2E tests**

Run: `pnpm test:e2e --grep onboarding`
Expected: 3 tests pass

Inputs are located via `dialog.locator('input[name="..."]')` — scoped to the dialog to avoid any conflicts with other forms on the page.

- [ ] **Step 3: Commit**

```bash
git add tests/e2e/onboarding.spec.ts
git commit -m "test(onboarding): add E2E tests for UUID-username onboarding dialog"
```

---

## Task 6: Final lint, check, build, and commit

- [ ] **Step 1: Lint**

Run: `pnpm lint:fix`
Expected: no unfixable errors (formatting corrections are fine)

- [ ] **Step 2: Type check**

Run: `pnpm check`
Expected: no errors

- [ ] **Step 3: Build**

Run: `pnpm build`
Expected: build succeeds with no TypeScript errors

- [ ] **Step 4: Commit if lint/format made changes**

Only needed if `pnpm lint:fix` changed any files:

```bash
git add -p   # stage only formatting changes
git commit -m "chore: lint fixes for onboarding dialog"
```
