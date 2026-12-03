import { formatNumber } from './trafficSolver.js';

const STORAGE_KEYS = {
  HISTORY: 'dd_ctfs_calculation_history_v1',
  SAVED_NETWORKS: 'dd_ctfs_saved_networks_v1',
  ACTIVE_NETWORK: 'dd_ctfs_active_network_v1',
};

function safeRead(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadActiveNetwork() {
  return safeRead(STORAGE_KEYS.ACTIVE_NETWORK, null);
}

export function saveActiveNetwork(network) {
  return safeWrite(STORAGE_KEYS.ACTIVE_NETWORK, network);
}

export function loadSavedNetworks() {
  const list = safeRead(STORAGE_KEYS.SAVED_NETWORKS, []);
  return Array.isArray(list) ? list : [];
}

export function saveNamedNetwork(network) {
  const list = loadSavedNetworks();
  const entry = {
    id: `net_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
    scenarioKey: network.scenarioKey || 'custom',
    datasetKey: network.datasetKey || 'peak',
    networkName: (network.networkName || 'Untitled Network').trim(),
    junctions: JSON.parse(JSON.stringify(network.junctions || [])),
    roads: JSON.parse(JSON.stringify(network.roads || [])),
  };
  const next = [entry, ...list].slice(0, 30);
  safeWrite(STORAGE_KEYS.SAVED_NETWORKS, next);
  return next;
}

export function deleteSavedNetwork(id) {
  const list = loadSavedNetworks().filter((item) => item.id !== id);
  safeWrite(STORAGE_KEYS.SAVED_NETWORKS, list);
  return list;
}

export function loadHistory() {
  const list = safeRead(STORAGE_KEYS.HISTORY, []);
  return Array.isArray(list) ? list : [];
}

export function buildResultsSummaryText(result) {
  if (!result || !result.success) {
    return result?.validation?.errors?.[0] || 'Validation failed';
  }
  const sol = result.solution;
  if (sol.classification === 'UNIQUE') {
    const pairs = Object.entries(sol.values).map(
      ([k, v]) => `${k} = ${formatNumber(v)} veh/hr`
    );
    const negTag = sol.isPhysicallyValid ? '' : ' [Warning: Negative flow]';
    return `${pairs.join(', ')}${negTag}`;
  }
  if (sol.classification === 'ALL_KNOWN_BALANCED') {
    return 'All road flows known and conservation verified at every junction.';
  }
  if (sol.classification === 'MULTIPLE') {
    const exprs = Object.entries(sol.parametricForm).map(
      ([k, info]) => `${k} = ${info.expression}`
    );
    return `Infinitely many solutions (${sol.freeVariables.length} free): ${exprs.join('; ')}`;
  }
  return `Inconsistent system (rank(A)=${sol.rankA} < rank([A|b])=${sol.rankAugmented}). No solution exists.`;
}

export function addHistoryEntry(network, result) {
  const list = loadHistory();
  const sol = result?.solution;
  const entry = {
    id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: result?.solvedAt || new Date().toISOString(),
    networkName: (network.networkName || 'Untitled Traffic Network').trim(),
    junctionCount: network.junctions?.length || 0,
    roadCount: network.roads?.length || 0,
    knownCount: (network.roads || []).filter((r) => r.isKnown).length,
    unknownCount: (network.roads || []).filter((r) => !r.isKnown).length,
    classification: sol?.classification || 'INVALID',
    isPhysicallyValid: sol?.isPhysicallyValid ?? false,
    allVerified: result?.verification?.allVerified ?? false,
    summary: buildResultsSummaryText(result),
    networkSnapshot: JSON.parse(JSON.stringify(network)),
    resultSnapshot: JSON.parse(JSON.stringify(result)),
  };
  const next = [entry, ...list].slice(0, 50);
  safeWrite(STORAGE_KEYS.HISTORY, next);
  return next;
}

export function deleteHistoryEntry(id) {
  const list = loadHistory().filter((item) => item.id !== id);
  safeWrite(STORAGE_KEYS.HISTORY, list);
  return list;
}

export function clearHistory() {
  safeWrite(STORAGE_KEYS.HISTORY, []);
  return [];
}
