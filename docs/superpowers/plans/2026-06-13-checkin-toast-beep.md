# Check-in Toast + Beep Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the inline success banner on the check-in scanner page with a DaisyUI toast overlay, and play a short Web Audio API beep on success.

**Architecture:** All changes are confined to one file — `src/routes/(app)/(staff-lv20)/checkin/+page.svelte`. The toast mirrors the existing pattern in `EventForm.svelte`. The beep is a self-contained `beep()` function using `AudioContext`; no assets or new components are needed.

**Tech Stack:** Svelte 5 runes, DaisyUI 5 toast, Web Audio API (`AudioContext`, `OscillatorNode`), Playwright E2E.

---

### Task 1: Tighten the existing E2E test to assert toast (not just text)

The current test `'staff scanner: valid code shows success alert'` in `tests/e2e/checkin.spec.ts` asserts only that the text `'签到成功'` is visible — it passes whether the text is in a banner or a toast. Tighten the assertion so it specifically requires the text to be inside a `.toast` container. This makes the test fail before we change the template, confirming TDD discipline.

**Files:**
- Modify: `tests/e2e/checkin.spec.ts:14-33`

- [ ] **Step 1: Update the test assertion**

Replace lines 30-32 in `tests/e2e/checkin.spec.ts`:

```ts
// Before:
await expect(page.getByText('签到成功')).toBeVisible({ timeout: 5000 });

// After:
await expect(page.locator('.toast').getByText('签到成功')).toBeVisible({ timeout: 5000 });
```

Also update the inline comment on line 31 from `// Last digit fill auto-submits; wait for success alert` to `// Last digit fill auto-submits; wait for success toast`.

- [ ] **Step 2: Run the test to confirm it fails**

```bash
pnpm test:e2e -g 'valid code shows success'
```

Expected: FAIL — the text exists but not inside `.toast` (it's inside `.alert`).

---

### Task 2: Implement the toast and beep in `+page.svelte`

**Files:**
- Modify: `src/routes/(app)/(staff-lv20)/checkin/+page.svelte`

- [ ] **Step 1: Add the `beep()` function to the `<script>` block**

In `src/routes/(app)/(staff-lv20)/checkin/+page.svelte`, add this function after the `$effect` cleanup block (after line 52, before the closing `</script>`):

```ts
function beep() {
	const ctx = new AudioContext();
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.connect(gain);
	gain.connect(ctx.destination);
	osc.type = 'sine';
	osc.frequency.value = 880;
	gain.gain.setValueAtTime(0.3, ctx.currentTime);
	gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
	osc.start(ctx.currentTime);
	osc.stop(ctx.currentTime + 0.2);
}
```

- [ ] **Step 2: Call `beep()` inside `showResult`**

In `showResult`, add `beep()` as the first statement when `kind === 'success'`:

```ts
function showResult(kind: 'success' | 'error', msg: string) {
	if (kind === 'success') beep();
	resultKind = kind;
	resultMsg = msg;
	if (resetTimer) clearTimeout(resetTimer);
	resetTimer = setTimeout(() => {
		resultKind = '';
		resultMsg = '';
		resetToken++;
	}, 3000);
}
```

- [ ] **Step 3: Replace the inline success alert with a toast overlay in the template**

Find this block in the template (lines 58-62):

```svelte
{#if resultKind === 'success'}
	<div class="mb-4 alert alert-soft alert-success">签到成功</div>
{:else if resultKind === 'error'}
	<div class="mb-4 alert alert-soft alert-error">{resultMsg}</div>
{/if}
```

Replace it with — toast for success, inline banner for error (unchanged):

```svelte
{#if resultKind === 'error'}
	<div class="mb-4 alert alert-soft alert-error">{resultMsg}</div>
{/if}

{#if resultKind === 'success'}
	<div class="toast toast-end toast-top z-50">
		<div class="alert alert-success">
			<span>签到成功</span>
		</div>
	</div>
{/if}
```

- [ ] **Step 4: Run type-check**

```bash
pnpm check
```

Expected: no errors.

- [ ] **Step 5: Run the tightened E2E test to confirm it now passes**

```bash
pnpm test:e2e -g 'valid code shows success'
```

Expected: PASS — `.toast` contains `'签到成功'`.

- [ ] **Step 6: Run the full checkin test suite to confirm no regressions**

```bash
pnpm test:e2e tests/e2e/checkin.spec.ts
```

Expected: all 6 tests pass.

- [ ] **Step 7: Commit**

```bash
pnpm lint:fix
git add "src/routes/(app)/(staff-lv20)/checkin/+page.svelte" tests/e2e/checkin.spec.ts
git commit -m "feat: replace checkin success banner with toast; add beep on success

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```
