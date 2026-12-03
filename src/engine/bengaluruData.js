import { EXTERNAL_NODE } from './trafficSolver.js';

/**
 * 18 Real Bengaluru Junctions available as selectable locations.
 * - lat, lng: Real geographic coordinates (WGS84) for OpenStreetMap / Leaflet placement.
 * - x, y: Schematic diagram coordinates for the alternative schematic topology view.
 */
export const BENGALURU_LOCATIONS = [
  { id: 'SBJ', name: 'Central Silk Board Junction', zone: 'South-East / ORR', lat: 12.9165, lng: 77.6206, x: 95, y: 295 },
  { id: 'HSR', name: 'HSR Layout Junction', zone: 'South-East', lat: 12.9116, lng: 77.6389, x: 185, y: 345 },
  { id: 'IBL', name: 'Iblur Junction', zone: 'Outer Ring Road', lat: 12.9210, lng: 77.6620, x: 215, y: 230 },
  { id: 'BLR', name: 'Bellandur Junction', zone: 'Outer Ring Road', lat: 12.9261, lng: 77.6758, x: 340, y: 270 },
  { id: 'KDB', name: 'Kadubeesanahalli Junction', zone: 'Outer Ring Road', lat: 12.9394, lng: 77.6952, x: 465, y: 220 },
  { id: 'MRT', name: 'Marathahalli Junction', zone: 'Outer Ring Road', lat: 12.9562, lng: 77.7019, x: 575, y: 265 },
  { id: 'MHD', name: 'Mahadevapura Junction', zone: 'Outer Ring Road', lat: 12.9912, lng: 77.6897, x: 635, y: 175 },
  { id: 'KRP', name: 'KR Puram Junction', zone: 'East / ORR', lat: 12.9950, lng: 77.6800, x: 660, y: 115 },
  { id: 'TIN', name: 'Tin Factory Junction', zone: 'East', lat: 12.9966, lng: 77.6698, x: 560, y: 115 },
  { id: 'HBL', name: 'Hebbal Junction', zone: 'North', lat: 13.0358, lng: 77.5970, x: 350, y: 75 },
  { id: 'TRN', name: 'Trinity Circle', zone: 'Central', lat: 12.9708, lng: 77.6197, x: 260, y: 175 },
  { id: 'BNG', name: 'Benniganahalli Junction', zone: 'East', lat: 12.9949, lng: 77.6626, x: 410, y: 145 },
  { id: 'MKC', name: 'Mekhri Circle', zone: 'North-Central', lat: 13.0144, lng: 77.5853, x: 290, y: 135 },
  { id: 'HDC', name: 'Hudson Circle', zone: 'Central', lat: 12.9679, lng: 77.5912, x: 215, y: 210 },
  { id: 'BSK', name: 'Banashankari Junction', zone: 'South', lat: 12.9373, lng: 77.5543, x: 145, y: 330 },
  { id: 'SRK', name: 'Sarakki Junction', zone: 'South', lat: 12.9094, lng: 77.5741, x: 225, y: 340 },
  { id: 'YPR', name: 'Yeshwantpur Junction', zone: 'North-West', lat: 13.0285, lng: 77.5462, x: 180, y: 130 },
  { id: 'GGP', name: 'Goraguntepalya Junction', zone: 'North-West', lat: 13.0284, lng: 77.5408, x: 95, y: 95 },
];

export const BENGALURU_EXTRA_AREAS = [
  { id: 'KRM', name: 'Koramangala', zone: 'South-East', lat: 12.9317, lng: 77.6227, x: 240, y: 270 },
  { id: 'IND', name: 'Indiranagar', zone: 'East', lat: 12.9719, lng: 77.6412, x: 350, y: 185 },
  { id: 'WFD', name: 'Whitefield', zone: 'East', lat: 12.9698, lng: 77.7499, x: 700, y: 205 },
  { id: 'JYN', name: 'Jayanagar', zone: 'South', lat: 12.9340, lng: 77.5806, x: 155, y: 295 },
  { id: 'BTM', name: 'BTM Layout', zone: 'South', lat: 12.9250, lng: 77.6086, x: 180, y: 315 },
  { id: 'DRC', name: 'Dairy Circle', zone: 'South-Central', lat: 12.9358, lng: 77.6013, x: 205, y: 265 },
  { id: 'ELC', name: 'Electronic City', zone: 'South', lat: 12.8399, lng: 77.6770, x: 250, y: 385 },
  { id: 'MLM', name: 'Malleswaram', zone: 'North-West', lat: 13.0031, lng: 77.5643, x: 195, y: 150 },
];

export const ALL_BENGALURU_AREAS = [...BENGALURU_LOCATIONS, ...BENGALURU_EXTRA_AREAS];

const LOC_MAP = new Map(ALL_BENGALURU_AREAS.map((loc) => [loc.id, loc]));

export function getJunctionGeoCoords(junction) {
  if (typeof junction?.lat === 'number' && typeof junction?.lng === 'number') {
    return { lat: junction.lat, lng: junction.lng, hasRealCoords: true };
  }
  const byId = LOC_MAP.get(junction?.id);
  if (byId) return { lat: byId.lat, lng: byId.lng, hasRealCoords: true };
  const labelLower = (junction?.label || '').trim().toLowerCase();
  const byName = ALL_BENGALURU_AREAS.find(
    (l) => l.name.toLowerCase() === labelLower || labelLower.includes(l.name.toLowerCase())
  );
  if (byName) return { lat: byName.lat, lng: byName.lng, hasRealCoords: true };
  return null;
}

function makeJunction(id, overrideX, overrideY) {
  const loc = LOC_MAP.get(id);
  return {
    id,
    label: loc ? loc.name : id,
    lat: loc?.lat ?? null,
    lng: loc?.lng ?? null,
    x: overrideX ?? loc?.x ?? 380,
    y: overrideY ?? loc?.y ?? 210,
  };
}

/**
 * Selectable Bengaluru Traffic Scenarios (simplified educational schematic models).
 * All traffic counts are clearly labelled synthetic demonstration datasets (vehicles/hour).
 */
export const BENGALURU_SCENARIOS = [
  {
    key: 'orr',
    optionLabel: 'Outer Ring Road',
    networkName: 'Bengaluru — Outer Ring Road Corridor',
    corridorSummary:
      'Central Silk Board → Iblur → Bellandur → Kadubeesanahalli → Marathahalli → KR Puram',
    disclaimer:
      'Simplified educational schematic model using synthetic demonstration traffic counts (not live traffic data).',
    junctions: [
      makeJunction('SBJ', 95, 225),
      makeJunction('IBL', 230, 225),
      makeJunction('BLR', 365, 225),
      makeJunction('KDB', 500, 225),
      makeJunction('MRT', 635, 225),
      makeJunction('KRP', 770, 225),
    ],
    datasets: {
      peak: {
        label: 'Peak-Hour Demo Dataset (Synthetic)',
        roads: [
          { id: 'R_SBJ_IN', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 3200 },
          { id: 'R_SBJ_OUT', from: 'SBJ', to: EXTERNAL_NODE, isKnown: true, flow: 600 },
          { id: 'R1', from: 'SBJ', to: 'IBL', isKnown: false, flow: null },
          { id: 'R_IBL_IN', from: EXTERNAL_NODE, to: 'IBL', isKnown: true, flow: 900 },
          { id: 'R2', from: 'IBL', to: 'BLR', isKnown: false, flow: null },
          { id: 'R_BLR_OUT', from: 'BLR', to: EXTERNAL_NODE, isKnown: true, flow: 850 },
          { id: 'R3', from: 'BLR', to: 'KDB', isKnown: false, flow: null },
          { id: 'R_KDB_IN', from: EXTERNAL_NODE, to: 'KDB', isKnown: true, flow: 750 },
          { id: 'R4', from: 'KDB', to: 'MRT', isKnown: false, flow: null },
          { id: 'R_MRT_OUT', from: 'MRT', to: EXTERNAL_NODE, isKnown: true, flow: 1100 },
          { id: 'R5', from: 'MRT', to: 'KRP', isKnown: false, flow: null },
          { id: 'R_KRP_OUT', from: 'KRP', to: EXTERNAL_NODE, isKnown: true, flow: 2300 },
        ],
      },
      offpeak: {
        label: 'Off-Peak-Hour Demo Dataset (Synthetic)',
        roads: [
          { id: 'R_SBJ_IN', from: EXTERNAL_NODE, to: 'SBJ', isKnown: true, flow: 1400 },
          { id: 'R_SBJ_OUT', from: 'SBJ', to: EXTERNAL_NODE, isKnown: true, flow: 300 },
          { id: 'R1', from: 'SBJ', to: 'IBL', isKnown: false, flow: null },
          { id: 'R_IBL_IN', from: EXTERNAL_NODE, to: 'IBL', isKnown: true, flow: 400 },
          { id: 'R2', from: 'IBL', to: 'BLR', isKnown: false, flow: null },
          { id: 'R_BLR_OUT', from: 'BLR', to: EXTERNAL_NODE, isKnown: true, flow: 350 },
          { id: 'R3', from: 'BLR', to: 'KDB', isKnown: false, flow: null },
          { id: 'R_KDB_IN', from: EXTERNAL_NODE, to: 'KDB', isKnown: true, flow: 300 },
          { id: 'R4', from: 'KDB', to: 'MRT', isKnown: false, flow: null },
          { id: 'R_MRT_OUT', from: 'MRT', to: EXTERNAL_NODE, isKnown: true, flow: 450 },
          { id: 'R5', from: 'MRT', to: 'KRP', isKnown: false, flow: null },
          { id: 'R_KRP_OUT', from: 'KRP', to: EXTERNAL_NODE, isKnown: true, flow: 1000 },
        ],
      },
    },
  },
  {
    key: 'north',
    optionLabel: 'Northern Bengaluru',
    networkName: 'Bengaluru — Northern Corridor',
    corridorSummary: 'Hebbal → Mekhri Circle → Yeshwantpur → Goraguntepalya',
    disclaimer:
      'Simplified educational schematic model using synthetic demonstration traffic counts (not live traffic data).',
    junctions: [
      makeJunction('HBL', 690, 175),
      makeJunction('MKC', 510, 255),
      makeJunction('YPR', 320, 255),
      makeJunction('GGP', 145, 175),
    ],
    datasets: {
      peak: {
        label: 'Peak-Hour Demo Dataset (Synthetic)',
        roads: [
          { id: 'R_HBL_IN', from: EXTERNAL_NODE, to: 'HBL', isKnown: true, flow: 2800 },
          { id: 'R_HBL_OUT', from: 'HBL', to: EXTERNAL_NODE, isKnown: true, flow: 650 },
          { id: 'R1', from: 'HBL', to: 'MKC', isKnown: false, flow: null },
          { id: 'R_MKC_OUT', from: 'MKC', to: EXTERNAL_NODE, isKnown: true, flow: 850 },
          { id: 'R2', from: 'MKC', to: 'YPR', isKnown: false, flow: null },
          { id: 'R_YPR_IN', from: EXTERNAL_NODE, to: 'YPR', isKnown: true, flow: 700 },
          { id: 'R3', from: 'YPR', to: 'GGP', isKnown: false, flow: null },
          { id: 'R_GGP_OUT', from: 'GGP', to: EXTERNAL_NODE, isKnown: true, flow: 2000 },
        ],
      },
      offpeak: {
        label: 'Off-Peak-Hour Demo Dataset (Synthetic)',
        roads: [
          { id: 'R_HBL_IN', from: EXTERNAL_NODE, to: 'HBL', isKnown: true, flow: 1200 },
          { id: 'R_HBL_OUT', from: 'HBL', to: EXTERNAL_NODE, isKnown: true, flow: 300 },
          { id: 'R1', from: 'HBL', to: 'MKC', isKnown: false, flow: null },
          { id: 'R_MKC_OUT', from: 'MKC', to: EXTERNAL_NODE, isKnown: true, flow: 400 },
          { id: 'R2', from: 'MKC', to: 'YPR', isKnown: false, flow: null },
          { id: 'R_YPR_IN', from: EXTERNAL_NODE, to: 'YPR', isKnown: true, flow: 300 },
          { id: 'R3', from: 'YPR', to: 'GGP', isKnown: false, flow: null },
          { id: 'R_GGP_OUT', from: 'GGP', to: EXTERNAL_NODE, isKnown: true, flow: 800 },
        ],
      },
    },
  },
  {
    key: 'central-east',
    optionLabel: 'Central and Eastern Bengaluru',
    networkName: 'Bengaluru — Central & Eastern Corridor',
    corridorSummary: 'Trinity Circle → Benniganahalli → KR Puram → Tin Factory',
    disclaimer:
      'Simplified educational schematic model using synthetic demonstration traffic counts (not live traffic data).',
    junctions: [
      makeJunction('TRN', 135, 230),
      makeJunction('BNG', 335, 210),
      makeJunction('KRP', 540, 200),
      makeJunction('TIN', 735, 235),
    ],
    datasets: {
      peak: {
        label: 'Peak-Hour Demo Dataset (Synthetic)',
        roads: [
          { id: 'R_TRN_IN', from: EXTERNAL_NODE, to: 'TRN', isKnown: true, flow: 2400 },
          { id: 'R_TRN_OUT', from: 'TRN', to: EXTERNAL_NODE, isKnown: true, flow: 500 },
          { id: 'R1', from: 'TRN', to: 'BNG', isKnown: false, flow: null },
          { id: 'R_BNG_IN', from: EXTERNAL_NODE, to: 'BNG', isKnown: true, flow: 600 },
          { id: 'R2', from: 'BNG', to: 'KRP', isKnown: false, flow: null },
          { id: 'R_KRP_OUT', from: 'KRP', to: EXTERNAL_NODE, isKnown: true, flow: 1100 },
          { id: 'R3', from: 'KRP', to: 'TIN', isKnown: false, flow: null },
          { id: 'R_TIN_OUT', from: 'TIN', to: EXTERNAL_NODE, isKnown: true, flow: 1400 },
        ],
      },
      offpeak: {
        label: 'Off-Peak-Hour Demo Dataset (Synthetic)',
        roads: [
          { id: 'R_TRN_IN', from: EXTERNAL_NODE, to: 'TRN', isKnown: true, flow: 1050 },
          { id: 'R_TRN_OUT', from: 'TRN', to: EXTERNAL_NODE, isKnown: true, flow: 250 },
          { id: 'R1', from: 'TRN', to: 'BNG', isKnown: false, flow: null },
          { id: 'R_BNG_IN', from: EXTERNAL_NODE, to: 'BNG', isKnown: true, flow: 250 },
          { id: 'R2', from: 'BNG', to: 'KRP', isKnown: false, flow: null },
          { id: 'R_KRP_OUT', from: 'KRP', to: EXTERNAL_NODE, isKnown: true, flow: 450 },
          { id: 'R3', from: 'KRP', to: 'TIN', isKnown: false, flow: null },
          { id: 'R_TIN_OUT', from: 'TIN', to: EXTERNAL_NODE, isKnown: true, flow: 600 },
        ],
      },
    },
  },
];

/**
 * Three official mathematical Bengaluru simulation presets covering:
 * 1. Unique Solution
 * 2. Infinitely Many Solutions
 * 3. Inconsistent System (No Solution)
 */
export const BENGALURU_SIMULATIONS = [
  {
    key: 'sim-unique',
    shortLabel: 'Simulation 1: Outer Ring Road (Unique Solution)',
    classificationTarget: 'UNIQUE',
    scenarioKey: 'orr',
    datasetKey: 'peak',
    networkName: 'Bengaluru Sim 1 — Outer Ring Road (Unique Solution)',
    description:
      'Synthetic peak-hour counts along Central Silk Board → Iblur → Bellandur → Kadubeesanahalli → Marathahalli → KR Puram yield 5 uniquely determined unknown corridor flows.',
    junctions: JSON.parse(JSON.stringify(BENGALURU_SCENARIOS[0].junctions)),
    roads: JSON.parse(JSON.stringify(BENGALURU_SCENARIOS[0].datasets.peak.roads)),
  },
  {
    key: 'sim-multiple',
    shortLabel: 'Simulation 2: Central-East Parallel Bypass (Multiple Solutions)',
    classificationTarget: 'MULTIPLE',
    scenarioKey: 'custom',
    datasetKey: 'peak',
    networkName: 'Bengaluru Sim 2 — Trinity to Benniganahalli (Multiple Solutions)',
    description:
      'Two parallel unknown routes (R1 Main Corridor and R2 Service/Bypass Lane) connect Trinity Circle to Benniganahalli Junction with 1800 veh/hr synthetic inflow/outflow, producing R1 + R2 = 1800 (rank 1 < 2 unknowns).',
    junctions: [makeJunction('TRN', 220, 215), makeJunction('BNG', 530, 215)],
    roads: [
      { id: 'R_TRN_IN', from: EXTERNAL_NODE, to: 'TRN', isKnown: true, flow: 1800 },
      { id: 'R1', from: 'TRN', to: 'BNG', isKnown: false, flow: null },
      { id: 'R2', from: 'TRN', to: 'BNG', isKnown: false, flow: null },
      { id: 'R_BNG_OUT', from: 'BNG', to: EXTERNAL_NODE, isKnown: true, flow: 1800 },
    ],
  },
  {
    key: 'sim-inconsistent',
    shortLabel: 'Simulation 3: Northern Corridor Sensor Mismatch (No Solution)',
    classificationTarget: 'NO_SOLUTION',
    scenarioKey: 'custom',
    datasetKey: 'peak',
    networkName: 'Bengaluru Sim 3 — Hebbal to Mekhri Circle (No Solution)',
    description:
      'Synthetic sensor mismatch: Hebbal Junction sends 2200 veh/hr onto R1 toward Mekhri Circle, while Mekhri Circle records 2650 veh/hr exiting (R1 = 2200 and R1 = 2650), creating an inconsistent system.',
    junctions: [makeJunction('HBL', 220, 215), makeJunction('MKC', 530, 215)],
    roads: [
      { id: 'R_HBL_IN', from: EXTERNAL_NODE, to: 'HBL', isKnown: true, flow: 2200 },
      { id: 'R1', from: 'HBL', to: 'MKC', isKnown: false, flow: null },
      { id: 'R_MKC_OUT', from: 'MKC', to: EXTERNAL_NODE, isKnown: true, flow: 2650 },
    ],
  },
];

export function buildNetworkFromScenario(scenarioKey, datasetKey = 'peak') {
  const scenario = BENGALURU_SCENARIOS.find((s) => s.key === scenarioKey);
  if (!scenario) return null;
  const ds = scenario.datasets[datasetKey] || scenario.datasets.peak;
  return {
    scenarioKey: scenario.key,
    datasetKey: datasetKey in scenario.datasets ? datasetKey : 'peak',
    networkName: `${scenario.networkName} (${datasetKey === 'offpeak' ? 'Off-Peak Demo' : 'Peak-Hour Demo'})`,
    junctions: JSON.parse(JSON.stringify(scenario.junctions)),
    roads: JSON.parse(JSON.stringify(ds.roads)),
  };
}

/**
 * Build a solvable 3-junction corridor network centered on any given Bengaluru area name
 * (matched to verified real coordinates when recognized, or a schematic local corridor otherwise).
 * Uses clearly labelled synthetic demonstration counts (vehicles/hour).
 */
export function buildNetworkFromAreaName(rawAreaName, datasetKey = 'peak') {
  const query = String(rawAreaName || '').trim();
  if (!query) return null;
  const norm = query.toLowerCase();

  // Check if the query directly names one of the three main corridor presets
  if (norm.includes('outer ring road') || norm === 'orr') {
    return buildNetworkFromScenario('orr', datasetKey);
  }
  if (norm.includes('northern bengaluru') || norm === 'north bengaluru') {
    return buildNetworkFromScenario('north', datasetKey);
  }
  if (norm.includes('central and eastern') || norm.includes('central-east')) {
    return buildNetworkFromScenario('central-east', datasetKey);
  }

  // Match against the 26 verified Bengaluru areas (exact ID/name, startsWith, or >=3-char substring)
  const matched =
    ALL_BENGALURU_AREAS.find((loc) => loc.name.toLowerCase() === norm || loc.id.toLowerCase() === norm) ||
    (norm.length >= 3
      ? ALL_BENGALURU_AREAS.find(
          (loc) =>
            loc.name.toLowerCase().includes(norm) ||
            norm.includes(loc.name.toLowerCase().replace(' junction', ''))
        )
      : null);

  const isOffPeak = datasetKey === 'offpeak';
  const fIn1 = isOffPeak ? 950 : 1800;
  const fOut1 = isOffPeak ? 250 : 450;
  const fInCenter = isOffPeak ? 350 : 650;
  const fOut2 = isOffPeak ? 1050 : 2000;

  if (matched) {
    // Pick the 2 nearest distinct Bengaluru junctions for realistic neighboring connections
    const neighbors = BENGALURU_LOCATIONS.filter((l) => l.id !== matched.id)
      .map((l) => ({
        loc: l,
        dist: Math.hypot(l.lat - matched.lat, l.lng - matched.lng),
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 2)
      .map((item) => item.loc);

    const [n1, n2] = neighbors;
    const j1 = { id: n1.id, label: n1.name, lat: n1.lat, lng: n1.lng, x: 150, y: 225 };
    const jCenter = { id: matched.id, label: matched.name, lat: matched.lat, lng: matched.lng, x: 430, y: 225 };
    const j2 = { id: n2.id, label: n2.name, lat: n2.lat, lng: n2.lng, x: 710, y: 225 };

    return {
      scenarioKey: 'custom',
      datasetKey: isOffPeak ? 'offpeak' : 'peak',
      networkName: `${matched.name} Area Network (Synthetic Demo)`,
      junctions: [j1, jCenter, j2],
      roads: [
        { id: `R_${j1.id}_IN`, from: EXTERNAL_NODE, to: j1.id, isKnown: true, flow: fIn1 },
        { id: `R_${j1.id}_OUT`, from: j1.id, to: EXTERNAL_NODE, isKnown: true, flow: fOut1 },
        { id: 'R1', from: j1.id, to: jCenter.id, isKnown: false, flow: null },
        { id: `R_${jCenter.id}_IN`, from: EXTERNAL_NODE, to: jCenter.id, isKnown: true, flow: fInCenter },
        { id: 'R2', from: jCenter.id, to: j2.id, isKnown: false, flow: null },
        { id: `R_${j2.id}_OUT`, from: j2.id, to: EXTERNAL_NODE, isKnown: true, flow: fOut2 },
      ],
    };
  }

  // Fallback for any custom area name outside the catalog (schematic, no invented GPS coords)
  return {
    scenarioKey: 'custom',
    datasetKey: isOffPeak ? 'offpeak' : 'peak',
    networkName: `${query} Local Network (Synthetic Demo)`,
    junctions: [
      { id: 'J1', label: `${query} Entry`, lat: null, lng: null, x: 150, y: 225 },
      { id: 'J2', label: `${query} Hub`, lat: null, lng: null, x: 430, y: 225 },
      { id: 'J3', label: `${query} Exit`, lat: null, lng: null, x: 710, y: 225 },
    ],
    roads: [
      { id: 'R_IN', from: EXTERNAL_NODE, to: 'J1', isKnown: true, flow: fIn1 },
      { id: 'R_EXIT1', from: 'J1', to: EXTERNAL_NODE, isKnown: true, flow: fOut1 },
      { id: 'R1', from: 'J1', to: 'J2', isKnown: false, flow: null },
      { id: 'R_FEED', from: EXTERNAL_NODE, to: 'J2', isKnown: true, flow: fInCenter },
      { id: 'R2', from: 'J2', to: 'J3', isKnown: false, flow: null },
      { id: 'R_OUT', from: 'J3', to: EXTERNAL_NODE, isKnown: true, flow: fOut2 },
    ],
  };
}
