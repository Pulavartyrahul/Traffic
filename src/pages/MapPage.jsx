import React, { useState } from 'react';
import { MapPin, Play } from 'lucide-react';
import AreaQuickCalculate from '../components/AreaQuickCalculate.jsx';
import BengaluruMap from '../components/BengaluruMap.jsx';
import { BENGALURU_SCENARIOS } from '../engine/bengaluruData.js';
import { formatNumber } from '../engine/trafficSolver.js';

export default function MapPage({
  network,
  lastResult,
  onSelectScenario,
  onBuildArea,
  onChangeDataset,
  onSolveNow,
  onNavigate,
}) {
  const [selectedJunctionId, setSelectedJunctionId] = useState(null);
  const [selectedRoadId, setSelectedRoadId] = useState(null);

  const junctions = network.junctions || [];
  const roads = network.roads || [];
  const solvedValues =
    lastResult?.success && lastResult.solution?.classification === 'UNIQUE'
      ? lastResult.solution.values
      : null;

  const activeScenario = BENGALURU_SCENARIOS.find((s) => s.key === network.scenarioKey);
  const selectedJunction = junctions.find((j) => j.id === selectedJunctionId) || null;
  const selectedRoad = roads.find((r) => r.id === selectedRoadId) || null;

  return (
    <>
      <div className="card">
        <div className="form-row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div className="field" style={{ minWidth: '210px', maxWidth: '280px' }}>
            <label htmlFor="map-scenario-select">Select Bengaluru Traffic Scenario:</label>
            <select
              id="map-scenario-select"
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
            <div className="field" style={{ minWidth: '195px', maxWidth: '250px' }}>
              <label htmlFor="map-dataset-select">Synthetic Demo Dataset:</label>
              <select
                id="map-dataset-select"
                className="select"
                value={network.datasetKey || 'peak'}
                onChange={(e) => onChangeDataset(e.target.value)}
              >
                <option value="peak">Peak-Hour Demo (Synthetic)</option>
                <option value="offpeak">Off-Peak-Hour Demo (Synthetic)</option>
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
          id="map-area-input"
          label="Type Area Name to Locate & Calculate Live:"
          placeholder="Type any Bengaluru area (e.g., Koramangala, Indiranagar, Whitefield)"
          network={network}
          lastResult={lastResult}
          onBuildArea={onBuildArea}
          onNavigate={onNavigate}
        />
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <MapPin size={18} color="#22D3EE" />
              Interactive Bengaluru Traffic Map
            </h2>
            <p className="card-subtitle">
              Real Bengaluru junction coordinates on OpenStreetMap with simplified straight-line
              corridor connections
            </p>
          </div>
          <span className="badge badge-blue">
            {junctions.length} Junctions · {roads.length} Roads
          </span>
        </div>

        <BengaluruMap
          junctions={junctions}
          roads={roads}
          solvedValues={solvedValues}
          selectedJunctionId={selectedJunctionId}
          selectedRoadId={selectedRoadId}
          onSelectJunction={(id) => {
            setSelectedJunctionId(id === selectedJunctionId ? null : id);
            setSelectedRoadId(null);
          }}
          onSelectRoad={(id) => {
            setSelectedRoadId(id === selectedRoadId ? null : id);
          }}
          interactive={false}
          height={540}
        />

        {(selectedJunction || selectedRoad) && (
          <div
            style={{
              marginTop: '12px',
              padding: '10px 14px',
              borderRadius: '8px',
              background: '#1E293B',
              border: '1px solid rgba(34, 211, 238, 0.3)',
              fontSize: '13px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            {selectedRoad ? (
              <div>
                <strong>Road {selectedRoad.id}:</strong> {selectedRoad.from} → {selectedRoad.to} ·{' '}
                {selectedRoad.isKnown
                  ? `${formatNumber(Number(selectedRoad.flow))} veh/hr`
                  : solvedValues && solvedValues[selectedRoad.id] !== undefined
                  ? `Solved: ${formatNumber(solvedValues[selectedRoad.id])} veh/hr`
                  : 'Unknown (?)'}
              </div>
            ) : (
              <div>
                <strong>{selectedJunction.label || selectedJunction.id}</strong> (
                <span className="mono">{selectedJunction.id}</span>) ·{' '}
                {roads.filter((r) => r.to === selectedJunction.id).length} incoming /{' '}
                {roads.filter((r) => r.from === selectedJunction.id).length} outgoing roads
              </div>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSelectedJunctionId(null);
                setSelectedRoadId(null);
              }}
            >
              Clear Selection
            </button>
          </div>
        )}
      </div>
    </>
  );
}
