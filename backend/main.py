from flask import Flask, jsonify, request
from flask_cors import CORS
import pandas as pd
import numpy as np
import heapq

app = Flask(__name__)
CORS(app)

@app.route("/", methods=["GET"])
def home():
    return "Ocean Routing Backend Running 🚢🌍"


# ---------- FIND CLOSEST GRID NODE ----------
def find_closest_node(lat, lon, nodes):
    closest_index = 0
    min_dist = float("inf")

    for i, node in enumerate(nodes):
        dist = ((node["LAT"] - lat) ** 2 + (node["LON"] - lon) ** 2) ** 0.5
        if dist < min_dist:
            min_dist = dist
            closest_index = i

    return closest_index


# ---------- ENVIRONMENTAL RESISTANCE ----------
def calculate_environmental_resistance(lat, lon, temp, salt, mode):

    np.random.seed(int((lat + lon) * 1000) % 10000)  # stable randomness

    wind_speed = np.random.uniform(0, 20)
    current_speed = np.random.uniform(-3, 3)

    wind_factor = wind_speed * 0.4
    current_factor = abs(current_speed) * 0.3
    temp_factor = temp * 0.02
    salinity_factor = salt * 0.01

    resistance = wind_factor + current_factor + temp_factor + salinity_factor

    if mode == "storm":
        storm_center_lat = 0
        storm_center_lon = 65

        distance = ((lat - storm_center_lat) ** 2 +
                    (lon - storm_center_lon) ** 2) ** 0.5

        storm_penalty = 2000 / (distance + 1)
        resistance += storm_penalty

    return resistance


# ---------- GENERATE GLOBAL GRID ----------
def generate_ocean_grid(mode="normal"):

    grid_size = 60

    lat_range = np.linspace(-60, 60, grid_size)
    lon_range = np.linspace(-180, 180, grid_size)

    data = []

    for lat in lat_range:
        for lon in lon_range:

            temp = np.random.uniform(15, 30)
            salt = np.random.uniform(30, 40)

            resistance = calculate_environmental_resistance(
                lat, lon, temp, salt, mode
            )

            data.append({
                "LAT": float(lat),
                "LON": float(lon),
                "TEMP": float(temp),
                "SALT": float(salt),
                "RESISTANCE": float(resistance)
            })

    return pd.DataFrame(data), grid_size


# ---------- ROUTE PREDICTION ----------
@app.route("/predict", methods=["GET"])
def predict():
    try:
        mode = request.args.get("mode", "normal")

        start_lat = float(request.args.get("start_lat"))
        start_lon = float(request.args.get("start_lon"))
        end_lat = float(request.args.get("end_lat"))
        end_lon = float(request.args.get("end_lon"))

        df, grid_size = generate_ocean_grid(mode)
        nodes = df.to_dict(orient="records")

        n = len(nodes)

        start_index = find_closest_node(start_lat, start_lon, nodes)
        end_index = find_closest_node(end_lat, end_lon, nodes)

        graph = {i: [] for i in range(n)}

        def geo_distance(a, b):
            return ((a["LAT"] - b["LAT"]) ** 2 +
                    (a["LON"] - b["LON"]) ** 2) ** 0.5

        # ---------- STRUCTURED GRID CONNECTION ----------
        for row in range(grid_size):
            for col in range(grid_size):
                index = row * grid_size + col

                neighbors = []

                if col < grid_size - 1:
                    neighbors.append(index + 1)

                if col > 0:
                    neighbors.append(index - 1)

                if row < grid_size - 1:
                    neighbors.append(index + grid_size)

                if row > 0:
                    neighbors.append(index - grid_size)

                for neighbor_index in neighbors:
                    dist = geo_distance(nodes[index], nodes[neighbor_index])
                    weight = dist + (nodes[neighbor_index]["RESISTANCE"] * 0.1)
                    graph[index].append((neighbor_index, weight))

        # ---------- DIJKSTRA ----------
        distances = {i: float("inf") for i in range(n)}
        distances[start_index] = 0
        previous = {}

        pq = [(0, start_index)]

        while pq:
            current_dist, current = heapq.heappop(pq)

            if current == end_index:
                break

            for neighbor, weight in graph[current]:
                new_dist = current_dist + weight

                if new_dist < distances[neighbor]:
                    distances[neighbor] = new_dist
                    previous[neighbor] = current
                    heapq.heappush(pq, (new_dist, neighbor))

        # ---------- BUILD PATH ----------
        path_indices = []
        current = end_index

        while current in previous:
            path_indices.append(current)
            current = previous[current]

        path_indices.append(start_index)
        path_indices.reverse()

        best_route = [nodes[i] for i in path_indices]

        return jsonify({
            "mode": mode,
            "start": {"lat": start_lat, "lon": start_lon},
            "end": {"lat": end_lat, "lon": end_lon},
            "route": best_route,
            "message": "Optimized global ocean route calculated successfully"
        })

    except Exception as e:
        print("SERVER ERROR:", str(e))
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True)
