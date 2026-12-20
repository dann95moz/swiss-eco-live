"""CLI entrypoint for the SwissEcoLive geospatial ETL pipeline."""

from __future__ import annotations

import argparse
import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import geopandas as gpd

from .fetch import (
    BLN_SHP_ZIP_URL,
    HUMIDITY_URL,
    HYDRO_URL,
    PRECIP_URL,
    RADIATION_URL,
    TEMP_URL,
    WIND_URL,
    fetch_bln_geodataframe,
    fetch_geojson,
)
from .metrics import build_regional_kpis, compute_lapse_rate_anomalies, merge_telemetry_feeds
from .spatial import enrich_stations_with_bln, simplify_bln_polygons


def _round_coords(coords: Any, precision: int = 1) -> Any:
    if isinstance(coords, (list, tuple)):
        if coords and isinstance(coords[0], (int, float)):
            return [round(float(v), precision) for v in coords]
        return [_round_coords(item, precision) for item in coords]
    return coords


def _sanitize_value(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        if math.isnan(value) or math.isinf(value):
            return None
        return value
    # Handle pandas/numpy scalar types cleanly
    item = getattr(value, "item", None)
    if callable(item):
        return _sanitize_value(item())
    if str(value) == "<NA>":
        return None
    return value


def _write_clean_geojson(gdf: gpd.GeoDataFrame, path: Path, coord_precision: int = 0) -> None:
    payload = json.loads(gdf.to_json(na="null", drop_id=True))
    payload["crs"] = {"type": "name", "properties": {"name": "EPSG:2056"}}
    for feature in payload.get("features", []):
        geom = feature.get("geometry")
        if geom and "coordinates" in geom:
            geom["coordinates"] = _round_coords(geom["coordinates"], coord_precision)
        props = feature.get("properties") or {}
        feature["properties"] = {k: _sanitize_value(v) for k, v in props.items()}
    path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def run_pipeline(out_dir: Path, simplify_tolerance_m: float = 200.0) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    generated_at_utc = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    temp_fc = fetch_geojson(TEMP_URL)
    radiation_fc = fetch_geojson(RADIATION_URL)
    precip_fc = fetch_geojson(PRECIP_URL)
    wind_fc = fetch_geojson(WIND_URL)
    humidity_fc = fetch_geojson(HUMIDITY_URL)
    hydro_fc = fetch_geojson(HYDRO_URL)
    bln_gdf = fetch_bln_geodataframe(BLN_SHP_ZIP_URL)

    stations = merge_telemetry_feeds(
        temp_fc=temp_fc,
        radiation_fc=radiation_fc,
        precip_fc=precip_fc,
        wind_fc=wind_fc,
        humidity_fc=humidity_fc,
        hydro_fc=hydro_fc,
    )
    stations = compute_lapse_rate_anomalies(stations)
    enriched = enrich_stations_with_bln(stations, bln_gdf)
    bln_simplified = simplify_bln_polygons(bln_gdf, tolerance_m=simplify_tolerance_m)
    kpis = build_regional_kpis(enriched, generated_at_utc)

    _write_clean_geojson(enriched, out_dir / "enriched-stations.geojson", coord_precision=1)
    _write_clean_geojson(bln_simplified, out_dir / "bln-simplified.geojson", coord_precision=0)
    (out_dir / "regional-kpis.json").write_text(
        json.dumps(kpis, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build SwissEcoLive static geodata snapshots.")
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("public/data"),
        help="Output directory for enriched GeoJSON and KPI JSON files.",
    )
    parser.add_argument(
        "--simplify-m",
        type=float,
        default=200.0,
        help="Topology-preserving simplification tolerance (meters) for BLN polygons.",
    )
    args = parser.parse_args(argv)
    run_pipeline(out_dir=args.out, simplify_tolerance_m=args.simplify_m)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
