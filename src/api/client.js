const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(payload?.error?.message || `API request failed (${res.status})`);
    err.status = res.status;
    err.code = payload?.error?.code || 'API_ERROR';
    err.details = payload?.error?.details || null;
    err.data = payload?.data || null;
    throw err;
  }

  return payload?.data;
}

export function fetchHealth() {
  return request('/health');
}

export function fetchScenarios() {
  return request('/scenarios');
}

export function fetchNetworks() {
  return request('/networks');
}

export function getNetworkApi(id) {
  return request(`/networks/${encodeURIComponent(id)}`);
}

export function createNetworkApi(network) {
  return request('/networks', {
    method: 'POST',
    body: JSON.stringify(network),
  });
}

export function updateNetworkApi(id, network) {
  return request(`/networks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(network),
  });
}

export function deleteNetworkApi(id) {
  return request(`/networks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function addJunctionApi(networkId, junction) {
  return request(`/networks/${encodeURIComponent(networkId)}/junctions`, {
    method: 'POST',
    body: JSON.stringify(junction),
  });
}

export function addRoadApi(networkId, road) {
  return request(`/networks/${encodeURIComponent(networkId)}/roads`, {
    method: 'POST',
    body: JSON.stringify(road),
  });
}

export function solveSystemApi({ network, networkId = null, saveHistory = true }) {
  return request('/solve', {
    method: 'POST',
    body: JSON.stringify({ network, networkId, saveHistory }),
  });
}

export function fetchHistoryApi() {
  return request('/history');
}

export function getHistoryApi(id) {
  return request(`/history/${encodeURIComponent(id)}`);
}

export function deleteHistoryApi(id) {
  return request(`/history/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function clearHistoryApi() {
  return request('/history', {
    method: 'DELETE',
  });
}
