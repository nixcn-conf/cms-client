# Onboarding Dialog (Design Spec)

Status: **Draft** — 2026-04-19. Adds a mandatory profile-completion gate for newly registered users whose username is still the UUID assigned by the backend at registration time.

## Goal

When a logged-in user's `username` matches the UUID pattern (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`), block interaction with the app via a non-dismissable Bits UI dialog. The user must set a real username (3–32 chars, alphanumeric + underscore) and nickname (1–64 chars) before continuing. On success the dialog closes and the user stays on whatever page they landed on.

## Non-goals

- **No dedicated route.** No `/app/onboarding/...` page — the gate lives entirely in the `(app)` layout layer.
- **No avatar, bio, subtitle, or `allow_public`.** Those remain in the profile edit page.
- **No email/permission changes.**
- **No animation beyond Bits UI defaults.**

## Architecture

### Detection

`(app)/+layout.server.ts` already loads `event.locals.user`. After loading, it evaluates:

```ts
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const needsOnboarding = UUID_RE.test(locals.user.username);
```

`needsOnboarding` and a server-initialised superforms `form` are returned alongside the existing `user` from the layout's `load`. The layout action (see below) is also added to the same file.

### Schema

New file `src/lib/schemas/onboarding.ts`:

```ts
export const onboardingSchema = z.object({
	username: z
		.string()
		.min(3)
		.max(32)
		.regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers, and underscores'),
	nickname: z.string().min(1).max(64)
});
```

Both fields are required. Username rules are identical to `profileSchema`; nickname is tightened from optional to required.

### Layout action

`(app)/+layout.server.ts` exports a named action `completeProfile`:

```ts
export const actions = {
	completeProfile: async (event) => {
		const form = await superValidate(event.request, zod(onboardingSchema));
		if (!form.valid) return fail(400, { form });
		const api = createApiClient(event);
		const result = await callSdk(() =>
			patchUserUpdate({
				client: api,
				body: { username: form.data.username, nickname: form.data.nickname }
			})
		);
		if (isErr(result)) return setError(form, '', unwrapErr(result).message);
		return { form };
	}
};
```

SvelteKit resolves `?/completeProfile` from any child page within the `(app)` group, so the form action works regardless of which page the user landed on.

### Component

New component `src/lib/components/OnboardingDialog.svelte`:

- Props: `needsOnboarding: boolean`, `form: SuperValidated<z.infer<typeof onboardingSchema>>`
- `Dialog.Root` from Bits UI with `open={needsOnboarding}` — no `Dialog.Close` trigger, making it non-dismissable
- Two `fieldset` / `input` pairs (username, nickname) styled with DaisyUI classes
- Global error rendered as `alert alert-soft alert-error` above the fields
- `use:enhance` on submit; on `ActionResult` success, calls `invalidateAll()` — layout `load` re-runs, `needsOnboarding` becomes `false`, dialog's `open` prop flips closed
- Loading state: `$submitting` disables inputs and shows `loading loading-sm loading-spinner` in the button

`(app)/+layout.svelte` renders `<OnboardingDialog {needsOnboarding} {form} />` unconditionally — the component manages open/closed state from the prop.

## UI

Dialog title: **完善个人资料**
Subtitle: 请在继续使用前设置您的用户名和昵称。
Submit button: **保存并继续** (full-width `btn btn-primary`)

Field hints (monospace, muted):

- Username: `3–32 字符，仅限字母 / 数字 / 下划线`
- Nickname: `最多 64 字符，显示为您的展示名称`

No close button, no skip affordance.

## Error handling

| Scenario                               | Handling                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------- |
| Client-side validation failure         | superforms inline field errors, form stays open                             |
| Backend 400 (username taken / invalid) | `setError(form, '', message)` → `alert-soft alert-error` above fields       |
| Network error                          | same as backend error — message prefixed `网络错误:` by `normalizeSdkError` |
| Unexpected 500                         | same path, generic message                                                  |

## Testing

E2E test in `tests/e2e/onboarding.spec.ts`:

- Uses `loggedInUser` fixture, then overrides `GET /user/info` to return a UUID `username` (overrides the fixture's default real-username response)
- Verifies dialog is present and fields are required
- Overrides `PATCH /user/update` → 200; asserts dialog closes and page remains usable
- Overrides `PATCH /user/update` → 400 (username taken); asserts error alert appears and dialog stays open
