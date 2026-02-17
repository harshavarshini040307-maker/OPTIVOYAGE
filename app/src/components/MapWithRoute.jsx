import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const MapWithRoute = () => {
  const [route, setRoute] = useState([]);

  useEffect(() => {
    fetch("http://localhost:5000/predict")
      .then(res => res.json())
      .then(data => {
        const formatted = data.map(point => [
          parseFloat(point.LAT),
          parseFloat(point.LON)
        ]);

        console.log("ROUTE:", formatted);

        setRoute(formatted);
      })
      .catch(err => console.error("Error fetching data:", err));
  }, []);

  return (
    <MapContainer
      center={route.length > 0 ? route[0] : [0, 0]}
      zoom={7}
      style={{ height: '100vh', width: '100%' }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={18}
      />

      {route.length > 0 && (
        <>
          <Polyline
            positions={route}
            color="blue"
            weight={5}
          />

          <Marker position={route[0]}>
            <Popup>Start</Popup>
          </Marker>

          <Marker position={route[route.length - 1]}>
            <Popup>End</Popup>
          </Marker>
        </>
      )}
    </MapContainer>
  );
};

export default MapWithRoute;
