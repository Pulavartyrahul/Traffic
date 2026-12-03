import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BENGALURU_SCENARIOS, buildNetworkFromScenario } from '../../src/engine/bengaluruData.js';

export function runTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction already closed
    }
    throw err;
  }
}

export function initializeDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS networks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      scenario_key TEXT NOT NULL DEFAULT 'custom',
      dataset_key TEXT NOT NULL DEFAULT 'peak',
      description TEXT NOT NULL DEFAULT '',
      is_scenario INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS junctions (
      pk INTEGER PRIMARY KEY AUTOINCREMENT,
      network_id TEXT NOT NULL,
      id TEXT NOT NULL,
      label TEXT NOT NULL,
      lat REAL,
      lng REAL,
      x REAL,
      y REAL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE(network_id, id),
      FOREIGN KEY(network_id) REFERENCES networks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roads (
      pk INTEGER PRIMARY KEY AUTOINCREMENT,
      network_id TEXT NOT NULL,
      id TEXT NOT NULL,
      from_junction TEXT NOT NULL,
      to_junction TEXT NOT NULL,
      is_known INTEGER NOT NULL,
      flow REAL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE(network_id, id),
      FOREIGN KEY(network_id) REFERENCES networks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS calculation_history (
      id TEXT PRIMARY KEY,
      network_id TEXT,
      network_name TEXT NOT NULL,
      scenario_key TEXT,
      junction_count INTEGER NOT NULL,
      road_count INTEGER NOT NULL,
      known_count INTEGER NOT NULL,
      unknown_count INTEGER NOT NULL,
      classification TEXT NOT NULL,
      is_physically_valid INTEGER NOT NULL,
      all_verified INTEGER NOT NULL,
      summary TEXT NOT NULL,
      input_snapshot_json TEXT NOT NULL,
      equations_json TEXT NOT NULL,
      result_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(network_id) REFERENCES networks(id) ON DELETE SET NULL
    );
  `);

  seedDefaultScenarios(db);
  return db;
}

function seedDefaultScenarios(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM networks').get();
  if (countRow && countRow.cnt > 0) return;

  const insertNetwork = db.prepare(`
    INSERT INTO networks (id, name, scenario_key, dataset_key, description, is_scenario, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `);
  const insertJunction = db.prepare(`
    INSERT INTO junctions (network_id, id, label, lat, lng, x, y, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertRoad = db.prepare(`
    INSERT INTO roads (network_id, id, from_junction, to_junction, is_known, flow, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date().toISOString();

  runTransaction(db, () => {
    for (const sc of BENGALURU_SCENARIOS) {
      const built = buildNetworkFromScenario(sc.key, 'peak');
      const netId = `scenario-${sc.key}`;
      insertNetwork.run(
        netId,
        built.networkName,
        sc.key,
        'peak',
        sc.corridorSummary,
        now,
        now
      );

      built.junctions.forEach((j, idx) => {
        insertJunction.run(
          netId,
          j.id,
          j.label || j.id,
          j.lat ?? null,
          j.lng ?? null,
          j.x ?? null,
          j.y ?? null,
          idx
        );
      });

      built.roads.forEach((r, idx) => {
        insertRoad.run(
          netId,
          r.id,
          r.from,
          r.to,
          r.isKnown ? 1 : 0,
          r.isKnown ? Number(r.flow) : null,
          idx
        );
      });
    }
  });
}
