# M6 — Check-in / QR (Design Spec)

Status: **Draft** — 2026-04-16. Sixth feature milestone. Adds the full check-in surface: a staff-facing QR scanner page and an attendee-facing QR display dialog.

## Goal

Ship end-to-end check-in for live events. Staff at Lv20+ (`CHECKIN_MANAGER`) get a `/checkin` page in the sidebar — camera viewfinder (via `@zxing/browser`) with a 6-digit manual fallback — that submits scanned codes to the backend. Attendees get a "签到" button on the event detail page that opens a QR display dialog; the dialog polls for confirmation and shows a calm success state when the staff scans their code.

## Non-goals

- **Attendance list.** Already shipped in M4 (`/admin/events/[eventId]/attendance`). M6 does not touch it.
- **Force-marking users without a code.** No admin user-lookup check-in override.
- **Per-event scanner scoping.** `POST /event/checkin/submit` takes only `{ checkin_code }` — no event ID — so the scanner is universal. No event picker on the scanner page.
- **BarcodeDetector API.** Rejected: staff use iPhones (Safari). `@zxing/browser` only.
- **Scan history / recent check-ins list.** Not in scope.

## Architecture

### Route group and new files

```
src/routes/(app)/
├── (staff-lv20)/
│   ├── +layout.server.ts                ← Lv20+ gate: error(403) if permission_level < 20
│   └── checkin/
│       ├── +page.server.ts              ← action: ?/submit → postEventCheckinSubmit
│       └── +page.svelte                 ← scanner UI
├── checkin-code/
│   ├── +server.ts                       ← GET: proxies getEventCheckin
│   └── query/
│       └── +server.ts                   ← GET: proxies getEventCheckinQuery
└── (app)/events/[eventId]/
    └── +page.svelte                     ← add CheckinQrDialog button (existing file, modified)

src/lib/components/
├── CheckinScanner.svelte                ← @zxing/browser camera component
├── OtpInput.svelte                      ← 6-box OTP input (scanner manual fallback only)
└── CheckinQrDialog.svelte              ← attendee QR display dialog
```

### Permission gate

`(staff-lv20)/+layout.server.ts` mirrors the existing `(admin)` and `(admin-lv40)` pattern exactly:

```ts
import { error } from '@sveltejs/kit';
export const load = async ({ locals }) => {
	if (!locals.user || locals.user.permission_level < 20) {
		error(403, '权限不足');
	}
};
```

The sidebar "扫码签到" entry is conditionally rendered in `(app)/+layout.svelte` based on `data.user.permission_level >= 20`.

### Staff scanner — data flow

1. Staff navigates to `/checkin` (sidebar entry, Lv20+ only).
2. `+page.server.ts` form action `?/submit`:
   - Reads `checkin_code` from `formData`
   - Calls `postEventCheckinSubmit` via `callSdk`
   - Returns `{ success: true }` or `setError(form, '', message)`
3. `+page.svelte` layout — camera top, manual input below:
   - `{#if browser}` mounts `<CheckinScanner>` which opens the rear camera via `BrowserMultiFormatReader` from `@zxing/browser`
   - On decode: auto-populates and submits a hidden `<form use:enhance>` with the scanned `checkin_code`
   - Below the viewfinder: an "或手动输入" divider and an OTP-style input (`OtpInput.svelte`) — 6 individual `<input class="input" maxlength="1" inputmode="numeric">` boxes with auto-advance-on-keystroke and backspace-retreat behaviour. When all 6 digits are filled the form auto-submits; a separate submit button is also provided as fallback.
   - Result shown inline: `alert alert-success` on success, `alert alert-error` on failure; auto-clears after 3 s and re-arms the scanner

### Attendee QR dialog — data flow

**Event detail sidebar button progression** (modifies existing `(app)/events/[eventId]/+page.svelte`):

| State                 | `isJoined` | `isCheckedIn` | In date range | Button                  |
| --------------------- | ---------- | ------------- | ------------- | ----------------------- |
| Not joined            | false      | —             | —             | 立即加入                |
| Joined, before event  | true       | false         | false         | 未到签到时间 (disabled) |
| Joined, event ongoing | true       | false         | true          | 签到 → opens dialog     |
| Checked in            | true       | true          | —             | 已签到 (disabled)       |

`isCheckedIn` maps to `is_checked_in` on the event info response (`ServiceEventEventInfoData`) — already loaded by the event detail page's `load` function via `getEventInfo`. No extra API call needed.

**Dialog component `CheckinQrDialog.svelte`** — three states:

1. **Loading**: spinner, "正在获取签到码…"
2. **QR displayed**: `GET /checkin-code?event_id=` returns `{ checkin_code }`. The component:
   - Renders a QR image client-side via `qrcode` npm package (encodes the code string)
   - Displays the 6-digit code in `font-mono` beneath the QR
   - Shows "请将二维码出示给工作人员扫描" in muted body text
   - Shows a subtle pulsing dot + "等待签到确认…"
   - Starts a 3 s `$effect` polling loop calling `GET /checkin-code/query?event_id=`
3. **Success**: polling detects `checkin_at` is set. Shows a muted checkmark circle + "签到成功". Calls `invalidateAll()` to refresh page data (button updates to "已签到"). Dialog auto-closes after 1.5 s.

**Error state**: if `GET /checkin-code` fails, shows a muted error message and a retry button. Does not auto-close.

### Server proxy routes

Both routes follow the same pattern as the existing `/kyc-status/+server.ts`:

```
GET /checkin-code?event_id=<uuid>
  → createApiClient(event)
  → getEventCheckin({ client: api, query: { event_id } })
  → returns JSON { checkin_code: string }

GET /checkin-code/query?event_id=<uuid>
  → createApiClient(event)
  → getEventCheckinQuery({ client: api, query: { event_id } })
  → returns JSON { checkin_at: string | null }
```

Both require authentication (inside `(app)`). Both return `error(400)` if `event_id` is missing.

## Dependencies

Two new packages:

| Package          | Purpose                                                         |
| ---------------- | --------------------------------------------------------------- |
| `@zxing/browser` | QR / barcode decoding from camera stream on iOS Safari + others |
| `qrcode`         | Client-side QR image generation for the attendee dialog         |

## UI conventions

- Scanner viewfinder: full-width within the page content area, capped at a sensible max-height on desktop. Corner brackets as viewfinder guides (CSS only, no SVG overhead).
- Result alerts: `alert alert-success alert-soft` / `alert alert-error alert-soft`, same as the rest of the app.
- QR dialog: Bits UI `Dialog` with DaisyUI classes, consistent with existing KYC and join dialogs in M3.
- Success state: muted — `bg-base-200` circle, `✓` in `text-base-content/60`, "签到成功" in normal weight. No bright greens.
- All copy in zh-CN.

## E2E test coverage

| Scenario                                   | Mock overrides                                                        |
| ------------------------------------------ | --------------------------------------------------------------------- |
| Staff scans a valid code → 200             | `POST /event/checkin/submit` → `{ status: 0 }`                        |
| Staff submits invalid code → error shown   | `POST /event/checkin/submit` → 400                                    |
| Manual input submits correctly             | same action, keyboard path                                            |
| Lv10 user hits `/checkin` → 403            | no override needed (layout gate)                                      |
| Attendee dialog: code loads and QR shown   | `GET /event/checkin` → `{ checkin_code: '483917' }`                   |
| Attendee dialog: poll detects check-in     | `GET /event/checkin/query` → `{ checkin_at: '2026-04-16T12:00:00Z' }` |
| Attendee dialog: fetch error → error state | `GET /event/checkin` → 500                                            |

Camera-dependent tests (actual QR scanning via `@zxing/browser`) are not covered by E2E — the scanner component is tested via manual input path only in Playwright. Camera integration is verified manually.
