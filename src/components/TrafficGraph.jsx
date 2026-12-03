import React, { useRef, useState } from 'react';
import { EXTERNAL_NODE, formatNumber } from '../engine/trafficSolver.js';

const VIEW_WIDTH = 860;
const VIEW_HEIGHT = 450;
const NODE_RADIUS = 22;

function getRoadColor(road, solvedValues, selectedJunctionId, selectedRoadId) {
  if (selectedRoadId && road.id === selectedRoadId) {
    return '#A855F7';
  }
  const isUnknown = !road.isKnown;
  const solvedVal = isUnknown && solvedValues ? solvedValues[road.id] : undefined;

  if (isUnknown) {
    if (solvedVal !== undefined) {
      return solvedVal < 0 ? '#EF4444' : '#22C55E';
    }
    return '#F59E0B';
  }

  if (selectedJunctionId) {
    if (road.to === selectedJunctionId) return '#22D3EE';
    if (road.from === selectedJunctionId) return '#60A5FA';
  }

  if (road.from === EXTERNAL_NODE) return '#22D3EE';
  if (road.to === EXTERNAL_NODE) return '#60A5FA';
  return '#3B82F6';
}

function getMarkerId(color) {
  switch (color) {
    case '#A855F7':
      return 'arrow-purple';
    case '#22C55E':
      return 'arrow-green';
    case '#EF4444':
      return 'arrow-red';
    case '#F59E0B':
      return 'arrow-amber';
    case '#22D3EE':
      return 'arrow-cyan';
    case '#60A5FA':
      return 'arrow-sky';
    default:
      return 'arrow-blue';
  }
}

export default function TrafficGraph({
  junctions,
  roads,
  solvedValues = null,
  selectedJunctionId = null,
  selectedRoadId = null,
  onSelectJunction,
  onSelectRoad,
  onMoveJunction,
  interactive = true,
}) {
  const svgRef = useRef(null);
  const [draggingId, setDraggingId] = useState(null);

  const junctionMap = new Map(
    junctions.map((j, idx) => [
      j.id,
      {
        ...j,
        x: typeof j.x === 'number' ? j.x : 120 + ((idx * 155) % 620),
        y: typeof j.y === 'number' ? j.y : 140 + Math.floor((idx * 155) / 620) * 140,
      },
    ])
  );

  const toSvgCoords = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return { x: 430, y: 225 };
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * VIEW_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * VIEW_HEIGHT;
    return {
      x: Math.max(55, Math.min(VIEW_WIDTH - 55, Math.round(x))),
      y: Math.max(55, Math.min(VIEW_HEIGHT - 55, Math.round(y))),
    };
  };

  const handlePointerDown = (e, junctionId) => {
    if (onSelectJunction) onSelectJunction(junctionId);
    if (!interactive || !onMoveJunction) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(junctionId);
  };

  const handlePointerMove = (e) => {
    if (!draggingId || !onMoveJunction) return;
    const { x, y } = toSvgCoords(e.clientX, e.clientY);
    onMoveJunction(draggingId, x, y);
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  const pairGroups = new Map();
  const extInGroups = new Map();
  const extOutGroups = new Map();

  roads.forEach((road) => {
    if (road.from !== EXTERNAL_NODE && road.to !== EXTERNAL_NODE) {
      const key = [road.from, road.to].sort().join('__');
      if (!pairGroups.has(key)) pairGroups.set(key, []);
      pairGroups.get(key).push(road.id);
    } else if (road.from === EXTERNAL_NODE) {
      if (!extInGroups.has(road.to)) extInGroups.set(road.to, []);
      extInGroups.get(road.to).push(road.id);
    } else if (road.to === EXTERNAL_NODE) {
      if (!extOutGroups.has(road.from)) extOutGroups.set(road.from, []);
      extOutGroups.get(road.from).push(road.id);
    }
  });

  if (junctions.length === 0) {
    return (
      <div className="empty-state">
        <h4>No Junctions to Visualize</h4>
        <p>Select a Bengaluru Traffic Scenario or add junctions to view the schematic diagram.</p>
      </div>
    );
  }

  return (
    <div className="graph-container">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="graph-svg"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <defs>
          {[
            ['arrow-blue', '#3B82F6'],
            ['arrow-sky', '#60A5FA'],
            ['arrow-cyan', '#22D3EE'],
            ['arrow-amber', '#F59E0B'],
            ['arrow-green', '#22C55E'],
            ['arrow-red', '#EF4444'],
            ['arrow-purple', '#A855F7'],
          ].map(([id, fill]) => (
            <marker
              key={id}
              id={id}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={fill} />
            </marker>
          ))}
        </defs>

        {roads.map((road) => {
          const fromNode = road.from === EXTERNAL_NODE ? null : junctionMap.get(road.from);
          const toNode = road.to === EXTERNAL_NODE ? null : junctionMap.get(road.to);

          if ((road.from !== EXTERNAL_NODE && !fromNode) || (road.to !== EXTERNAL_NODE && !toNode)) {
            return null;
          }

          const isSelectedRoad = selectedRoadId === road.id;
          const isConnectedToSelectedJunction =
            selectedJunctionId &&
            (road.from === selectedJunctionId || road.to === selectedJunctionId);

          const color = getRoadColor(road, solvedValues, selectedJunctionId, selectedRoadId);
          const markerId = getMarkerId(color);
          const isUnknown = !road.isKnown;
          const hasSolved = isUnknown && solvedValues && solvedValues[road.id] !== undefined;
          const badgeText = isUnknown
            ? hasSolved
              ? `${road.id}: ${formatNumber(solvedValues[road.id])}`
              : `${road.id}: ?`
            : `${road.id}: ${formatNumber(Number(road.flow))}`;

          let pathD = '';
          let labelX = 0;
          let labelY = 0;
          let extPoint = null;
          let extType = null;

          if (fromNode && toNode) {
            const key = [road.from, road.to].sort().join('__');
            const group = pairGroups.get(key) || [road.id];
            const index = group.indexOf(road.id);
            const count = group.length;

            const dx = toNode.x - fromNode.x;
            const dy = toNode.y - fromNode.y;
            const dist = Math.hypot(dx, dy) || 1;
            const ux = dx / dist;
            const uy = dy / dist;
            const nx = -uy;
            const ny = ux;

            const startX = fromNode.x + ux * (NODE_RADIUS + 3);
            const startY = fromNode.y + uy * (NODE_RADIUS + 3);
            const endX = toNode.x - ux * (NODE_RADIUS + 5);
            const endY = toNode.y - uy * (NODE_RADIUS + 5);

            const spread = count === 1 ? 0 : (index - (count - 1) / 2) * 62;
            const ctrlX = (startX + endX) / 2 + nx * spread;
            const ctrlY = (startY + endY) / 2 + ny * spread;

            pathD = `M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`;
            labelX = 0.25 * startX + 0.5 * ctrlX + 0.25 * endX;
            labelY = 0.25 * startY + 0.5 * ctrlY + 0.25 * endY;
          } else if (!fromNode && toNode) {
            extType = 'IN';
            const group = extInGroups.get(road.to) || [road.id];
            const idx = group.indexOf(road.id);
            const count = group.length;
            const baseAngle = -Math.PI / 2;
            const angle = baseAngle + (idx - (count - 1) / 2) * 0.52;
            const len = 112;
            const startX = Math.max(48, Math.min(VIEW_WIDTH - 48, toNode.x + Math.cos(angle) * len));
            const startY = Math.max(28, Math.min(VIEW_HEIGHT - 28, toNode.y + Math.sin(angle) * len));
            const dx = toNode.x - startX;
            const dy = toNode.y - startY;
            const dist = Math.hypot(dx, dy) || 1;
            const endX = toNode.x - (dx / dist) * (NODE_RADIUS + 5);
            const endY = toNode.y - (dy / dist) * (NODE_RADIUS + 5);

            pathD = `M ${startX} ${startY} L ${endX} ${endY}`;
            labelX = startX + (endX - startX) * 0.25;
            labelY = startY + (endY - startY) * 0.25;
            extPoint = { x: startX, y: startY };
          } else if (fromNode && !toNode) {
            extType = 'OUT';
            const group = extOutGroups.get(road.from) || [road.id];
            const idx = group.indexOf(road.id);
            const count = group.length;
            const baseAngle = Math.PI / 2;
            const angle = baseAngle + (idx - (count - 1) / 2) * 0.52;
            const len = 118;
            const endX = Math.max(48, Math.min(VIEW_WIDTH - 48, fromNode.x + Math.cos(angle) * len));
            const endY = Math.max(28, Math.min(VIEW_HEIGHT - 28, fromNode.y + Math.sin(angle) * len));
            const dx = endX - fromNode.x;
            const dy = endY - fromNode.y;
            const dist = Math.hypot(dx, dy) || 1;
            const startX = fromNode.x + (dx / dist) * (NODE_RADIUS + 3);
            const startY = fromNode.y + (dy / dist) * (NODE_RADIUS + 3);

            pathD = `M ${startX} ${startY} L ${endX} ${endY}`;
            labelX = startX + (endX - startX) * 0.72;
            labelY = startY + (endY - startY) * 0.72;
            extPoint = { x: endX, y: endY };
          }

          const pillWidth = Math.max(60, badgeText.length * 6.8 + 14);
          const strokeWidth = isSelectedRoad || isConnectedToSelectedJunction ? 3.4 : 2.5;
          const clampedX = Math.max(pillWidth / 2 + 8, Math.min(VIEW_WIDTH - pillWidth / 2 - 8, labelX));
          const clampedY = Math.max(18, Math.min(VIEW_HEIGHT - 18, labelY));

          return (
            <g
              key={road.id}
              style={{ cursor: onSelectRoad ? 'pointer' : 'default' }}
              onClick={(e) => {
                if (onSelectRoad) {
                  e.stopPropagation();
                  onSelectRoad(road.id);
                }
              }}
            >
              <path
                d={pathD}
                fill="none"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeDasharray={isUnknown && !hasSolved ? '6 4' : undefined}
                markerEnd={`url(#${markerId})`}
              />
              {extPoint && (
                <circle
                  cx={extPoint.x}
                  cy={extPoint.y}
                  r="4"
                  fill={extType === 'IN' ? '#22D3EE' : '#60A5FA'}
                  stroke="#0B1120"
                  strokeWidth="1.5"
                />
              )}
              <g transform={`translate(${clampedX}, ${clampedY})`}>
                <rect
                  x={-pillWidth / 2}
                  y={-11}
                  width={pillWidth}
                  height={22}
                  rx={11}
                  fill="#0B1120"
                  stroke={color}
                  strokeWidth={isSelectedRoad ? '2.2' : '1.4'}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="#F8FAFC"
                >
                  {badgeText}
                </text>
              </g>
            </g>
          );
        })}

        {Array.from(junctionMap.values()).map((j, idx) => {
          const isSelected = selectedJunctionId === j.id;
          const displayName = j.label && j.label !== j.id ? j.label : j.id;
          const shortName =
            displayName.length > 32 ? `${displayName.slice(0, 30)}…` : displayName;
          const nameWidth = Math.max(70, shortName.length * 6.0 + 12);

          const hasExtIn = extInGroups.has(j.id);
          const hasExtOut = extOutGroups.has(j.id);
          let placeAbove = idx % 2 === 1;
          if (hasExtIn && !hasExtOut) placeAbove = false;
          else if (hasExtOut && !hasExtIn) placeAbove = true;

          const nameYOffset = placeAbove ? -(NODE_RADIUS + 16) : NODE_RADIUS + 16;
          const clampedNameX = Math.max(
            nameWidth / 2 + 6 - j.x,
            Math.min(VIEW_WIDTH - nameWidth / 2 - 6 - j.x, 0)
          );

          return (
            <g
              key={j.id}
              transform={`translate(${j.x}, ${j.y})`}
              style={{ cursor: interactive ? 'grab' : 'pointer' }}
              onPointerDown={(e) => handlePointerDown(e, j.id)}
            >
              {isSelected && (
                <circle
                  r={NODE_RADIUS + 6}
                  fill="none"
                  stroke="#22D3EE"
                  strokeWidth="2.5"
                  strokeDasharray="4 3"
                />
              )}
              <circle
                r={NODE_RADIUS}
                fill={isSelected ? '#22D3EE' : '#3B82F6'}
                stroke="#0B1120"
                strokeWidth="3"
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fill={isSelected ? '#0B1120' : '#F8FAFC'}
                fontSize="11.5"
                fontWeight="700"
              >
                {j.id}
              </text>

              <g transform={`translate(${clampedNameX}, ${nameYOffset})`}>
                <rect
                  x={-nameWidth / 2}
                  y={-9}
                  width={nameWidth}
                  height={18}
                  rx={6}
                  fill="#172033"
                  stroke={isSelected ? '#22D3EE' : 'rgba(148, 163, 184, 0.3)'}
                  strokeWidth="1"
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#F8FAFC"
                  fontSize="10"
                  fontWeight="600"
                >
                  {shortName}
                </text>
              </g>
            </g>
          );
        })}
      </svg>

      <div className="graph-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#22D3EE' }} />
          Incoming / Entry
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#60A5FA' }} />
          Outgoing / Exit
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#3B82F6' }} />
          Internal Known
        </span>
        <span className="legend-item">
          <span className="legend-swatch legend-dashed" />
          Unknown (?)
        </span>
        {solvedValues && (
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#22C55E' }} />
            Calculated Flow
          </span>
        )}
        <span style={{ marginLeft: 'auto', color: '#94A3B8' }}>
          Click a junction or road to inspect; drag junctions to arrange.
        </span>
      </div>
    </div>
  );
}
