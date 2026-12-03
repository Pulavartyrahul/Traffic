import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { ALL_BENGALURU_AREAS } from '../engine/bengaluruData.js';
import { getClassificationLabel } from '../engine/exportReport.js';
import { formatNumber } from '../engine/trafficSolver.js';

function isExactAreaMatch(text) {
  const norm = String(text || '').trim().toLowerCase();
  if (!norm) return false;
  return ALL_BENGALURU_AREAS.some(
    (area) => area.name.toLowerCase() === norm || area.id.toLowerCase() === norm
  );
}

/**
 * Shared live Area-Name builder + solver input.
 * Typing an area name (>= 2 chars) automatically constructs the corridor
 * and calculates unknown traffic flows in-place right in front of the user.
 */
export default function AreaQuickCalculate({
  id = 'area-quick-calc',
  label = 'Type Area Name to Calculate Live:',
  placeholder = 'Type any area (e.g., Koramangala, Dairy Circle, Whitefield, Indiranagar)',
  network,
  lastResult,
  onBuildArea,
  onNavigate,
  showBuildOnly = false,
  onFeedback,
  onError,
  queryValue,
  onQueryChange,
}) {
  const [internalQuery, setInternalQuery] = useState('');
  const query = queryValue !== undefined ? queryValue : internalQuery;
  const setQuery = onQueryChange || setInternalQuery;

  const [isCalculating, setIsCalculating] = useState(false);
  const [activeLiveQuery, setActiveLiveQuery] = useState('');
  const [liveSolvedAt, setLiveSolvedAt] = useState(null);

  const debounceRef = useRef(null);
  const reqSeqRef = useRef(0);
  const skipNextEffectRef = useRef(false);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const triggerSolve = async (rawText, { saveHistory = false } = {}) => {
    const trimmed = String(rawText || '').trim();
    if (!trimmed || !onBuildArea) return;

    const mySeq = ++reqSeqRef.current;
    setIsCalculating(true);
    setActiveLiveQuery(trimmed);

    try {
      const res = await onBuildArea(trimmed, {
        solve: true,
        navigateTarget: null,
        saveHistory,
      });
      if (reqSeqRef.current === mySeq && res?.solvedAt) {
        setLiveSolvedAt(res.solvedAt);
      }
    } finally {
      if (reqSeqRef.current === mySeq) {
        setIsCalculating(false);
      }
    }
  };

  // Auto-calculate as the user types an area name (>= 2 characters)
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    if (skipNextEffectRef.current) {
      skipNextEffectRef.current = false;
      return;
    }

    const trimmed = String(query || '').trim();
    if (trimmed.length < 2) {
      setIsCalculating(false);
      if (!trimmed) {
        setActiveLiveQuery('');
        setLiveSolvedAt(null);
      }
      return;
    }

    setIsCalculating(true);
    const delayMs = isExactAreaMatch(trimmed) ? 80 : 250;
    debounceRef.current = setTimeout(() => {
      triggerSolve(trimmed, { saveHistory: false });
    }, delayMs);
  }, [query]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = String(query || '').trim();
    if (!trimmed) {
      onError?.('Enter an area name (e.g., Koramangala, Dairy Circle, Whitefield).');
      return;
    }
    onError?.('');
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    triggerSolve(trimmed, { saveHistory: true });
  };

  const handleClear = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    skipNextEffectRef.current = true;
    setQuery('');
    setIsCalculating(false);
    setActiveLiveQuery('');
    setLiveSolvedAt(null);
  };

  const datalistId = `${id}-datalist`;
  const hasMatchingResult =
    Boolean(activeLiveQuery && lastResult && liveSolvedAt && lastResult.solvedAt === liveSolvedAt);
  const showLivePanel = isCalculating || hasMatchingResult;
  const solvedValues =
    lastResult?.success && lastResult.solution?.classification === 'UNIQUE'
      ? lastResult.solution.values
      : null;

  return (
    <div
      style={{
        marginTop: '12px',
        paddingTop: '12px',
        borderTop: '1px solid rgba(148, 163, 184, 0.16)',
      }}
    >
      <form onSubmit={handleSubmit} className="form-row" style={{ alignItems: 'flex-end' }}>
        <div className="field" style={{ minWidth: '220px' }}>
          <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Sparkles size={13} color="#22D3EE" />
            <span>{label}</span>
          </label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              id={id}
              list={datalistId}
              className="input"
              style={{ paddingRight: query ? '32px' : undefined }}
              value={query}
              onChange={(e) => {
                onError?.('');
                setQuery(e.target.value);
              }}
              placeholder={placeholder}
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear area search"
                onClick={handleClear}
                style={{
                  position: 'absolute',
                  right: '8px',
                  background: 'none',
                  border: 'none',
                  padding: '2px',
                  cursor: 'pointer',
                  color: '#94A3B8',
                  display: 'inline-flex',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <datalist id={datalistId}>
            {ALL_BENGALURU_AREAS.map((area) => (
              <option key={area.id} value={area.name} />
            ))}
          </datalist>
        </div>

        {showBuildOnly && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!String(query || '').trim()}
            onClick={() => {
              const trimmed = String(query || '').trim();
              if (!trimmed) {
                onError?.('Enter an area name first.');
                return;
              }
              if (debounceRef.current) {
                clearTimeout(debounceRef.current);
                debounceRef.current = null;
              }
              onError?.('');
              onBuildArea?.(trimmed, { solve: false, navigateTarget: null, saveHistory: false });
              setActiveLiveQuery('');
              setIsCalculating(false);
              onFeedback?.(`Built topology for "${trimmed}".`);
            }}
          >
            Build Area
          </button>
        )}

        <button
          type="submit"
          className="btn btn-navy btn-sm"
          disabled={!String(query || '').trim()}
        >
          <Play size={14} />
          Calculate Area
        </button>
      </form>

      {showLivePanel && (
        <div
          data-testid="live-area-calculation"
          style={{
            marginTop: '10px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: '#1E293B',
            border: isCalculating
              ? '1px solid rgba(34, 211, 238, 0.45)'
              : '1px solid rgba(34, 197, 94, 0.38)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          {isCalculating ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
              <Loader2 size={15} color="#22D3EE" className="spin-icon" />
              <span style={{ color: '#E2E8F0' }}>
                Calculating traffic equations for{' '}
                <strong style={{ color: '#22D3EE' }}>{String(query || '').trim()}</strong>...
              </span>
            </div>
          ) : (
            lastResult?.success && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <CheckCircle2 size={15} color="#22C55E" />
                  <strong style={{ fontSize: '13px', color: '#F8FAFC' }}>
                    {network?.networkName || activeLiveQuery}
                  </strong>
                  <span className="badge badge-blue">
                    {getClassificationLabel(lastResult.solution.classification)}
                  </span>
                  <span
                    className={`badge ${
                      lastResult.verification?.allVerified ? 'badge-green' : 'badge-red'
                    }`}
                  >
                    {lastResult.verification?.allVerified ? 'Equations Verified' : 'Check Verification'}
                  </span>
                  {solvedValues &&
                    Object.entries(solvedValues).map(([roadId, val]) => (
                      <span
                        key={roadId}
                        className={`badge ${val < 0 ? 'badge-red' : 'badge-green'} mono`}
                      >
                        {roadId} = {formatNumber(val)} veh/hr
                      </span>
                    ))}
                </div>

                {onNavigate && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onNavigate('results')}
                  >
                    Full Matrices
                    <ArrowRight size={13} />
                  </button>
                )}
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}
