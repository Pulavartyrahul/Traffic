import crypto from 'node:crypto';
import { AppError } from '../middleware/errorHandler.js';
import { runTransaction } from '../db/database.js';
import { validateNetworkPayload } from './validationService.js';

function hydrateNetwork(db, row) {
  if (!row) return null;
  const junctions = db
    .prepare(
      'SELECT id, label, lat, lng, x, y FROM junctions WHERE network_id = ? ORDER BY sort_order ASC, pk ASC'
    )
    .all(row.id);

  const roadRows = db
    .prepare(
      'SELECT id, from_junction, to_junction, is_known, flow FROM roads WHERE network_id = ? ORDER BY sort_order ASC, pk ASC'
    )
    .all(row.id);

  const roads = roadRows.map((r) => ({
    id: r.id,
    from: r.from_junction,
    to: r.to_junction,
    isKnown: Boolean(r.is_known),
    flow: r.is_known ? r.flow : null,
  }));

  return {
    id: row.id,
    networkName: row.name,
    scenarioKey: row.scenario_key,
    datasetKey: row.dataset_key,
    description: row.description,
    isScenario: Boolean(row.is_scenario),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    junctions,
    roads,
  };
}

export function listNetworks(db) {
  const rows = db
    .prepare(
      `SELECT n.*,
        (SELECT COUNT(*) FROM junctions j WHERE j.network_id = n.id) AS junction_count,
        (SELECT COUNT(*) FROM roads r WHERE r.network_id = n.id) AS road_count
       FROM networks n
       ORDER BY n.is_scenario DESC, n.updated_at DESC`
    )
    .all();

  return rows.map((row) => ({
    id: row.id,
    networkName: row.name,
    scenarioKey: row.scenario_key,
    datasetKey: row.dataset_key,
    description: row.description,
    isScenario: Boolean(row.is_scenario),
    junctionCount: row.junction_count,
    roadCount: row.road_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function getNetworkById(db, id) {
  const row = db.prepare('SELECT * FROM networks WHERE id = ?').get(id);
  if (!row) {
    throw new AppError(404, 'NETWORK_NOT_FOUND', `Traffic network "${id}" was not found.`);
  }
  return hydrateNetwork(db, row);
}

export function createNetwork(db, payload) {
  const clean = validateNetworkPayload(payload);
  const id = `net_${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  runTransaction(db, () => {
    db.prepare(
      `INSERT INTO networks (id, name, scenario_key, dataset_key, description, is_scenario, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(id, clean.networkName, clean.scenarioKey, clean.datasetKey, clean.description, now, now);

    const insertJunction = db.prepare(
      'INSERT INTO junctions (network_id, id, label, lat, lng, x, y, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    clean.junctions.forEach((j, idx) => {
      insertJunction.run(id, j.id, j.label, j.lat, j.lng, j.x, j.y, idx);
    });

    const insertRoad = db.prepare(
      'INSERT INTO roads (network_id, id, from_junction, to_junction, is_known, flow, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    clean.roads.forEach((r, idx) => {
      insertRoad.run(id, r.id, r.from, r.to, r.isKnown ? 1 : 0, r.flow, idx);
    });
  });

  return getNetworkById(db, id);
}

export function updateNetwork(db, id, payload) {
  const existing = db.prepare('SELECT id FROM networks WHERE id = ?').get(id);
  if (!existing) {
    throw new AppError(404, 'NETWORK_NOT_FOUND', `Traffic network "${id}" was not found.`);
  }

  const clean = validateNetworkPayload(payload);
  const now = new Date().toISOString();

  runTransaction(db, () => {
    db.prepare(
      `UPDATE networks SET name = ?, scenario_key = ?, dataset_key = ?, description = ?, updated_at = ? WHERE id = ?`
    ).run(clean.networkName, clean.scenarioKey, clean.datasetKey, clean.description, now, id);

    db.prepare('DELETE FROM roads WHERE network_id = ?').run(id);
    db.prepare('DELETE FROM junctions WHERE network_id = ?').run(id);

    const insertJunction = db.prepare(
      'INSERT INTO junctions (network_id, id, label, lat, lng, x, y, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    clean.junctions.forEach((j, idx) => {
      insertJunction.run(id, j.id, j.label, j.lat, j.lng, j.x, j.y, idx);
    });

    const insertRoad = db.prepare(
      'INSERT INTO roads (network_id, id, from_junction, to_junction, is_known, flow, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    clean.roads.forEach((r, idx) => {
      insertRoad.run(id, r.id, r.from, r.to, r.isKnown ? 1 : 0, r.flow, idx);
    });
  });

  return getNetworkById(db, id);
}

export function deleteNetwork(db, id) {
  const existing = db.prepare('SELECT id, is_scenario FROM networks WHERE id = ?').get(id);
  if (!existing) {
    throw new AppError(404, 'NETWORK_NOT_FOUND', `Traffic network "${id}" was not found.`);
  }
  db.prepare('DELETE FROM networks WHERE id = ?').run(id);
  return { deletedId: id };
}
