// The phone page (?old in the address brings back the one before it): the mountain fills the screen and stays; everything else is on a sheet
// that is pulled up from the bottom and rests at three heights. What the map shows and how it is painted sit behind one
// button, "Layers". The panels are the page's own, moved here; nothing in them is made twice.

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
  /** The three heights where the sheet rests, in pixels of the screen. */
  const rests = () => ({ peek: 104, half: Math.round(innerHeight * 0.45), full: innerHeight - 128 });
  let at = 'peek', shown = 0, moving = 0, frame = { base: 0, drop: 0 };
  /** The picture keeps clear of the sheet up to its middle rest; behind a full sheet it stays where it was. It is never smaller than the screen is wide allows, so above a half-open sheet it reaches a little under the name and the sheet. */
  const picture = (h) => { const free = innerHeight - Math.min(h, rests().half), base = clamp(free - 60, innerWidth * 1.25, innerWidth * 1.9); return { base, drop: (free - base) / 2 + 16 }; };
  const place = (h) => { shown = h; document.documentElement.style.setProperty('--sheet', `${Math.round(h)}px`); };
  function frameTo(to, ms) {
    const from = { ...frame }, began = performance.now(), mine = ++moving;
    const step = () => {
      if (mine !== moving) return;
      const k = ms ? Math.min(1, (performance.now() - began) / ms) : 1, e = k * k * (3 - 2 * k);
      frame = { base: from.base + (to.base - from.base) * e, drop: from.drop + (to.drop - from.drop) * e };
      mountain()?.stretch(frame.base, frame.drop);
      if (k < 1) requestAnimationFrame(step); else { mountain()?.cleared(); mountain()?.now(); }
    };
    step();
  }
  function rest(where, quick = false) {
    at = where; box.dataset.at = where; grip.setAttribute('aria-expanded', where !== 'peek');
    const ms = quick || still.matches ? 0 : 300;
    box.style.transition = ms ? `translate ${ms}ms cubic-bezier(.3, 0, .2, 1)` : 'none';
    place(rests()[where]);
    if (where !== 'full') body.scrollTop = 0;
    frameTo(picture(rests()[where]), frame.base ? ms : 0);
  }

  // Pulling. Below its full height the whole sheet is a handle; at full height its contents scroll and only the grip pulls.
  let pull = null;
  box.addEventListener('pointerdown', (e) => {
    if (e.button || (at === 'full' && !grip.contains(e.target))) return;
    pull = { id: e.pointerId, y: e.clientY, from: shown, rest: at, moved: false };
  });
  box.addEventListener('pointermove', (e) => {
    if (!pull || e.pointerId !== pull.id) return;
    const dy = e.clientY - pull.y, r = rests();
    if (!pull.moved && Math.abs(dy) < 7) return;
    if (!pull.moved) { pull.moved = true; box.setPointerCapture(e.pointerId); box.style.transition = 'none'; }
    place(clamp(pull.from - dy, r.peek - 20, r.full + 20));
  });
  const let_go = (e) => {
    if (!pull || e.pointerId !== pull.id) return;
    const p = pull; pull = null;
    if (!p.moved) return;
    // The click that follows a pull must not press what lay under the finger.
    const swallow = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => removeEventListener('click', swallow, true), 60);
    // Pulled far enough, it goes to the next rest that way; else back to the nearest. From one end a long pull may pass the middle.
    const r = rests(), order = ['peek', 'half', 'full'], near = order.reduce((a, k) => (Math.abs(r[k] - shown) < Math.abs(r[a] - shown) ? k : a)), went = shown - p.from;
    rest(Math.abs(went) > 44 && near === p.rest ? order[clamp(order.indexOf(p.rest) + Math.sign(went), 0, 2)] : near);
  };
  box.addEventListener('pointerup', let_go); box.addEventListener('pointercancel', let_go);
  grip.addEventListener('click', () => rest(at === 'peek' ? 'half' : at === 'half' ? 'full' : 'half'));
  // A touch on the mountain behind a full sheet brings the mountain back.
  $('mountain').addEventListener('pointerdown', () => { if (at === 'full') rest('half'); });

  // What is chosen comes into sight by itself: a piste, a place or a stop at the middle rest, with the mountain above; the details of a figure need the full height.
  const first = (e) => !!e.textContent.trim();
  new MutationObserver(() => { if (first($('run')) && at !== 'half') rest('half'); else if (first($('run'))) body.scrollTop = 0; }).observe($('run'), { childList: true });
  new MutationObserver(() => { if (!$('live').hidden) { if (at !== 'half') rest('half'); body.scrollTop = 0; } }).observe($('live'), { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!$('detail').hidden && at !== 'full') rest('full'); }).observe($('detail'), { attributes: true, attributeFilter: ['hidden'] });

  // Layers: one button, one small window; a touch beside it or Escape closes it.
  const shut = () => { panel.hidden = true; open.setAttribute('aria-expanded', 'false'); };
  open.addEventListener('click', () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', !panel.hidden); });
  addEventListener('pointerdown', (e) => { if (!panel.hidden && !panel.contains(e.target) && !open.contains(e.target)) shut(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });

  addEventListener('resize', () => rest(at, true));
  // Turned sideways the phone is wide enough for the wide page, which is built differently: start again there.
  matchMedia('(max-width: 760px)').addEventListener('change', () => location.reload());
  rest('peek', true);
  return { rest, get at() { return at; }, shut, get layers() { return !panel.hidden; } };
}
