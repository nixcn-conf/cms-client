# Check-in Scanner: Toast + Beep (Design Spec)

Status: **Approved** — 2026-06-13.

## Goal

Two UX improvements to the staff check-in scanner page (`/checkin`):

1. Replace the inline success banner with a DaisyUI toast overlay.
2. Play a short beep sound on successful check-in.

## Scope

Single file: `src/routes/(app)/(staff-lv20)/checkin/+page.svelte`. No server changes, no new components, no static assets.

## Design

### Toast

The current success path renders an `alert alert-soft alert-success` block above the form, inline in the document flow. Replace it with a `toast toast-end toast-top z-50` overlay, matching the pattern already used in `EventForm.svelte`:

```svelte
{#if resultKind === 'success'}
  <div class="toast toast-end toast-top z-50">
    <div class="alert alert-success">
      <span>签到成功</span>
    </div>
  </div>
{/if}
```

The 3 s auto-dismiss timer and `resetToken` bump are unchanged. The error path keeps its existing inline `alert alert-error` banner — errors benefit from being anchored near the form rather than floating.

### Beep

Add a `beep()` function using the Web Audio API. A new `AudioContext` is created per call to avoid suspended-context issues on mobile Safari. The oscillator runs a 880 Hz sine wave with a 200 ms gain ramp-down for a clean click-free decay.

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

Call `beep()` inside `showResult` when `kind === 'success'`, before updating reactive state.

### Integration point

```ts
function showResult(kind: 'success' | 'error', msg: string) {
  if (kind === 'success') beep();
  resultKind = kind;
  resultMsg = msg;
  // ... timer unchanged
}
```

## Non-goals

- Nickname in the toast message — deferred.
- Configurable tone frequency or duration.
- Fallback for browsers without Web Audio API (all target browsers support it).
- Changing the error UX.
