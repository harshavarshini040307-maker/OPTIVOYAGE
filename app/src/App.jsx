import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
  Circle,
  useMap,
  useMapEvents
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function FitBounds({ route }) {
  const map = useMap();

  useEffect(() => {
    if (route.length > 0) {
      map.fitBounds(route);
    }
  }, [route, map]);

  return null;
}

function MapClickHandler({ start, end, setStart, setEnd }) {
  useMapEvents({
    click(e) {
      if (!start) {
        setStart(e.latlng);
      } else if (!end) {
        setEnd(e.latlng);
      } else {
        setStart(e.latlng);
        setEnd(null);
      }
    }
  });

  return null;
}

function App() {
  const [route, setRoute] = useState([]);
  const [mode, setMode] = useState("normal");
  const [shipIndex, setShipIndex] = useState(0);
  const [stats, setStats] = useState(null);

  const [start, setStart] = useState(null);
  const [end, setEnd] = useState(null);

  // 🔥 Fuel constants
  const fuelPerKm = 0.2;   // tons per km
  const fuelPrice = 500;   // $ per ton

  // 🔥 Straight distance calculator (Haversine)
  function calculateStraightDistance(start, end) {
    const R = 6371;

    const dLat = (end.lat - start.lat) * Math.PI / 180;
    const dLon = (end.lng - start.lng) * Math.PI / 180;

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(start.lat * Math.PI / 180) *
      Math.cos(end.lat * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  const shipIcon = new L.Icon({
    iconUrl: "https://cdn-icons-png.flaticon.com/512/68/68843.png",
    iconSize: [35, 35]
  });

  // 🔥 FETCH ROUTE
  useEffect(() => {
    if (!start || !end) return;

    fetch(
      `http://localhost:5000/predict?mode=${mode}&start_lat=${start.lat}&start_lon=${start.lng}&end_lat=${end.lat}&end_lon=${end.lng}`
    )
      .then(res => res.json())
      .then(data => {
        if (!Array.isArray(data.route)) return;

        const formatted = data.route.map(point => [
          parseFloat(point.LAT),
          parseFloat(point.LON)
        ]);

        setRoute(formatted);
        setShipIndex(0);

        if (formatted.length > 1) {
          let totalDist = 0;

          for (let i = 1; i < formatted.length; i++) {
            const dx = formatted[i][0] - formatted[i - 1][0];
            const dy = formatted[i][1] - formatted[i - 1][1];
            totalDist += Math.sqrt(dx * dx + dy * dy);
          }

          const avgTemp =
            data.route.reduce((sum, p) => sum + p.TEMP, 0) /
            data.route.length;

          const avgResistance =
            data.route.reduce((sum, p) => sum + p.RESISTANCE, 0) /
            data.route.length;

          let riskLevel = "Low";
          if (avgResistance > 80) riskLevel = "High";
          else if (avgResistance > 40) riskLevel = "Medium";

          const straightDistance = calculateStraightDistance(start, end);

          const optimizedFuel = totalDist * fuelPerKm;
          const straightFuel = straightDistance * fuelPerKm;

          const optimizedCost = optimizedFuel * fuelPrice;
          const straightCost = straightFuel * fuelPrice;

          const savings = straightCost - optimizedCost;
          const savingsPercent =
            ((savings / straightCost) * 100).toFixed(2);

          setStats({
            optimizedDistance: totalDist.toFixed(2),
            straightDistance: straightDistance.toFixed(2),
            optimizedCost: optimizedCost.toFixed(2),
            straightCost: straightCost.toFixed(2),
            savings: savings.toFixed(2),
            savingsPercent,
            avgTemp: avgTemp.toFixed(2),
            risk: riskLevel
          });
        }
      })
      .catch(err => console.error(err));
  }, [start, end, mode]);

  // Ship animation
  useEffect(() => {
    if (route.length === 0) return;

    const interval = setInterval(() => {
      setShipIndex(prev =>
        prev < route.length - 1 ? prev + 1 : 0
      );
    }, 400);

    return () => clearInterval(interval);
  }, [route]);

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <div
        style={{
          width: "280px",
          padding: "20px",
          background: "#111",
          color: "white"
        }}
      >
        <h2>🚢 OptiVoyage</h2>

        <p style={{ fontSize: "14px", opacity: 0.7 }}>
          Click map to select start and destination
        </p>

        <button onClick={() => setMode("normal")} style={{ width: "100%", marginBottom: "10px" }}>
          Normal Mode
        </button>

        <button onClick={() => setMode("storm")} style={{ width: "100%" }}>
          Storm Mode
        </button>

        <button
          onClick={() => {
            setStart(null);
            setEnd(null);
            setRoute([]);
            setStats(null);
          }}
          style={{ width: "100%", marginTop: "15px" }}
        >
          Reset Route
        </button>

        {stats && (
          <div style={{ marginTop: "25px", fontSize: "14px" }}>
            <p><strong>Optimized Distance:</strong> {stats.optimizedDistance} km</p>
            <p><strong>Straight Distance:</strong> {stats.straightDistance} km</p>

            <hr style={{ opacity: 0.3 }} />

            <p><strong>Fuel Cost (Optimized):</strong> ${stats.optimizedCost}</p>
            <p><strong>Fuel Cost (Straight):</strong> ${stats.straightCost}</p>

            <p style={{ color: "lightgreen", marginTop: "10px" }}>
              💰 <strong>Savings:</strong> ${stats.savings} ({stats.savingsPercent}%)
            </p>

            <hr style={{ opacity: 0.3 }} />

            <p><strong>Avg Temp:</strong> {stats.avgTemp}°C</p>
            <p><strong>Risk Level:</strong> {stats.risk}</p>
          </div>
        )}
      </div>

      <MapContainer center={[0, 65]} zoom={5} style={{ flex: 1 }}>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler
          start={start}
          end={end}
          setStart={setStart}
          setEnd={setEnd}
        />

        {start && (
          <Marker position={start}>
            <Popup>Start Location</Popup>
          </Marker>
        )}

        {end && (
          <Marker position={end}>
            <Popup>Destination</Popup>
          </Marker>
        )}

        {route.length > 0 && (
          <>
            <FitBounds route={route} />

            <Polyline positions={route} pathOptions={{ color: "blue" }} />

            {mode === "storm" && (
              <Circle
                center={route[Math.floor(route.length / 2)]}
                radius={600000}
                pathOptions={{ color: "red", fillOpacity: 0.3 }}
              />
            )}

            <Marker position={route[shipIndex]} icon={shipIcon}>
              <Popup>Ship in Motion 🚢</Popup>
            </Marker>
          </>
        )}
      </MapContainer>
    </div>
  );
}

export default App;
