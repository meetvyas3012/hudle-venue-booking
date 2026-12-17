import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAdmin } from '../middleware/adminAuth.js';
import { asyncHandler, HttpError, nowInTz } from '../utils.js';
import { parse, schemas } from '../validation.js';
import { venueOut, slotOut, bookingOut, BOOKING_SELECT } from '../serializers.js';
import { assertCancellable } from './bookings.js';

const router = Router();
router.use(requireAdmin);

// POST /api/admin/login -> lets the UI verify a key (requireAdmin already ran)
router.post('/login', (req, res) => res.json({ ok: true }));

// ---------- Venues ----------

router.get(
  '/venues',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT v.*, (SELECT COUNT(*) FROM slots s WHERE s.venue_id = v.id AND s.is_active) AS slot_count
       FROM venues v ORDER BY v.created_at DESC, v.id DESC`,
    );
    res.json(rows.map(venueOut));
  }),
);

router.post(
  '/venues',
  asyncHandler(async (req, res) => {
    const v = parse(schemas.venue, req.body);
    const { rows } = await query(
      `INSERT INTO venues (name, sport, location, address, description, price_per_slot, image_url, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [v.name, v.sport, v.location, v.address, v.description, v.pricePerSlot, v.imageUrl, v.isActive],
    );
    res.status(201).json(venueOut(rows[0]));
  }),
);

router.put(
  '/venues/:id',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const v = parse(schemas.venue, req.body);
    const { rows } = await query(
      `UPDATE venues SET name=$1, sport=$2, location=$3, address=$4, description=$5,
              price_per_slot=$6, image_url=$7, is_active=$8, updated_at=NOW()
       WHERE id=$9 RETURNING *`,
      [v.name, v.sport, v.location, v.address, v.description, v.pricePerSlot, v.imageUrl, v.isActive, id],
    );
    if (!rows[0]) throw new HttpError(404, 'Venue not found');
    res.json(venueOut(rows[0]));
  }),
);

// ---------- Slots ----------

async function assertVenue(id) {
  const { rows } = await query('SELECT id FROM venues WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'Venue not found');
}

async function assertNoOverlap(venueId, startTime, endTime, ignoreSlotId = 0) {
  const { rows } = await query(
    `SELECT to_char(start_time,'HH24:MI') AS s, to_char(end_time,'HH24:MI') AS e FROM slots
     WHERE venue_id = $1 AND id <> $2 AND start_time < $4 AND end_time > $3 LIMIT 1`,
    [venueId, ignoreSlotId, startTime, endTime],
  );
  if (rows[0]) throw new HttpError(409, `Overlaps with existing slot ${rows[0].s}-${rows[0].e}`);
}

const toMinutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

router.get(
  '/venues/:id/slots',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    await assertVenue(id);
    const { rows } = await query('SELECT * FROM slots WHERE venue_id = $1 ORDER BY start_time', [id]);
    res.json(rows.map(slotOut));
  }),
);

// POST /api/admin/venues/:id/slots
//   single: { startTime, endTime }
//   bulk:   { from, to, durationMinutes }  -> generates back-to-back slots, skipping overlaps
router.post(
  '/venues/:id/slots',
  asyncHandler(async (req, res) => {
    const venueId = parse(schemas.id, req.params.id);
    await assertVenue(venueId);

    if (req.body?.from !== undefined) {
      const { from, to, durationMinutes } = parse(schemas.slotBulk, req.body);
      const created = [];
      const skipped = [];
      for (let m = toMinutes(from); m + durationMinutes <= toMinutes(to); m += durationMinutes) {
        const s = toTime(m);
        const e = toTime(m + durationMinutes);
        try {
          await assertNoOverlap(venueId, s, e);
          const { rows } = await query(
            'INSERT INTO slots (venue_id, start_time, end_time) VALUES ($1,$2,$3) RETURNING *',
            [venueId, s, e],
          );
          created.push(slotOut(rows[0]));
        } catch (err) {
          if (err instanceof HttpError) skipped.push(`${s}-${e}`);
          else throw err;
        }
      }
      return res.status(201).json({ created, skipped });
    }

    const { startTime, endTime } = parse(schemas.slot, req.body);
    await assertNoOverlap(venueId, startTime, endTime);
    const { rows } = await query(
      'INSERT INTO slots (venue_id, start_time, end_time) VALUES ($1,$2,$3) RETURNING *',
      [venueId, startTime, endTime],
    );
    res.status(201).json(slotOut(rows[0]));
  }),
);

// PATCH /api/admin/slots/:id  { startTime?, endTime?, isActive? }
router.patch(
  '/slots/:id',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const patch = parse(schemas.slotUpdate, req.body);
    const { rows } = await query('SELECT * FROM slots WHERE id = $1', [id]);
    const slot = rows[0];
    if (!slot) throw new HttpError(404, 'Slot not found');

    const startTime = patch.startTime ?? slot.start_time.slice(0, 5);
    const endTime = patch.endTime ?? slot.end_time.slice(0, 5);
    const isActive = patch.isActive ?? slot.is_active;
    if (endTime <= startTime) throw new HttpError(400, 'End time must be after start time');
    const timesChanged = startTime !== slot.start_time.slice(0, 5) || endTime !== slot.end_time.slice(0, 5);
    if (timesChanged) {
      await assertNoOverlap(slot.venue_id, startTime, endTime, id);
      // Moving a slot would silently change upcoming bookings' times, so block it.
      const { rows: upcoming } = await query(
        `SELECT 1 FROM bookings WHERE slot_id = $1 AND status = 'confirmed' AND booking_date >= $2 LIMIT 1`,
        [id, nowInTz().date],
      );
      if (upcoming[0]) {
        throw new HttpError(409, 'This slot has upcoming bookings. Add a new slot instead of changing its time.');
      }
    }

    const updated = await query(
      'UPDATE slots SET start_time=$1, end_time=$2, is_active=$3 WHERE id=$4 RETURNING *',
      [startTime, endTime, isActive, id],
    );
    res.json(slotOut(updated.rows[0]));
  }),
);

// DELETE /api/admin/slots/:id -> only when the slot has no booking history; otherwise disable it.
router.delete(
  '/slots/:id',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const used = await query('SELECT 1 FROM bookings WHERE slot_id = $1 LIMIT 1', [id]);
    if (used.rows[0]) {
      throw new HttpError(409, 'This slot has bookings. Disable it instead so booking history is kept.');
    }
    const { rowCount } = await query('DELETE FROM slots WHERE id = $1', [id]);
    if (!rowCount) throw new HttpError(404, 'Slot not found');
    res.status(204).end();
  }),
);

// ---------- Bookings ----------

// GET /api/admin/bookings?venueId=&date=&status=
router.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.venueId) {
      params.push(parse(schemas.id, req.query.venueId));
      where.push(`b.venue_id = $${params.length}`);
    }
    if (req.query.date) {
      params.push(parse(schemas.isoDate, req.query.date));
      where.push(`b.booking_date = $${params.length}`);
    }
    if (req.query.status) {
      params.push(String(req.query.status));
      where.push(`b.status = $${params.length}`);
    }
    const { rows } = await query(
      `${BOOKING_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY b.booking_date DESC, b.start_time DESC LIMIT 500`,
      params,
    );
    res.json(rows.map(bookingOut));
  }),
);

router.patch(
  '/bookings/:id/cancel',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const { rows } = await query('SELECT * FROM bookings WHERE id = $1', [id]);
    if (!rows[0]) throw new HttpError(404, 'Booking not found');
    assertCancellable(rows[0]);
    await query(`UPDATE bookings SET status='cancelled', cancelled_at=NOW() WHERE id=$1 AND status='confirmed'`, [id]);
    const updated = await query(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
    res.json(bookingOut(updated.rows[0]));
  }),
);

export default router;
