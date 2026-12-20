import {
  formatLv95,
  formatWgs84,
  LV95_CODE,
  LV95_EXTENT,
  LV95_MATRIX_IDS,
  LV95_RESOLUTIONS,
  lv95ToWgs84,
  registerLv95Projection,
  wgs84ToLv95,
} from './lv95-projection';

describe('lv95-projection', () => {
  it('registers EPSG:2056 with exact Swiss LV95 extent and 29 WMTS resolutions', () => {
    const projection = registerLv95Projection();
    expect(projection.getCode()).toBe(LV95_CODE);
    expect(projection.getExtent()).toEqual([...LV95_EXTENT]);
    expect(LV95_RESOLUTIONS).toHaveLength(29);
    expect(LV95_MATRIX_IDS).toHaveLength(29);
    expect(LV95_MATRIX_IDS[0]).toBe('0');
    expect(LV95_MATRIX_IDS[28]).toBe('28');
  });

  it('transforms Neuchâtel LV95 coordinates accurately to WGS84 and back (< 1 m)', () => {
    const neuchatelLv95: [number, number] = [2561500, 1204600];
    const [lon, lat] = lv95ToWgs84(neuchatelLv95);

    expect(lon).toBeGreaterThan(6.92);
    expect(lon).toBeLessThan(6.95);
    expect(lat).toBeGreaterThan(46.98);
    expect(lat).toBeLessThan(47.01);

    const [roundTripE, roundTripN] = wgs84ToLv95([lon, lat]);
    expect(Math.abs(roundTripE - neuchatelLv95[0])).toBeLessThan(1);
    expect(Math.abs(roundTripN - neuchatelLv95[1])).toBeLessThan(1);
  });

  it('formats LV95 and WGS84 coordinates cleanly for display', () => {
    expect(formatLv95(2561500.4, 1204600.6)).toBe("2'561'500 E, 1'204'601 N");
    expect(formatWgs84(6.93104, 46.99201)).toBe('46.9920° N, 6.9310° E');
  });
});
