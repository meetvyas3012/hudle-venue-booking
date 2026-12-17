import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';
import { migrate } from './migrate.js';

const VENUES = [
  {
    name: 'Smash Arena',
    sport: 'Badminton',
    location: 'Koramangala, Bengaluru',
    address: '80 Feet Rd, 4th Block',
    description: 'Four wooden-floor synthetic courts with pro lighting. Rackets available on rent.',
    price: 600,
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&q=70',
    hours: [6, 7, 8, 9, 17, 18, 19, 20, 21],
  },
  {
    name: 'Kick Off Turf',
    sport: 'Football',
    location: 'Andheri West, Mumbai',
    address: 'Lokhandwala Complex',
    description: '5-a-side FIFA-grade artificial turf with floodlights and changing rooms.',
    price: 1800,
    image: 'https://images.unsplash.com/photo-1575361204480-aadea25e6e68?w=800&q=70',
    hours: [6, 7, 8, 18, 19, 20, 21, 22],
  },
  {
    name: 'Baseline Tennis Club',
    sport: 'Tennis',
    location: 'Vasant Kunj, New Delhi',
    address: 'Sector C, Pocket 2',
    description: 'Two hard courts and one clay court. Coaching on request.',
    price: 900,
    image: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?w=800&q=70',
    hours: [6, 7, 8, 9, 16, 17, 18, 19],
  },
  {
    name: 'Box Cricket Hub',
    sport: 'Cricket',
    location: 'Gachibowli, Hyderabad',
    address: 'Opp. DLF Cyber City',
    description: 'Netted box-cricket arena with bowling machine and scoreboard.',
    price: 1500,
    image: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?w=800&q=70',
    hours: [7, 8, 9, 10, 18, 19, 20, 21, 22],
  },
  {
    name: 'Hoops Central',
    sport: 'Basketball',
    location: 'Baner, Pune',
    address: 'Baner-Pashan Link Rd',
    description: 'Full-size indoor court with maple flooring and electronic scoreboard.',
    price: 1200,
    image: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800&q=70',
    hours: [6, 7, 17, 18, 19, 20],
  },
  {
    name: 'Spin Point',
    sport: 'Table Tennis',
    location: 'Salt Lake, Kolkata',
    address: 'Sector V',
    description: 'Six ITTF-approved tables, air-conditioned hall.',
    price: 300,
    image: 'https://images.unsplash.com/photo-1609710228159-0fa9bd7c0827?w=800&q=70',
    hours: [8, 9, 10, 11, 16, 17, 18, 19, 20],
  },
];

const pad = (h) => `${String(h).padStart(2, '0')}:00`;

export async function seed({ reset = true } = {}) {
  await migrate();
  if (reset) await pool.query('TRUNCATE bookings, slots, venues RESTART IDENTITY CASCADE');
  for (const v of VENUES) {
    const { rows } = await pool.query(
      `INSERT INTO venues (name, sport, location, address, description, price_per_slot, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [v.name, v.sport, v.location, v.address, v.description, v.price, v.image],
    );
    for (const h of v.hours) {
      await pool.query('INSERT INTO slots (venue_id, start_time, end_time) VALUES ($1,$2,$3)', [
        rows[0].id,
        pad(h),
        pad(h + 1),
      ]);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed()
    .then(() => console.log(`✔ Seeded ${VENUES.length} venues with slots`))
    .catch((err) => {
      console.error('✖ Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
