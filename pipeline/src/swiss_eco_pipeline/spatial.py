"""Spatial joins and topology-preserving simplification in EPSG:2056."""

from __future__ import annotations

import geopandas as gpd

LV95_CRS = "EPSG:2056"


def _ensure_lv95(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    if gdf.crs is None:
        return gdf.set_crs(LV95_CRS)
    if str(gdf.crs).upper() != LV95_CRS:
        return gdf.to_crs(LV95_CRS)
    return gdf


def enrich_stations_with_bln(
    stations_gdf: gpd.GeoDataFrame,
    bln_gdf: gpd.GeoDataFrame,
) -> gpd.GeoDataFrame:
    """Attach exact metric distance and nearest BAFU BLN landscape metadata."""
    stations = _ensure_lv95(stations_gdf).copy()
    bln = _ensure_lv95(bln_gdf).copy()

    if stations.empty or bln.empty:
        stations["in_bln_zone"] = False
        stations["nearest_bln_id"] = None
        stations["nearest_bln_name"] = None
        stations["distance_to_bln_m"] = None
        return stations

    bln_subset = bln[["ObjNummer", "Name", "geometry"]].rename(
        columns={"ObjNummer": "nearest_bln_id", "Name": "nearest_bln_name"}
    )

    joined = gpd.sjoin_nearest(
        stations,
        bln_subset,
        how="left",
        distance_col="distance_to_bln_m",
    )
    joined = joined.drop(columns=["index_right"], errors="ignore")
    joined = (
        joined.sort_values("distance_to_bln_m", kind="stable")
        .drop_duplicates(subset=["station_id"], keep="first")
        .sort_values(["source", "station_id"], kind="stable")
        .reset_index(drop=True)
    )

    joined["distance_to_bln_m"] = joined["distance_to_bln_m"].round().astype("Int64")
    joined["in_bln_zone"] = joined["distance_to_bln_m"].fillna(1) == 0
    joined["nearest_bln_id"] = joined["nearest_bln_id"].astype("string")
    joined["nearest_bln_name"] = joined["nearest_bln_name"].astype("string")
    return joined


def simplify_bln_polygons(
    bln_gdf: gpd.GeoDataFrame,
    tolerance_m: float = 200.0,
) -> gpd.GeoDataFrame:
    """Simplify BLN landscape polygons with preserved topology for lightweight web delivery."""
    bln = _ensure_lv95(bln_gdf).copy()
    if bln.empty:
        return gpd.GeoDataFrame(
            columns=["bln_id", "name", "area_ha", "geometry"],
            geometry="geometry",
            crs=LV95_CRS,
        )

    bln["geometry"] = bln.geometry.simplify(tolerance_m, preserve_topology=True)
    bln = bln[bln.geometry.notna() & ~bln.geometry.is_empty].copy()

    out = gpd.GeoDataFrame(
        {
            "bln_id": bln["ObjNummer"].astype(str),
            "name": bln["Name"].astype(str),
            "area_ha": (bln["Shape_Area"].astype(float) / 10_000.0).round(1),
            "geometry": bln.geometry,
        },
        geometry="geometry",
        crs=LV95_CRS,
    )
    return out.reset_index(drop=True)
