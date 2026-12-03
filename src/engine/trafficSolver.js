/**
 * Digital Dynamos — City Traffic Flow Solver
 * Mathematical Equation Generator, Gaussian Elimination (Partial Pivoting + RREF),
 * Validation Engine, and Verification Engine.
 */

export const EPSILON = 1e-9;
export const VERIFY_TOLERANCE = 1e-6;
export const EXTERNAL_NODE = 'EXTERNAL';

/**
 * Clean tiny floating-point noise near zero or near integers.
 */
export function cleanNumber(value, eps = EPSILON) {
  if (Math.abs(value) < eps) return 0;
  const rounded = Math.round(value * 1e9) / 1e9;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
    return Math.round(rounded);
  }
  return rounded;
}

/**
 * Format a number cleanly for mathematical display.
 */
export function formatNumber(value) {
  const cleaned = cleanNumber(value);
  if (Object.is(cleaned, -0)) return '0';
  if (Number.isInteger(cleaned)) return String(cleaned);
  return String(Number(cleaned.toFixed(4)));
}

/**
 * Format a number inside an arithmetic expression (wrapping negatives in parens).
 */
function formatTermValue(value) {
  const cleaned = cleanNumber(value);
  const str = formatNumber(cleaned);
  return cleaned < 0 ? `(${str})` : str;
}

/**
 * Validate a traffic network before generating equations or solving.
 * @param {{ networkName?: string, junctions: Array, roads: Array }} network
 * @returns {{ isValid: boolean, errors: string[], warnings: string[], isolatedJunctions: string[], disconnectedComponents: number }}
 */
export function validateNetwork(network) {
  const errors = [];
  const warnings = [];
  const junctions = Array.isArray(network?.junctions) ? network.junctions : [];
  const roads = Array.isArray(network?.roads) ? network.roads : [];

  if (junctions.length === 0) {
    errors.push('The traffic network is empty. Add at least one junction (e.g., J1) to begin.');
  }

  if (roads.length === 0) {
    errors.push('No roads exist in the network. Add at least one road to establish traffic flow equations.');
  }

  // Check junction IDs for emptiness, reserved names, and duplicates
  const junctionIdMap = new Map();
  for (const j of junctions) {
    const id = (j.id || '').trim();
    if (!id) {
      errors.push('Every junction must have a non-empty unique ID.');
      continue;
    }
    if (id.toUpperCase() === EXTERNAL_NODE) {
      errors.push(`"${EXTERNAL_NODE}" is reserved for city boundary entry/exit and cannot be used as a junction ID.`);
      continue;
    }
    if (junctionIdMap.has(id)) {
      errors.push(`Duplicate junction ID detected: "${id}". Junction IDs must be unique.`);
    } else {
      junctionIdMap.set(id, j);
    }
  }

  // Check road IDs, connections, and flow values
  const roadIdSet = new Set();
  const junctionDegree = new Map();
  for (const id of junctionIdMap.keys()) {
    junctionDegree.set(id, 0);
  }

  for (const r of roads) {
    const id = (r.id || '').trim();
    if (!id) {
      errors.push('Every road must have a non-empty unique ID.');
    } else if (roadIdSet.has(id)) {
      errors.push(`Duplicate road ID detected: "${id}". Road IDs must be unique.`);
    } else {
      roadIdSet.add(id);
    }

    const from = (r.from || '').trim();
    const to = (r.to || '').trim();

    if (!from || !to) {
      errors.push(`Road "${id || '(unnamed)'}" is missing an origin or destination.`);
      continue;
    }

    if (from === EXTERNAL_NODE && to === EXTERNAL_NODE) {
      errors.push(`Road "${id}" cannot have both origin and destination set to External Boundary.`);
    } else if (from === to) {
      errors.push(`Road "${id}" cannot connect junction "${from}" to itself (self-loop).`);
    }

    if (from !== EXTERNAL_NODE) {
      if (!junctionIdMap.has(from)) {
        errors.push(`Road "${id}" references non-existent origin junction "${from}".`);
      } else {
        junctionDegree.set(from, (junctionDegree.get(from) || 0) + 1);
      }
    }

    if (to !== EXTERNAL_NODE) {
      if (!junctionIdMap.has(to)) {
        errors.push(`Road "${id}" references non-existent destination junction "${to}".`);
      } else {
        junctionDegree.set(to, (junctionDegree.get(to) || 0) + 1);
      }
    }

    if (r.isKnown) {
      const raw = r.flow;
      if (raw === '' || raw === null || raw === undefined) {
        errors.push(`Known road "${id}" is missing a numeric traffic flow value.`);
      } else {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          errors.push(`Road "${id}" has an invalid traffic flow value ("${raw}"). Enter a valid number.`);
        } else if (num < 0) {
          errors.push(`Road "${id}" has a negative traffic flow (${num}). Traffic counts cannot be negative.`);
        }
      }
    }
  }

  // Detect junctions with no connected roads
  const isolatedJunctions = [];
  for (const [id, degree] of junctionDegree.entries()) {
    if (degree === 0) {
      isolatedJunctions.push(id);
    }
  }

  if (isolatedJunctions.length > 0) {
    errors.push(
      `Disconnected junction${isolatedJunctions.length > 1 ? 's' : ''} with no connected roads: ${isolatedJunctions.join(', ')}. Connect at least one road or remove ${isolatedJunctions.length > 1 ? 'them' : 'it'}.`
    );
  }

  // Detect multiple disconnected components among junctions that do have roads
  let disconnectedComponents = 0;
  if (junctionIdMap.size > 0) {
    const adj = new Map();
    for (const id of junctionIdMap.keys()) adj.set(id, new Set());
    for (const r of roads) {
      if (
        r.from !== EXTERNAL_NODE &&
        r.to !== EXTERNAL_NODE &&
        junctionIdMap.has(r.from) &&
        junctionIdMap.has(r.to)
      ) {
        adj.get(r.from).add(r.to);
        adj.get(r.to).add(r.from);
      }
    }
    const visited = new Set();
    for (const id of junctionIdMap.keys()) {
      if (!visited.has(id)) {
        disconnectedComponents++;
        const queue = [id];
        visited.add(id);
        while (queue.length > 0) {
          const curr = queue.shift();
          for (const nxt of adj.get(curr)) {
            if (!visited.has(nxt)) {
              visited.add(nxt);
              queue.push(nxt);
            }
          }
        }
      }
    }
    if (disconnectedComponents > 1 && isolatedJunctions.length === 0) {
      warnings.push(
        `Network contains ${disconnectedComponents} separate disconnected sub-networks. Each sub-network will be solved independently within the same system.`
      );
    }
  }

  // Check if there are no unknown variables
  const unknownCount = roads.filter((r) => !r.isKnown).length;
  if (roads.length > 0 && unknownCount === 0 && errors.length === 0) {
    warnings.push('All road traffic flows are known (0 unknown variables). The solver will verify flow conservation at every junction.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    isolatedJunctions,
    disconnectedComponents,
  };
}

/**
 * Generate conservation-of-flow equations for every junction.
 * Rule: Total Incoming Traffic - Total Outgoing Traffic = 0
 */
export function generateEquations(network) {
  const junctions = Array.isArray(network?.junctions) ? network.junctions : [];
  const roads = Array.isArray(network?.roads) ? network.roads : [];

  return junctions.map((junction) => {
    const incoming = roads.filter((r) => r.to === junction.id);
    const outgoing = roads.filter((r) => r.from === junction.id);

    const terms = [];
    const symbolicTerms = [];

    for (const r of incoming) {
      const label = r.isKnown ? formatTermValue(Number(r.flow) || 0) : r.id;
      terms.push({ sign: 1, road: r, display: label });
      symbolicTerms.push({ sign: 1, display: r.id });
    }
    for (const r of outgoing) {
      const label = r.isKnown ? formatTermValue(Number(r.flow) || 0) : r.id;
      terms.push({ sign: -1, road: r, display: label });
      symbolicTerms.push({ sign: -1, display: r.id });
    }

    const formatExpr = (termList) => {
      if (termList.length === 0) return '0';
      return termList
        .map((t, idx) => {
          if (idx === 0) {
            return t.sign === 1 ? t.display : `-${t.display}`;
          }
          return t.sign === 1 ? ` + ${t.display}` : ` - ${t.display}`;
        })
        .join('');
    };

    const lhsExpression = formatExpr(terms);
    const symbolicLhs = formatExpr(symbolicTerms);

    return {
      junctionId: junction.id,
      junctionLabel: junction.label || junction.id,
      incoming,
      outgoing,
      terms,
      lhsExpression,
      equationText: `${lhsExpression} = 0`,
      symbolicEquationText: `${symbolicLhs} = 0`,
    };
  });
}

/**
 * Build linear system A * x = b from generated equations.
 */
export function buildLinearSystem(network, equations) {
  const roads = Array.isArray(network?.roads) ? network.roads : [];
  const unknownRoads = roads.filter((r) => !r.isKnown);
  const variableNames = unknownRoads.map((r) => r.id);
  const varIndex = new Map(variableNames.map((name, idx) => [name, idx]));

  const A = [];
  const b = [];

  for (const eq of equations) {
    const row = new Array(variableNames.length).fill(0);
    let rhs = 0;

    for (const r of eq.incoming) {
      if (r.isKnown) {
        rhs -= Number(r.flow);
      } else {
        const idx = varIndex.get(r.id);
        if (idx !== undefined) row[idx] += 1;
      }
    }

    for (const r of eq.outgoing) {
      if (r.isKnown) {
        rhs += Number(r.flow);
      } else {
        const idx = varIndex.get(r.id);
        if (idx !== undefined) row[idx] -= 1;
      }
    }

    A.push(row.map((v) => cleanNumber(v)));
    b.push(cleanNumber(rhs));
  }

  return {
    A,
    b,
    variableNames,
    unknownRoads,
    augmentedMatrix: A.map((row, i) => [...row, b[i]]),
  };
}

/**
 * Solve linear system Ax = b using Gaussian Elimination with Partial Pivoting
 * reduced to Reduced Row Echelon Form (RREF).
 */
export function solveLinearSystem(A, b, variableNames) {
  const m = A.length;
  const k = variableNames.length;

  // Edge case: 0 unknown variables
  if (k === 0) {
    const inconsistentRows = [];
    for (let i = 0; i < m; i++) {
      if (Math.abs(b[i]) > EPSILON) {
        inconsistentRows.push(i);
      }
    }
    const isConsistent = inconsistentRows.length === 0;
    return {
      classification: isConsistent ? 'ALL_KNOWN_BALANCED' : 'NO_SOLUTION',
      rankA: 0,
      rankAugmented: isConsistent ? 0 : 1,
      numUnknowns: 0,
      pivotVariables: [],
      freeVariables: [],
      dependentVariables: [],
      values: {},
      parametricForm: {},
      sampleAssignment: {},
      negativeVariables: [],
      isPhysicallyValid: isConsistent,
      rrefMatrix: b.map((val) => [cleanNumber(val)]),
      inconsistentRows,
      steps: [
        {
          title: 'Zero Unknown Variables',
          description: isConsistent
            ? 'No unknown variables exist; every junction satisfies conservation of flow (0 = 0 residual).'
            : 'No unknown variables exist, and one or more junctions violate conservation of flow.',
          matrix: b.map((val) => [cleanNumber(val)]),
        },
      ],
    };
  }

  // Build mutable augmented matrix M = [A | b]
  const M = A.map((row, i) => [...row.map(Number), Number(b[i])]);
  const steps = [
    {
      title: 'Initial Augmented Matrix [A | b]',
      description: `Constructed ${m}×${k + 1} augmented matrix from ${m} junction conservation equation${m === 1 ? '' : 's'} and ${k} unknown variable${k === 1 ? '' : 's'}.`,
      matrix: M.map((r) => r.map((v) => cleanNumber(v))),
    },
  ];

  let pivotRow = 0;
  const pivotCols = [];
  const pivotRowForCol = new Map();

  for (let col = 0; col < k && pivotRow < m; col++) {
    // Partial pivoting: select row with maximum absolute value in current column
    let maxRow = pivotRow;
    let maxVal = Math.abs(M[pivotRow][col]);
    for (let r = pivotRow + 1; r < m; r++) {
      const candidate = Math.abs(M[r][col]);
      if (candidate > maxVal) {
        maxVal = candidate;
        maxRow = r;
      }
    }

    if (maxVal <= EPSILON) {
      // Zero pivot column -> free variable
      for (let r = pivotRow; r < m; r++) {
        M[r][col] = 0;
      }
      continue;
    }

    // Swap rows if needed
    if (maxRow !== pivotRow) {
      const temp = M[pivotRow];
      M[pivotRow] = M[maxRow];
      M[maxRow] = temp;
      steps.push({
        title: `Partial Pivoting (Swap R${pivotRow + 1} ↔ R${maxRow + 1})`,
        description: `Swapped row ${pivotRow + 1} and row ${maxRow + 1} to place the largest pivot (${formatNumber(M[pivotRow][col])}) in column ${variableNames[col]}.`,
        matrix: M.map((r) => r.map((v) => cleanNumber(v))),
      });
    }

    // Scale pivot row so pivot becomes 1
    const pivotVal = M[pivotRow][col];
    if (Math.abs(pivotVal - 1) > EPSILON) {
      for (let c = col; c <= k; c++) {
        M[pivotRow][c] = M[pivotRow][c] / pivotVal;
      }
      M[pivotRow][col] = 1;
    }

    // Eliminate column entries above and below pivot (Gauss-Jordan RREF)
    let eliminated = false;
    for (let r = 0; r < m; r++) {
      if (r === pivotRow) continue;
      const factor = M[r][col];
      if (Math.abs(factor) > EPSILON) {
        eliminated = true;
        for (let c = col; c <= k; c++) {
          M[r][c] -= factor * M[pivotRow][c];
        }
        M[r][col] = 0;
      } else {
        M[r][col] = 0;
      }
    }

    if (eliminated || Math.abs(pivotVal - 1) > EPSILON) {
      steps.push({
        title: `Eliminate Column ${variableNames[col]} (Pivot Row R${pivotRow + 1})`,
        description: `Normalized R${pivotRow + 1} and eliminated ${variableNames[col]} from all other rows.`,
        matrix: M.map((r) => r.map((v) => cleanNumber(v))),
      });
    }

    pivotCols.push(col);
    pivotRowForCol.set(col, pivotRow);
    pivotRow++;
  }

  // Clean near-zero floating point artifacts
  const rrefMatrix = M.map((row) => row.map((val) => cleanNumber(val)));

  const rankA = pivotCols.length;
  const inconsistentRows = [];
  for (let r = rankA; r < m; r++) {
    if (Math.abs(rrefMatrix[r][k]) > EPSILON) {
      inconsistentRows.push(r);
    }
  }

  const rankAugmented = inconsistentRows.length > 0 ? rankA + 1 : rankA;

  const pivotVariables = pivotCols.map((c) => variableNames[c]);
  const freeCols = [];
  for (let c = 0; c < k; c++) {
    if (!pivotCols.includes(c)) freeCols.push(c);
  }
  const freeVariables = freeCols.map((c) => variableNames[c]);

  // Case 2: No Solution (Inconsistent)
  if (rankA < rankAugmented) {
    const contradictionEquations = inconsistentRows.map(
      (r) => `RREF Row ${r + 1}: 0 = ${formatNumber(rrefMatrix[r][k])}`
    );
    return {
      classification: 'NO_SOLUTION',
      rankA,
      rankAugmented,
      numUnknowns: k,
      pivotVariables,
      freeVariables,
      dependentVariables: pivotVariables,
      values: {},
      parametricForm: {},
      sampleAssignment: {},
      negativeVariables: [],
      isPhysicallyValid: false,
      rrefMatrix,
      inconsistentRows,
      contradictionEquations,
      steps,
    };
  }

  // Case 1: Unique Solution
  if (rankA === k) {
    const values = {};
    for (const col of pivotCols) {
      const r = pivotRowForCol.get(col);
      values[variableNames[col]] = cleanNumber(rrefMatrix[r][k]);
    }
    const negativeVariables = variableNames.filter((v) => values[v] < -EPSILON);
    return {
      classification: 'UNIQUE',
      rankA,
      rankAugmented,
      numUnknowns: k,
      pivotVariables,
      freeVariables: [],
      dependentVariables: pivotVariables,
      values,
      parametricForm: {},
      sampleAssignment: { ...values },
      negativeVariables,
      isPhysicallyValid: negativeVariables.length === 0,
      rrefMatrix,
      inconsistentRows: [],
      steps,
    };
  }

  // Case 3: Multiple (Infinitely Many) Solutions
  const parametricForm = {};
  const paramNames = new Map();
  freeCols.forEach((col, idx) => {
    const param = freeCols.length === 1 ? 't' : `t${idx + 1}`;
    paramNames.set(col, param);
    const varName = variableNames[col];
    parametricForm[varName] = {
      type: 'free',
      parameter: param,
      constant: 0,
      coefficients: [{ variable: varName, parameter: param, coeff: 1 }],
      expression: `${param} (free parameter, ${varName} ∈ ℝ)`,
      variableExpression: `${varName} (free)`,
    };
  });

  // Express each dependent variable in terms of constant and free variables
  for (const col of pivotCols) {
    const r = pivotRowForCol.get(col);
    const varName = variableNames[col];
    const constant = cleanNumber(rrefMatrix[r][k]);
    const coeffs = [];
    for (const fCol of freeCols) {
      const cVal = cleanNumber(-rrefMatrix[r][fCol]);
      if (Math.abs(cVal) > EPSILON) {
        coeffs.push({
          variable: variableNames[fCol],
          parameter: paramNames.get(fCol),
          coeff: cVal,
        });
      }
    }

    const buildExpr = (useParam) => {
      const parts = [];
      if (Math.abs(constant) > EPSILON || coeffs.length === 0) {
        parts.push(formatNumber(constant));
      }
      for (const term of coeffs) {
        const sym = useParam ? term.parameter : term.variable;
        const absCoeff = Math.abs(term.coeff);
        const coeffStr = Math.abs(absCoeff - 1) <= EPSILON ? '' : `${formatNumber(absCoeff)}·`;
        if (parts.length === 0) {
          parts.push(term.coeff < 0 ? `-${coeffStr}${sym}` : `${coeffStr}${sym}`);
        } else {
          parts.push(term.coeff < 0 ? ` - ${coeffStr}${sym}` : ` + ${coeffStr}${sym}`);
        }
      }
      return parts.join('');
    };

    parametricForm[varName] = {
      type: 'dependent',
      constant,
      coefficients: coeffs,
      expression: buildExpr(true),
      variableExpression: buildExpr(false),
    };
  }

  // Generate a concrete sample assignment (setting free parameters = 0) for equation verification
  const sampleAssignment = {};
  for (const col of freeCols) {
    sampleAssignment[variableNames[col]] = 0;
  }
  for (const col of pivotCols) {
    const r = pivotRowForCol.get(col);
    sampleAssignment[variableNames[col]] = cleanNumber(rrefMatrix[r][k]);
  }

  return {
    classification: 'MULTIPLE',
    rankA,
    rankAugmented,
    numUnknowns: k,
    pivotVariables,
    freeVariables,
    dependentVariables: pivotVariables,
    values: {},
    parametricForm,
    sampleAssignment,
    negativeVariables: [],
    isPhysicallyValid: true,
    rrefMatrix,
    inconsistentRows: [],
    steps,
  };
}

/**
 * Substitute calculated values back into every original junction equation and verify conservation.
 */
export function verifySolution(equations, solution) {
  if (solution.classification === 'NO_SOLUTION') {
    const rows = equations.map((eq) => ({
      junctionId: eq.junctionId,
      originalEquation: eq.equationText,
      substitutedExpression: eq.lhsExpression,
      calculatedResult: null,
      status: 'Unverified (Inconsistent)',
      isVerified: false,
    }));
    return {
      allVerified: false,
      tolerance: VERIFY_TOLERANCE,
      rows,
      note: 'Because the linear system is inconsistent, no single set of traffic flow values satisfies all junction equations simultaneously.',
    };
  }

  const assignment =
    solution.classification === 'MULTIPLE' ? solution.sampleAssignment : solution.values;

  const rows = equations.map((eq) => {
    let residual = 0;
    const substitutedTerms = eq.terms.map((t) => {
      const val = t.road.isKnown ? Number(t.road.flow) : Number(assignment[t.road.id] ?? 0);
      residual += t.sign * val;
      return {
        sign: t.sign,
        display: formatTermValue(val),
      };
    });

    const substitutedExpression =
      substitutedTerms.length === 0
        ? '0'
        : substitutedTerms
            .map((t, idx) => {
              if (idx === 0) return t.sign === 1 ? t.display : `-${t.display}`;
              return t.sign === 1 ? ` + ${t.display}` : ` - ${t.display}`;
            })
            .join('');

    const cleanResidual = cleanNumber(residual, VERIFY_TOLERANCE);
    const isVerified = Math.abs(residual) <= VERIFY_TOLERANCE;

    return {
      junctionId: eq.junctionId,
      originalEquation: eq.equationText,
      substitutedExpression,
      calculatedResult: cleanResidual,
      status: isVerified ? 'Verified' : 'Mismatch',
      isVerified,
    };
  });

  return {
    allVerified: rows.every((r) => r.isVerified),
    tolerance: VERIFY_TOLERANCE,
    rows,
    sampleUsed: solution.classification === 'MULTIPLE' ? assignment : null,
    note:
      solution.classification === 'MULTIPLE'
        ? `Verified using sample assignment (${Object.entries(assignment)
            .map(([k, v]) => `${k} = ${formatNumber(v)}`)
            .join(', ')}). Every equation holds identically for all parameter values.`
        : 'All junction conservation equations were checked by substituting the solved flow values into Total Incoming − Total Outgoing.',
  };
}

/**
 * Compute incoming, outgoing, and balance totals per junction (in vehicles/hour).
 */
export function computeJunctionAnalysis(equations, solution) {
  const cls = solution?.classification;
  const resolvedValues =
    cls === 'UNIQUE'
      ? solution.values
      : cls === 'MULTIPLE'
      ? solution.sampleAssignment
      : null;

  return equations.map((eq) => {
    let knownIncoming = 0;
    let knownOutgoing = 0;
    let unknownIncomingCount = 0;
    let unknownOutgoingCount = 0;
    let totalIncoming = 0;
    let totalOutgoing = 0;
    let allResolved = cls !== 'NO_SOLUTION';

    for (const r of eq.incoming) {
      if (r.isKnown) {
        const val = Number(r.flow) || 0;
        knownIncoming += val;
        totalIncoming += val;
      } else {
        unknownIncomingCount++;
        if (resolvedValues && resolvedValues[r.id] !== undefined) {
          totalIncoming += Number(resolvedValues[r.id]);
        } else {
          allResolved = false;
        }
      }
    }

    for (const r of eq.outgoing) {
      if (r.isKnown) {
        const val = Number(r.flow) || 0;
        knownOutgoing += val;
        totalOutgoing += val;
      } else {
        unknownOutgoingCount++;
        if (resolvedValues && resolvedValues[r.id] !== undefined) {
          totalOutgoing += Number(resolvedValues[r.id]);
        } else {
          allResolved = false;
        }
      }
    }

    const cleanIn = allResolved ? cleanNumber(totalIncoming, VERIFY_TOLERANCE) : null;
    const cleanOut = allResolved ? cleanNumber(totalOutgoing, VERIFY_TOLERANCE) : null;
    const balance =
      cleanIn !== null && cleanOut !== null
        ? cleanNumber(cleanIn - cleanOut, VERIFY_TOLERANCE)
        : null;

    let balanceStatus = 'Balanced';
    if (cls === 'NO_SOLUTION') {
      balanceStatus = 'Inconsistent';
    } else if (cls === 'MULTIPLE') {
      balanceStatus =
        unknownIncomingCount + unknownOutgoingCount > 0 ? 'Parametric (Balanced Sample)' : 'Balanced';
    } else if (balance === null) {
      balanceStatus = 'Unresolved';
    } else if (Math.abs(balance) > VERIFY_TOLERANCE) {
      balanceStatus = 'Unbalanced';
    }

    return {
      junctionId: eq.junctionId,
      junctionLabel: eq.junctionLabel,
      knownIncoming: cleanNumber(knownIncoming),
      knownOutgoing: cleanNumber(knownOutgoing),
      unknownIncomingCount,
      unknownOutgoingCount,
      incomingTotal: cleanIn,
      outgoingTotal: cleanOut,
      balance,
      balanceStatus,
      isSampleValue: cls === 'MULTIPLE',
    };
  });
}

/**
 * Full end-to-end solver pipeline:
 * 1. Validate network
 * 2. Generate equations
 * 3. Build matrix Ax = b
 * 4. Solve with Gaussian elimination + RREF
 * 5. Verify results
 */
export function solveTrafficNetwork(network, options = { strictValidation: true }) {
  const validation = validateNetwork(network);

  if (options.strictValidation && !validation.isValid) {
    return {
      success: false,
      validation,
      equations: generateEquations(network),
      system: null,
      solution: null,
      verification: null,
      junctionAnalysis: [],
      solvedAt: new Date().toISOString(),
    };
  }

  const equations = generateEquations(network);
  const system = buildLinearSystem(network, equations);
  const solution = solveLinearSystem(system.A, system.b, system.variableNames);
  if (solution.classification === 'NO_SOLUTION') {
    const extIn = (network.roads || [])
      .filter((r) => r.from === EXTERNAL_NODE && r.isKnown)
      .reduce((sum, r) => sum + (Number(r.flow) || 0), 0);
    const extOut = (network.roads || [])
      .filter((r) => r.to === EXTERNAL_NODE && r.isKnown)
      .reduce((sum, r) => sum + (Number(r.flow) || 0), 0);
    const netDiff = cleanNumber(extIn - extOut);
    const imbalancedZeroUnknown = equations
      .filter((eq) => eq.incoming.every((r) => r.isKnown) && eq.outgoing.every((r) => r.isKnown))
      .filter((eq) => {
        const inSum = eq.incoming.reduce((s, r) => s + Number(r.flow), 0);
        const outSum = eq.outgoing.reduce((s, r) => s + Number(r.flow), 0);
        return Math.abs(inSum - outSum) > VERIFY_TOLERANCE;
      })
      .map((eq) => `${eq.junctionId} (${eq.equationText})`);

    const parts = [];
    if (solution.contradictionEquations?.length) {
      parts.push(`Row reduction produced ${solution.contradictionEquations.join('; ')}.`);
    }
    if (imbalancedZeroUnknown.length > 0) {
      parts.push(`Known-only imbalance at ${imbalancedZeroUnknown.join(', ')}.`);
    } else if (Math.abs(netDiff) > VERIFY_TOLERANCE) {
      parts.push(
        `Total known boundary inflow (${formatNumber(extIn)} veh/hr) does not match known boundary outflow (${formatNumber(extOut)} veh/hr; difference ${formatNumber(netDiff)} veh/hr).`
      );
    }
    solution.inconsistencySummary =
      parts.join(' ') || 'One or more junction conservation equations contradict each other.';
  }
  const verification = verifySolution(equations, solution);
  const junctionAnalysis = computeJunctionAnalysis(equations, solution);

  return {
    success: true,
    validation,
    equations,
    system,
    solution,
    verification,
    junctionAnalysis,
    solvedAt: new Date().toISOString(),
  };
}
