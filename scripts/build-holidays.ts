// Builds data/school-holidays.json from the French education ministry's calendar. Run once a year.
import { writeFile } from 'node:fs/promises';

const day = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
const now = new Date(), first = now.getUTCMonth() >= 8 ? now.getUTCFullYear() : now.getUTCFullYear() - 1, year = `${first}-${first + 1}`;
const q = new URLSearchParams({ where: `annee_scolaire="${year}" and location in ("Lyon","Nice","Paris")`, limit: '100' });
const res = await fetch(`https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?${q}`);
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const { results } = (await res.json()) as { results: { zones: string; description: string; population: string; start_date: string; end_date: string }[] };
const holidays = results
  .filter((r) => /Noël|Hiver|Printemps/.test(r.description) && r.population !== 'Enseignants')
  // The end date is the day pupils go back.
  .map((r) => ({ zone: r.zones.replace('Zone ', ''), name: r.description, from: day(r.start_date), back: day(r.end_date) }))
  .sort((a, b) => a.from.localeCompare(b.from) || a.zone.localeCompare(b.zone));
if (holidays.length !== 9) throw new Error(`expected 3 holidays for 3 zones, got ${holidays.length}`);
await writeFile('data/school-holidays.json', JSON.stringify({
  source: 'Ministère de l’Éducation nationale, data.education.gouv.fr (Licence Ouverte 2.0)', from: `${first}-12-01`, to: `${first + 1}-05-01`, holidays,
}, null, 1) + '\n');
