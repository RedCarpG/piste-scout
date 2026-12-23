// The mountain at night: real terrain, contour lines, and pistes drawn by how well they suit the rider.
// Plain WebGL 2. A frame is only drawn when something changed.

const N = 1000, EARTH = 6378137, RAD = Math.PI / 180;
const GOLD = [1, 0.8, 0.5], WARN = [1, 0.52, 0.44], PALE = [0.62, 0.74, 0.93], LIFT = [0.8, 0.68, 1];
/** The colours on the signs. A black line would vanish at night, so black pistes are drawn dark with a pale edge. */
const GRADES = { green: [0.33, 0.83, 0.47], blue: [0.33, 0.6, 1], red: [1, 0.33, 0.33], black: [0.03, 0.04, 0.07] };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

/** Heights written by scripts/build-relief.ts. */
async function readRelief(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [cx, cy, k, side] = new Float64Array(b.buffer, 0, 4), q = new Int32Array(N * N), h = new Float32Array(N * N);
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const v = b[32 + o] | (b[32 + N * N + o] << 8);
    q[o] = ((v >> 1) ^ -(v & 1)) + (i ? q[o - 1] : 0) + (j ? q[o - N] : 0) - (i && j ? q[o - N - 1] : 0);
    h[o] = q[o] / 4;
  }
  const step = side / (N - 1);
  return {
    h, side, step,
    /** Longitude and latitude to metres east and south of the middle. */
    place: ([lon, lat]) => [(EARTH * lon * RAD - cx) * k, -(EARTH * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) - cy) * k],
    ground(x, z) {
      const u = clamp((x + side / 2) / step, 0, N - 1.001), v = clamp((z + side / 2) / step, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, c = v - j, p = j * N + i;
      return (h[p] * (1 - a) + h[p + 1] * a) * (1 - c) + (h[p + N] * (1 - a) + h[p + N + 1] * a) * c;
    },
  };
}

const SKY = 'vec3 sky(float y){return mix(vec3(.060,.092,.158),vec3(.014,.022,.045),smoothstep(-.02,.42,y));}';
const TERRAIN = [`
layout(location=0) in vec3 p; layout(location=1) in vec2 g; uniform mat4 m; out vec3 w; out vec2 s;
void main(){ w=p; s=g; gl_Position=m*vec4(p,1); }`, `
in vec3 w; in vec2 s; uniform vec3 eye,moon; uniform float side; out vec4 o; ${SKY}
float iso(float h,float d,float px){ float f=h/d,k=max(fwidth(f),1e-5); return (1.-smoothstep(px*.5,px*.5+1.,abs(fract(f-.5)-.5)/k))*smoothstep(.42,.16,k); }
void main(){
  vec3 n=normalize(vec3(-s.x,1.,-s.y)),v=w-eye; float d=length(v); v/=d;
  float lit=max(0.,dot(n,moon)),steep=smoothstep(.80,.60,n.y);
  vec3 c=mix(vec3(.020,.034,.066),vec3(.345,.425,.560),pow(lit,2.1)); c+=vec3(.012,.018,.032)*n.y; c*=mix(1.,.55,steep);
  c+=vec3(.055,.080,.121)*pow(1.-max(0.,dot(n,-v)),4.);
  c=mix(c,vec3(.56,.68,.88),max(iso(w.y,20.,0.)*.085,iso(w.y,100.,.2)*.30)*(1.-.4*steep));
  float far=max(smoothstep(.28,.487,length(w.xz)/side),smoothstep(.9,1.7,d/side)*.8);
  o=vec4(mix(c,sky(v.y),far),1.);
}`];
const STARS = [`
uniform vec3 right,up,ahead; uniform vec4 lens; out vec3 d;
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,.99999,1); d=ahead+right*(p.x+lens.z)/lens.x+up*(p.y+lens.w)/lens.y; }`, `
in vec3 d; out vec4 o; ${SKY}
float r(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){ vec3 v=normalize(d),g=v*170.,c=floor(g); float s=0.; if(r(c)>.9965) s=smoothstep(.16,.0,length(fract(g)-.5))*r(c+7.); o=vec4(sky(v.y)+vec3(.75,.82,1.)*s*smoothstep(.03,.25,v.y),1); }`];
const LINE = [`
layout(location=0) in vec3 p; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec2 e;
uniform mat4 m; uniform vec2 px; uniform float wide; out float x,t;
void main(){
  vec4 c=m*vec4(p,1),A=m*vec4(a,1),B=m*vec4(b,1); vec2 q=(B.xy/B.w-A.xy/A.w)*px; q=length(q)>1e-4?normalize(q):vec2(1,0);
  c.xy+=vec2(-q.y,q.x)*e.x*wide/px*c.w; c.z-=.0012*c.w; gl_Position=c; x=e.x; t=e.y;
}`, `
in float x,t; uniform vec4 col; uniform vec2 cut; uniform float dash,wide; out vec4 o;
void main(){ if(t<cut.x||t>cut.y||(dash>0.&&fract(t/dash)>.5)) discard; o=vec4(col.rgb,col.a*(1.-smoothstep(1.-1.6/wide,1.,abs(x)))); }`];
// Round spots along a line, combined by taking the brightest: bends do not add up to bright knots.
const GLOW = [`
layout(location=0) in vec3 p; layout(location=3) in vec2 e; uniform mat4 m; uniform float size,from,to;
void main(){ gl_Position=m*vec4(p,1); gl_Position.z-=.004*gl_Position.w; gl_PointSize=size; if(e.y<from||e.y>to||e.x>0.) gl_Position=vec4(2,2,2,1); }`, `
uniform vec3 col; out vec4 o; void main(){ o=vec4(col*pow(1.-min(1.,length(gl_PointCoord-.5)*2.),2.),1); }`];

/**
 * onPick(id): a run was clicked. onDraw(): the picture moved, names must follow.
 * Throws when the browser has no WebGL 2.
 */
export function createMountain(canvas, tags, onPick) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) throw new Error('WebGL 2 is not available');
  const still = matchMedia('(prefers-reduced-motion: reduce)'), phone = () => innerWidth <= 760, tall = () => innerWidth < 1100 && innerHeight > innerWidth;
  const program = ([vertex, fragment]) => {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, `#version 300 es\nprecision highp float;${source}`); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(p);
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i--;) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  let P, buffers = [], relief = null, terrain = null, view = null, camera = null, flight = null, frame = 0, eye = null;
  let runs = new Map(), lifts = new Map(), style = { runs: new Map(), lifts: new Map(), names: [], route: null }, chosen = { ids: [], warn: false, at: 0 };
  let surface, lines, triangles = 0, signs = [], pointed = null;
  const start = () => { P = { terrain: program(TERRAIN), stars: program(STARS), line: program(LINE), glow: program(GLOW) }; };
  start();

  function upload(target, data) { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); }
  function build() {
    for (const b of buffers) gl.deleteBuffer(b);
    gl.deleteVertexArray(surface ?? null); gl.deleteVertexArray(lines ?? null); buffers = [];
    const { h, step, side, ground, place } = relief, skip = phone() ? 2 : 1, n = Math.floor((N - 1) / skip) + 1, points = new Float32Array(n * n * 5), corners = new Uint32Array((n - 1) ** 2 * 6);
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i * skip, b = j * skip, k = b * N + a;
      points[o++] = a * step - side / 2; points[o++] = h[k]; points[o++] = b * step - side / 2;
      points[o++] = (h[b * N + Math.min(N - 1, a + 1)] - h[b * N + Math.max(0, a - 1)]) / (2 * step);
      points[o++] = (h[Math.min(N - 1, b + 1) * N + a] - h[Math.max(0, b - 1) * N + a]) / (2 * step);
    }
    for (let j = 0, o = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; corners[o++] = a; corners[o++] = a + n; corners[o++] = a + 1; corners[o++] = a + 1; corners[o++] = a + n; corners[o++] = a + n + 1; }
    triangles = corners.length;
    surface = gl.createVertexArray(); gl.bindVertexArray(surface); upload(gl.ARRAY_BUFFER, points);
    [[0, 3, 0], [1, 2, 12]].forEach(([at, size, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 20, from); });
    upload(gl.ELEMENT_ARRAY_BUFFER, corners);

    const data = [];
    const add = (line, length, lift) => {
      const c = line.map(place), at = [0];
      for (let i = 1; i < c.length; i++) at.push(at[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
      const total = at.at(-1), count = Math.max(2, Math.ceil(total / 14)), path = [];
      for (let q = 0, i = 1; q <= count; q++) {
        const d = (total * q) / count;
        while (i < c.length - 1 && at[i] < d) i++;
        const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), x = c[i - 1][0] + (c[i][0] - c[i - 1][0]) * t, z = c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t;
        path.push([x, ground(x, z) + 5, z]);
      }
      if (lift) { const a = path[0][1], b = path.at(-1)[1]; path.forEach((p, i) => { p[1] = Math.max(p[1] + 6, a + ((b - a) * i) / count); }); }
      const first = data.length / 11;
      path.forEach((p, i) => { for (const s of [-1, 1]) data.push(...p, ...path[Math.max(0, i - 1)], ...path[Math.min(count, i + 1)], s, (i / count) * (length ?? total)); });
      return { first, count: data.length / 11 - first, path, length: length ?? total };
    };
    runs = new Map(terrain.pistes.map((r) => [r.id, { ...add(r.line, r.lengthM), flatAt: r.flatAt, steepAt: r.steepAt }]));
    lifts = new Map(terrain.lifts.map((l) => [l.id, add(l.line, l.lengthM, true)]));
    lines = gl.createVertexArray(); gl.bindVertexArray(lines); upload(gl.ARRAY_BUFFER, new Float32Array(data));
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([at, size, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 44, from); });
  }

  function look(c = camera) {
    const a = c.from * RAD, e = c.above * RAD, middle = [c.x, c.y, c.z];
    const at = [c.x + Math.sin(a) * Math.cos(e) * c.far, c.y + Math.sin(e) * c.far, c.z - Math.cos(a) * Math.cos(e) * c.far];
    const z = unit(sub(at, middle)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(17 * RAD), wide = canvas.clientWidth / canvas.clientHeight;
    const near = c.far * 0.03, end = 60_000, ox = phone() ? 0 : -0.02, oy = phone() ? 0.02 : tall() ? -0.38 : -0.04;
    const V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, at), -dot(y, at), -dot(z, at), 1]);
    const lens = new Float32Array([f / wide, 0, 0, 0, 0, f, 0, 0, ox, oy, (end + near) / (near - end), -1, 0, 0, (2 * end * near) / (near - end), 0]);
    return { m: multiply(lens, V), at, x, y, z, lens: [f / wide, f, ox, oy] };
  }
  const project = (p, e = eye) => {
    const { m } = e, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * canvas.clientWidth, (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * canvas.clientHeight, w];
  };
  /** The nearest camera that has every one of these points in the free part of the picture. */
  function frameOf(points, from, above, least = 0, left = 0.19) {
    const range = (i) => { const v = points.map((p) => p[i]); return [Math.min(...v), Math.max(...v)]; }, mid = ([a, b]) => (a + b) / 2;
    const c = { x: mid(range(0)), y: mid(range(1)), z: mid(range(2)), from, above, far: 0 }, w = canvas.clientWidth, h = canvas.clientHeight, small = phone();
    const [l, r, t, b] = small ? [0.04, 0.96, 0.2, 0.92] : tall() ? [0.05, 0.95, 0.17, 0.43] : [left, 0.76, 0.15, 0.78];
    let lo = 1500, hi = relief.side * 1.6;
    for (let i = 0; i < 14; i++) {
      c.far = (lo + hi) / 2;
      const e = look(c), fits = points.every((p) => { const [x, y, d] = project(p, e); return d > 0 && x > l * w && x < r * w && y > t * h && y < b * h; });
      if (fits) hi = c.far; else lo = c.far;
    }
    c.far = Math.max(hi, least);
    return c;
  }
  /** Everything that can be ridden, or the whole resort when nothing can. */
  const lineOf = (id) => runs.get(id) ?? lifts.get(id);
  const spot = ([lon, lat]) => { const [x, z] = relief.place([lon, lat]); return [x, relief.ground(x, z) + 8, z]; };
  const home = () => {
    // Entrances must not end up behind the words at the bottom left.
    const gates = style.names.filter((n) => n.at).map((n) => spot(n.at)), first = whole(gates);
    if (phone() || tall()) return first;
    const e = look(first), hidden = (p) => { const [x, y] = project(p, e); return x < 460 && y > canvas.clientHeight - 380; };
    return (style.route ? [routePoints()[0], routePoints().at(-1)] : gates).some(hidden) ? whole(gates, Math.min(0.42, 500 / canvas.clientWidth)) : first;
  };
  const whole = (gates, left) => {
    if (style.route) return frameOf(routePoints(), view.from, view.above, 3000, left);
    const all = [...runs].filter(([id]) => !style.focus || style.focus.has(id)), open = all.filter(([id]) => (style.runs.get(id)?.look ?? 'closed') !== 'closed'), shown = (open.length ? open : all).map(([, r]) => r);
    return frameOf([...shown.flatMap((r) => r.path.filter((_, i) => i % 6 === 0)), ...gates], view.from, view.above, style.focus ? 3600 : 6000, left);
  };
  const partOf = (o, a, b) => { const n = o.path.length - 1, [i, j] = [a, b].sort((x, y) => x - y).map((v) => clamp(Math.round((v / o.length) * n), 0, n)); return o.path.slice(i, j + 1); };
  const routePoints = () => style.route.flatMap((p) => partOf(lineOf(p.id), p.from, p.to));

  const scale = () => Math.min(2, devicePixelRatio || 1);
  function stroke(o, colour, alpha, wide, { cut = [-1, 1e9], dash = 0, behind = 0 } = {}) {
    const { u } = P.line;
    gl.uniform2f(u.cut, ...cut); gl.uniform1f(u.dash, dash); gl.uniform1f(u.wide, wide * scale() * (phone() ? 0.72 : 0.85));
    // Faint where a ridge hides it, so a piste never seems to end.
    if (behind) { gl.disable(gl.DEPTH_TEST); gl.uniform4f(u.col, ...colour, behind); gl.drawArrays(gl.TRIANGLE_STRIP, o.first, o.count); gl.enable(gl.DEPTH_TEST); }
    gl.uniform4f(u.col, ...colour, alpha); gl.drawArrays(gl.TRIANGLE_STRIP, o.first, o.count);
  }
  function glow(o, colour, strength, size, to = 1e9, from = -1) {
    const { u } = P.glow;
    gl.uniform3f(u.col, ...colour.map((v) => v * strength)); gl.uniform1f(u.size, size * scale()); gl.uniform1f(u.to, to); gl.uniform1f(u.from, from); gl.drawArrays(gl.POINTS, o.first, o.count);
  }
  function draw(now) {
    const w = Math.round(canvas.clientWidth * scale()), h = Math.round(canvas.clientHeight * scale());
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    eye = look();
    gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.useProgram(P.terrain.p); gl.uniformMatrix4fv(P.terrain.u.m, false, eye.m); gl.uniform3f(P.terrain.u.eye, ...eye.at); gl.uniform1f(P.terrain.u.side, relief.side);
    // Light from the left of the first view, so every resort shows its shape. It stays put when the camera turns.
    const moon = (view.from - 74) * RAD; gl.uniform3f(P.terrain.u.moon, ...unit([Math.sin(moon) * 0.766, 0.5, -Math.cos(moon) * 0.766]));
    gl.bindVertexArray(surface); gl.drawElements(gl.TRIANGLES, triangles, gl.UNSIGNED_INT, 0);
    gl.useProgram(P.stars.p); gl.uniform3f(P.stars.u.right, ...eye.x); gl.uniform3f(P.stars.u.up, ...eye.y); gl.uniform3f(P.stars.u.ahead, ...eye.z.map((v) => -v)); gl.uniform4f(P.stars.u.lens, ...eye.lens); gl.drawArrays(gl.TRIANGLES, 0, 3);

    const line = () => { gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.m, false, eye.m); gl.uniform2f(P.line.u.px, w / 2, h / 2); };
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(lines); line();
    // What is not asked about steps back: everything but the route, or the other parts of the resort.
    const inside = (id) => !style.focus || style.focus.has(id), soft = (id) => (style.route ? 0.4 : inside(id) ? 1 : 0.3);
    for (const [id, l] of lifts) { const dim = soft(id); style.lifts.get(id) ? stroke(l, LIFT, 0.95 * dim, 1.7, { behind: 0.15 * dim }) : stroke(l, LIFT, 0.5 * dim, 1.2, { dash: 50 }); }
    const look_ = (id) => style.runs.get(id)?.look ?? 'closed', good = [...runs].filter(([id]) => look_(id) === 'good');
    const tint = (id) => { const g = style.runs.get(id)?.grade; return !style.grades ? null : look_(id) === 'closed' && g === 'black' ? [0.9, 0.94, 1] : GRADES[g] ?? null; };
    for (const [id, r] of runs) if (look_(id) === 'closed') stroke(r, tint(id) ?? PALE, 0.75 * soft(id), 1.4, { dash: 50 });
    if (style.grades) for (const [id, r] of runs) if (look_(id) !== 'closed') {
      const c = tint(id), dim = soft(id);
      if (style.runs.get(id)?.grade === 'black') stroke(r, [0.9, 0.94, 1], dim, 3.8, { behind: 0.2 * dim });
      stroke(r, c ?? PALE, dim, c ? 2.2 : 1.5, { behind: 0.25 * dim });
    }
    for (const [id, r] of runs) if (look_(id) === 'plain' && !style.grades) stroke(r, PALE, 0.8 * soft(id), 1.5, { behind: 0.12 * soft(id) });
    for (const [id, r] of runs) { const { mark } = (!style.grades && !style.route && inside(id) && style.runs.get(id)) || {}; if (mark === 'flat' && r.flatAt) stroke(r, WARN, 1, 2.6, { cut: r.flatAt, behind: 0.3 }); if (mark === 'steep') stroke(r, WARN, 0.9, 2.2, { cut: r.steepAt, behind: 0.2 }); }
    const t = still.matches ? 1 : Math.min(1, (now - chosen.at) / 1100), drawn = 1 - (1 - t) ** 3, first = style.runs.get(chosen.ids[0])?.grade, colour = style.grades ? (first === 'black' ? [0.9, 0.94, 1] : GRADES[first] ?? PALE) : chosen.warn ? WARN : GOLD, picked = chosen.ids.map(lineOf).filter(Boolean), on = lifts.has(chosen.ids[0]) ? LIFT : colour;
    gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.m, false, eye.m); gl.blendEquation(gl.MAX);
    for (const [id, l] of lifts) if (style.lifts.get(id)) for (const at of [l.first, l.first + l.count - 2]) glow({ first: at, count: 1 }, LIFT, 0.9 * soft(id), 13);
    if (style.route) for (const p of style.route) glow(lineOf(p.id), lifts.has(p.id) ? LIFT : GOLD, 0.6, 26, Math.max(p.from, p.to) + 1, Math.min(p.from, p.to) - 1);
    if (!style.grades && !style.route) for (const [id, r] of good) if (!chosen.ids.includes(id) && inside(id)) glow(r, GOLD, 0.42, 22);
    for (const r of picked) { glow(r, on, 0.55, 90, r.length * drawn); glow(r, on, 0.85, 30, r.length * drawn); }
    gl.blendEquation(gl.FUNC_ADD); line();
    if (!style.grades) for (const [id, r] of good) stroke(r, GOLD, 0.95 * soft(id), 2.2, { behind: 0.3 * soft(id) });
    if (style.route) for (const p of style.route) stroke(lineOf(p.id), lifts.has(p.id) ? [0.9, 0.84, 1] : [1, 0.9, 0.7], 1, 3, { cut: [Math.min(p.from, p.to) - 1, Math.max(p.from, p.to) + 1], behind: 0.5 });
    for (const r of picked) stroke(r, [1, 0.95, 0.86], 1, 2.6, { cut: [-1, r.length * drawn + 0.1], behind: 0.45 });
    gl.depthMask(true);
    names();
    return t < 1;
  }
  /** Words and signs over the picture. Signs stay small; their words come when pointed at, chosen or close by. */
  function names() {
    const w = canvas.clientWidth, h = canvas.clientHeight, small = phone(), taken = [], out = [], near = camera.far < 3600;
    signs = [];
    for (const item of style.names) {
      const { text, ids = [], kind, grade, at, part, number, letter, icon } = item;
      const on = ids.some((id) => chosen.ids.includes(id)), path = at ? [spot(at)] : part ? partOf(lineOf(part.id), part.from, part.to) : ids.map(lineOf).filter(Boolean).flatMap((r) => r.path);
      if (!path.length || (kind === 'avoid' && small && !on)) continue;
      const sign = letter || icon || number, open = !sign || on || item.id === pointed || (number ? !icon && !small : near && !letter);
      const p = part || icon ? project(path[path.length >> 1]) : path.map((q) => project(q)).reduce((a, b) => (b[0] > a[0] ? b : a));
      const wide = sign ? (number && icon ? 44 : 24) : 16, long = wide + (open ? [...text].reduce((a, c) => a + (c > '\u2e80' ? 14 : 7.6), 0) * (on ? 1.25 : 1) + 6 : 0);
      // A sign stands on its place, an entrance above it; words alone go beside the end of their line.
      const x = sign ? p[0] - 12 : p[0] + (on ? 16 : 9), y = letter ? p[1] - 18 : p[1];
      const covered = small ? y < 70 : y < 110 || (w - x - long < 300 && y > 130) || (x < (letter ? 425 : 450) && y > h - 360) || (x < 440 && y < 290);
      if (p[2] < 0 || x < 6 || x + long > w || y > h - 24 || covered || taken.some(([a, b, c]) => x < c && x + long > a && Math.abs(y - b) < 23)) continue;
      taken.push([x, y, x + long]);
      if (sign) signs.push({ id: item.id, x, y, to: x + long });
      const s = document.createElement('span'), mark = (c, words = '') => { const e = document.createElement('i'); e.className = c; e.textContent = words; s.append(e); };
      if (letter) mark('pin', letter); else if (number) mark(`number ${kind}`, number);
      if (icon) mark(`ride ${icon}`); else if (!sign) mark(`grade ${grade ?? ''}`);
      if (open) s.append(text);
      s.className = on ? `on ${kind}` : kind; s.style.transform = `translate(${x}px,${y - 12}px)`; out.push(s);
    }
    tags.replaceChildren(...out);
  }
  const signAt = (x, y) => signs.find((s) => x >= s.x - 4 && x <= s.to + 4 && Math.abs(y - s.y) <= 16)?.id ?? null;

  const kick = () => { if (!frame && relief && !gl.isContextLost()) frame = requestAnimationFrame(tick); };
  function tick(now) {
    frame = 0;
    if (!canvas.clientWidth) return;
    if (flight) {
      const t = still.matches ? 1 : clamp((now - flight.at) / 1100, 0, 1), e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      for (const k in flight.to) camera[k] = flight.start[k] + (flight.to[k] - flight.start[k]) * e;
      if (t === 1) flight = null;
    }
    if (draw(now) || flight) kick();
  }
  function fly(to) {
    const turn = (((to.from ?? camera.from) - camera.from + 540) % 360 + 360) % 360 - 180;
    flight = { start: { ...camera }, to: { ...camera, ...to, from: camera.from + turn }, at: performance.now() }; kick();
  }
  const reach = (far) => clamp(far, 2200, relief.side);
  const fingers = new Map();
  let moved = 0, gap = 0;
  canvas.addEventListener('pointerdown', (e) => { if (!camera) return; fingers.set(e.pointerId, [e.offsetX, e.offsetY]); canvas.setPointerCapture(e.pointerId); if (fingers.size === 1) moved = 0; gap = 0; flight = null; });
  canvas.addEventListener('pointermove', (e) => {
    const p = fingers.get(e.pointerId);
    if (!p) {
      const id = e.pointerType === 'mouse' ? signAt(e.offsetX, e.offsetY) : null;
      if (id !== pointed) { pointed = id; canvas.style.cursor = id ? 'pointer' : ''; kick(); }
      return;
    }
    const dx = e.offsetX - p[0], dy = e.offsetY - p[1];
    fingers.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap && g) camera.far = reach((camera.far * gap) / g); gap = g; }
    else { camera.from += dx * 0.25; camera.above = clamp(camera.above + dy * 0.2, 16, 75); }
    if (moved > 20) canvas.dispatchEvent(new Event('turned'));
    kick();
  });
  canvas.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId));
  /** False behind a ridge. */
  const inSight = (p) => {
    for (let i = 1; i < 60; i++) {
      const t = (i / 60) ** 2, x = p[0] + (eye.at[0] - p[0]) * t, y = p[1] + 12 + (eye.at[1] - p[1] - 12) * t, z = p[2] + (eye.at[2] - p[2]) * t;
      if (Math.max(Math.abs(x), Math.abs(z)) > relief.side / 2) return true;
      if (relief.ground(x, z) > y) return false;
    }
    return true;
  };
  // The wheel zooms. The page scrolls when it is already scrolled, or when there is nothing left to zoom out.
  let zooming = 0;
  canvas.addEventListener('wheel', (e) => {
    if (!camera || scrollY > 0) return;
    const now = performance.now(), delta = e.deltaY * [1, 18, 400][e.deltaMode], out = delta > 0 && camera.far >= relief.side * 0.995;
    if (out && now - zooming > 300 && !e.ctrlKey) return;
    e.preventDefault(); zooming = now; flight = null;
    camera.far = reach(camera.far * Math.exp(clamp(delta, -120, 120) * (e.ctrlKey ? 0.01 : 0.0014))); kick();
  }, { passive: false });
  canvas.addEventListener('pointerup', (e) => {
    if (!fingers.delete(e.pointerId) || moved > 6 || !eye) return;
    const sign = signAt(e.offsetX, e.offsetY);
    if (sign) { onPick(sign); return; }
    let best = null, near = 16;
    for (const [id, r] of runs) for (const p of r.path) { const s = project(p), d = Math.hypot(s[0] - e.offsetX, s[1] - e.offsetY) + ({ good: 0, plain: 2 }[style.runs.get(id)?.look] ?? 6); if (d < near && inSight(p)) { near = d; best = id; } }
    for (const [id, l] of lifts) for (const p of l.path) { const s = project(p), d = Math.hypot(s[0] - e.offsetX, s[1] - e.offsetY) + (style.lifts.get(id) ? 1 : 6); if (d < near && inSight(p)) { near = d; best = id; } }
    if (best) onPick(best);
  });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { buffers = []; surface = lines = undefined; start(); if (relief) { build(); kick(); } });
  new ResizeObserver(kick).observe(canvas);

  return {
    /** Shows another resort. `next` as in show(). */
    async load(t, first, next) {
      const r = await readRelief(`terrain/${t.resort}.relief.gz`);
      relief = r; terrain = t; view = first; style = next; flight = null; chosen = { ids: [], warn: false, at: 0 };
      build(); camera = home(); kick();
    },
    /** runs: id -> { look: 'good' | 'plain' | 'closed', mark: 'flat' | 'steep' | null, grade }; lifts: id -> running; names: [{ id, text, ids | at | part, kind, grade, number, letter, icon }], most important first; grades: colour by grade; route: [{ id, from, to }] or null, the rest then steps back; focus: ids to look at, or null for all. */
    show(next) { style = next; kick(); },
    choose(ids, warn, move) {
      chosen = { ids, warn, at: performance.now() };
      const points = ids.map(lineOf).filter(Boolean).flatMap((r) => r.path);
      if (move && points.length) fly(frameOf(points, camera.from, camera.above, 3300));
      kick();
    },
    /** Goes to one place. */
    visit(at) { if (relief) fly(frameOf([spot(at)], camera.from, camera.above, 3300)); },
    home: () => { if (relief) fly(home()); },
    zoom: (k) => { if (relief) fly({ far: reach(camera.far * k) }); },
    get camera() { return { ...camera }; },
    project: (id) => { const r = lineOf(id); return project(r.path[r.path.length >> 1]); },
  };
}
