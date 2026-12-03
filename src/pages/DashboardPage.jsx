import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  HelpCircle,
  MapPin,
  Play,
  Route,
  Sparkles,
  XCircle,
} from 'lucide-react';
import AreaQuickCalculate from '../components/AreaQuickCalculate.jsx';
import BengaluruMap from '../components/BengaluruMap.jsx';
import {
  BENGALURU_SCENARIOS,
  BENGALURU_SIMULATIONS,
} from '../engine/bengaluruData.js';
import { getClassificationLabel } from '../engine/exportReport.js';
import { formatNumber } from '../engine/trafficSolver.js';

function getStatusBadge(lastResult) {
  if (!lastResult) {
    return { label: 'Ready to Solve', className: 'badge-cyan', icon: <HelpCircle size={14} /> };
  }
  if (!lastResult.success) {
    return { label: 'Validation Error', className: 'badge-red', icon: <XCircle size={14} /> };
  }
  const cls = lastResult.solution.classification;
  if (cls === 'UNIQUE' || cls === 'ALL_KNOWN_BALANCED') {
    if (!lastResult.solution.isPhysicallyValid) {
      return {
        label: 'Unique (Negative Flow)',
        className: 'badge-red',
        icon: <AlertTriangle size={14} />,
      };
    }
    return {
      label: getClassificationLabel(cls),
      className: 'badge-green',
      icon: <CheckCircle2 size={14} />,
    };
  }
  if (cls === 'MULTIPLE') {
    return { label: 'Multiple Solutions', className: 'badge-orange', icon: <AlertTriangle size={14} /> };
  }
  return { label: 'No Solution', className: 'badge-red', icon: <XCircle size={14} /> };
}

export default function DashboardPage({
  network,
  lastResult,
  history,
  selectedSimKey,
  onSelectSimKey,
  onRunSimulation,
  onNavigate,
  onSelectScenario,
  onBuildArea,
  onChangeDataset,
  onSolveNow,
}) {
  const junctions = network.junctions || [];
  const roads = network.roads || [];
  const knownCount = roads.filter((r) => r.isKnown).length;
  const unknownCount = roads.filter((r) => !r.isKnown).length;
  const statusInfo = getStatusBadge(lastResult);
  const solvedValues =
    lastResult?.success && lastResult.solution?.classification === 'UNIQUE'
      ? lastResult.solution.values
      : null;

  const activeScenario = BENGALURU_SCENARIOS.find((s) => s.key === network.scenarioKey);

  return (
    <>
      {/* 5 Summary Stat Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">
            <span>Total Junctions</span>
            <GitBranch size={16} color="#3B82F6" />
          </div>
          <div className="stat-value">{junctions.length}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Total Roads</span>
            <Route size={16} color="#22D3EE" />
          </div>
          <div className="stat-value">{roads.length}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Known Flows</span>
            <CheckCircle2 size={16} color="#22C55E" />
          </div>
          <div className="stat-value">{knownCount}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Unknown Flows</span>
            <HelpCircle size={16} color="#F59E0B" />
          </div>
          <div className="stat-value">{unknownCount}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Status</span>
            <Activity size={16} color="#22D3EE" />
          </div>
          <div className="stat-value-sm">
            <span className={`badge ${statusInfo.className}`}>
              {statusInfo.icon}
              {statusInfo.label}
            </span>
          </div>
        </div>
      </div>

      {/* Scenario Control Bar */}
      <div className="card">
        <div className="form-row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div className="field" style={{ minWidth: '200px', maxWidth: '280px' }}>
            <label htmlFor="dashboard-scenario-select">Select Bengaluru Traffic Scenario:</label>
            <select
              id="dashboard-scenario-select"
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

          {activeScenario && (
            <div className="field" style={{ minWidth: '185px', maxWidth: '240px' }}>
              <label htmlFor="dashboard-dataset-select">Demo Dataset (Synthetic):</label>
              <select
                id="dashboard-dataset-select"
                className="select"
                value={network.datasetKey || 'peak'}
                onChange={(e) => onChangeDataset(e.target.value)}
              >
                <option value="peak">Peak-Hour Demo</option>
                <option value="offpeak">Off-Peak-Hour Demo</option>
              </select>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('builder')}
            >
              Edit Network
            </button>
            <button type="button" className="btn btn-primary" onClick={onSolveNow}>
              <Play size={15} />
              Solve System
            </button>
          </div>
        </div>

        <AreaQuickCalculate
          id="dashboard-area-input"
          label="Type Area Name to Calculate Live:"
          placeholder="Type an area (e.g., Koramangala, Indiranagar, Dairy Circle, Whitefield)"
          network={network}
          lastResult={lastResult}
          onBuildArea={onBuildArea}
          onNavigate={onNavigate}
        />
      </div>

      {/* Main Centerpiece: Bengaluru Map */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <MapPin size={18} color="#22D3EE" />
              Bengaluru Traffic Network Map
            </h2>
            <p className="card-subtitle">
              {activeScenario ? activeScenario.corridorSummary : network.networkName || 'Custom Network'}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('map')}>
            Full Map
          </button>
        </div>

        <BengaluruMap
          junctions={junctions}
          roads={roads}
          solvedValues={solvedValues}
          interactive={false}
          height={490}
        />
      </div>

      {/* Bottom Split: Quick Demonstrations & Calculation Status */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Sparkles size={18} color="#22D3EE" />
                Bengaluru Simulations
              </h2>
              <p className="card-subtitle">Test Unique, Multiple, and No-Solution cases</p>
            </div>
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="dashboard-sim-select">Preset:</label>
              <select
                id="dashboard-sim-select"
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
            <button
              type="button"
              className="btn btn-navy"
              onClick={() => onRunSimulation(selectedSimKey)}
            >
              <Sparkles size={15} />
              Run Bengaluru Traffic Simulation
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Calculation Status</h2>
              <p className="card-subtitle">{history.length} saved run(s)</p>
            </div>
            {lastResult && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate('results')}
              >
                Open Results
                <ArrowRight size={14} />
              </button>
            )}
          </div>

          {!lastResult ? (
            <div className="empty-state" style={{ padding: '20px 16px' }}>
              <p style={{ marginBottom: '12px' }}>
                Your traffic network is ready. Click Solve System to calculate unknown traffic
                flows.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={onSolveNow}>
                <Play size={14} />
                Solve System
              </button>
            </div>
          ) : !lastResult.success ? (
            <div className="alert alert-red">
              <XCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Validation failed</strong>
                <ul>
                  {lastResult.validation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className={`badge ${statusInfo.className}`}>
                  {statusInfo.icon}
                  {statusInfo.label}
                </span>
                <span className="badge badge-blue">
                  rank(A) = {lastResult.solution.rankA} / {lastResult.solution.numUnknowns}
                </span>
                <span
                  className={`badge ${
                    lastResult.verification.allVerified ? 'badge-green' : 'badge-red'
                  }`}
                >
                  {lastResult.verification.allVerified ? 'Verified' : 'Not Verified'}
                </span>
              </div>

              {lastResult.solution.classification === 'UNIQUE' && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {Object.entries(lastResult.solution.values).map(([roadId, val]) => (
                    <span
                      key={roadId}
                      className={`badge ${val < 0 ? 'badge-red' : 'badge-green'} mono`}
                    >
                      {roadId} = {formatNumber(val)} veh/hr
                    </span>
                  ))}
                </div>
              )}

              {lastResult.solution.classification === 'MULTIPLE' && (
                <div style={{ fontSize: '13px', color: '#F8FAFC' }} className="mono">
                  {Object.entries(lastResult.solution.parametricForm)
                    .map(([k, info]) => `${k} = ${info.expression}`)
                    .join('  |  ')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
