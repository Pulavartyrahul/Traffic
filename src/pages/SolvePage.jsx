import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import AreaQuickCalculate from '../components/AreaQuickCalculate.jsx';
import BengaluruMap from '../components/BengaluruMap.jsx';
import {
  BENGALURU_SCENARIOS,
  BENGALURU_SIMULATIONS,
} from '../engine/bengaluruData.js';
import { EXTERNAL_NODE, formatNumber, validateNetwork } from '../engine/trafficSolver.js';
import {
  generateCsvReport,
  generateTextReport,
  getClassificationLabel,
  triggerFileDownload,
} from '../engine/exportReport.js';

export default function SolvePage({
  network,
  lastResult,
  selectedSimKey,
  onSelectSimKey,
  onRunSimulation,
  onSelectScenario,
  onBuildArea,
  onChangeDataset,
  onUpdateNetwork,
  onRequestReset,
  onSolve,
  onNavigate,
}) {
  const [isSolving, setIsSolving] = useState(false);

  const validation = useMemo(() => validateNetwork(network), [network]);

  const handleSolveClick = () => {
    setIsSolving(true);
    setTimeout(() => {
      onSolve();
      setIsSolving(false);
    }, 100);
  };

  const handleRoadFlowChange = (roadId, rawValue) => {
    const nextRoads = network.roads.map((r) => {
      if (r.id !== roadId) return r;
      if (rawValue === '') return { ...r, flow: '' };
      return { ...r, flow: Number(rawValue) };
    });
    onUpdateNetwork({ ...network, roads: nextRoads }, false);
  };

  const handleToggleRoadKnown = (roadId) => {
    const nextRoads = network.roads.map((r) => {
      if (r.id !== roadId) return r;
      const nextKnown = !r.isKnown;
      return {
        ...r,
        isKnown: nextKnown,
        flow: nextKnown ? (r.flow ?? 500) : null,
      };
    });
    onUpdateNetwork({ ...network, roads: nextRoads }, false);
  };

  const solvedValues =
    lastResult?.success && lastResult.solution?.classification === 'UNIQUE'
      ? lastResult.solution.values
      : null;

  const activeScenario = BENGALURU_SCENARIOS.find((s) => s.key === network.scenarioKey);
  const isPredefinedScenario = Boolean(activeScenario);

  return (
    <>
      {/* Action & Scenario Bar */}
      <div className="card">
        <div className="form-row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div className="field" style={{ minWidth: '190px', maxWidth: '250px' }}>
            <label htmlFor="solve-scenario-select">Select Bengaluru Traffic Scenario:</label>
            <select
              id="solve-scenario-select"
              className="select"
              value={network.scenarioKey || 'custom'}
              onChange={(e) => onSelectScenario(e.target.value, network.datasetKey || 'peak', false)}
            >
              {BENGALURU_SCENARIOS.map((sc) => (
                <option key={sc.key} value={sc.key}>
                  {sc.optionLabel}
                </option>
              ))}
              <option value="custom">Custom Network</option>
            </select>
          </div>

          {isPredefinedScenario && (
            <div className="field" style={{ minWidth: '175px', maxWidth: '220px' }}>
              <label htmlFor="solve-dataset-select">Demo Dataset:</label>
              <select
                id="solve-dataset-select"
                className="select"
                value={network.datasetKey || 'peak'}
                onChange={(e) => onChangeDataset(e.target.value)}
              >
                <option value="peak">Peak-Hour (Synthetic)</option>
                <option value="offpeak">Off-Peak (Synthetic)</option>
              </select>
            </div>
          )}

          <div className="field" style={{ minWidth: '220px', maxWidth: '300px' }}>
            <label htmlFor="solve-sim-select">Simulation Preset:</label>
            <select
              id="solve-sim-select"
              className="select"
              value={selectedSimKey}
              onChange={(e) => onSelectSimKey(e.target.value)}
            >
              {BENGALURU_SIMULATIONS.map((sim) => (
                <option key={sim.key} value={sim.key}>
                  {sim.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-navy btn-sm"
              onClick={() => onRunSimulation(selectedSimKey)}
            >
              <Sparkles size={14} />
              Run Simulation
            </button>
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={onRequestReset}>
              <RotateCcw size={14} />
              Reset
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleSolveClick}
              disabled={isSolving}
            >
              <Play size={14} />
              {isSolving ? 'Solving...' : 'Solve System'}
            </button>
          </div>
        </div>

        <AreaQuickCalculate
          id="solve-area-input"
          label="Or Type Area Name to Calculate Live:"
          placeholder="Type an area (e.g., Dairy Circle, Koramangala, Indiranagar)"
          network={network}
          lastResult={lastResult}
          onBuildArea={onBuildArea}
          onNavigate={onNavigate}
        />
      </div>

      {/* Live Structural Validation */}
      {!validation.isValid && (
        <div className="alert alert-red">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Cannot solve until validation errors are resolved:</strong>
            <ul>
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {validation.warnings.length > 0 && (
        <div className="alert alert-orange">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Network Advisories</strong>
            <ul>
              {validation.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Map + Traffic Input Controls */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Bengaluru Traffic Network Map</h2>
              <p className="card-subtitle">Selected corridor junctions and road connections</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('builder')}
            >
              Edit Topology
            </button>
          </div>

          <BengaluruMap
            junctions={network.junctions}
            roads={network.roads}
            solvedValues={solvedValues}
            interactive={false}
            height={420}
          />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Traffic Flow Inputs</h2>
              <p className="card-subtitle">Edit counts (veh/hr) or toggle Unknown (?)</p>
            </div>
            <span className="badge badge-blue">{network.roads.length} roads</span>
          </div>

          {network.roads.length === 0 ? (
            <div className="empty-state">
              <h4>No Roads Configured</h4>
              <p>Select a Bengaluru scenario or add roads in the Traffic Network Builder.</p>
            </div>
          ) : (
            <div className="table-wrap" style={{ maxHeight: '420px', overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Road</th>
                    <th>Route</th>
                    <th>Type</th>
                    <th>Flow (veh/hr)</th>
                  </tr>
                </thead>
                <tbody>
                  {network.roads.map((r) => (
                    <tr key={r.id}>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {r.id}
                      </td>
                      <td className="mono" style={{ fontSize: '12.5px' }}>
                        {r.from === EXTERNAL_NODE ? 'External' : r.from} →{' '}
                        {r.to === EXTERNAL_NODE ? 'External' : r.to}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`badge ${r.isKnown ? 'badge-blue' : 'badge-orange'}`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => handleToggleRoadKnown(r.id)}
                          title="Click to toggle Known / Unknown"
                        >
                          {r.isKnown ? 'Known' : 'Unknown (?)'}
                        </button>
                      </td>
                      <td>
                        {r.isKnown ? (
                          <input
                            aria-label={`Flow for ${r.id}`}
                            type="number"
                            min="0"
                            step="any"
                            className="input"
                            style={{ width: '96px', padding: '5px 8px' }}
                            value={r.flow ?? ''}
                            onChange={(e) => handleRoadFlowChange(r.id, e.target.value)}
                          />
                        ) : (
                          <span className="mono" style={{ color: '#F59E0B', fontWeight: 600 }}>
                            ? (Unknown)
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Solver Results Gate: Strictly hidden until Solve System is clicked */}
      {!lastResult ? (
        <div className="card">
          <div className="empty-state">
            <h4>Awaiting Calculation</h4>
            <p>
              Your traffic network is ready. Click Solve System to calculate unknown traffic flows.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSolveClick}
              disabled={isSolving}
            >
              <Play size={15} />
              Solve System
            </button>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Calculated Mathematical Solution</h2>
              <p className="card-subtitle">
                Executed at {new Date(lastResult.solvedAt).toLocaleString()}
              </p>
            </div>
            {lastResult.success && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    triggerFileDownload(
                      `bengaluru-traffic-report-${Date.now()}.txt`,
                      generateTextReport(network, lastResult),
                      'text/plain;charset=utf-8'
                    )
                  }
                >
                  <Download size={14} />
                  Export TXT
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    triggerFileDownload(
                      `bengaluru-traffic-report-${Date.now()}.csv`,
                      generateCsvReport(network, lastResult),
                      'text/csv;charset=utf-8'
                    )
                  }
                >
                  <Download size={14} />
                  Export CSV
                </button>
                <button
                  type="button"
                  className="btn btn-navy btn-sm"
                  onClick={() => onNavigate('results')}
                >
                  Full Results &amp; Matrices
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>

          {!lastResult.success ? (
            <div className="alert alert-red">
              <XCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Solver Aborted Due to Validation Errors</strong>
                <ul>
                  {lastResult.validation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {lastResult.solution.classification === 'UNIQUE' && (
                <div
                  className={`alert ${
                    lastResult.solution.isPhysicallyValid ? 'alert-green' : 'alert-red'
                  }`}
                >
                  {lastResult.solution.isPhysicallyValid ? (
                    <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                  ) : (
                    <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                  )}
                  <div>
                    <strong>
                      {getClassificationLabel(lastResult.solution.classification)} — rank(A) =
                      rank([A|b]) = {lastResult.solution.numUnknowns}
                    </strong>
                    <div style={{ marginTop: '6px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {Object.entries(lastResult.solution.values).map(([varName, val]) => (
                        <span
                          key={varName}
                          className={`badge ${val < 0 ? 'badge-red' : 'badge-green'} mono`}
                        >
                          {varName} = {formatNumber(val)} vehicles/hour
                        </span>
                      ))}
                    </div>
                    {!lastResult.solution.isPhysicallyValid && (
                      <p style={{ margin: '8px 0 0', fontWeight: 600 }}>
                        Physical Validity Warning: Negative traffic flow detected for{' '}
                        {lastResult.solution.negativeVariables.join(', ')}. One-directional road
                        traffic cannot physically be negative, though the mathematical system is
                        exact.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {lastResult.solution.classification === 'ALL_KNOWN_BALANCED' && (
                <div className="alert alert-green">
                  <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Consistent System (All Flows Known)</strong>
                    <div>
                      Every road has a known flow value, and flow conservation holds at all{' '}
                      {network.junctions.length} junctions.
                    </div>
                  </div>
                </div>
              )}

              {lastResult.solution.classification === 'MULTIPLE' && (
                <div className="alert alert-orange">
                  <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>
                      Multiple Solutions (Infinitely Many) — rank(A) = rank([A|b]) ={' '}
                      {lastResult.solution.rankA} &lt; {lastResult.solution.numUnknowns} unknowns
                    </strong>
                    <p style={{ margin: '4px 0 8px' }}>
                      Free variable(s): <strong>{lastResult.solution.freeVariables.join(', ')}</strong>
                    </p>
                    <div className="mono" style={{ fontSize: '13px', fontWeight: 600 }}>
                      {Object.entries(lastResult.solution.parametricForm).map(([varName, info]) => (
                        <div key={varName}>
                          {varName} = {info.expression}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {lastResult.solution.classification === 'NO_SOLUTION' && (
                <div className="alert alert-red">
                  <XCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>
                      No Solution (Inconsistent System) — rank(A) = {lastResult.solution.rankA} &lt;
                      rank([A|b]) = {lastResult.solution.rankAugmented}
                    </strong>
                    <p style={{ margin: '4px 0 0' }}>
                      The traffic conservation equations contradict one another and cannot all be
                      satisfied simultaneously.
                    </p>
                  </div>
                </div>
              )}

              {/* Generated Equations */}
              <div>
                <h3 style={{ margin: '0 0 8px', fontSize: '14.5px' }}>
                  Generated Conservation Equations
                </h3>
                <div className="eq-list">
                  {lastResult.equations.map((eq) => (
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
              </div>

              {/* Verification Table */}
              <div>
                <h3 style={{ margin: '0 0 8px', fontSize: '14.5px' }}>Equation Verification</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Junction</th>
                        <th>Original Equation</th>
                        <th>Substituted Expression</th>
                        <th>Calculated Result</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lastResult.verification.rows.map((row) => (
                        <tr key={row.junctionId}>
                          <td className="mono" style={{ fontWeight: 700 }}>
                            {row.junctionId}
                          </td>
                          <td className="mono">{row.originalEquation}</td>
                          <td className="mono">{row.substitutedExpression}</td>
                          <td className="mono">
                            {row.calculatedResult === null ? '—' : formatNumber(row.calculatedResult)}
                          </td>
                          <td>
                            <span
                              className={`badge ${row.isVerified ? 'badge-green' : 'badge-red'}`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
