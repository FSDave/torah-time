import { createApp } from './app.js';
import { config } from './config.js';
import { closeDb } from './db/index.js';
import { purgeExpiredCache } from './services/sefaria.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`\n  📜 Torah Time API listening on http://localhost:${config.port}  (${config.env})\n`);
});

// Housekeeping: drop expired cache entries every 6 hours
const purgeTimer = setInterval(() => purgeExpiredCache(), 6 * 3600 * 1000);
purgeTimer.unref();

function shutdown(signal) {
  console.log(`\n${signal} received — shutting down…`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
