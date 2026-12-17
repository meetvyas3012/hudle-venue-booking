import { createApp } from './app.js';
import { config } from './config.js';
import { migrate } from './db/migrate.js';
import { query } from './db/pool.js';
import { seed } from './db/seed.js';

await migrate(); // schema is idempotent, so the API is always ready to serve

// Docker / first-run convenience: load demo venues into an empty database.
if (process.env.SEED_IF_EMPTY === 'true') {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM venues');
  if (rows[0].n === 0) {
    await seed({ reset: false });
    console.log('Seeded demo venues into empty database');
  }
}

createApp().listen(config.port, () => {
  console.log(`Hudle API listening on http://localhost:${config.port}`);
});
