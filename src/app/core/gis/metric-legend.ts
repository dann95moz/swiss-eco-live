import type { StationTelemetry, TelemetryMetric } from '../data/telemetry.service';

export interface MetricLegendStop {
  readonly color: string;
  readonly label?: string;
  readonly labelKey?: 'river' | 'lake';
}

export const METRIC_LEGEND_SCALES: Record<TelemetryMetric, readonly MetricLegendStop[]> = {
  temp: [
    { color: '#2563eb', label: '≤0°' },
    { color: '#0891b2', label: '0–6°' },
    { color: '#059669', label: '6–14°' },
    { color: '#d97706', label: '14–22°' },
    { color: '#dc2626', label: '>22°' },
  ],
  anomaly: [
    { color: '#1d4ed8', label: '≤-2°' },
    { color: '#0284c7', label: '-2…-0.5°' },
    { color: '#059669', label: '±0.5°' },
    { color: '#d97706', label: '+0.5…2°' },
    { color: '#dc2626', label: '>2°' },
  ],
  radiation: [
    { color: '#475569', label: '≤10' },
    { color: '#ca8a04', label: '10–150' },
    { color: '#ea580c', label: '150–400' },
    { color: '#b91c1c', label: '>400 W/m²' },
  ],
  precip: [
    { color: '#94a3b8', label: '0' },
    { color: '#38bdf8', label: '0–1' },
    { color: '#2563eb', label: '1–5' },
    { color: '#1e3a8a', label: '>5 mm' },
  ],
  wind: [
    { color: '#0d9488', label: '≤10' },
    { color: '#0284c7', label: '10–25' },
    { color: '#d97706', label: '25–45' },
    { color: '#be123c', label: '>45 km/h' },
  ],
  humidity: [
    { color: '#d97706', label: '<45%' },
    { color: '#059669', label: '45–70%' },
    { color: '#0284c7', label: '70–90%' },
    { color: '#4338ca', label: '≥90%' },
  ],
  hydro: [
    { color: '#0369a1', labelKey: 'river' },
    { color: '#0284c7', labelKey: 'lake' },
  ],
};

export function getMetricColor(station: StationTelemetry, metric: TelemetryMetric): string {
  if (metric === 'hydro') {
    return station.waterBodyType === 'Lake' ? '#0284c7' : '#0369a1';
  }
  if (metric === 'temp') {
    const v = station.tempC;
    if (v === null) return '#64748b';
    if (v <= 0) return '#2563eb';
    if (v <= 6) return '#0891b2';
    if (v <= 14) return '#059669';
    if (v <= 22) return '#d97706';
    return '#dc2626';
  }
  if (metric === 'anomaly') {
    const v = station.tempAnomalyC;
    if (v === null) return '#64748b';
    if (v <= -2) return '#1d4ed8';
    if (v <= -0.5) return '#0284c7';
    if (v < 0.5) return '#059669';
    if (v < 2) return '#d97706';
    return '#dc2626';
  }
  if (metric === 'radiation') {
    const v = station.solarWm2;
    if (v === null) return '#64748b';
    if (v <= 10) return '#475569';
    if (v <= 150) return '#ca8a04';
    if (v <= 400) return '#ea580c';
    return '#b91c1c';
  }
  if (metric === 'precip') {
    const v = station.precipMm;
    if (v === null) return '#64748b';
    if (v <= 0) return '#94a3b8';
    if (v <= 1) return '#38bdf8';
    if (v <= 5) return '#2563eb';
    return '#1e3a8a';
  }
  if (metric === 'wind') {
    const v = station.windKmh;
    if (v === null) return '#64748b';
    if (v <= 10) return '#0d9488';
    if (v <= 25) return '#0284c7';
    if (v <= 45) return '#d97706';
    return '#be123c';
  }
  const rh = station.humidityPct;
  if (rh === null) return '#64748b';
  if (rh >= 90) return '#4338ca';
  if (rh >= 70) return '#0284c7';
  if (rh >= 45) return '#059669';
  return '#d97706';
}
