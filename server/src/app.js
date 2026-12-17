import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config.js';
import venues from './routes/venues.js';
import bookings from './routes/bookings.js';
import admin from './routes/admin.js';
import { errorHandler, notFound } from './middleware/errors.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/venues', venues);
  app.use('/api/bookings', bookings);
  app.use('/api/admin', admin);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
