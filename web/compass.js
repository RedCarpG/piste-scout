// Which way is north, in one of two forms: a small dial that is also a button, or a wide ring that lies level around what is looked at.
// Both turn with the mountain; neither moves by itself.

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const svg = (tag, attributes = {}, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v); e.append(...kids); return e; };
const f1 = (v) => v.toFixed(1);
/** The compass bearing the camera looks to, 0 to 360. from: the bearing it stands at. */
export const facing = (from) => (((from + 180) % 360) + 360) % 360;
/** Which of the eight directions a bearing is nearest to, 0 for north, 2 for east. */
export const eighth = (bearing) => Math.round(bearing / 45) % 8;

/** The small dial. onNorth: called when it is pressed. Its label says where the camera looks. */
export function dial(onNorth) {
  const letter = svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' });
  const card = svg('g', {}, svg('path', { class: 'ticks', d: [45, 90, 135, 180, 225, 270, 315].map((a) => { const s = Math.sin(a * RAD), c = -Math.cos(a * RAD), r = a % 90 ? 22.6 : 20.6; return `M${f1(s * r)} ${f1(c * r)}L${f1(s * 24.4)} ${f1(c * 24.4)}`; }).join('') }),
    svg('path', { class: 'north', d: 'M0-12.5 4.6 0H-4.6z' }), svg('path', { class: 'south', d: 'M0 12.5 4.6 0H-4.6z' }));
  const button = Object.assign(document.createElement('button'), { type: 'button', id: 'compass' });
  button.append(svg('svg', { viewBox: '-28 -28 56 56', 'aria-hidden': 'true' }, card, letter));
  button.onclick = onNorth;
  let said = '';
  return { button, turn(camera, words) {
    const to = facing(camera.from), a = -to * RAD;
    card.setAttribute('transform', `rotate(${f1(-to)})`);
    // The letter goes round with the dial but stays upright.
    letter.setAttribute('x', f1(Math.sin(a) * 20)); letter.setAttribute('y', f1(-Math.cos(a) * 20));
    const label = words.facing(words.directions[eighth(to)]);
    if (label !== said) { said = label; letter.textContent = words.directions[0]; button.title = label; button.setAttribute('aria-label', label); }
  } };
}

/** The wide ring, drawn over the mountain and under its names. It keeps its size on the screen, however near the camera is. */
export function ring() {
  const band = svg('path', { class: 'band', 'fill-rule': 'evenodd' }), edge = svg('path', { class: 'edge' }), fine = svg('path', { class: 'fine' }), main = svg('path', { class: 'main' }), north = svg('path', { class: 'north' });
  const letters = Array.from({ length: 8 }, (_, i) => svg('text', { class: i % 2 ? 'half' : 'whole', 'text-anchor': 'middle', 'dominant-baseline': 'central' }));
  const box = svg('svg', { id: 'ring', 'aria-hidden': 'true' }, band, edge, fine, main, north, ...letters);
  let awake = 0, was = null;
  return { box, turn(camera, project, size, words) {
    const at = (a, r) => project([camera.x + Math.sin(a * RAD) * r, camera.y, camera.z - Math.cos(a * RAD) * r]);
    // As wide as fits: its near side above the lower edge of the picture, its flanks inside the window.
    const { wide, foot, small } = size, side = small ? -0.42 : 0.02;
    let lo = 0.02 * camera.far, hi = 0.9 * camera.far;
    for (let i = 0; i < 14; i++) {
      const r = (lo + hi) / 2, near = at(camera.from, r), l = at(camera.from + 90, r), o = at(camera.from - 90, r);
      if (near[2] > 0 && near[1] < foot && Math.min(l[0], o[0]) > side * wide && Math.max(l[0], o[0]) < (1 - side) * wide) lo = r; else hi = r;
    }
    const R = lo, circle = (r) => { let d = ''; for (let a = 0; a < 360; a += 3) { const p = at(a, r); d += `${a ? 'L' : 'M'}${f1(p[0])} ${f1(p[1])}`; } return `${d}Z`; };
    const line = (a, r, s) => { const p = at(a, r * R), q = at(a, s * R); return `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`; };
    const out = circle(R), inn = circle(R * 0.9);
    band.setAttribute('d', out + inn); edge.setAttribute('d', out + inn);
    let small_ = '', big = '';
    for (let a = 0; a < 360; a += 5) { if (a % 45 === 0) continue; if (a % 15) small_ += line(a, 0.978, 1); else big += line(a, 0.96, 1); }
    fine.setAttribute('d', small_); main.setAttribute('d', big);
    const apex = at(0, R * 1.06), foot_ = [at(-1.9, R * 1.01), at(1.9, R * 1.01)];
    north.setAttribute('d', `M${f1(apex[0])} ${f1(apex[1])}L${f1(foot_[0][0])} ${f1(foot_[0][1])}L${f1(foot_[1][0])} ${f1(foot_[1][1])}Z`);
    // The letters lie on the ring but always face the reader: their feet point to the camera.
    const s = Math.sin(camera.from * RAD), c = -Math.cos(camera.from * RAD);
    letters.forEach((t, i) => {
      const a = i * 45, x = camera.x + Math.sin(a * RAD) * R * 0.95, z = camera.z - Math.cos(a * RAD) * R * 0.95, step = R * 0.01, p = project([x, camera.y, z]), q = project([x - c * step, camera.y, z + s * step]), d = project([x + s * step, camera.y, z + c * step]);
      const high = Math.hypot(d[0] - p[0], d[1] - p[1]) / Math.hypot(q[0] - p[0], q[1] - p[1]), k = clamp(p[2] > 0 ? camera.far / p[2] : 1, 0.86, 1.2);
      t.setAttribute('transform', `translate(${f1(p[0])} ${f1(p[1])}) scale(${k.toFixed(3)} ${(k * clamp(high * 1.5, 0.78, 1)).toFixed(3)})`);
      if (t.textContent !== words.directions[i]) t.textContent = words.directions[i];
    });
    // Fainter while the camera rests, clearer while it turns.
    if (was !== null && Math.abs(was - camera.from) > 0.05) { box.classList.add('turning'); clearTimeout(awake); awake = setTimeout(() => box.classList.remove('turning'), 1400); }
    was = camera.from;
  } };
}
