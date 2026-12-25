# Space Booking web

Nuxt 4 single-page app for Space Booking: the member app (find and book seats
at libraries, cafés and coworking places) and the staff console. Nitro serves
the app and acts as a backend-for-frontend (BFF) in front of
[space-booking-api](../space-booking-api).

- Design system and page patterns: [docs/DESIGN.md](docs/DESIGN.md)
- API layer, sessions, mock and access model: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Setup

Requires Node 24 (see `.nvmrc`; Nuxt 4.7 does not run on Node 20).

```bash
nvm use
npm ci
cp .env.example .env
```

## Run

**Against the development mock** (no backend needed; data is in memory and reseeded at every start):

```bash
npm run dev:mock          # http://localhost:3100
```

**Against a local space-booking-api** (started and seeded in its own repository, listening on
`http://localhost:3000`): set in `.env`

```bash
NUXT_API_MODE=live
NUXT_API_BASE_URL=http://localhost:3000
```

then `npm run dev`. The browser only talks to `http://localhost:3100/api/v1/**`; Nitro forwards to the API.

Auth cookies are `Secure` by default; browsers accept that on `http://localhost`. Set
`NUXT_COOKIE_SECURE=false` only when serving plain http on another host name (or when testing with
curl, which does not send Secure cookies over http).

## Demo accounts

The same logins work in mock mode and against a backend seeded with its demo SQL seeds.

| Email | Password | Role | Name (mock) |
|-------|----------|------|-------------|
| `user@demo.local` | `User@12345` | USER | Dara Sok |
| `user2@demo.local` | `User@12345` | USER | Bopha Meas |
| `admin@demo.local` | `Admin@12345` | ADMIN | Vanna Chea |
| `superadmin@demo.local` | `SuperAdmin@12345` | SUPER_ADMIN | Sophea Lim |

Mock mode only:

- Every other seeded member (e.g. `chenda.kim@example.com`) signs in with `User@12345`.
- **OTP codes are not emailed: use `123456`** for email verification, password reset and email change.
- Library link code: `LMS-K7Q2-9F4M-XC81`. Telegram links complete themselves 5 s after they are requested.

## Scripts

| Script | |
|--------|---|
| `npm run dev` | Dev server (live mode unless `.env` says otherwise) on port 3100 |
| `npm run dev:mock` | Dev server answering from the in-process mock |
| `npm run build` / `npm run preview` | Production build in `.output` / serve it |
| `npm run typecheck` | `nuxt typecheck` (vue-tsc) |
| `npm run lint` / `npm run lint:fix` | ESLint (with stylistic rules) |

## Layout

```
app/api/            typed client: import { api } from '~/api'
app/composables/    useSession, useLoader, useAction (+ design composables)
app/stores/         Pinia stores (session)
app/middleware/     access.global.ts: definePageMeta({ access })
app/utils/          api-error (ApiError, errorMessage), access, schemas (Zod), vocabulary, navigation
server/routes/      BFF: /api/v1/** catch-all and the cookie-setting auth routes
server/utils/       upstream(), session cookies, refresh dedupe
server/mock/        development mock of space-booking-api (mock mode only, never in the browser bundle)
shared/             API types, domain rules, time and slot helpers (app and server)
```

## Demo data on a local backend

With space-booking-api running locally (docker compose services up, migrations and its own seeds applied),
`npm run seed:demo` adds bookable demo data through the API: four places open 24 hours (and the seeded
"Demo Library" opened 24 hours), eight members (`sokunthea@demo.local`, `visal@…`, `chenda@…`, `arjun@…`,
`hannah@…`, `kanha@…`, `lucas@…`, `nary@…`, password `User@12345`) and bookings around the current time:
checked in, completed, cancelled, check-in open and upcoming. Overdue checkouts and no-shows appear as time
passes. New members' password codes are read from Mailpit (`http://localhost:8025`). Safe to re-run; it
refuses non-localhost APIs. Settings: `SEED_API_URL`, `SEED_MAILPIT_URL`, `SEED_ADMIN_EMAIL`,
`SEED_ADMIN_PASSWORD`, `SEED_MEMBER_PASSWORD`.
