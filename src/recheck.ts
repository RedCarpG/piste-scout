// Checking on request, for a program that somebody talks to: src/check.ts, but not again within a day, and never twice at the same time.
import { askTwice, compare } from './check.ts';
import type { Checked, Page } from './check.ts';
import type { Store } from './site.ts';
import type { Lang } from './text.ts';

const MINUTE = 60_000;
/** How long a result counts. Pages that failed may answer soon, so then it is worth asking again earlier; a website that refuses programs will do so in an hour too. */
function keep(c: Checked): number {
  const all = c.changed.length + c.gone.length + c.unread.length + c.same.length + c.unsure.length, failed = c.unread.filter((f) => f.reason !== 'refused').length;
  return !failed ? 24 * 60 * MINUTE : failed === all ? 10 * MINUTE : failed * 2 > all ? 60 * MINUTE : 24 * 60 * MINUTE;
}
/** A copy that was corrected since is another copy: what was found about the earlier one no longer counts. */
const copyOf = (pages: Page[]) => JSON.stringify(pages.map((p) => [p.url, p.said ?? null, p.hash ?? null]).sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1)));

export interface RecheckOptions { store: Store; fetch: typeof fetch; now: () => number; /** `only`: just the pages about buses and trains. */ pages: (id: string, lang: Lang, only?: 'transit') => Promise<Page[]>; signal?: AbortSignal; pause?: number }

/** Gives what was found for a resort: kept from the last day, from a check that is under way, or from a new one. */
export function createRecheck(o: RecheckOptions): (ids: string[], lang: Lang, only?: 'transit') => Promise<Map<string, Checked>> {
  const running = new Map<string, Promise<Checked>>();
  let last: Promise<unknown> = Promise.resolve();

  function kept(key: string, copy: string): Checked | null {
    try {
      const had = JSON.parse(o.store.getItem(key) ?? 'null') as { copy: string; found: Checked } | null, age = had ? o.now() - Date.parse(had.found.at) : NaN;
      return had && had.copy === copy && age >= 0 && age < keep(had.found) ? had.found : null;
    } catch { return null; }
  }

  return async (ids, lang, only) => {
    const wanted = await Promise.all(ids.map(async (id) => ({ id, key: `piste-scout check ${id} ${lang}${only ? ` ${only}` : ''}`, pages: await o.pages(id, lang, only) })));
    // From here to the end of `running.set` nothing waits, so two questions at once cannot start the same check.
    const out = new Map<string, Promise<Checked> | Checked>(), fresh: typeof wanted = [];
    for (const w of wanted) {
      const had = running.get(w.key) ?? kept(w.key, copyOf(w.pages));
      if (had) out.set(w.id, had); else fresh.push(w);
    }
    if (fresh.length) {
      // One round after another, and a page that several resorts share once: the websites are not ours.
      const round = last.then(async () => {
        const answers = await askTwice(fresh.flatMap((w) => w.pages), new Date(o.now()), o.fetch, o.signal, o.pause);
        return new Map(fresh.map((w) => [w.id, compare(w.pages, answers, lang, new Date(o.now()))]));
      });
      last = round.catch(() => {});
      for (const w of fresh) {
        const one = round.then((found) => {
          const c = found.get(w.id)!;
          try { o.store.setItem(w.key, JSON.stringify({ copy: copyOf(w.pages), found: c })); } catch { /* only costs another check */ }
          return c;
        }).finally(() => running.delete(w.key));
        one.catch(() => {});
        running.set(w.key, one);
        out.set(w.id, one);
      }
    }
    return new Map(await Promise.all(ids.map(async (id) => [id, await out.get(id)!] as const)));
  };
}
