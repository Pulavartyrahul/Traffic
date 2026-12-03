import {
  computeJunctionAnalysis,
  solveLinearSystem,
  solveTrafficNetwork,
} from '../../src/engine/trafficSolver.js';

export function solveLinearSystemFromEquations(network, equations, system) {
  const solution = solveLinearSystem(system.A, system.b, system.variableNames);
  const full = solveTrafficNetwork(network, { strictValidation: false });
  if (full.solution?.inconsistencySummary) {
    solution.inconsistencySummary = full.solution.inconsistencySummary;
  }
  const junctionAnalysis = computeJunctionAnalysis(equations, solution);
  return { solution, junctionAnalysis };
}
