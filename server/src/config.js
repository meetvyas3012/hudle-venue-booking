import 'dotenv/config';
import path from 'node:path';

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl:
    process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/hudle',
  // Shared secret for the admin panel. Sent by the client in the `x-admin-key` header.
  adminKey: process.env.ADMIN_KEY || 'admin123',
  // Venue time zone: decides whether a slot is in the past / upcoming.
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  // How many days ahead a user may book.
  maxAdvanceDays: Number(process.env.MAX_ADVANCE_DAYS) || 30,
  // Optional: path to the built client (client/dist) to serve the frontend from the API.
  clientDist: process.env.CLIENT_DIST ? path.resolve(process.env.CLIENT_DIST) : '',
  // Set DATABASE_SSL=true for hosted Postgres that requires SSL (e.g. external Render/Neon URLs).
  databaseSsl: process.env.DATABASE_SSL === 'true',
};
