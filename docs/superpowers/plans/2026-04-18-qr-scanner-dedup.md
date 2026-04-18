# QR Scanner Deduplication & Strict Validation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix `CheckinScanner.svelte` to reject non-6-digit QR codes and suppress repeated scans of the same code for 10 seconds.

**Architecture:** Single-file change. Replace the strip-and-guess validator with an exact `^\d{6}$` match on the raw (trimmed) QR text. Add a `Map<string, number>` cooldown guard that blocks `onScan` calls for 10 s after the first fire of a given code.

**Tech Stack:** Svelte 5, `@zxing/browser`

---

### Task 1: Tighten validation and add dedup map

**Files:**

- Modify: `src/lib/components/CheckinScanner.svelte` (lines 32–39, inside `decodeFromVideoDevice` callback)

- [ ] **Step 1: Read the current file**

Open `src/lib/components/CheckinScanner.svelte`. The relevant section is the `decodeFromVideoDevice` callback (starting around line 32):

```ts
await reader.decodeFromVideoDevice(rear.deviceId ?? null, videoEl, (result, err) => {
	if (result) {
		const text = result.getText().replace(/\D/g, '').slice(0, 6);
		if (/^\d{6}$/.test(text)) onScan(text);
	}
	// err is thrown continuously while no QR in frame — ignore
	void err;
});
```

- [ ] **Step 2: Declare the dedup map**

Immediately before the `await reader.decodeFromVideoDevice(...)` call (right after the `if (!videoEl) return;` guard), insert:

```ts
const recentCodes = new Map<string, number>();
const COOLDOWN_MS = 10_000;
```

- [ ] **Step 3: Replace the callback body**

Replace the entire `if (result) { … }` block inside the callback with:

```ts
if (result) {
	const text = result.getText().trim();
	if (!/^\d{6}$/.test(text)) return;
	const now = Date.now();
	for (const [k, t] of recentCodes) if (now - t > COOLDOWN_MS) recentCodes.delete(k);
	if (recentCodes.has(text)) return;
	recentCodes.set(text, now);
	onScan(text);
}
```

The full `decodeFromVideoDevice` call after the change:

```ts
const recentCodes = new Map<string, number>();
const COOLDOWN_MS = 10_000;

await reader.decodeFromVideoDevice(rear.deviceId ?? null, videoEl, (result, err) => {
	if (result) {
		const text = result.getText().trim();
		if (!/^\d{6}$/.test(text)) return;
		const now = Date.now();
		for (const [k, t] of recentCodes) if (now - t > COOLDOWN_MS) recentCodes.delete(k);
		if (recentCodes.has(text)) return;
		recentCodes.set(text, now);
		onScan(text);
	}
	// err is thrown continuously while no QR in frame — ignore
	void err;
});
```

Logic walkthrough:

1. `result.getText().trim()` — raw QR payload, whitespace stripped.
2. `!/^\d{6}$/.test(text)` — reject anything that isn't exactly 6 digits (no stripping of letters).
3. Prune stale entries (older than 10 s) to keep the map bounded.
4. If the code is already in the map → it's within its cooldown window → skip.
5. Otherwise record the timestamp and fire `onScan`.

- [ ] **Step 4: Run type check**

```bash
pnpm check
```

Expected: zero errors, zero warnings.

- [ ] **Step 5: Run lint**

```bash
pnpm lint
```

Expected: no lint errors. If the inline `for...of` with delete triggers a lint warning, rewrite the prune step as:

```ts
for (const [k, t] of Array.from(recentCodes)) if (now - t > COOLDOWN_MS) recentCodes.delete(k);
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/components/CheckinScanner.svelte
git commit -m "fix(checkin): strict 6-digit QR validation + 10s dedup cooldown

- Reject QR codes whose raw text is not exactly 6 digits (no strip-and-guess)
- Suppress repeated onScan calls for the same code within 10 s

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
```

---

## Verification note

The `@zxing/browser` decode loop runs in a real browser with camera access; it cannot be driven by Vitest or Playwright in CI. Manual verification steps:

1. Open `/app/checkin` in a browser with a camera.
2. Hold a QR code containing exactly `123456` in frame — confirm `onScan` fires once and the form submits.
3. Keep the same code in frame for 15 s — confirm no second submission during the 10 s cooldown window, then confirm it fires again after.
4. Hold a QR code containing a URL (e.g. `https://example.com`) in frame — confirm nothing fires.
5. Hold a barcode whose stripped digits happen to total 6 (e.g. a product barcode `00123456789`) — confirm nothing fires (raw text is not `^\d{6}$`).
