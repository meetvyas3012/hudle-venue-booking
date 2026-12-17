import { Router } from 'express';
import { query } from '../db/pool.js';
import { config } from '../config.js';
import { asyncHandler, HttpError, nowInTz, addDays, hasStarted } from '../utils.js';
import { parse, schemas } from '../validation.js';
import { venueOut } from '../serializers.js';

const router = Router();

// GET /api/venues?q=&sport=&location=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const where = ['is_active = TRUE'];
    const params = [];
    const { q, sport, location } = req.query;
    if (sport) {
      params.push(String(sport));
      where.push(`LOWER(sport) = LOWER($${params.length})`);
    }
    if (location) {
      params.push(`%${String(location)}%`);
      where.push(`location ILIKE $${params.length}`);
    }
    if (q) {
      params.push(`%${String(q)}%`);
      where.push(`(name ILIKE $${params.length} OR location ILIKE $${params.length} OR sport ILIKE $${params.length})`);
    }
    const { rows } = await query(
      `SELECT * FROM venues WHERE ${where.join(' AND ')} ORDER BY name`,
      params,
    );
    res.json(rows.map(venueOut));
  }),
);

// GET /api/venues/sports -> distinct sports, for the filter dropdown
router.get(
  '/sports',
  asyncHandler(async (req, res) => {
    const { rows } = await query('SELECT DISTINCT sport FROM venues WHERE is_active ORDER BY sport');
    res.json(rows.map((r) => r.sport));
  }),
);

// GET /api/venues/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const { rows } = await query('SELECT * FROM venues WHERE id = $1 AND is_active', [id]);
    if (!rows[0]) throw new HttpError(404, 'Venue not found');
    res.json({ ...venueOut(rows[0]), bookingWindowDays: config.maxAdvanceDays });
  }),
);

// GET /api/venues/:id/slots?date=YYYY-MM-DD -> every active slot with its status for that date
router.get(
  '/:id/slots',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const now = nowInTz();
    const date = req.query.date ? parse(schemas.isoDate, req.query.date) : now.date;

    const venue = await query('SELECT id FROM venues WHERE id = $1 AND is_active', [id]);
    if (!venue.rows[0]) throw new HttpError(404, 'Venue not found');

    const { rows } = await query(
      `SELECT s.id, s.start_time, s.end_time,
              EXISTS (SELECT 1 FROM bookings b
                      WHERE b.slot_id = s.id AND b.booking_date = $2 AND b.status = 'confirmed') AS booked
       FROM slots s
       WHERE s.venue_id = $1 AND s.is_active
       ORDER BY s.start_time`,
      [id, date],
    );

    const outOfWindow = date < now.date || date > addDays(now.date, config.maxAdvanceDays);
    res.json({
      date,
      slots: rows.map((r) => {
        let status = 'available';
        if (r.booked) status = 'booked';
        else if (outOfWindow || hasStarted(date, r.start_time, now)) status = 'unavailable';
        return { id: r.id, startTime: r.start_time.slice(0, 5), endTime: r.end_time.slice(0, 5), status };
      }),
    });
  }),
);

export default router;
