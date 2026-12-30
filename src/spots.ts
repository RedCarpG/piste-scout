// Names for everything on the map of a resort that can be shown by a link: #isola-2000/piste/lombarde opens the page there. See docs/API.md.
import type { Difficulty, TerrainFile } from './types.ts';

export const SPOTS = ['piste', 'lift', 'entrance', 'stop', 'rental', 'activity', 'camera'] as const;
export type SpotKind = (typeof SPOTS)[number];
/** `id` is the same in every language and is what the link has. `ref`: the number in its list of the report, or the id of a line on the map: for a lift, and for a piste that the list of the day leaves out. */
export interface Spot { kind: SpotKind; id: string; name: string; ref: number | string; difficulty?: Difficulty }

/** Letters that Unicode does not take apart. */
const WHOLE: Record<string, string> = { œ: 'oe', æ: 'ae', ø: 'o', ß: 'ss' };
/** Letters and digits only, without accents, words apart by one space. */
export const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[œæøß]/g, (c) => WHOLE[c]!).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const slug = (s: string) => plain(s).replaceAll(' ', '-');

interface Lists {
  pistes: { name: string; difficulty: Difficulty | null; runs: string[] }[]; lifts: { name: string; line: string | null }[];
  entrances: { name: string }[]; cameras: { name: string }[];
  transit: { halts: { name: string }[] } | null; services: { rental: { id: string; name: string }[]; activities: { id: string; name: string }[] } | null;
}

/** Two pistes of one name are told apart by their colour; whatever else shares a name gets a number, in the order of the list. */
export function spotsOf(r: Lists, terrain: TerrainFile): Spot[] {
  const list = (kind: SpotKind, all: { name: string; id?: string }[]): Spot[] => all.map((x, ref) => ({ kind, id: x.id ?? slug(x.name), name: x.name, ref }));
  // A piste of the map can be missing from the list of the day. It can still be shown, though nobody says whether it is open.
  const listed = new Set(r.pistes.flatMap((p) => [slug(p.name), ...p.runs])), extra = new Map(terrain.pistes.filter((p) => p.name && !listed.has(p.id) && !listed.has(slug(p.name))).map((p) => [slug(p.name), { name: p.name, difficulty: p.difficulty, ref: p.id }]));
  const every: { name: string; difficulty: Difficulty | null; ref: number | string }[] = [...r.pistes.map((p, ref) => ({ ...p, ref })), ...extra.values()], names = Map.groupBy(every, (p) => slug(p.name));
  const pistes = every.map(({ ref, ...p }): Spot => ({ kind: 'piste', id: names.get(slug(p.name))!.length > 1 && p.difficulty ? `${slug(p.name)}-${p.difficulty}` : slug(p.name), name: p.name, ref, ...(p.difficulty ? { difficulty: p.difficulty } : {}) }));
  // Without a report the lifts of the map are all there is. One that the map does not have cannot be shown.
  const lines = r.lifts.length ? r.lifts : terrain.lifts.map((l) => ({ name: l.name, line: l.id }));
  const lifts = lines.flatMap((l): Spot[] => (l.line && l.name ? [{ kind: 'lift', id: slug(l.name), name: l.name, ref: l.line }] : []));
  const all = [...pistes, ...lifts, ...list('entrance', r.entrances), ...list('stop', r.transit?.halts ?? []), ...list('rental', r.services?.rental ?? []), ...list('activity', r.services?.activities ?? []), ...list('camera', r.cameras)].filter((s) => s.id);
  const own = new Set(all.map((s) => `${s.kind}/${s.id}`)), used = new Set<string>();
  return all.map((s) => {
    let id = s.id;
    // A name can end in a number itself: "Eychauda 2" keeps its own, and a second "Eychauda" takes the next free one.
    for (let n = 2; used.has(`${s.kind}/${id}`) || (id !== s.id && own.has(`${s.kind}/${id}`)); n++) id = `${s.id}-${n}`;
    used.add(`${s.kind}/${id}`);
    return { ...s, id };
  });
}

/** By id or whole name, then by whole words of the name; Chinese is not written in words, so there any part. All that fit: more than one is a question, not an answer. */
export function findSpots(said: string, all: readonly Spot[]): Spot[] {
  const q = plain(said);
  if (!q) return [];
  const same = all.filter((s) => plain(s.id) === q || plain(s.name) === q);
  if (same.length) return same;
  const part = /\p{Script=Han}/u.test(q) ? (s: string) => plain(s).includes(q) : (s: string) => ` ${plain(s)} `.includes(` ${q} `);
  return all.filter((s) => part(s.name) || part(s.id));
}
