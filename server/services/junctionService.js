import { AppError } from '../middleware/errorHandler.js';
import { runTransaction } from '../db/database.js';
import { validateJunctionInput } from './validationService.js';
import { getNetworkById } from './networkService.js';

export function addJunctionToNetwork(db, networkId, junctionPayload) {
  const net = db.prepare('SELECT id FROM networks WHERE id = ?').get(networkId);
  if (!net) {
    throw new AppError(404, 'NETWORK_NOT_FOUND', `Traffic network "${networkId}" was not found.`);
  }

  const clean = validateJunctionInput(junctionPayload);
  const dup = db
    .prepare('SELECT id FROM junctions WHERE network_id = ? AND id = ?')
    .get(networkId, clean.id);
  if (dup) {
    throw new AppError(
      409,
      'DUPLICATE_JUNCTION_ID',
      `Junction "${clean.id}" already exists in network "${networkId}".`
    );
  }

  const maxOrder = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM junctions WHERE network_id = ?')
    .get(networkId);
  const now = new Date().toISOString();

  runTransaction(db, () => {
    db.prepare(
      'INSERT INTO junctions (network_id, id, label, lat, lng, x, y, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(networkId, clean.id, clean.label, clean.lat, clean.lng, clean.x, clean.y, (maxOrder?.m ?? -1) + 1);
    db.prepare('UPDATE networks SET updated_at = ? WHERE id = ?').run(now, networkId);
  });

  return getNetworkById(db, networkId);
}
