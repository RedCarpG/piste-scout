import { expired } from './fresh.ts';
import { CHAMONIX } from './services/chamonix.ts';
import type { Entry, Services } from './services/entry.ts';
import { photos } from './photos.ts';
import { NICE } from './services/nice.ts';
import { SAVOIE } from './services/savoie.ts';
import { SOUTH } from './services/south.ts';
import { slug } from './spots.ts';
import type { Lang } from './text.ts';

export type { ServiceKind } from './services/entry.ts';

/** Shops that rent boards and skis, and what else there is to do. Copied by hand from the pages of the tourist offices, see DATA.md. Nothing here is live. */
export const SERVICES_CHECKED = '2026-12-30';

const SERVICES: Record<string, Services> = { ...NICE, ...SOUTH, ...CHAMONIX, ...SAVOIE };

/** Where to rent, and what to do beside skiing. Null for a resort where nobody has looked yet. */
export function services(resort: string, lang: Lang, now = new Date()) {
  const s = SERVICES[resort];
  if (!s) return null;
  const shots = photos(resort);
  /** `id` is the same in every language. `photo` is only there for the few that have one on Wikimedia Commons. */
  const list = (all: Entry[]) => all.map(({ name, text, ...rest }) => { const photo = shots[`!${typeof name === 'string' ? name : name.en}`]; return { id: slug(typeof name === 'string' ? name : name.en), name: typeof name === 'string' ? name : name[lang], ...rest, text: text[lang], ...(photo ? { photo } : {}) }; });
  return { checked: SERVICES_CHECKED, expired: expired(SERVICES_CHECKED, 'services', now), rental: list(s.rental), activities: list(s.activities), note: s.note?.[lang] ?? null, rentalNote: s.rentalNote?.[lang] ?? null };
}
