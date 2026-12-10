# Mela

Mela is a small event platform. An organisation signs up, creates an event, designs the public page and registration form without writing code, then watches registrations come in and exports the list when it is done.

It was built as the Addon Shareware hiring assignment.

**Live:** [web-production-1d48fd97.up.railway.app](https://web-production-1d48fd97.up.railway.app)

```
Email:    demo@mela.test
Password: Demo@1234
Event:    /event/techfest-2027
```

The demo organisation has three events and 252 registrations, so search, filters, pagination and the CSV export all have something real to work with.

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

## What you can do

- Sign up, sign in, edit the organisation profile, upload a logo.
- Create an event with dates, venue or online link, banner and logo.
- Build the public page from eight section types — about, highlights, schedule, speakers, sponsors, venue, FAQ, contact — with two templates, an accent colour and a serif/sans choice.
- Build the registration form from nine field types, with required fields and options for select/radio/checkbox.
- Create ticket categories with their own capacity, close and reopen registration, set a registration window and an overall maximum.
- Publish, unpublish or cancel an event. Cancelling keeps the registrations for export but takes the page offline.
- Share the public page. Visitors register, get a pass code and a QR, and can print the pass.
- Search and filter participants, open a detail drawer, and export a CSV that opens cleanly in Excel.
- Upload images from the event form. The old file is removed when it is replaced, and nothing is uploaded until you save.

## How it is put together

```
mela/
  apps/api       Express 5 + Prisma 6 + PostgreSQL
  apps/web       Next.js 16 App Router + React 19
  packages/shared  Zod schemas, types, section content
```

npm workspaces. The shared package is the contract: request shapes, validation, section defaults and field definitions are imported by both the API and the browser.

The browser only ever talks to the Next.js origin. `apps/web/next.config.ts` rewrites `/api/*` to Express, so the session cookie stays first-party and there is no CORS setup. In production the API has no public domain at all; the web service reaches it over Railway's private network.

There are three main pieces of server-side logic:

- `modules/events/service.ts` holds the counting and the registration state machine (`OPEN`, `NOT_STARTED`, `CLOSED`, `SOLD_OUT`, `CANCELLED`).
- `modules/public/routes.ts` handles the public page, the registration transaction and the pass.
- `lib/storage.ts` handles uploads and their cleanup.

The rest is fairly thin routes.

## Running it locally

You need Node 20+ and Docker (or an existing Postgres 16).

```bash
npm install
docker compose up -d
cp .env.example apps/api/.env
# apps/web/.env.local needs API_URL=http://localhost:4000
npm run db:migrate
npm run db:seed
npm run dev
```

API on `:4000`, web on `:3000`. Postgres is mapped to host port **5433** so it does not collide with a local install on 5432.

The tests use a separate `mela_test` database and reset it each run.

## Environment

| Variable | Service | Notes |
| --- | --- | --- |
| `DATABASE_URL` | api | Postgres connection string |
| `SESSION_SECRET` | api | 32+ random characters |
| `WEB_URL` | api | Used in email links and the QR URL |
| `PORT` | api | 4000 by default |
| `NODE_ENV` | api | `production` enables secure cookies |
| `TRUST_PROXY` | api | 1 locally, 2 on Railway (edge proxy + Next rewrite) |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | api | Optional locally; without them files go to `apps/api/uploads` |
| `RESEND_API_KEY` | api | Optional locally; without it the email is printed to the console |
| `MAIL_FROM` | api | Sender address for Resend |
| `API_URL` | web | Where the rewrite and server-side fetches point |
| `NEXT_PUBLIC_SITE_URL` | web | Canonical site URL |

Uploads fall back to local disk in development only. Production needs Cloudinary because the container disk is ephemeral.

## The data model, briefly

Seven tables: `Organization`, `Session`, `Event`, `EventSection`, `FormField`, `TicketCategory`, `Registration`.

Sections, form fields and ticket categories are rows rather than one JSON blob on the event, because they are reordered, queried and validated individually. Their variable parts are JSON: a section's text lives in `content`, a field's choices in `options`, and a visitor's answers in `Registration.answers`.

Name, email and phone are copied into real columns on `Registration`. They are the three things every management screen searches and exports, so they should not be buried in JSON. Everything the organiser invents lives in `answers`.

Two details that matter:

- One confirmed registration per email per event, case-insensitive. This is enforced by a partial unique index:
  ```sql
  CREATE UNIQUE INDEX "registrations_event_email_unique"
  ON "Registration" ("eventId", lower("email"))
  WHERE "status" = 'CONFIRMED';
  ```
  Because it is partial, cancelling a registration frees the email for a new one.
- Slugs are generated on create and stay frozen after publishing, so shared links do not break.

## The last seat problem

Two people submitting for the last seat at the same time is the one place where a simple `count()` is not enough. Both requests can read "one seat left" before either inserts.

The API opens a transaction and locks the event row:

```ts
await prisma.$transaction(async (tx) => {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${event.id} FOR UPDATE`;
  // re-read the event, re-count, then insert
});
```

The second request waits for the first to commit, then reads fresh counts and gets a 409. The lock is per event, so other events keep working normally. Changing the limit, changing ticket capacity and deleting a ticket take the same lock, otherwise an edit could race a registration.

The unique index is the second line of defence for duplicate emails. It is not a seat guard — two different people can still race for one seat, which is exactly what the lock is for.

## Uploads

The form does not upload as soon as a file is picked. It shows a local preview, and the file is sent only when you press save. If you change your mind, remove it, or close the tab, nothing was uploaded in the first place.

When an event's banner or logo is replaced or removed, the API deletes the old file from Cloudinary after the update. Deleting an event removes its images too. Deleting an upload from another organisation's folder is refused, so the URL cannot be used as a weapon.

There is one narrow window left: if the browser dies between the upload and the save, the file stays in Cloudinary. A periodic "delete uploads older than a day that nothing references" job would close it; that is noted below rather than hidden.

## Auth and safety

Sessions are rows in Postgres. The cookie holds a random 32-byte token; the database stores its SHA-256. That makes logout and revocation immediate, which a stateless JWT would not give without a blocklist.

- Cookie: `httpOnly`, `SameSite=Lax`, `secure` in production, seven days.
- Passwords: bcrypt cost 12. Unknown emails still pay for a dummy comparison, and the error message is identical, so timing and wording do not reveal whether an account exists.
- Rate limits: login 10/min, signup 5/min, registration 20/min per IP.
- Every private query is scoped by the session's `organizationId`. Event routes resolve through `getOwnedEvent()`, which returns **404** for another organisation's event so IDs cannot be probed.
- No CSRF token. The cookie is `SameSite=Lax`, every mutation is a JSON request to the same origin through the rewrite, and a cross-site form post cannot carry the cookie. This assumption is written down because it would need revisiting if the API were ever served from a different origin.
- Search input escapes `%`, `_` and `\` before it reaches SQL `LIKE`. CSV cells are escaped and formula-prefixed values are neutralised.
- JSON bodies are capped at 1 MB (413), uploads at 5 MB (JPEG, PNG, WebP only).

## Tests

```bash
npm test
```

Twenty-one tests run against a real Postgres database, not mocks. They cover signup and login (including that no password hash leaks), cross-organisation 404s, publish gates, duplicate email, the parallel last-seat race, CSV output, malformed JSON, the QR image, event limits and cancellation, upload ownership, and the shared answer-schema edge cases.

Type checking is separate: `npx tsc --noEmit -p apps/api/tsconfig.json` (same for `apps/web` and `packages/shared`). The production build is `npm run build`.

## Deploy

One Railway project with three services: Postgres, `api`, `web`. Both app services build from the repository root because it is a workspace.

**api**

- Build: `npm ci --include=dev --no-audit --no-fund && npm run db:generate -w @mela/api && npm run build -w @mela/api`
- Start: `npm run db:deploy -w @mela/api && node apps/api/dist/index.js`
- Health check: `/api/health`
- Watch paths: `apps/api/**`, `packages/shared/**`

**web**

- Build: `npm ci --include=dev && npm run build -w @mela/web`
- Start: `npm run start -w @mela/web`
- Watch paths: `apps/web/**`, `packages/shared/**`

Variables follow the table above. On Railway: `TRUST_PROXY=2`, `API_URL=http://api.railway.internal:4000`, and `WEB_URL` / `NEXT_PUBLIC_SITE_URL` set to the generated web domain. The API needs no public domain.

Two practical notes from doing it for real:

- The Prisma CLI is a **production** dependency, because `migrate deploy` runs on every start. It is not a build-only tool here.
- Use the workspace scripts (`npm run db:deploy -w @mela/api`). Running `npx prisma` from the repo root fails because npm nests the CLI under `apps/api/node_modules`, and that cost me a failed deploy before I moved to the scripts.

`prisma migrate deploy` runs before the server starts, so schema changes ship with the deploy. Seed once with `npm run db:seed` pointed at the Railway database if you want the demo data.

## Scope

Deliberately left out: an admin panel, drag-and-drop reordering (up/down buttons do the same job and are keyboard accessible), an upload field type for registration forms, charts, waitlist and check-in.

Known gaps worth naming:

- No UI for cancelling a single registration, although the schema and index already support it.
- Deleting a form field leaves older values in `Registration.answers`; they disappear from the CSV because headers come from the current fields.
- Ticket deletion counts cancelled registrations, so a category with only cancelled registrations cannot be removed without a data fix.
- Participant date filters use UTC day boundaries.
- Sessions are not rotated on login, and there is no "sign out everywhere".
- Confirmation email is fire-and-forget: a Resend failure is logged, the registration still succeeds, and nothing retries.
- Until a sending domain is verified, Resend's test sender only delivers to the account owner's address.
- The health endpoint does not query the database, so a database outage shows up as 500s rather than a failing health check.
- Rate limits are in memory, which is per instance.
- `npm audit` reports advisories in the Prisma CLI's own dependencies. They are not in the server bundle, and the offered fix downgrades Prisma, so it stays where it is.

## About the build

I used an AI assistant for scaffolding, boilerplate and a first pass at the tests. The schema, the seat-lock transaction, the validation surface and the decisions above are mine, and I can explain or change any of them in a live walkthrough. The gaps are written down here rather than left for someone to discover.
