import type { Hour, Sourced } from './types.ts';

/** Rain turns to snow about this far below the freezing level, in metres. Provisional. */
export const MELT_M = 300;

/** What falls on the resort in the running hour, by the forecast. */
export interface Sky {
  /** Centimetres of snow and millimetres of rain in this hour, where each of them falls; 0 for none. */
  snowCm: number; rainMm: number;
  /** Snow falls above this height and rain below it. Null when the whole resort gets the same. */
  lineM: number | null;
  /** Gusts at the top, km/h, or null when unknown. */
  gustKmh: number | null;
}

/** The forecast for the running hour. Amounts are sums over the hour before the time they carry. */
const running = (weather: Sourced<Hour[]>, now: number) => (!weather.ok || weather.stale ? undefined : weather.data.find((x) => { const t = new Date(x.time).getTime(); return now < t && t <= now + 3_600_000; }));
/** Gusts at the top in the running hour, km/h, or null when unknown. */
export const gust = (weather: Sourced<Hour[]>, now = Date.now()): number | null => running(weather, now)?.gustKmh ?? null;
/** Where the wind at the top comes from in the running hour, in degrees, or null when unknown. */
export const windFrom = (weather: Sourced<Hour[]>, now = Date.now()): number | null => running(weather, now)?.windFromDeg ?? null;

/**
 * The forecast is for the top of the resort; what falls at the base follows from the freezing level.
 * Null when there is no usable forecast for this hour or nothing falls.
 */
export function sky(weather: Sourced<Hour[]>, baseM: number, summitM: number, now = Date.now()): Sky | null {
  const h = running(weather, now);
  const snow = h?.snowfallCm ?? 0, rain = h?.rainMm ?? 0;
  if (!h || (snow < 0.1 && rain < 0.1)) return null;
  // Open-Meteo counts 7 cm of snow for 10 mm of water.
  const water = rain + snow / 0.7, cm = water * 0.7;
  const gustKmh = h.gustKmh;
  if (h.freezingLevelM === null) return snow >= 0.1 ? { snowCm: snow, rainMm: 0, lineM: null, gustKmh } : { snowCm: 0, rainMm: rain, lineM: null, gustKmh };
  const line = Math.round((h.freezingLevelM - MELT_M) / 100) * 100;
  if (line <= baseM) return { snowCm: cm, rainMm: 0, lineM: null, gustKmh };
  if (line >= summitM) return { snowCm: 0, rainMm: water, lineM: null, gustKmh };
  return { snowCm: cm, rainMm: water, lineM: line, gustKmh };
}
