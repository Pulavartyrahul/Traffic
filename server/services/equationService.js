import { buildLinearSystem, generateEquations } from '../../src/engine/trafficSolver.js';

export function generateNetworkEquations(network) {
  const equations = generateEquations(network);
  const system = buildLinearSystem(network, equations);
  return { equations, system };
}
