# SwissEcoLive — System Architecture & ADRs

*Last verified against live Swiss public APIs: `2026-12-20` | Target Runtime: Angular 22.3 (zoneless + Signals) · TypeScript 6 · OpenLayers + `proj4` · Python (`GeoPandas` / `Shapely` / `PyProj`)*

---

## 1. Overview, Product Goal & V1 Non-Goals

**SwissEcoLive** is an open-data **Swiss Environmental & Territory Intelligence WebGIS** built on native Swiss geodetic standards (`EPSG:2056` / CH1903+ LV95). It combines live federal environmental telemetry (air temperature, solar radiation, precipitation, river and lake water temperatures), federal OGC map layers (rooftop solar suitability, BLN protected landscapes, Swiss parks, forest reserves), optional cantonal WMS data (SITN Neuchâtel), and a scheduled Python spatial analytics pipeline committed as versioned static artifacts.

### Focal Viewports
- **Default:** Neuchâtel / Lake Neuchâtel (`[2561500, 1204600]`, zoom `18` / `50 m/px`; rooftop solar inspection zoom `23–25`).
- **Presets:** **Romandy** and **Switzerland** (full LV95 extent).

### Explicit V1 Non-Goals
- No user accounts, authentication, or relational database.
- No always-on paid backend or self-hosted PostGIS / tile server (eliminates cold starts and recurring hosting costs).
- No custom vector/raster tile generation.
- No native mobile wrapper (responsive web only).
- No manually curated seasonal or ephemeral event datasets.

---

## 2. System Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Client SPA (Vercel Static)"]
    UI["UI Components (LayerPanel, SearchBox, InspectorDrawer, KpiBar)"]
    Store["EcoMapStore (Angular 22 Signals)"]
    Engine["MapCanvas + MapEngineService (OpenLayers + proj4)"]
    UI <--> Store
    Store <--> Engine
  end

  subgraph SwissAPIs["Official Swiss Open Services (CORS *, 0 CHF)"]
    WMTS["wmts.geo.admin.ch (Basemaps + OGC Overlays)"]
    API3["api3.geo.admin.ch (SearchServer + MapServer/identify)"]
    DATA["data.geo.admin.ch (10-min MeteoSwiss + FOEN/BAFU GeoJSON)"]
    SITN["sitn.ne.ch/services/wms (Canton of Neuchatel WMS)"]
  end

  subgraph Pipeline["Offline Geospatial Pipeline (GitHub Actions, every 6h)"]
    Fetch["fetch.py (STAC BLN shp.zip + live telemetry)"]
    Spatial["spatial.py (GeoPandas sjoin_nearest + Shapely simplify)"]
    Metrics["metrics.py (Lapse-rate anomaly + Regional KPIs)"]
    Fetch --> Spatial --> Metrics
  end

  subgraph Assets["Repo Static Assets (public/data/)"]
    Out1["enriched-stations.geojson"]
    Out2["regional-kpis.json"]
    Out3["bln-simplified.geojson"]
  end

  Engine -->|"WMTS Tiles (EPSG:2056)"| WMTS
  Engine -->|"WMS GetMap (EPSG:2056)"| SITN
  UI -->|"Geocoding + Identify"| API3
  Store -->|"Live 10-min Fetch (Fallback to Snapshot)"| DATA
  DATA --> Fetch
  Metrics --> Out1
  Metrics --> Out2
  Spatial --> Out3
  Out1 -->|"Snapshot Fallback / Enriched Props"| Store
  Out2 -->|"KPI Summary"| Store
  Out3 -->|"Lightweight Vector Overlay"| Engine
```

---

## 3. Verified Swiss Public Data Stack & API Contracts

All endpoints below were live-verified on **`2026-12-20`** with **HTTP `200 OK`**, **`0 CHF` cost**, and **no API keys**.

### 3.1 Coordinate Reference System (`EPSG:2056` / CH1903+ LV95)
- **`proj4` definition:**
  ```text
  +proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs +type=crs
  ```
- **LV95 Extent:** `[2420000, 1030000, 2900000, 1350000]`
- **WMTS `TopLeftCorner` Origin:** `[2420000, 1350000]`
- **Exact `2056_28` TileMatrixSet Resolutions (`z=0..28`, meters/pixel):**
  ```ts
  export const LV95_RESOLUTIONS = [
    4000, 3750, 3500, 3250, 3000, 2750, 2500, 2250, 2000, 1750,
    1500, 1250, 1000, 750, 650, 500, 250, 100, 50, 20,
    10, 5, 2.5, 2, 1.5, 1, 0.5, 0.25, 0.1,
  ] as const;
  ```
- **Default Viewport:** Center `[2561500, 1204600]` (Neuchâtel / lakefront), zoom `18` (`50 m/px`). Zoom `23–25` exposes building-level rooftop solar tiles.

### 3.2 Basemaps (`wmts.geo.admin.ch`, JPEG, CORS `*`)
URL template:
```text
https://wmts.geo.admin.ch/1.0.0/{layer}/default/current/2056/{TileMatrix}/{TileCol}/{TileRow}.jpeg
```
| Layer ID | Role | Notes |
| :--- | :--- | :--- |
| `ch.swisstopo.pixelkarte-grau` | Default basemap | High-contrast neutral background for colored overlays & stations |
| `ch.swisstopo.pixelkarte-farbe` | Topographic basemap | Full swisstopo national map |
| `ch.swisstopo.swissimage` | Aerial orthophoto | Ideal for inspecting rooftop solar orientation |

### 3.3 Thematic OGC Overlays (WMTS PNG, CORS `*` + Cantonal WMS)
WMTS template:
```text
https://wmts.geo.admin.ch/1.0.0/{layer}/default/current/2056/{TileMatrix}/{TileCol}/{TileRow}.png
```
| Layer ID | Source | Description |
| :--- | :--- | :--- |
| `ch.bfe.solarenergie-eignung-daecher` | BFE / SFOE | Rooftop solar suitability (classes 1–5) |
| `ch.bafu.bundesinventare-bln` | BAFU / FOEN | Federal Inventory of Landscapes & Natural Monuments (BLN) |
| `ch.bafu.schutzgebiete-paerke_nationaler_bedeutung` | BAFU / FOEN | Swiss Parks of National Importance |
| `ch.bafu.waldreservate` | BAFU / FOEN | Forest Reserves |
| **Cantonal WMS (Optional)** | SITN Neuchâtel | `https://sitn.ne.ch/services/wms` (`EPSG:2056`, CORS `*`) |

### 3.4 Live Vector Telemetry (`data.geo.admin.ch`, native `EPSG:2056` GeoJSON, CORS `*`)
Updated every 10 minutes (`{lang}` = `fr` or `en`):

| Metric | Count / Scope | Verified URL |
| :--- | :--- | :--- |
| Air Temperature 10-min | `152` SwissMetNet stations | `https://data.geo.admin.ch/ch.meteoschweiz.messwerte-lufttemperatur-10min/ch.meteoschweiz.messwerte-lufttemperatur-10min_{lang}.json` |
| Global Solar Radiation 10-min | SwissMetNet | `https://data.geo.admin.ch/ch.meteoschweiz.messwerte-globalstrahlung-10min/ch.meteoschweiz.messwerte-globalstrahlung-10min_{lang}.json` |
| Precipitation 10-min | SwissMetNet | `https://data.geo.admin.ch/ch.meteoschweiz.messwerte-niederschlag-10min/ch.meteoschweiz.messwerte-niederschlag-10min_{lang}.json` |
| Wind Speed 10-min | SwissMetNet | `https://data.geo.admin.ch/ch.meteoschweiz.messwerte-windgeschwindigkeit-kmh-10min/ch.meteoschweiz.messwerte-windgeschwindigkeit-kmh-10min_{lang}.json` |
| Relative Humidity 10-min | SwissMetNet | `https://data.geo.admin.ch/ch.meteoschweiz.messwerte-luftfeuchtigkeit-10min/ch.meteoschweiz.messwerte-luftfeuchtigkeit-10min_{lang}.json` |
| River & Lake Water Stations | `80` FOEN/BAFU stations (`quant-class`, `w-typ`, `hydrodaten.admin.ch` link) | `https://data.geo.admin.ch/ch.bafu.hydroweb-messstationen_temperatur/ch.bafu.hydroweb-messstationen_temperatur_{lang}.json` |

### 3.5 Geocoding & Click-to-Identify (`api3.geo.admin.ch`)
- **`SearchServer`:**
  ```text
  GET https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText={q}&type=locations&sr=2056&limit=8
  ```
- **`MapServer/identify`:**
  ```text
  GET https://api3.geo.admin.ch/rest/services/api/MapServer/identify?geometryType=esriGeometryPoint&geometry={E},{N}&imageDisplay={w},{h},96&mapExtent={minE},{minN},{maxE},{maxN}&tolerance=10&layers=all:{layers}&sr=2056&returnGeometry=false&lang={fr|en}
  ```
- **Verified `ch.bfe.solarenergie-eignung-daecher` attributes:** `building_id`, `gwr_egid`, `flaeche` (m²), `klasse` (1–5), `klasse_text`, `stromertrag` (kWh/yr), `mstrahlung` (kWh/m²/yr), `ausrichtung` (°), `neigung` (°).

### 3.6 Raw Vector Source for Python Pipeline (STAC)
- **BLN Protected Landscapes (`EPSG:2056` Shapefile archive):**
  ```text
  https://data.geo.admin.ch/ch.bafu.bundesinventare-bln/bundesinventare-bln/bundesinventare-bln_2056.shp.zip
  ```
  Discovered via STAC collection `ch.bafu.bundesinventare-bln`.

### 3.7 Verified Live API Pitfalls (Must Be Handled in Code & Tests)
1. **`SearchServer` axis swap:** `attrs.x` returns **Northing** (`~1,200,000`) and `attrs.y` returns **Easting** (`~2,560,000`). Always pass **`[attrs.y, attrs.x]`** into OpenLayers `EPSG:2056` views. Guarded by unit tests.
2. **`binary/octet-stream` MIME type:** `data.geo.admin.ch` S3 objects serve JSON with `content-type: binary/octet-stream`. Fetch with `responseType: 'text'` and parse via `JSON.parse` + runtime schema validation rather than trusting `Content-Type` headers.
3. **Untrusted HTML in `properties.description`:** MeteoSwiss and BAFU GeoJSON features embed raw HTML tables in `properties.description`. **Never** bind `description` to `[innerHTML]`; extract and render only strictly typed scalar properties.
4. **Excluded unavailable feed:** `ch.bafu.nabelstationen` JSON on S3 returns HTTP **`403 Forbidden`** and is intentionally excluded until an official CORS-accessible endpoint is published.
5. **MeteoSwiss sentinel missing values (`99999.0`):** offline/faulty sensors emit `99999.0` instead of `null` (observed live on stations such as `TIT`, `CRM`, `HLL`, `SUS`, `VSBRI`). Both `pipeline/metrics.py` and `TelemetryService` reject `|value| >= 9990` and enforce physical bounds per metric.

---

## 4. Frontend Architecture (Angular 22.3 Zoneless + Signals + OpenLayers)

### 4.1 Directory Layout
```text
src/app/
├── core/
│   ├── gis/         # proj4 EPSG:2056 setup, TileGrid factory, layer builders, axis-swap helpers
│   ├── data/        # GeoAdmin HTTP clients (SearchServer, Identify, telemetry text+parse, snapshot fallback)
│   └── i18n/        # Typed FR/EN dictionary & signal-backed translation helper
├── state/
│   └── eco-map.store.ts   # Root signal store (basemap, layers, metric, selection, identify, locale, freshness)
└── features/
    ├── map/         # MapCanvasComponent + MapEngineService (sole owners of imperative ol.Map)
    ├── sidebar/     # Layer toggles, opacity sliders, telemetry metric switch, viewport presets
    ├── inspector/   # Safe typed drawer for station telemetry, BFE solar roof & BAFU identify results
    └── dashboard/   # KpiBar reading regional-kpis.json / live computed stats
```

### 4.2 Imperative ↔ Reactive Boundary
- **`MapCanvasComponent` + `MapEngineService`** exclusively own the imperative `ol.Map` instance, controls, and event listeners. Cleanup runs inside Angular's `DestroyRef.onDestroy` (`map.setTarget(undefined)`, dispose listeners).
- **`EcoMapStore`** (`@Injectable({ providedIn: 'root' })`) owns all reactive application state using Angular `signal()` and `computed()`:
  - `basemapId`, `overlayVisibility`, `overlayOpacity`
  - `activeMetric` (`temp` | `radiation` | `precipitation` | `waterTemp`)
  - `selectedStation`, `identifyState` (`idle` | `loading` | `loaded` | `error`)
  - `locale` (`'fr' | 'en'`), `dataFreshness` (`'live' | 'snapshot'`)
  - `cursorCoords` (`{ e, n, lat, lon }`)
- Scoped `effect()` hooks translate signal changes into **in-place** OpenLayers mutations (`layer.setVisible()`, `layer.setOpacity()`, `vectorSource.clear(true); vectorSource.addFeatures(...)`) — the `ol.Map` instance is **never** recreated on UI state changes.

### 4.3 Performance & Bundle Budget
- Zoneless change detection / `OnPush` semantics across all feature components.
- Pointer coordinate readouts are throttled with `requestAnimationFrame` so mouse movement never triggers needless template thrashing.
- Monitor `angular.json`'s **`500 kB` initial bundle warning / `1 MB` error budget** (`ol` imports must be strictly tree-shaken by module path, e.g., `ol/Map`, `ol/layer/Tile`, never barrel imports).

---

## 5. Python Geospatial Analytics Pipeline (`pipeline/`)

### 5.1 Directory Layout
```text
pipeline/
├── pyproject.toml
├── src/swiss_eco_pipeline/
│   ├── fetch.py     # Downloads BLN shapefile ZIP + live MeteoSwiss/BAFU feeds
│   ├── spatial.py   # EPSG:2056 reprojection check, sjoin_nearest, topology-preserving simplify
│   ├── metrics.py   # Multi-feed fusion, lapse-rate anomaly, regional/national KPI aggregation
│   └── cli.py       # Entrypoint writing deterministic outputs to public/data/
└── tests/           # pytest with deterministic synthetic EPSG:2056 fixtures (no network required)
.github/workflows/update-geodata.yml   # Runs every 6h + workflow_dispatch
```

### 5.2 Exact Transformations (All Metric Operations in `EPSG:2056`)
1. **Multi-feed fusion by `station_id`:** merges 5 MeteoSwiss 10-min feeds (air temp, global solar radiation, precipitation, wind speed, relative humidity) into unified station records alongside BAFU river/lake stations (`source: 'meteoswiss' | 'bafu'`, water-body type, quantile class, and validated `https://www.hydrodaten.admin.ch/en/{id}.html` link).
2. **Dew point & fog risk (Magnus-Tetens):** derives `dew_point_c` from air temperature and relative humidity, flagging `fog_risk: true` when `temp_c - dew_point_c <= 2.0 °C` (recomputed client-side on live 10-min merges as well).
3. **Spatial join (`GeoPandas.sjoin_nearest`):** joins stations against BAFU BLN protected landscape polygons in meters (`EPSG:2056`) to derive:
   - `in_bln_zone: boolean`
   - `nearest_bln_id: string | null`
   - `nearest_bln_name: string | null`
   - `distance_to_bln_m: number`
4. **Environmental lapse-rate thermal anomaly:** compares observed 2 m air temperature against a standard `-0.65 °C / 100 m` elevation baseline fitted to the current network median reference, outputting `temp_anomaly_c` to highlight valley cold-air pools, winter inversions, and Foehn events.
5. **Geometry simplification:** runs `shapely.simplify(tolerance=200, preserve_topology=True)` on BLN polygons and writes `public/data/bln-simplified.geojson` (`173 KB`, well under the **`400 KB`** target).
6. **Regional KPIs:** computes national and Romandy/Neuchâtel aggregates into `public/data/regional-kpis.json` with `generated_at_utc`.

### 5.3 Output Contracts (`public/data/`)

```ts
export interface EnrichedStationProperties {
  station_id: string;
  station_name: string;
  source: 'meteoswiss' | 'bafu';
  altitude_m: number | null;
  reference_ts: string; // ISO-8601 UTC
  temp_c: number | null;
  solar_wm2: number | null;
  precip_mm: number | null;
  water_temp_c: number | null;
  temp_anomaly_c: number | null; // vs -0.65 C / 100 m baseline
  in_bln_zone: boolean;
  nearest_bln_name: string | null;
  distance_to_bln_m: number;
}

export interface RegionalKpis {
  generated_at_utc: string;
  crs: 'EPSG:2056';
  national: {
    meteo_station_count: number;
    hydro_station_count: number;
    stations_in_bln_count: number;
    temp_mean_c: number | null;
    temp_min_c: number | null;
    temp_max_c: number | null;
    water_temp_mean_c: number | null;
  };
  neuchatel_region: {
    nearest_station_id: string;
    temp_c: number | null;
    solar_wm2: number | null;
    precip_mm: number | null;
    temp_anomaly_c: number | null;
    distance_to_bln_m: number | null;
  };
}
```

---

## 6. Architecture Decision Records (ADRs)

### ADR-001: Native `EPSG:2056 (LV95)` + `swisstopo` WMTS over `EPSG:3857` / OSM
- **Status:** Accepted (`2026-12-20`)
- **Context:** Swiss federal and cantonal GIS agencies (swisstopo, BAFU, BFE, SITN) publish authoritative layers, TileMatrixSets, and distance-accurate vector datasets in CH1903+ / LV95 (`EPSG:2056`). Web Mercator (`EPSG:3857`) introduces scale distortion and requires client-side raster reprojection when overlaying Swiss WMTS tiles.
- **Decision:** Register `EPSG:2056` via `proj4` with the exact `2056_28` resolution ladder and origin `[2420000, 1350000]`. Consume `swisstopo` WMTS and `data.geo.admin.ch` GeoJSON natively in meters.
- **Alternatives Considered:** `EPSG:3857` with OpenStreetMap / Mapbox tiles; rejected due to distortion, mismatch with `geo.admin.ch` / `SITN` layers, and non-metric spatial operations.
- **Consequences / Trade-offs:** Higher initial CRS setup complexity (`proj4` + explicit `WMTS` `TileGrid`) and manual axis-order handling on `SearchServer`, rewarded by pixel-sharp Swiss cartography and true metric geometry calculations.

### ADR-002: Imperative `OpenLayers` Engine Synced via Angular 22 `Signals`
- **Status:** Accepted (`2026-12-20`)
- **Context:** OpenLayers manages mutable WebGL/Canvas DOM state imperatively, whereas Angular 22 defaults to zoneless, fine-grained reactivity via Signals.
- **Decision:** Encapsulate `ol.Map` inside `MapCanvasComponent` / `MapEngineService` and drive updates through scoped `effect()` calls reading a root `EcoMapStore` built solely with `signal()` and `computed()`.
- **Alternatives Considered:** Third-party Angular-OL wrapper libraries (lag behind Angular 22 / OL releases, leaky abstractions) and NgRx (unnecessary boilerplate for single-page map state with zero multi-slice server entities).
- **Consequences / Trade-offs:** Full control over OpenLayers lifecycle, deterministic cleanup via `DestroyRef`, and zero third-party wrapper lock-in; developers must be disciplined about keeping OL object references out of template state.

### ADR-003: Hybrid Live Fetch + Scheduled Python Batch Pipeline (GitHub Actions)
- **Status:** Accepted (`2026-12-20`)
- **Context:** Reviewers and recruiters opening a portfolio app leave within seconds if a free-tier backend sleeps (30–50 s cold start). Yet real environmental GIS workflows benefit from Python spatial analytics (`GeoPandas`, `Shapely`) that cannot run cleanly in the browser.
- **Decision:** Fetch 10-min telemetry and WMTS/WMS directly from official CORS-open Swiss endpoints in the browser for freshness, while running a scheduled GitHub Actions Python pipeline (every 6 hours) that performs spatial joins, simplification, and lapse-rate anomaly calculations and commits lightweight static outputs under `public/data/`.
- **Alternatives Considered:** Always-on FastAPI + PostGIS backend on Render/Fly; rejected for cold starts, recurring cost, and operational maintenance overhead disproportionate to a public read-only analytics app.
- **Consequences / Trade-offs:** Instant Vercel load times, `0 CHF` hosting, automatic snapshot fallback when live APIs hiccup, and reproducible Python spatial code in CI. Trade-off: BLN spatial enrichment lags up to 6 hours (live raw readings remain 10-minute fresh).

### ADR-004: Dual-Layer Testing (`Vitest 5` + `pytest` Synthetic Fixtures)
- **Status:** Accepted (`2026-12-20`)
- **Context:** Both frontend coordinate handling (`SearchServer` axis swap, schema parsing, signal store state) and Python spatial transformations (`sjoin_nearest`, lapse-rate math, simplification) fail silently when misconfigured.
- **Decision:** Use Angular 22's native `Vitest 5` test runner for TypeScript unit/store/adapter tests and `pytest` with deterministic synthetic `EPSG:2056` fixtures (zero external network calls) for the Python pipeline.
- **Alternatives Considered:** Live-API integration tests in CI (flaky due to external network/10-min feed drift); skipping Python tests (unacceptable for spatial accuracy).
- **Consequences / Trade-offs:** Fast, deterministic CI runs. Live endpoint contract changes are monitored via the scheduled Actions run rather than blocking PR unit tests.

### ADR-005: Lightweight Typed Signal Dictionary (`FR` / `EN`)
- **Status:** Accepted (`2026-12-20`)
- **Context:** Swiss Romandy and international engineering teams expect instant bilingual switching between French and English without page reloads.
- **Decision:** Implement a small, strictly typed `FR` / `EN` dictionary backed by an Angular `signal<'fr' | 'en'>()` that also forwards `lang` to `api3.geo.admin.ch` and `data.geo.admin.ch` endpoints.
- **Alternatives Considered:** `@angular/localize` (forces separate build artifacts and full reload to switch languages) and heavy runtime libraries like `ngx-translate` (extra dependency for ~100 UI keys).
- **Consequences / Trade-offs:** Instant language toggle, compile-time verification of missing keys, and minimal bundle impact. Only scale to a dedicated i18n framework if copy grows significantly beyond V1 scope.

### ADR-006: Security & Resilience Controls
- **Status:** Accepted (`2026-12-20`)
- **Context:** External public GeoJSON feeds carry untrusted HTML inside `properties.description` and inconsistent MIME types (`binary/octet-stream`), and public endpoints can temporarily throttle or return `403`/`5xx`.
- **Decision:**
  1. Never render external strings with `[innerHTML]` or `bypassSecurityTrustHtml`.
  2. Fetch `data.geo.admin.ch` telemetry as text, `JSON.parse`, and validate required properties via typed guards before pushing features to OpenLayers.
  3. On live fetch failure/timeout, degrade gracefully to committed `public/data/enriched-stations.geojson` and display a clear `live` vs `snapshot` badge with UTC timestamp.
  4. Exclude HTTP `403` feeds (`ch.bafu.nabelstationen`) and store zero secrets in the repository.
- **Alternatives Considered:** Blindly binding upstream HTML popups or failing with an empty map on transient errors.
- **Consequences / Trade-offs:** Small amount of explicit parsing/guard code prevents XSS vectors and guarantees a working map even if an upstream endpoint degrades.

---

## 7. Milestones & Definition of Done (V1 Release Gate)

| Milestone | Scope | Verification Gate |
| :--- | :--- | :--- |
| **M1 — LV95 Core Map** | Install `ol`, `proj4`, `@types/proj4`; configure `EPSG:2056` + `2056_28` `TileGrid`; 3 `swisstopo` basemaps; Neuchâtel/Romandy/CH presets; throttled LV95 + WGS84 cursor coords. | `ng build` passes; basemaps align sharply in Neuchâtel; unit test covers `EPSG:2056` transform. |
| **M2 — Search, Layers & Identify** | `SearchServer` autocomplete (handling `attrs.y` / `attrs.x` swap); thematic WMTS/SITN WMS toggles + opacity sliders; click `Identify` drawer (BFE roof solar + BAFU). | Unit test asserts axis swap; clicking a Neuchâtel building displays typed solar metrics (`kWh/yr`, tilt, azimuth). |
| **M3 — Live Telemetry & Python Pipeline** | Live 10-min MeteoSwiss + BAFU vector layers + snapshot fallback; `pipeline/` (`fetch`, `spatial`, `metrics`, `cli`) + `public/data/` outputs + `.github/workflows/update-geodata.yml`. | `pytest` passes offline with synthetic LV95 fixtures; `bln-simplified.geojson < 400 KB`; UI shows `live`/`snapshot` timestamp. |
| **M4 — Bilingual Polish & Release** | Instant `FR`/`EN` switch; responsive desktop/mobile layout; keyboard-accessible controls; full `Vitest` suite; public English `README.md` with screenshots; Vercel deployment. | Zero `[innerHTML]` sinks; `ng build` within `500 kB` warning / `1 MB` error budget; all CI checks green; live Vercel URL loads instantly. |
