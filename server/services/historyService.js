import crypto from 'node:crypto';
import { AppError } from '../middleware/errorHandler.js';
import { buildResultsSummaryText } from '../../src/engine/storage.js';

function hydrateHistoryRow(row, includeSnapshots = false) {
  if (!row) return null;
  const base = {
    id: row.id,
    networkId: row.network_id,
    timestamp: row.created_at,
    networkName: row.network_name,
    scenarioKey: row.scenario_key,
    junctionCount: row.junction_count,
    roadCount: row.road_count,
    knownCount: row.known_count,
    unknownCount: row.unknown_count,
    classification: row.classification,
    isPhysicallyValid: Boolean(row.is_physically_valid),
    allVerified: Boolean(row.all_verified),
    summary: row.summary,
  };

  if (includeSnapshots) {
    base.networkSnapshot = JSON.parse(row.input_snapshot_json);
    base.equations = JSON.parse(row.equations_json);
    base.resultSnapshot = JSON.parse(row.result_json);
  }
  return base;
}

export function listHistory(db) {
  const rows = db
    .prepare(
      `SELECT id, network_id, network_name, scenario_key,
              junction_count, road_count, known_count, unknown_count,
              classification, is_physically_valid, all_verified, summary, created_at
       FROM calculation_history
       ORDER BY created_at DESC
       LIMIT 100`
    )
    .all();
  return rows.map((row) => hydrateHistoryRow(row, false));
}

export function getHistoryById(db, id) {
  const row = db.prepare('SELECT * FROM calculation_history WHERE id = ?').get(id);
  if (!row) {
    throw new AppError(404, 'HISTORY_NOT_FOUND', `History record "${id}" was not found.`);
  }
  return hydrateHistoryRow(row, true);
}

export function saveHistoryEntry(db, network, result, networkId = null) {
  const id = `hist_${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = result?.solvedAt || new Date().toISOString();
  const networkName = (network.networkName || 'Custom Bengaluru Network').trim();
  const junctions = network.junctions || [];
  const roads = network.roads || [];
  const knownCount = roads.filter((r) => r.isKnown).length;
  const unknownCount = roads.filter((r) => !r.isKnown).length;
  const sol = result?.solution;
  const classification = sol?.classification || 'INVALID';
  const isPhysicallyValid = sol?.isPhysicallyValid ? 1 : 0;
  const allVerified = result?.verification?.allVerified ? 1 : 0;
  const summary = buildResultsSummaryText(result);

  let validNetworkId = null;
  if (networkId) {
    const exists = db.prepare('SELECT id FROM networks WHERE id = ?').get(networkId);
    if (exists) validNetworkId = networkId;
  }

  db.prepare(
    `INSERT INTO calculation_history (
      id, network_id, network_name, scenario_key,
      junction_count, road_count, known_count, unknown_count,
      classification, is_physically_valid, all_verified, summary,
      input_snapshot_json, equations_json, result_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    validNetworkId,
    networkName,
    network.scenarioKey || 'custom',
    junctions.length,
    roads.length,
    knownCount,
    unknownCount,
    classification,
    isPhysicallyValid,
    allVerified,
    summary,
    JSON.stringify(network),
    JSON.stringify(result?.equations || []),
    JSON.stringify(result),
    createdAt
  );

  return getHistoryById(db, id);
}

export function deleteHistoryById(db, id) {
  const row = db.prepare('SELECT id FROM calculation_history WHERE id = ?').get(id);
  if (!row) {
    throw new AppError(404, 'HISTORY_NOT_FOUND', `History record "${id}" was not found.`);
  }
  db.prepare('DELETE FROM calculation_history WHERE id = ?').run(id);
  return { deletedId: id };
}

export function clearHistory(db) {
  db.prepare('DELETE FROM calculation_history').run();
  return { cleared: true };
}
