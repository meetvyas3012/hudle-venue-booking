import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { seed } from '../src/db/seed.js';
import { addDays, nowInTz } from '../src/utils.js';

const app = createApp();
const ADMIN = { 'x-admin-key': 'test-admin-key' };
const tomorrow = addDays(nowInTz().date, 1);
const yesterday = addDays(nowInTz().date, -1);

const customer = { name: 'Asha Rao', email: 'asha@example.com', phone: '9876543210' };
const book = (overrides = {}) =>
  request(app)
    .post('/api/bookings')
    .send({ venueId: 1, slotId: 1, date: tomorrow, ...customer, ...overrides });

beforeEach(async () => {
  await seed({ reset: true });
});

afterAll(async () => {
  await pool.end();
});

describe('venue discovery', () => {
  it('lists venues with name, sport, location and price', async () => {
    const res = await request(app).get('/api/venues').expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toMatchObject({
      name: expect.any(String),
      sport: expect.any(String),
      location: expect.any(String),
      pricePerSlot: expect.any(Number),
    });
  });

  it('filters by sport and search text', async () => {
    const bySport = await request(app).get('/api/venues?sport=football').expect(200);
    expect(bySport.body.every((v) => v.sport === 'Football')).toBe(true);
    const bySearch = await request(app).get('/api/venues?q=pune').expect(200);
    expect(bySearch.body.map((v) => v.name)).toEqual(['Hoops Central']);
  });

  it('returns 404 for an unknown venue', async () => {
    await request(app).get('/api/venues/9999').expect(404);
  });
});

describe('slot availability', () => {
  it('shows slots for a date and marks booked ones', async () => {
    await book().expect(201);
    const res = await request(app).get(`/api/venues/1/slots?date=${tomorrow}`).expect(200);
    const slot1 = res.body.slots.find((s) => s.id === 1);
    expect(slot1.status).toBe('booked');
    expect(res.body.slots.filter((s) => s.status === 'available').length).toBe(res.body.slots.length - 1);
  });

  it('marks slots in the past as unavailable', async () => {
    const res = await request(app).get(`/api/venues/1/slots?date=${yesterday}`).expect(200);
    expect(res.body.slots.every((s) => s.status === 'unavailable')).toBe(true);
  });

  it('rejects malformed dates', async () => {
    await request(app).get('/api/venues/1/slots?date=2026-13-45').expect(400);
  });
});

describe('booking', () => {
  it('creates a booking with the venue price', async () => {
    const res = await book().expect(201);
    expect(res.body).toMatchObject({ status: 'confirmed', date: tomorrow, amount: 600, startTime: '06:00' });
  });

  it('prevents double booking of the same slot and date', async () => {
    await book().expect(201);
    const res = await book({ email: 'someone@else.com' }).expect(409);
    expect(res.body.error).toMatch(/already|just booked/i);
  });

  it('prevents double booking under concurrent requests', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) => book({ email: `p${i}@x.com` })));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
  });

  it('allows the same slot on a different date', async () => {
    await book().expect(201);
    await book({ date: addDays(tomorrow, 1) }).expect(201);
  });

  it('validates customer details', async () => {
    const res = await book({ email: 'nope', phone: '12' }).expect(400);
    expect(res.body.details).toHaveProperty('email');
    expect(res.body.details).toHaveProperty('phone');
  });

  it('rejects past dates and slots from another venue', async () => {
    await book({ date: yesterday }).expect(400);
    await book({ venueId: 2 }).expect(404);
  });
});

describe('my bookings and cancellation', () => {
  it('lists bookings by email and cancels an upcoming one, freeing the slot', async () => {
    const { body: booking } = await book().expect(201);

    const mine = await request(app).get('/api/bookings?email=ASHA@example.com').expect(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].isUpcoming).toBe(true);
    expect(mine.body[0]).not.toHaveProperty('customerPhone');

    const cancelled = await request(app)
      .patch(`/api/bookings/${booking.id}/cancel`)
      .send({ email: customer.email })
      .expect(200);
    expect(cancelled.body.status).toBe('cancelled');

    // cancelling twice is rejected, and the slot is bookable again
    await request(app).patch(`/api/bookings/${booking.id}/cancel`).send({ email: customer.email }).expect(409);
    await book({ email: 'next@x.com' }).expect(201);
  });

  it('does not let a different email cancel the booking', async () => {
    const { body: booking } = await book().expect(201);
    await request(app).patch(`/api/bookings/${booking.id}/cancel`).send({ email: 'hacker@x.com' }).expect(404);
  });

  it('does not cancel a booking that has already started', async () => {
    const { body: booking } = await book().expect(201);
    await pool.query('UPDATE bookings SET booking_date = $1 WHERE id = $2', [yesterday, booking.id]);
    await request(app).patch(`/api/bookings/${booking.id}/cancel`).send({ email: customer.email }).expect(409);
  });
});

describe('admin', () => {
  const venue = { name: 'New Court', sport: 'Squash', location: 'Indiranagar, Bengaluru', pricePerSlot: 500 };

  it('requires the admin key', async () => {
    await request(app).get('/api/admin/venues').expect(401);
    await request(app).get('/api/admin/venues').set({ 'x-admin-key': 'wrong' }).expect(401);
  });

  it('creates and edits a venue', async () => {
    const created = await request(app).post('/api/admin/venues').set(ADMIN).send(venue).expect(201);
    const updated = await request(app)
      .put(`/api/admin/venues/${created.body.id}`)
      .set(ADMIN)
      .send({ ...venue, pricePerSlot: 650, isActive: false })
      .expect(200);
    expect(updated.body).toMatchObject({ pricePerSlot: 650, isActive: false });
    // inactive venues disappear from public listing
    const list = await request(app).get('/api/venues');
    expect(list.body.find((v) => v.id === created.body.id)).toBeUndefined();
  });

  it('manages slots and rejects overlaps', async () => {
    const { body: v } = await request(app).post('/api/admin/venues').set(ADMIN).send(venue).expect(201);
    const slot = await request(app)
      .post(`/api/admin/venues/${v.id}/slots`)
      .set(ADMIN)
      .send({ startTime: '10:00', endTime: '11:00' })
      .expect(201);
    await request(app)
      .post(`/api/admin/venues/${v.id}/slots`)
      .set(ADMIN)
      .send({ startTime: '10:30', endTime: '11:30' })
      .expect(409);

    const bulk = await request(app)
      .post(`/api/admin/venues/${v.id}/slots`)
      .set(ADMIN)
      .send({ from: '09:00', to: '13:00', durationMinutes: 60 })
      .expect(201);
    expect(bulk.body.created.map((s) => s.startTime)).toEqual(['09:00', '11:00', '12:00']);
    expect(bulk.body.skipped).toEqual(['10:00-11:00']);

    await request(app).patch(`/api/admin/slots/${slot.body.id}`).set(ADMIN).send({ isActive: false }).expect(200);
    const pub = await request(app).get(`/api/venues/${v.id}/slots?date=${tomorrow}`);
    expect(pub.body.slots.map((s) => s.startTime)).toEqual(['09:00', '11:00', '12:00']);

    await request(app).delete(`/api/admin/slots/${slot.body.id}`).set(ADMIN).expect(204);
  });

  it('refuses to delete or move a slot that has bookings', async () => {
    await book().expect(201);
    await request(app).delete('/api/admin/slots/1').set(ADMIN).expect(409);
    await request(app).patch('/api/admin/slots/1').set(ADMIN).send({ startTime: '05:00', endTime: '06:00' }).expect(409);
    // disabling is still allowed
    await request(app).patch('/api/admin/slots/1').set(ADMIN).send({ isActive: false }).expect(200);
  });

  it('views and filters bookings, and can cancel one', async () => {
    const { body: b } = await book().expect(201);
    const all = await request(app).get(`/api/admin/bookings?date=${tomorrow}`).set(ADMIN).expect(200);
    expect(all.body).toHaveLength(1);
    expect(all.body[0]).toMatchObject({ customerName: 'Asha Rao', venueName: 'Smash Arena' });
    await request(app).patch(`/api/admin/bookings/${b.id}/cancel`).set(ADMIN).expect(200);
    const confirmed = await request(app).get('/api/admin/bookings?status=confirmed').set(ADMIN).expect(200);
    expect(confirmed.body).toHaveLength(0);
  });
});
