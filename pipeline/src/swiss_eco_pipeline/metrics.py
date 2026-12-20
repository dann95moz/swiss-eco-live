"""Pure meteorological metrics, feed fusion, and KPI aggregation in EPSG:2056."""

from __future__ import annotations

import math
from typing import Any

import geopandas as gpd
from shapely.geometry import Point

LV95_CRS = "EPSG:2056"
NEUCHATEL_CENTER_LV95 = (2561500.0, 1204600.0)
MAGNUS_A = 17.625
MAGNUS_B = 243.04


def _to_float(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    item = getattr(value, "item", None)
    if callable(item):
        try:
            value = item()
        except (TypeError, ValueError):
            return None
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value) if math.isfinite(value) else None
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return None
        try:
            parsed = float(stripped)
            return parsed if math.isfinite(parsed) else None
        except ValueError:
            return None
    return None


def _sanitize_reading(value: Any, min_val: float, max_val: float) -> float | None:
    parsed = _to_float(value)
    if parsed is None or abs(parsed) >= 9990.0:
        return None
    if parsed < min_val or parsed > max_val:
        return None
    return parsed


def _to_int(value: Any) -> int | None:
    parsed = _to_float(value)
    return int(round(parsed)) if parsed is not None else None


def _round_or_none(value: float | None, digits: int = 1) -> float | None:
    if value is None or not math.isfinite(value):
        return None
    return round(float(value), digits)


def compute_dew_point_c(temp_c: float | None, humidity_pct: float | None) -> float | None:
    """Compute dew point (°C) using the Magnus-Tetens approximation."""
    if temp_c is None or humidity_pct is None or humidity_pct <= 0:
        return None
    rh = min(100.0, max(0.1, humidity_pct))
    alpha = math.log(rh / 100.0) + (MAGNUS_A * temp_c) / (MAGNUS_B + temp_c)
    dew_point = (MAGNUS_B * alpha) / (MAGNUS_A - alpha)
    return round(dew_point, 1)


def compute_fog_risk(temp_c: float | None, dew_point_c: float | None) -> bool:
    """Return True when the temperature-dewpoint spread is <= 2.0 °C."""
    if temp_c is None or dew_point_c is None:
        return False
    return (temp_c - dew_point_c) <= 2.0


def _index_scalar_feed(fc: dict[str, Any]) -> dict[str, dict[str, Any]]:
    indexed: dict[str, dict[str, Any]] = {}
    for feature in fc.get("features", []):
        if not isinstance(feature, dict):
            continue
        station_id = str(feature.get("id", "")).strip()
        if not station_id:
            continue
        props = feature.get("properties") or {}
        geom = feature.get("geometry") or {}
        coords = geom.get("coordinates")
        if (
            geom.get("type") != "Point"
            or not isinstance(coords, list)
            or len(coords) < 2
        ):
            continue
        easting = _to_float(coords[0])
        northing = _to_float(coords[1])
        if easting is None or northing is None:
            continue

        indexed[station_id] = {
            "station_id": station_id,
            "station_name": str(props.get("station_name") or station_id).strip(),
            "altitude_m": _to_float(props.get("altitude")),
            "reference_ts": str(props.get("reference_ts") or "").strip() or None,
            "value": _to_float(props.get("value")),
            "easting": easting,
            "northing": northing,
        }
    return indexed


def merge_telemetry_feeds(
    temp_fc: dict[str, Any],
    radiation_fc: dict[str, Any],
    precip_fc: dict[str, Any],
    wind_fc: dict[str, Any],
    humidity_fc: dict[str, Any],
    hydro_fc: dict[str, Any],
) -> gpd.GeoDataFrame:
    """Merge 5 MeteoSwiss 10-min feeds and BAFU hydro stations into an EPSG:2056 GeoDataFrame."""
    temp_map = _index_scalar_feed(temp_fc)
    rad_map = _index_scalar_feed(radiation_fc)
    precip_map = _index_scalar_feed(precip_fc)
    wind_map = _index_scalar_feed(wind_fc)
    hum_map = _index_scalar_feed(humidity_fc)

    meteo_ids = sorted(
        set(temp_map) | set(rad_map) | set(precip_map) | set(wind_map) | set(hum_map)
    )

    rows: list[dict[str, Any]] = []
    for station_id in meteo_ids:
        base = (
            temp_map.get(station_id)
            or hum_map.get(station_id)
            or wind_map.get(station_id)
            or rad_map.get(station_id)
            or precip_map.get(station_id)
        )
        if base is None:
            continue

        temp_c = (
            _sanitize_reading(temp_map[station_id]["value"], -60.0, 60.0)
            if station_id in temp_map
            else None
        )
        solar_wm2 = (
            _sanitize_reading(rad_map[station_id]["value"], 0.0, 2000.0)
            if station_id in rad_map
            else None
        )
        precip_mm = (
            _sanitize_reading(precip_map[station_id]["value"], 0.0, 500.0)
            if station_id in precip_map
            else None
        )
        wind_kmh = (
            _sanitize_reading(wind_map[station_id]["value"], 0.0, 400.0)
            if station_id in wind_map
            else None
        )
        humidity_pct = (
            _sanitize_reading(hum_map[station_id]["value"], 0.0, 100.0)
            if station_id in hum_map
            else None
        )
        dew_point_c = compute_dew_point_c(temp_c, humidity_pct)
        fog_risk = compute_fog_risk(temp_c, dew_point_c)

        timestamps = [
            m[station_id]["reference_ts"]
            for m in (temp_map, rad_map, precip_map, wind_map, hum_map)
            if station_id in m and m[station_id]["reference_ts"]
        ]
        reference_ts = max(timestamps) if timestamps else None

        rows.append(
            {
                "station_id": station_id,
                "station_name": base["station_name"],
                "source": "meteoswiss",
                "altitude_m": _round_or_none(base["altitude_m"], 1),
                "reference_ts": reference_ts,
                "temp_c": _round_or_none(temp_c, 1),
                "solar_wm2": _round_or_none(solar_wm2, 1),
                "precip_mm": _round_or_none(precip_mm, 1),
                "wind_kmh": _round_or_none(wind_kmh, 1),
                "humidity_pct": _round_or_none(humidity_pct, 1),
                "dew_point_c": dew_point_c,
                "fog_risk": fog_risk,
                "temp_anomaly_c": None,
                "water_body_type": None,
                "hydro_quant_class": None,
                "hydro_url": None,
                "geometry": Point(round(base["easting"], 1), round(base["northing"], 1)),
            }
        )

    for feature in hydro_fc.get("features", []):
        if not isinstance(feature, dict):
            continue
        station_id = str(feature.get("id", "")).strip()
        props = feature.get("properties") or {}
        geom = feature.get("geometry") or {}
        coords = geom.get("coordinates")
        if (
            not station_id
            or geom.get("type") != "Point"
            or not isinstance(coords, list)
            or len(coords) < 2
        ):
            continue
        easting = _to_float(coords[0])
        northing = _to_float(coords[1])
        if easting is None or northing is None:
            continue

        hydro_url = (
            f"https://www.hydrodaten.admin.ch/en/{station_id}.html"
            if station_id.isdigit()
            else None
        )
        rows.append(
            {
                "station_id": station_id,
                "station_name": str(props.get("name") or f"Station {station_id}").strip(),
                "source": "bafu",
                "altitude_m": None,
                "reference_ts": None,
                "temp_c": None,
                "solar_wm2": None,
                "precip_mm": None,
                "wind_kmh": None,
                "humidity_pct": None,
                "dew_point_c": None,
                "fog_risk": False,
                "temp_anomaly_c": None,
                "water_body_type": str(props.get("w-typ")).strip()
                if props.get("w-typ")
                else None,
                "hydro_quant_class": _to_int(props.get("quant-class")),
                "hydro_url": hydro_url,
                "geometry": Point(round(easting, 1), round(northing, 1)),
            }
        )

    return gpd.GeoDataFrame(rows, geometry="geometry", crs=LV95_CRS)


def compute_lapse_rate_anomalies(
    gdf: gpd.GeoDataFrame,
    lapse_rate_c_per_100m: float = -0.65,
) -> gpd.GeoDataFrame:
    """Estimate temperature anomaly vs. a median-anchored elevation lapse-rate baseline."""
    result = gdf.copy()
    valid_mask = (
        (result["source"] == "meteoswiss")
        & result["temp_c"].notna()
        & result["altitude_m"].notna()
    )
    if not valid_mask.any():
        result["temp_anomaly_c"] = None
        return result

    valid = result.loc[valid_mask]
    t0_series = valid["temp_c"].astype(float) - (
        valid["altitude_m"].astype(float) / 100.0
    ) * lapse_rate_c_per_100m
    t0_ref = float(t0_series.median())

    anomalies = (
        valid["temp_c"].astype(float)
        - (t0_ref + (valid["altitude_m"].astype(float) / 100.0) * lapse_rate_c_per_100m)
    ).round(2)
    result.loc[valid_mask, "temp_anomaly_c"] = anomalies
    return result


def build_regional_kpis(
    enriched_gdf: gpd.GeoDataFrame,
    generated_at_utc: str,
) -> dict[str, Any]:
    """Build national and Neuchâtel regional KPI summary JSON."""
    meteo = enriched_gdf[enriched_gdf["source"] == "meteoswiss"]
    hydro = enriched_gdf[enriched_gdf["source"] == "bafu"]

    temps = meteo["temp_c"].dropna().astype(float)
    winds = meteo["wind_kmh"].dropna().astype(float)
    rads = meteo["solar_wm2"].dropna().astype(float)
    precip = meteo["precip_mm"].dropna().astype(float)

    in_bln_count = (
        int(enriched_gdf["in_bln_zone"].fillna(False).astype(bool).sum())
        if "in_bln_zone" in enriched_gdf.columns
        else 0
    )
    fog_count = int(meteo["fog_risk"].fillna(False).astype(bool).sum())
    wet_count = int((precip > 0).sum()) if len(precip) else 0

    neu_row = None
    neu_exact = meteo[meteo["station_id"] == "NEU"]
    if not neu_exact.empty:
        neu_row = neu_exact.iloc[0]
    elif not meteo.empty:
        target = Point(*NEUCHATEL_CENTER_LV95)
        distances = meteo.geometry.distance(target)
        neu_row = meteo.loc[distances.idxmin()]

    def _row_float(col: str, digits: int = 1) -> float | None:
        if neu_row is None or col not in neu_row.index:
            return None
        return _round_or_none(_to_float(neu_row[col]), digits)

    neuchatel_region: dict[str, Any] = {
        "nearest_station_id": str(neu_row["station_id"]) if neu_row is not None else None,
        "station_name": str(neu_row["station_name"]) if neu_row is not None else None,
        "temp_c": _row_float("temp_c", 1),
        "solar_wm2": _row_float("solar_wm2", 1),
        "precip_mm": _row_float("precip_mm", 1),
        "wind_kmh": _row_float("wind_kmh", 1),
        "humidity_pct": _row_float("humidity_pct", 1),
        "dew_point_c": _row_float("dew_point_c", 1),
        "fog_risk": bool(neu_row["fog_risk"]) if neu_row is not None else False,
        "temp_anomaly_c": _row_float("temp_anomaly_c", 2),
        "distance_to_bln_m": (
            _to_int(neu_row["distance_to_bln_m"])
            if neu_row is not None and "distance_to_bln_m" in neu_row.index
            else None
        ),
    }

    return {
        "generated_at_utc": generated_at_utc,
        "crs": LV95_CRS,
        "national": {
            "meteo_station_count": int(len(meteo)),
            "hydro_station_count": int(len(hydro)),
            "stations_in_bln_count": in_bln_count,
            "fog_risk_station_count": fog_count,
            "wet_station_count": wet_count,
            "temp_mean_c": _round_or_none(float(temps.mean()), 1) if len(temps) else None,
            "temp_min_c": _round_or_none(float(temps.min()), 1) if len(temps) else None,
            "temp_max_c": _round_or_none(float(temps.max()), 1) if len(temps) else None,
            "max_wind_kmh": _round_or_none(float(winds.max()), 1) if len(winds) else None,
            "max_solar_wm2": _round_or_none(float(rads.max()), 1) if len(rads) else None,
        },
        "neuchatel_region": neuchatel_region,
    }
