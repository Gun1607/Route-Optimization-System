import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MapVisualization from './components/MapVisualization';
import SolutionList from './components/SolutionList';
import ParetoGraph from './components/ParetoGraph';
import './index.css';

function App() {
  const [file, setFile] = useState(null);
  const [objectives, setObjectives] = useState({
    distance: true,
    time: false,
    agents: false,
    balance: false
  });
  const [loading, setLoading] = useState(false);
  const [solutions, setSolutions] = useState([]);
  const [activeSolution, setActiveSolution] = useState(null);
  const [activeView, setActiveView] = useState('map');
  const [filterInputs, setFilterInputs] = useState({
    distanceMin: '', distanceMax: '',
    timeMin: '', timeMax: '',
    agentsMin: '', agentsMax: '',
    imbalanceMin: '', imbalanceMax: ''
  });

  const [appliedFilters, setAppliedFilters] = useState({
    distanceMin: '', distanceMax: '',
    timeMin: '', timeMax: '',
    agentsMin: '', agentsMax: '',
    imbalanceMin: '', imbalanceMax: ''
  });

  const filteredSolutions = solutions.filter(sol => {
    const d = sol.fitnessDetails || {};

    if (appliedFilters.distanceMin !== '' && d.distance < Number(appliedFilters.distanceMin)) return false;
    if (appliedFilters.distanceMax !== '' && d.distance > Number(appliedFilters.distanceMax)) return false;

    if (appliedFilters.timeMin !== '' && d.time < Number(appliedFilters.timeMin)) return false;
    if (appliedFilters.timeMax !== '' && d.time > Number(appliedFilters.timeMax)) return false;

    if (appliedFilters.agentsMin !== '' && d.agents < Number(appliedFilters.agentsMin)) return false;
    if (appliedFilters.agentsMax !== '' && d.agents > Number(appliedFilters.agentsMax)) return false;

    if (appliedFilters.imbalanceMin !== '' && d.balance < Number(appliedFilters.imbalanceMin)) return false;
    if (appliedFilters.imbalanceMax !== '' && d.balance > Number(appliedFilters.imbalanceMax)) return false;

    return true;
  });

  useEffect(() => {
    if (filteredSolutions.length > 0) {
      if (!activeSolution || !filteredSolutions.includes(activeSolution)) {
        setActiveSolution(filteredSolutions[0]);
      }
    } else {
      setActiveSolution(null);
    }
  }, [filteredSolutions.length, appliedFilters, activeSolution]);

  const handleObjectiveChange = (obj) => {
    setObjectives(prev => {
      const next = { ...prev, [obj]: !prev[obj] };
      // Ensure at least one objective is selected
      if (!Object.values(next).includes(true)) {
        return prev;
      }
      return next;
    });
  };

  const handleOptimize = async () => {
    if (!file) {
      alert("Please upload a CSV file first.");
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    // Send selected objectives
    const selectedObjs = Object.keys(objectives).filter(k => objectives[k]);
    formData.append('objectives', JSON.stringify(selectedObjs));

    setLoading(true);
    setSolutions([]);
    setActiveSolution(null);

    try {
      const res = await axios.post('http://localhost:3000/api/optimize', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data.success && res.data.paretoFront) {
        setSolutions(res.data.paretoFront);
        if (res.data.paretoFront.length > 0) {
          setActiveSolution(res.data.paretoFront[0]);
        }
      }
    } catch (err) {
      console.error(err);
      alert("Optimization failed. Please check the backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <header className="header">
        <h1>Route Optimization Engine</h1>
        <p>Multi-Objective Planning</p>
      </header>

      <main className="main-content">
        <aside className="panel">
          <div className="form-group">
            <h2 className="panel-title">1. Data Input</h2>
            <label>Upload Customer Locations (CSV)</label>
            <input
              type="file"
              accept=".csv"
              className="file-input"
              onChange={(e) => setFile(e.target.files[0])}
            />
          </div>

          <div className="form-group">
            <h2 className="panel-title">2. Objectives</h2>
            <div className="checkbox-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={objectives.distance}
                  onChange={() => handleObjectiveChange('distance')}
                />
                Minimize Total Distance
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={objectives.time}
                  onChange={() => handleObjectiveChange('time')}
                />
                Minimize Total Travel Time
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={objectives.agents}
                  onChange={() => handleObjectiveChange('agents')}
                />
                Minimize Number of Agents
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={objectives.balance}
                  onChange={() => handleObjectiveChange('balance')}
                />
                Balance Workload Among Agents
              </label>
            </div>
          </div>

          <button
            className="btn"
            onClick={handleOptimize}
            disabled={loading || !file}
          >
            {loading ? 'Optimizing...' : 'Run Optimization'}
          </button>

          {solutions.length > 0 && (
            <div className="form-group" style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <h2 className="panel-title" style={{ marginBottom: '0.5rem' }}>Filter Results</h2>
                <div className="filter-grid-custom">
                  <div className="filter-row">
                    <label>Distance:</label>
                    <div className="filter-inputs">
                      <input type="number" placeholder="Min" value={filterInputs.distanceMin} onChange={e => setFilterInputs({ ...filterInputs, distanceMin: e.target.value })} />
                      <span>-</span>
                      <input type="number" placeholder="Max" value={filterInputs.distanceMax} onChange={e => setFilterInputs({ ...filterInputs, distanceMax: e.target.value })} />
                    </div>
                  </div>
                  <div className="filter-row">
                    <label>Time (hr):</label>
                    <div className="filter-inputs">
                      <input type="number" placeholder="Min" value={filterInputs.timeMin} onChange={e => setFilterInputs({ ...filterInputs, timeMin: e.target.value })} />
                      <span>-</span>
                      <input type="number" placeholder="Max" value={filterInputs.timeMax} onChange={e => setFilterInputs({ ...filterInputs, timeMax: e.target.value })} />
                    </div>
                  </div>
                  <div className="filter-row">
                    <label>Agents:</label>
                    <div className="filter-inputs">
                      <input type="number" placeholder="Min" value={filterInputs.agentsMin} onChange={e => setFilterInputs({ ...filterInputs, agentsMin: e.target.value })} />
                      <span>-</span>
                      <input type="number" placeholder="Max" value={filterInputs.agentsMax} onChange={e => setFilterInputs({ ...filterInputs, agentsMax: e.target.value })} />
                    </div>
                  </div>
                  <div className="filter-row">
                    <label>Imbalance:</label>
                    <div className="filter-inputs">
                      <input type="number" placeholder="Min" value={filterInputs.imbalanceMin} onChange={e => setFilterInputs({ ...filterInputs, imbalanceMin: e.target.value })} />
                      <span>-</span>
                      <input type="number" placeholder="Max" value={filterInputs.imbalanceMax} onChange={e => setFilterInputs({ ...filterInputs, imbalanceMax: e.target.value })} />
                    </div>
                  </div>
                  <div className="filter-actions">
                    <button className="btn" style={{ padding: '0.5rem', flex: 1 }} onClick={() => setAppliedFilters(filterInputs)}>Apply</button>
                    <button className="btn" style={{ padding: '0.5rem', flex: 1, background: 'transparent', border: '1px solid var(--border)' }} onClick={() => {
                      const empty = { distanceMin: '', distanceMax: '', timeMin: '', timeMax: '', agentsMin: '', agentsMax: '', imbalanceMin: '', imbalanceMax: '' };
                      setFilterInputs(empty);
                      setAppliedFilters(empty);
                    }}>Clear</button>
                  </div>
                </div>
              </div>

              <div>
                <h2 className="panel-title">Pareto Solutions ({filteredSolutions.length})</h2>
                <SolutionList
                  solutions={filteredSolutions}
                  active={activeSolution}
                  onSelect={setActiveSolution}
                />
              </div>
            </div>
          )}
        </aside>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%' }}>
          <div className="tabs" style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className={`btn ${activeView === 'map' ? 'active' : ''}`}
              style={{ flex: 1, background: activeView === 'map' ? 'var(--accent)' : 'var(--bg-secondary)', border: '1px solid var(--border)' }}
              onClick={() => setActiveView('map')}
            >
              Map View
            </button>
            <button
              className={`btn ${activeView === 'graph' ? 'active' : ''}`}
              style={{ flex: 1, background: activeView === 'graph' ? 'var(--accent)' : 'var(--bg-secondary)', border: '1px solid var(--border)', opacity: (Object.values(objectives).filter(Boolean).length >= 2 && Object.values(objectives).filter(Boolean).length <= 3) ? 1 : 0.5 }}
              onClick={() => {
                if (Object.values(objectives).filter(Boolean).length >= 2 && Object.values(objectives).filter(Boolean).length <= 3) {
                  setActiveView('graph');
                } else {
                  alert('Please select exactly 2 or 3 objectives to view the graph.');
                }
              }}
            >
              Graph View (2D/3D)
            </button>
          </div>

          <div className="view-container" style={{ flex: 1, minHeight: 0, borderRadius: '1rem', overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
            {activeView === 'map' ? (
              <MapVisualization solution={activeSolution} />
            ) : (
              <ParetoGraph
                solutions={filteredSolutions}
                activeSolution={activeSolution}
                onSelect={setActiveSolution}
                selectedObjectives={Object.keys(objectives).filter(k => objectives[k])}
              />
            )}
          </div>

          {activeView === 'map' && activeSolution && activeSolution.routes && (
            <div className="panel" style={{ flexShrink: 0, height: 'auto', maxHeight: '30%', overflowY: 'auto' }}>
              <h2 className="panel-title" style={{ marginBottom: '0.5rem' }}>Agent Routes</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {activeSolution.routes.map((route, idx) => {
                  const pathString = route.map(node => {
                    if (node.Type && node.Type.toLowerCase() === 'depot') return 'Depot';
                    return node.CustomerID;
                  }).join(' ➔ ');
                  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];
                  const routeColor = colors[idx % colors.length];

                  return (
                    <div key={idx} style={{ background: 'rgba(0,0,0,0.2)', padding: '0.75rem', borderRadius: '0.5rem', borderLeft: `4px solid ${routeColor}` }}>
                      <strong style={{ color: 'var(--text-main)', marginRight: '0.5rem' }}>Agent {idx + 1}:</strong>
                      <span style={{ color: 'var(--text-muted)', lineHeight: '1.5', fontFamily: 'monospace', fontSize: '0.9rem' }}>{pathString}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
