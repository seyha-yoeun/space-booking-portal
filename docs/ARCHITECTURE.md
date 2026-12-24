# Architecture: API layer

How the web app talks to space-booking-api: the backend-for-frontend (BFF) in
`server/`, the development mock in `server/mock/`, and the typed client in
`app/`. Visual design lives in [DESIGN.md](./DESIGN.md).

## 1. Request flow

```
Browser (SPA, ssr: false)
  │  same-origin  /api/v1/**   cookies: sb_at (Path=/), sb_rt (Path=/api)
  ▼
Nitro BFF  server/routes/api/v1/
  ├─ auth/login.post.ts          sets cookies, answers { user }
  ├─ auth/refresh-token.post.ts  refresh from cookie, answers { user }
  ├─ auth/logout.post.ts         revoke (best effort), clear cookies, always 200
  ├─ auth/logout-all.post.ts     forward, clear cookies
  └─ [...path].ts                everything else: bearer from cookie, refresh, relay
        │
        ▼  upstream(event, { method, path, query, body, headers })   server/utils/upstream.ts
        ├─ NUXT_API_MODE=live → $fetch.raw(`${NUXT_API_BASE_URL}/api/v1${path}`)
        └─ NUXT_API_MODE=mock → server/mock (in-process, same inputs, same { status, data, headers })
```

The backend enables no CORS, so the browser can only reach it through this
same-origin proxy. Tokens never reach JavaScript: they live in httpOnly
cookies and the BFF turns them into `Authorization: Bearer`.

| Setting (`.env`)      | runtimeConfig  | Default                 | Meaning |
|-----------------------|----------------|-------------------------|---------|
| `NUXT_API_MODE`       | `apiMode`      | `live`                  | `live` forwards to the API, `mock` answers from `server/mock` |
| `NUXT_API_BASE_URL`   | `apiBaseUrl`   | `http://localhost:3000` | API origin, without `/api/v1` |
| `NUXT_COOKIE_SECURE`  | `cookieSecure` | `true`                  | `false` only for plain http on a host other than localhost |
| `NUXT_PUBLIC_APP_NAME` | `public.appName` | `Space Booking`      | Product name shown in the UI |

## 2. Cookies

| Cookie  | Holds                     | Flags                                   | Max-Age |
|---------|---------------------------|-----------------------------------------|---------|
| `sb_at` | access token (JWT, 15 min) | httpOnly, SameSite=Lax, Path=/, Secure   | from the token's `exp` |
| `sb_rt` | refresh token (opaque)    | httpOnly, SameSite=Strict, Path=/api, Secure | 30 days (`REFRESH_TOKEN_TTL_MS`, `src/auth/services/auth.service.ts`) |

- The refresh cookie is Strict and scoped to `/api`: it only travels with same-site calls to the BFF.
- Cross-site requests carry neither cookie (Lax blocks cross-site POST/PATCH/DELETE, Strict blocks all),
  so they reach the API unauthenticated. An Origin check on unsafe methods would be extra hardening;
  it is not on because reverse proxies that rewrite `Host` would make it reject real requests.
- The browser's `Cookie` header is never forwarded upstream and the API's `Set-Cookie` is never relayed.

## 3. Refresh and session end

Access tokens live 15 minutes. Refresh tokens are **single use**: the API
rotates them, refuses a rotated one, and if a rotated token comes back more
than 10 s later it **revokes every session of the user**. So the BFF must
never present the same refresh token twice.

- **Pre-emptive:** before forwarding, the BFF decodes (does not verify) the access token's `exp`; if it is
  missing, expired or within 30 s of expiry and `sb_rt` exists, it refreshes first.
- **Reactive:** if the API still answers a *session* 401 (`message` is `Unauthorized` or
  `No token provided`, i.e. the AuthGuard refused the token), the BFF refreshes once and retries once.
  A 401 that is the answer itself ("Current password is incorrect", "Invalid or expired OTP",
  "Password is incorrect") is relayed untouched and does not end the session.
- **Dedupe** (`server/utils/session-refresh.ts`): one in-flight promise per refresh token; the outcome is
  kept for 15 s, so requests that still carry the old cookie reuse the new session (and receive its
  cookies) instead of presenting the rotated token. Per process: with several BFF instances use sticky
  sessions or move the map to a shared store.
- **Refresh refused** (400/401/403): cookies are cleared and the answer carries
  `x-session-ended: expired`. **Transient failure** (429, 5xx, network): cookies are kept and that error
  is returned, so a blip never signs anyone out.

Calls that end the caller's own session (checked in the backend source):

| Call | Backend effect | BFF |
|------|----------------|-----|
| `POST /auth/logout` | revokes this refresh token | always clears cookies, always 200 |
| `POST /auth/logout-all` | revokes all | clears cookies on success (or 401) |
| `DELETE /users/me` (204) | account closed, all sessions revoked | clears cookies, `x-session-ended: revoked` |
| `PATCH /auth/change-password` | revokes **all** sessions, this one too | clears cookies, `x-session-ended: revoked` |
| `DELETE /users/me/sessions/:id` where `id` is this session (`sid` claim) | revokes it | clears cookies, `x-session-ended: revoked` |

Changing one's own role or revoking one's own sessions through `/admin/users/:id/*` is refused by the
account policy (nobody acts on themselves), so those never end the caller's session.
`POST /auth/reset-password` revokes the account's sessions too; the browser finds out at its next refresh.

## 4. What crosses the BFF

- **Forwarded to the API:** method, path, query, JSON body, `User-Agent`, `Accept-Language`,
  `Idempotency-Key`, `X-Request-Id`, `X-Forwarded-For` (incoming chain plus the address Nitro sees),
  `Authorization` from the cookie.
- **Relayed to the browser:** status, JSON body (none for 204), `Content-Type`, `X-Request-Id`,
  `Retry-After`. @nestjs/throttler v6 names its header per throttler (`Retry-After-ip`,
  `Retry-After-account`); the BFF folds them into one `Retry-After` with the longest wait.
  Every BFF answer is `Cache-Control: no-store`.
- **Errors without an answer:** network failure → 502, 15 s timeout → 504, both in Nest's shape.
- Path segments that decode to `.`/`..` are refused (404) so URL normalisation cannot leave `/api/v1`.
- Server code uses Nitro's auto-imports only. Never `import … from 'h3'`: an unrelated h3 v2 is hoisted
  in node_modules, while Nitro runs h3 1.15. The event type is `BffEvent` (`server/utils/session-cookies.ts`).
  Server code uses Web APIs (`crypto`, `btoa`, `TextEncoder`) rather than Node built-ins.

## 5. Modes

- **live** (default): needs a running space-booking-api (`NUXT_API_BASE_URL`).
- **mock** (`npm run dev:mock`): `server/mock` imitates the API in-process: same routes, roles,
  validation messages (`message: string[]`), error shapes, booking rules, QR flow and jobs. It is only
  ever imported by `server/utils/upstream.ts` behind the mode check (dynamically), and is seeded at
  server start by `server/plugins/upstream.ts`. State is in memory: restarting the dev server (or a
  server hot reload) reseeds everything relative to the new "now".

Mock specifics (development only):

- Demo logins match the backend seed (`src/database/seeds/sql/002-demo-users.sql`, `003-demo-super-admin.sql`):
  `user@demo.local` / `User@12345` (Dara Sok), `user2@demo.local` / `User@12345` (Bopha Meas),
  `admin@demo.local` / `Admin@12345` (Vanna Chea), `superadmin@demo.local` / `SuperAdmin@12345` (Sophea Lim).
  Every other seeded member signs in with `User@12345`.
- **OTP codes are never sent: every OTP flow accepts `123456`** (verify email, reset password, email change).
- Library link code: `LMS-K7Q2-9F4M-XC81`. Telegram: a link requested with `POST /telegram/link`
  completes itself 5 s later, as if the member pressed Start.
- Tokens are JWT-shaped (`{ sub, role, sid, exp }`, fake signature) with the API's rotation and
  reuse-detection rules, so the BFF code path is the same in both modes.
- Scheduled jobs (expire no-shows, flag overdue checkouts, deliver alerts) run lazily on each request.
- Seed: the design-board places (Daun Penh Central Library: Quiet reading room Q1–Q12, Group study G1–G8,
  Window carrels W1–W6; Bassac Riverside Reading Room; Monivong Coworking Loft; Street 240 Study Café;
  Orussey Night Desk, open 24/7; inactive Toul Kork Campus Annex). The 24/7 Night Desk always has
  checkout-overdue, late (not checked in), checked-in, upcoming and no-show bookings; two weeks of
  history and a week of future traffic fill every place. Dara has a booking whose check-in opens within
  minutes, a two-seat booking tomorrow, history, alerts and activity. There are pending admin requests,
  suspended, unverified, closed and Google-only accounts. The Night Desk policy is the default except a
  30-minute check-in grace and two active bookings per member.
- Not imitated: rate limits (429), mail, social sign-in, the Telegram webhook, partner (API key) routes.

## 6. Client

```ts
import { api } from '~/api'            // explicit import, never auto-imported
const page = await api.places.list({ search: 'library' })
```

- `app/api/*`: one module per backend area, one method per endpoint, typed with `#shared/types/api`.
  Built on `$fetch.create({ baseURL: '/api/v1' })` (`app/api/http.ts`). Query objects drop
  `undefined`, `null`, `''` and `[]`. `api.bookings.create(dto, { idempotencyKey })` sends `Idempotency-Key`.
- Every call rejects with **`ApiError`** (`app/utils/api-error.ts`, auto-imported): `statusCode`
  (0 = no answer), `message` (array messages joined), `messages`, `error`, `retryAfter`, `requestId`.
- **`errorMessage(e)`** gives text for people: the API's own message (they are written for people),
  "Too many attempts. Try again in N s." for 429, and a calm generic sentence for network failures,
  5xx and the guard messages.
- **`useLoader(fn, { watch })`** for reads: `data`, `error` (text), `status`, `pending`, `refresh`;
  out-of-order answers are dropped; errors are shown inline (`<ErrorState :message="error" @retry="refresh">`),
  never as toasts.
- **`useAction().run(fn, { success, error })`** for writes: `busy`, success/error toasts; resolves to the
  result (`true` for 204s) or `undefined` on failure.
- **`useSession()`**: `user`, `role`, `isMember`, `isStaff`, `isSuperAdmin`, `ready`, `load()`,
  `login(dto)` (goes to `?redirect=` when that page suits the role, else the role's home),
  `logout()`, `logoutAll()`, `setUser(u)`, `clear()`, `homeFor(role)`. State is a Pinia setup store
  (`app/stores/session.ts`, `useSessionStore`, via `@pinia/nuxt`); pages use `useSession()` only.
- **Session end:** when an answer carries `x-session-ended`, `app/plugins/api-session.ts` clears the
  session and, unless the page is `public`/`guest`, navigates to `/login?redirect=<page>` (expired) or
  `/login` (revoked).
- **Forms:** `app/utils/schemas.ts` has Zod schemas mirroring the DTO rules (`loginSchema`,
  `registerSchema`, `verifyEmailSchema`, `forgotPasswordSchema`, `resetPasswordSchema`,
  `changePasswordSchema`, `updateProfileSchema`, `changeEmailSchema`, `confirmEmailChangeSchema`) for
  `<UForm :schema>`. The API has no password complexity rule: 8+ characters, at most 72 bytes.

## 7. Access model

```ts
definePageMeta({ access: 'member' })
```

| `access` | Who | Otherwise |
|----------|-----|-----------|
| `guest`  | signed out (login, register, forgot password) | signed in → their home |
| `public` | anyone | – |
| `member` | USER | signed out → `/login?redirect=`; other role → their home |
| `staff`  | ADMIN, SUPER_ADMIN | same |
| `super`  | SUPER_ADMIN | same |
| (none)   | any signed-in user | signed out → `/login?redirect=` |

Homes: USER `/`, staff `/admin`, signed out `/login`. `app/middleware/access.global.ts` loads the
session once before the first page resolves; if `/auth/me` fails for another reason than 401 (offline,
API down) it shows the error page instead of a sign-in screen. The API enforces roles on every call
regardless: booking routes are USER only; `/users/me/**` is USER and ADMIN; SUPER_ADMIN passes every
ADMIN route; `/auth/admin-requests/**` and role changes are SUPER_ADMIN.

## 8. Adding an endpoint

1. Read the controller and DTOs in space-booking-api; add or fix the request/response types in
   `shared/types/api.ts` (names as in the DTO).
2. Add the method to the matching `app/api/<area>.ts` module (`request<T>()`, or `requestVoid()` for
   204) with a one-line comment naming the route; it appears on `api` through `app/api/index.ts`.
3. Add the route to `server/mock/routes/<area>.ts` with the backend's access (`'public'`,
   `'signed-in'` or roles), DTO validation (`validate()` with the same rules) and messages.
4. If the call ends the caller's own session, add it to `endsOwnSession()` in
   `server/routes/api/v1/[...path].ts`.
5. Nothing else in the BFF changes: the catch-all forwards it.

## 9. Known backend gaps that affect the frontend

- **No CORS** on the API: the browser must go through this BFF (by design here).
- **No `trust proxy`:** behind the BFF (or any proxy) the API records the proxy's IP for sessions and
  applies per-IP rate limits (login 10/min, OTP 5/min, refresh 30/min) to the proxy, i.e. to everyone
  at once. The BFF already sends `X-Forwarded-For`; the backend should `app.set('trust proxy', <hops>)`
  with an explicit hop count (not `true`, which would trust a client-supplied first entry).
- **Social sign-in is not wired:** `/auth/google/callback` and `/auth/facebook/callback` answer with
  JSON tokens instead of redirecting back to the app, so there is no safe browser flow yet. The planned
  `/auth/oauth/*` and `/auth/identities` routes are not built; the client has no methods for them.
- **No dashboard / occupancy endpoints** (`/admin/dashboard`, `/admin/occupancy`, `/admin/seats`,
  `/admin/bookings/active|overdue|no-shows` are planned, not built). Use `GET /admin/users/stats` and
  `GET /admin/bookings?status=…` (e.g. `CHECKOUT_OVERDUE`) instead.
- **No admin list of inactive places:** `GET /places` and `GET /places/:id` only return active places;
  an inactive place is visible to staff only in the answer of the create/update call.
- **No "booking group by id" endpoint:** `api.bookings.groupOf(b)` filters `GET /bookings` by place and
  window.
- Partner routes (`/integrations/library/places/:id`, `/link-requests`, `/links/:memberId`) need an
  API key and are not for the browser; `/auth/admin-only` is a role smoke test. Neither is in the client.
