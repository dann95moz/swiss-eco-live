import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { App } from './app';
import { GeoAdminService } from './core/data/geoadmin.service';
import { TelemetryService } from './core/data/telemetry.service';
import { MapEngineService } from './features/map/map-engine.service';
import { EcoMapStore } from './state/eco-map.store';

describe('App', () => {
  let mockEngine: {
    mount: ReturnType<typeof vi.fn>;
    setActiveBasemap: ReturnType<typeof vi.fn>;
    syncOverlays: ReturnType<typeof vi.fn>;
    setTelemetryStations: ReturnType<typeof vi.fn>;
    setPin: ReturnType<typeof vi.fn>;
    flyTo: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
  };

  let mockGeoAdmin: {
    searchLocations: ReturnType<typeof vi.fn>;
    identifyAt: ReturnType<typeof vi.fn>;
  };

  let mockTelemetry: {
    loadTelemetry: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    window.history.replaceState(null, '', '/');
    document.documentElement.lang = 'en';
    mockEngine = {
      mount: vi.fn(),
      setActiveBasemap: vi.fn(),
      syncOverlays: vi.fn(),
      setTelemetryStations: vi.fn(),
      setPin: vi.fn(),
      flyTo: vi.fn(),
      dispose: vi.fn(),
    };

    mockGeoAdmin = {
      searchLocations: vi.fn().mockReturnValue(of([])),
      identifyAt: vi.fn().mockReturnValue(of([])),
    };

    mockTelemetry = {
      loadTelemetry: vi.fn().mockReturnValue(
        of({
          stations: [
            {
              stationId: 'NEU',
              stationName: 'Neuchâtel',
              source: 'meteoswiss' as const,
              coordLv95: [2563072, 1205552] as const,
              altitudeM: 486,
              referenceTs: '2026-12-20T17:20:00Z',
              tempC: 4.5,
              solarWm2: 10,
              precipMm: 0,
              windKmh: 8,
              humidityPct: 92,
              dewPointC: 3.3,
              fogRisk: true,
              tempAnomalyC: -0.3,
              waterBodyType: null,
              hydroQuantClass: null,
              hydroUrl: null,
              inBlnZone: false,
              nearestBlnId: '1004',
              nearestBlnName: 'Creux du Van',
              distanceToBlnM: 14000,
            },
          ],
          kpis: {
            generatedAtUtc: '2026-12-20T17:20:00Z',
            crs: 'EPSG:2056',
            national: {
              meteoStationCount: 1,
              hydroStationCount: 0,
              stationsInBlnCount: 0,
              fogRiskStationCount: 1,
              wetStationCount: 0,
              tempMeanC: 4.5,
              tempMinC: 4.5,
              tempMaxC: 4.5,
              maxWindKmh: 8,
              maxSolarWm2: 10,
            },
            neuchatelRegion: {
              nearestStationId: 'NEU',
              stationName: 'Neuchâtel',
              tempC: 4.5,
              solarWm2: 10,
              precipMm: 0,
              windKmh: 8,
              humidityPct: 92,
              dewPointC: 3.3,
              fogRisk: true,
              tempAnomalyC: -0.3,
              distanceToBlnM: 14000,
            },
          },
          freshness: 'live' as const,
          timestampUtc: '2026-12-20T17:20:00Z',
          liveUpdatedCount: 1,
        }),
      ),
    };

    await TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Playthrough,
      imports: [App],
      providers: [
        { provide: MapEngineService, useValue: mockEngine },
        { provide: GeoAdminService, useValue: mockGeoAdmin },
        { provide: TelemetryService, useValue: mockTelemetry },
      ],
    }).compileComponents();
  });

  it('renders SwissEcoLive header, search combobox, layers panel, KPI bar, and toolbar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('SwissEcoLive');
    expect(compiled.querySelector('#swiss-search-input')).not.toBeNull();
    expect(compiled.querySelector('.panel-toggle-title')?.textContent?.trim()).toBe('Layers (2)');
    expect(mockEngine.mount).toHaveBeenCalledTimes(1);
    expect(mockTelemetry.loadTelemetry).toHaveBeenCalledTimes(1);
    expect(compiled.querySelector('[data-testid="freshness-badge"]')?.textContent).toContain(
      'LIVE',
    );

    const basemapButtons = compiled.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Basemap"] button',
    );
    expect(basemapButtons).toHaveLength(3);
    expect(basemapButtons[0].getAttribute('aria-pressed')).toBe('true');

    const presetButtons = compiled.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Region presets"] button',
    );
    expect(presetButtons).toHaveLength(3);
    presetButtons.forEach((btn) => {
      expect(btn.hasAttribute('aria-pressed')).toBe(false);
    });
  });

  it('switches basemap, toggles overlays and telemetry metrics, and triggers flyTo', async () => {
    const fixture = TestBed.createComponent(App);
    const store = TestBed.inject(EcoMapStore);
    store.layersPanelOpen.set(true);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    const topoButton = compiled.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Basemap"] button',
    )[1];
    topoButton.click();
    await fixture.whenStable();
    expect(topoButton.getAttribute('aria-pressed')).toBe('true');
    expect(mockEngine.setActiveBasemap).toHaveBeenCalledWith('pixelkarte-farbe');

    const blnCheckbox = compiled.querySelector<HTMLInputElement>('#layer-bafu-bln');
    blnCheckbox?.click();
    await fixture.whenStable();
    expect(store.activeOverlayCount()).toBe(2);
    expect(mockEngine.syncOverlays).toHaveBeenCalled();

    const hydroPill = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('[aria-label="Station telemetry metric"] button'),
    ).find((b) => b.textContent?.trim() === 'Hydro');
    hydroPill?.click();
    await fixture.whenStable();
    expect(store.activeMetric()).toBe('hydro');
    expect(mockEngine.setTelemetryStations).toHaveBeenCalled();

    const romandyButton = compiled.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Region presets"] button',
    )[1];
    romandyButton.click();
    await fixture.whenStable();
    expect(mockEngine.flyTo).toHaveBeenCalledWith([2545000, 1175000], 16);
  });

  it('updates live coordinate readout from the Signal store', async () => {
    const fixture = TestBed.createComponent(App);
    const store = TestBed.inject(EcoMapStore);
    await fixture.whenStable();

    store.updateCursorCoords({ e: 2561500, n: 1204600, lon: 6.931, lat: 46.992 });
    store.updateZoom(21);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="coord-lv95"]')?.textContent?.trim()).toBe(
      "2'561'500 E, 1'204'600 N",
    );
    expect(compiled.querySelector('[data-testid="coord-wgs84"]')?.textContent?.trim()).toBe(
      '46.9920° N, 6.9310° E',
    );
    expect(compiled.querySelector('[data-testid="coord-zoom"]')?.textContent?.trim()).toBe('21.0');
  });

  it('switches UI labels instantly to Swiss French when clicking FR toolbar button', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    const frButton = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('[aria-label="Language"] button'),
    ).find((b) => b.textContent?.trim() === 'FR');
    expect(frButton).toBeDefined();
    frButton?.click();
    await fixture.whenStable();

    expect(document.documentElement.lang).toBe('fr');
    expect(compiled.querySelector('.panel-toggle-title')?.textContent?.trim()).toBe('Couches (2)');
    const basemapButtons = compiled.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Fond de carte"] button',
    );
    expect(Array.from(basemapButtons).map((b) => b.textContent?.trim())).toEqual([
      'Gris',
      'Topo',
      'Aérien',
    ]);
    document.documentElement.lang = 'en';
  });
});
