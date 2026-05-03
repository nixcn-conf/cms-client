# Attendance Page: Pagination + KYC Detail Modal

**Date:** 2026-05-04
**Scope:** `src/routes/(app)/(admin)/admin/events/[eventId]/attendance/`

## Background

The attendance page currently fetches the first 20 records (backend default) with no pagination. It shows a KYC status column (✓/✗/—) but no detail. This spec adds server-driven URL pagination and a KYC detail modal, while removing the now-redundant KYC status column.

## Goals

1. Paginate attendance records via URL search params (`?page=N`)
2. Show a KYC detail button per row (when `kyc_info` is non-null) opening a DaisyUI modal
3. Remove the existing `kyc_status` column — for KYC-enabled events everyone must KYC, so the status indicator is noise

## Non-goals

- Name filter / sortable columns (not requested)
- `enable_kyc` gating (always show KYC button when data is present)
- Editing or exporting attendance

---

## Architecture

### `+page.server.ts`

- Parse `url.searchParams.get('page')` as integer, default `1`, clamp to `≥ 1`
- `PAGE_SIZE = 50` (matches React reference)
- Pass `limit: PAGE_SIZE`, `offset: (page - 1) * PAGE_SIZE` to `getEventAttendance`
- Return `{ attendees, total, page, pageSize }` — `total` from the `{ items, total }` response (same cast already in place)

### `+page.svelte`

**Removed:** KYC status column (`<th>KYC</th>` + its `<td>`)

**Added — KYC column:** rightmost column. Each row that has `a.kyc_info != null` gets a small button ("KYC 信息"). Rows with `kyc_info == null` show `—`. Clicking the button sets `kycTarget = a` and calls `dialog.showModal()`.

**Added — KYC modal:** DaisyUI `<dialog class="modal">` bound via `bind:this`. Three display cases:

- `kyc_type === 'passport'`: labeled rows for `given_names`, `surname`, `nationality`, `date_of_birth`, `document_type`, `document_number`, `expiry_date`
- `kyc_type === 'cnrid'`: `legal_name`, `resident_id`
- fallback: `<pre>` JSON dump

KYC type interfaces (`PassportInfo`, `CnridInfo`) are defined inline in `+page.svelte` with cast-comments on the `unknown` narrowing.

**Added — Pagination bar:** follows the exact pattern from `admin/users/+page.svelte`:

- Left: `第 {page} 页 · 共 {totalPages} 页` in `font-mono text-xs text-base-content/40`
- Right: `<a>` links in DaisyUI `join` (`btn join-item btn-sm`)
  - Prev `«` shown only when `page > 1`
  - Next `»` shown only when `hasNextPage` is true (`(page - 1) * pageSize + attendees.length < total`)
- Entire pagination bar hidden when `totalPages ≤ 1`
- `buildPath(page: number)` helper using `SvelteURLSearchParams`, returns the path with `?page=N`, wrapped in `resolve()` at call sites

---

## Data flow

```
URL ?page=N
  → +page.server.ts  parses page, fetches offset/limit
  → { attendees, total, page, pageSize }
  → +page.svelte  renders table + pagination bar + modal
```

---

## KYC field labels (Chinese)

| Field             | Label    |
| ----------------- | -------- |
| `given_names`     | 名       |
| `surname`         | 姓       |
| `nationality`     | 国籍     |
| `date_of_birth`   | 出生日期 |
| `document_type`   | 证件类型 |
| `document_number` | 证件号码 |
| `expiry_date`     | 到期日期 |
| `legal_name`      | 姓名     |
| `resident_id`     | 身份证号 |

---

## Type safety

`kyc_info` is typed as `unknown` in the generated SDK. In the display helper, narrow with `as unknown as PassportInfo` / `as unknown as CnridInfo` and add a comment explaining the cast (same pattern as the `items/total` response mismatch cast).

---

## Files changed

| File                         | Change                                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| `attendance/+page.server.ts` | Add `page` param parsing; pass `limit`/`offset`; return `total`, `page`, `pageSize` |
| `attendance/+page.svelte`    | Remove kyc_status col; add KYC button col + modal; add pagination bar               |
