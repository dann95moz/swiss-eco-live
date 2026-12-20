import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { App } from './app';
import { GeoAdminService } from './core/data/geoadmin.service';
import { MapEngineService } from './features/map/map-engine.service';
import { EcoMapStore } from './state/eco-map.store';

describe('App', () => {
  let mockEngine: {
    mount: ReturnType<typeof vi.fn>;
    setActiveBasemap: ReturnType<typeof vi.fn>;
    syncOverlays: ReturnType<typeof vi.fn>;
    setPin: ReturnType<typeof vi.fn>;
    flyTo: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
  };

  let mockGeoAdmin: {
    searchLocations: ReturnType<typeof vi.fn>;
    identifyAt: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockEngine = {
      mount: vi.fn(),
      setActiveBasemap: vi.fn(),
      syncOverlays: vi.fn(),
      setPin: vi.fn(),
      flyTo: vi.fn(),
      dispose: vi.fn(),
    };

    mockGeoAdmin = {
      searchLocations: vi.fn().mockReturnValue(of([])),
      identifyAt: vi.fn().mockReturnValue(of([])),
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: MapEngineService, useValue: mockEngine },
        { provide: GeoAdminService, useValue: mockGeoAdmin },
      ],
    }).compileComponents();
  });

  it('renders SwissEcoLive header, search combobox, layers panel, basemap toggles, and region presets', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent?.trim()).toBe('SwissEcoLive');
    expect(compiled.querySelector('#swiss-search-input')).not.toBeNull();
    expect(compiled.querySelector('.panel-toggle-title')?.textContent?.trim()).toBe('Layers (1)');
    expect(mockEngine.mount).toHaveBeenCalledTimes(1);

    const basemapButtons = compiled.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Basemap"] button',
    );
    expect(basemapButtons).toHaveLength(3);
    expect(basemapButtons[0].getAttribute('aria-pressed')).toBe('true');
    expect(basemapButtons[1].getAttribute('aria-pressed')).toBe('false');

    const presetButtons = compiled.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Region presets"] button',
    );
    expect(presetButtons).toHaveLength(3);
    presetButtons.forEach((btn) => {
      expect(btn.hasAttribute('aria-pressed')).toBe(false);
    });
  });

  it('switches basemap, toggles overlays, and triggers flyTo on region preset clicks', async () => {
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
    expect(blnCheckbox).not.toBeNull();
    blnCheckbox?.click();
    await fixture.whenStable();

    expect(store.activeOverlayCount()).toBe(2);
    expect(mockEngine.syncOverlays).toHaveBeenCalled();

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
});
