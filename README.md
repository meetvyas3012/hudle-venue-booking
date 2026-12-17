# PlaySpot: Sports Venue Booking

A full-stack app for finding sports venues, checking slot availability for a date, booking a slot, managing your bookings, and running the venues from an admin panel.

**Stack:** React 19 (Vite) · Node.js + Express · PostgreSQL · plain CSS (responsive, mobile-first) · Vitest · Docker Compose

---

## Features

| Requirement | How it works |
| --- | --- |
| **Venue discovery** | Grid of venues showing name, sport, location and price per slot. You can filter by sport and search by name, sport or area. Filters live in the URL, so a filtered list can be shared. |
| **Venue details** | Shows the venue's info, a strip of the next 14 days plus a date picker (up to 30 days ahead), and every slot for the chosen date, marked *available*, *booked* or *unavailable* (already started). |
| **Booking** | Pick a slot, enter your name, email and phone, and confirm. Fields are checked in the browser and again on the server. You then see a confirmation screen. |
| **No double booking** | Enforced **in the database**: a partial unique index on `(slot_id, booking_date) WHERE status = 'confirmed'`. If two people try to book the same slot at once, exactly one succeeds and the other gets a friendly `409` (there is a test for this). Cancelling a booking frees the slot again. |
| **My bookings** | Look up bookings by the email used to book. The email is remembered on the device. Bookings are split into Upcoming and Past & cancelled tabs. An upcoming booking can be cancelled until its slot starts. |
| **Admin** | Sign in with an admin key. Add or edit venues, including hiding a venue from customers. Manage slots: add one slot, or generate a whole range (e.g. 06:00–22:00 in 60-min slots). Overlapping slots are rejected. You can disable or delete a slot. View and filter all bookings by venue, date and status, and cancel bookings. |
| **Responsive** | Works from 360 px phones to desktops. On phones, tables turn into stacked cards, dialogs become bottom sheets, and buttons are at least 44 px tall. |

### Design decisions

- **Slots are recurring daily time windows** (e.g. 18:00–19:00) set per venue. A slot's availability for a date is the active slot minus any confirmed bookings for that date. This keeps admin work small: you don't need to create slots for each day.
- **Bookings save the slot's time and price** when they are made, so editing a slot or venue later doesn't change past bookings.
- **A slot that has bookings can't be deleted.** You can only disable it, so booking history is kept.
- **Time zone:** whether a slot is "past" or "upcoming" is judged in the venue's time zone (`APP_TIMEZONE`, default `Asia/Kolkata`), not the server's.
- **No customer accounts (on purpose, to fit the scope).** Bookings are tied to the customer's email. To cancel, the email has to match the booking. The admin area uses one shared key (`x-admin-key` header). In production, both would be replaced by real authentication (e.g. OTP or JWT).

---

## Quick start (Docker, recommended)

You need Docker Desktop (or Docker Engine with Compose v2).

```bash
docker compose up --build
```

- App: http://localhost:8080
- API: http://localhost:4000/api/health
- Admin key: `admin123` (change it with `ADMIN_KEY=secret docker compose up --build`)

The first start creates the schema and loads 6 demo venues with slots.

## Deploy (Render, free tier)

The repo includes a [`render.yaml`](render.yaml) Blueprint. It creates a PostgreSQL database and **one** web service. That service builds the React app and serves it from the same Express server, so there is no CORS setup and no second URL to manage.

1. Sign in at [render.com](https://render.com) with GitHub.
2. Click **New → Blueprint**, pick this repo and click **Apply**. When asked for `ADMIN_KEY`, choose an admin password.
3. Wait for the first deploy (~3–5 min). The app is live at `https://playspot-<id>.onrender.com`, and demo venues are loaded automatically.

Note that free Render services go to sleep when idle, so the first request after a while can take ~50 s. The free database expires after 30 days.

## Local development (without Docker)

You need Node 18+ (22 recommended) and PostgreSQL 14+.

```bash
# 1. Create the databases
createdb hudle
createdb hudle_test          # only needed for the API tests

# 2. API (http://localhost:4000)
cd server
cp .env.example .env         # edit DATABASE_URL if your Postgres user/password differ
npm install
npm run setup                # creates the schema and loads the demo data
npm run dev

# 3. Frontend (http://localhost:5173), in a second terminal
cd client
npm install
npm run dev                  # proxies /api to http://localhost:4000
```

### Environment variables (`server/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/hudle` | Postgres connection |
| `PORT` | `4000` | API port |
| `ADMIN_KEY` | `admin123` | Key for the admin panel |
| `APP_TIMEZONE` | `Asia/Kolkata` | Time zone used to decide past vs upcoming slots |
| `MAX_ADVANCE_DAYS` | `30` | How many days ahead people can book |
| `CORS_ORIGIN` | `*` | Allowed origin if the frontend is hosted separately |
| `SEED_IF_EMPTY` | unset | If `true`, loads demo data on start when there are no venues |
| `CLIENT_DIST` | unset | Path to `client/dist`; when set, the API also serves the frontend (used on Render) |
| `DATABASE_SSL` | unset | `true` for hosted Postgres that needs SSL (e.g. an external connection URL) |

The frontend reads `VITE_API_URL` (default `/api`) when the API is on another domain.

## Tests

```bash
cd server && npm test   # 23 tests: API + DB integration (uses the hudle_test database)
cd client && npm test   # 8 tests: components and helpers (jsdom)
```

The API tests cover listing and filtering venues, slot status for a date, booking validation, double booking (including 5 requests at the same moment), my bookings, cancellation rules, admin auth, venue create/edit, slot overlap checks and bulk generation, and admin views of bookings.
GitHub Actions runs both test suites on every push (`.github/workflows/ci.yml`).

---

## Project structure

```
├── docker-compose.yml        Postgres + API + nginx-served frontend
├── server/                   Express API
│   ├── src/
│   │   ├── app.js            Express app (routes + error handling)
│   │   ├── index.js          Entry point: migrate, optional seed, listen
│   │   ├── config.js         Env-driven config
│   │   ├── validation.js     zod schemas → 400 with field errors
│   │   ├── utils.js          HttpError, time-zone helpers
│   │   ├── serializers.js    DB rows → API JSON
│   │   ├── db/               schema.sql, pool, migrate, seed
│   │   ├── middleware/       admin auth, errors
│   │   └── routes/           venues, bookings, admin
│   └── tests/                Vitest + Supertest
└── client/                   React + Vite
    └── src/
        ├── api/client.js     fetch wrapper + endpoints
        ├── components/       Layout, VenueCard, DateStrip, SlotGrid, BookingForm, ui
        ├── pages/            Venues, VenueDetail, MyBookings, admin/*
        └── lib/              formatting, storage, useAsync hook
```

## API reference

Public

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/venues?q=&sport=&location=` | Active venues |
| GET | `/api/venues/sports` | Sports list for the filter |
| GET | `/api/venues/:id` | Venue details |
| GET | `/api/venues/:id/slots?date=YYYY-MM-DD` | Slots with `available` / `booked` / `unavailable` |
| POST | `/api/bookings` | `{ venueId, slotId, date, name, email, phone }` → `201`, or `409` if taken |
| GET | `/api/bookings?email=` | My bookings (each has an `isUpcoming` flag) |
| PATCH | `/api/bookings/:id/cancel` | `{ email }`. Only upcoming, confirmed bookings |

Admin (header `x-admin-key`)

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/admin/login` | Checks the key |
| GET / POST | `/api/admin/venues` | List all venues (including hidden ones) / create a venue |
| PUT | `/api/admin/venues/:id` | Edit a venue |
| GET / POST | `/api/admin/venues/:id/slots` | List slots / add `{startTime,endTime}` or generate `{from,to,durationMinutes}` |
| PATCH / DELETE | `/api/admin/slots/:id` | Edit or turn a slot on/off / delete it (only if it has no bookings) |
| GET | `/api/admin/bookings?venueId=&date=&status=` | All bookings |
| PATCH | `/api/admin/bookings/:id/cancel` | Cancel a booking for the customer |

Errors always look like `{ "error": "message", "details": { "field": "reason" } }`.
