import { verifySolution } from '../../src/engine/trafficSolver.js';

export function verifyNetworkSolution(equations, solution) {
  return verifySolution(equations, solution);
}
