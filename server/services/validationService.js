import { AppError } from '../middleware/errorHandler.js';
import { EXTERNAL_NODE, validateNetwork } from '../../src/engine/trafficSolver.js';

export function sanitizeText(value, maxLen = 120) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function validateJunctionInput(junction) {
  if (!junction || typeof junction !== 'object') {
    throw new AppError(400, 'INVALID_JUNCTION', 'Junction payload must be an object.');
  }
  const id = sanitizeText(junction.id, 32);
  if (!id) {
    throw new AppError(400, 'INVALID_JUNCTION_ID', 'Junction ID must be a non-empty string.');
  }
  if (id.toUpperCase() === EXTERNAL_NODE) {
    throw new AppError(400, 'RESERVED_JUNCTION_ID', `"${EXTERNAL_NODE}" is reserved.`);
  }
  const label = sanitizeText(junction.label ?? id, 80) || id;
  const lat = junction.lat === null || junction.lat === undefined ? null : Number(junction.lat);
  const lng = junction.lng === null || junction.lng === undefined ? null : Number(junction.lng);
  const x = junction.x === null || junction.x === undefined ? null : Number(junction.x);
  const y = junction.y === null || junction.y === undefined ? null : Number(junction.y);

  if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) {
    throw new AppError(400, 'INVALID_COORDS', `Junction "${id}" has invalid latitude.`);
  }
  if (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) {
    throw new AppError(400, 'INVALID_COORDS', `Junction "${id}" has invalid longitude.`);
  }

  return {
    id,
    label,
    lat,
    lng,
    x: x !== null && Number.isFinite(x) ? x : null,
    y: y !== null && Number.isFinite(y) ? y : null,
  };
}

export function validateRoadInput(road) {
  if (!road || typeof road !== 'object') {
    throw new AppError(400, 'INVALID_ROAD', 'Road payload must be an object.');
  }
  const id = sanitizeText(road.id, 32);
  if (!id) {
    throw new AppError(400, 'INVALID_ROAD_ID', 'Road ID must be a non-empty string.');
  }
  const from = sanitizeText(road.from, 32);
  const to = sanitizeText(road.to, 32);
  if (!from || !to) {
    throw new AppError(400, 'INVALID_ROAD_ENDPOINTS', `Road "${id}" requires origin and destination.`);
  }
  if (from === EXTERNAL_NODE && to === EXTERNAL_NODE) {
    throw new AppError(400, 'INVALID_ROAD_ENDPOINTS', `Road "${id}" cannot be External -> External.`);
  }
  if (from === to) {
    throw new AppError(400, 'INVALID_SELF_LOOP', `Road "${id}" cannot connect "${from}" to itself.`);
  }

  const isKnown = Boolean(road.isKnown);
  let flow = null;
  if (isKnown) {
    if (road.flow === '' || road.flow === null || road.flow === undefined) {
      throw new AppError(400, 'MISSING_FLOW', `Known road "${id}" requires a numeric flow.`);
    }
    const parsed = Number(road.flow);
    if (!Number.isFinite(parsed)) {
      throw new AppError(400, 'INVALID_FLOW', `Road "${id}" flow must be a finite number.`);
    }
    if (parsed < 0) {
      throw new AppError(400, 'NEGATIVE_FLOW', `Road "${id}" cannot have negative flow (${parsed}).`);
    }
    flow = parsed;
  }

  return { id, from, to, isKnown, flow };
}

export function validateNetworkPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new AppError(400, 'INVALID_PAYLOAD', 'Network request body must be a JSON object.');
  }
  const name = sanitizeText(payload.networkName ?? payload.name, 120) || 'Custom Bengaluru Network';
  const scenarioKey = sanitizeText(payload.scenarioKey, 40) || 'custom';
  const datasetKey = sanitizeText(payload.datasetKey, 20) || 'peak';
  const description = sanitizeText(payload.description, 300);

  if (!Array.isArray(payload.junctions) || !Array.isArray(payload.roads)) {
    throw new AppError(400, 'INVALID_NETWORK_STRUCTURE', 'Network must contain junctions and roads arrays.');
  }
  if (payload.junctions.length > 200 || payload.roads.length > 500) {
    throw new AppError(400, 'NETWORK_TOO_LARGE', 'Network exceeds maximum supported size.');
  }

  const seenJunctionIds = new Set();
  const junctions = payload.junctions.map((j) => {
    const clean = validateJunctionInput(j);
    if (seenJunctionIds.has(clean.id)) {
      throw new AppError(400, 'DUPLICATE_JUNCTION_ID', `Duplicate junction ID "${clean.id}".`);
    }
    seenJunctionIds.add(clean.id);
    return clean;
  });

  const seenRoadIds = new Set();
  const roads = payload.roads.map((r) => {
    const clean = validateRoadInput(r);
    if (seenRoadIds.has(clean.id)) {
      throw new AppError(400, 'DUPLICATE_ROAD_ID', `Duplicate road ID "${clean.id}".`);
    }
    if (clean.from !== EXTERNAL_NODE && !seenJunctionIds.has(clean.from)) {
      throw new AppError(400, 'MISSING_JUNCTION_REF', `Road "${clean.id}" references unknown origin "${clean.from}".`);
    }
    if (clean.to !== EXTERNAL_NODE && !seenJunctionIds.has(clean.to)) {
      throw new AppError(400, 'MISSING_JUNCTION_REF', `Road "${clean.id}" references unknown destination "${clean.to}".`);
    }
    seenRoadIds.add(clean.id);
    return clean;
  });

  return { networkName: name, scenarioKey, datasetKey, description, junctions, roads };
}

export function validateForSolve(network) {
  const result = validateNetwork(network);
  return result;
}
