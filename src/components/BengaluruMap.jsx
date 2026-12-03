import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Globe, Layers, MapPin, Minus, Plus } from 'lucide-react';
import TrafficGraph from './TrafficGraph.jsx';
import { BENGALURU_LOCATIONS, getJunctionGeoCoords } from '../engine/bengaluruData.js';
import { EXTERNAL_NODE, formatNumber } from '../engine/trafficSolver.js';

const BENGALURU_CENTER = [12.9716, 77.5946];

function MapController({ boundsKey, boundsPoints, fitTrigger, onMapReady }) {
  const map = useMap();

  useEffect(() => {
    onMapReady?.(map);
    return () => {
      try {
        map.stop();
      } catch {
        // Ignore if map container is already torn down
      }
      onMapReady?.(null);
    };
  }, [map, onMapReady]);

  useEffect(() => {
    if (!map || !map.getContainer()) return;
    if (!boundsPoints || boundsPoints.length === 0) {
      map.setView(BENGALURU_CENTER, 12, { animate: false });
      return;
    }
    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(boundsPoints);
    map.fitBounds(bounds, { padding: [55, 55], maxZoom: 14, animate: false });
  }, [map, boundsKey, fitTrigger]);

  return null;
}

function getRoadStyle(road, solvedValues, selectedJunctionId, selectedRoadId) {
  if (selectedRoadId && road.id === selectedRoadId) {
    return { color: '#A855F7', weight: 5, dashArray: undefined, status: 'selected' };
  }
  const isUnknown = !road.isKnown;
  const solvedVal = isUnknown && solvedValues ? solvedValues[road.id] : undefined;

  if (isUnknown) {
    if (solvedVal !== undefined) {
      return {
        color: solvedVal < 0 ? '#EF4444' : '#22C55E',
        weight: 4.5,
        dashArray: undefined,
        status: solvedVal < 0 ? 'negative' : 'solved',
      };
    }
    return { color: '#F59E0B', weight: 4, dashArray: '8 6', status: 'unknown' };
  }

  if (selectedJunctionId && (road.to === selectedJunctionId || road.from === selectedJunctionId)) {
    return {
      color: road.to === selectedJunctionId ? '#22D3EE' : '#60A5FA',
      weight: 4.8,
      dashArray: undefined,
      status: 'highlighted',
    };
  }

  return {
    color: road.from === EXTERNAL_NODE || road.to === EXTERNAL_NODE ? '#22D3EE' : '#3B82F6',
    weight: 3.8,
    dashArray: undefined,
    status: 'known',
  };
}

function createArrowIcon(angleDeg, color) {
  return L.divIcon({
    className: 'leaflet-arrow-icon',
    html: `<div style="transform: rotate(${angleDeg}deg); width: 18px; height: 18px; display: flex; align-items: center; justify-content: center;">
      <svg width="16" height="16" viewBox="0 0 16 16">
        <path d="M2 2 L14 8 L2 14 L5 8 Z" fill="${color}" stroke="#0B1120" stroke-width="1"/>
      </svg>
    </div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createRoadLabelIcon(text, color) {
  return L.divIcon({
    className: 'leaflet-road-label-icon',
    html: `<div class="map-road-pill" style="border-color: ${color}; color: #F8FAFC;">
      <span class="map-road-dot" style="background:${color};"></span>
      <span>${text}</span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function BengaluruMap({
  junctions,
  roads,
  solvedValues = null,
  selectedJunctionId = null,
  selectedRoadId = null,
  onSelectJunction,
  onSelectRoad,
  onMoveJunction,
  interactive = true,
  height = 470,
  defaultView = 'geo',
}) {
  const [viewMode, setViewMode] = useState(defaultView); // 'geo' | 'schematic'
  const [darkTiles, setDarkTiles] = useState(true);
  const [showAllCatalog, setShowAllCatalog] = useState(true);
  const [fitTrigger, setFitTrigger] = useState(0);
  const mapInstanceRef = useRef(null);

  const geoData = useMemo(() => {
    const coordMap = new Map();
    const unmapped = [];

    junctions.forEach((j) => {
      const coords = getJunctionGeoCoords(j);
      if (coords) {
        coordMap.set(j.id, { ...j, lat: coords.lat, lng: coords.lng });
      } else {
        unmapped.push(j);
      }
    });

    const activeIds = new Set(junctions.map((j) => j.id));
    const boundsPoints = Array.from(coordMap.values()).map((j) => [j.lat, j.lng]);
    const boundsKey = boundsPoints.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join('|');

    return { coordMap, unmapped, activeIds, boundsPoints, boundsKey };
  }, [junctions]);

  useEffect(() => {
    if (junctions.length > 0 && geoData.coordMap.size === 0 && viewMode === 'geo') {
      setViewMode('schematic');
    } else if (geoData.coordMap.size > 0 && junctions.length > 0 && geoData.unmapped.length === 0 && defaultView === 'geo') {
      // Keep user's explicit toggle unless it was unmapped
    }
  }, [junctions.length, geoData.coordMap.size, geoData.unmapped.length, defaultView, viewMode]);

  // Group roads for parallel offsets & boundary vectors
  const roadVisuals = useMemo(() => {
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

    const items = [];

    roads.forEach((road) => {
      const fromJ = road.from === EXTERNAL_NODE ? null : geoData.coordMap.get(road.from);
      const toJ = road.to === EXTERNAL_NODE ? null : geoData.coordMap.get(road.to);

      if ((road.from !== EXTERNAL_NODE && !fromJ) || (road.to !== EXTERNAL_NODE && !toJ)) {
        return;
      }

      let points = [];
      let labelPoint = null;
      let arrowPoint = null;
      let bearingDeg = 0;

      if (fromJ && toJ) {
        const key = [road.from, road.to].sort().join('__');
        const group = pairGroups.get(key) || [road.id];
        const idx = group.indexOf(road.id);
        const count = group.length;

        const dLat = toJ.lat - fromJ.lat;
        const dLng = toJ.lng - fromJ.lng;
        const len = Math.hypot(dLat, dLng) || 1;
        const nLat = -dLng / len;
        const nLng = dLat / len;

        const spreadScale = Math.min(0.006, len * 0.22);
        const spread = count === 1 ? 0 : (idx - (count - 1) / 2) * spreadScale;
        const midLat = (fromJ.lat + toJ.lat) / 2 + nLat * spread;
        const midLng = (fromJ.lng + toJ.lng) / 2 + nLng * spread;

        points =
          count === 1
            ? [
                [fromJ.lat, fromJ.lng],
                [toJ.lat, toJ.lng],
              ]
            : [
                [fromJ.lat, fromJ.lng],
                [midLat, midLng],
                [toJ.lat, toJ.lng],
              ];

        labelPoint = [midLat, midLng];
        arrowPoint = [
          fromJ.lat * 0.35 + midLat * 0.3 + toJ.lat * 0.35,
          fromJ.lng * 0.35 + midLng * 0.3 + toJ.lng * 0.35,
        ];
        // Screen-space angle: +x is East (dLng), -y is North (+dLat)
        bearingDeg = (Math.atan2(-dLat, dLng) * 180) / Math.PI;
      } else if (!fromJ && toJ) {
        const group = extInGroups.get(road.to) || [road.id];
        const idx = group.indexOf(road.id);
        const count = group.length;
        const angle = Math.PI * 0.65 + (idx - (count - 1) / 2) * 0.45;
        const r = 0.020;
        const startLat = toJ.lat + Math.sin(angle) * r;
        const startLng = toJ.lng + Math.cos(angle) * r;

        points = [
          [startLat, startLng],
          [toJ.lat, toJ.lng],
        ];
        labelPoint = [
          startLat + (toJ.lat - startLat) * 0.08,
          startLng + (toJ.lng - startLng) * 0.08,
        ];
        arrowPoint = [
          startLat + (toJ.lat - startLat) * 0.6,
          startLng + (toJ.lng - startLng) * 0.6,
        ];
        bearingDeg = (Math.atan2(-(toJ.lat - startLat), toJ.lng - startLng) * 180) / Math.PI;
      } else if (fromJ && !toJ) {
        const group = extOutGroups.get(road.from) || [road.id];
        const idx = group.indexOf(road.id);
        const count = group.length;
        const angle = -Math.PI * 0.35 + (idx - (count - 1) / 2) * 0.45;
        const r = 0.020;
        const endLat = fromJ.lat + Math.sin(angle) * r;
        const endLng = fromJ.lng + Math.cos(angle) * r;

        points = [
          [fromJ.lat, fromJ.lng],
          [endLat, endLng],
        ];
        labelPoint = [
          fromJ.lat + (endLat - fromJ.lat) * 0.92,
          fromJ.lng + (endLng - fromJ.lng) * 0.92,
        ];
        arrowPoint = [
          fromJ.lat + (endLat - fromJ.lat) * 0.55,
          fromJ.lng + (endLng - fromJ.lng) * 0.55,
        ];
        bearingDeg = (Math.atan2(-(endLat - fromJ.lat), endLng - fromJ.lng) * 180) / Math.PI;
      }

      const style = getRoadStyle(road, solvedValues, selectedJunctionId, selectedRoadId);
      const isUnknown = !road.isKnown;
      const hasSolved = isUnknown && solvedValues && solvedValues[road.id] !== undefined;
      const badgeText = isUnknown
        ? hasSolved
          ? `${road.id}: ${formatNumber(solvedValues[road.id])}`
          : `${road.id}: ?`
        : `${road.id}: ${formatNumber(Number(road.flow))}`;

      items.push({
        road,
        points,
        labelPoint,
        arrowPoint,
        bearingDeg,
        style,
        badgeText,
      });
    });

    // Deterministic label-spacing pass so adjacent road pills do not overlap
    const minLatGap = 0.008;
    const minLngGap = 0.022;
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i].labelPoint;
          const b = items[j].labelPoint;
          if (!a || !b) continue;
          const dLat = b[0] - a[0];
          const dLng = b[1] - a[1];
          if (Math.abs(dLat) < minLatGap && Math.abs(dLng) < minLngGap) {
            const pushLat = (minLatGap - Math.abs(dLat)) * 0.55 * (dLat >= 0 ? 1 : -1);
            const pushLng = (minLngGap - Math.abs(dLng)) * 0.35 * (dLng >= 0 ? 1 : -1);
            a[0] -= pushLat;
            b[0] += pushLat;
            a[1] -= pushLng;
            b[1] += pushLng;
          }
        }
      }
    }

    return items;
  }, [roads, geoData.coordMap, solvedValues, selectedJunctionId, selectedRoadId]);

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();
  const handleFitBounds = () => setFitTrigger((c) => c + 1);

  return (
    <div className="map-wrapper">
      {/* Map Header Controls */}
      <div className="map-toolbar">
        <div className="map-toolbar-left">
          <span className="badge badge-cyan">
            <Globe size={13} />
            {viewMode === 'geo' ? 'Bengaluru OSM Map' : 'Schematic View'}
          </span>
          <span className="map-note">
            {viewMode === 'geo'
              ? 'Straight-line links between verified coordinates'
              : 'Topological diagram (not to scale)'}
          </span>
        </div>

        <div className="map-toolbar-controls">
          <div className="segmented-control" role="group" aria-label="Map view mode">
            <button
              type="button"
              className={`seg-btn ${viewMode === 'geo' ? 'active' : ''}`}
              onClick={() => setViewMode('geo')}
            >
              <MapPin size={13} />
              Bengaluru Map
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === 'schematic' ? 'active' : ''}`}
              onClick={() => setViewMode('schematic')}
            >
              <Layers size={13} />
              Schematic View
            </button>
          </div>

          {viewMode === 'geo' && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setDarkTiles((d) => !d)}
                title="Toggle Dark / Standard OSM Tiles"
              >
                {darkTiles ? 'Standard OSM' : 'Dark Map'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${showAllCatalog ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setShowAllCatalog((v) => !v)}
                title="Show all 18 Bengaluru reference junctions"
              >
                18 Junctions {showAllCatalog ? 'On' : 'Off'}
              </button>
              <div className="map-zoom-group">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-icon"
                  onClick={handleZoomIn}
                  title="Zoom in"
                  aria-label="Zoom in"
                >
                  <Plus size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-icon"
                  onClick={handleZoomOut}
                  title="Zoom out"
                  aria-label="Zoom out"
                >
                  <Minus size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleFitBounds}
                  title="Fit map to selected network"
                >
                  <Crosshair size={14} />
                  Fit Network
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {geoData.unmapped.length > 0 && viewMode === 'geo' && (
        <div className="alert alert-orange" style={{ borderRadius: 0, borderLeft: 0, borderRight: 0 }}>
          <span>
            {geoData.unmapped.length} custom junction(s) (
            <span className="mono">{geoData.unmapped.map((j) => j.id).join(', ')}</span>) do not
            have verified geographic coordinates and are omitted from the geographic map. Switch to{' '}
            <strong>Schematic View</strong> to inspect them.
          </span>
        </div>
      )}

      {viewMode === 'schematic' ? (
        <TrafficGraph
          junctions={junctions}
          roads={roads}
          solvedValues={solvedValues}
          selectedJunctionId={selectedJunctionId}
          selectedRoadId={selectedRoadId}
          onSelectJunction={onSelectJunction}
          onSelectRoad={onSelectRoad}
          onMoveJunction={onMoveJunction}
          interactive={interactive}
        />
      ) : (
        <div
          className={`leaflet-shell ${darkTiles ? 'leaflet-dark-tiles' : ''}`}
          style={{ height: `${height}px` }}
        >
          <MapContainer
            center={BENGALURU_CENTER}
            zoom={12}
            zoomControl={false}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapController
              boundsKey={geoData.boundsKey}
              boundsPoints={geoData.boundsPoints}
              fitTrigger={fitTrigger}
              onMapReady={(m) => {
                mapInstanceRef.current = m;
              }}
            />

            {/* Optional 18 Reference Bengaluru Locations */}
            {showAllCatalog &&
              BENGALURU_LOCATIONS.filter((loc) => !geoData.activeIds.has(loc.id)).map((loc) => (
                <CircleMarker
                  key={`ref-${loc.id}`}
                  center={[loc.lat, loc.lng]}
                  radius={5}
                  pathOptions={{
                    color: '#64748B',
                    fillColor: '#1E293B',
                    fillOpacity: 0.85,
                    weight: 1.5,
                  }}
                >
                  <Tooltip direction="top" offset={[0, -6]}>
                    <span>
                      <strong>{loc.name}</strong> ({loc.id}) — Reference Junction
                    </span>
                  </Tooltip>
                  <Popup>
                    <div style={{ color: '#0B1120', minWidth: '170px' }}>
                      <strong>{loc.name}</strong>
                      <div style={{ fontSize: '12px', color: '#475569' }}>
                        Code: {loc.id} · Zone: {loc.zone}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px' }}>
                        Coords: {loc.lat.toFixed(4)}° N, {loc.lng.toFixed(4)}° E
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

            {/* Straight-Line Road Connections */}
            {roadVisuals.map(({ road, points, labelPoint, arrowPoint, bearingDeg, style, badgeText }) => (
              <React.Fragment key={road.id}>
                <Polyline
                  positions={points}
                  pathOptions={{
                    color: style.color,
                    weight: style.weight,
                    dashArray: style.dashArray,
                    opacity: 0.92,
                  }}
                  eventHandlers={{
                    click: () => onSelectRoad?.(road.id),
                  }}
                >
                  <Popup>
                    <div style={{ color: '#0B1120', minWidth: '170px' }}>
                      <strong>Road {road.id}</strong>
                      <div style={{ fontSize: '12.5px', marginTop: '3px' }}>
                        {road.from === EXTERNAL_NODE ? 'External Entry' : road.from} →{' '}
                        {road.to === EXTERNAL_NODE ? 'External Exit' : road.to}
                      </div>
                      <div style={{ fontSize: '12.5px', marginTop: '3px', fontWeight: 600 }}>
                        {road.isKnown
                          ? `Known Flow: ${formatNumber(Number(road.flow))} veh/hr`
                          : solvedValues && solvedValues[road.id] !== undefined
                          ? `Calculated Flow: ${formatNumber(solvedValues[road.id])} veh/hr`
                          : 'Unknown Flow (?)'}
                      </div>
                    </div>
                  </Popup>
                </Polyline>

                {arrowPoint && (
                  <Marker
                    position={arrowPoint}
                    icon={createArrowIcon(bearingDeg, style.color)}
                    interactive={false}
                  />
                )}

                {labelPoint && (
                  <Marker
                    position={labelPoint}
                    icon={createRoadLabelIcon(badgeText, style.color)}
                    eventHandlers={{
                      click: () => onSelectRoad?.(road.id),
                    }}
                  />
                )}
              </React.Fragment>
            ))}

            {/* Active Network Junction Markers */}
            {Array.from(geoData.coordMap.values()).map((j) => {
              const isSelected = selectedJunctionId === j.id;
              const inCount = roads.filter((r) => r.to === j.id).length;
              const outCount = roads.filter((r) => r.from === j.id).length;

              return (
                <CircleMarker
                  key={j.id}
                  center={[j.lat, j.lng]}
                  radius={isSelected ? 11 : 8.5}
                  pathOptions={{
                    color: isSelected ? '#F8FAFC' : '#22D3EE',
                    fillColor: isSelected ? '#22D3EE' : '#3B82F6',
                    fillOpacity: 1,
                    weight: isSelected ? 3 : 2.5,
                  }}
                  eventHandlers={{
                    click: () => onSelectJunction?.(j.id),
                  }}
                >
                  <Tooltip direction="top" offset={[0, -8]} permanent={false}>
                    <span>
                      <strong>{j.label || j.id}</strong> ({j.id})
                    </span>
                  </Tooltip>
                  <Popup>
                    <div style={{ color: '#0B1120', minWidth: '190px' }}>
                      <strong style={{ fontSize: '13.5px' }}>{j.label || j.id}</strong>
                      <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                        Junction ID: <strong>{j.id}</strong>
                      </div>
                      <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                        Connected roads: {inCount} incoming / {outCount} outgoing
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '4px' }}>
                        {j.lat.toFixed(4)}° N, {j.lng.toFixed(4)}° E
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
      )}

      {viewMode === 'geo' && (
        <div className="graph-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#3B82F6', borderColor: '#22D3EE' }} />
            Junction
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#1E293B', borderColor: '#64748B' }} />
            Catalog (18)
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#3B82F6' }} />
            Known
          </span>
          <span className="legend-item">
            <span className="legend-swatch legend-dashed" />
            Unknown (?)
          </span>
          {solvedValues && (
            <span className="legend-item">
              <span className="legend-swatch" style={{ background: '#22C55E' }} />
              Solved
            </span>
          )}
          <span style={{ marginLeft: 'auto', color: '#94A3B8' }}>
            Click markers/roads for details
          </span>
        </div>
      )}
    </div>
  );
}
