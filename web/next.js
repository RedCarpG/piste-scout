// The phone page (?old in the address brings back the one before it): the mountain fills the screen and stays; everything else is on a sheet
// that is pulled up from the bottom and rests at three heights, or, on a phone held sideways, stands at the right and is pushed out to that side. What the map shows and how it is painted sit behind one
// button, "Layers". The panels are the page's own, moved here; nothing in them is made twice.

import { PHONE } from './mountain.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const el = (tag, id, ...kids) => { const e = document.createElement(tag); if (id) e.id = id; e.append(...kids); return e; };

/** mountain: () => the picture or null. words: () => { layers, pull }. */
export function sheet(mountain, words) {
  const body = el('div', 'sheet-body'), grip = Object.assign(el('button', 'sheet-grip', el('i')), { type: 'button' });
  const box = el('section', 'sheet', grip, body);
  body.append($('live'), $('run'), $('stats'), $('mode'), $('who'), $('list'), document.querySelector('main'), $('sources'));
  const open = Object.assign(el('button', 'layers-open'), { type: 'button' }), panel = el('div', 'layers-panel', $('look'), $('key'));
  panel.hidden = true; open.setAttribute('aria-haspopup', 'true'); open.setAttribute('aria-controls', 'layers-panel');
  document.body.append(box, open, panel);
  const name = () => { open.setAttribute('aria-label', words().layers); open.title = words().layers; grip.setAttribute('aria-label', words().pull); };
  name(); new MutationObserver(name).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /** Held sideways: wide and very low. The same words stand in web/style.css. */
  const lying = matchMedia('(orientation: landscape) and (max-height: 500px)'), broad = () => Math.round(clamp(innerWidth * 0.42, 300, 400));
  /** Where the sheet rests, in pixels of the screen: three heights, or sideways only away (its grip stays) and there. */
  const rests = () => (lying.matches ? { peek: 28, half: broad(), full: broad() } : { peek: 104, half: Math.round(innerHeight * 0.45), full: innerHeight - 128 }), order = () => (lying.matches ? ['peek', 'half'] : ['peek', 'half', 'full']);
  let at = 'peek', shown = 0, moving = 0, frame = { base: 0, drop: 0, aside: 0 };
  /** The picture keeps clear of the sheet up to its middle rest; behind a full sheet it stays where it was. It is never smaller than the screen is wide allows, so above a half-open sheet it reaches a little under the name and the sheet. */
  const picture = (h) => { if (lying.matches) return { base: innerHeight, drop: 12, aside: h }; const free = innerHeight - Math.min(h, rests().half), base = clamp(free - 60, innerWidth * 1.25, innerWidth * 1.9); return { base, drop: (free - base) / 2 + 16, aside: 0 }; };
  const place = (h) => { shown = h; document.documentElement.style.setProperty('--sheet', `${Math.round(h)}px`); };
  function frameTo(to, ms) {
    const from = { ...frame }, began = performance.now(), mine = ++moving;
    const step = () => {
      if (mine !== moving) return;
      const k = ms ? Math.min(1, (performance.now() - began) / ms) : 1, e = k * k * (3 - 2 * k);
      frame = { base: from.base + (to.base - from.base) * e, drop: from.drop + (to.drop - from.drop) * e, aside: from.aside + (to.aside - from.aside) * e };
      mountain()?.stretch(frame.base, frame.drop, frame.aside);
      if (k < 1) requestAnimationFrame(step); else { mountain()?.cleared(); mountain()?.now(); }
    };
    step();
  }
  function rest(where, quick = false) {
    if (lying.matches && where === 'full') where = 'half';
    at = where; document.documentElement.style.setProperty('--broad', `${broad()}px`); box.dataset.at = where; grip.setAttribute('aria-expanded', where !== 'peek');
    const ms = quick || still.matches ? 0 : 300;
    box.style.transition = ms ? `translate ${ms}ms cubic-bezier(.3, 0, .2, 1)` : 'none';
    place(rests()[where]);
    if (where !== 'full' && !lying.matches) body.scrollTop = 0;
    frameTo(picture(rests()[where]), frame.base ? ms : 0);
  }

  // Pulling. Below its full height the whole sheet is a handle; at full height, and always sideways, its contents scroll and only the grip pulls.
  let pull = null;
  box.addEventListener('pointerdown', (e) => {
    if (e.button || ((at === 'full' || lying.matches) && !grip.contains(e.target))) return;
    pull = { id: e.pointerId, y: lying.matches ? e.clientX : e.clientY, from: shown, rest: at, moved: false };
  });
  box.addEventListener('pointermove', (e) => {
    if (!pull || e.pointerId !== pull.id) return;
    const dy = (lying.matches ? e.clientX : e.clientY) - pull.y, r = rests();
    if (!pull.moved && Math.abs(dy) < 7) return;
    if (!pull.moved) { pull.moved = true; box.setPointerCapture(e.pointerId); box.style.transition = 'none'; }
    place(clamp(pull.from - dy, r.peek - (lying.matches ? 0 : 20), r.full + (lying.matches ? 0 : 20)));
  });
  const let_go = (e) => {
    if (!pull || e.pointerId !== pull.id) return;
    const p = pull; pull = null;
    if (!p.moved) return;
    // The click that follows a pull must not press what lay under the finger.
    const swallow = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => removeEventListener('click', swallow, true), 60);
    // Pulled far enough, it goes to the next rest that way; else back to the nearest. From one end a long pull may pass the middle.
    const r = rests(), all = order(), near = all.reduce((a, k) => (Math.abs(r[k] - shown) < Math.abs(r[a] - shown) ? k : a)), went = shown - p.from;
    rest(Math.abs(went) > 44 && near === p.rest ? all[clamp(all.indexOf(p.rest) + Math.sign(went), 0, all.length - 1)] : near);
  };
  box.addEventListener('pointerup', let_go); box.addEventListener('pointercancel', let_go);
  grip.addEventListener('click', () => rest(at === 'peek' ? 'half' : lying.matches ? 'peek' : at === 'half' ? 'full' : 'half'));
  // A touch on the mountain behind a full sheet brings the mountain back.
  $('mountain').addEventListener('pointerdown', () => { if (at === 'full') rest('half'); });

  // What is chosen comes into sight by itself: a piste, a place or a stop at the middle rest, with the mountain above; the details of a figure need the full height.
  const first = (e) => !!e.textContent.trim();
  new MutationObserver(() => { if (first($('run')) && at !== 'half') rest('half'); else if (first($('run'))) body.scrollTop = 0; }).observe($('run'), { childList: true });
  new MutationObserver(() => { if (!$('live').hidden) { if (at !== 'half') rest('half'); body.scrollTop = 0; } }).observe($('live'), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!$('detail').hidden && at !== (lying.matches ? 'half' : 'full')) rest('full'); }).observe($('detail'), { attributes: true, attributeFilter: ['hidden'] });

  // Layers: one button, one small window; a touch beside it or Escape closes it.
  const shut = () => { panel.hidden = true; open.setAttribute('aria-expanded', 'false'); };
  open.addEventListener('click', () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', !panel.hidden); });
  addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !open.contains(e.target)) shut(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });

  // Turned sideways the sheet stands beside the mountain, so it is there from the start; upright again it goes down unless it says something about what is chosen.
  let lay = lying.matches, turned = -1e9;
  addEventListener('resize', () => {
    const now = performance.now();
    if (lay !== lying.matches) { lay = lying.matches; turned = now; rest(lay || first($('run')) || !$('live').hidden ? 'half' : 'peek', true); } else rest(at, true);
    // A phone being turned reports its size in several steps, and the resort has to fit the last of them.
    if (now - turned < 800) mountain()?.home();
  });
  // The page of a wide window is built differently: a window that becomes one starts again.
  matchMedia(PHONE).addEventListener('change', () => location.reload());
  rest(lay ? 'half' : 'peek', true);
  return { rest, get at() { return at; }, shut, get layers() { return !panel.hidden; } };
}
