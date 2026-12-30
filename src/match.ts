import type { Difficulty, Lift, PisteStatus, Resort, TerrainFile, TerrainLift, TerrainPiste } from './types.ts';

const NOISE = /\b(tsd|tsf|tk|ts|tc|tcd|tph|telesiege|teleski|telecabine|piste|la|le|les|l|de|du|des|d)\b/g;
export function normalise(name: string): string {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
}

export interface Match { status: PisteStatus; terrain: TerrainPiste[] }

/**
 * Join live status to mapped runs by exact normalised name plus hand-checked aliases. Near misses are
 * left unmatched on purpose: a wrong pair would show a closed piste as open. Runs without a grade on
 * the map are skipped too, as they are often not the marked piste. An alias goes before the same name:
 * at Vars "Les Ecureuils" is black, and the map's "Ecureuils" is the green "Chemin des Ecureuils".
 */
export function matchPistes(status: PisteStatus[], terrain: TerrainPiste[], r: Pick<Resort, 'aliases'>): Match[] {
  const byName = Map.groupBy(terrain.filter((t) => t.name && t.difficulty), (t) => normalise(t.name));
  return status.map((s) => {
    const key = normalise(s.name);
    let found = r.aliases?.[key]?.flatMap((name) => byName.get(normalise(name)) ?? []) ?? byName.get(key) ?? [];
    // Two different pistes can share a name; the colour tells them apart.
    if (new Set(found.map((t) => t.difficulty)).size > 1) {
      const same = found.filter((t) => t.difficulty === s.difficulty);
      if (same.length) found = same;
    }
    return { status: s, terrain: found };
  });
}

const recoloured = new WeakMap<TerrainFile, Map<string, TerrainFile>>();
/** The map with the colours of the report where the two differ: the resort decides what its pistes are. Pair names with the map itself, whose colours tell namesakes apart. */
export function coloured(status: PisteStatus[], terrain: TerrainFile, r: Pick<Resort, 'aliases'>): TerrainFile {
  const colour = new Map<string, Difficulty>();
  // A line that two pistes of the report share keeps its own colour if one of them has it.
  for (const m of matchPistes(status, terrain.pistes, r)) for (const t of m.terrain) if (m.status.difficulty && (!colour.has(t.id) || m.status.difficulty === t.difficulty)) colour.set(t.id, m.status.difficulty);
  const other = terrain.pistes.filter((t) => colour.has(t.id) && colour.get(t.id) !== t.difficulty);
  if (!other.length) return terrain;
  // The same object for the same colours, so that what is worked out from a map is worked out once.
  const known = recoloured.get(terrain) ?? new Map<string, TerrainFile>(), key = other.map((t) => `${t.id} ${colour.get(t.id)}`).join();
  recoloured.set(terrain, known);
  if (!known.has(key)) known.set(key, { ...terrain, pistes: terrain.pistes.map((t) => ({ ...t, difficulty: colour.get(t.id) ?? t.difficulty })) });
  return known.get(key)!;
}

/** Lift names carry their type as a word or a code: "Télésiège", "TSD6", "TKE1Alpage". At Vars and Risoul they also carry their number on the mountain, "R4 Mélézet" or "Mayt V5". */
function liftName(name: string): string {
  return normalise(name.replace(/œ/gi, 'oe'))
    .replace(/^(tk[def]?|ts[df]?|tcd?|tph|tmx)(\d+ ?|\b)/, '').replace(/^[rv]\d+ | [rv]\d+$/, '').replace(/\b(tapis|telecorde|telepherique)\b/g, '').replace(/\s+/g, ' ').trim();
}
function liftKind(type: string | null): string {
  const t = type ?? '';
  return /chair/.test(t) ? 'chair' : /carpet/.test(t) ? 'carpet' : /gondola|cable/.test(t) ? 'cabin' : /drag|platter|surface|bar|rope/.test(t) ? 'drag' : '';
}

/** The same for lifts. Lifts often share a name, so the type decides; if that is not enough the lift is left out. */
export function matchLifts(lifts: Lift[], terrain: TerrainLift[], r: Pick<Resort, 'liftAliases'>): { status: Lift; terrain: TerrainLift | null }[] {
  const byName = Map.groupBy(terrain.filter((t) => t.name), (t) => liftName(t.name));
  return lifts.map((status) => {
    const key = liftName(status.name), alias = r.liftAliases?.[key];
    let found = alias ? alias.flatMap((name) => byName.get(liftName(name)) ?? []) : byName.get(key) ?? [];
    if (found.length > 1) found = found.filter((t) => liftKind(t.type) === liftKind(status.type));
    return { status, terrain: found.length === 1 ? found[0]! : null };
  });
}
