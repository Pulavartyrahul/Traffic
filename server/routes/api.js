import express from 'express';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  BENGALURU_LOCATIONS,
  BENGALURU_SCENARIOS,
  BENGALURU_SIMULATIONS,
} from '../../src/engine/bengaluruData.js';
import {
  createNetwork,
  deleteNetwork,
  getNetworkById,
  listNetworks,
  updateNetwork,
} from '../services/networkService.js';
import { addJunctionToNetwork } from '../services/junctionService.js';
import { addRoadToNetwork } from '../services/roadService.js';
import { validateForSolve } from '../services/validationService.js';
import { generateNetworkEquations } from '../services/equationService.js';
import { solveLinearSystemFromEquations } from '../services/solverService.js';
import { verifyNetworkSolution } from '../services/verificationService.js';
import {
  clearHistory,
  deleteHistoryById,
  getHistoryById,
  listHistory,
  saveHistoryEntry,
} from '../services/historyService.js';

export function createApiRouter(db) {
  const router = express.Router();

  // Health monitoring endpoint
  router.get('/health', (_req, res) => {
    const netCount = db.prepare('SELECT COUNT(*) AS cnt FROM networks').get()?.cnt ?? 0;
    const histCount = db.prepare('SELECT COUNT(*) AS cnt FROM calculation_history').get()?.cnt ?? 0;
    res.json({
      ok: true,
      data: {
        status: 'healthy',
        service: 'digital-dynamos-traffic-solver-api',
        database: 'sqlite',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        counts: {
          networks: netCount,
          history: histCount,
        },
      },
    });
  });

  // Preconfigured Bengaluru scenarios, locations, and simulation presets
  router.get('/scenarios', (_req, res) => {
    res.json({
      ok: true,
      data: {
        locations: BENGALURU_LOCATIONS,
        scenarios: BENGALURU_SCENARIOS,
        simulations: BENGALURU_SIMULATIONS,
      },
    });
  });

  // Network CRUD
  router.get(
    '/networks',
    asyncHandler((_req, res) => {
      const networks = listNetworks(db);
      res.json({ ok: true, data: networks });
    })
  );

  router.post(
    '/networks',
    asyncHandler((req, res) => {
      const created = createNetwork(db, req.body);
      res.status(201).json({ ok: true, data: created });
    })
  );

  router.get(
    '/networks/:id',
    asyncHandler((req, res) => {
      const network = getNetworkById(db, req.params.id);
      res.json({ ok: true, data: network });
    })
  );

  router.put(
    '/networks/:id',
    asyncHandler((req, res) => {
      const updated = updateNetwork(db, req.params.id, req.body);
      res.json({ ok: true, data: updated });
    })
  );

  router.delete(
    '/networks/:id',
    asyncHandler((req, res) => {
      const deleted = deleteNetwork(db, req.params.id);
      res.json({ ok: true, data: deleted });
    })
  );

  // Add junction / road to a stored network
  router.post(
    '/networks/:id/junctions',
    asyncHandler((req, res) => {
      const updated = addJunctionToNetwork(db, req.params.id, req.body);
      res.status(201).json({ ok: true, data: updated });
    })
  );

  router.post(
    '/networks/:id/roads',
    asyncHandler((req, res) => {
      const updated = addRoadToNetwork(db, req.params.id, req.body);
      res.status(201).json({ ok: true, data: updated });
    })
  );

  // Mathematical Solver Endpoint
  router.post(
    '/solve',
    asyncHandler((req, res) => {
      const body = req.body;
      if (!body || typeof body !== 'object') {
        throw new AppError(400, 'INVALID_PAYLOAD', 'Solve request body must be a JSON object.');
      }

      let targetNetwork = null;
      let storedNetworkId = null;

      if (typeof body.networkId === 'string' && body.networkId.trim() && !body.network) {
        storedNetworkId = body.networkId.trim();
        targetNetwork = getNetworkById(db, storedNetworkId);
      } else if (body.network && typeof body.network === 'object') {
        targetNetwork = body.network;
        storedNetworkId = body.networkId || body.network.id || null;
      } else if (Array.isArray(body.junctions) && Array.isArray(body.roads)) {
        targetNetwork = body;
        storedNetworkId = body.id || null;
      } else {
        throw new AppError(
          400,
          'MISSING_NETWORK',
          'Provide either a network object or a valid networkId.'
        );
      }

      if (!Array.isArray(targetNetwork.junctions) || !Array.isArray(targetNetwork.roads)) {
        throw new AppError(
          400,
          'INVALID_NETWORK_STRUCTURE',
          'Network must include junctions and roads arrays.'
        );
      }

      const validation = validateForSolve(targetNetwork);
      const solvedAt = new Date().toISOString();

      if (!validation.isValid) {
        const failedResult = {
          success: false,
          validation,
          equations: [],
          system: null,
          solution: null,
          verification: null,
          junctionAnalysis: [],
          solvedAt,
        };
        return res.status(422).json({
          ok: false,
          error: {
            code: 'NETWORK_VALIDATION_ERROR',
            message: validation.errors[0] || 'Traffic network validation failed.',
            details: { validation },
          },
          data: { result: failedResult },
        });
      }

      const { equations, system } = generateNetworkEquations(targetNetwork);
      const { solution, junctionAnalysis } = solveLinearSystemFromEquations(
        targetNetwork,
        equations,
        system
      );
      const verification = verifyNetworkSolution(equations, solution);

      const result = {
        success: true,
        validation,
        equations,
        system,
        solution,
        verification,
        junctionAnalysis,
        solvedAt,
      };

      const shouldSaveHistory = body.saveHistory !== false;
      const historyEntry = shouldSaveHistory
        ? saveHistoryEntry(db, targetNetwork, result, storedNetworkId)
        : null;

      return res.json({
        ok: true,
        data: {
          result,
          historyEntry,
        },
      });
    })
  );

  // Calculation History Endpoints
  router.get(
    '/history',
    asyncHandler((_req, res) => {
      const entries = listHistory(db);
      res.json({ ok: true, data: entries });
    })
  );

  router.get(
    '/history/:id',
    asyncHandler((req, res) => {
      const entry = getHistoryById(db, req.params.id);
      res.json({ ok: true, data: entry });
    })
  );

  router.delete(
    '/history/:id',
    asyncHandler((req, res) => {
      const deleted = deleteHistoryById(db, req.params.id);
      res.json({ ok: true, data: deleted });
    })
  );

  router.delete(
    '/history',
    asyncHandler((_req, res) => {
      const cleared = clearHistory(db);
      res.json({ ok: true, data: cleared });
    })
  );

  return router;
}
