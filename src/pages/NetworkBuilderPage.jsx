import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Edit2,
  FolderOpen,
  MapPin,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import AreaQuickCalculate from '../components/AreaQuickCalculate.jsx';
import BengaluruMap from '../components/BengaluruMap.jsx';
import {
  ALL_BENGALURU_AREAS,
  BENGALURU_LOCATIONS,
  BENGALURU_SCENARIOS,
} from '../engine/bengaluruData.js';
import {
  EXTERNAL_NODE,
  formatNumber,
  validateNetwork,
} from '../engine/trafficSolver.js';

function suggestNextId(prefix, existingItems) {
  const used = new Set(existingItems.map((item) => item.id));
  let idx = existingItems.length + 1;
  while (used.has(`${prefix}${idx}`)) {
    idx++;
  }
  return `${prefix}${idx}`;
}

export default function NetworkBuilderPage({
  network,
  savedNetworks,
  lastResult,
  onUpdateNetwork,
  onSelectScenario,
  onBuildArea,
  onChangeDataset,
  onRequestReset,
  onSaveNetwork,
  onRestoreSavedNetwork,
  onDeleteSavedNetwork,
  onSolveNow,
  onNavigate,
  onRequestConfirm,
}) {
  const junctions = network.junctions || [];
  const roads = network.roads || [];

  const [selectedJunctionId, setSelectedJunctionId] = useState(null);
  const [selectedRoadId, setSelectedRoadId] = useState(null);
  const [formError, setFormError] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [areaQuery, setAreaQuery] = useState('');

  const [selectedBengaluruId, setSelectedBengaluruId] = useState(BENGALURU_LOCATIONS[0].id);

  const [newJunctionId, setNewJunctionId] = useState('');
  const [newJunctionLabel, setNewJunctionLabel] = useState('');

  const [editingJunctionId, setEditingJunctionId] = useState(null);
  const [renameIdValue, setRenameIdValue] = useState('');
  const [renameLabelValue, setRenameLabelValue] = useState('');

  const [newRoadId, setNewRoadId] = useState('');
  const [newRoadFrom, setNewRoadFrom] = useState(EXTERNAL_NODE);
  const [newRoadTo, setNewRoadTo] = useState(junctions[0]?.id || EXTERNAL_NODE);
  const [newRoadIsKnown, setNewRoadIsKnown] = useState(true);
  const [newRoadFlow, setNewRoadFlow] = useState('500');

  const [editingRoadId, setEditingRoadId] = useState(null);
  const [editRoadDraft, setEditRoadDraft] = useState(null);

  const validation = useMemo(() => validateNetwork(network), [network]);

  // Keep road endpoint selectors and map selections valid across resets and scenario switches
  useEffect(() => {
    const jIds = new Set(junctions.map((j) => j.id));
    if (newRoadFrom !== EXTERNAL_NODE && !jIds.has(newRoadFrom)) {
      setNewRoadFrom(EXTERNAL_NODE);
    }
    if (newRoadTo !== EXTERNAL_NODE && !jIds.has(newRoadTo)) {
      setNewRoadTo(junctions[0]?.id || EXTERNAL_NODE);
    } else if (newRoadFrom === EXTERNAL_NODE && newRoadTo === EXTERNAL_NODE && junctions.length > 0) {
      setNewRoadTo(junctions[0].id);
    }
    if (selectedJunctionId && !jIds.has(selectedJunctionId)) {
      setSelectedJunctionId(null);
    }
    if (editingJunctionId && !jIds.has(editingJunctionId)) {
      setEditingJunctionId(null);
    }
  }, [junctions, newRoadFrom, newRoadTo, selectedJunctionId, editingJunctionId]);

  useEffect(() => {
    const rIds = new Set(roads.map((r) => r.id));
    if (selectedRoadId && !rIds.has(selectedRoadId)) {
      setSelectedRoadId(null);
    }
    if (editingRoadId && !rIds.has(editingRoadId)) {
      setEditingRoadId(null);
      setEditRoadDraft(null);
    }
  }, [roads, selectedRoadId, editingRoadId]);

  const solvedValues =
    lastResult?.success && lastResult.solution?.classification === 'UNIQUE'
      ? lastResult.solution.values
      : null;

  const showTempMessage = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 3200);
  };

  const handleAddBengaluruJunction = () => {
    setFormError('');
    const loc = BENGALURU_LOCATIONS.find((l) => l.id === selectedBengaluruId);
    if (!loc) return;
    if (junctions.some((j) => j.id === loc.id)) {
      setFormError(`${loc.name} (${loc.id}) is already in the active network.`);
      return;
    }
    onUpdateNetwork(
      {
        ...network,
        junctions: [
          ...junctions,
          { id: loc.id, label: loc.name, lat: loc.lat, lng: loc.lng, x: loc.x, y: loc.y },
        ],
      },
      true
    );
    showTempMessage(`Added ${loc.name} (${loc.id}).`);
  };

  const handleAddJunction = (e) => {
    e.preventDefault();
    setFormError('');
    const candidateId = (newJunctionId || suggestNextId('J', junctions)).trim();
    if (!candidateId) {
      setFormError('Junction ID cannot be empty.');
      return;
    }
    if (candidateId.toUpperCase() === EXTERNAL_NODE) {
      setFormError(`"${EXTERNAL_NODE}" is reserved and cannot be used as a junction ID.`);
      return;
    }
    if (junctions.some((j) => j.id === candidateId)) {
      setFormError(`Junction ID "${candidateId}" already exists.`);
      return;
    }

    const index = junctions.length;
    const x = 130 + ((index * 155) % 500);
    const y = 115 + Math.floor((index * 155) / 500) * 140;
    const rawLabel = newJunctionLabel.trim() || candidateId;
    const matchedGeo = ALL_BENGALURU_AREAS.find(
      (a) =>
        a.name.toLowerCase() === rawLabel.toLowerCase() ||
        a.id.toLowerCase() === candidateId.toLowerCase()
    );

    onUpdateNetwork(
      {
        ...network,
        junctions: [
          ...junctions,
          {
            id: candidateId,
            label: rawLabel,
            lat: matchedGeo?.lat ?? null,
            lng: matchedGeo?.lng ?? null,
            x: Math.min(680, x),
            y: Math.min(350, y),
          },
        ],
      },
      true
    );
    setNewJunctionId('');
    setNewJunctionLabel('');
    if (newRoadTo === EXTERNAL_NODE && newRoadFrom === EXTERNAL_NODE) {
      setNewRoadTo(candidateId);
    }
    showTempMessage(`Added custom junction ${candidateId}.`);
  };

  const startRenameJunction = (j) => {
    setEditingJunctionId(j.id);
    setRenameIdValue(j.id);
    setRenameLabelValue(j.label || j.id);
    setFormError('');
  };

  const handleSaveRenameJunction = (oldId) => {
    setFormError('');
    const nextId = renameIdValue.trim();
    if (!nextId) {
      setFormError('Junction ID cannot be empty.');
      return;
    }
    if (nextId.toUpperCase() === EXTERNAL_NODE) {
      setFormError(`"${EXTERNAL_NODE}" is reserved.`);
      return;
    }
    if (nextId !== oldId && junctions.some((j) => j.id === nextId)) {
      setFormError(`Another junction already uses ID "${nextId}".`);
      return;
    }

    const nextJunctions = junctions.map((j) =>
      j.id === oldId ? { ...j, id: nextId, label: renameLabelValue.trim() || nextId } : j
    );
    const nextRoads = roads.map((r) => ({
      ...r,
      from: r.from === oldId ? nextId : r.from,
      to: r.to === oldId ? nextId : r.to,
    }));

    onUpdateNetwork({ ...network, junctions: nextJunctions, roads: nextRoads }, true);
    if (selectedJunctionId === oldId) setSelectedJunctionId(nextId);
    setEditingJunctionId(null);
    showTempMessage(`Updated junction ${oldId} → ${nextId}.`);
  };

  const handleDeleteJunction = (junctionId) => {
    const jObj = junctions.find((j) => j.id === junctionId);
    const displayName = jObj?.label ? `${jObj.label} (${junctionId})` : junctionId;
    const connectedCount = roads.filter((r) => r.from === junctionId || r.to === junctionId).length;
    onRequestConfirm({
      title: `Delete ${displayName}?`,
      message:
        connectedCount > 0
          ? `${displayName} has ${connectedCount} connected road(s). Deleting it will also remove those connected roads.`
          : `Remove ${displayName} from the network?`,
      confirmLabel: 'Delete Junction',
      onConfirm: () => {
        onUpdateNetwork(
          {
            ...network,
            junctions: junctions.filter((j) => j.id !== junctionId),
            roads: roads.filter((r) => r.from !== junctionId && r.to !== junctionId),
          },
          true
        );
        if (selectedJunctionId === junctionId) setSelectedJunctionId(null);
      },
    });
  };

  const handleAddRoad = (e) => {
    e.preventDefault();
    setFormError('');
    const candidateId = (newRoadId || suggestNextId('R', roads)).trim();
    if (!candidateId) {
      setFormError('Road ID cannot be empty.');
      return;
    }
    if (roads.some((r) => r.id === candidateId)) {
      setFormError(`Road ID "${candidateId}" already exists.`);
      return;
    }
    if (newRoadFrom === EXTERNAL_NODE && newRoadTo === EXTERNAL_NODE) {
      setFormError('A road must connect to at least one junction (cannot be External → External).');
      return;
    }
    if (newRoadFrom === newRoadTo) {
      setFormError(`A road cannot connect junction "${newRoadFrom}" to itself.`);
      return;
    }

    let parsedFlow = null;
    if (newRoadIsKnown) {
      if (newRoadFlow === '' || newRoadFlow === null) {
        setFormError('Enter a numeric traffic flow value or mark the road as Unknown.');
        return;
      }
      parsedFlow = Number(newRoadFlow);
      if (!Number.isFinite(parsedFlow)) {
        setFormError('Traffic flow must be a valid number.');
        return;
      }
      if (parsedFlow < 0) {
        setFormError('Traffic counts cannot be negative.');
        return;
      }
    }

    onUpdateNetwork(
      {
        ...network,
        roads: [
          ...roads,
          {
            id: candidateId,
            from: newRoadFrom,
            to: newRoadTo,
            isKnown: newRoadIsKnown,
            flow: parsedFlow,
          },
        ],
      },
      true
    );
    setNewRoadId('');
    showTempMessage(`Added road ${candidateId}.`);
  };

  const startEditRoad = (road) => {
    setSelectedRoadId(road.id);
    setEditingRoadId(road.id);
    setEditRoadDraft({
      id: road.id,
      from: road.from,
      to: road.to,
      isKnown: road.isKnown,
      flow: road.isKnown ? String(road.flow ?? '') : '',
    });
    setFormError('');
  };

  const handleSaveEditRoad = (originalId) => {
    setFormError('');
    const d = editRoadDraft;
    const nextId = (d.id || '').trim();
    if (!nextId) {
      setFormError('Road ID cannot be empty.');
      return;
    }
    if (nextId !== originalId && roads.some((r) => r.id === nextId)) {
      setFormError(`Road ID "${nextId}" already exists.`);
      return;
    }
    if (d.from === EXTERNAL_NODE && d.to === EXTERNAL_NODE) {
      setFormError('Road cannot be External → External.');
      return;
    }
    if (d.from === d.to) {
      setFormError('Origin and destination cannot be the same junction.');
      return;
    }

    let parsedFlow = null;
    if (d.isKnown) {
      if (d.flow === '' || d.flow === null) {
        setFormError('Known road requires a valid numeric flow value.');
        return;
      }
      parsedFlow = Number(d.flow);
      if (!Number.isFinite(parsedFlow) || parsedFlow < 0) {
        setFormError('Known road flow must be a non-negative number.');
        return;
      }
    }

    onUpdateNetwork(
      {
        ...network,
        roads: roads.map((r) =>
          r.id === originalId
            ? { id: nextId, from: d.from, to: d.to, isKnown: d.isKnown, flow: parsedFlow }
            : r
        ),
      },
      true
    );
    setEditingRoadId(null);
    setEditRoadDraft(null);
    setSelectedRoadId(nextId);
    showTempMessage(`Updated road ${nextId}.`);
  };

  const handleDeleteRoad = (roadId) => {
    onRequestConfirm({
      title: `Delete Road ${roadId}?`,
      message: `Remove road ${roadId} from the traffic network?`,
      confirmLabel: 'Delete Road',
      onConfirm: () => {
        onUpdateNetwork(
          {
            ...network,
            roads: roads.filter((r) => r.id !== roadId),
          },
          true
        );
        if (selectedRoadId === roadId) setSelectedRoadId(null);
      },
    });
  };

  const handleMoveJunction = (id, x, y) => {
    onUpdateNetwork(
      {
        ...network,
        junctions: junctions.map((j) => (j.id === id ? { ...j, x, y } : j)),
      },
      false,
      true
    );
  };

  const selectedJunction = junctions.find((j) => j.id === selectedJunctionId) || null;
  const selectedRoad = roads.find((r) => r.id === selectedRoadId) || null;
  const activeScenario = BENGALURU_SCENARIOS.find((s) => s.key === network.scenarioKey);
  const isPredefinedScenario = Boolean(activeScenario);

  return (
    <>
      {/* Toolbar Card */}
      <div className="card">
        <div className="form-row" style={{ justifyContent: 'space-between' }}>
          <div className="field" style={{ minWidth: '200px', maxWidth: '280px' }}>
            <label htmlFor="builder-scenario-select">Select Bengaluru Traffic Scenario:</label>
            <select
              id="builder-scenario-select"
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
            <div className="field" style={{ minWidth: '185px', maxWidth: '240px' }}>
              <label htmlFor="builder-dataset-select">Demo Dataset:</label>
              <select
                id="builder-dataset-select"
                className="select"
                value={network.datasetKey || 'peak'}
                onChange={(e) => onChangeDataset(e.target.value)}
              >
                <option value="peak">Peak-Hour (Synthetic)</option>
                <option value="offpeak">Off-Peak-Hour (Synthetic)</option>
              </select>
            </div>
          )}

          <div className="field" style={{ minWidth: '200px', maxWidth: '280px' }}>
            <label htmlFor="network-name-input">Network Name</label>
            <input
              id="network-name-input"
              className="input"
              value={network.networkName || ''}
              onChange={(e) => onUpdateNetwork({ ...network, networkName: e.target.value })}
              placeholder="e.g., Bengaluru Custom Corridor"
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                const ok = await onSaveNetwork();
                if (ok !== false) {
                  showTempMessage(`Saved "${network.networkName || 'Untitled Network'}".`);
                }
              }}
            >
              <Bookmark size={15} />
              Save Network
            </button>

            <button type="button" className="btn btn-danger-outline" onClick={onRequestReset}>
              <RotateCcw size={15} />
              Reset
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (junctions.length === 0 && areaQuery.trim() && onBuildArea) {
                  onBuildArea(areaQuery.trim(), {
                    solve: true,
                    navigateTarget: 'results',
                    saveHistory: true,
                  });
                } else {
                  onSolveNow();
                }
              }}
            >
              <Play size={15} />
              Solve System
            </button>
          </div>
        </div>

        {/* Quick-Build & Calculate by Area Name */}
        <AreaQuickCalculate
          id="builder-area-input"
          label="Quick-Build & Live Calculate by Area Name"
          placeholder="Type any Bengaluru area (e.g., Dairy Circle, Koramangala, Whitefield)"
          network={network}
          lastResult={lastResult}
          onBuildArea={onBuildArea}
          onNavigate={onNavigate}
          showBuildOnly
          onFeedback={showTempMessage}
          onError={setFormError}
          queryValue={areaQuery}
          onQueryChange={setAreaQuery}
        />

        <p style={{ margin: '10px 0 0', fontSize: '12.5px', color: '#94A3B8' }}>
          {activeScenario
            ? `${activeScenario.optionLabel}: ${activeScenario.corridorSummary}`
            : 'Custom mode: enter an Area Name above to auto-build, or add junctions & roads below.'}
        </p>

        {savedNetworks.length > 0 && (
          <div
            style={{
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '1px solid rgba(148, 163, 184, 0.16)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                fontSize: '12.5px',
                fontWeight: 600,
                color: '#94A3B8',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <FolderOpen size={14} />
              Saved Networks:
            </span>
            {savedNetworks.map((item) => (
              <span
                key={item.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#1E293B',
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  borderRadius: '999px',
                  padding: '3px 8px 3px 10px',
                  fontSize: '12px',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onRestoreSavedNetwork(item.id);
                    showTempMessage(`Restored "${item.networkName}".`);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: '#22D3EE',
                    fontWeight: 600,
                  }}
                >
                  {item.networkName} ({item.junctionCount ?? item.junctions?.length ?? 0}J/
                  {item.roadCount ?? item.roads?.length ?? 0}R)
                </button>
                <button
                  type="button"
                  aria-label={`Delete saved network ${item.networkName}`}
                  onClick={() =>
                    onRequestConfirm({
                      title: 'Delete Saved Network?',
                      message: `Remove "${item.networkName}" from saved networks?`,
                      confirmLabel: 'Delete',
                      onConfirm: () => onDeleteSavedNetwork(item.id),
                    })
                  }
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: '#94A3B8',
                    display: 'inline-flex',
                  }}
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Feedback & Validation Banners */}
      {formError && (
        <div className="alert alert-red">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>{formError}</div>
        </div>
      )}

      {feedbackMsg && (
        <div className="alert alert-green">
          <Check size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>{feedbackMsg}</div>
        </div>
      )}

      {junctions.length === 0 && roads.length === 0 ? (
        <div className="alert alert-blue">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Empty Network:</strong> Start typing any area name above (e.g.{' '}
            <em>Dairy Circle</em>, <em>Koramangala</em>, <em>Whitefield</em>) to build and
            calculate live, or add junctions &amp; roads below.
          </div>
        </div>
      ) : (
        !validation.isValid && (
          <div className="alert alert-red">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Network Validation Issues</strong>
              <ul>
                {validation.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          </div>
        )
      )}

      {validation.warnings.length > 0 && (
        <div className="alert alert-orange">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Network Notes</strong>
            <ul>
              {validation.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Main Builder Split */}
      <div className="builder-grid">
        {/* Left Column: Junctions & Roads */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">1. Manage Bengaluru Junctions</h2>
                <p className="card-subtitle">
                  Pick from 18 Bengaluru locations or add a custom junction
                </p>
              </div>
              <span className="badge badge-blue">{junctions.length} total</span>
            </div>

            <div
              className="form-row"
              style={{
                marginBottom: '14px',
                paddingBottom: '12px',
                borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
              }}
            >
              <div className="field">
                <label htmlFor="bengaluru-loc-select">
                  <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                  Bengaluru Junction Catalog (18 Locations)
                </label>
                <select
                  id="bengaluru-loc-select"
                  className="select"
                  value={selectedBengaluruId}
                  onChange={(e) => setSelectedBengaluruId(e.target.value)}
                >
                  {BENGALURU_LOCATIONS.map((loc) => {
                    const alreadyAdded = junctions.some((j) => j.id === loc.id);
                    return (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} ({loc.id}){alreadyAdded ? ' — Added' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAddBengaluruJunction}
              >
                <Plus size={15} />
                Add Location
              </button>
            </div>

            <form onSubmit={handleAddJunction} className="form-row" style={{ marginBottom: '14px' }}>
              <div className="field" style={{ maxWidth: '115px' }}>
                <label htmlFor="new-junction-id">Custom ID</label>
                <input
                  id="new-junction-id"
                  className="input"
                  value={newJunctionId}
                  onChange={(e) => setNewJunctionId(e.target.value)}
                  placeholder={suggestNextId('J', junctions)}
                />
              </div>
              <div className="field">
                <label htmlFor="new-junction-label">Junction Name</label>
                <input
                  id="new-junction-label"
                  className="input"
                  value={newJunctionLabel}
                  onChange={(e) => setNewJunctionLabel(e.target.value)}
                  placeholder="e.g., Dairy Circle"
                />
              </div>
              <button type="submit" className="btn btn-navy">
                <Plus size={15} />
                Add
              </button>
            </form>

            {junctions.length === 0 ? (
              <div className="empty-state" style={{ padding: '16px' }}>
                <p style={{ margin: 0 }}>
                  No junctions yet. Pick a Bengaluru location above or add a custom junction.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Junction Name</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {junctions.map((j) => (
                      <tr
                        key={j.id}
                        style={
                          selectedJunctionId === j.id
                            ? { background: 'rgba(59, 130, 246, 0.14)' }
                            : undefined
                        }
                      >
                        {editingJunctionId === j.id ? (
                          <>
                            <td>
                              <input
                                aria-label="Edit junction ID"
                                className="input"
                                style={{ padding: '4px 8px', width: '74px' }}
                                value={renameIdValue}
                                onChange={(e) => setRenameIdValue(e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                aria-label="Edit junction label"
                                className="input"
                                style={{ padding: '4px 8px' }}
                                value={renameLabelValue}
                                onChange={(e) => setRenameLabelValue(e.target.value)}
                              />
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm btn-icon"
                                title="Save"
                                onClick={() => handleSaveRenameJunction(j.id)}
                              >
                                <Check size={14} />
                              </button>{' '}
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm btn-icon"
                                title="Cancel"
                                onClick={() => setEditingJunctionId(null)}
                              >
                                <X size={14} />
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedJunctionId(selectedJunctionId === j.id ? null : j.id)
                                }
                                className="badge badge-cyan mono"
                                style={{ cursor: 'pointer' }}
                              >
                                {j.id}
                              </button>
                            </td>
                            <td style={{ fontSize: '13px', fontWeight: 500 }}>
                              {j.label || j.id}
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm btn-icon"
                                title={`Rename ${j.id}`}
                                onClick={() => startRenameJunction(j)}
                              >
                                <Edit2 size={14} />
                              </button>{' '}
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm btn-icon"
                                title={`Delete ${j.id}`}
                                onClick={() => handleDeleteJunction(j.id)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">2. Add Directed Road</h2>
                <p className="card-subtitle">Connect Bengaluru junctions or boundary entry/exit</p>
              </div>
              <span className="badge badge-blue">{roads.length} total</span>
            </div>

            <form
              onSubmit={handleAddRoad}
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="new-road-id">Road ID</label>
                  <input
                    id="new-road-id"
                    className="input"
                    value={newRoadId}
                    onChange={(e) => setNewRoadId(e.target.value)}
                    placeholder={suggestNextId('R', roads)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-road-type">Flow Status</label>
                  <select
                    id="new-road-type"
                    className="select"
                    value={newRoadIsKnown ? 'known' : 'unknown'}
                    onChange={(e) => setNewRoadIsKnown(e.target.value === 'known')}
                  >
                    <option value="known">Known Flow (veh/hr)</option>
                    <option value="unknown">Unknown Flow (?)</option>
                  </select>
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="new-road-from">From (Origin)</label>
                  <select
                    id="new-road-from"
                    className="select"
                    value={newRoadFrom}
                    onChange={(e) => setNewRoadFrom(e.target.value)}
                  >
                    <option value={EXTERNAL_NODE}>External Entry (Feeder Inflow)</option>
                    {junctions.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label || j.id} ({j.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="new-road-to">To (Destination)</label>
                  <select
                    id="new-road-to"
                    className="select"
                    value={newRoadTo}
                    onChange={(e) => setNewRoadTo(e.target.value)}
                  >
                    <option value={EXTERNAL_NODE}>External Exit (Corridor Outflow)</option>
                    {junctions.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label || j.id} ({j.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {newRoadIsKnown && (
                <div className="field">
                  <label htmlFor="new-road-flow">Known Traffic Flow (vehicles/hour)</label>
                  <input
                    id="new-road-flow"
                    type="number"
                    step="any"
                    min="0"
                    className="input"
                    value={newRoadFlow}
                    onChange={(e) => setNewRoadFlow(e.target.value)}
                    placeholder="e.g., 1200"
                  />
                </div>
              )}

              <button type="submit" className="btn btn-primary" disabled={junctions.length === 0}>
                <Plus size={15} />
                Add Road Connection
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Interactive Map + Road Table + Ready/Solve Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Interactive Bengaluru Traffic Map</h2>
                <p className="card-subtitle">
                  Geographic OpenStreetMap view with Schematic Diagram alternative
                </p>
              </div>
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
              onMoveJunction={handleMoveJunction}
              interactive={true}
              height={430}
            />

            {(selectedJunction || selectedRoad) && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: '#1E293B',
                  border: '1px solid rgba(34, 211, 238, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  fontSize: '13px',
                }}
              >
                {selectedRoad ? (
                  <>
                    <div>
                      <strong>Selected Road:</strong>{' '}
                      <span className="mono">{selectedRoad.id}</span> ({selectedRoad.from} →{' '}
                      {selectedRoad.to}) —{' '}
                      {selectedRoad.isKnown
                        ? `${formatNumber(Number(selectedRoad.flow))} veh/hr`
                        : 'Unknown (?)'}
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEditRoad(selectedRoad)}
                      >
                        <Edit2 size={13} />
                        Edit Road
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => handleDeleteRoad(selectedRoad.id)}
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <strong>Selected Junction:</strong>{' '}
                      {selectedJunction.label || selectedJunction.id} (
                      <span className="mono">{selectedJunction.id}</span>) ·{' '}
                      {roads.filter((r) => r.to === selectedJunction.id).length} incoming /{' '}
                      {roads.filter((r) => r.from === selectedJunction.id).length} outgoing roads
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedJunctionId(null)}
                    >
                      Clear Selection
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Road Connections &amp; Traffic Counts</h2>
                <p className="card-subtitle">
                  Edit known vehicles/hour counts, mark unknown (?), or delete connections
                </p>
              </div>
            </div>

            {roads.length === 0 ? (
              <div className="empty-state">
                <h4>No Roads Configured</h4>
                <p>Add a road on the left to connect junctions or specify feeder inflows/outflows.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Road ID</th>
                      <th>Direction</th>
                      <th>Type</th>
                      <th>Flow (veh/hr)</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roads.map((r) => {
                      const isEditing = editingRoadId === r.id && editRoadDraft;
                      if (isEditing) {
                        return (
                          <tr key={r.id}>
                            <td>
                              <input
                                aria-label="Edit road ID"
                                className="input"
                                style={{ width: '80px', padding: '4px 8px' }}
                                value={editRoadDraft.id}
                                onChange={(e) =>
                                  setEditRoadDraft({ ...editRoadDraft, id: e.target.value })
                                }
                              />
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                <select
                                  aria-label="Edit road origin"
                                  className="select"
                                  style={{ padding: '4px 6px', minWidth: '90px' }}
                                  value={editRoadDraft.from}
                                  onChange={(e) =>
                                    setEditRoadDraft({ ...editRoadDraft, from: e.target.value })
                                  }
                                >
                                  <option value={EXTERNAL_NODE}>External</option>
                                  {junctions.map((j) => (
                                    <option key={j.id} value={j.id}>
                                      {j.id}
                                    </option>
                                  ))}
                                </select>
                                <span>→</span>
                                <select
                                  aria-label="Edit road destination"
                                  className="select"
                                  style={{ padding: '4px 6px', minWidth: '90px' }}
                                  value={editRoadDraft.to}
                                  onChange={(e) =>
                                    setEditRoadDraft({ ...editRoadDraft, to: e.target.value })
                                  }
                                >
                                  <option value={EXTERNAL_NODE}>External</option>
                                  {junctions.map((j) => (
                                    <option key={j.id} value={j.id}>
                                      {j.id}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td>
                              <select
                                aria-label="Edit road known status"
                                className="select"
                                style={{ padding: '4px 6px' }}
                                value={editRoadDraft.isKnown ? 'known' : 'unknown'}
                                onChange={(e) =>
                                  setEditRoadDraft({
                                    ...editRoadDraft,
                                    isKnown: e.target.value === 'known',
                                  })
                                }
                              >
                                <option value="known">Known</option>
                                <option value="unknown">Unknown</option>
                              </select>
                            </td>
                            <td>
                              {editRoadDraft.isKnown ? (
                                <input
                                  aria-label="Edit road flow"
                                  type="number"
                                  min="0"
                                  step="any"
                                  className="input"
                                  style={{ width: '92px', padding: '4px 8px' }}
                                  value={editRoadDraft.flow}
                                  onChange={(e) =>
                                    setEditRoadDraft({ ...editRoadDraft, flow: e.target.value })
                                  }
                                />
                              ) : (
                                <span className="badge badge-orange">? Unknown</span>
                              )}
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm btn-icon"
                                title="Save"
                                onClick={() => handleSaveEditRoad(r.id)}
                              >
                                <Check size={14} />
                              </button>{' '}
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm btn-icon"
                                title="Cancel"
                                onClick={() => {
                                  setEditingRoadId(null);
                                  setEditRoadDraft(null);
                                }}
                              >
                                <X size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      }

                      const fromStr = r.from === EXTERNAL_NODE ? 'External' : r.from;
                      const toStr = r.to === EXTERNAL_NODE ? 'External' : r.to;

                      return (
                        <tr
                          key={r.id}
                          style={
                            selectedRoadId === r.id
                              ? { background: 'rgba(168, 85, 247, 0.14)' }
                              : undefined
                          }
                        >
                          <td className="mono" style={{ fontWeight: 700 }}>
                            {r.id}
                          </td>
                          <td>
                            <span className="mono">
                              {fromStr} → {toStr}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${r.isKnown ? 'badge-blue' : 'badge-orange'}`}>
                              {r.isKnown ? 'Known' : 'Unknown'}
                            </span>
                          </td>
                          <td className="mono">
                            {r.isKnown ? `${formatNumber(Number(r.flow))} veh/hr` : '? (solve)'}
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm btn-icon"
                              title={`Edit ${r.id}`}
                              onClick={() => startEditRoad(r)}
                            >
                              <Edit2 size={14} />
                            </button>{' '}
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm btn-icon"
                              title={`Delete ${r.id}`}
                              onClick={() => handleDeleteRoad(r.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Calculation Gate Card (No Equations/Matrices/Results shown before solving) */}
          <div className="card">
            {!lastResult ? (
              <div className="empty-state">
                <h4>Ready to Solve Network</h4>
                <p>
                  Your traffic network is ready. Click Solve System to calculate unknown traffic
                  flows.
                </p>
                <button type="button" className="btn btn-primary" onClick={onSolveNow}>
                  <Play size={15} />
                  Solve System
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CheckCircle2 size={18} color="#22C55E" />
                  <span>
                    Solution calculated for current network ({roads.filter((r) => !r.isKnown).length}{' '}
                    unknown road(s)).
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onNavigate('results')}
                >
                  View Full Results &amp; Matrices
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
