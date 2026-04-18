# Navigation Progress Bar — Design Spec

**Date:** 2026-04-18
**Status:** Approved

## Problem

When navigating between pages, the app freezes visually while the SvelteKit server load function runs and the API call completes. There is no feedback that anything is happening — the page sits still until the full server response arrives.

## Solution

Add a top-of-viewport indeterminate progress bar that appears after 200ms of navigation latency and disappears when the new page renders. Uses `nprogress` as the underlying primitive.

## Architecture

### Component

`src/lib/components/NavigationProgress.svelte` — a single, zero-prop component mounted once in `src/routes/+layout.svelte` (root layout, wraps all routes).

Lifecycle:

1. Watch SvelteKit's `navigating` store (from `$app/navigation`).
2. On navigation start: schedule `NProgress.start()` after 200ms via `setTimeout`.
3. On navigation end (`navigating` becomes `null`, via `afterNavigate` or reactive watch): cancel any pending timer; call `NProgress.done()`.
4. On navigation change (new navigation before previous finishes): cancel pending timer, call `NProgress.done()`, then restart from step 2.

The component is client-only — all logic lives inside `$effect`, so nothing runs on the server.

### Configuration

Configured once at module init (outside `$effect`):

```ts
NProgress.configure({ showSpinner: false, minimum: 0.1, easing: 'ease', speed: 300 });
```

- `showSpinner: false` — bar only, no circular spinner
- `minimum: 0.1` — starts at 10% width to signal activity immediately
- `easing/speed` — controls the snap-to-100% completion animation

### Styling

Overrides injected in `src/routes/layout.css` (existing global theme file):

```css
#nprogress .bar {
	background: var(--color-primary);
	height: 2px;
	position: fixed;
	top: 0;
	z-index: 9999;
}
```

- `z-index: 9999` places the bar above the navbar (`z-30`)
- `var(--color-primary)` matches the DaisyUI OKLCH theme accent
- The default nprogress "peg" (glowing right edge) is kept — reinforces motion

## Edge Cases

| Scenario                                                   | Behavior                                                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Navigation cancelled mid-flight (user clicks another link) | `NProgress.done()` then `NProgress.start()` — nprogress handles stacked calls cleanly |
| Navigation throws to error page                            | `afterNavigate` still fires; `NProgress.done()` called normally                       |
| Form submissions (`use:enhance`, native POST)              | No bar — `navigating` store is not set for form actions; form feedback is per-form    |
| Fast navigation (< 200ms)                                  | Timer cancelled before firing; bar never appears                                      |

## Dependencies

- `nprogress` npm package + `@types/nprogress` — ~2KB gzipped, no transitive deps

## Files Changed

| File                                           | Change                               |
| ---------------------------------------------- | ------------------------------------ |
| `src/lib/components/NavigationProgress.svelte` | New component                        |
| `src/routes/+layout.svelte`                    | Mount `<NavigationProgress />`       |
| `src/routes/layout.css`                        | Add `#nprogress` overrides           |
| `package.json`                                 | Add `nprogress` + `@types/nprogress` |

## Out of Scope

- Per-page skeleton/loading states
- Form submission progress feedback
- Route-level streaming (`defer`) or `load` cancellation signals
