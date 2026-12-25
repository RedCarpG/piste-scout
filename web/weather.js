// Bad weather over the mountain: grey air and low cloud, and snow or rain falling through the valley.
// The mountain is drawn once into a picture with its depth. Each frame puts that picture back and adds what moves, so the mountain itself is not drawn again.

/**
 * For the shaders of the mountain, the trees and the sky. storm: how bad it is from 0 to 1, the height below which it rains, the height of the clouds, and the distance the camera looks from; metres.
 * look: 0 for night, 1 for day, 2 for the printed map.
 * dusk: how low the sun stands, from 0 to 1; only by day.
 * sky(y): the colour of the sky at a height of view. air(colour, place, distance): what is left of a colour through the air.
 * wet(place): 1 where it rains, over a wide and uneven band as on a real mountain.
 */
export const AIR = `uniform vec4 storm; uniform int look; uniform float dusk; uniform sampler2D behind;
// What lies beyond the mountain that is shown: the sky, or the coarser mountains around it where the picture of those (behind) has any. at: 0 to 1 across the picture.
vec3 beyond(vec3 sky_,vec2 at){ vec4 b=textureLod(behind,at,0.); return mix(sky_,b.rgb,b.a); }
#define GREY (look==0?vec3(.128,.152,.196):look==1?vec3(.64,.68,.74):vec3(.84,.83,.80))
vec3 sky(float y){
  if(look==2) return mix(vec3(.945,.93,.885),GREY,storm.x*.6);
  if(look==1) return mix(mix(mix(vec3(.74,.84,.96),vec3(1.,.79,.62),dusk),mix(vec3(.33,.55,.86),vec3(.36,.45,.74),dusk),smoothstep(-.02,mix(.42,.30,dusk),y)),mix(GREY,vec3(.52,.57,.64),smoothstep(.0,.5,y)),storm.x);
  return mix(mix(vec3(.040,.062,.110),vec3(.008,.013,.028),smoothstep(-.02,.42,y)),mix(GREY,vec3(.062,.076,.106),smoothstep(.0,.5,y)),storm.x); }
float wet(vec3 w){ return storm.x<=0.?0.:smoothstep(110.,-110.,w.y-storm.y+45.*sin(w.x*.0061+1.9*sin(w.z*.0043))+28.*sin(w.z*.017+w.x*.011)); }
vec3 air(vec3 c,vec3 w,float d){
  if(storm.x<=0.) return c;
  float g=dot(c,vec3(.25,.6,.15)),haze=1.-exp(-pow(d/storm.w*mix(.40,.72,storm.x),3.));
  float rag=sin(w.x*.0023+1.7*sin(w.z*.0011))*sin(w.z*.0031+1.3*sin(w.x*.0017))+.4*sin(w.x*.0083+w.z*.0061);
  float cloud=.82*smoothstep(-160.,300.,w.y-storm.z+110.+170.*rag);
  c=mix(c,g*vec3(.86,.98,1.14)*(look==0?.74:.9)+.022,.72*storm.x);
  return mix(c,GREY*1.08,max(haze,cloud)*storm.x);
}`;

const LAYERS = 3, BOX = [0.4, 1, 2.3];
const WORLD = 'uniform vec3 eye,right,up,ahead; uniform vec4 lens; uniform vec2 ends; uniform highp sampler2D depth; float away(float z){ return 2.*ends.x*ends.y/(ends.x+ends.y-(z*2.-1.)*(ends.y-ends.x)); }';
// Curtains of snow or rain drifting between the camera and what is behind them: thicker the further away that is.
const VEIL = [`
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1); }`, `
${WORLD} uniform int look; uniform highp sampler2D scene; uniform highp sampler2D known; uniform float time,far,much,shroud,side; out vec4 o;
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy); vec3 c=texelFetch(scene,q,0).rgb; vec2 p=gl_FragCoord.xy/vec2(textureSize(scene,0))*2.-1.;
  float z=min(away(texelFetch(depth,q,0).r),far*2.4)/far; vec3 v=ahead+right*(p.x+lens.z)/lens.x+up*(p.y+lens.w)/lens.y;
  // Two curtains at fixed distances, each only in front of what lies behind it.
  float a=0.;
  for(int i=0;i<2;i++){ float at=i==0?.75:1.35; vec3 w=eye/far+v*at; vec2 u=vec2(dot(w,vec3(right.x,0,right.z)),w.y)*(i==0?5.:3.6); u.x-=time*.10+u.y*.25; u.y+=time*.16;
    float n=noise(u)*.6+noise(u*2.3+7.)*.4; a+=smoothstep(.34,.85,n)*smoothstep(at-.1,at+.35,z)*.27; }
  c=mix(c,vec3(.33,.38,.46),a*much);
  // In heavy snow only the surroundings of the open pistes can be made out; the rest of the mountain lies under slowly moving fog. known: 1 beside an open piste, 0 far from all.
  if(shroud>0.&&texelFetch(depth,q,0).r<1.){
    vec3 w=eye+v*away(texelFetch(depth,q,0).r); vec2 u=w.xz*.0016; float n=noise(u+vec2(time*.021,time*.008))*.55+noise(u*2.7-vec2(time*.016,-time*.02))*.3+noise(u*7.1+time*.03)*.15;
    float k=texture(known,w.xz/side+.5).r,f=smoothstep(.78,.22,k+(n-.5)*.62),lift=.86+.24*n;
    c=mix(c,(look==0?vec3(.135,.158,.205):look==1?vec3(.70,.735,.79):vec3(.86,.85,.82))*lift,f*shroud); } o=vec4(c+(hash(gl_FragCoord.xy)-.5)/255.,1);
}`];
// One flake or drop: a soft streak from where it was a moment ago to where it is, as a camera would record it.
const FALL = [`
layout(location=0) in vec4 s; ${WORLD}
uniform mat4 m; uniform vec3 box,wind,seen[3],fallen; uniform vec2 px; uniform float time,far,rain,line,sort,shutter,size,force; out vec2 at; out float long_,r,a,z;
vec3 sway(vec3 p,float t){ float k=6.28*s.w; vec3 q=p/far; return far*(1.-rain*.93)*(vec3(sin(t*1.7+k*5.),.45*sin(t*2.3+k*9.),cos(t*1.4+k*7.))*.006+vec3(sin(q.y*8.+t*.8+q.z*5.),.5*sin(q.x*7.+t*.6),cos(q.y*7.-t*.7+q.x*6.))*.016); }
void main(){
  int n=min(gl_InstanceID%4,2); float B=(n==0?box.x:n==1?box.y:box.z)*far; float pace=.6+.8*fract(s.w*7.3);
  vec3 rel=fract(s.xyz+seen[n]+fallen*far*pace/B)-.5,p=eye+ahead*B*.5+rel*B;
  gl_Position=vec4(2,2,2,1); at=vec2(0); long_=r=a=z=0.;
  vec3 now=p+sway(p,time),was=now-(wind*far*pace*shutter+sway(p,time)-sway(p,time-shutter));
  vec4 A=m*vec4(now,1),C=m*vec4(was,1); float d=A.w; if(d<far*.045||C.w<far*.03) return;
  // Snow above the line and rain below it. Close by, the height of the flake itself counts; further in, more and more the height of the slope behind it, so the change follows the mountain and not the picture. What lies far behind the resort does not count.
  // Over a wide band both fall among each other: each has its own height at which it melts.
  float mine=1.;
  if(sort>=0.){
    float z0=texelFetch(depth,ivec2(clamp(A.xy/A.w*.5+.5,0.,.999)*px*2.),0).r,g=away(z0),high=now.y;
    if(z0<1.){ vec2 q=A.xy/A.w; high=mix(high,eye.y+dot(vec3(right.y,up.y,ahead.y),vec3((q.x+lens.z)/lens.x,(q.y+lens.w)/lens.y,1.))*g,smoothstep(.06,.24,d/g)*smoothstep(1.9,1.3,g/far)); }
    mine=smoothstep(-.09,.09,(high-line)/520.+fract(s.w*91.7)-.5); if(rain>.5) mine=1.-mine; if(mine<=.01) return;
  }
  vec2 e=A.xy/A.w*px,b=C.xy/C.w*px,dir=e-b; long_=length(dir); dir=long_>.01?dir/long_:vec2(0,1);
  float fit=size*(.45+1.2*pow(fract(s.w*13.7),2.))*far*lens.y*px.y/d,least=mix(.95,.65,rain)*px.y/500.; r=clamp(fit,least,px.y*mix(.016,.0042,rain));
  vec3 edge=abs(rel)*2.; a=mine*min(1.,pow(fit/least,mix(1.5,.75,force)))*smoothstep(1.,.75,max(edge.x,max(edge.y,edge.z)))*smoothstep(.045,.14,d/far);
  // What is spread over a longer streak, or out of focus close by, is fainter.
  a*=mix(mix(.72,1.,force),mix(.26,.44,force),rain)*mix(1.,.38,smoothstep(px.y*.004,px.y*.015,r))*(rain>.5?1.:r*2./(r*2.+long_));
  vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; at=vec2(k.x*(r+1.),k.y*(long_*.5+r+1.)); z=d;
  vec2 spot=(e+b)*.5+vec2(-dir.y,dir.x)*at.x+dir*at.y; gl_Position=vec4(spot/px,0,1);
}`, `
${WORLD} uniform float far,rain; uniform int look; in vec2 at; in float long_,r,a,z; out vec4 o;
void main(){
  float off=length(vec2(at.x,max(abs(at.y)-long_*.5,0.)))/r,soft=1.-smoothstep(.15,1.,off); if(soft<=0.) discard;
  // Behind a ridge there is nothing to see; close to the ground it fades instead of being cut.
  float room=(away(texelFetch(depth,ivec2(gl_FragCoord.xy),0).r)-z)/far; if(room<=0.) discard;
  // On snow and paper a pale drop would not be seen, so there it is dark.
  o=vec4(mix(look==0?vec3(.86,.91,1.):vec3(.97,.98,1.),look==0?vec3(.66,.74,.86):vec3(.27,.34,.45),rain),a*soft*min(1.,room*40.));
}`];

// The kept picture, put back with its depths.
const COPY = [VEIL[0], `
uniform highp sampler2D scene,depth; out vec4 o; void main(){ ivec2 at=ivec2(gl_FragCoord.xy); o=vec4(texelFetch(scene,at,0).rgb,1); gl_FragDepth=texelFetch(depth,at,0).r; }`];
// Before it is kept: outside the finer ground the mountain is only known roughly, so there it goes out of focus and into thin haze:
// the more, the further out, and the larger its rough points are in the picture. What is drawn afterwards, pistes, names and signs, stays sharp.
const SOFT = [VEIL[0], `
${WORLD} uniform highp sampler2D scene; uniform int look; uniform vec4 inset; uniform float cell,unit,most,thin; out vec4 o;
float rough(float z,vec2 p){ if(z>=1.) return -1.; vec3 w=eye+(ahead+right*(p.x+lens.z)/lens.x+up*(p.y+lens.w)/lens.y)*away(z); vec2 e=max(inset.xy-w.xz,w.xz-inset.zw); return max(0.,length(max(e,0.))+min(0.,max(e.x,e.y))+200.); }
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy); vec2 size=vec2(textureSize(scene,0)),uv=gl_FragCoord.xy/size; float z=texelFetch(depth,at,0).r; vec3 c=texelFetch(scene,at,0).rgb;
  float out_=rough(z,uv*2.-1.),d=away(z); bool open_=out_<0.;
  // The sky takes part along the skyline of rough mountains, or their edge would stay sharp.
  if(open_) for(int i=0;i<4;i++){ vec2 q=uv+vec2(float(i&1)*2.-1.,i<2?-2.5:-1.)*most*.5/size; float y=texture(depth,q).r; if(y<1.){ float e=rough(y,q*2.-1.); if(e>out_){ out_=e; d=away(y); } } }
  if(out_>0.&&look<2){
    float k=smoothstep(0.,900.,out_),reach=clamp(k*cell*1.1/(unit*d)+k*most*.22,0.,most);
    if(reach>.6){
      vec3 sum=c; float n=1.,lod=max(0.,log2(reach*.55));
      for(int i=0;i<7;i++){ float a=float(i)*2.39996,l=sqrt((float(i)+.7)/7.)*reach; vec2 q=uv+vec2(cos(a),sin(a))*l/size; float y=texture(depth,q).r;
        // Nothing sharp in front may bleed into it.
        float w=y<1.&&away(y)<d*.8&&rough(y,q*2.-1.)<out_*.5?0.:1.; sum+=textureLod(scene,q,lod).rgb*w; n+=w; }
      c=sum/n;
    }
  }
  if(!open_) c=mix(c,look==0?vec3(.045,.067,.115):look==1?vec3(.75,.84,.95):vec3(.945,.93,.885),smoothstep(100.,3200.,out_)*(look==2?.6:.42)*thin);
  o=vec4(c,1);
}`];

/** program: compiles a pair of shaders. Made again when the graphics card was lost. */
export function createWeather(gl, program) {
  const veil = program(VEIL), fall = program(FALL), MOST = 42_000;
  const seeds = gl.createVertexArray(), buffer = gl.createBuffer(), data = new Float32Array(MOST * 4).map(() => Math.random());
  gl.bindVertexArray(seeds); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
  const copy = program(COPY), soft = program(SOFT), softened = gl.createFramebuffer(), empty = gl.createVertexArray(), raw = gl.createFramebuffer(), flat = gl.createFramebuffer(), rest = gl.createFramebuffer();
  let width = 0, height = 0, held = [], scene, depth, still = null, rested, last = 0, time = 0, before = null;
  const seen = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], fallen = { snow: [0, 0, 0], rain: [0, 0, 0] };

  function size(w, h) {
    if (w === width && h === height) return;
    for (const [kind, o] of held) gl[`delete${kind}`](o);
    width = w; height = h;
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), store = (format, at) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); return b; };
    const picture = (format, at, levels = 1) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, format, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0); return t; };
    gl.activeTexture(gl.TEXTURE2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, raw); const a = store(gl.RGBA8, gl.COLOR_ATTACHMENT0), b = store(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, flat); scene = picture(gl.RGBA8, gl.COLOR_ATTACHMENT0); depth = picture(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    still = null; rested = () => {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindFramebuffer(gl.FRAMEBUFFER, softened); const done = picture(gl.RGBA8, gl.COLOR_ATTACHMENT0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rest); still = [done, picture(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT), picture(gl.RGBA8, gl.COLOR_ATTACHMENT0, Math.min(5, Math.floor(Math.log2(Math.min(w, h))) + 1))];
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      held.push(...still.map((t) => ['Texture', t])); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    };
    held = [['Renderbuffer', a], ['Renderbuffer', b], ['Texture', scene], ['Texture', depth]];
    gl.activeTexture(gl.TEXTURE0);
  }
  function settle(into) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, raw); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, into);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  return {
    /** From here on the mountain is drawn into the picture. */
    open(w, h) { size(w, h); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, raw); },
    /**
     * Ends what open began, and keeps the picture for as long as nothing in it changes.
     * inset: the corners of the finer ground, west, north, east and south in metres; cell: between the points outside it; most: the widest blur in pixels.
     */
    /** thin: how much of the haze outside the finer ground stays, less where mountains are drawn around the resort. */
    keep(eye, look, inset, cell, most, thin = 1) {
      if (!still) rested(); settle(rest);
      const { p, u } = soft; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, softened); gl.useProgram(p);
      gl.uniform1i(u.scene, 2); gl.uniform1i(u.depth, 3); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, still[1]); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, still[2]); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0);
      gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.right, ...eye.x); gl.uniform3f(u.up, ...eye.y); gl.uniform3f(u.ahead, ...eye.z.map((v) => -v)); gl.uniform4f(u.lens, ...eye.lens); gl.uniform2f(u.ends, ...eye.ends);
      gl.uniform1i(u.look, look); gl.uniform4f(u.inset, ...inset); gl.uniform1f(u.cell, cell); gl.uniform1f(u.unit, 2 / (eye.lens[1] * height)); gl.uniform1f(u.most, most); gl.uniform1f(u.thin, thin);
      gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /** Puts the kept picture, with its depths, under what is drawn next: on the screen, or in the picture that snow and rain fall over. */
    bring(falls) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, falls ? raw : null); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true);
      gl.useProgram(copy.p); gl.uniform1i(copy.u.scene, 2); gl.uniform1i(copy.u.depth, 3);
      for (const i of [0, 1]) { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, still[i]); } gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LEQUAL);
    },
    close() { settle(flat); },
    /** sky: as in src/sky.ts. eye: the camera the picture was drawn with. count: flakes and drops at most. */
    draw(now, sky, eye, far, count, { known, wide, look, to }) {
      const step = Math.min(0.1, Math.max(0, now - last) / 1000), ahead = eye.z.map((v) => -v); last = now; time = (time + step) % 3600;
      // What falls stays where it is in the valley while the camera moves. Zooming changes the size of the whole.
      const middle = BOX.map((b) => eye.at.map((v, i) => v + ahead[i] * far * b * 0.5));
      if (before) for (let n = 0; n < LAYERS; n++) for (let i = 0; i < 3; i++) seen[n][i] = (seen[n][i] - (middle[n][i] - before[n][i]) / (BOX[n] * far)) % 1;
      before = middle;
      // Stronger gusts drive it sideways, and come and go.
      const gust = Math.min(90, sky.gustKmh ?? 15) / 90, blow = 1 + 0.35 * Math.sin(time * 0.5) + 0.2 * Math.sin(time * 1.3 + 1), side = (0.006 + 0.15 * gust ** 1.5) * blow, force = amount(sky);
      const wind = { snow: [side * to[0], -0.05, side * to[1]], rain: [side * 1.7 * to[0], -0.40 - 0.1 * force, side * 1.7 * to[1]] };
      gl.viewport(0, 0, width, height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, scene); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, depth); gl.activeTexture(gl.TEXTURE0);
      const use = ({ p, u }) => { gl.useProgram(p); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.right, ...eye.x); gl.uniform3f(u.up, ...eye.y); gl.uniform3f(u.ahead, ...ahead); gl.uniform4f(u.lens, ...eye.lens); gl.uniform2f(u.ends, ...eye.ends); gl.uniform1i(u.depth, 3); gl.uniform1f(u.far, far); gl.uniform1f(u.time, time); };
      use(veil); gl.uniform1i(veil.u.scene, 2); gl.uniform1f(veil.u.much, 1.15 * force ** 1.5); gl.uniform1i(veil.u.look, look); gl.uniform1i(veil.u.known, 4); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, known); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(veil.u.side, wide); gl.uniform1f(veil.u.shroud, known ? shroud(sky) : 0); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      use(fall); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(seeds);
      const { u } = fall; gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.box, ...BOX); gl.uniform3fv(u['seen[0]'], seen.flat()); gl.uniform2f(u.px, width / 2, height / 2); gl.uniform1f(u.line, sky.lineM ?? 0); gl.uniform1f(u.sort, sky.lineM === null ? -1 : 1);
      for (const [kind, much] of [['snow', sky.snowCm], ['rain', sky.rainMm]]) {
        fallen[kind] = fallen[kind].map((v, i) => v + wind[kind][i] * step);
        if (!much) continue;
        gl.uniform3f(u.wind, ...wind[kind]); gl.uniform3f(u.fallen, ...fallen[kind]); gl.uniform1f(u.rain, +(kind === 'rain')); gl.uniform1f(u.shutter, kind === 'rain' ? 0.017 : 0.011); gl.uniform1i(u.look, look); gl.uniform1f(u.force, force); gl.uniform1f(u.size, kind === 'rain' ? 0.00019 + 0.00008 * force : 0.00056 + 0.0005 * force);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(Math.min(MOST, count) * (0.05 + 0.95 * force ** 1.7)));
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    },
  };
}
/** Centimetres of snow and millimetres of rain in an hour from which it is moderate, and from which it is heavy. Provisional. */
export const FALLS = { snowCm: [0.7, 2], rainMm: [2.5, 7.5] };
/** 0 for light, 1 for moderate, 2 for heavy, by whichever falls harder. */
export const falls = (sky) => Math.max(...Object.entries(FALLS).map(([k, limits]) => limits.filter((v) => sky[k] >= v).length));
/** How much falls, from 0 to 1. The eye judges it by ratio: 0.2, 1 and 3 cm of snow an hour are 0.2, 0.7 and 1. */
export const amount = (sky) => { const part = (v, most) => (v > 0 ? Math.min(1, Math.max(0, Math.log(v / 0.1) / Math.log(most / 0.1))) : 0); return sky ? Math.max(part(sky.snowCm, 3), part(sky.rainMm, 8)) : 0; };
/** How thick the fog lies away from the open pistes, from 0 to 1: none in light snow, full in heavy snow. */
export const shroud = (sky) => (sky ? 0.82 * Math.min(1, Math.max(0, (sky.snowCm - 0.7) / 1.3)) : 0);
/** How grey and dim it is, from 0 to 1: in light snow the sky stays bright. */
export const strength = (sky) => (sky ? 0.16 + 0.84 * amount(sky) ** 1.3 : 0);
