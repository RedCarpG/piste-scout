import type { Lift, PisteStatus, Resort, TerrainLift, TerrainPiste } from './types.ts';

const NOISE = /\b(tsd|tsf|tk|ts|tc|tcd|tph|telesiege|teleski|telecabine|piste|la|le|les|l|de|du|des|d)\b/g;
export function normalise(name: string): string {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
}

export interface Match { status: PisteStatus; terrain: TerrainPiste[] }

/**
 * Join live status to mapped runs by exact normalised name plus hand-checked aliases. Near misses are
 * left unmatched on purpose: a wrong pair would show a closed piste as open. Runs without a grade on
 * the map are skipped too, as they are often not the marked piste.
 */
export function matchPistes(status: PisteStatus[], terrain: TerrainPiste[], r: Pick<Resort, 'aliases'>): Match[] {
  const byName = Map.groupBy(terrain.filter((t) => t.name && t.difficulty), (t) => normalise(t.name));
  return status.map((s) => {
    const key = normalise(s.name);
    let found = byName.get(key) ?? (r.aliases?.[key] ?? []).flatMap((name) => byName.get(normalise(name)) ?? []);
    // Two different pistes can share a name; the colour tells them apart.
    if (new Set(found.map((t) => t.difficulty)).size > 1) {
      const same = found.filter((t) => t.difficulty === s.difficulty);
      if (same.length) found = same;
    }
    return { status: s, terrain: found };
  });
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
