# Navigation Progress Bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a top-of-viewport indeterminate progress bar that appears after 200ms of navigation latency and disappears when the new page renders.

**Architecture:** A single zero-prop `NavigationProgress.svelte` component wraps `nprogress`, watching SvelteKit's `navigating` store via Svelte 5 runes. A 200ms `setTimeout` delays the bar start so fast navigations produce no visible flash. The component is mounted once in the root layout and has no server-side footprint.

**Tech Stack:** SvelteKit 2, Svelte 5 runes, `nprogress`, DaisyUI 5 CSS custom properties, Tailwind CSS v4 / `layout.css`

---

## File Map

| File                                           | Action | Purpose                                                     |
| ---------------------------------------------- | ------ | ----------------------------------------------------------- |
| `src/lib/components/NavigationProgress.svelte` | Create | Component — nprogress lifecycle wired to `navigating` store |
| `src/routes/layout.css`                        | Modify | Add `#nprogress` style overrides                            |
| `src/routes/+layout.svelte`                    | Modify | Mount `<NavigationProgress />`                              |
| `package.json`                                 | Modify | Add `nprogress` + `@types/nprogress`                        |

---

### Task 1: Install dependencies

**Files:**

- Modify: `package.json`

- [ ] **Step 1: Install packages**

```bash
cd /home/nvirellia/Projects/cms-client
pnpm add nprogress
pnpm add -D @types/nprogress
```

Expected output: `packages/lock updated`, no errors.

- [ ] **Step 2: Verify types are available**

```bash
grep -r "nprogress" node_modules/@types/nprogress/index.d.ts | head -5
```

Expected: lines containing `NProgress` interface definitions.

---

### Task 2: Add CSS overrides

**Files:**

- Modify: `src/routes/layout.css`

- [ ] **Step 1: Open `src/routes/layout.css` and locate the end of the file**

The file ends after the light theme `@plugin 'daisyui/theme'` block (around line 95+). Append after the last closing brace.

- [ ] **Step 2: Append the nprogress overrides**

Add at the end of `src/routes/layout.css`:

```css
/* nprogress navigation bar */
#nprogress .bar {
	background: var(--color-primary);
	height: 2px;
	position: fixed;
	top: 0;
	left: 0;
	width: 100%;
	z-index: 9999;
}

#nprogress .peg {
	box-shadow:
		0 0 10px var(--color-primary),
		0 0 5px var(--color-primary);
}
```

The `z-index: 9999` sits above the sticky navbar's `z-30`. The `.peg` rule keeps the glowing right edge that nprogress renders by default — it reinforces the sense of motion. No other nprogress elements (spinner) need overrides because `showSpinner: false` is set in the component.

---

### Task 3: Create the NavigationProgress component

**Files:**

- Create: `src/lib/components/NavigationProgress.svelte`

- [ ] **Step 1: Create the file**

Create `src/lib/components/NavigationProgress.svelte` with this exact content:

```svelte
<script lang="ts">
	import NProgress from 'nprogress';
	import { navigating } from '$app/navigation';

	NProgress.configure({ showSpinner: false, minimum: 0.1, easing: 'ease', speed: 300 });

	let timer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		if ($navigating) {
			timer = setTimeout(() => {
				NProgress.start();
				timer = null;
			}, 200);
		} else {
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
			NProgress.done();
		}

		return () => {
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
		};
	});
</script>
```

Key points:

- `NProgress.configure(...)` runs once at module init (outside `$effect`), so it is only called when the module is first imported — not on every re-render.
- `$navigating` is the Svelte 5 rune form of the `navigating` store. The `$effect` re-runs whenever its value changes.
- When `$navigating` is truthy (navigation in-flight): schedule `NProgress.start()` after 200ms.
- When `$navigating` is `null` (navigation ended): cancel any pending timer and call `NProgress.done()`. `NProgress.done()` is safe to call even if `NProgress.start()` was never called — it's a no-op in that case.
- The `$effect` cleanup function runs before the next re-run, cancelling any pending timer if the navigation changes mid-flight (e.g. user clicks a second link before the first load completes). This prevents double-starting the bar.
- No `<template>` block is needed — nprogress injects its own DOM node into `<body>`.

- [ ] **Step 2: Run svelte-check to verify no type errors**

```bash
cd /home/nvirellia/Projects/cms-client
pnpm check
```

Expected: zero errors, zero warnings related to `NavigationProgress.svelte`.

---

### Task 4: Mount component in root layout

**Files:**

- Modify: `src/routes/+layout.svelte`

- [ ] **Step 1: Add the import and mount the component**

Current `src/routes/+layout.svelte` `<script>` block:

```svelte
<script lang="ts">
	import '@fontsource/ibm-plex-sans/400.css';
	import '@fontsource/ibm-plex-sans/500.css';
	import '@fontsource/ibm-plex-sans/600.css';
	import '@fontsource/ibm-plex-mono/400.css';
	import '@fontsource/ibm-plex-mono/500.css';
	import '@fontsource/noto-sans-sc/400.css';
	import '@fontsource/noto-sans-sc/500.css';
	import '@fontsource/noto-sans-sc/600.css';
	import './layout.css';
	import { base } from '$app/paths';

	let { children } = $props();
</script>
```

Replace with:

```svelte
<script lang="ts">
	import '@fontsource/ibm-plex-sans/400.css';
	import '@fontsource/ibm-plex-sans/500.css';
	import '@fontsource/ibm-plex-sans/600.css';
	import '@fontsource/ibm-plex-mono/400.css';
	import '@fontsource/ibm-plex-mono/500.css';
	import '@fontsource/noto-sans-sc/400.css';
	import '@fontsource/noto-sans-sc/500.css';
	import '@fontsource/noto-sans-sc/600.css';
	import './layout.css';
	import { base } from '$app/paths';
	import NavigationProgress from '$lib/components/NavigationProgress.svelte';

	let { children } = $props();
</script>
```

Then update the template block. Current:

```svelte
<svelte:head>
	<title>NixCN CMS</title>
	<link rel="icon" type="image/svg+xml" href="{base}/nixos.svg" />
</svelte:head>

{@render children()}
```

Replace with:

```svelte
<svelte:head>
	<title>NixCN CMS</title>
	<link rel="icon" type="image/svg+xml" href="{base}/nixos.svg" />
</svelte:head>

<NavigationProgress />
{@render children()}
```

`<NavigationProgress />` has no visible output — it only manages the nprogress DOM node imperatively. Placing it before `{@render children()}` ensures it initialises before any page content renders.

- [ ] **Step 2: Run svelte-check**

```bash
cd /home/nvirellia/Projects/cms-client
pnpm check
```

Expected: zero errors.

---

### Task 5: Verify, lint, and commit

**Files:** all changed files

- [ ] **Step 1: Run lint fix**

```bash
cd /home/nvirellia/Projects/cms-client
pnpm lint:fix
```

Expected: no unfixable errors.

- [ ] **Step 2: Run final check**

```bash
pnpm check
```

Expected: zero errors.

- [ ] **Step 3: Smoke-test in dev**

```bash
pnpm dev
```

Open `http://localhost:5173/app/` in a browser (throttle network to "Slow 3G" in DevTools → Network tab to simulate a slow API response). Click any sidebar nav link. Verify:

- No bar appears on fast navigations (< 200ms).
- A thin primary-colored bar appears at the top of the viewport when the load takes longer than 200ms.
- The bar disappears cleanly when the new page renders.
- No console errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/components/NavigationProgress.svelte \
        src/routes/+layout.svelte \
        src/routes/layout.css \
        package.json \
        pnpm-lock.yaml
git commit -m "$(cat <<'EOF'
feat(ux): add navigation progress bar for SSR load feedback

Thin primary-color bar at top of viewport appears after 200 ms of
navigation latency and snaps away when the new page renders. Uses
nprogress wired to SvelteKit's navigating store via a Svelte 5
$effect. Fast navigations (< 200 ms) produce no visible flash.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```
