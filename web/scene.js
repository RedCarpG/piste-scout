// What people built, close up: houses with their real outline and measured height, and the roads that are cleared in winter.
// Also the ground close up: which parts are piste, paved or rock, and a mesh fine enough for cliffs to stand out. From the file of scripts/build-scene.ts.

import { AIR } from './weather.js';

/** From this distance on the finer heights are used in full; at `closeup` metres the ground is the coarse surface again. For everything that stands on the ground: height + gap * fineness(place, eye), gap: how far the finer ground lies above the coarse one. */
export const FINER = `uniform float closeup; float fineness(vec3 p,vec3 e){ return closeup>0.?1.-smoothstep(closeup*.6,closeup,distance(p,e)):0.; }`;
/** Light on what stands on the ground, the same as on the trees. */
const LIGHT = `
vec3 night(vec3 paint,float lit){ return paint*mix(vec3(.13,.18,.29),vec3(.92,1.05,1.25),lit); }
vec3 day(vec3 paint,float lit){ return paint*mix(mix(vec3(.50,.60,.84),vec3(.44,.50,.78),dusk),mix(vec3(1.06,1.02,.95),vec3(.92,.80,.76),dusk),lit); }
vec3 far_(vec3 c,vec3 w,float d,float up){ vec2 at_=gl_FragCoord.xy/vec2(textureSize(behind,0));
  c=mix(c,look==1?vec3(.74,.83,.95):vec3(.057,.085,.14),(look==1?.55:.42)*smoothstep(low+450.,low-150.,w.y)*smoothstep(1500.,9000.,d));
  c=air(c*(1.-.3*wet(w)),w,d); return mix(c,beyond(sky(up),at_),max(smoothstep(.28,.487,length(w.xz)/side),smoothstep(.9,1.7,d/side)*.8)); }
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float cover(float y){ return max(0.,mix(depth.x,depth.y,min(1.2,(y-depth.z)/(depth.w-depth.z)))); }`;
const HOUSE = [`
layout(location=0) in vec4 at; layout(location=1) in vec4 n; layout(location=2) in vec4 uv;
uniform mat4 m; uniform vec3 eye; ${FINER} out vec3 w,face; out vec2 q; flat out float kind,seed,tall;
void main(){ w=at.xyz; w.y+=at.w*fineness(w,eye); face=n.xyz; kind=n.w; q=uv.xy*.1; seed=uv.z/255.; tall=uv.w*.1; gl_Position=m*vec4(w,1); }`, `
in vec3 w,face; in vec2 q; flat in float kind,seed,tall; uniform vec3 eye,moon; uniform float side,low; uniform vec4 depth; out vec4 o; ${AIR} ${LIGHT}
void main(){
  vec3 n=normalize(face); float d=distance(w,eye),lit=max(0.,dot(n,moon)),px=max(fwidth(q.x),fwidth(q.y)); vec3 c;
  bool roof=kind>.3;
  if(look==2){ c=roof?vec3(.60,.55,.52):vec3(.47,.42,.40)*(.8+.35*lit); }
  else if(roof){
    // As much snow as lies on the ground there; under it slate or shingle.
    float snow=smoothstep(4.,16.,cover(w.y)),rim=smoothstep(.0,.55,q.y);
    vec3 paint=mix(mix(vec3(.24,.21,.20),vec3(.34,.27,.22),seed),vec3(.93,.95,.98)*(.94+.08*noise(w.xz*.35)),snow*mix(.35,1.,rim));
    c=look==1?day(paint,smoothstep(.0,.62,lit)):night(paint*mix(.55,.95,snow),pow(lit,1.1));
  } else {
    // Timber, dark timber, render or stone; large blocks of the resort in concrete and larch.
    vec3 paint=tall>14.?mix(vec3(.50,.40,.31),vec3(.62,.58,.53),step(.5,seed)):seed<.34?vec3(.40,.25,.14):seed<.55?vec3(.25,.16,.10):seed<.85?vec3(.78,.72,.62):vec3(.52,.49,.45);
    paint*=.93+.14*noise(q*vec2(.7,5.));
    float base=smoothstep(3.2,2.6,q.y)*step(tall,14.)*step(seed,.55); paint=mix(paint,vec3(.66,.62,.56),base);
    // Floors of 2.8 m with a window about every 3 m, as long as they are larger than a pixel.
    vec2 g=vec2(q.x/3.1,q.y/2.8),cell=floor(g),f=fract(g); float fade=smoothstep(2.1,.8,px),aa=px/2.8;
    float pane=smoothstep(.26-aa,.26+aa,f.x)*smoothstep(.74+aa,.74-aa,f.x)*smoothstep(.28-aa,.28+aa,f.y)*smoothstep(.80+aa,.80-aa,f.y)*step(kind,.1)*step(q.y,tall-.7)*step(.5,q.y);
    float who=hash(cell+seed*91.),on=step(.62,who);
    // A balcony rail along every upper floor of larger houses.
    float rail=smoothstep(.0,.05,f.y)*smoothstep(.24,.18,f.y)*step(1.,cell.y)*step(6.,tall)*step(.3,fract(seed*7.)); paint=mix(paint,vec3(.21,.14,.09),rail*.55*fade);
    float shade=mix(.62,1.,smoothstep(0.,2.4,q.y))*mix(1.,.72,smoothstep(tall-1.2,tall-.2,q.y));
    if(look==1){ c=day(paint,smoothstep(.0,.7,lit))*shade; c=mix(c,mix(vec3(.16,.20,.28),vec3(.42,.54,.70),smoothstep(.3,1.,f.y)),pane*fade*.85); }
    else { c=night(paint*.62,pow(lit,1.1))*shade; c=mix(c,vec3(.03,.045,.08),pane*fade*.7);
      // Some rooms are lit. Pale, not the gold of the pistes that suit; far away only their mean is left.
      c+=vec3(.92,.80,.62)*(pane*on*fade*(.72+.42*fract(who*13.))+.085*(1.-fade)*step(kind,.1)); }
  }
  if(look==0) c*=.86;
  o=vec4(far_(c,w,d,(w.y-eye.y)/d),1);
}`];
const ROAD = [`
layout(location=0) in vec4 at; layout(location=1) in vec4 r; uniform mat4 m; uniform vec3 eye; ${FINER} out vec3 w; out float x,t,lamps; flat out float wide;
void main(){ w=at.xyz; w.y+=at.w*fineness(w,eye); x=r.x; t=r.y; wide=r.z; lamps=r.w; gl_Position=m*vec4(w+normalize(eye-w)*3.5,1); }`, `
in vec3 w; in float x,t,lamps; flat in float wide; uniform vec3 eye,moon; uniform float side,low; uniform vec4 depth; out vec4 o; ${AIR} ${LIGHT}
void main(){
  float d=distance(w,eye),px=max(length(vec2(dFdx(x),dFdy(x))),1e-3),off=abs(x),half_=wide*.5,a=1.-smoothstep(half_-px*.5,half_+px*.5+.3,off); vec3 c;
  if(look==2){ c=mix(vec3(.985,.975,.95),vec3(.52,.44,.38),smoothstep(half_-px*1.1-.5,half_-px*.4-.3,off)); }
  else {
    // Cleared, with packed snow left between and beside the wheels.
    float n=noise(vec2(x*.8,t*.05))*.65+noise(vec2(x*2.6+9.,t*.4))*.35,snow=smoothstep(.0,12.,cover(w.y))*max(.8*smoothstep(.56,.86,n+.05*step(wide,5.5)),smoothstep(half_-.7,half_+.1,off));
    vec3 paint=mix(vec3(.23,.235,.25),vec3(.86,.88,.92),snow*.85); float lit=smoothstep(.0,.7,moon.y+.12);
    c=look==1?day(paint,lit):night(paint*.46,lit*.62);
    // Street lamps where houses stand: a pool of pale light every 34 m.
    if(look==0&&lamps>.01){ float s=(fract(t/34.)-.5)*34.; c+=vec3(.90,.80,.64)*paint*.42*lamps*exp(-(s*s+x*x)/60.); }
  }
  if(look==0) c*=.86;
  o=vec4(far_(c,w,d,(w.y-eye.y)/d),a*smoothstep(0.,1.6,wide/px));
}`];

/** The file of scripts/build-scene.ts, or null where a resort has none. w, h: the size of the finer grid. */
export async function readScene(url, w, h) {
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) return null;
  const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), long = new DataView(b.buffer).getUint32(0, true), n = w * h;
  if (b.length !== 4 + long + 4 * n) throw new Error(`${url} does not fit the finer grid`);
  const mask = new Uint8Array(4 * n);
  for (let l = 0; l < 4; l++) for (let j = 0, o = 0; j < h; j++) for (let i = 0, was = 0; i < w; i++, o++) { was = (was + b[4 + long + l * n + o]) & 255; mask[4 * o + l] = was; }
  return { ...JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + long))), mask };
}

/** Triangles of an outline without holes, as numbers of its corners. */
function triangles(r) {
  const left = r.map((_, i) => i), out = [], turn = (a, b, c) => (r[b][0] - r[a][0]) * (r[c][1] - r[a][1]) - (r[b][1] - r[a][1]) * (r[c][0] - r[a][0]);
  for (let guard = r.length * r.length; left.length > 3 && guard--;) {
    let cut = false;
    for (let i = 0; i < left.length; i++) {
      const a = left[(i + left.length - 1) % left.length], b = left[i], c = left[(i + 1) % left.length];
      if (turn(a, b, c) <= 1e-6 || left.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0)) continue;
      out.push(a, b, c); left.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  return left.length === 3 ? [...out, ...left] : out;
}

/** Side of a square of houses or roads that is drawn or left out as a whole, in metres. */
const BLOCK = 500;
/**
 * ground: { fine(x, z): the finer height, gap(x, z): how far it lies above the surface that is drawn from afar }.
 * Returns lamps, the places of the street lamps, and draw(kind, eye, set): kind 'houses' or 'roads'; set(uniforms) puts in what the mountain shares.
 * Nothing is built yet when it returns: more(ms) builds for that long and says whether all is there. A village is thousands of houses, and
 * building them in one go held the picture for half a second.
 */
export function createScene(gl, program, { houses, roads }, ground) {
  const P = { houses: program(HOUSE), roads: program(ROAD) }, made = { houses: [], roads: [] }, blocks = { houses: new Map(), roads: new Map() };
  const block = (kind, x, z) => { const k = `${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`, all = blocks[kind]; if (!all.has(k)) all.set(k, { v: [], i: [], low: Infinity, high: -Infinity, x: (Math.floor(x / BLOCK) + 0.5) * BLOCK, z: (Math.floor(z / BLOCK) + 0.5) * BLOCK }); return all.get(k); };
  const point = (b, ...v) => { b.low = Math.min(b.low, v[1]); b.high = Math.max(b.high, v[1]); b.v.push(v); return b.v.length - 1; };
  function* work() {
  for (let id = 0; id < houses.length; id++) {
    const [gable, tall, ...flat] = houses[id];
    const r = []; for (let i = 0; i < flat.length; i += 2) r.push([flat[i], flat[i + 1]]);
    const mid = [0, 1].map((a) => r.reduce((s, p) => s + p[a], 0) / r.length), b = block('houses', ...mid), gap = ground.gap(...mid), seed = (id * 97) % 256;
    // It stands on the lowest corner, a little into the ground; the measured height counts from the middle.
    const at = r.map(([x, z]) => ground.fine(x, z)), foot = Math.min(...at) - 1, top = Math.max(ground.fine(...mid) + tall, Math.max(...at) + 2), short = Math.hypot(r.at(-1)[0] - r[0][0], r.at(-1)[1] - r[0][1]), rise = gable ? Math.min(short * 0.32, (top - foot) * 0.4) : 0, eaves = top - rise, high = eaves - foot - 1;
    const put = ([x, z], y, n, kind, u, v) => point(b, x, y, z, gap, ...n, kind, u, v, seed, high), quad = (a, c, d, e) => b.i.push(a, c, d, a, d, e);
    const wall = (p, q, lift = 0) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [(q[1] - p[1]) / l, 0, -(q[0] - p[0]) / l];
      quad(put(p, foot, n, 0, 0, -1), put(q, foot, n, 0, l, -1), put(q, eaves, n, 0, l, high), put(p, eaves, n, 0, 0, high));
      if (lift) b.i.push(put(p, eaves, n, 0.2, 0, high), put(q, eaves, n, 0.2, l, high), put([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], eaves + lift, n, 0.2, l / 2, high + lift));
    };
    r.forEach((p, i) => wall(p, r[(i + 1) % r.length], gable && i % 2 ? rise : 0));
    if (gable) {
      // The roof reaches 0.7 m over the walls and carries its snow as a slab.
      const u = [r[1][0] - r[0][0], r[1][1] - r[0][1]], l = Math.hypot(...u) || 1, e = u.map((v) => (v / l) * 0.7), s = [r[3][0] - r[0][0], r[3][1] - r[0][1]].map((v) => (v / (short || 1)) * 0.7), k = rise / (short / 2 || 1), thick = 0.45;
      const go = (p, a, c) => [p[0] + e[0] * a + s[0] * c, p[1] + e[1] * a + s[1] * c], mean = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ridge = [go(mean(r[0], r[3]), -1, 0), go(mean(r[1], r[2]), 1, 0)], drop = eaves - 0.7 * k, up = eaves + rise + thick, slope = Math.hypot(short / 2 + 0.7, rise);
      for (const [p, q, c, way] of [[r[0], r[1], -1, -1], [r[3], r[2], 1, 1]]) {
        const a = go(p, -1, c), d = go(q, 1, c), n = [(s[0] / 0.7) * way * k, 1, (s[1] / 0.7) * way * k], h = Math.hypot(...n), m = n.map((v) => v / h), side_ = [(s[0] / 0.7) * way, 0, (s[1] / 0.7) * way];
        quad(put(a, drop + thick, m, 1, 0, 0), put(d, drop + thick, m, 1, l, 0), put(ridge[1], up, m, 1, l, slope), put(ridge[0], up, m, 1, 0, slope));
        quad(put(a, drop, side_, 1, 0, 0), put(d, drop, side_, 1, l, 0), put(d, drop + thick, side_, 1, l, 0.6), put(a, drop + thick, side_, 1, 0, 0.6));
        for (const [x, y, w] of [[a, ridge[0], -1], [d, ridge[1], 1]]) { const f = [(u[0] / l) * w, 0, (u[1] / l) * w]; quad(put(x, drop, f, 1, 0, 0), put(y, up - thick, f, 1, slope, 0), put(y, up, f, 1, slope, 0.6), put(x, drop + thick, f, 1, 0, 0.6)); }
      }
      if (l > 7 && seed % 3) {
        const c = go(mean(ridge[0], ridge[1]), ((seed % 7) - 3) * l * 0.12, 1.1), box = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([a, d]) => [c[0] + a, c[1] + d]);
        box.forEach((p, i) => { const q = box[(i + 1) % 4], n = [q[1] - p[1], 0, p[0] - q[0]]; quad(put(p, up - 1.2, n, 0.2, 0, 2), put(q, up - 1.2, n, 0.2, 1, 2), put(q, up + 1, n, 0.2, 1, 2), put(p, up + 1, n, 0.2, 0, 2)); });
        quad(...box.map((p) => put(p, up + 1, [0, 1, 0], 1, 0, 1)));
      }
    } else {
      // A flat roof with a low wall around it.
      const n = [0, 1, 0], c = r.map((p) => put(p, eaves + 0.3, n, 1, 0, 2)); for (const i of triangles(r)) b.i.push(c[i]);
      r.forEach((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, f = [(q[1] - p[1]) / l, 0, -(q[0] - p[0]) / l]; quad(put(p, eaves, f, 1, 0, 0), put(q, eaves, f, 1, l, 0), put(q, eaves + 0.45, f, 1, l, 0.6), put(p, eaves + 0.45, f, 1, 0, 0.6)); });
    }
    if (id % 16 === 15) yield;
  }
  // Lamps stand every 34 m along streets with houses, not along a road through the wood.
  const LAMP = 34, REACH = 45, homes = new Set(); for (const [, , ...f] of houses) homes.add(`${Math.floor(f[0] / REACH)},${Math.floor(f[1] / REACH)}`);
  const lived = ([x, z]) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (homes.has(`${Math.floor(x / REACH) + a},${Math.floor(z / REACH) + b}`)) return 1; return 0; };
  let nth_ = 0;
  for (const [bridge, width, ...flat] of roads) {
    const c = []; for (let i = 0; i < flat.length; i += 2) c.push([flat[i], flat[i + 1]]);
    const pts = [c[0]]; for (let i = 1; i < c.length; i++) { const [a, d] = [c[i - 1], c[i]], m = Math.max(1, Math.round(Math.hypot(d[0] - a[0], d[1] - a[1]) / 7)); for (let k = 1; k <= m; k++) pts.push([a[0] + ((d[0] - a[0]) * k) / m, a[1] + ((d[1] - a[1]) * k) / m]); }
    const y = pts.map((p) => ground.fine(...p)), wide = width / 2 + 0.6; let along = 0;
    if (bridge) y.forEach((_, i) => { y[i] = y[0] + ((y.at(-1) - y[0]) * i) / (y.length - 1); });
    else for (let k = 0; k < 2; k++) for (let i = 1; i < y.length - 1; i++) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
    let before = null, b = null;
    pts.forEach((p, i) => {
      const was = along;
      const a = pts[Math.max(0, i - 1)], d = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, n = [-(d[1] - a[1]) / l, (d[0] - a[0]) / l]; if (i) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const lit = width < 6.2 ? lived(p) : 0, nth = Math.floor(along / LAMP - 0.5); if (lit && i && nth > Math.floor(was / LAMP - 0.5)) lamps.push([p[0], p[1], nth % 2 ? 1 : -1, n, wide]);
      const ends = [-1, 1].map((s) => { const q = [p[0] + n[0] * wide * s, p[1] + n[1] * wide * s], h = bridge ? y[i] : (y[i] + ground.fine(...q)) / 2; return [q[0], h + 0.15, q[1], ground.gap(...q), s * wide, along, width, lit]; });
      const to = block('roads', ...p); if (before) { if (to !== b && b) { /* the piece across the edge belongs to the new block */ } const [e, f] = before.map((v) => point(to, ...v)), [g, h] = ends.map((v) => point(to, ...v)); to.i.push(e, f, g, f, h, g); }
      before = ends; b = to;
    });
    if (nth_++ % 8 === 7) yield;
  }
  yield;
  for (const kind of ['houses', 'roads']) for (const b of blocks[kind].values()) {
    const wide = kind === 'houses' ? 28 : 32, data = new DataView(new ArrayBuffer(b.v.length * wide)), vao = gl.createVertexArray(), buffers = [gl.createBuffer(), gl.createBuffer()];
    b.v.forEach((v, i) => {
      const o = i * wide;
      for (let k = 0; k < 4; k++) data.setFloat32(o + 4 * k, v[k], true);
      if (kind === 'roads') { for (let k = 4; k < 8; k++) data.setFloat32(o + 4 * k, v[k], true); return; }
      for (let k = 4; k < 8; k++) data.setInt8(o + 12 + k, Math.round(Math.max(-1, Math.min(1, v[k])) * 127));
      [v[8] * 10, v[9] * 10, v[10], v[11] * 10].forEach((x, k) => data.setInt16(o + 20 + 2 * k, Math.max(-32768, Math.min(32767, Math.round(x))), true));
    });
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(b.i), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, wide, 0); gl.enableVertexAttribArray(1);
    if (kind === 'roads') gl.vertexAttribPointer(1, 4, gl.FLOAT, false, wide, 16);
    else { gl.vertexAttribPointer(1, 4, gl.BYTE, true, wide, 16); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.SHORT, false, wide, 20); }
    made[kind].push({ vao, buffers, count: b.i.length, middle: [b.x, (b.low + b.high) / 2, b.z], radius: Math.hypot(BLOCK * 0.75, BLOCK * 0.75, (b.high - b.low) / 2) });
    gl.bindVertexArray(null); yield;
  }
  blocks.houses.clear(); blocks.roads.clear();
  for (const [x, z, s, n, wide] of lamps) street.push([x + n[0] * wide * s, z + n[1] * wide * s]);
  }
  const lamps = [], street = [], job = work(); let done = false;
  return {
    /** [x, z, how many windows are lit there, from 0 to 1, by its size], the middle of every house. */
    rooms: houses.map(([, tall, ...f]) => { let area = 0; const n = f.length, mid = [0, 0]; for (let i = 0; i < n; i += 2) { area += f[i] * f[(i + 3) % n] - f[(i + 2) % n] * f[i + 1]; mid[0] += (2 * f[i]) / n; mid[1] += (2 * f[i + 1]) / n; } return [...mid, Math.min(1, 0.22 + (Math.abs(area) / 2) * tall / 9000), tall]; }),
    /** [x, z], beside the road, left and right in turn. */
    lamps: street,
    /** Builds for `ms` milliseconds more. True once everything is built; the lamps are known only then. */
    more(ms) { const until = performance.now() + ms; while (!done && performance.now() < until) done = !!job.next().done; return done; },
    /** How many blocks of houses and roads can be drawn by now. */
    get built() { return made.houses.length + made.roads.length; },
    /** seen(middle, radius): how near a block is, or Infinity when it is not in the picture. gone: from where on houses are too small to see. */
    draw(kind, seen, gone, set) {
      const near = made[kind].map((b) => ({ b, d: seen(b.middle, b.radius) })).filter(({ d }) => d < gone).sort((p, q) => p.d - q.d);
      if (!near.length) return;
      gl.useProgram(P[kind].p); set(P[kind].u);
      for (const { b } of near) { gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_INT, 0); }
    },
    free() { for (const { vao, buffers } of [...made.houses, ...made.roads]) { gl.deleteVertexArray(vao); buffers.forEach((x) => gl.deleteBuffer(x)); } for (const { p } of Object.values(P)) gl.deleteProgram(p); },
  };
}
