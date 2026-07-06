import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default marker icon in react-leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const depotIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-black.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

const AutoBoundMap = ({ solution }) => {
  const map = useMap();
  useEffect(() => {
    if (solution && solution.routes && solution.routes.length > 0 && solution.routes[0].length > 0) {
      const bounds = [];
      solution.routes.forEach(route => {
        route.forEach(c => {
          if (c.Latitude && c.Longitude) {
             bounds.push([parseFloat(c.Latitude), parseFloat(c.Longitude)]);
          }
        });
      });
      if (bounds.length > 0) {
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }, [solution, map]);
  return null;
}

const MapVisualization = ({ solution }) => {
  const [center] = useState([25.4358, 81.8463]); // Default center

  return (
    <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%', background: '#1e293b' }}>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://carto.com/attributions">CARTO</a>'
      />
      
      <AutoBoundMap solution={solution} />

      {solution && solution.routes.map((route, agentIndex) => {
        const routeColor = colors[agentIndex % colors.length];
        
        // Map markers
        const markers = route.map((customer, i) => {
          const isDepot = customer.Type && customer.Type.toLowerCase() === 'depot';
          return (
            <Marker 
              key={`${agentIndex}-${i}`} 
              position={[parseFloat(customer.Latitude), parseFloat(customer.Longitude)]}
              icon={isDepot ? depotIcon : new L.Icon.Default()}
            >
              <Tooltip>
                <div style={{color: '#333'}}>
                  <strong>{isDepot ? 'Depot' : 'Customer'}:</strong> {customer.CustomerID || `C${i}`}<br/>
                  {!isDepot && <><strong>Agent:</strong> {agentIndex + 1}</>}
                </div>
              </Tooltip>
            </Marker>
          );
        });

        // Polylines
        const positions = route.map(c => [parseFloat(c.Latitude), parseFloat(c.Longitude)]);
        
        const polyline = (
          <Polyline 
            key={`route-${agentIndex}`} 
            positions={positions} 
            color={routeColor} 
            weight={4}
            opacity={0.8}
            dashArray={i => i===0 ? "" : "10, 10"} 
          />
        );

        return (
          <React.Fragment key={`agent-group-${agentIndex}`}>
            {markers}
            {polyline}
          </React.Fragment>
        );
      })}
    </MapContainer>
  );
};

export default MapVisualization;
