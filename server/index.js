import { loadConfig } from './config.js';
import { initializeDatabase } from './db/database.js';
import { createApp } from './app.js';

const config = loadConfig();
const db = initializeDatabase(config.dbPath);
const app = createApp(db, config);

const server = app.listen(config.port, config.host, () => {
  console.log(
    `[Digital Dynamos API] Listening on http://${config.host}:${config.port} (SQLite: ${config.dbPath})`
  );
});

function shutdown() {
  server.close(() => {
    try {
      db.close();
    } catch {
      // Ignore close error
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
