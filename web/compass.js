// Which way is north: a small dial, always there, that is also the button back to north; and, only while the camera turns,
// a thin wide ring that lies level around what is looked at. Both turn with the mountain; neither moves by itself.

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const svg = (tag, attributes = {}, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v); e.append(...kids); return e; };
const f1 = (v) => v.toFixed(1);
/** The compass bearing the camera looks to, 0 to 360. from: the bearing it stands at. */
export const facing = (from) => (((from + 180) % 360) + 360) % 360;
/** Which of the eight directions a bearing is nearest to, 0 for north, 2 for east. */
export const eighth = (bearing) => Math.round(bearing / 45) % 8;

/** Fills the button of the small dial. Its label says where the camera looks. */
export function dial(button) {
  const letter = svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' });
  const card = svg('g', {}, svg('path', { class: 'ticks', d: [45, 90, 135, 180, 225, 270, 315].map((a) => { const s = Math.sin(a * RAD), c = -Math.cos(a * RAD), r = a % 90 ? 22.6 : 20.6; return `M${f1(s * r)} ${f1(c * r)}L${f1(s * 24.4)} ${f1(c * 24.4)}`; }).join('') }),
    svg('path', { class: 'north', d: 'M0-12.5 4.6 0H-4.6z' }), svg('path', { class: 'south', d: 'M0 12.5 4.6 0H-4.6z' }));
  button.append(svg('svg', { viewBox: '-28 -28 56 56', 'aria-hidden': 'true' }, card, letter));
  let said = '';
  return { turn(camera, words) {
    const to = facing(camera.from), a = -to * RAD;
    card.setAttribute('transform', `rotate(${f1(-to)})`);
    // The letter goes round with the dial but stays upright.
    letter.setAttribute('x', f1(Math.sin(a) * 20)); letter.setAttribute('y', f1(-Math.cos(a) * 20));
    const label = words.facing(words.directions[eighth(to)], Math.min(to, 360 - to) < 1);
    if (label !== said) { said = label; letter.textContent = words.directions[0]; button.title = label; button.setAttribute('aria-label', label); }
  } };
}

/** How clear the ring is at a bearing, for a camera that stands at the bearing `from`: 1 on the side of the reader, almost nothing opposite. */
export const clear = (bearing, from) => 0.14 + 0.86 * ((1 + Math.cos((bearing - from) * RAD)) / 2) ** 1.2;

/** The wide ring: one thin line that lies level around what is looked at, with a small letter in a gap at each of the four directions. Its far side fades, as if it went behind the mountain. It keeps its size on the screen, however near the camera is. */
export function ring() {
  const STEPS = 72, edges = Array.from({ length: STEPS }, () => svg('path', { class: 'edge' })), parts = Array.from({ length: STEPS }, () => svg('path', { class: 'line' })), north = svg('path', { class: 'north' });
  const letters = Array.from({ length: 4 }, () => svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }));
  const box = svg('svg', { id: 'ring', 'aria-hidden': 'true' }, ...edges, ...parts, north, ...letters);
  let awake = 0, was = null, seen = -Infinity;
  return { box, turn(camera, project, { wide, foot, small }, words) {
    // It comes when the reader turns the camera, not on the way to another resort, and goes soon after the camera rests.
    const turned = was !== null && Math.abs(was - camera.from) > 0.05 && document.body.dataset.shifting === undefined;
    was = camera.from;
    if (turned) { box.classList.add('turning'); clearTimeout(awake); awake = setTimeout(() => box.classList.remove('turning'), 900); }
    // Out of sight it costs nothing; while it fades it still follows the camera.
    if (turned) seen = performance.now(); else if (performance.now() - seen > 1500) return;
    const at = (a, r) => project([camera.x + Math.sin(a * RAD) * r, camera.y, camera.z - Math.cos(a * RAD) * r]), side = small ? -0.42 : 0.02;
    // As wide as fits: its near side above the lower edge of the picture, its flanks inside the window.
    let R = 0.02 * camera.far, over = 0.9 * camera.far;
    for (let i = 0; i < 14; i++) {
      const r = (R + over) / 2, near = at(camera.from, r), l = at(camera.from + 90, r), o = at(camera.from - 90, r);
      if (near[2] > 0 && near[1] < foot && Math.min(l[0], o[0]) > side * wide && Math.max(l[0], o[0]) < (1 - side) * wide) R = r; else over = r;
    }
    const points = Array.from({ length: STEPS + 1 }, (_, i) => at((i * 360) / STEPS, R)), spots = [0, 90, 180, 270].map((a) => at(a, R));
    parts.forEach((e, i) => {
      const p = points[i], q = points[i + 1], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2;
      // The line leaves room for the letters.
      const room = Math.min(...spots.map((s) => Math.hypot(s[0] - x, (s[1] - y) * 1.6)));
      const d = `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`, o = (clear((i + 0.5) * (360 / STEPS), camera.from) * clamp((room - 14) / 26, 0, 1)).toFixed(2);
      for (const x of [edges[i], e]) { x.setAttribute('d', d); x.setAttribute('stroke-opacity', o); }
    });
    letters.forEach((t, i) => {
      t.setAttribute('x', f1(spots[i][0])); t.setAttribute('y', f1(spots[i][1])); t.setAttribute('fill-opacity', Math.max(0.55, clear(i * 90, camera.from)).toFixed(2));
      if (t.textContent !== words.directions[i * 2]) t.textContent = words.directions[i * 2];
    });
    north.setAttribute('d', `M${f1(spots[0][0])} ${f1(spots[0][1] - 17)}l4 6.5h-8z`);
  } };
}
