# Mela — event pages and registrations

Organisations sign up, create an event, build a public landing page without touching code, collect registrations with a custom form, and manage participants from a dashboard.

Built for the Addon Shareware hiring assignment. **Live demo:** [web-production-1d48fd97.up.railway.app](https://web-production-1d48fd97.up.railway.app) — demo account below.

```
Email:    demo@mela.test
Password: Demo@1234
Public event: /event/techfest-2027
```

## Screenshots

| Dashboard | Public event page |
| --- | --- |
| ![Organisation dashboard](docs/screenshots/02-dashboard.png) | ![Public event page](docs/screenshots/09-public-event.png) |

| Landing page builder | Ticket confirmation |
| --- | --- |
| ![Landing page builder](docs/screenshots/05-page-builder.png) | ![Ticket confirmation](docs/screenshots/11-confirmation.png) |

| Participants | Mobile |
| --- | --- |
| ![Participants](docs/screenshots/08-participants.png) | ![Mobile public page](docs/screenshots/12-public-mobile.png) |

---

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| API | Node 22, Express 5, TypeScript | Explicit REST routes, easy to walk through in a review |
| Data | PostgreSQL 16 + Prisma 6 | Relational data, migrations, typed queries; raw SQL only for the seat lock |
| Web | Next.js 16 (App Router) + React 19 | Public pages need SSR and per-event metadata |
| Styling | Tailwind CSS 4, hand-written primitives | Small dependency surface, no component-library look |
| Validation | Zod 4, shared between API and web | One schema validates the browser and the server |
| Forms | react-hook-form + zodResolver | Dynamic fields with per-field errors |
| Auth | Database sessions, httpOnly cookie | Revocable, simple, no token refresh flow |
| Uploads | Cloudinary, local folder in development | Railway disk is ephemeral; the local fallback keeps development dependency-free |
| Email | Resend, console fallback without a key | Reliable free tier |
| Tests | Vitest + Supertest | Real HTTP calls against a real Postgres schema |
| Hosting | Railway: Postgres + two Node services | One project, private network between web and API |

Monorepo: `apps/api`, `apps/web`, `packages/shared` (npm workspaces).

The browser only talks to the Next.js origin. `apps/web/next.config.ts` rewrites `/api/*` to the Express server, so session cookies stay first-party and no CORS configuration is needed.

## Local setup

Prerequisites: Node 20+, Docker (or any Postgres 16 instance).

```bash
npm install
docker compose up -d          # Postgres on host port 5433
cp .env.example apps/api/.env # then edit the values
# create apps/web/.env.local with API_URL and NEXT_PUBLIC_SITE_URL
npm run db:migrate
npm run db:seed
npm run dev                   # api :4000, web :3000
```

`docker-compose.yml` maps Postgres to **5433** so it does not fight with a local Postgres already using 5432. If 5433 is free, leave it. Otherwise change both the port mapping and `DATABASE_URL`.

The seed creates one organisation and three events (two upcoming, one past) with 252 registrations so the dashboard, search, pagination and CSV export have something to show.

## Environment variables

| Variable | Used by | Notes |
| --- | --- | --- |
| `DATABASE_URL` | api | Postgres connection string |
| `SESSION_SECRET` | api | 32+ random characters |
| `WEB_URL` | api | Used in confirmation email links and in the QR image URL |
| `PORT` | api | Defaults to 4000 |
| `TRUST_PROXY` | api | Number of proxies in front of Express (default 1). Set to 2 on Railway: edge proxy + Next.js rewrite |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | api | Optional locally. Without them uploads are saved to `apps/api/uploads` and served from `/api/uploads/static` |
| `RESEND_API_KEY` | api | Optional locally. Without it the confirmation email is printed to the API console |
| `MAIL_FROM` | api | Verified sender address for Resend |
| `API_URL` | web | Express server URL used by the rewrite and by server-side public page fetches |
| `NEXT_PUBLIC_SITE_URL` | web | Canonical site URL |

`CLOUDINARY_*` is required in production (the local fallback is disabled there for obvious reasons).

## Database

Prisma schema: [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma). Migrations in `apps/api/prisma/migrations`.

```mermaid
erDiagram
  ORGANIZATION ||--o{ SESSION : has
  ORGANIZATION ||--o{ EVENT : owns
  EVENT ||--o{ EVENT_SECTION : has
  EVENT ||--o{ FORM_FIELD : has
  EVENT ||--o{ TICKET_CATEGORY : has
  EVENT ||--o{ REGISTRATION : receives
  TICKET_CATEGORY ||--o{ REGISTRATION : selected

  ORGANIZATION { string id PK
    string name
    string email UK
    string passwordHash
    bool isActive }
  EVENT { string id PK
    string organizationId FK
    string slug UK
    datetime startsAt
    enum status
    int maxRegistrations
    datetime regOpensAt
    datetime regClosesAt }
  EVENT_SECTION { string id PK
    string eventId FK
    enum type
    int position
    bool isVisible
    json content }
  FORM_FIELD { string id PK
    string eventId FK
    string key
    enum type
    bool isRequired
    json options
    int position }
  TICKET_CATEGORY { string id PK
    string eventId FK
    int capacity }
  REGISTRATION { string id PK
    string eventId FK
    string ticketCategoryId FK
    string code UK
    string email
    json answers
    enum status }
```

Decisions worth knowing:

- **Sections and form fields are rows, not one JSON blob on the event.** Their order, visibility and type are queried and reordered, so they belong in columns. The text inside each section is a small document and lives in `content`. Form answers are per-event documents, so they live in `Registration.answers`, while `name`, `email` and `phone` are copied into real columns because every management screen searches and exports them.
- **Two independent capacity limits.** Per-category `capacity`, plus an optional `maxRegistrations` on the event. Both are checked in one transaction.
- **Status vs registration window.** Unpublishing hides the page; closing registrations keeps the page public with a closed notice; cancelling takes the page down for good and cannot be undone. Registrations also stop automatically once the event has ended.
- **Sessions are stored hashed.** The cookie holds a random 32-byte token, the database stores its SHA-256.
- **One confirmed registration per email per event**, enforced by a partial unique index created in a SQL migration. Cancelling a registration frees the seat.

## Features

| Module | Status | Notes |
| --- | --- | --- |
| 1. Organisation signup / login / logout | Done | Logo upload after signup, bcrypt (cost 12), rate-limited login, server-side session |
| 2. Organisation dashboard | Done | Events / active events / registrations, upcoming, past, recent registrations, create shortcut |
| 3. Event creation | Done | Details, banner and logo, online/offline, venue or joining link, contact details |
| 4. Landing page builder | Done | 8 section types, add/remove/reorder/hide, two templates, accent colour, serif/sans headings, live preview |
| 5. Registration form builder | Done | 9 field types, required toggle, options for select/radio/checkbox, reorder, live form on the public page |
| 6. Ticket categories & capacity | Done | CRUD, per-category capacity, event maximum, registration window, seats remaining; a limit below the confirmed count is rejected |
| 7. Publishing & public link | Done | Readable slug, publish/unpublish, close/reopen registrations, 404 for anything not published |
| 8. Participant registration | Done | Unique pass ID, chosen category, confirmation page, QR pass, confirmation email |
| 9. Event management | Done | Per-event stats, participant table, search, category and date filters, pagination, detail view, CSV export, cancel event |
| 11. UI/UX | Done | Responsive down to 360px, loading skeletons, empty states, inline validation, toasts |

**Bonus:** QR ticket, second template, 19 tests.

Not built: admin panel, drag-and-drop reordering (up/down buttons instead), file-upload field type, multiple event images, promotional video, registrations-over-time chart, waitlist, check-in.

## Security notes

- Every private query is scoped by `organizationId` taken from the session, never from the request body or query string. Each event route resolves through `getOwnedEvent()`, which returns **404** for another organisation's event so IDs cannot be probed.
- Zod validates every write endpoint. Registration answers are validated against the event's own field definitions, including dropdown/radio options.
- Passwords: bcrypt, cost 12. Login returns one message for unknown email and wrong password.
- Session cookie: `httpOnly`, `secure` in production, `SameSite=Lax`, 7 days, deleted on logout.
- No separate CSRF token: session cookies are `SameSite=Lax` and every mutation is a JSON request to the same origin through the Next.js rewrite, so a cross-site form post cannot carry them. If the app were ever served from a different origin than the API, this would need rethinking.
- Rate limits: login 10/min/IP, signup 5/min/IP, registration 20/min/IP. `TRUST_PROXY` tells Express how many forwarding hops to skip so each visitor keeps their own bucket.
- Uploads: MIME and 5 MB limit checked server-side.
- Event copy is rendered as plain text (`whitespace-pre-line`), never as raw HTML. Values interpolated into the confirmation email are HTML-escaped.
- Public queries filter on `status = PUBLISHED` before serialisation.

## Concurrency

Two people submitting the last seat at the same time is the one place where a naive check-then-insert breaks. Registrations run inside a transaction that locks the event row first:

```ts
await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
```

The lock serialises only registrations for that one event. Within the transaction the API re-checks the published state, the registration window, the event maximum and the category capacity, then inserts. A partial unique index backstops duplicate emails. The integration suite fires two parallel registrations at a one-seat category and asserts `201` + `409`.

## Tests

```bash
npm test          # uses a separate mela_test database, reset before each run
```

Nineteen tests cover signup (no password hash in responses), identical login errors, cross-organisation 404s, section/form publishing, option validation, duplicate email, the seat race, participant search and CSV output, unpublished pages disappearing, date and limit validation, malformed JSON, the QR image, cancelling an event, and the shared answer-schema edge cases.

The suite expects Postgres on `localhost:5433` (same Docker service) and creates `mela_test` automatically. Override with `TEST_DATABASE_URL`.

## Deployment (Railway)

One project with three services: `Postgres`, `api` and `web`. Both app services build from the repo root because it is an npm workspace.

**1. Postgres** — *New → Database → PostgreSQL*. Railway exposes `DATABASE_URL` to the other services through a reference variable.

**2. API service** — *New → GitHub repo*. Settings:

| Setting | Value |
| --- | --- |
| Build command | `npm ci --include=dev --no-audit --no-fund && npm run db:generate -w @mela/api && npm run build -w @mela/api` |
| Start command | `npm run db:deploy -w @mela/api && node apps/api/dist/index.js` |
| Health check | `/api/health` |
| Watch paths | `apps/api/**`, `packages/shared/**` |

Variables: `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `SESSION_SECRET` (32+ random characters), `WEB_URL=https://<web-domain>`, `NODE_ENV=production`, `PORT=4000`, `TRUST_PROXY=2`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`.

The API does not need a public domain: the web service reaches it over Railway's private network as `api.railway.internal:4000`.

**3. Web service** — same repo. Build `npm ci --include=dev && npm run build -w @mela/web`, start `npm run start -w @mela/web`. Variables: `API_URL=http://api.railway.internal:4000` and `NEXT_PUBLIC_SITE_URL=https://<web-domain>`. Generate a domain under *Settings → Networking*.

`next start` picks up `PORT` from the environment, and the `/api/*` rewrite keeps session cookies first-party on the web domain.

**4. Seed the demo data once** (optional, makes the reviewer's login instant):

```bash
$env:DATABASE_URL="<public Postgres URL from Railway>"
npm run db:seed
```

The Prisma CLI is a production dependency because `migrate deploy` runs on every API start, so schema changes ship with the deploy. Workspace scripts (`npm run db:deploy -w @mela/api`) are used instead of bare `npx prisma` so npm resolves the workspace's binary. `CLOUDINARY_*` and `RESEND_API_KEY` are not optional in production: uploads have no writable disk to fall back to, and without a Resend key confirmations only go to the API log.

### Pre-submit checklist

Cross-org URL tampering returns 404 · draft, unpublished and cancelled events return 404 · closed/sold-out states render · mobile at 360px · CSV opens in Excel with the BOM intact · confirmation email arrives with a working QR · Cloudinary URL in the banner field · `.env` not committed · demo login works in an incognito window.

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | API and web together |
| `npm run dev:api` / `npm run dev:web` | One at a time |
| `npm run db:migrate` | Prisma migrate (dev) |
| `npm run db:seed` | Demo organisation, events and registrations |
| `npm run db:studio` | Prisma Studio |
| `npm test` | API integration tests |
| `npm run build` | Build API bundle and Next app |
| `npm run format` | Prettier |

## Assumptions

- Full name, email and phone are built-in fields on every registration form (name and email required). Other fields are configurable. Participant search and the export need those three.
- An email can register once per event; a cancelled registration frees the seat.
- Slugs are generated at creation and stay stable after publishing, so shared links do not break.
- A published event stays visible after registrations close; only unpublished, cancelled or deleted events return 404.
- Cancelling an event keeps its registrations so they can still be exported; the public page and registration both stop.
- Times are stored in UTC. The dashboard renders them in the viewer's timezone; confirmation emails use IST.
- Event capacity is optional (unlimited when empty); category capacity is mandatory.

## Known issues

- No waitlist, check-in or "cancel a single registration" flow in the UI, even though the schema and unique index already allow cancelled registrations.
- Deleting a form field leaves older values inside `Registration.answers`; they disappear from the CSV because headers come from the current fields. A cleanup migration would be the next step.
- Ticket deletion counts cancelled registrations too, so a category with only cancelled registrations cannot be deleted without a data fix.
- Uploads fall back to local disk in development; production requires Cloudinary.
- Public pages are fetched on every request (`no-store`) because seat counts must be accurate. A CDN cache with revalidation would be the next step.
- Participant date filters use UTC day boundaries, so a registration made at 04:00 IST is grouped with the previous UTC day.
- Sessions are fixed at seven days and not rotated on login; logging in again on a second device leaves the first session alive.
- The registration window uses fixed dates only; there is no "close when full" toggle because running out of seats already closes registration.
- Confirmation email is fire-and-forget with no retry: a Resend failure is logged but the registration still succeeds. An outbox worker is the next step.
- Until a sending domain is verified in Resend, the test sender (`onboarding@resend.dev`) only delivers to the Resend account owner's address. Set `MAIL_FROM` to a verified domain before claiming general email delivery.
- `npm audit` reports four high-severity advisories inside the Prisma CLI's own dependencies (`@prisma/config` → `deepmerge-ts`, `effect`). The CLI is installed in production because `migrate deploy` runs on start, but those packages are not in the server bundle (`apps/api/dist/index.js`), and the offered fix downgrades Prisma, so it stays on 6.19.3.
- Rate limits are held in memory, so they apply per instance. A second API replica would weaken them until a shared store (Redis) is added.
- The health endpoint does not query the database, so a database outage surfaces as 500s rather than a failing health check.

## How this was built

An AI coding assistant was used for scaffolding and boilerplate, which the assignment allows. The architecture, the seat-lock transaction, the validation surface and the gaps above are documented here so any part of it can be explained or changed in a live walkthrough. `npm test` exercises the risky paths against a real database rather than mocks.
