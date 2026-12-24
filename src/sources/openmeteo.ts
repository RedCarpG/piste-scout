import type { Hour, Resort } from '../types.ts';
import { arr, num, obj, str } from './read.ts';

/** Forecast at the top of the resort, where wind closes lifts. */
export function url(r: Resort): string {
  const q = new URLSearchParams({
    latitude: String(r.lat), longitude: String(r.lon), elevation: String(r.summitM),
    hourly: 'temperature_2m,snowfall,rain,showers,wind_gusts_10m,wind_direction_10m,freezing_level_height,visibility',
    timezone: 'Europe/Paris', forecast_days: '4',
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

export function parse(body: unknown): { data: Hour[]; reportedAt: null } {
  const h = obj(obj(body).hourly), time = arr(h.time);
  if (!time.length) throw new Error('no hourly forecast');
  const at = (key: string, i: number) => num(arr(h[key])[i]);
  // Showers are counted apart from other rain; it is the same to whoever stands in it.
  const rain = (i: number) => { const a = at('rain', i), b = at('showers', i); return a === null ? b : a + (b ?? 0); };
  return {
    reportedAt: null,
    data: time.map((t, i) => ({
      time: str(t) ?? '',
      tempC: at('temperature_2m', i), snowfallCm: at('snowfall', i), rainMm: rain(i),
      gustKmh: at('wind_gusts_10m', i), windFromDeg: at('wind_direction_10m', i), freezingLevelM: at('freezing_level_height', i), visibilityM: at('visibility', i),
    })),
  };
}
