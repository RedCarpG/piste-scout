import { api } from './api.js';
import { createMountain } from './mountain.js';
import { TEXT } from './text.js';

const $ = (id) => document.getElementById(id);
/** Elements are built from text, never from HTML: names come from other websites. */
const el = (tag, className, ...kids) => { const e = document.createElement(tag); if (className) e.className = className; e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const link = (text, href) => Object.assign(el('a', '', text), { href, target: '_blank', rel: 'noreferrer' });
const button = (className, onclick, ...kids) => Object.assign(el('button', className, ...kids), { type: 'button', onclick });
const svg = (tag, attributes, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v); e.append(...kids); return e; };

const saved = (() => { try { return JSON.parse(localStorage.getItem('piste-scout')) ?? {}; } catch { return {}; } })();
const { defaults, resorts } = await api.resorts();
const one = (allowed, ...values) => values.find((v) => allowed.includes(v)) ?? allowed[0];
const S = {
  resort: one(resorts.map((r) => r.id), saved.resort, defaults.resort),
  discipline: one(['snowboard', 'ski'], saved.discipline, defaults.discipline),
  level: one(['beginner', 'intermediate', 'advanced'], saved.level, defaults.level, 'intermediate'),
  colour: one(['fit', 'grade'], saved.colour),
  lang: one(['zh', 'en'], saved.lang, defaults.lang, navigator.language.startsWith('zh') ? 'zh' : 'en'),
};
let T = TEXT[S.lang], terrain = null, data = null, picked = null, turn = 0, day = 0, opened = new Set();
let mountain = null;
try { mountain = createMountain($('mountain'), $('tags'), (id) => { const p = rowOf(id) ?? alone(id); if (p) pick(p); }); } catch (e) { console.warn(e); }

const running = (s) => s === 'open' || s === 'scheduled';
/** Pistes to choose from. Without a report nobody knows which are open, so all of them. */
const choice = () => (data.detail.ok ? data.pistes.filter((p) => running(p.state)) : data.pistes);
const of = (verdict) => choice().filter((p) => p.verdict === verdict);
const longest = (rows) => rows.reduce((a, p) => { const m = Math.max(0, ...runsOf(p).map((r) => r.dropM)); return !a || m > a[1] ? [p, m] : a; }, null)?.[0];
const rowOf = (id) => data?.pistes.find((p) => p.runs.includes(id));
/** A run on the map that no report mentions. */
const alone = (id) => { const r = terrain?.pistes.find((p) => p.id === id); return r && { name: r.name || T.noGrade, difficulty: r.difficulty, state: 'unknown', grooming: 'unknown', verdict: 'unknown', reasons: [], issue: null, runs: [id] }; };
const runsOf = (p) => terrain.pistes.filter((r) => p.runs.includes(r.id));
/** Sources shout their names; "LES 3 SAPINS" reads better as "Les 3 Sapins". */
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const tidy = (name) => (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s'’(-])\p{L}/gu, (m) => m.toUpperCase()).replace(/ (De|Du|Des|La|Le|Les|Et|A) (?=\S)/g, (m) => m.toLowerCase()) : name);
/** The map has the accents that most reports leave out. */
const nice = (p) => tidy(terrain.pistes.find((r) => p.runs.includes(r.id) && plain(r.name) === plain(p.name))?.name ?? p.name);
const lang = () => (S.lang === 'zh' ? 'zh-CN' : 'en-GB');
const on = (date, options) => new Date(`${date}T12:00:00Z`).toLocaleDateString(lang(), { timeZone: 'UTC', ...options });
const clock = (iso) => new Date(iso).toLocaleString(lang(), { timeZone: 'Europe/Paris', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const HOMES = { LiftRadar: 'https://liftradar.eu', 'open-piste': 'https://open-piste.raed.workers.dev', 'Open-Meteo': 'https://open-meteo.com', 'Météo-France via LiftRadar': 'https://meteofrance.com' };
const age = (o) => [HOMES[o.source] ? link(o.source, HOMES[o.source]) : o.source, o.ok ? `, ${o.reportedAt ? `${clock(o.reportedAt)} ${T.reported}` : `${clock(o.readAt)} ${T.read}`}${o.stale ? ` (${T.stale})` : ''}` : `, ${T.missing}`];

function tabs(id, options) {
  $(id).replaceChildren(...options.map((value) => {
    const b = button('', () => { if (S[id] !== value) { S[id] = value; if (id === 'colour') recolour(); else load(); } }, T[value]);
    b.setAttribute('aria-pressed', S[id] === value);
    return b;
  }));
}
function chrome() {
  T = TEXT[S.lang];
  document.documentElement.lang = S.lang === 'zh' ? 'zh-CN' : 'en';
  for (const e of document.querySelectorAll('[data-label]')) e.setAttribute('aria-label', T[e.dataset.label]);
  $('resort').replaceChildren(...resorts.map((r) => Object.assign(el('option', '', r.name), { value: r.id, selected: r.id === S.resort })));
  tabs('discipline', ['snowboard', 'ski']); tabs('level', ['beginner', 'intermediate', 'advanced']);
  $('lang').textContent = S.lang === 'zh' ? 'EN' : '中文';
  $('hint').textContent = matchMedia('(hover: hover)').matches ? T.hint : T.hintTouch; $('more').textContent = `${T.more} ↓`; $('all').textContent = T.all; $('in').setAttribute('aria-label', T.zoomIn); $('out').setAttribute('aria-label', T.zoomOut);
  $('mountain').setAttribute('aria-label', T.mountain(resorts.find((r) => r.id === S.resort).name));
}

const grade = (d) => el('i', `grade ${d ?? ''}`);
/** What the lines on the mountain mean, with a switch between the two ways to colour them. */
function legend() {
  const line = (c, text) => el('li', '', el('i', c), text), known = data.detail.ok;
  tabs('colour', ['fit', 'grade']);
  $('legend').replaceChildren(...(S.colour === 'grade' ? ['green', 'blue', 'red', 'black'].map((d) => line(d, T[d])) : [line('good', T.good), line('plain', known ? T.otherOpen : T.otherAll), ...(S.discipline === 'snowboard' ? [line('warn', T.longFlat)] : S.level === 'beginner' ? [line('warn', T.tooSteep)] : [])]), line('closed', known ? T.closedLine : T.noGrade));
}

/** The number that decides about a piste: its longest flat if that is the problem, else its steepest part. */
function figure(p) {
  const key = p.issue === 'flat' ? 'flatM' : 'maxPct', run = runsOf(p).reduce((a, r) => (!a || r[key] > a[key] ? r : a), null);
  return run && { run, flat: key === 'flatM', text: key === 'flatM' ? `${run.flatM} m` : `${run.maxPct}%` };
}
function profile(run, issue) {
  const w = 600, h = 100, z = run.profile, n = z.length - 1, top = Math.max(...z), low = Math.min(...z);
  const at = (i) => { const a = Math.min(n - 1, Math.floor(i)); return z[a] + (z[a + 1] - z[a]) * (i - a); };
  const line = (a, b) => [a, ...Array.from({ length: n + 1 }, (_, i) => i).filter((i) => i > a && i < b), b].map((i) => `${((i / n) * w).toFixed(1)} ${(6 + ((top - at(i)) / (top - low || 1)) * (h - 14)).toFixed(1)}`).join('L');
  const part = ([a, b]) => `M${line(Math.max(0, (a / run.lengthM) * n), Math.min(n, (b / run.lengthM) * n))}`;
  const g = svg('svg', { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none', class: 'profile', role: 'img', 'aria-label': T.range(z[0], z[n]) },
    svg('path', { d: `M0 ${h}L${line(0, n)}L${w} ${h}Z`, class: 'area' }), svg('path', { d: `M${line(0, n)}`, class: 'ground' }), svg('path', { d: part(run.steepAt), class: issue === 'steep' ? 'steep bad' : 'steep' }));
  if (S.discipline === 'snowboard' && run.flatM >= 100) g.append(svg('path', { d: part(run.flatAt), class: 'bad' }));
  return [g, el('div', 'ends', el('span', '', `${z[0]} m`), el('span', '', `${z[n]} m`))];
}

function run() {
  const box = $('run');
  if (!picked) { box.replaceChildren(data.detail.ok && !choice().length ? el('p', 'sub', T.noPistes) : ''); return; }
  const p = picked, f = figure(p), fact = (k, v, c) => el('div', c, el('dt', '', k), el('dd', '', v));
  const shut = running(p.state) ? null : p.state === 'unknown' ? (data.detail.ok ? T.notReported : T.stateUnknown) : T[p.state];
  const known = [T[p.difficulty] ?? T.noGrade, p.grooming === 'none' ? T.ungroomed : T[{ groomed: 'groomed', partial: 'partial' }[p.grooming]]].filter(Boolean);
  const line = el('p', 'sub', shut && el('b', '', shut), shut && ' · ', el('b', p.verdict, T[p.verdict]), ' · ', grade(p.difficulty), known.join(' · '));
  if (!f) { box.replaceChildren(el('h2', '', nice(p)), line, el('p', 'sub', p.reasons.join(T.stop))); return; }
  const r = f.run, flat = S.discipline === 'snowboard' && r.flatM >= 100;
  box.replaceChildren(el('h2', '', nice(p)), line, p.runs.length > 1 ? el('p', 'sub', T.parts(p.runs.length, f.flat)) : '', el('p', 'big', el('b', '', f.text), el('span', '', f.flat ? T.flatNow : T.steepest)), ...profile(r, p.issue),
    el('dl', 'facts', fact(T.length, `${r.lengthM} m`), fact(T.drop, `${r.dropM} m`), f.flat ? fact(T.steepest, `${r.maxPct}%`) : fact(T.flat, `${r.flatM} m`, flat ? 'bad' : '')));
}
function list() {
  const few = { good: 6, avoid: 4, ok: 0, unknown: 0 };
  $('list').replaceChildren(...['good', 'avoid', 'ok', 'unknown'].flatMap((v) => {
    const all = of(v), some = opened.has(v) ? all : all.slice(0, few[v]);
    if (!all.length) return [];
    const rows = some.map((p) => {
      const b = button(p === picked ? 'on' : '', () => pick(p), el('span', '', grade(p.difficulty), nice(p)), el('em', '', figure(p)?.text ?? ''));
      b.setAttribute('aria-pressed', p === picked);
      b.title = [T[p.difficulty] ?? T.noGrade, ...p.reasons].join(T.stop);
      return el('li', '', b);
    });
    const more = all.length > few[v] ? button('more', () => { opened.has(v) ? opened.delete(v) : opened.add(v); list(); }, opened.has(v) ? T.showLess : T.showAll(all.length)) : null;
    return [el('h2', '', T.heading(T[v], all.length)), el('ul', v, ...rows), more].filter(Boolean);
  }));
}

function stats() {
  const d = data.summary.data?.state === 'no_report' ? null : data.summary.data, a = data.avalanche.data, hours = data.weather.data;
  const stat = (name, value, note) => el('div', '', el('dt', '', name), el('dd', '', el('b', '', value ?? '–'), el('small', '', value === null || value === undefined ? T.none : note ?? '')));
  const number = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 }, low = a?.bands.length > 1 ? a.bands.find((b) => b.toM) : null;
  const now = Date.now(), next = hours?.filter((h) => { const t = new Date(h.time).getTime(); return t >= now && t < now + 864e5; }) ?? [];
  const top = d?.snowSummitCm ?? null, base = d?.snowBaseCm ?? null;
  $('stats').replaceChildren(
    stat(T.lifts, d?.liftsOpen?.toString(), `/ ${d?.liftsTotal ?? '?'}`), stat(T.pistes, d?.pistesOpen?.toString(), `/ ${d?.pistesTotal ?? '?'}`),
    top === null && base !== null ? stat(T.snowBase, String(base), 'cm') : stat(T.snow, top?.toString(), `cm${base === null ? '' : S.lang === 'zh' ? `，${T.base} ${base}` : `, ${T.base} ${base}`}`),
    stat(T.newSnow, next.length ? next.reduce((s, h) => s + (h.snowfallCm ?? 0), 0).toFixed(0) : null, `cm${S.lang === 'zh' ? '，' : ', '}${T.gust} ${Math.max(0, ...next.map((h) => h.gustKmh ?? 0)).toFixed(0)} km/h`),
    stat(T.avalanche, a ? String(a.level) : null, `/ 5${low && number[low.level] ? `${S.lang === 'zh' ? '，' : ', '}${T.below(low.toM, number[low.level])}` : ''}`),
    stat(T.today, T[data.crowd[0].level], T.guess));
}
function crowd() {
  const days = data.crowd, height = { quiet: 0.25, medium: 0.5, busy: 0.75, peak: 1 };
  const chart = el('ol', 'days', ...days.map((c, i) => {
    const bar = el('i'); bar.style.height = `${height[c.level] * 100}%`;
    const b = button(c.level, () => { day = i; crowd(); }, el('span', '', on(c.date, { weekday: 'short' })), el('span', 'date', String(+c.date.slice(8))), el('span', 'bar', bar), el('em', '', T[c.level]));
    b.setAttribute('aria-pressed', i === day);
    return el('li', '', b);
  }));
  const log = el('div', 'log', el('span', '', T.actual), ...['quiet', 'medium', 'busy', 'peak'].map((l) => {
    const b = button('', async () => {
      const mine = data;
      try { await api.note(mine.resort.id, l); } catch { $('message').textContent = T.failed; return; }
      mine.noted = l; if (mine === data) crowd();
    }, T[l]);
    b.setAttribute('aria-pressed', data.noted === l);
    return b;
  }), data.noted ? el('small', '', api.here ? T.notedHere : T.noted) : null);
  $('crowd').replaceChildren(el('h2', '', T.crowd), chart, el('p', 'note', `${days[day].reasons.join(T.stop)}${S.lang === 'zh' ? '。' : '. '}${T.crowdNote}`), log);
}
function compare(reports) {
  const cell = (v, c) => el('td', c, v);
  $('resorts').replaceChildren(el('h2', '', T.resorts), el('div', 'scroll', el('table', '', el('thead', '', el('tr', '', ...[T.resort, T.lifts, T.pistes, T.depth, T.avalanche, T.good].map((x) => el('th', '', x)))),
    el('tbody', '', ...resorts.map((r) => {
      const x = reports.get(r.id), d = x?.summary.data, none = d?.state === 'no_report', depth = d?.snowSummitCm ?? d?.snowBaseCm;
      const go = button('', () => { if (S.resort !== r.id) { S.resort = r.id; load(); } scrollTo({ top: 0 }); }, r.name);
      return el('tr', r.id === S.resort ? 'here' : '', el('th', '', go), ...(!x ? ['…', '', '', '', ''].map((v) => cell(v)) : [
        cell(!d ? '–' : none ? T.noReport : `${d.liftsOpen ?? '?'}/${d.liftsTotal ?? '?'}`), cell(!d || none ? '–' : `${d.pistesOpen ?? '?'}/${d.pistesTotal ?? '?'}`), cell(none || depth === null || depth === undefined ? '–' : `${depth} cm`),
        cell(x.avalanche.data ? T.levelOf(x.avalanche.data.level) : '–'), cell(x.detail.ok ? T.count(x.pistes.filter((p) => running(p.state) && p.verdict === 'good').length) : '–')]));
    })))));
}
function notices() {
  $('notices').replaceChildren(el('h2', '', T.notices), data.notices.length ? el('ul', '', ...data.notices.map(([subject, text]) => el('li', '', el('b', '', subject), text))) : el('p', 'note', T.noNotices),
    ...data.resort.bulletins.map((b) => el('p', '', link(`${T.bulletin(b.name)} ›`, b.url))), link(`${T.website} ›`, data.resort.website));
  $('sources').replaceChildren(...[[T.status, age(data.summary.origin)], [T.pisteList, age(data.detail)], [T.avalanche, age(data.avalanche.origin)], [T.weather, age(data.weather.origin)]].map(([k, v]) => el('span', '', `${k}: `, ...v)),
    el('span', '', `${T.map}: © `, link('OpenStreetMap', 'https://www.openstreetmap.org/copyright'), ' (ODbL), ', link('OpenSkiData', 'https://openskidata.org')), el('span', '', `${T.relief}: IGN LiDAR HD, Copernicus DEM (© DLR, Airbus, EU / ESA)`),
    el('span', '', T.safety), link(T.code, 'https://github.com/RedCarpG/piste-scout'));
}

function drawing() {
  const state = new Map(data.lifts.filter((l) => l.line).map((l) => [l.line, running(l.state)])), pistes = choice(), runs = new Map();
  for (const r of terrain.pistes) { const p = pistes.find((x) => x.runs.includes(r.id)); runs.set(r.id, { look: p ? (p.verdict === 'good' ? 'good' : 'plain') : 'closed', mark: p?.verdict !== 'avoid' ? null : p.issue === 'flat' ? (r.flatM >= 100 ? 'flat' : null) : p.issue === 'steep' && S.level === 'beginner' ? 'steep' : null, grade: r.difficulty }); }
  const names = [picked, ...of('good').filter((p) => p !== picked), ...of('avoid').filter((p) => p !== picked && p.issue === 'flat')].filter((p) => p?.runs.length).map((p) => ({ text: nice(p), ids: p.runs, kind: p.verdict, grade: p.difficulty }));
  return { runs, lifts: new Map(terrain.lifts.map((l) => [l.id, data.detail.ok ? state.get(l.id) ?? false : true])), names, grades: S.colour === 'grade' };
}
function recolour() { keep(); legend(); mountain?.show(drawing()); }
const keep = () => localStorage.setItem('piste-scout', JSON.stringify(S));
function pick(p, move = true) {
  picked = p;
  run(); list();
  mountain?.show(drawing());
  mountain?.choose(p?.runs ?? [], p?.verdict === 'avoid', move);
}

let shown = null;
async function load() {
  keep(); chrome();
  const mine = ++turn, rider = { discipline: S.discipline, level: S.level }, ask = (id) => api.report(id, rider, S.lang);
  $('message').textContent = T.loading;
  try {
    const [d, t] = await Promise.all([ask(S.resort), terrain?.resort === S.resort ? terrain : api.terrain(S.resort)]);
    if (mine !== turn) return; // a later choice is already loading
    const same = data?.resort.id === d.resort.id, sameRider = same && data.rider.discipline === d.rider.discipline && data.rider.level === d.rider.level, name = picked?.name, id = picked?.runs[0];
    data = d; terrain = t;
    if (!same) day = 0;
    if (!sameRider) opened = new Set();
    picked = (sameRider && (d.pistes.find((p) => p.name === name) ?? (id && alone(id)))) || longest(of('good')) || longest(of('ok')) || choice()[0] || null;
    const o = d.summary.origin;
    $('when').textContent = `${on(d.crowd[0].date, { month: 'long', day: 'numeric', weekday: 'long' })}${o.ok ? ` · ${clock(o.reportedAt ?? o.readAt)} ${o.reportedAt ? T.reported : T.read}` : ''}`;
    stats(); crowd(); notices(); legend(); run(); list();
    if (mountain && shown !== t.resort) { await mountain.load(t, d.resort.view, drawing()); shown = t.resort; if (mine !== turn) return; }
    pick(picked, false);
    if (mountain && same && !sameRider) mountain.home();
    $('message').textContent = !mountain ? T.noView : d.detail.ok ? '' : T.noStatus;
    document.body.dataset.ready = S.resort;
    const reports = new Map([[d.resort.id, d]]);
    compare(reports);
    await Promise.all(resorts.filter((r) => r.id !== d.resort.id).map((r) => ask(r.id).then((x) => { reports.set(r.id, x); if (mine === turn) compare(reports); }, () => {})));
    if (mine === turn) document.body.dataset.compared = S.resort;
  } catch (e) {
    if (mine === turn) $('message').textContent = T.failed;
    console.error(e);
  }
}
$('resort').onchange = (e) => { S.resort = e.target.value; load(); };
$('lang').onclick = () => { S.lang = S.lang === 'zh' ? 'en' : 'zh'; load(); };
$('all').onclick = () => mountain?.home(); $('in').onclick = () => mountain?.zoom(0.7); $('out').onclick = () => mountain?.zoom(1.43);
$('mountain').addEventListener('turned', () => { $('hint').hidden = true; }, { once: true });
$('more').onclick = () => $('stats').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
if (!mountain) $('camera').hidden = $('key').hidden = true;
load();
