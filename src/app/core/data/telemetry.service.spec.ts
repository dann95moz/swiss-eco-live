import {
  computeDewPointC,
  computeFogRisk,
  mergeLiveReadings,
  parseEnrichedSnapshot,
  parseGeoJsonText,
  parseLiveScalarFeed,
} from './telemetry.service';

describe('telemetry parsers and live merger', () => {
  it('parses valid JSON text safely and returns null for malformed payloads', () => {
    expect(parseGeoJsonText('{"type":"FeatureCollection","features":[]}')).toEqual({
      type: 'FeatureCollection',
      features: [],
    });
    expect(parseGeoJsonText('{bad json')).toBeNull();
  });

  it('parses Python-enriched EPSG:2056 snapshot and guards hydro URLs', () => {
    const stations = parseEnrichedSnapshot({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [2563072, 1205552] },
          properties: {
            station_id: 'NEU',
            station_name: 'Neuchâtel',
            source: 'meteoswiss',
            altitude_m: 486,
            reference_ts: '2026-12-20T12:00:00Z',
            temp_c: 4.0,
            solar_wm2: 120,
            precip_mm: 0.0,
            wind_kmh: 9.0,
            humidity_pct: 90,
            dew_point_c: 2.5,
            fog_risk: true,
            temp_anomaly_c: -0.4,
            in_bln_zone: false,
            nearest_bln_id: '1004',
            nearest_bln_name: 'Creux du Van',
            distance_to_bln_m: 14200,
          },
        },
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [2600710, 1198000] },
          properties: {
            station_id: '2135',
            station_name: 'Aare - Bern',
            source: 'bafu',
            water_body_type: 'River',
            hydro_quant_class: 2,
            hydro_url: 'javascript:alert(1)',
            in_bln_zone: true,
            distance_to_bln_m: 0,
          },
        },
      ],
    });

    expect(stations).toHaveLength(2);
    expect(stations[0].stationId).toBe('NEU');
    expect(stations[0].distanceToBlnM).toBe(14200);
    expect(stations[1].hydroUrl).toBeNull();
    expect(stations[1].inBlnZone).toBe(true);
  });

  it('overlays live 10-min readings while preserving BLN spatial join and recomputing fog risk', () => {
    const snapshot = parseEnrichedSnapshot({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [2563072, 1205552] },
          properties: {
            station_id: 'NEU',
            station_name: 'Neuchâtel',
            source: 'meteoswiss',
            altitude_m: 486,
            reference_ts: '2026-12-20T12:00:00Z',
            temp_c: 4.0,
            humidity_pct: 95,
            dew_point_c: 3.3,
            fog_risk: true,
            in_bln_zone: false,
            nearest_bln_name: 'Creux du Van',
            distance_to_bln_m: 14200,
          },
        },
      ],
    });

    const liveTemp = parseLiveScalarFeed(
      {
        features: [
          {
            id: 'NEU',
            properties: { value: 9.5, reference_ts: '2026-12-20T17:20:00Z' },
          },
          {
            id: 'TIT',
            properties: { value: 99999.0, reference_ts: '2026-12-20T17:20:00Z' },
          },
        ],
      },
      [-60, 60],
    );
    expect(liveTemp.get('TIT')?.value).toBeNull();
    const liveHum = parseLiveScalarFeed({
      features: [
        {
          id: 'NEU',
          properties: { value: 45, reference_ts: '2026-12-20T17:20:00Z' },
        },
      ],
    });

    const merged = mergeLiveReadings(snapshot, { temp: liveTemp, humidity: liveHum });
    expect(merged.updatedCount).toBe(1);
    expect(merged.latestTs).toBe('2026-12-20T17:20:00Z');
    const neu = merged.stations[0];
    expect(neu.tempC).toBe(9.5);
    expect(neu.humidityPct).toBe(45);
    expect(neu.fogRisk).toBe(false);
    expect(neu.dewPointC).toBe(computeDewPointC(9.5, 45));
    expect(computeFogRisk(9.5, neu.dewPointC)).toBe(false);
    expect(neu.distanceToBlnM).toBe(14200);
    expect(neu.nearestBlnName).toBe('Creux du Van');
  });
});
