import { api } from './api.js';
import { createDetails } from './details.js';
import { createMountain, PHONE } from './mountain.js';
import { dial, ring } from './compass.js';
import { sheet } from './next.js';
import { TEXT } from './text.js';
import { falls } from './weather.js';

const $ = (id) => document.getElementById(id);
/** Elements are built from text, never from HTML: names come from other websites. */
const el = (tag, className, ...kids) => { const e = document.createElement(tag); if (className) e.className = className; e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const link = (text, href) => Object.assign(el('a', '', text), { href, target: '_blank', rel: 'noreferrer' });
const button = (className, onclick, ...kids) => Object.assign(el('button', className, ...kids), { type: 'button', onclick });
/** Closes the list that is open, or null. */
let unlist = null;
/**
 * A list to choose one from, drawn by the page: the browser's own cannot be dressed in the three looks. groups: [heading or '', [[value, text], …]].
 * Arrow keys, Home, End and letters move; Enter chooses; Escape closes. While open the list hangs on the body, so no panel cuts it off.
 */
function chooser(className, label, value, groups, onchange, empty = '') {
  const flat = groups.flatMap(([, options]) => options), text = flat.find(([v]) => v === value)?.[1] ?? empty, items = [];
  const list = el('ul', className === 'two' ? 'picklist two' : 'picklist'), face = button('', () => (box.classList.contains('open') ? shut(true) : open()), el('span', '', text)), box = el('div', `pick ${className}`, face, list);
  list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', label); list.tabIndex = -1;
  face.setAttribute('aria-label', `${label}: ${text}`); face.setAttribute('aria-haspopup', 'listbox'); face.setAttribute('aria-expanded', 'false');
  let at = Math.max(0, flat.findIndex(([v]) => v === value)), typed = '', last = 0;
  const point = (i) => { items[at]?.classList.remove('at'); at = (i + items.length) % items.length; items[at]?.classList.add('at'); };
  const choose = (v) => { shut(true); if (v !== value) onchange(v); };
  for (const [i, [name, options]] of groups.entries()) {
    if (name) list.append(Object.assign(el('li', i === Math.ceil(groups.length / 2) ? 'group second' : 'group', name), { role: 'presentation' }));
    for (const [v, t] of options) {
      const li = el('li', v === value ? 'on' : '', t); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(v === value));
      li.onclick = () => choose(v); li.onpointermove = () => point(items.indexOf(li)); items.push(li); list.append(li);
    }
  }
  const outside = (e) => { if (!box.isConnected || (!box.contains(e.target) && !list.contains(e.target))) shut(false); }, moved = (e) => { if (e.target !== list) shut(false); };
  function open() {
    const r = face.getBoundingClientRect(), below = innerHeight - r.bottom - 14, up = below < 220 && r.top > below, wide = Math.min(innerWidth - 16, Math.max(r.width, className === 'two' ? 400 : 230));
    Object.assign(list.style, { left: `${Math.max(8, Math.min(r.left, innerWidth - wide - 8))}px`, minWidth: `${wide}px`, maxWidth: `${innerWidth - 16}px`, top: up ? 'auto' : `${r.bottom + 6}px`, bottom: up ? `${innerHeight - r.top + 6}px` : 'auto', maxHeight: `${Math.max(160, (up ? r.top - 14 : below))}px` });
    document.body.append(list); list.style.left = `${Math.max(8, Math.min(r.left, innerWidth - list.offsetWidth - 8))}px`; box.classList.add('open'); unlist = () => shut(true); face.setAttribute('aria-expanded', 'true'); point(at); list.focus({ preventScroll: true }); items[at]?.scrollIntoView({ block: 'nearest' });
    addEventListener('pointerdown', outside, true); addEventListener('resize', moved); addEventListener('scroll', moved, true);
  }
  function shut(back) {
    removeEventListener('pointerdown', outside, true); removeEventListener('resize', moved); removeEventListener('scroll', moved, true);
    box.classList.remove('open'); unlist = null; face.setAttribute('aria-expanded', 'false'); if (box.isConnected) box.append(list); else list.remove();
    if (back) face.focus();
  }
  face.onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!box.classList.contains('open')) open(); } };
  list.onkeydown = (e) => {
    const step = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (step !== undefined) { point(step); items[at].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' || e.key === ' ') choose(flat[at][0]);
    else if (e.key === 'Escape') shut(true);
    else if (e.key === 'Tab') { shut(true); return; }
    else if (e.key.length === 1) { typed = (e.timeStamp - last < 700 ? typed : '') + e.key.toLowerCase(); last = e.timeStamp; const i = flat.findIndex(([, t]) => t.toLowerCase().startsWith(typed)); if (i >= 0) { point(i); items[at].scrollIntoView({ block: 'nearest' }); } return; }
    else return;
    e.preventDefault();
  };
  return box;
}
const svg = (tag, attributes, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v); e.append(...kids); return e; };

const saved = (() => { try { return JSON.parse(localStorage.getItem('piste-scout')) ?? {}; } catch { return {}; } })();
const { defaults, resorts } = await api.resorts();
const one = (allowed, ...values) => values.find((v) => allowed.includes(v)) ?? allowed[0];
const S = {
  resort: one(resorts.map((r) => r.id), saved.resort, defaults.resort),
  discipline: one(['snowboard', 'ski'], saved.discipline, defaults.discipline),
  level: one(['beginner', 'intermediate', 'advanced'], saved.level, defaults.level, 'intermediate'),
  colour: one(['fit', 'grade'], saved.colour),
  /** Whether pistes are judged for the reader's board and level. Off at first: then all of them are shown alike, by grade. */
  suit: saved.suit === true,
  rental: saved.rental === true, fun: saved.fun === true, // off at first: they are many
  cams: typeof saved.cams === 'boolean' ? saved.cams : null, // null: shown where there is room
  bus: saved.bus !== false, train: saved.train !== false,
  mode: one(['pistes', 'route'], saved.mode),
  /** Resort -> the part shown, as the number of its entrance; -1 is the whole resort. */
  part: Object(saved.part),
  /** Resort -> stops of the route, see src/route.ts. */
  stops: Object(saved.stops),
  /** 'night', 'day' or 'map'; null follows the computer: day when it is set to light, else night. */
  look: ['night', 'day', 'map'].includes(saved.look) ? saved.look : null,
  /** Panels put away at the side of the window. */
  noKey: saved.noKey === true, noList: saved.noList === true,
  lang: one(['zh', 'en'], saved.lang, defaults.lang, navigator.language.startsWith('zh') ? 'zh' : 'en'),
};
// The first page stands over everything until the mountain is drawn. Its bar is true: each part counts for about the share of the wait it is.
// Choosing another resort covers the picture in the same way (`#shift`), so that nothing half done shows: not the old mountain under new names, nor the plain ground before its houses. The rest of the page stays, and so does the name to choose another by.
const veil = $('veil'), shift = $('shift'), PARTS = { code: 0.1, data: 0.2, map: 0.1, relief: 0.3, detail: 0.2, picture: 0.1 };
let got = { code: 1 }, covered = false, coveredAt = 0, board = veil;
function progress(part, share = 1) {
  if (!board || board.classList.contains('done')) return;
  got[part] = Math.max(got[part] ?? 0, share);
  board.querySelector('i').style.transform = `scaleX(${Object.entries(PARTS).reduce((sum, [k, w]) => sum + w * (got[k] ?? 0), 0).toFixed(3)})`;
  const next = Object.keys(PARTS).find((k) => (got[k] ?? 0) < 1);
  if (!board.dataset.failed) board.querySelector('p').textContent = !next ? '' : next === 'relief' ? T.veil.relief(Math.round((got.relief ?? 0) * 100)) : T.veil[next];
}
function unveil() {
  if (!veil || veil.classList.contains('done')) return;
  // Two pictures later the mountain is on the screen, and the veil can fade over it.
  requestAnimationFrame(() => requestAnimationFrame(() => { veil.classList.add('done'); setTimeout(() => veil.remove(), 700); }));
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/** The resorts by the part of the Alps they are in, as in the menu, the comparison and the list of snow depths. */
const byRegion = () => [...Map.groupBy(resorts, (r) => r.region)].map(([region, rs]) => [T.regions[region], rs]);
/** The name of the resort, which is also where another is chosen. It says the one asked for, also while that is still on its way. */
const named = () => $('resort').replaceChildren(chooser('two', T.resort, S.resort, byRegion().map(([name, rs]) => [name, rs.map((r) => [r.id, r.name])]), (v) => { S.resort = v; load(); }));
/** Whether the camera can travel to the resort asked for instead of the picture being covered: through the valley both share, or over the wider mountains once those have arrived. */
const near = () => { const to = resorts.find((r) => r.id === S.resort)?.group ?? ''; return shown === data?.resort.id && !!mountain?.passable(data.resort.group === to ? to : ''); };
let passing = false;
function cover() {
  if (!covered) coveredAt = performance.now();
  passing = near(); if (passing) mountain.rise();
  covered = true; board = shift; got = { code: 1 };
  // The journey's own look stays on the card while it fades away afterwards, or its ground colour would flash over the whole mountain.
  delete shift.dataset.failed; shift.toggleAttribute('data-pass', passing); for (const b of shift.querySelectorAll('button')) b.hidden = true;
  shift.querySelector('strong').textContent = resorts.find((r) => r.id === S.resort)?.name ?? '';
  shift.setAttribute('aria-hidden', 'false'); document.body.dataset.shifting = passing ? 'pass' : ''; named();
  progress('code');
}
function uncover() {
  if (!covered) return;
  covered = false; passing = false; shift.setAttribute('aria-hidden', 'true'); mountain?.land();
  // Two pictures later the new mountain is on the screen.
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!covered) delete document.body.dataset.shifting; }));
}
let T = TEXT[S.lang], terrain = null, data = null, picked = null, turn = 0, topic = null, reports = new Map(), opened = new Set();
let mountain = null;
/** Whether only the mountain is shown, and whether something chosen since then says what it is. See only(). */
let bare = false, told = false;
try { mountain = createMountain($('mountain'), $('tags'), (id) => { answer(id); if (id?.startsWith('camera:')) { watch(+id.slice(7)); return; } if (id?.startsWith('halt:')) { travel(id); return; } if (/^(rental|fun):/.test(id ?? '')) { const [k, i] = id.split(':'); if (live === k) spotlight(+i); else serve(id); return; } if (live !== null) { unwatch(); if (!id) return; } if (!id) { leave(); return; } if (id.startsWith('entrance:')) { arrive(+id.slice(9)); return; } if (id.startsWith('place:')) { stand(id.slice(6), small.matches && mountain.camera.far > 5600); return; } const p = found(id); if (p) pick(p, innerWidth <= 760 && mountain.camera.far > 5600); }, ['#scene > header', '#bar', '#links', '#mode', '#camera', '#compass', '#key', '#run', '#list', '#more'].map((q) => document.querySelector(q)), $('lens'), $('heights')); } catch (e) { console.warn(e); }

const running = (s) => s === 'open' || s === 'scheduled';
/** Pistes to choose from. Without a report nobody knows which are open, so all of them. */
const choice = () => data.pistes.filter((p) => (!data.detail.ok || running(p.state)) && here(p));
/** The part of a long resort that is shown, or -1. A route may cross all of them. */
const part = () => (data.parts && S.mode === 'pistes' ? one([-1, ...data.entrances.keys()], S.part[S.resort], 0) : -1);
const here = (p) => part() < 0 || p.runs.some((id) => data.parts[id] === part());
const of = (verdict) => choice().filter((p) => p.verdict === verdict);
/** Who the pistes are judged for. */
const rider = () => (S.suit ? { discipline: S.discipline, level: S.level } : { discipline: 'ski', level: 'any' });
const boards = () => S.suit && S.discipline === 'snowboard', byGrade = () => !S.suit || S.colour === 'grade';
const GRADES = ['green', 'blue', 'red', 'black'], gradeOf = (p) => (GRADES.includes(p.difficulty) ? p.difficulty : 'noGrade');
/** The list in groups: how pistes suit the reader, or their grades. */
const groups = () => (S.suit ? ['good', 'avoid', 'ok', 'unknown'].map((v) => [v, of(v)]) : [...GRADES, 'noGrade'].map((g) => [g, choice().filter((p) => gradeOf(p) === g)]));
const longest = (rows) => rows.reduce((a, p) => { const m = Math.max(0, ...runsOf(p).map((r) => r.dropM)); return !a || m > a[1] ? [p, m] : a; }, null)?.[0];
const rowOf = (id) => data?.pistes.find((p) => p.runs.includes(id));
/** A run on the map that no report mentions. */
const alone = (id) => { const r = terrain?.pistes.find((p) => p.id === id); return r && { name: r.name || T.noGrade, difficulty: r.difficulty, state: 'unknown', grooming: 'unknown', verdict: 'unknown', reasons: [], issue: null, runs: [id] }; };
/** A lift, in the shape of a piste row so that it can be picked too. */
const liftRow = (id) => { const l = terrain?.lifts.find((x) => x.id === id); return l && { name: l.name ? plate(l.name) : T.liftLine, lift: l, difficulty: null, state: data.lifts.find((x) => x.line === id)?.state ?? 'unknown', verdict: 'lift', reasons: [], issue: null, runs: [id] }; };
/** Sources put the maker's code for the lift type before its name: "TCD10 Ratier". */
const plate = (name) => tidy(name.replace(/^(TK[A-Z]?\d*|TS[DF]?\d*|TCD?\d*|TPH)(?=[\s\p{Lu}])\s*/u, '') || name);
const rideOf = (type) => (type === 'railway' ? 'train' : /gondola|cable|funicular/.test(type ?? '') ? 'cabin' : /chair/.test(type ?? '') ? 'chair' : 'drag');
const LETTERS = 'ABCDEFGH', placeOf = (i) => `${T.place[data.entrances[i].kind]} ${data.entrances[i].name}`;
/** A way down that is no piste, in the same shape. It has no verdict and no state: nobody looks after it. */
const wildRow = (id) => { const r = terrain?.routes?.find((x) => x.id === id); return r && { name: r.name, wild: r, difficulty: null, state: 'unknown', verdict: 'wild', reasons: [], issue: null, runs: [id] }; };
const found = (id) => rowOf(id) ?? alone(id) ?? wildRow(id) ?? liftRow(id);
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
const age = (o) => [...o.source.split(' + ').flatMap((name, i) => [i ? ' + ' : '', HOMES[name] ? link(name, HOMES[name]) : name]), o.ok ? `, ${o.reportedAt ? `${clock(o.reportedAt)} ${T.reported}` : `${clock(o.readAt)} ${T.read}`}${o.stale ? ` (${T.stale})` : ''}` : `, ${T.missing}`];

/**
 * Changes the page without a jump: the old picture, map and all, fades into the new one, and what has moved slides to its place.
 * `change` has run when the returned promise is done. Browsers without view transitions, and readers who want less motion, get the change at once.
 */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let turning = null;
function smoothly(change) {
  const was = document.activeElement, group = was?.closest?.('.tabs [role=group], .tabs'), at = group ? [...group.children].indexOf(was) : -1;
  const all = () => { change(); mountain?.now(); if (at >= 0 && !was.isConnected) group.children[at]?.focus({ preventScroll: true }); };
  if (!document.startViewTransition || calm.matches || document.hidden || !document.body.dataset.ready) { all(); return Promise.resolve(); }
  turning?.skipTransition();
  // Each block of the page gets a name for as long as this lasts, so that it is moved as a whole.
  const blocks = [...document.querySelectorAll('#key > *, #bar, #links, #mode, #run, #list')];
  blocks.forEach((e, i) => { e.style.viewTransitionName = `block-${i}`; });
  const t = turning = document.startViewTransition(all);
  t.ready.catch(() => {});
  t.finished.finally(() => { if (turning === t) { turning = null; for (const e of blocks) e.style.viewTransitionName = ''; } });
  return t.updateCallbackDone;
}
/** Something new in a place that stays. */
const appear = (e) => { if (!calm.matches) e.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out' }); };
/** A row of choices of which one is on. The one chosen lights up at once, whatever has to be read first. */
const choices = (id, options, now, onchange) => $(id).replaceChildren(...options.map(([value, ...text]) => { const b = button('', () => { if (value === now) return; for (const x of $(id).children) x.setAttribute('aria-pressed', x === b); onchange(value); }, ...text); b.setAttribute('aria-pressed', value === now); return b; }));
const tabs = (id, options) => choices(id, options.map((v) => [v, T[v]]), S[id], (value) => { S[id] = value; if (id === 'colour') recolour(); else if (id === 'mode') enter(); else load(); });
function parts() {
  $('part').hidden = !data.parts || S.mode === 'route';
  if (!$('part').hidden) choices('part', [...data.entrances.map((e, i) => [i, `${LETTERS[i]} ${e.name}`]), [-1, T.whole]], part(), (i) => { S.part[S.resort] = i; opened = new Set(); enter(); });
}
const bright = matchMedia('(prefers-color-scheme: light)'), lookNow = () => S.look ?? (bright.matches ? 'day' : 'night');
/** Page and mountain in the same look. */
function dress() {
  const now = lookNow();
  document.documentElement.dataset.look = now; mountain?.look(now);
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  choices('look', ['night', 'day', 'map'].map((v) => [v]), now, (v) => { S.look = v; keep(); smoothly(dress); });
  for (const b of $('look').children) { const v = ['night', 'day', 'map'][[...$('look').children].indexOf(b)]; b.className = v; b.title = T.looks[v]; b.setAttribute('aria-label', T.looks[v]); }
}
bright.addEventListener('change', () => smoothly(dress));
function chrome() {
  T = TEXT[S.lang];
  document.documentElement.lang = S.lang === 'zh' ? 'zh-CN' : 'en';
  for (const e of document.querySelectorAll('[data-label]')) e.setAttribute('aria-label', T[e.dataset.label]);
  named();
  tabs('mode', ['pistes', 'route']); document.body.dataset.mode = S.mode; document.body.dataset.suit = S.suit;
  tabs('discipline', ['snowboard', 'ski']); tabs('level', ['beginner', 'intermediate', 'advanced']); tabs('colour', ['fit', 'grade']);
  choices('suit', [[false, T.everything], [true, T.mine]], S.suit, (v) => { S.suit = v; load(); });
  $('rider').hidden = $('colours').hidden = !S.suit; unsuited();
  $('lang').textContent = S.lang === 'zh' ? 'EN' : '中文'; $('about-open').textContent = T.about.open; dress();
  $('hint').textContent = matchMedia('(hover: hover)').matches ? T.hint : T.hintTouch; $('more').textContent = `${T.more} ↓`; $('all').textContent = T.all; panels(); for (const e of document.querySelectorAll('[data-word]')) e.textContent = T[e.dataset.word];
  for (const [id, name] of [['in', T.zoomIn], ['out', T.zoomOut], ['left', T.turnLeft], ['right', T.turnRight]]) { $(id).setAttribute('aria-label', name); $(id).title = name; }
  $('mountain').setAttribute('aria-label', T.mountain(resorts.find((r) => r.id === S.resort).name));
}

const grade = (d) => el('i', `grade ${d ?? ''}`);
/** The signs that can be taken off the map, each with its name: the key and the switch in one. Only those that this part of the resort has. */
function layers() {
  const has = { cams: data.cameras.some((c) => c.at), bus: allHalts().some(({ h }) => h.kind === 'bus'), train: allHalts().some(({ h }) => h.kind === 'train'), rental: data.services?.rental.some((x) => x.at), fun: data.services?.activities.some((x) => x.at) };
  const some = Object.keys(has).filter((k) => has[k]);
  $('shown').hidden = !some.length;
  $('layers').replaceChildren(...some.map((k) => {
    const b = button('', () => { S[k] = !layerOn(k); if (!S[k] && (k === 'cams' ? live?.startsWith('camera:') : SERVED.includes(k) ? live?.startsWith(`${k}:`) : live?.startsWith('halt:') && data.transit.halts[+live.slice(5)]?.kind === k)) unwatch(); keep(); smoothly(() => { legend(); mountain?.show(drawing()); }); }, el('i', k === 'cams' ? 'board camera' : `board ${k}`), T.layer[k]);
    b.dataset.layer = k; b.setAttribute('aria-pressed', layerOn(k));
    if (layerOn(k)) b.light = { name: (n) => (k === 'cams' ? n.kind === 'camera' : n.kind !== 'camera' && n.icon === k) };
    return b;
  }));
}
const layerOn = (k) => (k === 'cams' ? camsOn() : S[k]);
/** What the lines on the mountain mean, with a switch between the two ways to colour them. */
function legend() {
  // Each entry also knows what it stands for on the mountain, to bring it out there when it is pointed at.
  const asks = (e, light) => Object.assign(e, { light }), known = data.detail.ok;
  const line = (c, text, light) => asks(el('li', '', el('i', c), text), light ?? { run: byGrade() && GRADES.includes(c) ? (r) => r.grade === c && r.look !== 'wild' : (r) => r.look === c });
  parts(); layers();
  const up = (id) => !data.detail.ok || running(data.lifts.find((l) => l.line === id)?.state), kinds = new Map(terrain.lifts.map((l) => [l.id, rideOf(l.type)]));
  const wild = terrain.routes ? [line('wild', T.wild)] : [];
  if (!terrain.pistes.length) $('legend').replaceChildren(...wild, line('closed', T.liftShut, { lift: (id) => !up(id) }));
  else $('legend').replaceChildren(...(byGrade() ? GRADES.map((d) => line(d, T[d])) : [line('good', T.good)]), ...(S.suit ? [byGrade() ? line('faint', T.faint, { run: (r) => r.look === 'plain' }) : line('plain', known ? T.otherOpen : T.otherAll), ...(boards() ? [line('warn', T.longFlat, { mark: true })] : S.level === 'beginner' ? [line('warn', T.tooSteep, { mark: true })] : [])] : []), ...wild, line('closed', known ? T.closedLine : T.noGrade));
  document.querySelector('#rides ul').replaceChildren(...['cabin', 'chair', 'drag', 'train'].filter((k) => terrain.lifts.some((l) => rideOf(l.type) === k)).map((k) => line(`ride ${k}`, T.rides[k], { lift: (id) => kinds.get(id) === k })));
  $('gates').replaceChildren(...data.entrances.map((e, i) => part() >= 0 && part() !== i ? null : asks(el('li', '', button('', () => arrive(i), el('i', 'pin', LETTERS[i]), data.entrances.length > 4 ? e.name : placeOf(i))), { lift: (id) => e.lifts.includes(id), name: (n) => n.id === `entrance:${i}`, open: true })).filter(Boolean));
  // Of a whole resort in parts there are too many: they are listed with their part.
  $('halts').replaceChildren(...(data.parts && part() < 0 ? [] : haltsHere()).map(({ h, i }) => asks(el('li', '', button('', () => toHalt(i), el('i', `board ${h.kind}`), haltName(h))), { name: (n) => n.id === `halt:${i}`, open: true })));
  $('halts').parentElement.hidden = !$('halts').children.length;
}

/** Pointing at an entry of the key, or reaching it with the keyboard, brings out on the mountain what it stands for. Between two entries the pointer crosses a gap: there it waits a moment, or the mountain would flicker. */
let lull = 0;
const bringOut = (e) => { const light = e?.closest('#key li, #layers button')?.light ?? null; clearTimeout(lull); lull = setTimeout(() => mountain?.light(light), light ? 0 : 90); };
$('key').addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') bringOut(e.target); });
$('key').addEventListener('pointerleave', () => bringOut(null));
$('key').addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) bringOut(e.target); });
$('key').addEventListener('focusout', () => bringOut(null));

/** The number that decides about a piste: its longest flat if that is the problem, else its steepest part. */
function figure(p) {
  const key = p.issue === 'flat' ? 'flatM' : 'maxPct', run = runsOf(p).reduce((a, r) => (!a || r[key] > a[key] ? r : a), null);
  return run && { run, flat: key === 'flatM', text: key === 'flatM' ? `${run.flatM} m` : `${run.maxPct}%` };
}
/** Height of a piste, `m` metres from its top. Heights are kept in whole metres: the mean over some metres takes the steps out of a short piste. */
function heightAt(r, m) {
  const n = r.profile.length - 1, near = Math.min(12, m, r.lengthM - m);
  const at = (x) => { const q = Math.max(0, Math.min(1, x / r.lengthM)) * n, i = Math.min(n - 1, Math.floor(q)); return r.profile[i] + (r.profile[i + 1] - r.profile[i]) * (q - i); };
  return near > 0 ? [-1, -0.5, 0, 0.5, 1].reduce((a, k) => a + at(m + k * near), 0) / 5 : at(m);
}
/** Gradient around a place on a piste in percent, over 50 m like the steepest part. */
function slopeAt(r, m) {
  const half = Math.min(25, r.lengthM / 2), c = Math.max(half, Math.min(r.lengthM - half, m));
  return ((heightAt(r, c - half) - heightAt(r, c + half)) / (2 * half)) * 100;
}
/** From this gradient on, in percent, the ground has its full shade. */
const FULL = 60;
let hills = 0;
/** The ground under a piste or a part of it: its outline from `from` to `to`, and the area below, the stronger the steeper. `x` and `y` place metres and heights in the drawing. */
function ground(r, from, to, x, y, bottom) {
  const count = 60, at = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count), id = `steep-${hills++}`;
  const line = at.map((m) => `${x(m)} ${y(heightAt(r, m))}`).join('L');
  return { line: `M${line}`, area: [
    svg('linearGradient', { id }, ...at.filter((_, i) => i % 3 === 0).map((m) => svg('stop', { offset: ((m - from) / (to - from || 1)).toFixed(3), 'stop-opacity': (0.06 + 0.54 * Math.max(0, Math.min(1, slopeAt(r, m) / FULL))).toFixed(2) }))),
    svg('path', { class: 'area', fill: `url(#${id})`, d: `M${x(from)} ${bottom}L${line}L${x(to)} ${bottom}Z` })] };
}
/** A drawing `long` metres wide and `high` metres tall. It keeps these proportions, and gets narrower where there is no room for its height. */
function hill(long, high, attributes, parts, from, to) {
  const box = el('div', 'hill', svg('svg', { viewBox: `0 0 ${long} ${high}`, class: 'profile', ...attributes }, ...parts), el('div', 'ends', el('span', '', `${from} m`), el('span', '', `${to} m`)));
  box.style.setProperty('--long', (long / high).toFixed(3));
  return box;
}
const shades = (note) => el('p', 'shades', note, el('span', '', '0%', el('i'), `${FULL}%`));
/** A piste from the side, length and height to the same scale, so that a steep one looks steep. */
function profile(run, issue) {
  const z = run.profile, top = Math.max(...z), high = Math.max(1, top - Math.min(...z)), x = (m) => m.toFixed(1), y = (h) => (top - h).toFixed(1);
  const all = ground(run, 0, run.lengthM, x, y, high), part = ([a, b]) => `M${Array.from({ length: 9 }, (_, i) => a + ((b - a) * i) / 8).map((m) => `${x(m)} ${y(heightAt(run, m))}`).join('L')}`;
  const parts = [...all.area, svg('path', { d: all.line, class: 'ground' }), ...(run.steepAt ? [svg('path', { d: part(run.steepAt), class: issue === 'steep' ? 'steep bad' : 'steep' })] : [])];
  if (boards() && run.flatM >= 100) parts.push(svg('path', { d: part(run.flatAt), class: 'bad' }));
  return hill(run.lengthM, high, { role: 'img', 'aria-label': T.range(z[0], z.at(-1)) }, parts, z[0], z.at(-1));
}

/** An entrance: what it is, and the lifts that go up from there. */
function arrive(i) {
  if (part() >= 0 && part() !== i) { S.part[S.resort] = i; keep(); legend(); }
  picked = { gate: i, place: data.entrances[i], name: '', runs: [], verdict: 'gate' }; from = null;
  run(); list(); mountain?.show(drawing()); mountain?.choose([], false, false); mountain?.gather([...picked.place.arrive, ...picked.place.leave].flatMap((l) => l.parts));
}
/** Where lifts and pistes meet: chosen like an entrance, it shows what leads there and what leads away. */
function stand(id, move = true) {
  const place = data.places.find((p) => p.id === id);
  if (!place) return;
  picked = { place, name: '', runs: [], verdict: 'gate' }; from = null;
  run(); list(); mountain?.show(drawing()); mountain?.choose([], false, false);
  if (move) mountain?.gather([...place.arrive, ...place.leave].flatMap((l) => l.parts));
}
/** The place from whose list the piste or lift was chosen, to go back to. */
let from = null;
const back = () => (from ? button('', () => (from.gate === undefined ? stand(from.place.id) : arrive(from.gate)), `‹ ${T.backTo(standName(from))}`) : null);
const liftName_ = (l) => (l.name ? plate(l.name) : kindOf(l));
/** By its longest lift, else by two of the pistes that meet there. */
function placeName(p) {
  if (p.station) return T.stationOf(liftName_(terrain.lifts.find((l) => l.id === p.station.lift)), p.station.end === 'low');
  return T.meeting([...new Set([...p.leave, ...p.arrive].filter((l) => l.name).map(linkName))].slice(0, 2));
}
const standName = (p) => (p.gate === undefined ? placeName(p.place) : placeOf(p.gate));
const linkName = (l) => (l.kind === 'lift' ? liftName_(terrain.lifts.find((x) => x.id === l.id)) : l.name ? nice({ name: l.name, runs: [l.id] }) : T.noName);
const stateOf = (l) => (l.kind === 'lift' ? liftRow(l.id).state : rowOf(l.id)?.state ?? 'unknown');
/** Without a report everything counts as open, as for a route. */
const goes = (l) => !data.detail.ok || running(stateOf(l));
const WAYS = ['arrive', 'leave'], openFirst = (links) => links.toSorted((a, b) => goes(b) - goes(a));
/** The two lists of a place, in place of the pistes that suit. */
function placeList({ place }) {
  $('list').replaceChildren(...WAYS.flatMap((way) => [el('h2', 'way', el('i', way), T.ways[way](place[way].filter(goes).length, place[way].length)), place[way].length ? el('ul', 'links', ...openFirst(place[way]).map((l) => {
    const note = l.kind === 'lift' ? (way === 'arrive' ? T.comesFrom(l.fromM) : (l.down ? T.downBy : T.up)(l.toM)) : way === 'arrive' ? T.comesFrom(l.fromM) : T.down(l.toM), kind = l.kind === 'lift' ? kindOf(terrain.lifts.find((x) => x.id === l.id)) : T[l.difficulty] ?? T.noGrade;
    return el('li', goes(l) ? '' : 'shut', button('', () => { const here = picked; pick(found(l.id)); from = here; run(); }, el('span', '', l.kind === 'lift' ? el('i', `ride ${rideOf(terrain.lifts.find((x) => x.id === l.id).type)}`) : grade(l.difficulty), linkName(l), el('small', '', `${kind}${S.lang === 'zh' ? '，' : ', '}${note}`)), el('em', '', goes(l) ? '' : T.shortState[stateOf(l)])));
  })) : el('p', 'sub', T.nothing[way])]), button('more', leave, T.allPistes));
}
/** Pictures already asked for, so that drawing a panel again does not load or fade them again. */
const shots = new Map();
/** The photo of a place, or of an activity that brings its own, with what it shows, its year, author and licence. Its room is kept from the start; if it cannot be read, all of it goes. */
function photo(spot, name) {
  const p = typeof spot === 'string' ? data.photos[spot] : spot;
  if (!p) return null;
  let img = shots.get(p.src);
  if (!img) {
    img = Object.assign(el('img'), { alt: '', decoding: 'async', referrerPolicy: 'no-referrer' });
    img.onload = () => { img.dataset.ready = ''; };
    img.onerror = () => { shots.delete(p.src); img.closest('figure')?.remove(); };
    img.src = p.src; shots.set(p.src, img);
  }
  const open_ = Object.assign(link('', p.page), { className: 'shot-link' }), terms = p.terms ? link(p.licence, p.terms) : T.publicDomain;
  open_.setAttribute('aria-label', T.photoOpen(name)); open_.append(img);
  return el('figure', 'photo', open_, el('figcaption', '', T.photoFrom(T.photo[p.shows], p.year), ' · ', link(T.photoBy(p.author), p.page), S.lang === 'zh' ? '，' : ', ', terms));
}
function placeBox(box, p) {
  const top = p.place.station?.end === 'high' ? `lift:${p.place.station.lift}` : null;
  box.replaceChildren(el('h2', '', el('i', 'ride spot'), placeName(p.place)), el('p', 'sub', `${p.place.heightM} m${data.detail.ok ? '' : ` · ${T.allOpen}`}`),
    ...[p.place.station && photo(`${terrain.lifts.find((l) => l.id === p.place.station.lift).name}/${p.place.station.end}`, placeName(p.place))].filter(Boolean),
    ...(top ? [el('p', 'go', button('', () => setStop(0, top), T.startHere), button('', () => setStop(-1, top), T.goHere))] : []));
}
/** Signs for the places of the part that is shown. One right at an entrance has the letter of the entrance already. */
const placeSigns = () => (S.mode === 'route' ? [] : data.places.filter((p) => p.id === picked?.place?.id || ([...p.arrive, ...p.leave].some((l) => part() < 0 || data.parts[l.id] === part()) && !data.entrances.some((e) => p.leave.some((l) => l.id === e.lifts[0] && !l.down))))
  .map((p) => ({ id: `place:${p.id}`, text: placeName(p), icon: 'spot', at: p.at, kind: 'spot', minor: !p.station, chosen: p.id === picked?.place?.id })));
const camsOn = () => S.cams ?? !small.matches;
/** The sign whose window is open, such as `camera:2` or `halt:0`, or `pass`, `rental` or `fun` for a window under the name of the resort, or null, and the side of its sign the window is on. */
let live = null, side = null;
/** The windows that open under the name of the resort, and the button of the one that is open. */
const DOORS = ['pass', 'rental', 'fun'], ajar = () => { for (const k of DOORS) $(k).setAttribute('aria-expanded', live === k); };
/**
 * A small window beside the sign of a camera. This page only links to the picture; a program around it may put the picture into `shot`
 * and cancel the event. A page that asks for a camera by name sends `show-camera`.
 */
function watch(i) {
  if (live === `camera:${i}`) { unwatch(); return; }
  const c = data.cameras[i], box = $('live'), shot = el('div', 'shot'), again = live !== null;
  live = `camera:${i}`; side = null; ajar(); box.className = '';
  const close = closer(), away = link(`${c.turns ? T.turnCamera : T.openCamera} ›`, c.url), small_ = el('p', 'sub', T.camerasNote);
  // With a mouse the resort's own page opens as a small window too, so the map stays in sight.
  away.onclick = (e) => { if (!matchMedia('(hover: hover) and (min-width: 761px)').matches || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); open(c.url, '_blank', `popup,noopener,noreferrer,width=960,height=600,left=${Math.round(screenX + (outerWidth - 960) / 2)},top=${Math.round(screenY + (outerHeight - 600) / 2)}`); };
  box.setAttribute('aria-label', `${T.cameras}: ${c.name}`);
  box.replaceChildren(el('h2', '', el('i', 'board camera'), c.name, close), shot, el('p', 'sub', [T.shows[c.shows], c.turns && T.turns[c.turns], c.at && c.roughly && T.roughly].filter(Boolean).join(' · ')), el('p', 'go', away), small_);
  box.hidden = false;
  if (document.dispatchEvent(new CustomEvent('camera', { cancelable: true, detail: { resort: data.resort.id, name: c.name, shot } }))) shot.remove(); else small_.remove();
  follow(again);
}
const haltName = (h) => (h.kind === 'train' ? T.station(h.name) : h.name);
/** From the key: opens a stop and brings it into the picture, also when its sign is hidden or out of sight. */
function toHalt(i) {
  $('scene').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  if (live !== `halt:${i}`) travel(`halt:${i}`);
  mountain?.visit(data.transit.halts[i].at);
}
const closer = () => { const b = button('close', unwatch, '×'); b.setAttribute('aria-label', T.close); return b; };
/** Keeps the open window with its sign from now on. */
function follow(again) {
  const box = $('live');
  if (!again) { signs.observe($('tags'), { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] }); size.observe(box); }
  mountain?.show(drawing()); beside();
}
function unwatch() {
  if (live === null) return;
  const camera = live.startsWith('camera:');
  live = null; spotlit = null; ajar(); signs.disconnect(); size.disconnect(); $('live').hidden = true; $('live').replaceChildren();
  if (camera) document.dispatchEvent(new CustomEvent('camera-closed'));
  mountain?.show(drawing());
}
let busDay = null;
/** The days of a timetable as a row of buttons. `pick` sets the day. */
const dayTabs = (all, now, pick) => {
  const days = el('div', 'tabs days-of');
  days.setAttribute('role', 'group'); days.setAttribute('aria-label', T.busDay);
  days.append(...all.map(({ date }) => { const c = button('', () => { pick(date); timetable(); $('live').querySelector('.days-of [aria-pressed=true]').focus({ preventScroll: true }); beside(); }, el('small', '', on(date, { weekday: S.lang === 'zh' ? 'narrow' : 'short' })), String(+date.slice(8))); c.setAttribute('aria-pressed', date === now); c.setAttribute('aria-label', on(date, { month: 'long', day: 'numeric', weekday: 'long' })); return c; }));
  return days;
};
let trainDay = null, trainWay = 'arrive';
/** The planned trains of a station on one day; of today only those still to come. */
function trainsOf({ at, expired, days }) {
  const [today, time] = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).split(' '), week = days.slice(0, 7);
  const ahead = (d) => { const next = (xs) => (d.date === today ? xs.filter((x) => x.time >= time.slice(0, 5)) : xs); return { arrive: next(d.arrive), depart: next(d.depart) }; };
  trainDay ??= (week.find((d) => { const a = ahead(d); return a.arrive.length || a.depart.length; }) ?? week[0]).date;
  const d = ahead(week.find((x) => x.date === trainDay) ?? week[0]), short = (x) => x.replace(/^0/, '');
  const kind = (x) => T.trainKind[x.kind], small = (w) => el('small', '', w);
  const table = (heads, xs, row) => el('table', '', el('thead', '', el('tr', '', ...heads.map((x) => el('th', '', x)))), el('tbody', '', ...xs.map((x) => el('tr', '', ...row(x).map((c) => el('td', '', ...c.filter(Boolean)))))));
  const xs = d[trainWay], list = el('div', 'trains'), ways = el('div', 'tabs ways-of');
  ways.setAttribute('role', 'group'); ways.setAttribute('aria-label', T.trains);
  ways.append(...['arrive', 'depart'].map((w) => { const b = button('', () => { trainWay = w; timetable(); $('live').querySelector('.ways-of [aria-pressed=true]').focus({ preventScroll: true }); beside(); }, w === 'arrive' ? T.trainsIn : T.trainsOut); b.setAttribute('aria-pressed', trainWay === w); return b; }));
  list.append(trainWay === 'arrive' ? table([T.arrivesHere, T.comesFromStation, T.setsOut], xs, (x) => [[short(x.time)], [x.from, kind(x) && small(kind(x))], [short(x.left), x.leftDay < 0 && small(T.dayBefore)]])
    : table([T.setsOut, T.goesTo, T.arrivesThere], xs, (x) => [[short(x.time)], [x.to, kind(x) && small(kind(x))], [short(x.there), x.thereDay > 0 && small(T.dayAfter)]]));
  list.tabIndex = 0; list.setAttribute('role', 'group'); list.setAttribute('aria-label', trainWay === 'arrive' ? T.trainsIn : T.trainsOut);
  return [dayTabs(week, trainDay, (x) => { trainDay = x; }), ways, xs.length ? list : el('p', 'sub', T.noTrains), el('p', `sub${expired ? ' late' : ''}`, (expired ? T.trainsOld : T.trainsNote)(clock(at)))];
}
/** The window of a stop: the ski bus on one of the next days, where to get on, and the other lines. */
function travel(id) {
  if (live === id) { unwatch(); return; }
  if (live?.startsWith('camera:')) unwatch();
  const again = live !== null;
  live = id; side = null; busDay = null; trainDay = null; ajar();
  timetable(); $('live').hidden = false; follow(again);
}
function timetable() {
  const box = $('live'), t = data.transit, b = t.bus, open_ = box.querySelector('details')?.open ?? false, h = t.halts[+live.slice(5)], name = haltName(h), parts = [];
  if (b) {
    // The first day that can still be booked is what most people look for.
    busDay ??= b.days.find((d) => d.bookable && d.out.length)?.date ?? b.days[0].date;
    const d = b.days.find((x) => x.date === busDay), days = dayTabs(b.days, busDay, (x) => { busDay = x; });
    const table = (title, heads, trips) => el('table', '', el('thead', '', el('tr', '', ...heads.map((x) => el('th', '', x)))), el('tbody', '', ...trips.map((x) => el('tr', '', ...x.map((time) => el('td', '', time.replace(/^0/, '')))))), Object.assign(el('caption', '', title)));
    parts.push(el('p', 'sub', T.skiBus(b.name, b.city, T.hours(b.minutes))), el('p', 'sub', T.fares(b.both, b.single)), days);
    if (d.out.length) parts.push(table(T.busOut, [b.town, b.airport, T.arrives], d.out));
    if (d.back.length) parts.push(table(T.busBack, [T.leaves, b.airport, b.town], d.back));
    parts.push(el('p', `sub${d.out.length && !d.bookable ? ' late' : ''}`, d.out.length || d.back.length ? (d.bookable ? T.bookUntil(on(new Date(Date.parse(`${d.date}T12:00:00Z`) - 864e5).toISOString().slice(0, 10), { month: 'numeric', day: 'numeric' })) : T.bookLate) : T.noBus));
    parts.push(el('p', 'go', link(`${T.book} ›`, b.book), link(`${T.timetable} ›`, b.timetable)), el('details', 'ways', el('summary', '', T.getOn(b.city)), el('ul', '', ...b.ways.map((w) => el('li', '', w)))));
  }
  if (h.trains) parts.push(...trainsOf(h.trains));
  parts.push(el('ul', 'lines', ...h.lines.map((l) => el('li', '', link(l.name, l.url), el('small', '', l.text)))));
  box.className = `travel${h.trains ? ' timed' : ''}`;
  box.setAttribute('aria-label', name);
  box.replaceChildren(el('h2', '', el('i', `board ${h.kind}`), name, closer()), ...[photo(`#${h.name}`, name), stale(t)].filter(Boolean), ...parts, ...(t.expired ? [] : [el('p', 'note', T.busNote(on(t.checked, { month: 'numeric', day: 'numeric' })))]));
  if (open_) box.querySelector('details')?.setAttribute('open', '');
}
/** The window of the lift pass, opened under the name of the resort: it is good for the whole resort, so it has no place on the map. */
function buy() {
  if (live === 'pass') { unwatch(); return; }
  if (live?.startsWith('camera:')) unwatch();
  const again = live !== null, box = $('live'), p = data.pass, name = p.name ?? T.passOf(data.resort.name), short = (d) => on(d, { month: 'numeric', day: 'numeric' }), parts = [];
  live = 'pass'; side = null; ajar();
  if (p.covers) parts.push(el('p', 'sub', p.covers));
  if (p.rates) parts.push(el('table', '', el('caption', '', T.passUntil(p.rates.to && on(p.rates.to, { month: 'long', day: 'numeric' }))), el('thead', '', el('tr', '', el('th', '', el('small', '', T.age)), ...p.ages.map((a) => el('th', '', a.group, el('small', '', a.years))))),
    el('tbody', '', ...p.rates.rows.map((x) => el('tr', '', el('th', '', x.name), ...x.prices.map((v) => el('td', '', v)))))));
  else parts.push(el('p', 'sub late', T.passUnknown));
  parts.push(el('p', 'go', link(`${T.buyPass} ›`, p.shop), link(`${T.priceList} ›`, p.list)), el('h3', '', T.howToBuy), el('ol', 'steps', ...p.steps.map((x) => el('li', '', x))));
  parts.push(el('h3', '', T.otherPass), el('ul', 'lines', ...p.tips.map((x) => el('li', '', link(x.name, x.url), el('small', '', x.text)))));
  box.className = `travel fares of-${p.ages.length}`; box.setAttribute('aria-label', name);
  box.replaceChildren(el('h2', '', el('i', 'board pass'), name, closer()), ...[stale(p)].filter(Boolean), ...parts, ...(p.expired ? [] : [el('p', 'note', T.passNote(short(p.checked)))]));
  box.hidden = false; follow(again);
}
$('pass').onclick = buy;
/** Said first in a window whose contents were copied by hand too long ago. */
const stale = (x) => x.expired && el('p', 'sub late', T.aged(on(x.checked, { month: 'long', day: 'numeric' })));
/** The entry of the open list that is brought out, on the mountain and in the list. */
let spotlit = null;
const SERVED = ['rental', 'fun'], entries = (k) => (k === 'fun' ? data.services?.activities : data.services?.rental) ?? [], listed = () => entries(live);
/** The window of the shops that rent (`rental`) or of what else there is to do (`fun`). While it is open, its places stand on the mountain. */
function offer(what) {
  if (live === what) { unwatch(); return; }
  if (live?.startsWith('camera:')) unwatch();
  const again = live !== null, box = $('live'), s = data.services, name = T.servicesOf[what](data.resort.name);
  live = what; side = null; spotlit = null; ajar();
  const row = (x, i) => {
    const title = x.at ? button('', () => { spotlight(i); if (spotlit === i) mountain?.visit(x.at, 1500); }, x.name) : el('span', '', x.name);
    if (x.at) { title.title = T.onMap; title.setAttribute('aria-pressed', 'false'); }
    const away = link(`${T.away} ›`, x.url); away.setAttribute('aria-label', `${x.name}: ${T.away}`);
    return el('li', '', el('div', '', signOf(what, x), title, away), el('small', '', x.text), photo(x.photo, x.name) ?? '');
  };
  box.className = 'travel offers'; box.setAttribute('aria-label', name);
  box.replaceChildren(el('h2', '', el('i', `board ${what}`), name, closer()), ...[stale(s)].filter(Boolean), ...(listed().length ? [el('p', 'sub', listed().some((x) => x.at) ? T.servicesHint[what] : T.servicesHintNoMap)] : []), ...(what === 'rental' && s.rentalNote ? [el('p', 'sub', s.rentalNote)] : []), el('ul', 'lines', ...listed().map(row)), ...(what === 'fun' && s.note ? [el('p', 'sub', s.note)] : []), ...(s.expired ? [] : [el('p', 'note', T.servicesNote(on(s.checked, { month: 'numeric', day: 'numeric' })))]));
  box.hidden = false; box.scrollTop = 0; follow(again);
}
/** Brings out one place of the open list, chosen in the list or on the mountain; chosen again, lets it go. */
function spotlight(i) {
  spotlit = spotlit === i ? null : i;
  [...$('live').querySelectorAll('.lines li')].forEach((li, k) => { li.classList.toggle('on', k === spotlit); li.querySelector('button')?.setAttribute('aria-pressed', k === spotlit); });
  if (spotlit !== null) {
    // On a phone the list may lie over the whole mountain: it steps down, with the chosen one on top.
    if (deck?.at === 'full') deck.rest('half');
    $('live').querySelector('.lines .on').scrollIntoView({ block: deck ? 'start' : 'nearest', behavior: calm.matches || deck ? 'auto' : 'smooth' });
  }
  mountain?.show(drawing());
}
/** The sign of what an activity is, before its name; shops are all of one kind and have none. */
const signOf = (k, x) => (k === 'fun' ? el('i', `board fun do-${x.kind}`) : '');
/** What the open window beside a sign is about. Its sign says the same, even when moving the mountain has put other shops together since. */
let served = '';
/** The window beside a sign that is switched on: the shop or the thing to do that stands there, or all of them where one sign stands for several. */
function serve(id) {
  if (live === id) { unwatch(); return; }
  if (live?.startsWith('camera:')) unwatch();
  const again = live !== null, box = $('live'), s = data.services, k = id.split(':')[0], here = (mountain?.crew(id) ?? [id]).map((x) => entries(k)[+x.split(':')[1]]), one = here.length === 1, name = one ? here[0].name : T.several[k](here.length);
  live = id; served = name; side = null; spotlit = null; ajar();
  const away = (x) => { const a = link(`${T.away} ›`, x.url); a.setAttribute('aria-label', `${x.name}: ${T.away}`); return a; };
  box.className = 'travel offers here'; box.setAttribute('aria-label', name);
  box.replaceChildren(el('h2', '', el('i', `board ${k} ${one && k === 'fun' ? `do-${here[0].kind}` : ''}`), name, closer()), ...[stale(s)].filter(Boolean),
    ...(one ? [el('p', 'sub', here[0].text), photo(here[0].photo, name) ?? '', el('p', 'go', away(here[0]))] : [el('ul', 'lines', ...here.map((x) => el('li', '', el('div', '', signOf(k, x), el('span', '', x.name), away(x)), el('small', '', x.text), photo(x.photo, x.name) ?? '')))]),
    el('p', 'go', button('', () => offer(k), `${T.wholeList[k](entries(k).length)} ›`)), ...(s.expired ? [] : [el('p', 'note', T.servicesNote(on(s.checked, { month: 'numeric', day: 'numeric' })))]));
  box.hidden = false; box.scrollTop = 0; follow(again);
}
$('rental').onclick = () => offer('rental'); $('fun').onclick = () => offer('fun');
/** Keeps the window beside its sign while the mountain moves: on the side where it covers least, and the same side for as long as it fits there. On a phone it may reach below the picture. */
const besideName = () => { const b = $(live).getBoundingClientRect(); return { left: b.left, right: Math.max(b.right, $('resort').getBoundingClientRect().right), top: b.top, bottom: b.bottom }; };
function beside() {
  const box = $('live'), all = $('tags').getBoundingClientRect(), sign = [...$('tags').children].find((e) => e.dataset.key?.startsWith(`${live}|`) && !e.classList.contains('off'))?.getBoundingClientRect() ?? (DOORS.includes(live) ? besideName() : undefined);
  const w = box.offsetWidth, h = box.offsetHeight, gap = 10, edge = 8, low = small.matches && !bare ? $('scene').offsetHeight : all.height, s = sign ? { l: sign.left - all.left, r: sign.right - all.left, t: sign.top - all.top, b: sign.bottom - all.top } : null;
  if (!s) { if (!side) box.style.translate = `${Math.round((all.width - w) / 2)}px ${Math.round(Math.max(edge, (all.height - h) / 2))}px`; return; }
  const middle = [(s.l + s.r - w) / 2, (s.t + s.b - h) / 2], at = { right: [s.r + gap, middle[1]], left: [s.l - gap - w, middle[1]], below: [middle[0], s.b + gap], above: [middle[0], s.t - gap - h] };
  const inside = ([x, y]) => [Math.min(Math.max(edge, x), all.width - w - edge), Math.min(Math.max(edge, y), Math.max(edge, low - h - edge))];
  const over = ([x, y], [l, t, r, b]) => Math.max(0, Math.min(x + w, r) - Math.max(x, l)) * Math.max(0, Math.min(y + h, b) - Math.max(y, t));
  const panels = ['#key', '#list', '#bar', '#mode', '#run', '#scene > header'].map((q) => document.querySelector(q)).filter((e) => !e.inert).map((e) => { const p = e.getBoundingClientRect(); return [p.left - all.left, p.top - all.top, p.right - all.left, p.bottom - all.top]; });
  // Covering its own sign is worst.
  const cost = (k) => { const p = inside(at[k]); return over(p, [s.l, s.t, s.r, s.b]) * 50 + panels.reduce((a, r) => a + over(p, r), 0); };
  // The shops are signs on the mountain, so their list lies over the key instead, below the name.
  if (DOORS.includes(live) && box.classList.contains('offers') && !small.matches) { side = 'below'; at.below[0] = $('resort').getBoundingClientRect().left - all.left; }
  // The timetable is tall: on a phone it leaves the mountain above its sign free.
  if (small.matches && box.classList.contains('travel')) side = 'below';
  else if (!(DOORS.includes(live) && box.classList.contains('offers')) && (!side || over(inside(at[side]), [s.l, s.t, s.r, s.b]))) side = Object.keys(at).reduce((a, k) => (cost(k) < cost(a) ? k : a));
  box.style.translate = inside(at[side]).map((v) => `${Math.round(v)}px`).join(' ');
}
const signs = new MutationObserver(beside), size = new ResizeObserver(beside);
/** The key starts below the last line of the head, however many there are. */
const head = document.querySelector('#scene > header'), makeRoom = () => {
  $('scene').style.setProperty('--head', `${head.offsetTop + head.offsetHeight}px`);
  // What is left for a photo between the key and the words around it (about 200 px). Too little, and there is none.
  const room = $('scene').clientHeight - $('key').offsetTop - $('key').offsetHeight - 200;
  $('scene').style.setProperty('--room', `${Math.max(0, room)}px`); $('scene').toggleAttribute('data-tight', room < 80);
};
const rooms = new ResizeObserver(makeRoom);
for (const x of [head, $('key'), $('scene')]) rooms.observe(x);
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || $('about').open) return;
  if (e.key === 'Escape') { if (live !== null) unwatch(); else if (bare) only(false); }
  else if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !e.target.closest?.('input, textarea, select, .picklist')) only(!bare);
});
document.addEventListener('show-camera', (e) => {
  const i = data?.cameras.findIndex((c) => c.name === e.detail?.name) ?? -1;
  if (i < 0) return;
  $('scene').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  if (live !== `camera:${i}`) watch(i);
  if (data.cameras[i].at) mountain?.visit(data.cameras[i].at);
});
/** Nothing chosen any more. The view stays where the reader has put it; the button brings the whole resort back. */
function leave() {
  if (!data) return;
  picked = null;
  run(); list(); mountain?.show(drawing()); mountain?.choose([], false, false);
}
function gateBox(box, i) {
  const e = data.entrances[i];
  box.replaceChildren(el('h2', '', el('i', 'pin', LETTERS[i]), T.place[e.kind]), el('p', 'sub', `${e.name} · ${e.bottomM} m`), ...(S.mode === 'route' ? [el('p', 'sub', T.startsHere), el('ul', 'rides', ...e.lifts.map((id) => { const p = liftRow(id); return el('li', '', button('', () => pick(p), el('i', `ride ${rideOf(p.lift.type)}`), `${kindOf(p.lift)} ${p.name}`, el('small', '', `${T.up(p.lift.topM)}${running(p.state) ? '' : ` · ${T[p.state === 'unknown' ? 'stateUnknown' : p.state]}`}`))); }))] : [photo(`@${e.name}`, placeOf(i))].filter(Boolean)),
    el('p', 'go', button('', () => setStop(0, `entrance:${i}`), T.startHere), button('', () => setStop(-1, `entrance:${i}`), T.goHere)));
}
function run() {
  const box = $('run');
  if (picked?.gate !== undefined) { gateBox(box, picked.gate); return; }
  if (picked?.place) { placeBox(box, picked); return; }
  if (!picked && S.mode === 'route') { summary(box); return; }
  if (!picked) { box.replaceChildren(!terrain.pistes.length ? '' : data.detail.ok && !choice().length ? el('p', 'sub', T.noPistes) : ''); return; }
  const p = picked, f = figure(p), again = back(), fact = (k, v, c) => el('div', c, el('dt', '', k), el('dd', '', v));
  const shut = running(p.state) ? null : p.state === 'unknown' ? (data.detail.ok ? T.notReported : T.stateUnknown) : T[p.state];
  const go = el('p', 'go', button('', () => setStop(0, stopOf(p)), T.startHere), button('', () => setStop(-1, stopOf(p)), T.goHere), again);
  if (p.lift) {
    const l = p.lift;
    box.replaceChildren(el('h2', '', el('i', `ride ${rideOf(l.type)}`), `${kindOf(l)} ${p.name}`), el('p', 'sub', el('b', '', shut ?? T[p.state]), ` · ${T.liftHow[rideOf(l.type)]}`), el('p', 'big', el('b', '', `${l.topM - l.bottomM} m`), el('span', '', T.dropShort)),
      el('dl', 'facts', fact(T.lowEnd, `${l.bottomM} m`), fact(T.highEnd, `${l.topM} m`), fact(T.length, `${l.lengthM} m`)), go);
    return;
  }
  if (p.wild) {
    const r = p.wild, [top, end] = [r.profile[0], r.profile.at(-1)];
    box.replaceChildren(el('h2', '', el('i', 'way-off'), p.name), el('p', 'sub', el('b', 'bad', T.wildWhat), ` ${T.wildState}`), el('div', 'figure', profile({ ...r, steepAt: null })),
      el('dl', 'facts', fact(T.length, r.lengthM >= 1000 ? `${(r.lengthM / 1000).toFixed(1)} km` : `${r.lengthM} m`), fact(T.drop, `${top - end} m`)), el('p', 'sub', T.wildNeeds),
      el('p', 'go', link(`${T.wildStatus} ›`, data.offPiste.status), link(`${T.wildGuide} ›`, data.offPiste.guide), again));
    return;
  }
  const known = [T[p.difficulty] ?? T.noGrade, p.grooming === 'none' ? T.ungroomed : T[{ groomed: 'groomed', partial: 'partial' }[p.grooming]]].filter(Boolean);
  const line = el('p', 'sub', shut && el('b', '', shut), shut && ' · ', ...(S.suit ? [el('b', p.verdict, T[p.verdict]), ' · '] : []), grade(p.difficulty), known.join(' · '));
  if (!f) { box.replaceChildren(el('h2', '', nice(p)), line, el('p', 'sub', p.reasons.join(T.stop))); return; }
  const r = f.run, flat = boards() && r.flatM >= 100;
  box.replaceChildren(el('h2', '', nice(p)), line, p.runs.length > 1 ? el('p', 'sub', T.parts(p.runs.length, f.flat)) : '', el('div', 'figure', el('p', 'big', el('b', '', f.text), el('span', '', f.flat ? T.flatNow : T.steepest)), profile(r, p.issue)), shades(T.trueScale),
    el('dl', 'facts', fact(T.length, `${r.lengthM} m`), fact(T.drop, `${r.dropM} m`), f.flat ? fact(T.steepest, `${r.maxPct}%`) : fact(T.flat, `${r.flatM} m`, flat ? 'bad' : '')), go);
}
const kindOf = (l) => T.liftKind[l.type] ?? T.liftKind.other;
const stopOf = (p) => (p.lift ? `lift:${p.lift.id}` : `run:${runsOf(p).reduce((a, r) => (!a || r.lengthM > a.lengthM ? r : a), null)?.id}`);

let way = null, asked = 0;
const stops = () => S.stops[S.resort];
/** Stops that this resort really has; a first visit gets a way from the main entrance to the best piste. */
function checkStops() {
  const real = (s) => { const [kind, id] = s.split(/:(.*)/s); return kind === 'entrance' ? !!data.entrances[+id] : !!(kind === 'run' ? terrain.pistes : terrain.lifts).some((x) => x.id === id); };
  const old = Array.isArray(stops()) ? stops().filter((s) => typeof s === 'string' && (s === '' || real(s))) : [], near = (v) => longest(of(v).filter((p) => !data.parts || p.runs.some((id) => data.parts[id] === 0))), goal = near('good') ?? near('ok');
  S.stops[S.resort] = old.length > 1 ? old : ['entrance:0', goal ? stopOf(goal) : !terrain.pistes.length ? `lift:${terrain.lifts.reduce((a, l) => (l.topM > a.topM ? l : a)).id}` : data.entrances[1] ? 'entrance:1' : ''];
}
function setStop(i, value) {
  checkStops();
  stops()[i < 0 ? stops().length - 1 : i] = value;
  S.mode = 'route'; enter();
}
/** Works out the way and shows it. */
async function plan(move = true) {
  const mine = ++asked, wanted = stops().filter((s, i, all) => s && s !== all[i - 1]);
  keep();
  try { way = wanted.length < 2 ? null : await api.route(S.resort, rider(), wanted); } catch (e) { console.error(e); if (mine === asked) $('message').textContent = T.failed; return; }
  if (mine !== asked || S.mode !== 'route') return;
  await smoothly(() => {
    chrome(); legend(); picked = null; run(); list(); mountain?.show(drawing()); mountain?.choose([], false, false);
    if (move && way?.ok) mountain?.home();
  });
}
function enter() {
  keep();
  if (S.mode === 'route') { checkStops(); plan(); return; }
  asked++; way = null;
  smoothly(() => { chrome(); legend(); pick(first(), false); mountain?.home(); });
}
const stepName = (s) => (s.name ? (s.kind === 'run' ? nice({ name: s.name, runs: [s.id] }) : `${kindOf(s)} ${plate(s.name)}`) : s.kind === 'run' ? T.noName : kindOf(s));
/** Heights along the whole way: lifts go up, pistes come down. */
function summary(box) {
  if (!way) { box.replaceChildren(el('p', 'sub', T.pickStops)); return; }
  if (!way.ok) { box.replaceChildren(el('h2', '', T.noWay), el('p', 'sub', way.closed.length ? T.needs(way.closed.slice(0, 6).map(tidy).join(S.lang === 'zh' ? '、' : ', ') + (way.closed.length > 6 ? '…' : '')) : T.noWayMap)); return; }
  const lines = way.steps.map((s) => ({ long: s.lengthM || 1, z: s.kind === 'lift' ? [s.fromM, s.toM] : null, parts: s.kind === 'lift' ? [] : s.parts.map((p) => ({ r: terrain.pistes.find((x) => x.id === p.id), from: p.from, to: p.to })) }));
  const z = lines.flatMap((l) => l.z ?? l.parts.flatMap(({ r, from, to }) => Array.from({ length: 61 }, (_, i) => heightAt(r, from + ((to - from) * i) / 60)))), top = Math.max(...z), rise = Math.max(1, top - Math.min(...z)), total = lines.reduce((a, l) => a + l.long, 0);
  // Kilometres of lifts and pistes to scale are a flat line. Heights are then drawn taller, by a whole number that is written beside it.
  const taller = Math.max(1, Math.ceil((total * 0.15) / rise)), high = rise * taller, y = (h) => ((top - h) * taller).toFixed(1), draw = [];
  let x0 = 0;
  for (const l of lines) {
    if (l.z) draw.push(svg('path', { class: 'cable', d: `M${x0.toFixed(1)} ${y(l.z[0])}L${(x0 + l.long).toFixed(1)} ${y(l.z[1])}` }));
    const fit = l.long / (l.parts.reduce((a, p) => a + p.to - p.from, 0) || 1);
    let at = x0;
    for (const { r, from, to } of l.parts) {
      const start = at, all = ground(r, from, to, (m) => (start + (m - from) * fit).toFixed(1), y, high);
      draw.push(...all.area, svg('path', { class: 'way', d: all.line }));
      at += (to - from) * fit;
    }
    x0 += l.long;
  }
  const fact = (k, v) => el('div', '', el('dt', '', k), el('dd', '', v)), rides = way.steps.filter((s) => s.kind === 'lift').length;
  box.replaceChildren(el('div', 'figure', el('p', 'big', el('b', '', String(way.minutes)), el('span', '', T.minutes)), way.steps.length ? hill(total, high, { 'aria-hidden': 'true' }, draw, way.steps[0].fromM, way.steps.at(-1).toM) : ''), way.steps.length ? shades(taller > 1 ? T.taller(taller) : T.trueScale) : '',
    el('dl', 'facts', fact(T.rideDown, `${(way.lengthM / 1000).toFixed(1)} km`), fact(T.drop, `${way.downM} m`), fact(T.liftRides, T.times(rides))));
}
function routeList() {
  const open = (state) => !data.detail.ok || running(state), mark = (name, state) => (open(state) || state === 'unknown' ? name : name + T.notOpen);
  const byName = (a, b) => a[1].localeCompare(b[1]);
  const lifts = terrain.lifts.filter((l) => l.name && l.type !== 'magic_carpet').map((l) => [`lift:${l.id}`, `${mark(plate(l.name), liftRow(l.id).state)} · ${kindOf(l)}, ${T.up(l.topM)}`.replace(', ', S.lang === 'zh' ? '，' : ', ')]).sort(byName);
  const runs = [...new Map(data.pistes.filter((p) => runsOf(p).length).map((p) => [stopOf(p), mark(nice(p), p.state)]))].sort(byName);
  const groups = [[T.entrances, data.entrances.map((e, i) => [`entrance:${i}`, `${LETTERS[i]} ${placeOf(i)} ${e.bottomM} m`])], [T.liftTops, lifts], [T.pistes, runs]], all = stops() ?? []; // none yet for a resort that is just being read
  // A piste picked on the map may be one that no report lists.
  for (const s of all) if (s.startsWith('run:') && !runs.some(([v]) => v === s)) runs.push([s, nice(found(s.slice(4)))]);
  const pickers = all.map((value, i) => {
    const label = i === 0 ? T.from : i === all.length - 1 ? T.to : T.via;
    const select = chooser('', label, value, groups, (v) => { all[i] = v; plan(); list(); }, T.choose);
    const drop = all.length > 2 ? button('', () => { all.splice(i, 1); list(); plan(); }, '×') : null;
    drop?.setAttribute('aria-label', T.remove);
    return el('li', '', el('span', '', label), select, drop);
  });
  const more = el('p', 'go', all.length < 8 ? button('', () => { all.push(''); list(); }, T.addStop) : null, all.at(-1) !== all[0] && all.length < 8 ? button('', () => { if (all.at(-1) === '') all.pop(); all.push(all[0]); list(); plan(); }, T.back) : null);
  const rows = way?.ok ? way.steps.map((s, i) => {
    const id = s.id, warn = [s.walkM && T.walk(s.walkM), s.flatM && T.flatPart(s.flatM), s.steepPct && T.steepPart(s.steepPct), s.unknown && T.stateUnknown].filter(Boolean);
    const b = button(picked?.runs.includes(id) ? 'on' : '', () => { if (picked?.runs.includes(id)) { picked = null; run(); list(); mountain?.choose([], false, false); } else pick(found(id)); },
      el('i', `number ${s.kind}`, String(i + 1)), el('span', '', s.kind === 'run' ? grade(s.difficulty) : null, stepName(s), el('small', '', s.kind === 'lift' ? (s.down ? T.downBy : T.up)(s.toM) : `${T[s.difficulty] ?? T.noGrade}${S.lang === 'zh' ? '，' : ', '}${T.down(s.toM)}`), warn.length ? el('small', 'bad', warn.join(T.stop)) : null),
      el('em', '', s.lengthM >= 1000 ? `${(s.lengthM / 1000).toFixed(1)} km` : `${s.lengthM} m`));
    return el('li', '', b);
  }) : [];
  $('list').replaceChildren(el('ol', 'stops', ...pickers), more, el('ol', 'steps', ...rows), way?.ok ? el('p', 'note', data.detail.ok ? '' : `${T.allOpen}${S.lang === 'zh' ? '。' : '. '}`, T.routeNote) : '');
}
/** The ways down that are no pistes, apart from the pistes and with what they are said first. */
function wildList() {
  if (!terrain.routes) return [];
  const rows = terrain.routes.map((r) => { const on_ = picked?.wild?.id === r.id, b = button(on_ ? 'on' : '', () => pick(wildRow(r.id)), el('span', '', el('i', 'way-off'), r.name), el('em', '', r.lengthM >= 1000 ? `${(r.lengthM / 1000).toFixed(1)} km` : `${r.lengthM} m`)); b.setAttribute('aria-pressed', on_); return el('li', '', b); });
  return [el('h2', '', T.heading(T.wild, rows.length)), el('p', 'note', T.wildNote), el('ul', 'wild', ...rows)];
}
function list() {
  if (S.mode === 'route') { routeList(); return; }
  if (picked?.place) { placeList(picked); return; }
  const few = { good: 6, avoid: 4, ok: 0, unknown: 0, green: 4, blue: 4, red: 4, black: 4, noGrade: 0 }, numbers = numbered();
  $('list').replaceChildren(...groups().flatMap(([v, rows_]) => {
    const mine = numbers.filter((p) => rows_.includes(p)), all = [...mine, ...rows_.filter((p) => !mine.includes(p))];
    if (mine.length) few[v] = mine.length;
    const some = opened.has(v) ? all : all.slice(0, few[v]);
    if (!all.length) return [];
    const rows = some.map((p) => {
      const b = button(p === picked ? 'on' : '', () => pick(p), el('span', '', numbers.includes(p) ? el('i', S.suit ? 'number' : 'number ok', String(numbers.indexOf(p) + 1)) : null, grade(p.difficulty), nice(p)), el('em', '', figure(p)?.text ?? ''));
      b.setAttribute('aria-pressed', p === picked);
      b.title = [T[p.difficulty] ?? T.noGrade, ...p.reasons].join(T.stop);
      return el('li', '', b);
    });
    const more = all.length > few[v] ? button('more', () => { opened.has(v) ? opened.delete(v) : opened.add(v); list(); }, opened.has(v) ? T.showLess : T.showAll(all.length)) : null;
    return [el('h2', '', T.heading(T[v], all.length)), el('ul', v, ...rows), more].filter(Boolean);
  }), ...wildList());
}

function stats() {
  const d = data.summary.data?.state === 'no_report' ? null : data.summary.data, a = data.avalanche.data, next = data.next;
  // The step is told by the bars and the word as well as by the colour. Each figure is a button that shows its details below.
  const meter = (g, words) => (g ? el('span', `grade-of ${g.tone}`, el('i', 'bars', ...Array.from({ length: g.of }, (_, i) => el('i', i < g.step ? 'lit' : ''))), words === undefined ? T.grades[g.word] : words) : null);
  const stat = (icon, which, name, value, note, g, words) => { const none = value === null || value === undefined, b = button(icon, () => choose(which), el('span', 'name', name), el('span', 'value', el('b', '', value ?? '–'), el('small', '', none ? T.none : note ?? ''), none ? null : meter(g, words))); b.dataset.topic = which; return b; }, G = data.grades;
  const number = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 }, low = a?.bands.length > 1 ? a.bands.find((b) => b.toM) : null;
  const top = d?.snowSummitCm ?? null, base = d?.snowBaseCm ?? null;
  $('stats').replaceChildren(
    stat('i-lift', 'lifts', T.lifts, d?.liftsOpen?.toString(), `/ ${d?.liftsTotal ?? '?'}`, G.lifts), stat('i-piste', 'pistes', T.pistes, terrain.pistes.length ? d?.pistesOpen?.toString() : '0', terrain.pistes.length ? `/ ${d?.pistesTotal ?? '?'}` : T.wildOnly, terrain.pistes.length ? G.pistes : null),
    top === null && base !== null ? stat('i-depth', 'snow', T.snowBase, String(base), 'cm', G.snow) : stat('i-depth', 'snow', T.snow, top?.toString(), `cm${base === null ? '' : `${S.lang === 'zh' ? '，' : ', '}${d.snowBaseAt ? T.measuredAt(d.snowBaseAt.m, base) : `${T.base} ${base}`}`}`, G.snow),
    stat('i-flake', 'newSnow', T.newSnow, next.length ? next.reduce((s, h) => s + (h.snowfallCm ?? 0), 0).toFixed(0) : null, `cm${S.lang === 'zh' ? '，' : ', '}${T.gust} ${Math.max(0, ...next.map((h) => h.gustKmh ?? 0)).toFixed(0)} km/h`, G.newSnow),
    stat('i-avalanche', 'avalanche', T.avalanche, a ? String(a.level) : null, `/ 5${low && number[low.level] ? `${S.lang === 'zh' ? '，' : ', '}${T.below(low.toM, number[low.level])}` : ''}`, G.avalanche),
    stat('i-people', 'crowd', T.today, T[data.crowd[0].level], T.guess, G.crowd, ''));
}
/** Under the figures: the details of the chosen one, or the main points of today. */
const under = createDetails({ el, link, button, grade, tidy, now: () => ({ T, S, data, resorts, reports }), on, age, runsOf, rideOf, api, namePiste: (p) => (p.runs.length ? nice(p) : tidy(p.name)),
  nameLift: (l) => { const line = terrain.lifts.find((x) => x.id === l.line); return { line, name: plate(line?.name || l.name) }; },
  show(id) { glide($('scene')); pick(found(id)); }, failed: () => { $('message').textContent = T.failed; }, redraw: () => detail() });
const glide = (e) => e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
const NAMES = { lifts: 'lifts', pistes: 'pistes', snow: 'depth', newSnow: 'forecast', avalanche: 'avalanche', crowd: 'crowds' };
function detail() {
  for (const x of $('stats').children) x.setAttribute('aria-pressed', x.dataset.topic === topic);
  $('detail').hidden = !topic; for (const id of ['today', 'resorts', 'notices']) $(id).hidden = !!topic;
  if (!topic) { $('detail').replaceChildren(); $('today').replaceChildren(...under.today()); return; }
  const close = button('close', () => { const was = topic; choose(was); $('stats').querySelector(`[data-topic=${was}]`).focus({ preventScroll: true }); }, '×');
  close.setAttribute('aria-label', T.close);
  const signs = el('div', 'tabs', ...[...$('stats').children].map((x) => { const b = button(x.className, () => choose(x.dataset.topic)), name = T[NAMES[x.dataset.topic]]; b.title = name; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', x.dataset.topic === topic); return b; }));
  signs.id = 'topics'; signs.setAttribute('role', 'group'); signs.setAttribute('aria-label', T.figures);
  $('detail').replaceChildren(signs, el('h2', '', T[NAMES[topic]], close), ...under.topics[topic]().filter(Boolean));
}
/** Choosing a figure brings its details into view; choosing it again leaves the page where it is. */
function choose(which) {
  topic = topic === which ? null : which;
  if (topic === 'snow') wanted_?.();
  detail();
  if (topic) glide($(small.matches ? 'detail' : 'stats'));
}
function compare(reports) {
  const cell = (v, c) => el('td', c, v);
  $('resorts').replaceChildren(el('h2', '', T.resorts), el('div', 'scroll', el('table', '', el('thead', '', el('tr', '', ...[T.resort, T.lifts, T.pistes, T.depth, T.avalanche, S.suit ? T.good : null].filter(Boolean).map((x) => el('th', '', x)))),
    ...byRegion().map(([name, rs]) => el('tbody', '', el('tr', 'region', Object.assign(el('th', '', name), { colSpan: 6 })), ...rs.map((r) => {
      const x = reports.get(r.id), d = x?.summary.data, none = d?.state === 'no_report', depth = d?.snowSummitCm ?? d?.snowBaseCm;
      const go = button('', () => { if (S.resort !== r.id) { S.resort = r.id; load(); } scrollTo({ top: 0 }); }, r.name);
      return el('tr', r.id === S.resort ? 'here' : '', el('th', '', go), ...(!x ? ['…', '', '', '', ''].map((v) => cell(v)) : [
        cell(!d ? '–' : none ? T.noReport : `${d.liftsOpen ?? '?'}/${d.liftsTotal ?? '?'}`), cell(!d || none || (x.offPiste && d.pistesTotal === null) ? '–' : `${d.pistesOpen ?? '?'}/${d.pistesTotal ?? '?'}`), cell(none || depth === null || depth === undefined ? '–' : `${depth} cm`),
        cell(x.avalanche.data ? T.levelOf(x.avalanche.data.level) : '–'), ...(S.suit ? [cell(x.detail.ok ? T.count(x.pistes.filter((p) => running(p.state) && p.verdict === 'good').length) : '–')] : [])]));
    }))))));
}
/** What this page is, where its data comes from and who made it. */
function about() {
  const A = T.about, close = button('close', () => $('about').close(), '×'), head = el('h2', '', 'Piste Scout');
  close.setAttribute('aria-label', T.close); head.id = 'about-name';
  const names = byRegion().map(([name, rs]) => T.places(name, rs.map((r) => r.name)));
  $('about').replaceChildren(el('header', '', head, close), el('p', '', A.what),
    el('dl', '', ...[[A.resorts, [names.join(A.comma)]], [A.fresh, [A.freshText]], [A.official, [A.officialText]],
      [A.data, [el('ul', '', ...A.sources.map(([what, name, href, licence]) => el('li', '', `${what}${A.colon}`, link(name, href), licence && ` ${licence}`)))]],
      [A.author, [el('p', 'go', link('RedCarpG ›', 'https://github.com/RedCarpG'), link(`${T.code} ›`, 'https://github.com/RedCarpG/piste-scout')), el('p', '', A.licence)]],
    ].flatMap(([k, v]) => [el('dt', '', k), el('dd', '', ...v)])));
  $('about').showModal(); $('about').scrollTop = 0;
}
function notices() {
  $('notices').replaceChildren(el('h2', '', T.notices), data.notices.length ? el('ul', '', ...data.notices.map(([subject, text]) => el('li', '', el('b', '', subject), text))) : el('p', 'note', T.noNotices),
    ...data.resort.bulletins.map((b) => el('p', '', link(`${T.bulletin(b.name)} ›`, b.url))), link(`${T.website} ›`, data.resort.website));
  $('sources').replaceChildren(...[[T.status, age(data.summary.origin)], [T.pisteList, age(data.detail)], [T.avalanche, age(data.avalanche.origin)], [T.weather, age(data.weather.origin)]].map(([k, v]) => el('span', '', `${k}: `, ...v)),
    el('span', '', `${T.map}: © `, link('OpenStreetMap', 'https://www.openstreetmap.org/copyright'), ' (ODbL), ', link('OpenSkiData', 'https://openskidata.org'), ', ', link('Overture Maps', 'https://overturemaps.org'), ', Microsoft'), el('span', '', `${T.relief}: IGN LiDAR HD, Copernicus DEM (© DLR, Airbus, EU / ESA)`),
    el('span', '', T.safety), link(T.code, 'https://github.com/RedCarpG/piste-scout'));
}

/** What the mountain shows of today's snow. One depth stands for the whole mountain when only one is reported. */
function snowNow() {
  const d = data.summary.origin.ok && data.summary.data?.state !== 'no_report' ? data.summary.data : null, base = d?.snowBaseCm ?? d?.snowSummitCm ?? null, top = d?.snowSummitCm ?? base;
  const age = d?.lastSnowfall ? (Date.now() - new Date(d.lastSnowfall).getTime()) / 864e5 : Infinity;
  return { depth: base === null ? null : [base, top, data.resort.baseM, data.resort.summitM], fresh: age < 2 || !!data.sky?.snowCm };
}
const small = matchMedia(PHONE);
small.addEventListener('change', () => { if (bare) only(false); if (data) { chrome(); legend(); list(); mountain?.show(drawing()); } });
/** On a phone the map has room for numbers, not for names: these pistes carry the same number there and in the list. The longest ones, in the order of the list. */
const numbered = () => (small.matches && S.mode === 'pistes' ? (S.suit ? of('good') : choice().filter((p) => p.runs.length)).toSorted((a, b) => reachOf(b) - reachOf(a)).slice(0, 9).sort((a, b) => (S.suit ? 0 : rankOf(a) - rankOf(b)) || a.name.localeCompare(b.name)) : []);
const rankOf = (p) => [...GRADES, 'noGrade'].indexOf(gradeOf(p));
/** What is chosen at first: nothing on a phone, so the numbers and the list come first, nor when all pistes are shown alike. */
const first = () => (small.matches || !S.suit ? null : longest(of('good')) || longest(of('ok')) || choice()[0] || null);
const reachOf = (p) => runsOf(p).reduce((a, r) => a + r.lengthM, 0);
/** The lifts that go up to where something picked starts, then those that start where it ends. */
function linked(ids) {
  const near = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110574) < 200, all = [...terrain.pistes, ...terrain.lifts].filter((l) => ids.includes(l.id));
  const others = terrain.lifts.filter((l) => l.name && !ids.includes(l.id) && running(liftRow(l.id).state)), up = others.filter((l) => all.some((r) => near(l.line.at(-1), r.line[0])));
  return [...up, ...others.filter((l) => !up.includes(l) && all.some((r) => near(l.line[0], r.line.at(-1))))].map((l) => l.id);
}
/** The cameras whose place is known, as signs on the map. The chosen one comes first. */
const cameraSigns = () => data.cameras.map((c, i) => ({ id: `camera:${i}`, text: c.name, icon: 'camera', at: c.at, kind: 'camera', chosen: live === `camera:${i}` })).filter((n) => n.at && (camsOn() || n.chosen));
/** The stops of the part of the resort that is shown, with their number. */
const allHalts = () => (data.transit?.halts ?? []).map((h, i) => ({ h, i })).filter(({ h }) => part() < 0 || h.part === null || h.part === part());
const haltsHere = () => allHalts().filter(({ h, i }) => S[h.kind] || live === `halt:${i}`);
const haltSigns = () => haltsHere().map(({ h, i }) => ({ id: `halt:${i}`, text: h.name, icon: h.kind, at: h.at, kind: 'halt', chosen: live === `halt:${i}` }));
/** The shops and the things to do: those whose list is open, and those that are switched on. */
const chosen_ = (k, i) => (live === k ? i === spotlit : live === `${k}:${i}`);
const offerSigns = () => SERVED.filter((k) => S[k] || live === k).flatMap((k) => entries(k).map((x, i) => ({ id: `${k}:${i}`, text: live === `${k}:${i}` ? served : x.name, icon: k, sign: k === 'fun' ? `do-${x.kind}` : '', at: x.at, kind: 'service', chosen: chosen_(k, i), after: live !== k, many: chosen_(k, i) ? null : T.several[k] }))).filter((n) => n.at);
function drawing() {
  // After what is chosen, the entrances and the numbers on a phone; names of pistes and lifts find another place on their line.
  const d = drawn(), spots = placeSigns(), last = d.names.reduce((at, n, i) => (n.letter || n.way || (n.number && small.matches) || n.ids?.some((id) => picked?.runs.includes(id)) ? i + 1 : at), 0);
  return { ...d, names: [...spots.filter((n) => n.chosen), ...d.names.slice(0, last), ...haltSigns(), ...offerSigns(), ...cameraSigns(), ...spots.filter((n) => !n.chosen && !n.minor), ...d.names.slice(last), ...spots.filter((n) => !n.chosen && n.minor)] };
}
function drawn() {
  const d = { ...lines(), suits: S.suit, snow: snowNow() };
  if (!small.matches || d.route || d.place) return d;
  const ids = picked?.runs ?? [], ties = ids.length ? linked(ids) : [], good = of('good').flatMap((p) => p.runs), numbers = numbered(), count = new Map(numbers.map((p, i) => [p.runs[0], String(i + 1)]));
  const mine = d.names.filter((n) => n.ids?.some((id) => ids.includes(id))), gates = d.names.filter((n) => n.letter), rest = d.names.filter((n) => !n.letter && !mine.includes(n));
  return { ...d, loud: ids.length ? new Set([...ids, ...ties]) : good.length ? new Set(good) : null, hush: ids.length ? 0.35 : 0.5,
    names: [...mine, ...ties.slice(0, 3).map((id) => rest.find((n) => n.id === id)).filter(Boolean).map((n) => ({ ...n, always: true })), ...gates,
      ...rest.filter((n) => count.has(n.id)).map((n) => ({ ...n, number: count.get(n.id) })), ...rest.filter((n) => !count.has(n.id) && !ties.slice(0, 3).includes(n.id)).map((n) => ({ ...n, minor: true }))] };
}
function lines() {
  const state = new Map(data.lifts.filter((l) => l.line).map((l) => [l.line, running(l.state)])), pistes = choice(), runs = new Map();
  for (const r of terrain.pistes) { const p = pistes.find((x) => x.runs.includes(r.id)); runs.set(r.id, { look: p ? (p.verdict === 'good' ? 'good' : 'plain') : 'closed', mark: p?.verdict !== 'avoid' ? null : p.issue === 'flat' ? (r.flatM >= 100 ? 'flat' : null) : p.issue === 'steep' && S.suit && S.level === 'beginner' ? 'steep' : null, grade: (p ?? rowOf(r.id) ?? r).difficulty }); }
  for (const r of terrain.routes ?? []) runs.set(r.id, { look: 'wild', mark: null, grade: null });
  const focus = part() < 0 ? null : new Set(Object.keys(data.parts).filter((id) => data.parts[id] === part()));
  const gates = data.entrances.map((e, i) => ({ id: `entrance:${i}`, text: placeOf(i), letter: LETTERS[i], at: e.at, kind: 'gate' })).filter((_, i) => !focus || i === part()), liftsOn = new Map(terrain.lifts.map((l) => [l.id, data.detail.ok ? state.get(l.id) ?? false : true]));
  if (S.mode === 'route' && way?.ok) {
    const steps = way.steps.map((s, i) => ({ id: s.id, text: stepName(s), ids: [s.id], icon: s.kind === 'lift' ? rideOf(s.type) : null, part: s.parts.reduce((a, p) => (Math.abs(p.to - p.from) > Math.abs(a.to - a.from) ? p : a)), kind: s.kind === 'lift' ? 'lift' : 'good', number: String(i + 1) }));
    return { runs, lifts: liftsOn, names: [...gates, ...steps], grades: byGrade(), route: way.steps.flatMap((s) => s.parts), focus };
  }
  if (picked?.place) {
    // A lift ridden down lies on the same line as the ride up, which is the one drawn.
    const lead = WAYS.map((way) => openFirst(picked.place[way].filter((l) => l.kind === 'run' || !l.down)).map((l) => ({ way, l }))), parts = lead.map((all) => all.flatMap(({ l }) => l.parts.map((p) => ({ ...p, open: goes({ ...l, id: p.id }) }))));
    const names = lead.flatMap((all) => all.map(({ way, l }, i) => ({ id: l.id, ids: [l.id], text: linkName(l), part: l.parts.reduce((a, p) => (Math.abs(p.to - p.from) > Math.abs(a.to - a.from) ? p : a)), kind: goes(l) ? way : 'shut', grade: l.difficulty, icon: l.kind === 'lift' ? rideOf(terrain.lifts.find((x) => x.id === l.id).type) : null, way, always: i < 4, minor: !goes(l) })));
    return { runs, lifts: liftsOn, names: [...gates, ...names], grades: byGrade(), route: null, focus: null, place: { arrive: parts[0], leave: parts[1] }, loud: new Set(), hush: 0.3 };
  }
  // The lifts that carry people up the mountain, longest first.
  const big = terrain.lifts.filter((l) => l.name && liftsOn.get(l.id) && l.id !== picked?.lift?.id && l.type !== 'magic_carpet' && (!focus || focus.has(l.id))).sort((a, b) => b.lengthM - a.lengthM).map((l) => ({ id: l.id, text: plate(l.name), ids: [l.id], kind: 'lift', icon: rideOf(l.type) }));
  const named = (p) => ({ id: p.runs[0], text: p.lift ? p.name : nice(p), icon: p.lift ? rideOf(p.lift.type) : null, ids: p.runs, kind: p.verdict, grade: p.difficulty }), rest = (rows) => rows.filter((p) => p !== picked && p.runs.length).map(named);
  const first = picked?.runs.length ? [named(picked)] : [], open = rest(S.suit ? [...of('good'), ...of('avoid'), ...of('ok'), ...of('unknown')] : choice().toSorted((a, b) => reachOf(b) - reachOf(a)));
  // Closed pistes and those that no report mentions have names too; the map shows them close up.
  const shown = new Set([...first, ...open].flatMap((n) => n.ids)), shut = rest(data.pistes.filter((p) => !choice().includes(p) && here(p))), told = new Set([...shown, ...shut.flatMap((n) => n.ids)]);
  const silent = terrain.pistes.filter((r) => r.name && !told.has(r.id) && (!focus || focus.has(r.id))).map((r) => named(alone(r.id)));
  // Ways down that are no pistes, and where there are no pistes also the lifts that stand still: they are all there is to name.
  const off = (terrain.routes ?? []).filter((r) => r.id !== picked?.wild?.id).map((r, i) => ({ id: r.id, text: r.name, icon: null, ids: [r.id], kind: 'wild', grade: null, minor: i > 1 }));
  const still = terrain.pistes.length ? [] : terrain.lifts.filter((l) => l.name && !liftsOn.get(l.id) && l.id !== picked?.lift?.id).map((l) => ({ id: l.id, text: plate(l.name), ids: [l.id], kind: 'shut', icon: rideOf(l.type) }));
  const names = [...gates, ...first, ...open.slice(0, 6), ...big.slice(0, 6), ...still, ...off, ...open.slice(6), ...big.slice(6), ...[...shut, ...silent].map((n) => ({ ...n, kind: 'shut', minor: true }))];
  return { runs, lifts: liftsOn, names, grades: byGrade(), route: null, focus };
}
/** Where there are no pistes there is nothing to choose by rider, level or grade. */
function unsuited() { const none = !!terrain && !terrain.pistes.length; $('suit').hidden = none; if (none) $('rider').hidden = $('colours').hidden = true; }
function recolour() { keep(); smoothly(() => { chrome(); legend(); mountain?.show(drawing()); }); }
const keep = () => localStorage.setItem('piste-scout', JSON.stringify(S));
// Panels can be put away: the key and the list each by a handle at the side of the window, or everything at once, which leaves the mountain.
/** Puts away what is not wanted. `inert` takes it from the pointer, the keyboard and the reader; the style fades it, and names on the mountain may use its place. */
function panels() {
  const folds = !small.matches, noKey = folds && S.noKey, noList = folds && S.noList;
  const away = { key: bare || noKey, mode: bare || noList, list: bare || noList, 'fold-key': bare, 'fold-list': bare, run: bare && !told, bar: bare, resort: bare, message: bare, hint: bare, moves: bare, compass: bare, more: bare, stats: bare };
  for (const [id, off] of Object.entries(away)) $(id).inert = off;
  document.querySelector('main').inert = $('sources').inert = bare;
  Object.assign(document.body.dataset, { bare, nokey: noKey, nolist: noList });
  for (const [id, off, name] of [['fold-key', S.noKey, T.foldKey], ['fold-list', S.noList, T.foldList]]) { $(id).textContent = off ? name : ''; $(id).title = off ? T.unhide(name) : T.hide(name); $(id).setAttribute('aria-label', $(id).title); $(id).setAttribute('aria-expanded', !off); }
  $('bare').replaceChildren(el('span', '', bare ? T.panels : T.bare)); $('bare').title = `${bare ? T.panels : T.bare} (H)`; $('bare').setAttribute('aria-label', bare ? T.panels : T.bare);
  mountain?.cleared();
}
/** With the panels away, what is chosen on the mountain still says what it is, in a small panel. */
function answer(id) {
  if (!bare) return;
  const now = !!id && !/^(camera|halt|rental|fun):/.test(id);
  if (now === told) return;
  told = now; panels();
}
let curtain = [], opening = 0;
/**
 * Only the mountain, or everything again. The canvas grows over the whole window and the picture keeps its size, so more of the mountain is uncovered instead of the picture jumping.
 * Where the picture is only the upper part of the page, on a phone, it glides to the middle.
 */
function only(on) {
  if (!mountain || !data || on === bare) return;
  unwatch();
  const scene = $('scene');
  if (on && scene.getBoundingClientRect().bottom < 200) scrollTo(0, 0);
  const mine = ++opening, ms = calm.matches ? 0 : 320, knob = $('bare').getBoundingClientRect(), covers = [$('mountain'), $('heights'), $('tags'), $('lens')];
  // The usual place and height of the picture, which the page keeps meanwhile.
  document.body.classList.remove('wide');
  const usual = $('mountain').getBoundingClientRect(), top = usual.top, height = usual.height;
  document.body.classList.add('wide');
  const full = $('mountain').clientHeight, portrait = innerWidth < 1100 && innerHeight > innerWidth, middle = small.matches ? full / 2 - height * 0.56 : portrait ? full / 2 - height * 0.3 : 0;
  bare = on; told = false; panels();
  const [a, b] = on ? [top, middle] : [curtain.length ? middle : top, top], shut = `inset(0 0 ${Math.max(0, full - height - top)}px 0)`;
  for (const x of curtain) x.cancel();
  const how = { duration: ms, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'forwards' }, t = [{ clipPath: shut }, { clipPath: 'inset(0)' }];
  curtain = covers.map((e) => e.animate(on ? t : t.toReversed(), how));
  const end = $('bare').getBoundingClientRect();
  $('tools').animate({ translate: [`${Math.round(knob.right - end.right)}px ${Math.round(knob.top - end.top)}px`, '0 0'] }, { ...how, fill: 'none' });
  const started = performance.now(), ease = (k) => k * k * (3 - 2 * k);
  const step = () => {
    if (mine !== opening) return;
    const k = ms ? Math.min(1, (performance.now() - started) / ms) : 1;
    if (k === 1 && !on) { document.body.classList.remove('wide'); for (const x of curtain) x.cancel(); curtain = []; mountain.stretch(0); } else mountain.stretch(height, a + (b - a) * ease(k));
    if (k === 0 || k === 1) { mountain.cleared(); mountain.now(); }
    if (k < 1) requestAnimationFrame(step);
  };
  mountain.stretch(height, a); mountain.now(); step();
}
function pick(p, move = true) {
  // Something picked in another part of the resort takes the page there.
  if (p?.runs.length && !here(p)) { S.part[S.resort] = data.parts[p.runs[0]]; keep(); legend(); }
  if (p && p !== picked) appear($('run'));
  picked = p; from = null;
  run(); list();
  mountain?.show(drawing());
  mountain?.choose(p?.runs ?? [], p?.verdict === 'avoid', move);
}

// ?weather= with one of these names shows made-up weather, to see what it looks like on a dry day. The page says so.
const DEMOS = {
  light: () => ({ snowCm: 0.2, rainMm: 0, lineM: null, gustKmh: 15 }),
  snow: () => ({ snowCm: 1, rainMm: 0, lineM: null, gustKmh: 30 }),
  heavy: () => ({ snowCm: 3, rainMm: 0, lineM: null, gustKmh: 55 }),
  mixed: (r) => ({ snowCm: 1, rainMm: 1.4, lineM: Math.round((r.baseM + r.summitM) / 200) * 100, gustKmh: 25 }),
  drizzle: () => ({ snowCm: 0, rainMm: 0.5, lineM: null, gustKmh: 15 }),
  rain: () => ({ snowCm: 0, rainMm: 8, lineM: null, gustKmh: 40 }),
  wind: () => null, dusk: () => null,
};
const wanted = new URLSearchParams(location.search).get('weather'), demo = Object.hasOwn(DEMOS, wanted ?? '') ? DEMOS[wanted] : null;
let wanted_ = null;
/** Resolves when the table of resorts is within a screen of the window, or the snow depths of all resorts are asked for; `gone` says that nobody waits any more. */
function nearTable(gone) {
  return new Promise((done) => {
    const end = () => { seen.disconnect(); if (wanted_ === end) wanted_ = null; done(); };
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting || gone()) end(); }, { rootMargin: '100% 0px' });
    wanted_?.(); wanted_ = end;
    if (topic === 'snow') end(); else seen.observe($('resorts'));
  });
}
let shown = null;
async function load() {
  unwatch(); keep();
  if (!data) chrome();
  const mine = ++turn, who = rider(), ask = (id) => api.report(id, who, S.lang);
  // `moving`: to another resort than the one on the page; `staged`: the wait is shown on a cover with a bar.
  const opening = !data, moving = !opening && (covered || S.resort !== data.resort.id), staged = opening || moving;
  if (opening) { delete veil?.dataset.failed; if (veil) veil.querySelector('button').hidden = true; progress('code'); }
  if (moving) cover();
  // The heights are the largest file: they are fetched beside the report, not after it.
  const heights = mountain && shown !== S.resort ? mountain.read(S.resort, staged ? (f) => { if (mine === turn) progress('relief', f); } : undefined) : null;
  heights?.catch(() => {});
  // Mostly it is there at once: then no word about it, which would only flash.
  const word = setTimeout(() => { if (mine === turn && !covered) $('message').textContent = T.loading; }, data ? 600 : 0);
  try {
    const [d, t] = await Promise.all([ask(S.resort).then((x) => { if (staged && mine === turn) progress('data'); return x; }), Promise.resolve(terrain?.resort === S.resort ? terrain : api.terrain(S.resort)).then((x) => { if (staged && mine === turn) progress('map'); return x; })]);
    if (mine !== turn) return; // a later choice is already loading
    const relief = mountain && shown !== t.resort ? await (t.resort === S.resort && heights ? heights : mountain.read(t.resort)) : null;
    if (mine !== turn) return;
    if (staged) progress('relief');
    if (passing && relief) mountain.expect(relief, t, d.resort.view);
    // The cover is fully there before anything under it changes.
    if (moving) { await wait(Math.max(0, (calm.matches ? 0 : passing ? 950 : 300) - (performance.now() - coveredAt))); if (mine !== turn) return; }
    // On a journey nothing covers the picture, so the houses and the fine ground are waited for before the new resort takes its place.
    if (passing && relief) {
      await Promise.race([mountain.fine(t.resort), wait(12_000)]); if (mine !== turn) return; progress('detail');
      // The resort that is left keeps its pistes while the camera travels, and goes into the mountains as it arrives; only then does the next one take its place.
      await wait(mountain.toward(relief, d.resort.view, d.resort.group)); if (mine !== turn) return;
    }
    clearTimeout(word);
    const same = data?.resort.id === d.resort.id, sameRider = same && data.rider.discipline === d.rider.discipline && data.rider.level === d.rider.level, name = picked?.name, id = picked?.runs[0], spot = same && picked?.place && picked;
    let fine = null;
    const change = () => {
      data = d; terrain = t; chrome();
      if (!same) under.reset();
      if (!sameRider) opened = new Set();
      picked = (spot && (spot.gate === undefined ? { ...spot, place: d.places.find((p) => p.id === spot.place.id) } : { ...spot, place: d.entrances[spot.gate] })) || (same && (d.pistes.find((p) => p.name === name && here(p)) ?? (id && (alone(id) ?? wildRow(id) ?? liftRow(id))))) || (same ? null : first());
      const o = d.summary.origin;
      if (demo) { d.sky = demo(d.resort); d.gustKmh = d.sky?.gustKmh ?? (wanted === 'wind' ? 75 : 0); d.windFromDeg = 315; }
      mountain?.weather(d.sky && { ...d.sky, cloudM: d.resort.summitM }, d.gustKmh, d.windFromDeg, demo ? +(wanted === 'dusk') : null);
      $('when').textContent = `${on(d.crowd[0].date, { month: 'long', day: 'numeric', weekday: 'long' })}${o.ok ? ` · ${clock(o.reportedAt ?? o.readAt)} ${o.reportedAt ? T.reported : T.read}` : ''}`;
      if (d.dayOver) $('when').append(el('span', '', T.dayOver(clock(d.detail.reportedAt ?? d.detail.readAt))));
      if (demo) $('when').append(el('span', 'demo', T.demo, el('small', '', ...[...Object.keys(DEMOS), ''].map((k) => { const a = el('a', k === wanted ? 'on' : '', T.demos[k]); a.href = k ? `?weather=${k}` : './'; return a; }))));
      else {
        const now = [d.sky && (d.sky.lineM ? T.sleet(d.sky.lineM) : (d.sky.snowCm ? T.snowing : T.raining)[falls(d.sky)]), d.gustKmh >= 40 && T.windy(Math.round(d.gustKmh), d.windFromDeg ?? null)].filter(Boolean);
        if (now.length) $('when').append(el('span', '', `${now.join(T.about.comma)}${T.forecastNow}`));
      }
      for (const [k, has] of [['pass', d.pass], ['rental', d.services], ['fun', d.services]]) { $(k).hidden = !has; $(k).replaceChildren(el('i', `board ${k}`), T[k]); } ajar();
      way = null; if (S.mode === 'route') { picked = null; checkStops(); }
      reports = new Map([[d.resort.id, d]]); stats(); detail(); notices(); legend(); run(); list();
      if (relief) { fine = mountain.load(t, d.resort.view, drawing(), relief, d.resort.group, passing); shown = t.resort; }
      if (S.mode !== 'route') pick(picked, false);
      $('message').textContent = !mountain ? T.noView : d.detail.ok ? '' : T.noStatus;
      makeRoom();
    };
    if (moving) { change(); mountain?.now(); } else await smoothly(change);
    if (mine !== turn) return;
    if (S.mode === 'route') { await plan(!same || !sameRider); if (mine !== turn) return; }
    // Houses, rock and the fine ground arrive after the heights. Behind a cover they are waited for, though not for ever: the mountain without them is still true.
    if (staged && fine) { await Promise.race([fine, wait(8000)]); if (mine !== turn) return; mountain.now(); }
    if (staged) { progress('detail'); progress('picture'); }
    // On a journey the words come back when the camera has arrived.
    // The panels start back a little before the camera has landed, so that both come to rest together.
    if (passing) { await wait(Math.max(0, mountain.travel() - 350)); if (mine !== turn) return; }
    if (opening) unveil(); else uncover();
    document.body.dataset.ready = S.resort;
    reach();
    compare(reports);
    // The other resorts are only for the table far down the page and for the snow depths: they are read when one of the two comes near, not on a phone that never scrolls there.
    await nearTable(() => mine !== turn);
    if (mine !== turn) return;
    await Promise.all(resorts.filter((r) => r.id !== d.resort.id).map((r) => ask(r.id).then((x) => { if (mine !== turn) return; reports.set(r.id, x); compare(reports); if (topic === 'snow') detail(); }, () => {})));
    if (mine === turn) document.body.dataset.compared = S.resort;
  } catch (e) {
    clearTimeout(word);
    if (mine === turn) $('message').textContent = T.failed;
    if (mine === turn && opening && veil && !veil.classList.contains('done')) {
      veil.dataset.failed = 'data'; veil.querySelector('p').textContent = T.veil.failed;
      const again = veil.querySelector('button'); again.textContent = T.veil.again; again.hidden = false; again.onclick = load;
    }
    if (mine === turn && covered) {
      $('message').textContent = '';
      shift.dataset.failed = 'data'; shift.querySelector('p').textContent = T.veil.failed;
      const [again, back] = shift.querySelectorAll('button'), last = data.resort;
      again.textContent = T.veil.again; again.hidden = false; again.onclick = load;
      // The mountain that was there is still under the cover.
      if (last.id !== S.resort) { back.textContent = T.veil.back(last.name); back.hidden = false; back.onclick = () => { S.resort = last.id; load(); }; }
    }
    console.error(e);
  }
}
$('about-open').onclick = about;
// A click beside the window closes it, as Escape does.
$('about').addEventListener('click', (e) => { if (e.target === $('about')) $('about').close(); });
$('lang').onclick = () => { S.lang = S.lang === 'zh' ? 'en' : 'zh'; load(); };
$('all').onclick = () => mountain?.home(); $('in').onclick = () => mountain?.zoom(0.7); $('out').onclick = () => mountain?.zoom(1.43); $('left').onclick = () => mountain?.turn(-30); $('right').onclick = () => mountain?.turn(30);
$('mountain').addEventListener('turned', () => { $('hint').hidden = true; }, { once: true });
$('more').onclick = () => glide($('stats'));
$('bare').onclick = () => only(!bare);
$('fold-key').onclick = () => { S.noKey = !S.noKey; keep(); panels(); }; $('fold-list').onclick = () => { S.noList = !S.noList; keep(); panels(); };
// The compass: the dial is always there, the ring comes while the camera turns.
if (mountain) {
  const small_ = dial($('compass')), wide = ring();
  $('heights').before(wide.box); $('compass').onclick = () => mountain.north();
  mountain.follow((camera, project, room) => { small_.turn(camera, T); wide.turn(camera, project, room, T); });
}
if (!mountain) $('camera').hidden = $('compass').hidden = $('key').hidden = $('fold-key').hidden = true;
// On a phone the mountain fills the screen and the rest is on a sheet. See web/next.js.
const deck = document.documentElement.dataset.next !== undefined && mountain ? sheet(() => mountain, () => T.sheet) : null;
// A link can lead to a resort and to something in it: #isola-2000, #isola-2000/piste/lombarde, #isola-2000/rental. The names are those of src/spots.ts.
// Set while the page is open, it goes there without loading the page again.
let goal = null, before = null;
/** Takes the wish out of the address, so that the same link works again after the reader has moved on. */
function wish() {
  if (location.hash.length < 2) return false;
  let words = [];
  try { words = decodeURIComponent(location.hash.slice(1)).split('/'); } catch { /* not a link of ours */ }
  history.replaceState(history.state, '', location.pathname + location.search);
  const [resort, kind = '', id = ''] = words;
  if (!resorts.some((r) => r.id === resort)) return false;
  goal = { resort, kind, id }; S.resort = resort;
  return true;
}
/** Shows what was wished for, once its resort is on the page. */
async function reach() {
  const g = goal;
  goal = null;
  if (!g || g.resort !== data.resort.id) return;
  if ($('about').open) $('about').close();
  if (before !== null) { if ($('message').textContent === T.noSpot) $('message').textContent = before; before = null; }
  only(false); unwatch(); glide($('scene'));
  if (picked !== null) leave();
  if (!g.kind) return;
  const list = { rental: 'rental', activity: 'fun' }[g.kind], s = g.id ? data.spots?.find((x) => x.kind === g.kind && x.id === g.id) : null;
  if (!s) {
    if (list && data.services) offer(list); else if (g.kind === 'pass' && data.pass) buy();
    if (g.id) { before = $('message').textContent; $('message').textContent = T.noSpot; }
    return;
  }
  if (S.mode === 'route' && ['piste', 'lift', 'entrance'].includes(s.kind)) {
    S.mode = 'pistes'; asked++; way = null; keep();
    await smoothly(() => { chrome(); legend(); });
    if (data.resort.id !== g.resort) return;
  }
  if (s.kind === 'piste') pick(typeof s.ref === 'string' ? found(s.ref) : data.pistes[s.ref]);
  else if (s.kind === 'lift') pick(liftRow(s.ref));
  else if (s.kind === 'entrance') arrive(s.ref);
  else if (s.kind === 'stop') toHalt(s.ref);
  else if (s.kind === 'camera') document.dispatchEvent(new CustomEvent('show-camera', { detail: { name: s.name } }));
  else { offer(list); spotlight(s.ref); if (listed()[s.ref].at) mountain?.visit(listed()[s.ref].at, 1500); }
}
addEventListener('hashchange', () => { if (wish()) { if (document.body.dataset.ready === S.resort && !covered) reach(); else load(); } });
wish();
load();
// ?test in the address runs the same moves on every device and says how fast the pictures came, to be copied and sent. See web/test.js.
if (new URLSearchParams(location.search).has('test')) import('./test.js').then((m) => m.run(() => mountain, () => T.test, () => document.body.dataset.ready === S.resort && !covered), console.warn);
// On a phone the back key first closes what was opened, one thing at a time, and leaves the page only when nothing is open.
// One entry of the history stands for "something is open"; it is taken away again when everything was closed by hand.
const fingers = matchMedia('(max-width: 760px), (pointer: coarse)');
let held = history.state?.open === 1, undoing = false;
const openNow = () => unlist !== null || !!deck?.layers || $('about').open || live !== null || topic !== null || picked !== null || bare || deck?.at === 'full';
function remember() {
  if (!fingers.matches || undoing) return;
  if (openNow() && !held) { history.pushState({ open: 1 }, ''); held = true; }
  else if (!openNow() && held) { undoing = true; history.back(); }
}
addEventListener('popstate', () => {
  held = history.state?.open === 1;
  if (undoing) { undoing = false; return; }
  if (location.hash.length > 1) return; // a link to a place, not a step back
  if (unlist) unlist(); else if (deck?.layers) deck.shut(); else if ($('about').open) $('about').close(); else if (live !== null) unwatch(); else if (topic !== null) choose(topic); else if (deck?.at === 'full') deck.rest('half'); else if (picked !== null) leave(); else if (bare) only(false);
  remember();
});
for (const kind of ['click', 'pointerup', 'keyup']) addEventListener(kind, () => { setTimeout(remember, 0); setTimeout(remember, 400); }, true);
