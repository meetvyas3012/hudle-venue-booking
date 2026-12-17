import { Router } from 'express';
import { query, withTransaction } from '../db/pool.js';
import { config } from '../config.js';
import { asyncHandler, HttpError, nowInTz, addDays, hasStarted } from '../utils.js';
import { parse, schemas } from '../validation.js';
import { bookingOut, BOOKING_SELECT } from '../serializers.js';

const router = Router();

/** Shared rule: a confirmed booking can be cancelled only before its slot starts. */
export function assertCancellable(booking) {
  if (booking.status !== 'confirmed') throw new HttpError(409, 'Booking is already cancelled');
  if (hasStarted(booking.booking_date, booking.start_time)) {
    throw new HttpError(409, 'Only upcoming bookings can be cancelled');
  }
}

// POST /api/bookings
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = parse(schemas.booking, req.body);
    const now = nowInTz();
    if (input.date < now.date || input.date > addDays(now.date, config.maxAdvanceDays)) {
      throw new HttpError(400, `Bookings can be made from today up to ${config.maxAdvanceDays} days ahead`);
    }

    const { rows } = await query(
      `SELECT s.*, v.price_per_slot FROM slots s JOIN venues v ON v.id = s.venue_id
       WHERE s.id = $1 AND s.venue_id = $2 AND s.is_active AND v.is_active`,
      [input.slotId, input.venueId],
    );
    const slot = rows[0];
    if (!slot) throw new HttpError(404, 'Slot not found for this venue');
    if (hasStarted(input.date, slot.start_time, now)) throw new HttpError(400, 'This slot has already started');

    try {
      const booking = await withTransaction(async (client) => {
        const inserted = await client.query(
          `INSERT INTO bookings (venue_id, slot_id, booking_date, start_time, end_time,
                                 customer_name, customer_email, customer_phone, amount)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
          [input.venueId, input.slotId, input.date, slot.start_time, slot.end_time,
            input.name, input.email, input.phone, slot.price_per_slot],
        );
        const full = await client.query(`${BOOKING_SELECT} WHERE b.id = $1`, [inserted.rows[0].id]);
        return full.rows[0];
      });
      res.status(201).json(bookingOut(booking));
    } catch (err) {
      // Unique partial index violation => someone else holds this slot for this date.
      if (err.code === '23505') throw new HttpError(409, 'Sorry, this slot was just booked by someone else');
      throw err;
    }
  }),
);

// GET /api/bookings?email=  -> "My bookings" (identified by the email used while booking)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const email = parse(schemas.email, req.query.email);
    const { rows } = await query(
      `${BOOKING_SELECT} WHERE LOWER(b.customer_email) = $1
       ORDER BY b.booking_date DESC, b.start_time DESC`,
      [email],
    );
    const now = nowInTz();
    res.json(
      // No login on this endpoint, so leave out the phone number (admins still see it).
      rows.map((r) => ({
        ...bookingOut(r),
        customerPhone: undefined,
        isUpcoming: r.status === 'confirmed' && !hasStarted(r.booking_date, r.start_time, now),
      })),
    );
  }),
);

// PATCH /api/bookings/:id/cancel  { email }  -> the email must match the booking
router.patch(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const id = parse(schemas.id, req.params.id);
    const email = parse(schemas.email, req.body?.email);
    const { rows } = await query('SELECT * FROM bookings WHERE id = $1', [id]);
    const booking = rows[0];
    if (!booking || booking.customer_email.toLowerCase() !== email) throw new HttpError(404, 'Booking not found');
    assertCancellable(booking);

    await query(`UPDATE bookings SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1 AND status = 'confirmed'`, [id]);
    const updated = await query(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
    res.json(bookingOut(updated.rows[0]));
  }),
);

export default router;
