"""Offline deterministic pytest suite using synthetic EPSG:2056 fixtures."""

from __future__ import annotations

import geopandas as gpd
from shapely.geometry import Polygon

from swiss_eco_pipeline.metrics import (
    build_regional_kpis,
    compute_dew_point_c,
    compute_fog_risk,
    compute_lapse_rate_anomalies,
    merge_telemetry_feeds,
)
from swiss_eco_pipeline.spatial import enrich_stations_with_bln, simplify_bln_polygons


def _point_fc(items: list[tuple[str, str, float, float, float | None, str]]) -> dict:
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "id": sid,
                "geometry": {"type": "Point", "coordinates": [e, n]},
                "properties": {
                    "station_name": name,
                    "altitude": alt,
                    "value": value,
                    "reference_ts": "2026-12-20T12:00:00Z",
                },
            }
            for sid, name, e, n, value, alt in items
        ],
    }


def _sample_feeds() -> tuple[dict, dict, dict, dict, dict, dict]:
    temp_fc = _point_fc(
        [
            ("NEU", "Neuchâtel", 2563072.0, 1205552.0, 4.0, "486.0"),
            ("CHA", "Chasseral", 2571130.0, 1220360.0, -2.5, "1599.0"),
            ("INV", "Valley Cold Pool", 2560000.0, 1200000.0, -2.0, "500.0"),
        ]
    )
    rad_fc = _point_fc(
        [
            ("NEU", "Neuchâtel", 2563072.0, 1205552.0, 145.0, "486.0"),
        ]
    )
    precip_fc = _point_fc(
        [
            ("NEU", "Neuchâtel", 2563072.0, 1205552.0, 0.2, "486.0"),
        ]
    )
    wind_fc = _point_fc(
        [
            ("NEU", "Neuchâtel", 2563072.0, 1205552.0, 12.5, "486.0"),
        ]
    )
    hum_fc = _point_fc(
        [
            ("NEU", "Neuchâtel", 2563072.0, 1205552.0, 92.0, "486.0"),
            ("CHA", "Chasseral", 2571130.0, 1220360.0, 50.0, "1599.0"),
        ]
    )
    hydro_fc = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "id": "2135",
                "geometry": {"type": "Point", "coordinates": [2600710.0, 1198000.0]},
                "properties": {
                    "name": "Aare - Bern, Schönau (2135)",
                    "w-typ": "River",
                    "quant-class": 2,
                },
            }
        ],
    }
    return temp_fc, rad_fc, precip_fc, wind_fc, hum_fc, hydro_fc


def _sample_bln() -> gpd.GeoDataFrame:
    # Polygon centered around Chasseral synthetic point
    poly = Polygon(
        [
            (2570000.0, 1219000.0),
            (2572500.0, 1219000.0),
            (2572500.0, 1221500.0),
            (2570000.0, 1221500.0),
        ]
    )
    return gpd.GeoDataFrame(
        {
            "ObjNummer": ["1004"],
            "Name": ["Creux du Van et Chasseral"],
            "Shape_Area": [poly.area],
            "geometry": [poly],
        },
        geometry="geometry",
        crs="EPSG:2056",
    )


def test_dew_point_and_fog_risk() -> None:
    dp_humid = compute_dew_point_c(4.0, 95.0)
    assert dp_humid is not None
    assert 3.0 <= dp_humid <= 3.6
    assert compute_fog_risk(4.0, dp_humid) is True

    dp_dry = compute_dew_point_c(10.0, 40.0)
    assert dp_dry is not None
    assert compute_fog_risk(10.0, dp_dry) is False
    assert compute_dew_point_c(None, 80.0) is None


def test_merge_telemetry_feeds_and_hydro_url() -> None:
    merged = merge_telemetry_feeds(*_sample_feeds())
    assert len(merged) == 4
    assert str(merged.crs).upper() == "EPSG:2056"

    neu = merged.loc[merged["station_id"] == "NEU"].iloc[0]
    assert neu["source"] == "meteoswiss"
    assert neu["temp_c"] == 4.0
    assert neu["solar_wm2"] == 145.0
    assert neu["precip_mm"] == 0.2
    assert neu["wind_kmh"] == 12.5
    assert neu["humidity_pct"] == 92.0
    assert bool(neu["fog_risk"]) is True

    hydro = merged.loc[merged["station_id"] == "2135"].iloc[0]
    assert hydro["source"] == "bafu"
    assert hydro["water_body_type"] == "River"
    assert hydro["hydro_quant_class"] == 2
    assert hydro["hydro_url"] == "https://www.hydrodaten.admin.ch/en/2135.html"


def test_lapse_rate_anomaly_detects_cold_pool() -> None:
    merged = merge_telemetry_feeds(*_sample_feeds())
    with_anom = compute_lapse_rate_anomalies(merged)

    inv = with_anom.loc[with_anom["station_id"] == "INV"].iloc[0]
    neu = with_anom.loc[with_anom["station_id"] == "NEU"].iloc[0]
    assert inv["temp_anomaly_c"] < -4.0
    assert neu["temp_anomaly_c"] > inv["temp_anomaly_c"]


def test_spatial_join_bln_and_simplify() -> None:
    merged = merge_telemetry_feeds(*_sample_feeds())
    bln = _sample_bln()
    enriched = enrich_stations_with_bln(merged, bln)

    cha = enriched.loc[enriched["station_id"] == "CHA"].iloc[0]
    assert bool(cha["in_bln_zone"]) is True
    assert int(cha["distance_to_bln_m"]) == 0
    assert cha["nearest_bln_name"] == "Creux du Van et Chasseral"

    neu = enriched.loc[enriched["station_id"] == "NEU"].iloc[0]
    assert bool(neu["in_bln_zone"]) is False
    assert int(neu["distance_to_bln_m"]) > 10000

    simplified = simplify_bln_polygons(bln, tolerance_m=200.0)
    assert len(simplified) == 1
    assert list(simplified.columns) == ["bln_id", "name", "area_ha", "geometry"]
    assert simplified.iloc[0]["area_ha"] == 625.0


def test_build_regional_kpis() -> None:
    merged = compute_lapse_rate_anomalies(merge_telemetry_feeds(*_sample_feeds()))
    enriched = enrich_stations_with_bln(merged, _sample_bln())
    kpis = build_regional_kpis(enriched, "2026-12-20T12:00:00Z")

    assert kpis["crs"] == "EPSG:2056"
    assert kpis["national"]["meteo_station_count"] == 3
    assert kpis["national"]["hydro_station_count"] == 1
    assert kpis["national"]["stations_in_bln_count"] == 1
    assert kpis["national"]["wet_station_count"] == 1
    assert kpis["neuchatel_region"]["nearest_station_id"] == "NEU"
    assert kpis["neuchatel_region"]["temp_c"] == 4.0
    assert kpis["neuchatel_region"]["distance_to_bln_m"] is not None
    assert kpis["neuchatel_region"]["distance_to_bln_m"] > 10000


def test_filters_meteoswiss_sentinel_values() -> None:
    temp_fc, rad_fc, precip_fc, wind_fc, hum_fc, hydro_fc = _sample_feeds()
    temp_fc["features"].append(
        {
            "type": "Feature",
            "id": "TIT",
            "geometry": {"type": "Point", "coordinates": [2676100.0, 1180500.0]},
            "properties": {
                "station_name": "Titlis",
                "altitude": "3040.0",
                "value": 99999.0,
                "reference_ts": "2026-12-20T12:00:00Z",
            },
        }
    )
    hum_fc["features"].append(
        {
            "type": "Feature",
            "id": "TIT",
            "geometry": {"type": "Point", "coordinates": [2676100.0, 1180500.0]},
            "properties": {
                "station_name": "Titlis",
                "altitude": "3040.0",
                "value": 99999.0,
                "reference_ts": "2026-12-20T12:00:00Z",
            },
        }
    )
    merged = compute_lapse_rate_anomalies(
        merge_telemetry_feeds(temp_fc, rad_fc, precip_fc, wind_fc, hum_fc, hydro_fc)
    )
    tit = merged.loc[merged["station_id"] == "TIT"].iloc[0]
    assert tit["temp_c"] is None or str(tit["temp_c"]) == "nan"
    assert tit["humidity_pct"] is None or str(tit["humidity_pct"]) == "nan"
    kpis = build_regional_kpis(merged, "2026-12-20T12:00:00Z")
    assert kpis["national"]["temp_max_c"] == 4.0
