import { EXTERNAL_NODE, formatNumber } from './trafficSolver.js';

export function getClassificationLabel(classification) {
  switch (classification) {
    case 'UNIQUE':
      return 'Unique Solution';
    case 'ALL_KNOWN_BALANCED':
      return 'Consistent (All Flows Known)';
    case 'MULTIPLE':
      return 'Multiple Solutions (Infinitely Many)';
    case 'NO_SOLUTION':
      return 'No Solution (Inconsistent System)';
    default:
      return 'Validation Error';
  }
}

export function generateTextReport(network, result) {
  const lines = [];
  lines.push('====================================================================');
  lines.push('DIGITAL DYNAMOS — CITY TRAFFIC FLOW SOLVER (BENGALURU EDITION)');
  lines.push('Smart Traffic Analysis & Mathematical Flow Prediction');
  lines.push('====================================================================');
  lines.push(`Network Name : ${network.networkName || 'Custom Bengaluru Network'}`);
  lines.push(`Generated At : ${new Date(result.solvedAt || Date.now()).toLocaleString()}`);
  lines.push(`Junctions    : ${network.junctions.length}`);
  lines.push(`Roads        : ${network.roads.length}`);
  lines.push('');

  lines.push('--- ROAD CONFIGURATION ---');
  for (const r of network.roads) {
    const fromLabel = r.from === EXTERNAL_NODE ? 'External Entry' : r.from;
    const toLabel = r.to === EXTERNAL_NODE ? 'External Exit' : r.to;
    const flowLabel = r.isKnown ? `${formatNumber(Number(r.flow))} veh/hr (Known)` : 'Unknown (?)';
    lines.push(`  ${r.id}: ${fromLabel} -> ${toLabel} | ${flowLabel}`);
  }
  lines.push('');

  lines.push('--- GENERATED CONSERVATION EQUATIONS (Incoming - Outgoing = 0) ---');
  for (const eq of result.equations || []) {
    lines.push(`  [${eq.junctionId} - ${eq.junctionLabel}] ${eq.equationText}`);
  }
  lines.push('');

  if (!result.success) {
    lines.push('--- VALIDATION ERRORS ---');
    for (const err of result.validation.errors) {
      lines.push(`  * ${err}`);
    }
    return lines.join('\n');
  }

  const sol = result.solution;
  lines.push('--- LINEAR SYSTEM & RANK ANALYSIS ---');
  lines.push(`  Classification : ${getClassificationLabel(sol.classification)}`);
  lines.push(`  Unknowns (n)   : ${sol.numUnknowns}`);
  lines.push(`  rank(A)        : ${sol.rankA}`);
  lines.push(`  rank([A | b])  : ${sol.rankAugmented}`);
  lines.push(`  Pivot Vars     : ${sol.pivotVariables.length ? sol.pivotVariables.join(', ') : 'None'}`);
  lines.push(`  Free Vars      : ${sol.freeVariables.length ? sol.freeVariables.join(', ') : 'None'}`);
  lines.push('');

  if (sol.classification === 'UNIQUE') {
    lines.push('--- CALCULATED UNKNOWN FLOWS ---');
    for (const [varName, val] of Object.entries(sol.values)) {
      const flag = val < 0 ? ' [WARNING: Physically invalid negative flow]' : '';
      lines.push(`  ${varName} = ${formatNumber(val)} vehicles/hour${flag}`);
    }
    lines.push('');
  } else if (sol.classification === 'MULTIPLE') {
    lines.push('--- PARAMETRIC SOLUTION ---');
    for (const [varName, info] of Object.entries(sol.parametricForm)) {
      lines.push(`  ${varName} = ${info.expression}`);
    }
    lines.push('');
  }

  if (result.junctionAnalysis?.length) {
    lines.push('--- PER-JUNCTION INCOMING / OUTGOING / BALANCE ---');
    for (const ja of result.junctionAnalysis) {
      const inStr = ja.incomingTotal === null ? 'Unresolved' : `${formatNumber(ja.incomingTotal)} veh/hr`;
      const outStr = ja.outgoingTotal === null ? 'Unresolved' : `${formatNumber(ja.outgoingTotal)} veh/hr`;
      const balStr = ja.balance === null ? 'N/A' : `${formatNumber(ja.balance)} veh/hr`;
      lines.push(
        `  [${ja.junctionId} - ${ja.junctionLabel}] In: ${inStr} | Out: ${outStr} | Balance: ${balStr} (${ja.balanceStatus})`
      );
    }
    lines.push('');
  }

  lines.push('--- VERIFICATION RESULTS ---');
  lines.push(`  Overall Status : ${result.verification.allVerified ? 'ALL EQUATIONS VERIFIED' : 'VERIFICATION FAILED'}`);
  for (const row of result.verification.rows) {
    const resStr = row.calculatedResult === null ? 'N/A' : formatNumber(row.calculatedResult);
    lines.push(`  [${row.junctionId}] ${row.substitutedExpression} = ${resStr} -> ${row.status}`);
  }
  lines.push('====================================================================');
  return lines.join('\n');
}

export function generateCsvReport(network, result) {
  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [
    ['Section', 'ID', 'Details', 'Value / Expression', 'Status'],
    ['Metadata', 'Network', network.networkName || 'Custom Bengaluru Network', new Date(result.solvedAt || Date.now()).toISOString(), getClassificationLabel(result.solution?.classification)],
  ];

  if (result.solution) {
    rows.push(['Rank Analysis', 'rank(A)', 'Coefficient Matrix Rank', result.solution.rankA, '']);
    rows.push(['Rank Analysis', 'rank([A|b])', 'Augmented Matrix Rank', result.solution.rankAugmented, '']);
    rows.push(['Rank Analysis', 'Unknowns', 'Number of Unknown Variables', result.solution.numUnknowns, '']);
  }

  for (const r of network.roads) {
    let resolved = r.isKnown ? formatNumber(Number(r.flow)) : 'Unresolved';
    let status = r.isKnown ? 'Known' : 'Unknown';
    if (!r.isKnown && result.solution?.classification === 'UNIQUE') {
      const val = result.solution.values[r.id];
      resolved = formatNumber(val);
      status = val < 0 ? 'Calculated (Negative - Physically Invalid)' : 'Calculated';
    } else if (!r.isKnown && result.solution?.classification === 'MULTIPLE') {
      resolved = result.solution.parametricForm[r.id]?.expression || 'Free';
      status = 'Parametric';
    }
    rows.push(['Road Flow', r.id, `${r.from} -> ${r.to}`, resolved, status]);
  }

  for (const ja of result.junctionAnalysis || []) {
    rows.push([
      'Junction Balance',
      ja.junctionId,
      ja.junctionLabel,
      `In=${ja.incomingTotal === null ? 'N/A' : formatNumber(ja.incomingTotal)}, Out=${ja.outgoingTotal === null ? 'N/A' : formatNumber(ja.outgoingTotal)}, Bal=${ja.balance === null ? 'N/A' : formatNumber(ja.balance)}`,
      ja.balanceStatus,
    ]);
  }

  for (const vRow of result.verification?.rows || []) {
    rows.push([
      'Verification',
      vRow.junctionId,
      vRow.originalEquation,
      `${vRow.substitutedExpression} = ${vRow.calculatedResult === null ? 'N/A' : formatNumber(vRow.calculatedResult)}`,
      vRow.status,
    ]);
  }

  return rows.map((line) => line.map(escapeCsv).join(',')).join('\n');
}

export function triggerFileDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
