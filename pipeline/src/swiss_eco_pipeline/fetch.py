"""HTTP fetchers for official Swiss open-data feeds (data.geo.admin.ch)."""

from __future__ import annotations

import io
import json
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import geopandas as gpd
import requests

TEMP_URL = (
    "https://data.geo.admin.ch/ch.meteoschweiz.messwerte-lufttemperatur-10min/"
    "ch.meteoschweiz.messwerte-lufttemperatur-10min_en.json"
)
RADIATION_URL = (
    "https://data.geo.admin.ch/ch.meteoschweiz.messwerte-globalstrahlung-10min/"
    "ch.meteoschweiz.messwerte-globalstrahlung-10min_en.json"
)
PRECIP_URL = (
    "https://data.geo.admin.ch/ch.meteoschweiz.messwerte-niederschlag-10min/"
    "ch.meteoschweiz.messwerte-niederschlag-10min_en.json"
)
WIND_URL = (
    "https://data.geo.admin.ch/ch.meteoschweiz.messwerte-windgeschwindigkeit-kmh-10min/"
    "ch.meteoschweiz.messwerte-windgeschwindigkeit-kmh-10min_en.json"
)
HUMIDITY_URL = (
    "https://data.geo.admin.ch/ch.meteoschweiz.messwerte-luftfeuchtigkeit-10min/"
    "ch.meteoschweiz.messwerte-luftfeuchtigkeit-10min_en.json"
)
HYDRO_URL = (
    "https://data.geo.admin.ch/ch.bafu.hydroweb-messstationen_temperatur/"
    "ch.bafu.hydroweb-messstationen_temperatur_en.json"
)
BLN_SHP_ZIP_URL = (
    "https://data.geo.admin.ch/ch.bafu.bundesinventare-bln/"
    "bundesinventare-bln/bundesinventare-bln_2056.shp.zip"
)

USER_AGENT = "SwissEcoLivePipeline/0.1 (+https://github.com/dann95moz/swiss-eco-live)"


def fetch_geojson(url: str, timeout: int = 20) -> dict[str, Any]:
    """Fetch a GeoJSON object safely even when S3 serves binary/octet-stream."""
    response = requests.get(url, timeout=timeout, headers={"User-Agent": USER_AGENT})
    response.raise_for_status()
    payload = json.loads(response.content.decode("utf-8"))
    if not isinstance(payload, dict) or payload.get("type") != "FeatureCollection":
        raise ValueError(f"Expected GeoJSON FeatureCollection from {url}")
    return payload


def fetch_bln_geodataframe(url: str = BLN_SHP_ZIP_URL, timeout: int = 30) -> gpd.GeoDataFrame:
    """Download the official BAFU BLN shapefile ZIP and return an EPSG:2056 GeoDataFrame."""
    response = requests.get(url, timeout=timeout, headers={"User-Agent": USER_AGENT})
    response.raise_for_status()

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_path = Path(tmp_dir)
        with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
            archive.extractall(tmp_path)

        shp_files = sorted(tmp_path.rglob("*.shp"))
        if not shp_files:
            raise FileNotFoundError(f"No .shp file found inside archive from {url}")

        gdf = gpd.read_file(shp_files[0])

    if gdf.crs is None:
        gdf = gdf.set_crs("EPSG:2056")
    elif str(gdf.crs).upper() != "EPSG:2056":
        gdf = gdf.to_crs("EPSG:2056")
    return gdf
