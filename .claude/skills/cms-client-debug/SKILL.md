---
name: cms-client-debug
description: Use when debugging the cms-client app at localhost:5173 — opens the app in Chrome DevTools, handles magic link login if needed, and navigates to the target page for inspection.
---

# CMS Client Debug

## Overview

Browser automation workflow for debugging the cms-client dev server. Handles the magic-link auth flow automatically by intercepting the network response.

## Workflow

### 1. Open the App

```
mcp__plugin_chrome-devtools-mcp_chrome-devtools__new_page → http://localhost:5173/app/
```

Wait for page load, then take a screenshot to check current state.

### 2. Check Login State

If the page shows the login screen (email input visible), proceed to **Login Flow** below.
If already logged in, skip to **Navigate to Target**.

### 3. Login Flow

1. Fill the email field with `noa@requiem.garden` and submit
2. Wait for the "magic link sent" confirmation UI to appear
3. Intercept the magic link URI:

```
mcp__plugin_chrome-devtools-mcp_chrome-devtools__list_network_requests
```

Find the request matching `/api/v1/auth/magic`. Read its **response body** — it contains a JSON payload with `data.uri`.

4. Navigate directly to `data.uri` to complete login:

```
mcp__plugin_chrome-devtools-mcp_chrome-devtools__navigate_page → <data.uri value>
```

Wait for redirect back to `/app/` and confirm logged-in state via screenshot.

### 4. Navigate to Target

Navigate to the page the user wants to debug. Take a screenshot to confirm correct page.

### 5. Debug

Use available Chrome DevTools MCP tools as needed:
- `take_screenshot` — visual inspection
- `get_console_message` / `list_console_messages` — JS errors and logs
- `list_network_requests` / `get_network_request` — API calls and responses
- `evaluate_script` — run JS in page context
- `take_snapshot` — DOM/accessibility snapshot

## Common Mistakes

- **Not waiting for page load** before checking login state — always take a screenshot first
- **Reading stale network requests** — the magic link request only appears after submitting the email; filter by `/auth/magic` pattern
- **Navigating to the wrong URI** — `data.uri` is the full magic link URL including token, navigate to it exactly as-is
