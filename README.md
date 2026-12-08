# Mela — event pages and registrations

Organisations sign up, create an event, build a public landing page without touching code, collect registrations with a custom form, and manage participants from a dashboard.

Built for the Addon Shareware hiring assignment. **Live demo:** _add the deployed URL here after deploying_ — demo account below.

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
| Uploads | Cloudinary, local folder in development | Render's disk is ephemeral; local fallback keeps development dependency-free |
| Email | Resend, console fallback without a key | Reliable free tier |
| Tests | Vitest + Supertest | Real HTTP calls against a real Postgres schema |

Monorepo: `apps/api`, `apps/web`, `packages/shared` (npm workspaces).

The browser only talks to the Next.js origin. `apps/web/next.config.ts` rewrites `/api/*` to the Express server, so session cookies stay first-party and no CORS configuration is needed.

## Local setup

Prerequisites: Node 20+, Docker (or any Postgres 16 instance).

```bash
npm install
docker compose up -d          # Postgres on host port 5433
cp .env.example apps/api/.env # then edit the values
cp .env.example apps/web/.env.local  # keep only API_URL and NEXT_PUBLIC_SITE_URL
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
| `WEB_URL` | api | Used in confirmation email links |
| `PORT` | api | Defaults to 4000 |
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
- **Status vs registration window.** Unpublishing hides the page; closing registrations keeps the page public with a closed notice. `CANCELLED` exists in the schema but has no UI yet.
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
| 6. Ticket categories & capacity | Done | CRUD, per-category capacity, event maximum, registration window, seats remaining |
| 7. Publishing & public link | Done | Readable slug, publish/unpublish, close/reopen registrations, 404 for anything not published |
| 8. Participant registration | Done | Unique pass ID, chosen category, confirmation page, QR pass, confirmation email |
| 9. Event management | Done | Per-event stats, participant table, search, category and date filters, pagination, detail view, CSV export |
| 11. UI/UX | Done | Responsive down to 360px, loading skeletons, empty states, inline validation, toasts |

**Bonus:** QR ticket, second template, 9 API integration tests.

Not built: admin panel, drag-and-drop reordering (up/down buttons instead), file-upload field type, multiple event images, promotional video, registrations-over-time chart, waitlist, check-in.

## Security notes

- Every private query is scoped by `organizationId` taken from the session, never from the request body or query string. Each event route resolves through `getOwnedEvent()`, which returns **404** for another organisation's event so IDs cannot be probed.
- Zod validates every write endpoint. Registration answers are validated against the event's own field definitions, including dropdown/radio options.
- Passwords: bcrypt, cost 12. Login returns one message for unknown email and wrong password.
- Session cookie: `httpOnly`, `secure` in production, `SameSite=Lax`, 7 days, deleted on logout.
- Rate limits: login 10/min/IP, signup 5/min/IP, registration 20/min/IP.
- Uploads: MIME and 5 MB limit checked server-side.
- Event copy is rendered as plain text (`whitespace-pre-line`), never as raw HTML.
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

Nine integration tests cover signup (no password hash in responses), identical login errors, cross-organisation 404s, section/form publishing, option validation, duplicate email, the seat race, participant search and CSV output, and unpublished pages disappearing.

The suite expects Postgres on `localhost:5433` (same Docker service) and creates `mela_test` automatically. Override with `TEST_DATABASE_URL`.

## Deployment

1. **Database** — create a free Postgres database on Neon (or Supabase). Copy the connection string; append `?sslmode=require` if needed.
2. **API** — Render web service from this repo. `render.yaml` contains the build and start commands; set `DATABASE_URL`, `SESSION_SECRET`, `WEB_URL`, `CLOUDINARY_*`, `RESEND_API_KEY`, `MAIL_FROM`. Migrations run with `prisma migrate deploy` on start.
3. **Web** — Vercel project with **Root Directory** `apps/web`. Set `API_URL` to the Render URL and `NEXT_PUBLIC_SITE_URL` to the Vercel URL. The `/api/*` rewrite keeps cookies first-party.
4. Run `npm run db:seed` once against the production database if you want the demo account and events to exist there.

Checklist used before submitting: cross-org URL tampering, draft and unpublished 404s, sold-out and closed states, mobile layout, CSV opens in Excel, `.env` not committed.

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
- A published event stays visible after registrations close; only unpublished events return 404.
- Times are stored in UTC. The dashboard renders them in the viewer's timezone; confirmation emails use IST.
- Event capacity is optional (unlimited when empty); category capacity is mandatory.

## Known issues

- No waitlist or cancellation flow in the UI, even though the schema and unique index already support cancelled registrations.
- Uploads fall back to local disk in development; production requires Cloudinary.
- Public pages are fetched on every request (`no-store`) because seat counts must be accurate. A CDN cache with revalidation would be the next step.
- The registration window uses fixed dates only; there is no "close when full" toggle because running out of seats already closes registration.
- Deleting a published event is blocked until it is unpublished; the UI explains this but the API could also offer a single "cancel event" action.
