import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTERNAL_NODE,
  validateNetwork,
  solveTrafficNetwork,
  solveLinearSystem,
} from '../src/engine/trafficSolver.js';
import {
  ALL_BENGALURU_AREAS,
  BENGALURU_LOCATIONS,
  BENGALURU_SCENARIOS,
  BENGALURU_SIMULATIONS,
  buildNetworkFromAreaName,
  buildNetworkFromScenario,
} from '../src/engine/bengaluruData.js';

test('1. Bengaluru Catalog contains all 18 required real Bengaluru junctions', () => {
  const expectedNames = [
    'Central Silk Board Junction',
    'HSR Layout Junction',
    'Iblur Junction',
    'Bellandur Junction',
    'Kadubeesanahalli Junction',
    'Marathahalli Junction',
    'Mahadevapura Junction',
    'KR Puram Junction',
    'Tin Factory Junction',
    'Hebbal Junction',
    'Trinity Circle',
    'Benniganahalli Junction',
    'Mekhri Circle',
    'Hudson Circle',
    'Banashankari Junction',
    'Sarakki Junction',
    'Yeshwantpur Junction',
    'Goraguntepalya Junction',
  ];

  assert.equal(BENGALURU_LOCATIONS.length, 18);
  const actualNames = new Set(BENGALURU_LOCATIONS.map((l) => l.name));
  for (const name of expectedNames) {
    assert.ok(actualNames.has(name), `Missing Bengaluru junction: ${name}`);
  }
  for (const loc of BENGALURU_LOCATIONS) {
    assert.ok(
      typeof loc.lat === 'number' && loc.lat > 12.85 && loc.lat < 13.15,
      `Invalid Bengaluru latitude for ${loc.name}: ${loc.lat}`
    );
    assert.ok(
      typeof loc.lng === 'number' && loc.lng > 77.45 && loc.lng < 77.78,
      `Invalid Bengaluru longitude for ${loc.name}: ${loc.lng}`
    );
  }
});

test('2. Outer Ring Road corridor (Peak & Off-Peak) solves uniquely and verifies', () => {
  const peakNet = buildNetworkFromScenario('orr', 'peak');
  const peakRes = solveTrafficNetwork(peakNet);

  assert.equal(peakRes.success, true);
  assert.equal(peakRes.solution.classification, 'UNIQUE');
  assert.equal(peakRes.solution.rankA, 5);
  assert.equal(peakRes.solution.rankAugmented, 5);
  assert.equal(peakRes.solution.values.R1, 2600);
  assert.equal(peakRes.solution.values.R2, 3500);
  assert.equal(peakRes.solution.values.R3, 2650);
  assert.equal(peakRes.solution.values.R4, 3400);
  assert.equal(peakRes.solution.values.R5, 2300);
  assert.equal(peakRes.solution.isPhysicallyValid, true);
  assert.equal(peakRes.verification.allVerified, true);
  assert.equal(peakRes.junctionAnalysis.length, 6);
  for (const ja of peakRes.junctionAnalysis) {
    assert.equal(ja.balance, 0);
    assert.equal(ja.balanceStatus, 'Balanced');
  }

  const offPeakNet = buildNetworkFromScenario('orr', 'offpeak');
  const offPeakRes = solveTrafficNetwork(offPeakNet);
  assert.equal(offPeakRes.success, true);
  assert.equal(offPeakRes.solution.classification, 'UNIQUE');
  assert.equal(offPeakRes.solution.values.R1, 1100);
  assert.equal(offPeakRes.solution.values.R5, 1000);
  assert.equal(offPeakRes.verification.allVerified, true);
});

test('3. Northern Bengaluru corridor (Peak & Off-Peak) solves uniquely and verifies', () => {
  const peakRes = solveTrafficNetwork(buildNetworkFromScenario('north', 'peak'));
  assert.equal(peakRes.success, true);
  assert.equal(peakRes.solution.classification, 'UNIQUE');
  assert.equal(peakRes.solution.values.R1, 2150);
  assert.equal(peakRes.solution.values.R2, 1300);
  assert.equal(peakRes.solution.values.R3, 2000);
  assert.equal(peakRes.verification.allVerified, true);

  const offPeakRes = solveTrafficNetwork(buildNetworkFromScenario('north', 'offpeak'));
  assert.equal(offPeakRes.success, true);
  assert.equal(offPeakRes.solution.values.R1, 900);
  assert.equal(offPeakRes.solution.values.R2, 500);
  assert.equal(offPeakRes.solution.values.R3, 800);
  assert.equal(offPeakRes.verification.allVerified, true);
});

test('4. Central and Eastern Bengaluru corridor (Peak & Off-Peak) solves uniquely and verifies', () => {
  const peakRes = solveTrafficNetwork(buildNetworkFromScenario('central-east', 'peak'));
  assert.equal(peakRes.success, true);
  assert.equal(peakRes.solution.classification, 'UNIQUE');
  assert.equal(peakRes.solution.values.R1, 1900);
  assert.equal(peakRes.solution.values.R2, 2500);
  assert.equal(peakRes.solution.values.R3, 1400);
  assert.equal(peakRes.verification.allVerified, true);

  const offPeakRes = solveTrafficNetwork(buildNetworkFromScenario('central-east', 'offpeak'));
  assert.equal(offPeakRes.success, true);
  assert.equal(offPeakRes.solution.values.R1, 800);
  assert.equal(offPeakRes.solution.values.R2, 1050);
  assert.equal(offPeakRes.solution.values.R3, 600);
  assert.equal(offPeakRes.verification.allVerified, true);
});

test('5. Bengaluru Simulations produce Unique, Multiple, and No Solution accurately', () => {
  const simUnique = BENGALURU_SIMULATIONS.find((s) => s.key === 'sim-unique');
  const resUnique = solveTrafficNetwork(simUnique);
  assert.equal(resUnique.solution.classification, 'UNIQUE');
  assert.equal(resUnique.verification.allVerified, true);

  const simMultiple = BENGALURU_SIMULATIONS.find((s) => s.key === 'sim-multiple');
  const resMultiple = solveTrafficNetwork(simMultiple);
  assert.equal(resMultiple.solution.classification, 'MULTIPLE');
  assert.equal(resMultiple.solution.rankA, 1);
  assert.equal(resMultiple.solution.rankAugmented, 1);
  assert.equal(resMultiple.solution.numUnknowns, 2);
  assert.deepEqual(resMultiple.solution.freeVariables, ['R2']);
  assert.equal(resMultiple.verification.allVerified, true);

  const simInconsistent = BENGALURU_SIMULATIONS.find((s) => s.key === 'sim-inconsistent');
  const resInconsistent = solveTrafficNetwork(simInconsistent);
  assert.equal(resInconsistent.solution.classification, 'NO_SOLUTION');
  assert.equal(resInconsistent.solution.rankA, 1);
  assert.equal(resInconsistent.solution.rankAugmented, 2);
  assert.equal(resInconsistent.verification.allVerified, false);
  assert.equal(resInconsistent.junctionAnalysis[0].balanceStatus, 'Inconsistent');
});

test('6. All scenario definitions contain valid non-empty metadata and roads', () => {
  assert.equal(BENGALURU_SCENARIOS.length, 3);
  for (const sc of BENGALURU_SCENARIOS) {
    assert.ok(sc.networkName);
    assert.ok(sc.junctions.length >= 4);
    assert.ok(sc.datasets.peak.roads.length > 0);
    assert.ok(sc.datasets.offpeak.roads.length > 0);
  }
});

test('7. Network with no unknown roads (balanced vs unbalanced)', () => {
  const balanced = {
    networkName: 'All Known Balanced',
    junctions: [{ id: 'SBJ', label: 'Central Silk Board Junction' }],
    roads: [
      { id: 'R1', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 1200 },
      { id: 'R2', from: 'SBJ', to: EXTERNAL_NODE, isKnown: true, flow: 700 },
      { id: 'R3', from: 'SBJ', to: EXTERNAL_NODE, isKnown: true, flow: 500 },
    ],
  };
  const resBal = solveTrafficNetwork(balanced);
  assert.equal(resBal.success, true);
  assert.equal(resBal.solution.classification, 'ALL_KNOWN_BALANCED');
  assert.equal(resBal.verification.allVerified, true);
  assert.equal(resBal.junctionAnalysis[0].incomingTotal, 1200);
  assert.equal(resBal.junctionAnalysis[0].outgoingTotal, 1200);
  assert.equal(resBal.junctionAnalysis[0].balance, 0);

  const unbalanced = {
    ...balanced,
    roads: [
      { id: 'R1', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 1200 },
      { id: 'R2', from: 'SBJ', to: EXTERNAL_NODE, isKnown: true, flow: 700 },
    ],
  };
  const resUnbal = solveTrafficNetwork(unbalanced);
  assert.equal(resUnbal.solution.classification, 'NO_SOLUTION');
  assert.equal(resUnbal.verification.allVerified, false);
});

test('8. Empty network and invalid structural inputs are caught by validation', () => {
  const emptyRes = solveTrafficNetwork({ networkName: 'Empty', junctions: [], roads: [] });
  assert.equal(emptyRes.success, false);
  assert.ok(emptyRes.validation.errors.length >= 2);

  const invalidNet = {
    networkName: 'Invalid Net',
    junctions: [{ id: 'SBJ' }, { id: 'SBJ' }, { id: 'HSR' }],
    roads: [
      { id: 'R1', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: -50 },
      { id: 'R1', from: 'SBJ', to: 'J99', isKnown: true, flow: 'abc' },
      { id: 'R2', from: 'SBJ', to: 'SBJ', isKnown: false, flow: null },
      { id: 'R3', from: EXTERNAL_NODE, to: EXTERNAL_NODE, isKnown: true, flow: 10 },
    ],
  };
  const validation = validateNetwork(invalidNet);
  assert.equal(validation.isValid, false);
  assert.ok(validation.errors.some((e) => e.includes('Duplicate junction ID')));
  assert.ok(validation.errors.some((e) => e.includes('Duplicate road ID')));
  assert.ok(validation.errors.some((e) => e.includes('negative traffic flow')));
  assert.ok(validation.errors.some((e) => e.includes('invalid traffic flow')));
  assert.ok(validation.errors.some((e) => e.includes('non-existent destination junction')));
  assert.ok(validation.errors.some((e) => e.includes('self-loop')));
  assert.ok(validation.errors.some((e) => e.includes('HSR')));
});

test('9. Negative calculated traffic values are preserved and flagged physically invalid', () => {
  const network = {
    networkName: 'Negative Flow Case',
    junctions: [{ id: 'SBJ', label: 'Central Silk Board Junction' }],
    roads: [
      { id: 'R1', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 400 },
      { id: 'R3', from: 'SBJ', to: EXTERNAL_NODE, isKnown: true, flow: 1000 },
      { id: 'R2', from: 'SBJ', to: EXTERNAL_NODE, isKnown: false, flow: null },
    ],
  };
  const res = solveTrafficNetwork(network);

  assert.equal(res.success, true);
  assert.equal(res.solution.classification, 'UNIQUE');
  assert.equal(res.solution.values.R2, -600);
  assert.equal(res.solution.isPhysicallyValid, false);
  assert.deepEqual(res.solution.negativeVariables, ['R2']);
  assert.equal(res.verification.allVerified, true);
  assert.equal(res.equations[0].equationText, '400 - 1000 - R2 = 0');
  assert.equal(res.equations[0].symbolicEquationText, 'R1 - R3 - R2 = 0');
});

test('10. Two disconnected sub-networks are warned and solved accurately', () => {
  const network = {
    networkName: 'Two Components',
    junctions: [
      { id: 'SBJ', label: 'Central Silk Board Junction' },
      { id: 'HBL', label: 'Hebbal Junction' },
    ],
    roads: [
      { id: 'R1', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 800 },
      { id: 'R2', from: 'SBJ', to: EXTERNAL_NODE, isKnown: false, flow: null },
      { id: 'R3', from: EXTERNAL_NODE, to: 'HBL', isKnown: true, flow: 450 },
      { id: 'R4', from: 'HBL', to: EXTERNAL_NODE, isKnown: false, flow: null },
    ],
  };
  const res = solveTrafficNetwork(network);
  assert.equal(res.success, true);
  assert.equal(res.validation.disconnectedComponents, 2);
  assert.ok(res.validation.warnings.length >= 1);
  assert.equal(res.solution.classification, 'UNIQUE');
  assert.equal(res.solution.values.R2, 800);
  assert.equal(res.solution.values.R4, 450);
  assert.equal(res.verification.allVerified, true);
});

test('11. Gaussian elimination handles zero pivots via partial pivoting', () => {
  const A = [
    [0, 1],
    [2, 4],
  ];
  const b = [3, 14];
  const sol = solveLinearSystem(A, b, ['x1', 'x2']);

  assert.equal(sol.classification, 'UNIQUE');
  assert.equal(sol.values.x1, 1);
  assert.equal(sol.values.x2, 3);
});

test('12. Area-name generator builds solvable corridors for Bengaluru areas and custom names', () => {
  assert.equal(buildNetworkFromAreaName(''), null);

  // Known Bengaluru area outside the 18-junction catalog ("Dairy Circle")
  const dairyNet = buildNetworkFromAreaName('Dairy Circle', 'peak');
  assert.ok(dairyNet);
  assert.equal(dairyNet.junctions.length, 3);
  assert.ok(dairyNet.junctions.every((j) => typeof j.lat === 'number' && typeof j.lng === 'number'));
  const dairyRes = solveTrafficNetwork(dairyNet);
  assert.equal(dairyRes.success, true);
  assert.equal(dairyRes.solution.classification, 'UNIQUE');
  assert.equal(dairyRes.solution.values.R1, 1350);
  assert.equal(dairyRes.solution.values.R2, 2000);
  assert.equal(dairyRes.verification.allVerified, true);

  // Arbitrary custom area name ("Domlur") builds schematic corridor with no invented GPS coords
  const customNet = buildNetworkFromAreaName('Domlur', 'peak');
  assert.ok(customNet);
  assert.equal(customNet.junctions.length, 3);
  assert.ok(customNet.junctions.every((j) => j.lat === null && j.lng === null));
  const customRes = solveTrafficNetwork(customNet);
  assert.equal(customRes.success, true);
  assert.equal(customRes.solution.classification, 'UNIQUE');
  assert.equal(customRes.solution.values.R1, 1350);
  assert.equal(customRes.solution.values.R2, 2000);
  assert.equal(customRes.verification.allVerified, true);

  // All 26 catalog areas have valid Bengaluru coordinates
  assert.equal(ALL_BENGALURU_AREAS.length, 26);
  for (const area of ALL_BENGALURU_AREAS) {
    assert.ok(area.lat > 12.8 && area.lat < 13.15);
    assert.ok(area.lng > 77.45 && area.lng < 77.78);
  }
});
