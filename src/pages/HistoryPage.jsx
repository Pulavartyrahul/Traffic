import React from 'react';
import { Eye, History, Trash2 } from 'lucide-react';
import { getClassificationLabel } from '../engine/exportReport.js';

function classificationBadgeClass(classification, isPhysicallyValid) {
  if (classification === 'UNIQUE' || classification === 'ALL_KNOWN_BALANCED') {
    return isPhysicallyValid ? 'badge-green' : 'badge-red';
  }
  if (classification === 'MULTIPLE') return 'badge-orange';
  return 'badge-red';
}

export default function HistoryPage({
  history,
  onViewEntry,
  onDeleteEntry,
  onClearHistory,
  onRequestConfirm,
  onNavigate,
}) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <History size={18} color="#22D3EE" />
            Calculation History
          </h2>
          <p className="card-subtitle">
            Persistent records ({history.length} record{history.length === 1 ? '' : 's'})
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={() =>
              onRequestConfirm({
                title: 'Clear All History?',
                message: `Delete all ${history.length} saved calculation record(s)?`,
                confirmLabel: 'Clear History',
                onConfirm: onClearHistory,
              })
            }
          >
            <Trash2 size={14} />
            Clear All
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="empty-state">
          <h4>No Calculation History</h4>
          <p>Solve a traffic network to record its results here.</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('solve')}>
            Go to Solve Traffic Flow
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>Network</th>
                <th>Size</th>
                <th>Classification</th>
                <th>Summary</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => (
                <tr key={entry.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: '12px', color: '#94A3B8' }}>
                    {new Date(entry.timestamp).toLocaleString()}
                  </td>
                  <td style={{ fontWeight: 600 }}>{entry.networkName}</td>
                  <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                    {entry.junctionCount}J / {entry.roadCount}R
                  </td>
                  <td>
                    <span
                      className={`badge ${classificationBadgeClass(
                        entry.classification,
                        entry.isPhysicallyValid
                      )}`}
                    >
                      {getClassificationLabel(entry.classification)}
                    </span>
                  </td>
                  <td style={{ maxWidth: '240px', fontSize: '12.5px', color: '#94A3B8' }}>
                    {entry.summary}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onViewEntry(entry)}
                    >
                      <Eye size={14} />
                      View
                    </button>{' '}
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm btn-icon"
                      title="Delete record"
                      onClick={() =>
                        onRequestConfirm({
                          title: 'Delete Record?',
                          message: `Delete record for "${entry.networkName}"?`,
                          confirmLabel: 'Delete',
                          onConfirm: () => onDeleteEntry(entry.id),
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
