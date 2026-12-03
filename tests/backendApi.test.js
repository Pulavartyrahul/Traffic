import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeDatabase } from '../server/db/database.js';
import { createApp } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import { EXTERNAL_NODE } from '../src/engine/trafficSolver.js';
import { BENGALURU_SIMULATIONS } from '../src/engine/bengaluruData.js';

async function startTestServer(dbPath = ':memory:') {
  const config = loadConfig({ dbPath, port: 0 });
  const db = initializeDatabase(dbPath);
  const app = createApp(db, config);

  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    db,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      db.close();
    },
  };
}

async function apiJson(baseUrl, pathStr, options = {}) {
  const res = await fetch(`${baseUrl}${pathStr}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('API Health and Scenarios endpoints return valid structured data', async () => {
  const srv = await startTestServer();
  try {
    const health = await apiJson(srv.baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.ok, true);
    assert.equal(health.body.data.status, 'healthy');
    assert.equal(health.body.data.database, 'sqlite');
    assert.equal(health.body.data.counts.networks, 3); // 3 seeded Bengaluru corridors

    const scenarios = await apiJson(srv.baseUrl, '/api/scenarios');
    assert.equal(scenarios.status, 200);
    assert.equal(scenarios.body.data.locations.length, 18);
    assert.equal(scenarios.body.data.scenarios.length, 3);
    assert.equal(scenarios.body.data.simulations.length, 3);
  } finally {
    await srv.close();
  }
});

test('API Network CRUD, Add Junction, Add Road, and Validation errors work', async () => {
  const srv = await startTestServer();
  try {
    // Create network
    const created = await apiJson(srv.baseUrl, '/api/networks', {
      method: 'POST',
      body: JSON.stringify({
        networkName: 'Test Corridor',
        scenarioKey: 'custom',
        datasetKey: 'peak',
        junctions: [{ id: 'SBJ', label: 'Central Silk Board Junction', lat: 12.9165, lng: 77.6206 }],
        roads: [{ id: 'R_IN', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 500 }],
      }),
    });
    assert.equal(created.status, 201);
    const netId = created.body.data.id;
    assert.ok(netId);

    // Add junction
    const withJunction = await apiJson(srv.baseUrl, `/api/networks/${netId}/junctions`, {
      method: 'POST',
      body: JSON.stringify({ id: 'IBL', label: 'Iblur Junction', lat: 12.921, lng: 77.662 }),
    });
    assert.equal(withJunction.status, 201);
    assert.equal(withJunction.body.data.junctions.length, 2);

    // Duplicate junction ID rejected with 409
    const dupJ = await apiJson(srv.baseUrl, `/api/networks/${netId}/junctions`, {
      method: 'POST',
      body: JSON.stringify({ id: 'IBL', label: 'Duplicate' }),
    });
    assert.equal(dupJ.status, 409);

    // Add road
    const withRoad = await apiJson(srv.baseUrl, `/api/networks/${netId}/roads`, {
      method: 'POST',
      body: JSON.stringify({ id: 'R1', from: 'SBJ', to: 'IBL', isKnown: false }),
    });
    assert.equal(withRoad.status, 201);
    assert.equal(withRoad.body.data.roads.length, 2);

    // Update network
    const updated = await apiJson(srv.baseUrl, `/api/networks/${netId}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...withRoad.body.data,
        networkName: 'Updated Test Corridor',
      }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.networkName, 'Updated Test Corridor');

    // Get network
    const fetched = await apiJson(srv.baseUrl, `/api/networks/${netId}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data.networkName, 'Updated Test Corridor');

    // Delete network
    const deleted = await apiJson(srv.baseUrl, `/api/networks/${netId}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    const missing = await apiJson(srv.baseUrl, `/api/networks/${netId}`);
    assert.equal(missing.status, 404);
  } finally {
    await srv.close();
  }
});

test('POST /api/solve solves Unique, Multiple, Inconsistent, and Negative cases and persists history', async () => {
  const srv = await startTestServer();
  try {
    // 1. Unique
    const simUnique = BENGALURU_SIMULATIONS.find((s) => s.key === 'sim-unique');
    const rUnique = await apiJson(srv.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({ network: simUnique }),
    });
    assert.equal(rUnique.status, 200);
    assert.equal(rUnique.body.data.result.solution.classification, 'UNIQUE');
    assert.equal(rUnique.body.data.result.solution.values.R1, 2600);
    assert.equal(rUnique.body.data.result.verification.allVerified, true);
    const histId1 = rUnique.body.data.historyEntry.id;

    // 2. Multiple
    const simMultiple = BENGALURU_SIMULATIONS.find((s) => s.key === 'sim-multiple');
    const rMult = await apiJson(srv.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({ network: simMultiple }),
    });
    assert.equal(rMult.status, 200);
    assert.equal(rMult.body.data.result.solution.classification, 'MULTIPLE');

    // 3. Inconsistent (No Solution) with inconsistency summary
    const simNoSol = BENGALURU_SIMULATIONS.find((s) => s.key === 'sim-inconsistent');
    const rNoSol = await apiJson(srv.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({ network: simNoSol }),
    });
    assert.equal(rNoSol.status, 200);
    assert.equal(rNoSol.body.data.result.solution.classification, 'NO_SOLUTION');
    assert.ok(rNoSol.body.data.result.solution.inconsistencySummary);

    // 4. Negative flow flagged physically invalid
    const rNeg = await apiJson(srv.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({
        network: {
          networkName: 'Negative Test',
          junctions: [{ id: 'SBJ', label: 'Silk Board' }],
          roads: [
            { id: 'R_IN', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 100 },
            { id: 'R_OUT', from: 'SBJ', to: EXTERNAL_NODE, isKnown: true, flow: 300 },
            { id: 'R1', from: 'SBJ', to: EXTERNAL_NODE, isKnown: false, flow: null },
          ],
        },
      }),
    });
    assert.equal(rNeg.status, 200);
    assert.equal(rNeg.body.data.result.solution.values.R1, -200);
    assert.equal(rNeg.body.data.result.solution.isPhysicallyValid, false);

    // 5. Validation error (empty network -> 422)
    const rInvalid = await apiJson(srv.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({ network: { networkName: 'Empty', junctions: [], roads: [] } }),
    });
    assert.equal(rInvalid.status, 422);
    assert.equal(rInvalid.body.ok, false);

    // 6. Malformed payload -> 400 without stack trace
    const rBad = await apiJson(srv.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({ invalid: true }),
    });
    assert.equal(rBad.status, 400);
    assert.equal(rBad.body.ok, false);
    assert.equal('stack' in rBad.body.error, false);

    // 7. History endpoints
    const histList = await apiJson(srv.baseUrl, '/api/history');
    assert.equal(histList.status, 200);
    assert.equal(histList.body.data.length, 4);

    const histOne = await apiJson(srv.baseUrl, `/api/history/${histId1}`);
    assert.equal(histOne.status, 200);
    assert.equal(histOne.body.data.id, histId1);

    const histDel = await apiJson(srv.baseUrl, `/api/history/${histId1}`, { method: 'DELETE' });
    assert.equal(histDel.status, 200);
    const histAfter = await apiJson(srv.baseUrl, '/api/history');
    assert.equal(histAfter.body.data.length, 3);

    // 8. Live-typing solve with saveHistory: false does not pollute history
    const rLive = await apiJson(srv.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({
        saveHistory: false,
        network: simUnique,
      }),
    });
    assert.equal(rLive.status, 200);
    assert.equal(rLive.body.data.result.solution.values.R1, 2600);
    assert.equal(rLive.body.data.historyEntry, null);
    const histStill = await apiJson(srv.baseUrl, '/api/history');
    assert.equal(histStill.body.data.length, 3);
  } finally {
    await srv.close();
  }
});

test('SQLite data persists across database restarts', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dd-traffic-db-'));
  const dbPath = path.join(tempDir, 'test.sqlite');

  let srv1 = await startTestServer(dbPath);
  let savedNetId;
  try {
    const created = await apiJson(srv1.baseUrl, '/api/networks', {
      method: 'POST',
      body: JSON.stringify({
        networkName: 'Persistent ORR Custom',
        junctions: [{ id: 'SBJ', label: 'Central Silk Board Junction' }],
        roads: [
          { id: 'R1', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 1000 },
          { id: 'R2', from: 'SBJ', to: EXTERNAL_NODE, isKnown: false, flow: null },
        ],
      }),
    });
    savedNetId = created.body.data.id;

    await apiJson(srv1.baseUrl, '/api/solve', {
      method: 'POST',
      body: JSON.stringify({ networkId: savedNetId }),
    });
  } finally {
    await srv1.close();
  }

  // Reopen the same SQLite file in a brand-new server instance
  const srv2 = await startTestServer(dbPath);
  try {
    const fetched = await apiJson(srv2.baseUrl, `/api/networks/${savedNetId}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data.networkName, 'Persistent ORR Custom');

    const hist = await apiJson(srv2.baseUrl, '/api/history');
    assert.equal(hist.status, 200);
    assert.equal(hist.body.data.length, 1);
    assert.equal(hist.body.data[0].networkId, savedNetId);
  } finally {
    await srv2.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
