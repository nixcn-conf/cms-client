# Token Refresh — Problem, Solution, and Decisions

> Audience: future maintainers. Documents the token rotation race condition discovered in production, the layered client-side fix, and every alternative that was considered and why it was rejected.

---

## Background

Auth uses short-lived JWT access tokens + long-lived single-use rotating refresh tokens, both in `httpOnly` cookies. The backend enforces strict **exactly-once** semantics on refresh tokens: presenting an old refresh token after it has been rotated is treated as a compromise signal and the session is revoked (per OAuth 2.0 Security BCP / RFC 6819).

---

## The Problem

With the original 15-second access token lifetime, nearly every page load triggered a token refresh. The race:

1. Browser sends two concurrent requests (parallel load functions, or two tabs) both carrying the same near-expired `RT_old`
2. Both hit the SvelteKit SSR server; both `hooks.server.ts` executions try to refresh
3. The backend rotates `RT_old → RT_new` for the first request — `RT_old` is now invalid
4. The second request arrives with `RT_old` moments later — backend returns **401**
5. Session is cleared → user is logged out mid-navigation

Confirmed in production via Sentry traces and backend logs: same refresh token presented twice within ~1 second, second use rejected.

---

## The Fix — Four Client-Side Layers

### Layer 1 — Proactive refresh (`hooks.server.ts`)

`hooks.server.ts` decodes the JWT `iat` claim (payload only, no signature verification — never used for authorization) and calls `refreshSingleFlight` when ≤30s remain on the access token, **before any API call is made**. All load functions in that request already see a fresh token.

```
hooks.server.ts
  → isTokenAboutToExpire(accessToken)?
      yes → refreshSingleFlight(refreshToken, fetch, origin)
           → setSessionCookies / clearSessionCookies
  → getUserInfo, page load functions (all see fresh token)
```

Constants in `src/lib/server/session.ts`:

```ts
const ACCESS_TOKEN_LIFETIME_S = 300; // must match backend TTL_ACCESS
const PROACTIVE_REFRESH_BUFFER_S = 30; // fire when ≤30s remain
```

### Layer 2 — In-process single-flight (`inFlight` Map)

If two requests arrive at the **same pod simultaneously** with the same refresh token, the second awaits the first's `Promise` instead of making a second HTTP refresh call. The backend sees `RT_old` exactly once.

```ts
// src/lib/server/session.ts
const inFlight = new Map<string, Promise<TokenPair | null>>();
```

### Layer 3 — Rotation result cache (`recentlyRotated` Map)

If a second request arrives at the **same pod sequentially** after the first refresh already completed, a 10-second in-process cache keyed by `RT_old` serves the cached `RT_new` without a second backend call.

```ts
const recentlyRotated = new Map<string, { pair: TokenPair; expiresAt: number }>();
const ROTATION_CACHE_TTL_MS = 10_000;
```

This cache is client-side and does not weaken the backend's reuse detection — `RT_old` is never presented to the backend a second time.

### Layer 4 — Reactive 401 interceptor + redirect (`api.ts`, `errors.ts`)

Safety net for anything that slips through (clock skew, the residual cross-pod race). If an API call returns 401, the interceptor in `createApiClient` retries once with a freshly-refreshed token. If `loadSdk` sees a 401, it redirects to `/app/authorize` — graceful degradation rather than a broken page.

---

## Why Cross-Pod Is Not a Concern

The app is effectively full SSR: one user navigation = one HTTP request to the SvelteKit server = one pod = Layers 1–3 handle everything in-process.

Client-side fetches (`invalidateAll` after mutations, check-in QR polling) are all **manual user interactions** — they do not fire simultaneously with other requests. The browser never fans out concurrent requests to the SSR server autonomously.

---

## The Backend Change

After investigation, the backend team agreed to raise the access token lifetime from **15s → 5 minutes** (`TTL_ACCESS=5m`). This drops refresh frequency by ~20×. The proactive refresh window (30s out of 300s) is rarely hit, and the entire class of race condition becomes negligible in practice.

---

## Alternatives Considered and Rejected

### Backend grace window (Redis cache of `RT_old → RT_new`, 15s TTL)

**Rejected by backend team.** Correctly identified as a security regression: the grace window collapses reuse detection. An attacker who exfiltrates `RT_old` within 15s of the victim's refresh silently obtains `RT_new` without tripping any alarm. The "idempotent re-delivery" framing does not change the threat model — any mechanism that lets `RT_old` be redeemed after rotation, for any duration, breaks the invariant.

### Redis distributed lock on the backend

**Rejected by backend team.** Identified as the same trade-off as the grace window in different clothing — the losing pod still reads `RT_old → RT_new` from Redis, meaning `RT_old` was effectively redeemable twice. Additionally: hard dependency of the refresh path on Redis liveness (Redis blip = mass stall or mass logout), distributed lock footguns under GC pause / network delay (see Kleppmann on Redlock), and new intermediate failure states to reason about.

### Redis on the SvelteKit client (distributed lock + result cache)

**Rejected by us.** Would solve the cross-pod race completely, but:

- Adds a new operational dependency to the frontend tier
- The cross-pod race is already negligible given the full-SSR request model and 5-minute AT
- The in-process Maps (Layers 2–3) handle all realistic scenarios without any infrastructure

### Sticky sessions (`sessionAffinity: ClientIP` on the Kubernetes Service)

Viable zero-code fallback if cross-pod ever becomes an issue. Not implemented — unnecessary at current scale and request model.

---

## Files Changed

| File                             | Change                                                                                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/server/session.ts`      | Added `getJwtIat`, `isTokenAboutToExpire`, `inFlight` single-flight, `recentlyRotated` cache; constants raised to 300s / 30s                    |
| `src/lib/server/session.test.ts` | Tests for all new functions; timing values updated to match new constants                                                                       |
| `src/hooks.server.ts`            | Proactive refresh block before `getUserInfo`; imports `isTokenAboutToExpire`, `refreshSingleFlight`, `setSessionCookies`, `clearSessionCookies` |
| `src/lib/server/errors.ts`       | `loadSdk` redirects to `/app/authorize` on 401 instead of throwing an error page                                                                |
| `src/hooks.client.ts`            | `beforeSend` filter drops Cloudflare CDN noise (unrelated Sentry issue fixed at the same time)                                                  |
