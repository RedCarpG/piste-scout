import { createMap, DIFFICULTY, FIT, FLAT } from '/map.js';
import { TEXT } from '/text.js';

const $ = (id) => document.getElementById(id);
/** Elements are built from text, never from HTML: names come from other websites. */
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };

const saved = (() => { try { return JSON.parse(localStorage.getItem('piste-scout')) ?? {}; } catch { return {}; } })();
const { defaults, resorts } = await (await fetch('/api/resorts')).json();
const one = (allowed, ...values) => values.find((v) => allowed.includes(v)) ?? allowed[0];
const S = {
  resort: one(resorts.map((r) => r.id), saved.resort, defaults.resort),
  discipline: one(['snowboard', 'ski'], saved.discipline, defaults.discipline),
  level: one(['beginner', 'intermediate', 'advanced'], saved.level, defaults.level, 'intermediate'),
  lang: one(['zh', 'en'], saved.lang, defaults.lang, navigator.language.startsWith('zh') ? 'zh' : 'en'),
  colour: one(['difficulty', 'fit'], saved.colour),
};
let T = TEXT[S.lang], terrain = null, data = null, picked = null, turn = 0;
const map = createMap('map', (id) => pick(id && rowOf(id) ? { row: rowOf(id) } : id ? { run: id } : null));

const rowOf = (id) => data?.pistes.find((p) => p.runs.includes(id));
const running = (s) => s === 'open' || s === 'scheduled';
const grade = (p) => rowOf(p.id)?.difficulty ?? p.difficulty;
const colourOf = (p) => (S.colour === 'fit' ? FIT[rowOf(p.id)?.verdict ?? 'unknown'] : DIFFICULTY[grade(p) ?? 'none']);
const stateText = (s) => (s === 'unknown' ? T.stateUnknown : T[s]);
const clock = (iso) => new Date(iso).toLocaleString(S.lang === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: 'Europe/Paris', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const source = (o) => el('small', { className: o.stale ? 'src old' : 'src' },
  o.ok ? `${o.source} · ${o.reportedAt ? `${T.reported} ${clock(o.reportedAt)}` : `${T.read} ${clock(o.readAt)}`}${o.stale ? ` · ${T.stale}` : ''}` : o.source);

function segment(id, options) {
  $(id).replaceChildren(...options.map(([value, text]) => {
    const b = el('button', { type: 'button', onclick: () => { if (S[id] !== value) { S[id] = value; id === 'colour' ? (store(), chrome(), redraw()) : load(); } } }, text);
    b.setAttribute('aria-pressed', S[id] === value);
    return b;
  }));
}
const store = () => localStorage.setItem('piste-scout', JSON.stringify(S));

function chrome() {
  T = TEXT[S.lang];
  document.documentElement.lang = S.lang === 'zh' ? 'zh-CN' : 'en';
  for (const e of document.querySelectorAll('[data-label]')) e.setAttribute('aria-label', T[e.dataset.label]);
  $('resort').replaceChildren(...resorts.map((r) => el('option', { value: r.id, selected: r.id === S.resort }, r.name)));
  segment('discipline', [['snowboard', T.snowboard], ['ski', T.ski]]);
  segment('level', [['beginner', T.beginner], ['intermediate', T.intermediate], ['advanced', T.advanced]]);
  segment('colour', [['difficulty', T.byDifficulty], ['fit', T.byFit]]);
  $('lang').textContent = S.lang === 'zh' ? 'EN' : '中文';
  const key = (colour, text, cls = '') => { const i = el('i', { className: cls }); i.style.background = colour; return el('li', {}, i, text); };
  const live = data?.detail.ok ?? true;
  $('legend').replaceChildren(
    ...(S.colour === 'fit' ? (live ? ['good', 'ok', 'avoid'] : []).map((k) => key(FIT[k], T[k])) : ['green', 'blue', 'red', 'black'].map((k) => key(DIFFICULTY[k], T[k]))),
    key('#9aa5b5', live ? T.closedLine : T.noStatus, 'thin'), ...(live ? [key(FLAT, T.flatLine)] : []), key('#2b3444', T.lift, 'thin'));
}

function today() {
  const d = data.summary.data, a = data.avalanche.data, box = $('today'), dl = el('dl');
  const row = (name, value, o) => dl.append(el('dt', {}, name), el('dd', {}, value, o ? source(o) : null));
  const n = (x) => (x === null ? T.noReport : `${x.open ?? '?'} / ${x.total ?? '?'}`);
  const state = !d ? T.unavailable : { open: T.resortOpen, closed: T.resortClosed, no_report: T.noReport }[d.state];
  row(T.status, state, data.summary.origin);
  if (d && d.state !== 'no_report') {
    row(T.lifts, n({ open: d.liftsOpen, total: d.liftsTotal }));
    row(T.pistes, n({ open: d.pistesOpen, total: d.pistesTotal }));
    const cm = [[T.top, d.snowSummitCm], [T.base, d.snowBaseCm]].filter(([, v]) => v !== null).map(([k, v]) => `${k} ${v} cm`).join(S.lang === 'zh' ? '，' : ', ');
    row(T.snow, cm || T.unavailable);
  }
  const bands = a?.bands.length > 1 ? a.bands.map((b) => `${b.toM ? `< ${b.toM} m` : `> ${b.fromM} m`}: ${{ low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 }[b.level] ?? '?'}`).join(S.lang === 'zh' ? '，' : ', ') : '';
  row(T.avalanche, a ? `${a.level} / 5${bands ? ` (${bands})` : ''}` : T.unavailable, data.avalanche.origin);
  if (data.weather.data) {
    const now = Date.now(), h = data.weather.data.filter((x) => { const t = new Date(x.time).getTime(); return t >= now && t < now + 864e5; });
    const snow = h.reduce((s, x) => s + (x.snowfallCm ?? 0), 0), gust = Math.max(0, ...h.map((x) => x.gustKmh ?? 0));
    row(T.wind, `${T.newSnow} ${snow.toFixed(0)} cm · ${T.gust} ${gust.toFixed(0)} km/h`, data.weather.origin);
  } else row(T.wind, T.unavailable, data.weather.origin);
  box.replaceChildren(dl, el('a', { href: data.resort.website, target: '_blank', rel: 'noreferrer' }, `${T.website} ›`));
}

let day = 0;
function crowd() {
  const days = data.crowd, names = el('ol', { className: 'days' }), why = el('p', { className: 'why' });
  const show = () => {
    why.textContent = days[day].reasons.join(S.lang === 'zh' ? '；' : '; ');
    [...names.children].forEach((li, i) => li.firstChild.setAttribute('aria-pressed', i === day));
  };
  for (const [i, c] of days.entries()) {
    const date = new Date(`${c.date}T12:00:00Z`), f = (o) => date.toLocaleDateString(S.lang === 'zh' ? 'zh-CN' : 'en-GB', { timeZone: 'UTC', ...o });
    names.append(el('li', {}, el('button', { type: 'button', className: c.level, onclick: () => { day = i; show(); } },
      el('span', {}, f({ weekday: 'short' })), el('b', {}, String(date.getUTCDate())), el('em', {}, T[c.level]))));
  }
  const log = el('div', { className: 'log' }, el('span', {}, T.actual), ...['quiet', 'medium', 'busy', 'peak'].map((l) => {
    const b = el('button', { type: 'button', onclick: async () => {
      const res = await fetch('/api/crowd-log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ resort: data.resort.id, actual: l }) }).catch(() => null);
      if (!res?.ok) { $('message').textContent = T.failed; return; }
      data.noted = l; crowd();
    } }, T[l]);
    b.setAttribute('aria-pressed', data.noted === l);
    return b;
  }), data.noted ? el('small', {}, T.noted) : null);
  $('crowd').replaceChildren(el('h2', {}, T.crowd), names, why, log, el('small', { className: 'src' }, T.crowdNote));
  show();
}

function list() {
  const open = data.pistes.filter((p) => running(p.state)), box = $('pistes');
  if (!data.detail.ok) { box.replaceChildren(el('h2', {}, T.openPistes), el('p', {}, T.noList)); return; }
  const groups = ['good', 'ok', 'avoid', 'unknown'].map((v) => [v, open.filter((p) => p.verdict === v)]).filter(([, rows]) => rows.length);
  box.replaceChildren(el('h2', {}, `${T.openPistes} (${open.length})`), source(data.detail), ...(open.length ? [] : [el('p', {}, T.noPistes)]),
    ...groups.map(([v, rows]) => el('div', { className: `group ${v}` }, el('h3', {}, `${T[v]} (${rows.length})`), el('ul', {}, ...rows.map((p) => {
      const dot = el('i', { title: T[p.difficulty] ?? T.noGrade }); dot.style.background = DIFFICULTY[p.difficulty ?? 'none'];
      const b = el('button', { type: 'button', disabled: !p.runs.length, onclick: () => pick({ row: p }, true) }, dot, el('span', {}, p.name), el('small', {}, p.reasons.join(S.lang === 'zh' ? '；' : '; ')));
      return el('li', {}, b);
    })))));
}

function pick(target, move = false) {
  picked = target;
  const card = $('card'), ids = target?.row?.runs ?? (target ? [target.run] : []);
  map.pick(ids, colourOf, move);
  card.hidden = !target;
  if (!target) return;
  const runs = terrain.pistes.filter((p) => ids.includes(p.id)), row = target.row, top = (k) => Math.max(...runs.map((p) => p[k]));
  const long = runs.reduce((a, p) => (p.lengthM > a.lengthM ? p : a)), g = row?.difficulty ?? long.difficulty;
  const fact = (k, v, c) => { const dt = el('dt', {}, T[k]); if (c) { const i = el('i'); i.style.background = c; dt.prepend(i); } return el('div', {}, dt, el('dd', {}, v)); };
  const dot = el('i'); dot.style.background = DIFFICULTY[g ?? 'none'];
  const close = el('button', { type: 'button', className: 'x', onclick: () => pick(null) }, '×'); close.setAttribute('aria-label', T.close);
  card.replaceChildren(close, el('h2', {}, dot, row?.name ?? (long.name || T.noGrade)),
    el('p', {}, [row ? stateText(row.state) : T.noStatus, T[g] ?? T.noGrade, row && row.grooming !== 'unknown' ? T[row.grooming] : null].filter(Boolean).join(' · ')),
    row ? el('p', { className: `verdict ${row.verdict}` }, el('b', {}, T[row.verdict]), ` ${row.reasons.join(S.lang === 'zh' ? '；' : '; ')}`) : null,
    el('dl', {}, fact('length', `${long.lengthM} m`), fact('drop', `${long.dropM} m`), fact('steepest', `${top('maxPct')}%`, '#7c1fd1'), fact('flat', `${top('flatM')} m`, top('flatM') >= 100 ? FLAT : null), fact('aspect', T.aspects[long.aspect])));
  if (move && matchMedia('(max-width: 800px)').matches) $('stage').scrollIntoView({ block: 'start' });
}

function redraw() {
  const lifts = new Map(data.lifts.filter((l) => l.line).map((l) => [l.line, l.state]));
  map.draw(terrain, colourOf, (id) => rowOf(id)?.state, (id) => lifts.get(id));
  if (picked) pick(picked);
}

async function load() {
  store(); chrome();
  const mine = ++turn, q = new URLSearchParams({ discipline: S.discipline, level: S.level, lang: S.lang });
  $('message').textContent = T.loading;
  try {
    const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
    const [d, t] = await Promise.all([get(`/api/resorts/${S.resort}?${q}`), terrain?.resort === S.resort ? terrain : get(`/terrain/${S.resort}.json`)]);
    if (mine !== turn) return; // a later choice is already loading
    const same = data?.resort.id === d.resort.id, name = picked?.row?.name;
    data = d; terrain = t;
    picked = !same ? null : name ? { row: d.pistes.find((p) => p.name === name) } : picked;
    if (picked && !picked.row && !picked.run) picked = null;
    if (!same) { day = 0; pick(null); }
    $('message').textContent = '';
    chrome(); today(); crowd(); list();
    await map.terrain(t);
    redraw();
    document.body.dataset.ready = S.resort;
  } catch (e) {
    if (mine === turn) $('message').textContent = T.failed;
    console.error(e);
  }
}
$('resort').onchange = (e) => { S.resort = e.target.value; load(); };
$('lang').onclick = () => { S.lang = S.lang === 'zh' ? 'en' : 'zh'; load(); };
addEventListener('keydown', (e) => { if (e.key === 'Escape') pick(null); });
load();
