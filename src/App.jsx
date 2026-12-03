import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  Calculator,
  Database,
  History,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Network,
  Play,
  TrafficCone,
  X,
} from 'lucide-react';
import ConfirmModal from './components/ConfirmModal.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import MapPage from './pages/MapPage.jsx';
import NetworkBuilderPage from './pages/NetworkBuilderPage.jsx';
import SolvePage from './pages/SolvePage.jsx';
import ResultsPage from './pages/ResultsPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import {
  BENGALURU_SIMULATIONS,
  buildNetworkFromAreaName,
  buildNetworkFromScenario,
} from './engine/bengaluruData.js';
import { solveTrafficNetwork } from './engine/trafficSolver.js';
import {
  addHistoryEntry as addLocalHistoryEntry,
  clearHistory as clearLocalHistory,
  deleteHistoryEntry as deleteLocalHistoryEntry,
  deleteSavedNetwork as deleteLocalSavedNetwork,
  loadActiveNetwork,
  loadHistory as loadLocalHistory,
  loadSavedNetworks as loadLocalSavedNetworks,
  saveActiveNetwork,
  saveNamedNetwork as saveLocalNamedNetwork,
} from './engine/storage.js';
import {
  clearHistoryApi,
  createNetworkApi,
  deleteHistoryApi,
  deleteNetworkApi,
  fetchHealth,
  fetchHistoryApi,
  fetchNetworks,
  getHistoryApi,
  getNetworkApi,
  solveSystemApi,
  updateNetworkApi,
} from './api/client.js';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'map', label: 'Bengaluru Traffic Map', icon: MapIcon },
  { id: 'builder', label: 'Network Builder', icon: Network },
  { id: 'solve', label: 'Traffic Flow Solver', icon: Calculator },
  { id: 'results', label: 'Results & Analysis', icon: BarChart2 },
  { id: 'history', label: 'Calculation History', icon: History },
];

export default function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking'); // 'online' | 'offline' | 'checking'
  const [apiErrorBanner, setApiErrorBanner] = useState('');

  const [network, setNetwork] = useState(() => {
    const stored = loadActiveNetwork();
    if (stored && Array.isArray(stored.junctions) && Array.isArray(stored.roads)) {
      return {
        scenarioKey: stored.scenarioKey || 'custom',
        datasetKey: stored.datasetKey || 'peak',
        ...stored,
      };
    }
    return buildNetworkFromScenario('orr', 'peak');
  });

  const [selectedSimKey, setSelectedSimKey] = useState(BENGALURU_SIMULATIONS[0].key);
  const [lastResult, setLastResult] = useState(null);
  const [history, setHistory] = useState(() => loadLocalHistory());
  const [savedNetworks, setSavedNetworks] = useState(() => loadLocalSavedNetworks());
  const solveSeqRef = useRef(0);

  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    onConfirm: null,
  });

  useEffect(() => {
    saveActiveNetwork(network);
  }, [network]);

  // Hydrate backend health, saved networks, and history from Express + SQLite
  useEffect(() => {
    let active = true;
    async function syncBackend() {
      try {
        await fetchHealth();
        if (!active) return;
        setApiStatus('online');

        const [nets, hist] = await Promise.all([fetchNetworks(), fetchHistoryApi()]);
        if (!active) return;
        if (Array.isArray(nets)) {
          setSavedNetworks(nets.filter((n) => !n.isScenario));
        }
        if (Array.isArray(hist)) {
          setHistory(hist);
        }
      } catch {
        if (!active) return;
        setApiStatus('offline');
      }
    }
    syncBackend();
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateNetwork = (nextNetwork, markCustom = false, preserveResult = false) => {
    setNetwork({
      ...nextNetwork,
      scenarioKey: markCustom ? 'custom' : nextNetwork.scenarioKey || 'custom',
    });
    if (!preserveResult) {
      setLastResult(null);
    }
  };

  const handleNavigate = (pageId) => {
    setApiErrorBanner('');
    setActivePage(pageId);
    setMobileMenuOpen(false);
  };

  const isDefaultEmptyName = (name) => {
    const n = String(name || '').trim().toLowerCase();
    return !n || n === 'custom bengaluru traffic network' || n === 'custom bengaluru network' || n === 'untitled network' || n === 'untitled traffic network';
  };

  const handleBuildAreaNetwork = (areaName, optionsOrSolve = true) => {
    const opts =
      typeof optionsOrSolve === 'boolean'
        ? { solve: optionsOrSolve, navigateTarget: null, saveHistory: true }
        : {
            solve: optionsOrSolve?.solve ?? true,
            navigateTarget: optionsOrSolve?.navigateTarget ?? null,
            saveHistory: optionsOrSolve?.saveHistory ?? true,
          };

    const built = buildNetworkFromAreaName(areaName, network.datasetKey || 'peak');
    if (!built) return null;
    setApiErrorBanner('');
    setNetwork(built);
    if (opts.solve) {
      return handleSolve(built, opts.navigateTarget, { saveHistory: opts.saveHistory });
    }
    setLastResult(null);
    return built;
  };

  const handleSolve = async (
    targetNetwork = network,
    navigateTarget = null,
    { saveHistory = true } = {}
  ) => {
    setApiErrorBanner('');
    const seq = ++solveSeqRef.current;
    let effectiveNetwork = targetNetwork;
    // If user typed a custom area name into Network Name while network is empty and clicked Solve System
    if (
      (!effectiveNetwork.junctions || effectiveNetwork.junctions.length === 0) &&
      (!effectiveNetwork.roads || effectiveNetwork.roads.length === 0) &&
      !isDefaultEmptyName(effectiveNetwork.networkName)
    ) {
      const autoBuilt = buildNetworkFromAreaName(
        effectiveNetwork.networkName,
        effectiveNetwork.datasetKey || 'peak'
      );
      if (autoBuilt) {
        effectiveNetwork = autoBuilt;
        setNetwork(autoBuilt);
      }
    }

    try {
      const response = await solveSystemApi({
        network: effectiveNetwork,
        networkId: effectiveNetwork.id || null,
        saveHistory,
      });
      if (seq !== solveSeqRef.current) return null;
      setApiStatus('online');
      setLastResult(response.result);
      if (response.historyEntry) {
        setHistory((prev) => [
          response.historyEntry,
          ...prev.filter((h) => h.id !== response.historyEntry.id),
        ]);
      }
      if (navigateTarget) {
        setActivePage(navigateTarget);
        setMobileMenuOpen(false);
      }
      return response.result;
    } catch (err) {
      if (seq !== solveSeqRef.current) return null;
      // Domain validation errors (HTTP 422) return the structured validation result from server
      if (err.status === 422 && err.data?.result) {
        setApiStatus('online');
        setLastResult(err.data.result);
        if (navigateTarget) {
          setActivePage(navigateTarget);
          setMobileMenuOpen(false);
        }
        return err.data.result;
      }

      if (err.status) {
        setApiErrorBanner(err.message || 'Server failed to solve the traffic network.');
        return null;
      }

      // Network unreachable fallback (keeps app functional if API is stopped)
      setApiStatus('offline');
      const res = solveTrafficNetwork(effectiveNetwork, { strictValidation: true });
      setLastResult(res);
      if (saveHistory) {
        setHistory(addLocalHistoryEntry(effectiveNetwork, res));
      }
      if (navigateTarget) {
        setActivePage(navigateTarget);
        setMobileMenuOpen(false);
      }
      return res;
    }
  };

  const handleSelectScenario = (
    scenarioKey,
    datasetKey = network.datasetKey || 'peak',
    solveImmediately = false
  ) => {
    if (scenarioKey === 'custom') {
      setNetwork((prev) => ({
        ...prev,
        id: undefined,
        scenarioKey: 'custom',
        networkName:
          prev.scenarioKey && prev.scenarioKey !== 'custom'
            ? 'Custom Bengaluru Traffic Network'
            : prev.networkName || 'Custom Bengaluru Traffic Network',
      }));
      setLastResult(null);
      return;
    }
    const built = buildNetworkFromScenario(scenarioKey, datasetKey);
    if (!built) return;
    setNetwork(built);
    if (solveImmediately) {
      handleSolve(built, 'results');
    } else {
      setLastResult(null);
    }
  };

  const handleChangeDataset = (datasetKey) => {
    const scKey = network.scenarioKey;
    if (!scKey || scKey === 'custom') return;
    const built = buildNetworkFromScenario(scKey, datasetKey);
    if (!built) return;
    setNetwork(built);
    setLastResult(null);
  };

  const handleRunSimulation = (simKey = selectedSimKey) => {
    const sim = BENGALURU_SIMULATIONS.find((s) => s.key === simKey) || BENGALURU_SIMULATIONS[0];
    setSelectedSimKey(sim.key);
    const simNetwork = {
      scenarioKey: sim.scenarioKey,
      datasetKey: sim.datasetKey,
      networkName: sim.networkName,
      junctions: JSON.parse(JSON.stringify(sim.junctions)),
      roads: JSON.parse(JSON.stringify(sim.roads)),
    };
    setNetwork(simNetwork);
    handleSolve(simNetwork, 'results');
  };

  const handleRequestConfirm = ({ title, message, confirmLabel = 'Confirm', onConfirm }) => {
    setConfirmState({
      isOpen: true,
      title,
      message,
      confirmLabel,
      onConfirm,
    });
  };

  const handleConfirmAction = () => {
    const fn = confirmState.onConfirm;
    setConfirmState((prev) => ({ ...prev, isOpen: false, onConfirm: null }));
    if (typeof fn === 'function') fn();
  };

  const handleRequestReset = () => {
    handleRequestConfirm({
      title: 'Reset Traffic Network?',
      message:
        'This will clear all junctions and roads from the active workspace so you can start a custom network from scratch.',
      confirmLabel: 'Reset Network',
      onConfirm: () => {
        setNetwork({
          scenarioKey: 'custom',
          datasetKey: 'peak',
          networkName: 'Custom Bengaluru Traffic Network',
          junctions: [],
          roads: [],
        });
        setLastResult(null);
      },
    });
  };

  const handleSaveNetwork = async () => {
    setApiErrorBanner('');
    try {
      let saved;
      if (network.id && !String(network.id).startsWith('scenario-')) {
        saved = await updateNetworkApi(network.id, network);
      } else {
        saved = await createNetworkApi(network);
      }
      setApiStatus('online');
      setNetwork((prev) => ({ ...prev, id: saved.id }));
      const nets = await fetchNetworks();
      setSavedNetworks(nets.filter((n) => !n.isScenario));
      return true;
    } catch (err) {
      if (err.status) {
        setApiErrorBanner(err.message);
        return false;
      }
      setApiStatus('offline');
      setSavedNetworks(saveLocalNamedNetwork(network));
      return true;
    }
  };

  const handleRestoreSavedNetwork = async (savedId) => {
    setApiErrorBanner('');
    try {
      const full = await getNetworkApi(savedId);
      setApiStatus('online');
      setNetwork(full);
      setLastResult(null);
    } catch (err) {
      if (err.status) {
        setApiErrorBanner(err.message);
        return;
      }
      const found = savedNetworks.find((item) => item.id === savedId);
      if (!found) return;
      setNetwork({
        scenarioKey: found.scenarioKey || 'custom',
        datasetKey: found.datasetKey || 'peak',
        networkName: found.networkName,
        junctions: JSON.parse(JSON.stringify(found.junctions || [])),
        roads: JSON.parse(JSON.stringify(found.roads || [])),
      });
      setLastResult(null);
    }
  };

  const handleDeleteSavedNetwork = async (savedId) => {
    try {
      await deleteNetworkApi(savedId);
      const nets = await fetchNetworks();
      setSavedNetworks(nets.filter((n) => !n.isScenario));
    } catch {
      setSavedNetworks(deleteLocalSavedNetwork(savedId));
    }
  };

  const handleViewHistoryEntry = async (entry) => {
    try {
      const full = await getHistoryApi(entry.id);
      if (full?.networkSnapshot) {
        setNetwork(full.networkSnapshot);
      }
      if (full?.resultSnapshot) {
        setLastResult(full.resultSnapshot);
      }
    } catch {
      if (entry.networkSnapshot) {
        setNetwork(JSON.parse(JSON.stringify(entry.networkSnapshot)));
      }
      if (entry.resultSnapshot) {
        setLastResult(JSON.parse(JSON.stringify(entry.resultSnapshot)));
      }
    }
    setActivePage('results');
    setMobileMenuOpen(false);
  };

  const handleDeleteHistoryEntry = async (id) => {
    try {
      await deleteHistoryApi(id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setHistory(deleteLocalHistoryEntry(id));
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearHistoryApi();
      setHistory([]);
    } catch {
      setHistory(clearLocalHistory());
    }
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="brand-block">
          <div className="brand-logo">
            <TrafficCone size={22} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="brand-team">Digital Dynamos</div>
            <div className="brand-title">City Traffic Flow Solver</div>
          </div>
          {mobileMenuOpen && (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#cbd5e1',
                cursor: 'pointer',
                padding: '4px',
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav className="nav-list" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activePage === item.id ? 'active' : ''}`}
                onClick={() => handleNavigate(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <Database size={13} color={apiStatus === 'online' ? '#22C55E' : '#F59E0B'} />
            <span style={{ fontWeight: 600, color: apiStatus === 'online' ? '#86EFAC' : '#FCD34D' }}>
              {apiStatus === 'online'
                ? 'SQLite API Connected'
                : apiStatus === 'checking'
                ? 'Connecting API...'
                : 'Local Fallback Mode'}
            </span>
          </div>
          <span>Problem Statement #8</span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={18} />
            </button>
            <div>
              <h1 className="topbar-title">{currentNav.label}</h1>
              <p className="topbar-subtitle">Bengaluru Traffic Flow Analysis</p>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="active-net-pill" title={network.networkName || 'Untitled Network'}>
              {network.networkName || 'Untitled Network'}
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleSolve(network, 'solve')}
            >
              <Play size={14} />
              Solve System
            </button>
          </div>
        </header>

        <main className="page-content">
          {apiErrorBanner && (
            <div className="alert alert-red no-print">
              <span>{apiErrorBanner}</span>
            </div>
          )}

          {activePage === 'dashboard' && (
            <DashboardPage
              network={network}
              lastResult={lastResult}
              history={history}
              selectedSimKey={selectedSimKey}
              onSelectSimKey={setSelectedSimKey}
              onRunSimulation={handleRunSimulation}
              onNavigate={handleNavigate}
              onSelectScenario={handleSelectScenario}
              onBuildArea={handleBuildAreaNetwork}
              onChangeDataset={handleChangeDataset}
              onSolveNow={() => handleSolve(network, 'results')}
            />
          )}

          {activePage === 'map' && (
            <MapPage
              network={network}
              lastResult={lastResult}
              onSelectScenario={handleSelectScenario}
              onBuildArea={handleBuildAreaNetwork}
              onChangeDataset={handleChangeDataset}
              onSolveNow={() => handleSolve(network, 'results')}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'builder' && (
            <NetworkBuilderPage
              network={network}
              savedNetworks={savedNetworks}
              lastResult={lastResult}
              onUpdateNetwork={handleUpdateNetwork}
              onSelectScenario={handleSelectScenario}
              onBuildArea={handleBuildAreaNetwork}
              onChangeDataset={handleChangeDataset}
              onRequestReset={handleRequestReset}
              onSaveNetwork={handleSaveNetwork}
              onRestoreSavedNetwork={handleRestoreSavedNetwork}
              onDeleteSavedNetwork={handleDeleteSavedNetwork}
              onSolveNow={() => handleSolve(network, 'results')}
              onNavigate={handleNavigate}
              onRequestConfirm={handleRequestConfirm}
            />
          )}

          {activePage === 'solve' && (
            <SolvePage
              network={network}
              lastResult={lastResult}
              selectedSimKey={selectedSimKey}
              onSelectSimKey={setSelectedSimKey}
              onRunSimulation={handleRunSimulation}
              onSelectScenario={handleSelectScenario}
              onBuildArea={handleBuildAreaNetwork}
              onChangeDataset={handleChangeDataset}
              onUpdateNetwork={handleUpdateNetwork}
              onRequestReset={handleRequestReset}
              onSolve={() => handleSolve(network, null)}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'results' && (
            <ResultsPage
              network={network}
              lastResult={lastResult}
              onSolveNow={() => handleSolve(network, 'results')}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'history' && (
            <HistoryPage
              history={history}
              onViewEntry={handleViewHistoryEntry}
              onDeleteEntry={handleDeleteHistoryEntry}
              onClearHistory={handleClearHistory}
              onRequestConfirm={handleRequestConfirm}
              onNavigate={handleNavigate}
            />
          )}
        </main>
      </div>

      <ConfirmModal
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState((prev) => ({ ...prev, isOpen: false, onConfirm: null }))}
      />
    </div>
  );
}
