# SwissEcoLive

[![CI](https://github.com/dann95moz/swiss-eco-live/actions/workflows/ci.yml/badge.svg)](https://github.com/dann95moz/swiss-eco-live/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/demo-vercel-0f5132)](https://swiss-eco-live.vercel.app)
[![Angular 22](https://img.shields.io/badge/Angular-22-dd0031)](https://angular.dev)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776ab)](https://www.python.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

![SwissEcoLive Preview](./public/og-preview.png)

Interactive Swiss environmental WebGIS built with **Angular 22** (standalone components, zoneless change detection, Signals), **OpenLayers 10** rendered natively in **EPSG:2056 (CH1903+ / LV95)**, and a **Python** geospatial pipeline powered by `GeoPandas` and `Shapely`.

- **Live Demo:** https://swiss-eco-live.vercel.app
- **Architecture & ADRs:** [ARCHITECTURE.md](./ARCHITECTURE.md)

## Highlights

- **Native Swiss Projection (`EPSG:2056` / LV95):** Configures `proj4` + `WMTS` tile grids directly against `wmts.geo.admin.ch` (`pixelkarte-grau`, `pixelkarte-farbe`, `swissimage`) with synchronized LV95 + WGS84 cursor readouts and `Neuchâtel` / `Romandy` / `Switzerland` viewport presets.
- **Federal & Cantonal Spatial Layers:**
  - `BFE` Roof Solar Potential (`ch.bfe.solarenergie-eignung-daecher`)
  - `BAFU` Federal Inventory of Landscapes & Natural Monuments (`BLN / IFP`)
  - `BAFU` Swiss Parks & Forest Reserves
  - `SITN Neuchâtel` Cantonal Reserves & Biotopes (`ImageWMS 1.3.0`, bounded to Canton NE extent)
- **Live Telemetry + Dynamic Cartographic Legend:** Fetches 10-minute **MeteoSwiss** observations directly from `data.geo.admin.ch` (filtering `99999.0` offline sensor sentinels and enforcing physical bounds) with automatic fallback to pre-enriched snapshot GeoJSON artifacts, **BAFU** hydro station metadata, and a synchronized bilingual color legend highlighting BLN-zone stations.
- **Shareable URL Permalinks:** Viewport coordinates, zoom level, basemap, telemetry metric, active layers, and language (`?e=&n=&z=&basemap=&metric=&lang=&layers=`) sync directly with the browser URL for reproducible sharing.
- **Python Geospatial Pipeline & CI Automation:**
  - Spatial join in `EPSG:2056` (`sjoin_nearest`) computing each station's `in_bln_zone` flag, nearest BLN landscape, and distance (`m`).
  - Elevation lapse-rate thermal anomaly (`-0.65 °C / 100 m`), dew point, and fog-risk heuristics.
  - Scheduled via GitHub Actions every 6 hours (`.github/workflows/update-geodata.yml`).
  - Continuous integration (`.github/workflows/ci.yml`) enforces **ESLint**, **Ruff**, **Vitest**, **Playwright E2E** (desktop, mobile `390×844`/`360×640`, landscape `844×390`, WCAG keyboard, permalinks), **pytest**, and production bundle budgets.
- **Safe Federal Search & Identify:** Handles `api3.geo.admin.ch` `SearchServer` axis swapping (`[attrs.y, attrs.x]` in LV95) and typed `Identify` parsing with strict HTML stripping and `https://` URL validation (no `[innerHTML]`).
- **Performance & Accessibility:**
  - Zero-OpenLayers GIS catalog (`gis-catalog.ts`) paired with Angular `@defer (on immediate)` so OpenLayers + `proj4` load in a deferred lazy chunk and the initial shell stays well below the `500 kB` budget.
  - Instant bilingual **`FR / EN`** toggle updating UI labels, ARIA descriptions, locale number formatting, and `geo.admin.ch` Identify responses.
  - Keyboard-navigable toolbar (`focusgroup="toolbar wrap"` with roving-tabindex fallback), screen-reader status announcements, and reduced-motion/forced-colors support.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Angular 22, TypeScript 6, Standalone Components, Signals, SCSS |
| Mapping / GIS | OpenLayers 10, `proj4`, swisstopo WMTS, SITN Neuchâtel WMS |
| Data Pipeline | Python 3.12, `GeoPandas`, `Shapely`, `Pyogrio`, `pytest` |
| Quality / CI | ESLint (`angular-eslint`), Ruff, Vitest 5, Playwright E2E, pytest, GitHub Actions |
| Hosting | Vercel |

## Local Development

### Frontend

```bash
npm install
npm start                     # http://localhost:4200
npm run lint                  # ESLint (TS + Angular templates + a11y)
npx ng test --watch=false     # Unit & integration tests (Vitest)
npm run test:e2e              # End-to-end tests (Playwright Chromium)
npx ng build                  # Production build -> dist/swiss-eco-live/browser
```

### Python Geospatial Pipeline

```bash
python3.12 -m venv pipeline/.venv
source pipeline/.venv/bin/activate
pip install -e "pipeline[dev]"
ruff check pipeline
pytest pipeline/tests -v
swiss-eco-pipeline --out public/data
```

## Open-Data Attribution

All geospatial and environmental datasets are publicly provided under Swiss Open Government Data terms:

- [swisstopo](https://www.swisstopo.admin.ch/) & [geo.admin.ch](https://www.geo.admin.ch/) — WMTS basemaps, SearchServer, MapServer Identify
- [MeteoSwiss](https://www.meteoswiss.admin.ch/) — 10-minute automatic monitoring network (STN)
- [BAFU / OFEV](https://www.bafu.admin.ch/) — BLN landscapes, Swiss Parks, Forest Reserves, hydro stations
- [BFE / OFEN](https://www.bfe.admin.ch/) — Rooftop solar potential (`sonnendach.ch`)
- [SITN Neuchâtel](https://sitn.ne.ch/) — Cantonal nature reserves & biotopes WMS

## License

[MIT](./LICENSE) © 2026 Daniel Corredor Acosta
