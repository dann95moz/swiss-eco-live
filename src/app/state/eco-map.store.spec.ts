import { EcoMapStore } from './eco-map.store';

describe('EcoMapStore', () => {
  it('initializes with gray swisstopo basemap and Neuchâtel preset', () => {
    const store = new EcoMapStore();
    expect(store.basemapId()).toBe('pixelkarte-grau');
    expect(store.activeBasemap().layerId).toBe('ch.swisstopo.pixelkarte-grau');
    expect(store.activePreset()).toBe('neuchatel');
    expect(store.presetRequest().seq).toBe(0);
    expect(store.formattedLv95()).toBe('—');
    expect(store.formattedWgs84()).toBe('—');
  });

  it('updates basemap and announces change for screen readers', () => {
    const store = new EcoMapStore();
    store.setBasemap('swissimage');
    expect(store.basemapId()).toBe('swissimage');
    expect(store.activeBasemap().label).toBe('Aerial');
    expect(store.statusAnnouncement()).toBe('Basemap set to Aerial');

    store.setBasemap('swissimage');
    expect(store.statusAnnouncement()).toBe('Basemap set to Aerial');
  });

  it('increments presetRequest seq even when re-selecting the active preset', () => {
    const store = new EcoMapStore();
    store.flyToPreset('neuchatel');
    expect(store.presetRequest().seq).toBe(1);
    expect(store.statusAnnouncement()).toBe('Centered on Neuchâtel');

    store.flyToPreset('neuchatel');
    expect(store.presetRequest().seq).toBe(2);

    store.flyToPreset('romandy');
    expect(store.activePreset()).toBe('romandy');
    expect(store.presetRequest().seq).toBe(3);
    expect(store.statusAnnouncement()).toBe('Centered on Romandy');
  });

  it('formats live cursor coordinates when updated and resets on null', () => {
    const store = new EcoMapStore();
    store.updateCursorCoords({ e: 2561500, n: 1204600, lon: 6.931, lat: 46.992 });
    expect(store.formattedLv95()).toBe("2'561'500 E, 1'204'600 N");
    expect(store.formattedWgs84()).toBe('46.9920° N, 6.9310° E');

    store.updateCursorCoords(null);
    expect(store.formattedLv95()).toBe('—');
    expect(store.formattedWgs84()).toBe('—');
  });
});
