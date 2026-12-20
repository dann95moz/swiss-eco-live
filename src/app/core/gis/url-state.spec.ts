import { parseUrlState, serializeUrlState } from './url-state';

describe('url-state', () => {
  it('round-trips valid LV95 view, basemap, metric, locale, and active overlays', () => {
    const query = serializeUrlState({
      center: [2561500.4, 1204600.2],
      zoom: 19.53,
      basemap: 'swissimage',
      metric: 'anomaly',
      lang: 'fr',
      layers: ['bfe-solar', 'bafu-bln'],
    });

    expect(query).toBe(
      'e=2561500&n=1204600&z=19.5&basemap=swissimage&metric=anomaly&lang=fr&layers=bfe-solar%2Cbafu-bln',
    );

    const parsed = parseUrlState(`?${query}`);
    expect(parsed).toEqual({
      center: [2561500, 1204600],
      zoom: 19.5,
      basemap: 'swissimage',
      metric: 'anomaly',
      lang: 'fr',
      layers: ['bfe-solar', 'bafu-bln'],
    });
  });

  it('rejects out-of-bounds LV95 coordinates, invalid enums, and preserves empty layers list', () => {
    const parsed = parseUrlState(
      '?e=100&n=200&z=99&basemap=invalid&metric=nope&lang=de&layers=',
    );
    expect(parsed).toEqual({ layers: [] });
  });
});
