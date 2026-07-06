import React from 'react';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponentMod from 'react-plotly.js/factory';

const createPlotlyComponent = createPlotlyComponentMod.default || createPlotlyComponentMod;
const Plot = createPlotlyComponent(Plotly);

const ParetoGraph = ({ solutions, activeSolution, onSelect, selectedObjectives }) => {
  if (!solutions || solutions.length === 0 || selectedObjectives.length < 2) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
        Select exactly 2 or 3 objectives to view the Pareto Graph.
      </div>
    );
  }

  const is3D = selectedObjectives.length >= 3;
  
  const obj1 = selectedObjectives[0];
  const obj2 = selectedObjectives[1];
  const obj3 = is3D ? selectedObjectives[2] : null;

  // Extract data arrays
  const x = solutions.map(s => s.fitnessDetails[obj1] || 0);
  const y = solutions.map(s => s.fitnessDetails[obj2] || 0);
  const z = is3D ? solutions.map(s => s.fitnessDetails[obj3] || 0) : null;

  // Colors for active vs inactive
  const colors = solutions.map(s => (activeSolution && s === activeSolution) ? '#10b981' : '#3b82f6');
  const sizes = solutions.map(s => (activeSolution && s === activeSolution) ? 14 : 8);
  const text = solutions.map((s, idx) => {
    let t = `Route Option ${idx + 1}<br>${obj1}: ${Number(s.fitnessDetails[obj1]).toFixed(2)}<br>${obj2}: ${Number(s.fitnessDetails[obj2]).toFixed(2)}`;
    if (is3D) t += `<br>${obj3}: ${Number(s.fitnessDetails[obj3]).toFixed(2)}`;
    return t;
  });

  const trace = {
    x: x,
    y: y,
    z: z,
    mode: 'markers',
    type: is3D ? 'scatter3d' : 'scatter',
    marker: {
      color: colors,
      size: sizes,
      line: {
        color: 'rgba(255, 255, 255, 0.5)',
        width: 1
      }
    },
    text: text,
    hoverinfo: 'text'
  };

  const layout = {
    paper_bgcolor: 'transparent',
    plot_bgcolor: 'transparent',
    font: { color: '#f8fafc' },
    margin: { l: 50, r: 20, t: 30, b: 50 },
    xaxis: { title: obj1.charAt(0).toUpperCase() + obj1.slice(1), gridcolor: '#334155', zerolinecolor: '#334155' },
    yaxis: { title: obj2.charAt(0).toUpperCase() + obj2.slice(1), gridcolor: '#334155', zerolinecolor: '#334155' },
    showlegend: false
  };

  if (is3D) {
    layout.scene = {
      xaxis: { title: obj1.charAt(0).toUpperCase() + obj1.slice(1), backgroundcolor: "transparent", gridcolor: "#334155", showbackground: false },
      yaxis: { title: obj2.charAt(0).toUpperCase() + obj2.slice(1), backgroundcolor: "transparent", gridcolor: "#334155", showbackground: false },
      zaxis: { title: obj3.charAt(0).toUpperCase() + obj3.slice(1), backgroundcolor: "transparent", gridcolor: "#334155", showbackground: false }
    };
    layout.margin = { l: 0, r: 0, t: 0, b: 0 };
  }

  return (
    <div style={{ width: '100%', height: '100%', minHeight: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Plot
        data={[trace]}
        layout={layout}
        config={{ displayModeBar: false, responsive: true }}
        style={{ width: '100%', height: '100%' }}
        onClick={(data) => {
          if (data.points && data.points.length > 0) {
            const index = data.points[0].pointNumber;
            if (onSelect && solutions[index]) {
              onSelect(solutions[index]);
            }
          }
        }}
      />
    </div>
  );
};

export default ParetoGraph;
