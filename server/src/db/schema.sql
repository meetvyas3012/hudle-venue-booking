-- Idempotent schema: safe to run on every start.

CREATE TABLE IF NOT EXISTS venues (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(120)  NOT NULL,
  sport          VARCHAR(60)   NOT NULL,
  location       VARCHAR(120)  NOT NULL,
  address        VARCHAR(255),
  description    TEXT,
  price_per_slot NUMERIC(10,2) NOT NULL CHECK (price_per_slot >= 0),
  image_url      TEXT,
  is_active      BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- A slot is a recurring daily time window offered by a venue (e.g. 06:00-07:00).
-- Availability for a given date = active slots minus confirmed bookings on that date.
CREATE TABLE IF NOT EXISTS slots (
  id         SERIAL PRIMARY KEY,
  venue_id   INTEGER     NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  start_time TIME        NOT NULL,
  end_time   TIME        NOT NULL,
  is_active  BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time),
  UNIQUE (venue_id, start_time)
);

CREATE TABLE IF NOT EXISTS bookings (
  id             SERIAL PRIMARY KEY,
  venue_id       INTEGER       NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  slot_id        INTEGER       NOT NULL REFERENCES slots(id)  ON DELETE CASCADE,
  booking_date   DATE          NOT NULL,
  start_time     TIME          NOT NULL, -- snapshot so history survives slot edits
  end_time       TIME          NOT NULL,
  customer_name  VARCHAR(120)  NOT NULL,
  customer_email VARCHAR(160)  NOT NULL,
  customer_phone VARCHAR(20)   NOT NULL,
  amount         NUMERIC(10,2) NOT NULL,
  status         VARCHAR(20)   NOT NULL DEFAULT 'confirmed'
                 CHECK (status IN ('confirmed', 'cancelled')),
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  cancelled_at   TIMESTAMPTZ
);

-- The core double-booking guard: at most one *confirmed* booking per slot per date.
-- Enforced by the database, so it holds even under concurrent requests.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_confirmed_booking_per_slot_date
  ON bookings (slot_id, booking_date) WHERE status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_bookings_email ON bookings (LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_bookings_venue_date ON bookings (venue_id, booking_date);
CREATE INDEX IF NOT EXISTS idx_slots_venue ON slots (venue_id);
