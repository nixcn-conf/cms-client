# QR Scanner Deduplication & Strict Validation Design

**Date:** 2026-04-18  
**Scope:** `src/lib/components/CheckinScanner.svelte` only

## Problem

The `@zxing/browser` decode callback fires on every video frame that contains a decodable code. When a QR code stays in frame for even half a second, `onScan` is called dozens of times, submitting the same check-in code repeatedly. The backend consumes the code on first use, so all subsequent requests fail with an error.

There are two related issues:

1. **Loose validation** — the current strip-and-guess logic (`replace(/\D/g,'').slice(0,6)`) can extract a 6-digit substring from an arbitrary QR payload (e.g. an event URL containing digits). This produces false positives.
2. **No deduplication** — there is no cooldown between repeated scans of the same code.

## Design

All changes are confined to `CheckinScanner.svelte`. No changes to the page, server action, or any other file.

### Strict 6-digit validation

Replace the strip-and-guess approach with an exact match:

```ts
const text = result.getText().trim();
if (!/^\d{6}$/.test(text)) return;   // QR payload must be exactly 6 digits
```

This rejects any QR code whose text is not a bare 6-digit number. Event URLs, product codes, and other incidental codes that happen to contain digits are ignored.

### Timed deduplication map

Add a module-level (or component-level) `Map<string, number>` that records the timestamp of the last `onScan` call for each code:

```ts
const recentCodes = new Map<string, number>();
const COOLDOWN_MS = 10_000;
```

Before calling `onScan`:

1. Prune entries older than `COOLDOWN_MS` (keeps the map bounded).
2. If the code is present in the map, skip — the cooldown is still active.
3. Otherwise record `code → Date.now()` and call `onScan(code)`.

The map lives inside the component (declared at script-top as a plain `let`), so it resets naturally when the component is remounted. No cleanup is needed on destroy — the map is garbage-collected with the component instance.

### Cooldown duration

10 seconds. Long enough to cover the server round-trip, the result banner display (3 s), and the user moving to the next attendee. Short enough that a genuinely new scan of a different code is never blocked.

## Out of scope

- Deduplication at the server action level (already handled by the backend consuming the code).
- Visual feedback in the scanner while a code is on cooldown (the page already shows a success/error banner).
- Changing the cooldown duration at runtime.
- Any changes outside `CheckinScanner.svelte`.
