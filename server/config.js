import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

export function loadConfig(overrides = {}) {
  const port = Number(overrides.port ?? process.env.PORT ?? 3001);
  const host = String(overrides.host ?? process.env.HOST ?? '127.0.0.1');
  const rawDbPath = overrides.dbPath ?? process.env.DB_PATH ?? path.join(projectRoot, 'data', 'traffic_solver.sqlite');
  const dbPath =
    rawDbPath === ':memory:'
      ? ':memory:'
      : path.isAbsolute(rawDbPath)
      ? rawDbPath
      : path.resolve(projectRoot, rawDbPath);

  return {
    port: Number.isFinite(port) && port > 0 ? port : 3001,
    host,
    dbPath,
    jsonLimit: String(overrides.jsonLimit ?? process.env.JSON_LIMIT ?? '256kb'),
    corsOrigin: String(overrides.corsOrigin ?? process.env.CORS_ORIGIN ?? '*'),
    isProduction: process.env.NODE_ENV === 'production',
    distDir: path.join(projectRoot, 'dist'),
  };
}
