import React from 'react';

const SolutionList = ({ solutions, active, onSelect }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '400px', overflowY: 'auto', paddingRight: '0.5rem' }}>
      {solutions.map((sol, index) => {
        const isActive = active && sol === active;
        const details = sol.fitnessDetails || {};
        
        return (
          <div 
            key={index} 
            className={`solution-card ${isActive ? 'active' : ''}`}
            onClick={() => onSelect(sol)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <strong style={{ fontSize: '1.1rem', color: isActive ? 'var(--success)' : 'var(--text-main)' }}>
                Route Option {index + 1}
              </strong>
              {isActive && <span style={{ fontSize: '0.75rem', background: 'var(--success)', padding: '2px 8px', borderRadius: '10px', color: '#000', fontWeight: 'bold' }}>Selected</span>}
            </div>
            
            <div className="metrics-grid">
              <div className="metric-item">
                Dist: <span className="metric-value">{details.distance?.toFixed(2) || '0'} km</span>
              </div>
              <div className="metric-item">
                Time: <span className="metric-value">{details.time?.toFixed(2) || '0'} hr</span>
              </div>
              <div className="metric-item">
                Agents: <span className="metric-value">{details.agents || '0'}</span>
              </div>
              <div className="metric-item">
                Imbalance: <span className="metric-value">{details.balance?.toFixed(2) || '0'} km</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default SolutionList;
