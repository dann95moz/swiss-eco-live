import { EcoMapStore } from './eco-map.store';

describe('EcoMapStore', () => {
  it('initializes with gray swisstopo basemap, Neuchâtel preset, and BFE Solar overlay active', () => {
    const store = new EcoMapStore();
    expect(store.basemapId()).toBe('pixelkarte-grau');
    expect(store.activeBasemap().layerId).toBe('ch.swisstopo.pixelkarte-grau');
    expect(store.activePreset()).toBe('neuchatel');
    expect(store.presetRequest().seq).toBe(0);
    expect(store.activeOverlayCount()).toBe(1);
    expect(store.activeQueryableLayerIds()).toEqual(['ch.bfe.solarenergie-eignung-daecher']);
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

  it('toggles overlays, excludes non-queryable SITN WMS from identify ids, and clamps opacity', () => {
    const store = new EcoMapStore();
    store.toggleOverlay('bafu-bln');
    store.toggleOverlay('sitn-reserves');
    expect(store.activeOverlayCount()).toBe(3);
    expect(store.activeQueryableLayerIds()).toEqual([
      'ch.bfe.solarenergie-eignung-daecher',
      'ch.bafu.bundesinventare-bln',
    ]);

    store.setOverlayOpacity('bfe-solar', 1.8);
    expect(store.overlayStates()['bfe-solar'].opacity).toBe(1);
    store.setOverlayOpacity('bfe-solar', 0.01);
    expect(store.overlayStates()['bfe-solar'].opacity).toBe(0.1);
  });

  it('focuses search suggestions with labeled pin, opens inspector, and clears cleanly', () => {
    const store = new EcoMapStore();
    store.focusSearchSuggestion({
      id: '10',
      label: 'Rue de l’Orée 54, 2000 Neuchâtel',
      detail: 'neuchatel',
      origin: 'address',
      coordLv95: [2561500, 1204600],
      zoom: 24,
    });
    expect(store.pinCoord()).toEqual([2561500, 1204600]);
    expect(store.pinLabel()).toBe('Rue de l’Orée 54, 2000 Neuchâtel');
    expect(store.inspectorHeading()).toBe('Rue de l’Orée 54, 2000 Neuchâtel');
    expect(store.inspectorOpen()).toBe(true);
    expect(store.identifyStatus()).toBe('loading');
    expect(store.searchFocusRequest()?.seq).toBe(1);

    store.completeIdentify([]);
    expect(store.identifyStatus()).toBe('empty');

    store.clearSearchPin();
    expect(store.pinCoord()).toBeNull();
    expect(store.pinLabel()).toBeNull();
    expect(store.inspectorOpen()).toBe(false);

    store.startIdentify({ e: 2561500, n: 1204600, lon: 6.931, lat: 46.992 });
    expect(store.inspectorOpen()).toBe(true);
    expect(store.inspectorHeading()).toBeNull();
    expect(store.identifyStatus()).toBe('loading');

    store.closeInspector();
    expect(store.inspectorOpen()).toBe(false);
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

  it('switches locale between en and fr and updates announcements and document lang', () => {
    const store = new EcoMapStore();
    expect(store.locale()).toBe('en');
    expect(store.t().layersTitle).toBe('Layers');

    store.setLocale('fr');
    expect(store.locale()).toBe('fr');
    expect(store.t().layersTitle).toBe('Couches');
    expect(store.t().overlays['bfe-solar']).toBe('Potentiel solaire toitures');
    expect(document.documentElement.lang).toBe('fr');
    expect(store.statusAnnouncement()).toBe('Langue changée en français');

    store.setBasemap('swissimage');
    expect(store.statusAnnouncement()).toBe('Fond de carte réglé sur Aérien');

    store.setLocale('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('hydrates locale, basemap, metric, overlays, center, and zoom from URL query', () => {
    const store = new EcoMapStore();
    store.hydrateFromUrl(
      '?e=2600000&n=1199000&z=18.5&basemap=pixelkarte-farbe&metric=wind&lang=fr&layers=bafu-bln,sitn-reserves',
    );
    expect(store.hydratedFromUrl()).toBe(true);
    expect(store.locale()).toBe('fr');
    expect(store.basemapId()).toBe('pixelkarte-farbe');
    expect(store.activeMetric()).toBe('wind');
    expect(store.currentCenter()).toEqual([2600000, 1199000]);
    expect(store.currentZoom()).toBe(18.5);
    expect(store.activeOverlayIds()).toEqual(['bafu-bln', 'sitn-reserves']);
    expect(store.overlayStates()['bfe-solar'].visible).toBe(false);
    document.documentElement.lang = 'en';
  });
});
