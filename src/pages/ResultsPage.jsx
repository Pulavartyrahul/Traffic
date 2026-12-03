import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  GitBranch,
  Play,
  Printer,
  XCircle,
} from 'lucide-react';
import BengaluruMap from '../components/BengaluruMap.jsx';
import { formatNumber } from '../engine/trafficSolver.js';
import {
  generateCsvReport,
  generateTextReport,
  getClassificationLabel,
  triggerFileDownload,
} from '../engine/exportReport.js';

function MatrixView({ matrix, variableNames, isAugmented = true }) {
  if (!matrix || matrix.length === 0) {
    return (
      <div className="matrix-box">
        <div style={{ fontSize: '13px', color: '#94A3B8' }}>
          Empty matrix (0 equations or 0 unknown variables).
        </div>
      </div>
    );
  }

  return (
    <div className="matrix-box">
      <table className="matrix-table">
        <thead>
          <tr>
            {variableNames.map((v) => (
              <th key={v}>{v}</th>
            ))}
            {isAugmented && <th className="aug-col">b</th>}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.map((cell, cIdx) => {
                const isB = isAugmented && cIdx === row.length - 1;
                return (
                  <td key={cIdx} className={isB ? 'aug-col' : undefined}>
                    {formatNumber(cell)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CollapsibleCard({ title, subtitle, badge, isOpen, onToggle, children }) {
  return (
    <div className="card">
      <button type="button" className="collapsible-header" onClick={onToggle}>
        <div>
          <h2 className="card-title">{title}</h2>
          {subtitle && <p className="card-subtitle">{subtitle}</p>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {badge}
          {isOpen ? <ChevronUp size={18} color="#94A3B8" /> : <ChevronDown size={18} color="#94A3B8" />}
        </div>
      </button>
      {isOpen && <div className="collapsible-body">{children}</div>}
    </div>
  );
}

export default function ResultsPage({ network, lastResult, onSolveNow, onNavigate }) {
  const [openSections, setOpenSections] = useState({
    showMap: false,
    equations: true,
    coeffMatrix: false,
    augMatrix: false,
    rrefMatrix: false,
    steps: false,
  });

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllMatrices = (open) => {
    setOpenSections((prev) => ({
      ...prev,
      coeffMatrix: open,
      augMatrix: open,
      rrefMatrix: open,
    }));
  };

  // Strictly hide all calculations, matrices, RREF, and verification before Solve System is clicked
  if (!lastResult) {
    return (
      <>
        <div className="card">
          <div className="empty-state">
            <h4>Calculations Not Run Yet</h4>
            <p>
              Your traffic network is ready. Click Solve System to calculate unknown traffic flows.
            </p>
            <button type="button" className="btn btn-primary" onClick={onSolveNow}>
              <Play size={15} />
              Solve System
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Configured Bengaluru Network Preview</h2>
              <p className="card-subtitle">
                {network.networkName || 'Custom Bengaluru Network'} ({network.junctions.length}{' '}
                junctions, {network.roads.length} roads)
              </p>
            </div>
          </div>
          <BengaluruMap
            junctions={network.junctions}
            roads={network.roads}
            solvedValues={null}
            interactive={false}
            height={420}
          />
        </div>
      </>
    );
  }

  if (!lastResult.success) {
    return (
      <div className="card">
        <div className="alert alert-red">
          <XCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Calculation Failed Validation</strong>
            <ul>
              {lastResult.validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '10px' }}
              onClick={() => onNavigate('builder')}
            >
              Return to Network Builder
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { solution, system, equations, verification, junctionAnalysis = [] } = lastResult;
  const cls = solution.classification;
  const solvedValues = cls === 'UNIQUE' ? solution.values : null;

  let bannerClass = 'alert-green';
  let bannerIcon = <CheckCircle2 size={22} style={{ flexShrink: 0, marginTop: '2px' }} />;
  if (cls === 'NO_SOLUTION' || (cls === 'UNIQUE' && !solution.isPhysicallyValid)) {
    bannerClass = 'alert-red';
    bannerIcon = <XCircle size={22} style={{ flexShrink: 0, marginTop: '2px' }} />;
  } else if (cls === 'MULTIPLE') {
    bannerClass = 'alert-orange';
    bannerIcon = <AlertTriangle size={22} style={{ flexShrink: 0, marginTop: '2px' }} />;
  }

  const chartItems = network.roads.map((road) => {
    let numericVal = null;
    let status = 'known';
    if (road.isKnown) {
      numericVal = Number(road.flow);
      status = 'known';
    } else if (cls === 'UNIQUE') {
      numericVal = solution.values[road.id];
      status = numericVal < 0 ? 'negative' : 'solved';
    } else if (cls === 'MULTIPLE') {
      numericVal = solution.sampleAssignment[road.id] ?? 0;
      status = 'parametric';
    }
    return { id: road.id, value: numericVal, status };
  });

  const maxAbsFlow = Math.max(
    1,
    ...chartItems.map((item) => (item.value === null ? 0 : Math.abs(item.value)))
  );

  return (
    <>
      {/* A. Solution Overview */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">A. Solution Overview</h2>
            <p className="card-subtitle">
              Network: <strong>{network.networkName || 'Custom Bengaluru Network'}</strong> · Solved{' '}
              {new Date(lastResult.solvedAt).toLocaleString()}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                triggerFileDownload(
                  `bengaluru-traffic-analysis-${Date.now()}.txt`,
                  generateTextReport(network, lastResult),
                  'text/plain;charset=utf-8'
                )
              }
            >
              <Download size={14} />
              Download Report (.txt)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                triggerFileDownload(
                  `bengaluru-traffic-analysis-${Date.now()}.csv`,
                  generateCsvReport(network, lastResult),
                  'text/csv;charset=utf-8'
                )
              }
            >
              <Download size={14} />
              Download CSV (.csv)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              Print Report
            </button>
          </div>
        </div>

        <div className={`alert ${bannerClass}`} style={{ marginBottom: '16px' }}>
          {bannerIcon}
          <div>
            <div style={{ fontSize: '15px', fontWeight: 700 }}>{getClassificationLabel(cls)}</div>
            {cls === 'UNIQUE' && solution.isPhysicallyValid && (
              <div>All unknown road flows are uniquely determined and non-negative (≥ 0 veh/hr).</div>
            )}
            {cls === 'UNIQUE' && !solution.isPhysicallyValid && (
              <div>
                Unique mathematical solution, but{' '}
                <strong>{solution.negativeVariables.join(', ')}</strong> is negative (physically
                invalid for one-directional traffic).
              </div>
            )}
            {cls === 'ALL_KNOWN_BALANCED' && (
              <div>All flows known and conservation holds at every junction.</div>
            )}
            {cls === 'MULTIPLE' && (
              <div>
                rank(A) = {solution.rankA} &lt; {solution.numUnknowns} unknowns. More traffic
                measurements are needed for a unique answer.
              </div>
            )}
            {cls === 'NO_SOLUTION' && (
              <div>
                rank(A) = {solution.rankA} &lt; rank([A|b]) = {solution.rankAugmented}.{' '}
                {solution.inconsistencySummary || 'Junction equations contradict one another.'}
              </div>
            )}
          </div>
        </div>

        <div className="stats-grid-4" style={{ marginBottom: '16px' }}>
          <div className="stat-card" style={{ background: '#1E293B' }}>
            <div className="stat-label">Solution Type</div>
            <div className="stat-value-sm">{getClassificationLabel(cls)}</div>
          </div>
          <div className="stat-card" style={{ background: '#1E293B' }}>
            <div className="stat-label">Unknown Variables</div>
            <div className="stat-value" style={{ fontSize: '22px' }}>
              {solution.numUnknowns}
            </div>
          </div>
          <div className="stat-card" style={{ background: '#1E293B' }}>
            <div className="stat-label">Matrix Ranks</div>
            <div className="stat-value-sm mono">
              rank(A)={solution.rankA}, rank([A|b])={solution.rankAugmented}
            </div>
          </div>
          <div className="stat-card" style={{ background: '#1E293B' }}>
            <div className="stat-label">Verification Status</div>
            <div className="stat-value-sm">
              <span className={`badge ${verification.allVerified ? 'badge-green' : 'badge-red'}`}>
                {verification.allVerified ? 'All Verified' : 'Unverified'}
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => toggleSection('showMap')}
          >
            {openSections.showMap ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {openSections.showMap ? 'Hide Solved Map' : 'Show Solved Map'}
          </button>
        </div>

        {openSections.showMap && (
          <div style={{ marginTop: '12px' }}>
            <BengaluruMap
              junctions={network.junctions}
              roads={network.roads}
              solvedValues={solvedValues}
              interactive={false}
              height={400}
            />
          </div>
        )}
      </div>

      {/* B. Mathematical Equations */}
      <CollapsibleCard
        title="B. Mathematical Equations"
        subtitle="Junction-wise conservation of flow equations (Incoming − Outgoing = 0)"
        badge={<span className="badge badge-blue">{equations.length} equations</span>}
        isOpen={openSections.equations}
        onToggle={() => toggleSection('equations')}
      >
        <div className="eq-list">
          {equations.map((eq) => (
            <div key={eq.junctionId} className="eq-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span className="eq-junction-tag">
                  {eq.junctionId} ({eq.junctionLabel})
                </span>
                <span className="eq-formula">{eq.equationText}</span>
              </div>
              <span className="mono" style={{ fontSize: '12px', color: '#94A3B8' }}>
                {eq.symbolicEquationText}
              </span>
            </div>
          ))}
        </div>
      </CollapsibleCard>

      {/* Matrix Expand/Collapse All Controls */}
      {system.variableNames.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAllMatrices(true)}>
            Expand All Matrices (C–E)
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAllMatrices(false)}>
            Collapse All Matrices
          </button>
        </div>
      )}

      {/* C. Coefficient Matrix */}
      <CollapsibleCard
        title="C. Coefficient Matrix (A)"
        subtitle={`${system.A.length}×${system.variableNames.length} matrix of unknown flow coefficients`}
        badge={<span className="badge badge-neutral">rank(A) = {solution.rankA}</span>}
        isOpen={openSections.coeffMatrix}
        onToggle={() => toggleSection('coeffMatrix')}
      >
        <MatrixView
          matrix={system.A}
          variableNames={system.variableNames}
          isAugmented={false}
        />
      </CollapsibleCard>

      {/* D. Augmented Matrix */}
      <CollapsibleCard
        title="D. Augmented Matrix ([A | b])"
        subtitle="Initial linear system Ax = b before Gaussian elimination"
        badge={<span className="badge badge-neutral">rank([A|b]) = {solution.rankAugmented}</span>}
        isOpen={openSections.augMatrix}
        onToggle={() => toggleSection('augMatrix')}
      >
        <MatrixView
          matrix={system.augmentedMatrix}
          variableNames={system.variableNames}
          isAugmented={true}
        />
      </CollapsibleCard>

      {/* E. Reduced Row Echelon Form */}
      <CollapsibleCard
        title="E. Reduced Row Echelon Form (RREF)"
        subtitle="Final matrix after Gaussian elimination with partial pivoting"
        badge={
          <span className="badge badge-cyan">
            Pivot: {solution.pivotVariables.length} · Free: {solution.freeVariables.length}
          </span>
        }
        isOpen={openSections.rrefMatrix}
        onToggle={() => toggleSection('rrefMatrix')}
      >
        <MatrixView
          matrix={solution.rrefMatrix}
          variableNames={system.variableNames}
          isAugmented={true}
        />

        <div style={{ marginTop: '14px' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => toggleSection('steps')}
          >
            {openSections.steps ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {openSections.steps
              ? 'Hide Gaussian Elimination Steps'
              : `Show Gaussian Elimination Steps (${solution.steps.length})`}
          </button>

          {openSections.steps && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {solution.steps.map((step, idx) => (
                <div
                  key={idx}
                  style={{
                    border: '1px solid rgba(148, 163, 184, 0.16)',
                    borderRadius: '10px',
                    padding: '12px',
                    background: '#1E293B',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                    Step {idx + 1}: {step.title}
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#94A3B8', marginBottom: '8px' }}>
                    {step.description}
                  </div>
                  <div className="matrix-box" style={{ padding: '8px' }}>
                    <table className="matrix-table">
                      <tbody>
                        {step.matrix.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((val, cIdx) => (
                              <td
                                key={cIdx}
                                className={
                                  system.variableNames.length > 0 && cIdx === row.length - 1
                                    ? 'aug-col'
                                    : undefined
                                }
                              >
                                {formatNumber(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CollapsibleCard>

      {/* F. Traffic Flow Results */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <BarChart3 size={18} color="#22D3EE" />
              F. Traffic Flow Results
            </h2>
            <p className="card-subtitle">
              Calculated unknown road flows, per-junction balance, and volume distribution
              (vehicles/hour)
            </p>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: '20px' }}>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>Unknown Road Values</h4>
            {solution.numUnknowns === 0 ? (
              <div className="empty-state" style={{ padding: '18px' }}>
                <p style={{ margin: 0 }}>There are no unknown roads in this network.</p>
              </div>
            ) : cls === 'NO_SOLUTION' ? (
              <div className="alert alert-red">
                <XCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  No valid numeric values exist for{' '}
                  <span className="mono">{system.variableNames.join(', ')}</span> because the linear
                  system is inconsistent.
                </div>
              </div>
            ) : cls === 'UNIQUE' ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Road Variable</th>
                      <th>Calculated Flow</th>
                      <th>Physical Validity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {system.variableNames.map((varName) => {
                      const val = solution.values[varName];
                      const isNeg = val < 0;
                      return (
                        <tr key={varName}>
                          <td className="mono" style={{ fontWeight: 700 }}>
                            {varName}
                          </td>
                          <td className="mono" style={{ fontWeight: 700 }}>
                            {formatNumber(val)} vehicles/hour
                          </td>
                          <td>
                            <span className={`badge ${isNeg ? 'badge-red' : 'badge-green'}`}>
                              {isNeg ? 'Invalid (Negative Flow)' : 'Valid (≥ 0)'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Road Variable</th>
                      <th>Role</th>
                      <th>Parametric Solution</th>
                    </tr>
                  </thead>
                  <tbody>
                    {system.variableNames.map((varName) => {
                      const info = solution.parametricForm[varName];
                      return (
                        <tr key={varName}>
                          <td className="mono" style={{ fontWeight: 700 }}>
                            {varName}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                info.type === 'free' ? 'badge-orange' : 'badge-blue'
                              }`}
                            >
                              {info.type === 'free' ? 'Free Variable' : 'Dependent Variable'}
                            </span>
                          </td>
                          <td className="mono" style={{ fontWeight: 600 }}>
                            {varName} = {info.expression}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>
              Road-by-Road Flow Distribution
            </h4>
            <div className="bar-chart">
              {chartItems.map((item) => {
                const pct =
                  item.value === null
                    ? 0
                    : Math.min(100, (Math.abs(item.value) / maxAbsFlow) * 100);
                let barColor = '#3B82F6';
                if (item.status === 'solved') barColor = '#22C55E';
                if (item.status === 'negative') barColor = '#EF4444';
                if (item.status === 'parametric') barColor = '#F59E0B';

                return (
                  <div key={item.id} className="bar-row">
                    <span className="mono" style={{ fontWeight: 700 }}>
                      {item.id}
                    </span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%`, background: barColor }} />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '12.5px' }}>
                      {item.value === null ? 'Unresolved' : `${formatNumber(item.value)} veh/hr`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <h4 style={{ margin: '0 0 10px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <GitBranch size={15} color="#22D3EE" />
          Per-Junction Incoming / Outgoing / Balance Summary
        </h4>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Junction</th>
                <th>Known In</th>
                <th>Known Out</th>
                <th>Total Incoming</th>
                <th>Total Outgoing</th>
                <th>Junction Balance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {junctionAnalysis.map((row) => (
                <tr key={row.junctionId}>
                  <td>
                    <span className="mono" style={{ fontWeight: 700 }}>
                      {row.junctionId}
                    </span>{' '}
                    <span style={{ color: '#94A3B8', fontSize: '12.5px' }}>
                      ({row.junctionLabel})
                    </span>
                  </td>
                  <td className="mono">{formatNumber(row.knownIncoming)} veh/hr</td>
                  <td className="mono">{formatNumber(row.knownOutgoing)} veh/hr</td>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {row.incomingTotal === null
                      ? 'Unresolved'
                      : `${formatNumber(row.incomingTotal)} veh/hr${
                          row.isSampleValue ? ' (sample)' : ''
                        }`}
                  </td>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {row.outgoingTotal === null
                      ? 'Unresolved'
                      : `${formatNumber(row.outgoingTotal)} veh/hr${
                          row.isSampleValue ? ' (sample)' : ''
                        }`}
                  </td>
                  <td className="mono" style={{ fontWeight: 700 }}>
                    {row.balance === null ? 'N/A' : `${formatNumber(row.balance)} veh/hr`}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        row.balanceStatus === 'Balanced'
                          ? 'badge-green'
                          : row.balanceStatus.startsWith('Parametric')
                          ? 'badge-orange'
                          : 'badge-red'
                      }`}
                    >
                      {row.balanceStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* G. Equation Verification */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">G. Equation Verification</h2>
            <p className="card-subtitle">
              Substituted flow verification against every original junction equation (tolerance ±
              {verification.tolerance})
            </p>
          </div>
          <span className={`badge ${verification.allVerified ? 'badge-green' : 'badge-red'}`}>
            {verification.allVerified ? 'All Equations Verified' : 'Verification Failed'}
          </span>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#94A3B8' }}>
          {verification.note}
        </p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Junction</th>
                <th>Substituted Equation</th>
                <th>Calculated Result</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {verification.rows.map((row) => (
                <tr key={row.junctionId}>
                  <td className="mono" style={{ fontWeight: 700 }}>
                    {row.junctionId}
                  </td>
                  <td className="mono">{row.substitutedExpression}</td>
                  <td className="mono">
                    {row.calculatedResult === null ? 'N/A' : formatNumber(row.calculatedResult)}
                  </td>
                  <td>
                    <span className={`badge ${row.isVerified ? 'badge-green' : 'badge-red'}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
