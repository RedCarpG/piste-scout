export type Difficulty = 'green' | 'blue' | 'red' | 'black';
/** `scheduled`: the resort plans to open it today. Sources say this in the morning before lifts run. */
export type OpenState = 'open' | 'scheduled' | 'on_hold' | 'closed' | 'unknown';
export type Grooming = 'groomed' | 'partial' | 'none' | 'unknown';

export interface Resort {
  id: string;
  name: string;
  lat: number;
  lon: number;
  baseM: number;
  summitM: number;
  website: string;
  liftradar: string;
  openpiste: string;
  /** Ski area names in OpenSkiData. */
  areas: string[];
  /** Status name (normalised) -> map names, for pairs checked by hand. */
  aliases?: Record<string, string[]>;
}

export interface Lift { name: string; type: string | null; state: OpenState }
export interface PisteStatus {
  name: string;
  difficulty: Difficulty | null;
  state: OpenState;
  grooming: Grooming;
}
export interface Summary {
  state: 'open' | 'closed' | 'no_report';
  snowSummitCm: number | null;
  snowBaseCm: number | null;
  lastSnowfall: string | null;
  liftsOpen: number | null;
  liftsTotal: number | null;
  pistesOpen: number | null;
  pistesTotal: number | null;
}
export interface Avalanche {
  level: number;
  massif: string | null;
  validUntil: string | null;
  bands: { level: string; fromM: number | null; toM: number | null }[];
}
export interface Detail { lifts: Lift[]; pistes: PisteStatus[] }
export interface Hour {
  time: string;
  tempC: number | null;
  snowfallCm: number | null;
  rainMm: number | null;
  gustKmh: number | null;
  freezingLevelM: number | null;
  visibilityM: number | null;
}

/** Every value from outside carries where it came from and when. */
export type Sourced<T> =
  | { ok: true; source: string; url: string; readAt: string; reportedAt: string | null; stale: boolean; error?: string; data: T }
  | { ok: false; source: string; url: string; error: string };

export interface Snapshot {
  resort: string;
  summary: Sourced<Summary>;
  avalanche: Sourced<Avalanche>;
  detail: Sourced<Detail>;
  weather: Sourced<Hour[]>;
}

export interface TerrainPiste {
  id: string;
  name: string;
  difficulty: Difficulty | null;
  lengthM: number;
  dropM: number;
  avgPct: number;
  /** Steepest 50 m stretch. */
  maxPct: number;
  /** Longest stretch below FLAT_PCT. */
  flatM: number;
  /** Downhill direction of the whole run. */
  aspect: string;
  line: [lon: number, lat: number][];
}
export interface TerrainFile { resort: string; builtAt: string; sources: string[]; pistes: TerrainPiste[] }
