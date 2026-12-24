// Light and fine snow around the mountain: warm light from lamps and lift stations by night, and snow blown off the ridges when the forecast has wind.
// The light stands still and belongs to the kept picture. The blown snow moves and is drawn over it.

import { FINER } from './scene.js';
import { AIR } from './weather.js';

const FAR = 'float gone(vec3 p){ return max(smoothstep(.28,.487,length(p.xz)/side),smoothstep(.9,1.7,distance(p,eye)/side)*.8); }';
// Twice for each lamp: a wide pool that brightens the snow it falls on, and a small bright point with its halo.
// Part 2: the lit windows of a house from afar, where the house itself is too small to see. Part 3: the air above a village, which carries its light, more of it while snow or rain falls.
const LAMP = [`
layout(location=0) in vec4 at; layout(location=1) in vec2 how; uniform mat4 m; uniform vec3 eye,right,up; uniform float side,unit; uniform highp int part; ${FINER} ${FAR} out vec2 q; out float a; flat out float size;
void main(){
  // how: the reach of the light in metres, and its strength.
  q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 p=at.xyz; p.y+=at.w*fineness(p,eye); float d=distance(p,eye),pixel=unit*d; vec3 w; a=how.y*(1.-gone(p));
  if(part==3){ size=how.x; vec3 to=normalize(eye-p); w=p+vec3(0,size*.22,0)+(right*q.x+up*q.y*.62)*size+to*size*.6; a*=smoothstep(3.,14.,size/pixel)*smoothstep(3.,11.,d/size); }
  else if(part==2){ p.y+=how.x; size=max(2.6,1.35*pixel); w=p+(right*q.x+up*q.y)*size; a*=smoothstep(500.,1500.,d)*clamp(pow(2.6/size,.55),.45,1.); }
  else if(part==0){ size=how.x; w=p+vec3(q.x,0,q.y)*size+vec3(0,1.5,0); a*=smoothstep(1.2,5.,size/pixel); }
  else { p.y+=how.x>40.?7.:6.; float real=how.x*.16; size=max(real,1.5*pixel); w=p+(right*q.x+up*q.y)*size; a*=clamp(pow(real/size,.9),.34,1.); }
  // A little towards the camera, so the ground does not cut it.
  if(part<3) w+=normalize(eye-w)*min(d*.1,part==0?14.:part==1?4.:18.); gl_Position=a>.004?m*vec4(w,1):vec4(2,2,2,1); }`, `
in vec2 q; in float a; flat in float size; uniform highp int part; out vec4 o; ${AIR}
void main(){ float r=length(q); if(r>1.) discard; if(part==3){ o=vec4(vec3(1.,.74,.46)*pow(1.-r*r,2.5)*a*(1.+1.1*storm.x),1); return; }
  if(part==2){ o=vec4(vec3(1.,.84,.62)*exp(-r*r*3.5)*(1.-r)*1.25*a*(1.-.5*storm.x),1); return; }
  float g=part==0?pow(1.-r*r,2.)*.95:exp(-r*r*7.)*.42+exp(-r*r*70.)*.7; o=vec4((part==0?vec3(1.,.66,.31)*.5:vec3(1.,.80,.56))*g*(1.-r)*a*(1.-.5*storm.x),1); }`];

/** Everything repeats after this many seconds, like the clock of the mountain. */
const LOOP = 64;
// Snow off a ridge: soft veils, and grains in them that catch the light.
const BLOWN = [`
layout(location=0) in vec4 home; layout(location=1) in vec4 s; uniform mat4 m; uniform vec3 eye; uniform vec2 wind; uniform float side,unit,time,force; ${FAR} out vec2 q; out float a,near; flat out float grain,seed;
void main(){
  q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; grain=step(.5,fract(s.w*7.3)); seed=s.z;
  float turns=8.+floor(s.y*6.),age=fract(time*turns/${LOOP}.+s.x),swing=6.2832*(time*(1.+floor(s.w*3.))/${LOOP}.+home.x*.0013+home.z*.0009);
  vec3 blow=vec3(wind.x,0,wind.y),cross_=vec3(-wind.y,0,wind.x); float way=age*mix(70.,340.,force)*(.5+.8*s.y);
  vec3 p=home.xyz+cross_*((s.z-.5)*36.+age*12.*sin(swing+s.x*9.))+blow*way+vec3(0,4.+(grain>.5?16.*s.w:30.)*age-34.*age*age*(.6+.8*s.x)+3.*sin(swing*2.+s.y*20.)*age,0);
  float d=distance(p,eye),pixel=unit*d,real=grain>.5?.28:mix(9.,mix(30.,84.,force),sqrt(age)),size=max(real,(grain>.5?.65:1.)*pixel);
  // It comes in gusts, not everywhere at once.
  float gust=.35+.65*smoothstep(-.5,.9,sin(swing)); near=d;
  a=home.w*force*gust*smoothstep(0.,.05,age)*pow(1.-age,1.5)*(1.-gone(p))*smoothstep(40.,260.,d)*(grain>.5?min(1.,real/size*2.)*smoothstep(5200.,2000.,d):mix(.36,.72,force)*min(1.,real/size));
  vec3 to=normalize(eye-p),long_=normalize(blow+vec3(0,.05,0)),wide=normalize(cross(to,long_)+vec3(0,1e-4,0));
  p+=long_*q.x*size*(grain>.5?3.5:2.1)+wide*q.y*size; gl_Position=a>.004?m*vec4(p,1):vec4(2,2,2,1); }`, `
in vec2 q; in float a,near; flat in float grain,seed; out vec4 o; ${AIR}
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
void main(){
  float r=dot(q,q); if(r>1.) discard; float g=(1.-r)*(1.-r);
  if(grain<.5) g*=.35+1.1*noise(q*vec2(1.6,2.4)+seed*90.);
  o=vec4(look==1?vec3(1.,.995,.98):grain>.5?vec3(.80,.88,1.):vec3(.50,.60,.78),min(1.,g*a)); }`];

// Loose snow driven over the open slopes: thin streaks that keep to the ground and pass in gusts, as spindrift does.
const DRIFT = [`
layout(location=0) in vec4 s; uniform mat4 m; uniform vec3 eye; uniform vec2 wind; uniform float side,unit,time,force,cell; uniform highp sampler2D heights; ${FAR} out vec2 q; out float a; flat out float seed;
float h(vec2 p){ vec2 g=(p+side*.5)/cell; ivec2 i=ivec2(g); vec2 f=g-vec2(i); return mix(mix(texelFetch(heights,i,0).r,texelFetch(heights,i+ivec2(1,0),0).r,f.x),mix(texelFetch(heights,i+ivec2(0,1),0).r,texelFetch(heights,i+1,0).r,f.x),f.y); }
void main(){
  q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; seed=s.w; vec2 across=vec2(-wind.y,wind.x);
  float turns=11.+floor(s.w*7.),age=fract(time*turns/${LOOP}.+s.z),long_=mix(18.,64.,force)*(.6+.8*s.w);
  vec2 mid=s.xy+wind*(age-.5)*mix(60.,240.,force)+across*7.*sin(age*5.+s.z*40.),p=mid+wind*q.x*long_;
  vec3 at=vec3(p.x,h(p),p.y); float d=distance(at,eye),pixel=unit*d,real=mix(3.,8.,fract(s.z*7.1)),size=max(real,1.7*pixel);
  // A front of wind crosses the slope; between two of them it is quiet.
  float front=smoothstep(-.1,.9,sin(6.2832*(time*5./${LOOP}.-dot(mid,wind)*.0011)+1.4*sin(dot(mid,across)*.0031)));
  a=force*front*sin(3.1416*age)*(1.-gone(at))*smoothstep(60.,300.,d)*min(1.,pow(real/size,.45))*.95;
  // Along the ground, a little towards the camera so it does not cut it.
  vec3 to=normalize(eye-at),run=normalize(vec3(wind.x,(h(mid+wind*8.)-h(mid-wind*8.))/16.,wind.y)); at.y+=1.5; at+=normalize(cross(to,run))*q.y*size+to*min(d*.05,22.);
  gl_Position=a>.004?m*vec4(at,1):vec4(2,2,2,1); }`, `
in vec2 q; in float a; flat in float seed; out vec4 o; ${AIR}
// Snow on snow would not be seen, so by day a streak has the blue of its own shade.
void main(){ float g=(1.-q.x*q.x)*(1.-q.y*q.y); g*=.55+.45*sin(q.x*7.+seed*50.); o=vec4(look==1?vec3(.52,.64,.87):vec3(.66,.76,.94),g*a); }`];

/** Below this gust in km/h no snow is carried off the ridges, and from `full` on it is as much as it gets. Provisional. */
export const BLOWS = { from: 25, full: 75 };
export const blowing = (gustKmh) => (gustKmh === null || gustKmh === undefined ? 0 : Math.min(1, Math.max(0, (gustKmh - BLOWS.from) / (BLOWS.full - BLOWS.from))));
/** Where the wind blows to, east and south. degrees: where it comes from, as forecasts give it; when that is not known, the north-west, as the mistral. */
export const heading = (degrees) => { const a = ((degrees ?? 315) * Math.PI) / 180; return [-Math.sin(a), Math.cos(a)]; };

/** The sharpest crests across the wind, at most one in each square of 60 m: [x, height, z, how sharp from 0 to 1]. to: where the wind blows, as from heading. h: heights in rows of n points, `step` metres apart; box: only between these places, west, north, east and south. */
export function crests(h, n, step, most, to, box = [-Infinity, -Infinity, Infinity, Infinity]) {
  const reach = Math.max(2, Math.round(70 / step)), [dx, dz] = to.map((v) => Math.round(v * reach)), all = new Map(), rows = [], [w, no, e, so] = box.map((v) => Math.min(n - 1 - reach, Math.max(reach, Math.round(v / step + (n - 1) / 2))));
  for (let j = no; j <= so; j += 8) for (let i = w; i <= e; i += 8) rows.push(h[j * n + i]);
  rows.sort((a, b) => a - b); const from = rows[Math.floor(rows.length * 0.55)], top = rows.at(-1), square = Math.round(60 / step);
  for (let j = no; j <= so; j++) for (let i = w; i <= e; i++) {
    const y = h[j * n + i]; if (y < from) continue;
    const a = y - h[(j - dz) * n + i - dx], b = y - h[(j + dz) * n + i + dx]; if (a < 3 || b < 12) continue;
    const score = Math.min(a, 40) + Math.min(b, 60) + 45 * ((y - from) / (top - from)), key = Math.floor(j / square) * n + Math.floor(i / square);
    if (score > (all.get(key)?.score ?? 45)) all.set(key, { score, i, j, y });
  }
  return [...all.values()].sort((a, b) => b.score - a.score).slice(0, most).map(({ score, i, j, y }) => [(i - (n - 1) / 2) * step, y, (j - (n - 1) / 2) * step, Math.min(1, 0.35 + (score - 45) / 90)]);
}

/** Open slopes on the upper half of the resort, where wind drives loose snow over the ground: [x, z]. bare(x, z): whether no wood stands there. */
export function slopes(h, n, step, most, [w, no, e, so], bare) {
  const all = []; let seed = 7; const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const high = (x, z) => h[Math.round(z / step + (n - 1) / 2) * n + Math.round(x / step + (n - 1) / 2)], reach = ((n - 1) / 2) * step - 60, spots = Array.from({ length: most * 6 }, () => [w + next() * (e - w), no + next() * (so - no)]).filter((p) => p.every((v) => Math.abs(v) < reach));
  const from = spots.map((p) => high(...p)).sort((a, b) => a - b)[Math.floor(spots.length * 0.4)];
  for (const [x, z] of spots) if (all.length < most && high(x, z) > from && Math.hypot(high(x + 30, z) - high(x - 30, z), high(x, z + 30) - high(x, z - 30)) < 48 && bare(x, z)) all.push([x, z]);
  return all;
}

/** How low the sun stands, from 0 by day and by night to 1 when it is about to rise or has just set, for the warm light on the mountain. */
export function lowSun(lon, lat, at = Date.now()) {
  const rad = Math.PI / 180, days = at / 86_400_000 - 10_957.5, g = (357.529 + 0.98560028 * days) * rad, l = (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
  const turn = (280.46062 + 360.98564737 * days + lon) * rad - Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), low = Math.sin(e) * Math.sin(l), height = Math.asin(Math.sin(lat * rad) * low + Math.cos(lat * rad) * Math.sqrt(1 - low * low) * Math.cos(turn)) / rad;
  const part = (a, b) => Math.min(1, Math.max(0, (height - a) / (b - a))); return part(12, 2) * part(-7, -3);
}
/** Light on the ground of a village: how bright each place is, from 0 to 255, in rows of n over the finer ground. all: [x, z, strength, reach in metres]; box: west, north, east, south. */
export function shine(all, n, [w, no, e, so]) {
  const sum = new Float32Array(n * n), dx = (e - w) / n, dz = (so - no) / n;
  for (const [x, z, much, reach] of all) {
    const a = (x - w) / dx - 0.5, b = (z - no) / dz - 0.5, ra = (2.6 * reach) / dx, rb = (2.6 * reach) / dz;
    for (let j = Math.max(0, Math.ceil(b - rb)); j <= Math.min(n - 1, b + rb); j++) for (let i = Math.max(0, Math.ceil(a - ra)); i <= Math.min(n - 1, a + ra); i++) sum[j * n + i] += much * Math.exp(-(((i - a) * dx) ** 2 + ((j - b) * dz) ** 2) / (reach * reach));
  }
  return Uint8Array.from(sum, (v) => Math.round(255 * (1 - Math.exp(-v))));
}
/** Houses that stand together, [x, z, how much light rises from them from 0 to 1, how wide in metres], for the glow in the air above. rooms: [x, z, strength]. */
export function villages(rooms, square = 260) {
  const all = new Map();
  for (const [x, z, much] of rooms) { const k = `${Math.floor(x / square)},${Math.floor(z / square)}`, v = all.get(k) ?? all.set(k, [0, 0, 0]).get(k); v[0] += x * much; v[1] += z * much; v[2] += much; }
  return [...all.values()].filter((v) => v[2] > 1.2).map(([x, z, much]) => [x / much, z / much, 1 - Math.exp(-much / 7), square * (0.75 + 0.5 * (1 - Math.exp(-much / 9)))]);
}

export function createAir(gl, program) {
  const P = { lamp: program(LAMP), blown: program(BLOWN), drift: program(DRIFT) }, sets = {};
  /** list: one row of numbers for each instance; parts: how many of them go to each input. */
  function set(name, list, parts) {
    const s = sets[name] ??= { vao: gl.createVertexArray(), buffer: gl.createBuffer() }, wide = parts.reduce((a, b) => a + b, 0) * 4;
    gl.bindVertexArray(s.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flat()), gl.STATIC_DRAW);
    parts.forEach((size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, wide, parts.slice(0, i).reduce((a, b) => a + b, 0) * 4); gl.vertexAttribDivisor(i, 1); });
    gl.bindVertexArray(null); s.count = list.length;
  }
  return {
    /** all: [x, height of the coarse ground, z, how far the finer ground lies above it, reach, strength]. */
    lamps(all) { set('lamps', all, [4, 2]); },
    /** rooms: like lamps, but the height of the light above the ground instead of its reach; villages: like lamps. */
    town(rooms, villages) { set('rooms', rooms, [4, 2]); set('villages', villages, [4, 2]); },
    ridges(all, each) {
      let n = 1; const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
      // In turns, so that a smaller number of them still covers every ridge.
      set('blown', Array.from({ length: each }, () => all.map((r) => [...r, next(), next(), next(), next()])).flat(), [4, 4]);
    },
    drifts(all, each) {
      let n = 5; const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
      set('drift', Array.from({ length: each }, () => all.map((r) => [...r, next(), next()])).flat(), [4]);
    },
    /** share: puts in what the mountain shares. Only adds light, so nothing gets darker. */
    light(share) {
      if (!sets.lamps?.count) return;
      const { p, u } = P.lamp; gl.useProgram(p); share(u);
      gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(sets.lamps.vao);
      // The pool multiplies what lies there, so lit snow shines and a dark wood stays dark.
      gl.blendFunc(gl.DST_COLOR, gl.ONE); gl.uniform1i(u.part, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sets.lamps.count); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sets.lamps.count);
      gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1i(u.part, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sets.lamps.count);
      for (const [part, name] of [[2, 'rooms'], [3, 'villages']]) if (sets[name]?.count) { gl.uniform1i(u.part, part); gl.bindVertexArray(sets[name].vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sets[name].count); }
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
    /** to: as from heading. part: how much of it is drawn. Off the ridges, and in long streaks over the open slopes. */
    blow(share, seconds, force, to, part) {
      if (!sets.blown?.count) return;
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); 
      for (const name of ['drift', 'blown']) {
        const { p, u } = P[name], s = sets[name]; if (!s?.count) continue;
        gl.useProgram(p); share(u); gl.uniform2f(u.wind, ...to); gl.uniform1f(u.time, seconds % LOOP); gl.uniform1f(u.force, force);
        gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(s.count * part));
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
  };
}
