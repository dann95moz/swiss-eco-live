import { TELEMETRY_METRIC_OPTIONS } from '../data/telemetry.service';
import { BASEMAPS, THEMATIC_OVERLAYS, VIEWPORT_PRESETS } from '../gis/gis-catalog';
import { TRANSLATIONS } from './translations';

describe('TRANSLATIONS', () => {
  it('provides matching non-empty keys in English and Swiss French', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const frKeys = Object.keys(TRANSLATIONS.fr).sort();
    expect(frKeys).toEqual(enKeys);

    for (const locale of ['en', 'fr'] as const) {
      const bundle = TRANSLATIONS[locale];
      for (const [key, value] of Object.entries(bundle)) {
        if (typeof value === 'string') {
          expect(value.trim().length, `${locale}.${key}`).toBeGreaterThan(0);
        }
      }
      for (const basemap of BASEMAPS) {
        expect(bundle.basemaps[basemap.id].trim().length).toBeGreaterThan(0);
      }
      for (const preset of VIEWPORT_PRESETS) {
        expect(bundle.presets[preset.id].trim().length).toBeGreaterThan(0);
      }
      for (const overlay of THEMATIC_OVERLAYS) {
        expect(bundle.overlays[overlay.id].trim().length).toBeGreaterThan(0);
      }
      for (const metric of TELEMETRY_METRIC_OPTIONS) {
        expect(bundle.metrics[metric.id].label.trim().length).toBeGreaterThan(0);
        expect(bundle.metrics[metric.id].shortLabel.trim().length).toBeGreaterThan(0);
      }
    }
  });
});
