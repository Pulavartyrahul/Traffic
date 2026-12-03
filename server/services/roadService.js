import { AppError } from '../middleware/errorHandler.js';
import { runTransaction } from '../db/database.js';
import { EXTERNAL_NODE } from '../../src/engine/trafficSolver.js';
import { validateRoadInput } from './validationService.js';
import { getNetworkById } from './networkService.js';

export function addRoadToNetwork(db, networkId, roadPayload) {
  const net = db.prepare('SELECT id FROM networks WHERE id = ?').get(networkId);
  if (!net) {
    throw new AppError(404, 'NETWORK_NOT_FOUND', `Traffic network "${networkId}" was not found.`);
  }

  const clean = validateRoadInput(roadPayload);
  const dup = db
    .prepare('SELECT id FROM roads WHERE network_id = ? AND id = ?')
    .get(networkId, clean.id);
  if (dup) {
    throw new AppError(
      409,
      'DUPLICATE_ROAD_ID',
      `Road "${clean.id}" already exists in network "${networkId}".`
    );
  }

  if (clean.from !== EXTERNAL_NODE) {
    const fromRow = db
      .prepare('SELECT id FROM junctions WHERE network_id = ? AND id = ?')
      .get(networkId, clean.from);
    if (!fromRow) {
      throw new AppError(400, 'MISSING_JUNCTION_REF', `Origin junction "${clean.from}" not found.`);
    }
  }

  if (clean.to !== EXTERNAL_NODE) {
    const toRow = db
      .prepare('SELECT id FROM junctions WHERE network_id = ? AND id = ?')
      .get(networkId, clean.to);
    if (!toRow) {
      throw new AppError(400, 'MISSING_JUNCTION_REF', `Destination junction "${clean.to}" not found.`);
    }
  }

  const maxOrder = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM roads WHERE network_id = ?')
    .get(networkId);
  const now = new Date().toISOString();

  runTransaction(db, () => {
    db.prepare(
      'INSERT INTO roads (network_id, id, from_junction, to_junction, is_known, flow, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(networkId, clean.id, clean.from, clean.to, clean.isKnown ? 1 : 0, clean.flow, (maxOrder?.m ?? -1) + 1);
    db.prepare('UPDATE networks SET updated_at = ? WHERE id = ?').run(now, networkId);
  });

  return getNetworkById(db, networkId);
}
