# Digital Dynamos — City Traffic Flow Solver

**Problem Statement:** 8 — City Traffic Flow Solver  
**Team:** Digital Dynamos  
**Domain:** Bengaluru Smart-City Traffic Analysis & Linear Algebra  

---

## 1. Project Overview

**City Traffic Flow Solver** is a full-stack web application that computes unknown traffic flow rates (in `vehicles/hour`) across interconnected Bengaluru junctions using the principle of **conservation of traffic flow** and **Gaussian elimination with partial pivoting (RREF)**.

> **Data & Map Notice:** Preconfigured Bengaluru corridors and Peak/Off-Peak presets use clearly labelled **synthetic demonstration traffic counts**, not live government feeds. On the interactive OpenStreetMap view, junction markers use real geographic coordinates while road lines represent simplified straight-line educational connections.

---

## 2. Features

- **Dark Engineering Control Center UI:** Navy (`#0B1120` / `#172033`) dark dashboard with blue/cyan accents, responsive desktop & mobile layouts, and printable reports.
- **Interactive Bengaluru Geographic Map (Leaflet + OpenStreetMap) & Schematic View:** Displays 18 real Bengaluru junctions at verified coordinates, directional road arrows, known vs `?` unknown flows, zoom/pan/fit controls, and dark/standard OSM tile switching.
- **Modular Node.js + Express + SQLite Backend:** Persistent relational storage for traffic networks, junctions, roads, and calculation history across server restarts, with transactional writes and centralized error handling.
- **Hidden-Until-Solve Control:** Keeps equations, matrices, RREF, and results hidden until **Solve System** is clicked, and invalidates stale results on any input change.
- **Mathematical Engine:** Solves $Ax = b$ via Gaussian elimination with partial pivoting, computes `rank(A)` and `rank([A|b])`, classifies **Unique**, **Multiple (Parametric)**, and **No Solution (Inconsistent)** systems, flags negative one-way flows, and verifies every equation.
- **Reporting Aids:** Includes `.txt`, `.csv`, and printable reports (`@media print`).

---

## 3. Technology Stack

- **Frontend:** React 18, Vite, CSS3, Lucide Icons, Leaflet & React Leaflet (`OpenStreetMap`)
- **Backend:** Node.js (v24), Express.js, ES Modules
- **Database:** SQLite (`node:sqlite` `DatabaseSync` with WAL & foreign keys)
- **Testing:** Node.js built-in test runner (`node --test`)

---

## 4. Architecture

### Frontend (`src/`)
- `src/api/client.js`: REST API client for `/api/*` endpoints.
- `src/components/BengaluruMap.jsx` & `TrafficGraph.jsx`: Leaflet OpenStreetMap GIS view + SVG schematic alternative.
- `src/pages/`: `DashboardPage.jsx`, `MapPage.jsx`, `NetworkBuilderPage.jsx`, `SolvePage.jsx`, `ResultsPage.jsx`, `HistoryPage.jsx`.

### Backend (`server/`)
- `server/config.js` & `.env.example`: Environment configuration (`PORT`, `DB_PATH`, `JSON_LIMIT`).
- `server/db/database.js`: SQLite schema initialization, WAL mode, transaction helper, and default Bengaluru scenario seeding.
- `server/services/`: Separate modules for `validationService.js`, `networkService.js`, `junctionService.js`, `roadService.js`, `equationService.js`, `solverService.js`, `verificationService.js`, and `historyService.js`.
- `server/routes/api.js` & `server/middleware/errorHandler.js`: REST endpoints and centralized error handling (no stack traces exposed).

---

## 5. Database Design (SQLite)

- **`networks`**: `id`, `name`, `scenario_key`, `dataset_key`, `description`, `is_scenario`, `created_at`, `updated_at`
- **`junctions`**: `pk`, `network_id (FK → networks.id ON DELETE CASCADE)`, `id`, `label`, `lat`, `lng`, `x`, `y`, `sort_order`
- **`roads`**: `pk`, `network_id (FK → networks.id ON DELETE CASCADE)`, `id`, `from_junction`, `to_junction`, `is_known`, `flow`, `sort_order`
- **`calculation_history`**: `id`, `network_id (FK → networks.id ON DELETE SET NULL)`, `network_name`, `scenario_key`, `junction_count`, `road_count`, `known_count`, `unknown_count`, `classification`, `is_physically_valid`, `all_verified`, `summary`, `input_snapshot_json`, `equations_json`, `result_json`, `created_at`

---

## 6. Mathematical Methodology & Gaussian Elimination

1. **Conservation of Flow:** At every junction, $\sum f_{\text{incoming}} - \sum f_{\text{outgoing}} = 0$.
2. **Matrix Construction ($Ax = b$):** Unknown roads get `+1` (incoming) or `-1` (outgoing) in $A$; known sensor counts move to $b$.
3. **Gaussian Elimination with Partial Pivoting:** Pivots are chosen by largest absolute value per column to avoid division by zero and limit rounding error (tolerance $10^{-9}$), reducing $[A \mid b]$ to **Reduced Row Echelon Form (RREF)**.
4. **Rank Classification:**
   - $\text{rank}(A) < \text{rank}([A \mid b])$ → **No Solution (Inconsistent)**
   - $\text{rank}(A) = \text{rank}([A \mid b]) = n$ → **Unique Solution** (flags negative flows as physically invalid)
   - $\text{rank}(A) = \text{rank}([A \mid b]) < n$ → **Infinitely Many Solutions** (parametric form with free variables)
5. **Verification:** Substitutes solved values back into every original junction equation and confirms $|\text{residual}| \le 10^{-6}$.

---

## 7. API Documentation

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | API & SQLite health status and record counts |
| `GET` | `/api/scenarios` | 18 Bengaluru locations, 3 corridors, 3 simulations |
| `GET` | `/api/networks` | List saved networks & scenarios |
| `POST` | `/api/networks` | Create a persistent network (transactional) |
| `GET` | `/api/networks/:id` | Fetch a network with junctions & roads |
| `PUT` | `/api/networks/:id` | Replace/update a network (transactional) |
| `DELETE` | `/api/networks/:id` | Delete a stored network |
| `POST` | `/api/networks/:id/junctions` | Add a junction to a stored network |
| `POST` | `/api/networks/:id/roads` | Add a road to a stored network |
| `POST` | `/api/solve` | Validate, solve, verify, and persist to history |
| `GET` | `/api/history` | List persistent calculation history |
| `GET` | `/api/history/:id` | Retrieve full saved calculation & inputs |
| `DELETE` | `/api/history/:id` | Delete a single history record |
| `DELETE` | `/api/history` | Clear all calculation history |

---

## 8. Installation, Running & Testing

```bash
cd city-traffic-flow-solver
npm install

# Run all automated tests (mathematical solver + Bengaluru scenarios + Express API + SQLite)
npm test

# Start full-stack dev mode (Express API on :3001 + Vite React UI on :5173)
npm run dev

# Or build and run production server serving both API & dist/
npm run build
npm start
```

---

## 9. Sample Demonstration Scenarios

1. **Outer Ring Road (Unique Solution):** Silk Board → Iblur → Bellandur → Kadubeesanahalli → Marathahalli → KR Puram (`R1=2600, R2=3500, R3=2650, R4=3400, R5=2300` veh/hr in Peak-Hour Demo).
2. **Central-East Parallel Bypass (Infinitely Many Solutions):** Trinity Circle → Benniganahalli with parallel unknown lanes `R1`, `R2` (`R1 + R2 = 1800`, `rank(A) = 1 < 2`).
3. **Northern Corridor Sensor Mismatch (No Solution):** Hebbal (`2200`) → Mekhri Circle (`2650`) (`rank(A) = 1 < rank([A|b]) = 2`).

---

## 10. Limitations & Future Improvements

- **Limitations:** Uses synthetic hourly demo counts rather than live traffic feeds, straight-line links instead of street-curved road geometry, and steady-state hourly flow without signal timing or queue capacity limits.
- **Future Improvements:** Live BTP/ITS sensor API ingestion, OSRM/OpenStreetMap street-snapped routing polylines, lane capacity inequalities (linear programming), and time-window forecasting.
