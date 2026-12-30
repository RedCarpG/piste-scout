export type Difficulty = 'green' | 'blue' | 'red' | 'black';
/** `scheduled`: the resort plans to open it today. Sources say this in the morning before lifts run. */
export type OpenState = 'open' | 'scheduled' | 'on_hold' | 'closed' | 'unknown';
export type Grooming = 'groomed' | 'partial' | 'none' | 'unknown';

export type Zone = 'A' | 'B' | 'C';

/** Where people look for a resort: the groups of the menu. */
export type Region = 'nice' | 'south' | 'chamonix' | 'savoie';

export interface Resort {
  id: string;
  name: string;
  region: Region;
  lat: number;
  lon: number;
  baseM: number;
  summitM: number;
  website: string;
  /** Pages to look at when no source has a daily report. */
  bulletins?: { name: string; url: string }[];
  /** Live pictures the resort shows on its own website, checked by hand. Linked, never copied or framed. */
  cameras: Camera[];
  liftradar: string;
  openpiste: string;
  /** One of several places that share a single report, such as the ski areas of a valley: the name of the whole, the sectors of open-piste's report that are this place, and the places in LiftRadar's list of snow depths that lie in it. */
  shared?: { name: string; sectors: string[]; snow: string[] };
  /** Ski area names in OpenSkiData. */
  areas: string[];
  /** For two linked resorts that are one ski area there: the ridge between them from north to south, the side this one is on, and names that belong to the other side of the ridge than they lie on. Drawn by hand so that every piste named in only one of their reports falls to that resort. */
  divide?: { ridge: LonLat[]; side: 'west' | 'east'; across: string[] };
  /** Known ways down on skis that are no pistes, as OpenStreetMap ways: not marked, groomed, patrolled or made safe. They are drawn, and nothing else: never recommended, never part of a route. `status`: where the operator says whether they are open; `guide`: what the tourist office says about the dangers. */
  offPiste?: { ways: string[]; status: string; guide: string };
  /** A mountain railway, by its name in OpenStreetMap, from its lower station to its upper one. */
  railway?: { name: string; from: LonLat; to: LonLat };
  /** Names of lifts on the map that do not run in winter. */
  summerLifts?: string[];
  /** Published height of a top station, by lift, where the ground beside a needle of rock says less than the building on it. */
  tops?: Record<string, number>;
  /** School holiday zone the resort is in. */
  zone: Zone;
  /** Mostly visited from a nearby town for the day, rather than for a week. */
  dayTrips: boolean;
  /** Where people arrive by car or bus, checked against the car parks and village names of the official French map, and the lifts there. */
  entrances: { name: string; kind: 'village' | 'town' | 'carpark'; lifts: string[] }[];
  /** A resort too long for one picture, cut across its valley into one part per entrance. `cuts`: metres from the resort's position along `bearing`; `entrances`: the entrance of each part, in that order. */
  parts?: { bearing: number; cuts: number[]; entrances: number[] };
  /** Where the 3D view first looks from: compass bearing of the camera and its angle above the horizon. */
  view: { from: number; above: number };
  /** Status name (normalised) -> map names, for pairs checked by hand. */
  aliases?: Record<string, string[]>;
  liftAliases?: Record<string, string[]>;
  /** Name on the map -> colour, where OpenStreetMap has another one than the resort's own report. `npm run terrain` writes it into the map. Copied from the reports on 30 December 2026. */
  colours?: Record<string, Difficulty>;
}

/** What a photo of a place shows. `here`: the place itself. `view`: what is seen from there. `near`: something right beside it. `far`: the place from a distance. */
export type PhotoKind = 'here' | 'view' | 'near' | 'far';
/** `lift`: people at a lift station can be seen. `slopes`: snow and pistes. `village`: streets and car parks. */
export interface Camera {
  name: string; shows: 'lift' | 'slopes' | 'village'; url: string;
  /** Longitude and latitude, or null when nothing says where it is. */
  at: readonly [number, number] | null;
  /** The place that its name or picture points to, not the camera itself. */
  roughly: boolean;
  /** What its own page lets people turn: 'round' for all the way round, 'wide' for a panorama; null when its page does not say. */
  turns: 'round' | 'wide' | null;
}

/** `hours`: when the resort plans to run it today, as `['09:00', '17:15']`. */
export interface Lift { name: string; type: string | null; state: OpenState; hours?: [from: string, to: string] }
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
  /** Where the lower depth was measured, when the report says so. */
  snowBaseAt: { name: string; m: number } | null;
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
export interface Detail {
  lifts: Lift[]; pistes: PisteStatus[];
  /** The lifts have stopped for the day: this is how the day ended, not what runs now. */
  over?: true;
}
export interface Hour {
  time: string;
  tempC: number | null;
  snowfallCm: number | null;
  rainMm: number | null;
  gustKmh: number | null;
  /** Where the wind comes from, in degrees: 0 north, 90 east. */
  windFromDeg: number | null;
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
  /** Only where a railway station stands on the map. */
  trains?: Sourced<Trains>;
}

export type TrainKind = 'train' | 'night' | 'coach';
/** Planned times at one station on one day. `left` is when the train set out where it comes `from`, `there` when it reaches where it goes `to`; the days say how far from `date` that is, -1 for the evening before. */
export interface StationDay {
  date: string;
  arrive: { time: string; from: string; left: string; leftDay: number; kind: TrainKind }[];
  depart: { time: string; to: string; there: string; thereDay: number; kind: TrainKind }[];
}
/** By the station's eight-digit code. */
export interface Trains { stations: Record<string, StationDay[]> }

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
  /** Where the longest flat and the steepest 50 m are, in metres from the top. */
  flatAt: [from: number, to: number] | null;
  steepAt: [from: number, to: number];
  /** Heights at 49 evenly spaced points from the top, in metres. */
  profile: number[];
  /** Always from the top down. */
  line: LonLat[];
}
export type LonLat = [lon: number, lat: number];
export interface TerrainLift {
  id: string; name: string; type: string | null;
  bottomM: number; topM: number; lengthM: number;
  /** How long a ride takes, where the map says so. */
  seconds: number | null;
  /** Takes nobody down. */
  oneWay: boolean;
  /** Always from the bottom up. */
  line: LonLat[];
  /** Where its pylons stand, from OpenStreetMap; missing where none are mapped (`scripts/build-pylons.ts`). */
  pylons?: LonLat[];
}
/** A way down that is no piste (`Resort.offPiste`). Nobody reports whether it can be skied. */
export interface TerrainRoute {
  id: string; name: string; lengthM: number;
  /** Heights at 49 evenly spaced points from the top, in metres. */
  profile: number[];
  /** Always from the top down. */
  line: LonLat[];
}
export interface TerrainFile {
  resort: string;
  builtAt: string;
  sources: string[];
  pistes: TerrainPiste[];
  lifts: TerrainLift[];
  /** Missing where there are none. */
  routes?: TerrainRoute[];
}
