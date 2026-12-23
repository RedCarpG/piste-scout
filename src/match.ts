import type { PisteStatus, Resort, TerrainPiste } from './types.ts';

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
