// The mountain at night: real terrain, contour lines, and pistes drawn by how well they suit the rider.
// Plain WebGL 2. The mountain is only drawn when something changed.

import { blowing, createAir, crests, heading, lowSun, shine, slopes, villages } from './air.js';
import { MAIN, numbersIn, stations, summitsIn } from './heights.js';
import { createScene, FINER, readScene } from './scene.js';
import { AIR, createWeather, strength } from './weather.js';

/** Which windows get the phone's arrangement: narrow ones, and a phone held sideways, which is wide but very low. The same words stand in web/style.css and web/index.html. */
export const PHONE = '(max-width: 760px), (max-height: 500px) and (pointer: coarse)';

const N = 1000, EARTH = 6378137, RAD = Math.PI / 180;
/** The three looks, and the colours of the lines in each: what suits, what to avoid, the other open pistes, lifts, what leads to a chosen place, ways down that are no pistes, the dark line under everything open, and what far lines fade into. The key in style.css uses the same colours. */
const LOOKS = ['night', 'day', 'map'];
const TONES = [
  { GOLD: [1, 0.8, 0.5], WARN: [1, 0.52, 0.44], PALE: [0.62, 0.74, 0.93], LIFT: [0.8, 0.68, 1], HERE: [1, 0.5, 0.86], WILD: [0.4, 0.95, 0.9], NIGHT: [0.02, 0.032, 0.06], MIST: [0.16, 0.22, 0.34] },
  { GOLD: [1, 0.56, 0], WARN: [0.84, 0.12, 0.14], PALE: [0.13, 0.36, 0.8], LIFT: [0.13, 0.12, 0.16], HERE: [0.72, 0.06, 0.52], WILD: [0, 0.42, 0.46], NIGHT: [0.16, 0.26, 0.48], MIST: [0.62, 0.72, 0.88] },
  { GOLD: [0.93, 0.47, 0], WARN: [0.84, 0.12, 0.14], PALE: [0.24, 0.4, 0.66], LIFT: [0.13, 0.12, 0.16], HERE: [0.68, 0.06, 0.48], WILD: [0, 0.42, 0.46], NIGHT: [0.36, 0.28, 0.2], MIST: [0.8, 0.78, 0.74] },
];
/** The colours on the signs. A black line would vanish at night, so black pistes are drawn dark with a pale edge. */
// The colours on the signs: light ones for dark ground, deeper ones for snow and paper.
const SIGNS = [{ green: [0.33, 0.83, 0.47], blue: [0.33, 0.6, 1], red: [1, 0.33, 0.33], black: [0.03, 0.04, 0.07] }, { green: [0.06, 0.56, 0.26], blue: [0.08, 0.36, 0.9], red: [0.86, 0.12, 0.14], black: [0.03, 0.04, 0.07] }];
/** The white edge around what is chosen, and the dark one under every line. */
const EDGE = [0.96, 0.97, 1], PAPER = [0.95, 0.93, 0.87];
/** Half the width of a piste on the ground, in metres. */
const HALF = 5;
/** How far the end of a piste may move to meet another, in metres. */
const JOIN = 25;
/** How far from the end of a piste a lift may start or end for the line to reach it, in metres. */
const WALK = 50;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

/** The coarser mountains around resorts that share a valley, written by scripts/build-backdrop.ts. Null where there is none. */
async function readBackdrop(url) {
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) return null;
  const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [cx, cy, k, side, n] = new Float64Array(b.buffer, 0, 5), q = new Int32Array(n * n), h = new Float32Array(n * n);
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
    const v = b[40 + o] | (b[40 + n * n + o] << 8);
    q[o] = ((v >> 1) ^ -(v & 1)) + (i ? q[o - 1] : 0) + (j ? q[o - n] : 0) - (i && j ? q[o - n - 1] : 0);
    h[o] = q[o] / 4;
  }
  let low = Infinity; for (const v of h) if (v < low) low = v;
  return { h, n, side, step: side / (n - 1), cx, cy, k, low: low + 600 };
}
/** Heights written by scripts/build-relief.ts. */
async function readRelief(url, heard) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  // heard: told how much of the file has arrived, 0 to 1, for the first page.
  const all = +res.headers.get('content-length') || 0;
  let seen = 0;
  const counted = heard && all ? res.body.pipeThrough(new TransformStream({ transform(part, to) { seen += part.length; heard(Math.min(1, seen / all)); to.enqueue(part); } })) : res.body;
  const b = new Uint8Array(await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [cx, cy, k, side] = new Float64Array(b.buffer, 0, 4), q = new Int32Array(N * N), h = new Float32Array(N * N);
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const v = b[32 + o] | (b[32 + N * N + o] << 8);
    q[o] = ((v >> 1) ^ -(v & 1)) + (i ? q[o - 1] : 0) + (j ? q[o - N] : 0) - (i && j ? q[o - N - 1] : 0);
    h[o] = q[o] / 4;
  }
  const step = side / (N - 1);
  return {
    h, side, step, cx, cy, k,
    /** Longitude and latitude to metres east and south of the middle. */
    place: ([lon, lat]) => [(EARTH * lon * RAD - cx) * k, -(EARTH * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) - cy) * k],
    ground(x, z) {
      const u = clamp((x + side / 2) / step, 0, N - 1.001), v = clamp((z + side / 2) / step, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, c = v - j, p = j * N + i;
      return (h[p] * (1 - a) + h[p + 1] * a) * (1 - c) + (h[p + N] * (1 - a) + h[p + N + 1] * a) * c;
    },
  };
}

/** The finer ground around the pistes, written by scripts/build-detail.ts. Null where a resort has none. */
async function readDetail(url) {
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) return null;
  const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), [x, z, cell, w, h, base] = new Float64Array(b.buffer, 0, 6), n = w * h, pairs = new Float32Array(n * 2);
  let above = new Int32Array(w), row = new Int32Array(w);
  for (let j = 0, o = 0; j < h; j++) {
    for (let i = 0; i < w; i++, o++) {
      const v = b[48 + o] | (b[48 + n + o] << 8);
      row[i] = ((v >> 1) ^ -(v & 1)) + (i ? row[i - 1] - above[i - 1] : 0) + above[i];
      pairs[2 * o] = base + row[i] / 20; pairs[2 * o + 1] = b[48 + 2 * n + o];
    }
    [above, row] = [row, above];
  }
  return { x, z, cell, w, h, pairs };
}

// Light and contour lines are worked out for every pixel from the heights themselves, so they stay sharp close up.
const TERRAIN = [`
layout(location=0) in vec3 p; uniform mat4 m; out vec3 w;
void main(){ w=p; gl_Position=m*vec4(p,1); }`, `
in vec3 w; uniform vec3 eye,moon; uniform float side,cell,low; uniform int part; uniform highp sampler2D heights,ground; uniform sampler2D mask,glow; uniform vec4 inset,depth; uniform float fresh; out vec4 o; ${AIR} ${FINER}
// heights: the whole mountain, and how deep each point lies in the shadow of a ridge. ground: the finer grid around the pistes, and the trees on it.
vec2 at(ivec2 q){ return texelFetch(heights,clamp(q,ivec2(0),ivec2(${N - 1})),0).rg; }
int L=0; // which of the smaller copies of the finer grid fits the size of a pixel here
vec2 on(ivec2 q){ return texelFetch(ground,clamp(q,ivec2(0),textureSize(ground,L)-1),L).rg; }
vec2 blend(vec2 g){ vec2 b=floor(g),f=g-b; ivec2 q=ivec2(b); return mix(mix(on(q),on(q+ivec2(1,0)),f.x),mix(on(q+ivec2(0,1)),on(q+1),f.x),f.y); }
float shade(vec2 g){ vec2 b=floor(g),f=g-b; ivec2 q=ivec2(b); return mix(mix(at(q).g,at(q+ivec2(1,0)).g,f.x),mix(at(q+ivec2(0,1)).g,at(q+1).g,f.x),f.y); }
// Height and slope from the sixteen points around, without the creases that straight lines between them leave.
vec3 land(vec2 g,float cell,bool fine){
  vec2 b=floor(g),f=g-b; vec4 X=vec4(-1,0,1,2);
  vec2 f2=f*f,f3=f2*f;
  mat2x4 W=mat2x4(vec4(-.5*f3.x+f2.x-.5*f.x,1.5*f3.x-2.5*f2.x+1.,-1.5*f3.x+2.*f2.x+.5*f.x,.5*f3.x-.5*f2.x),vec4(-.5*f3.y+f2.y-.5*f.y,1.5*f3.y-2.5*f2.y+1.,-1.5*f3.y+2.*f2.y+.5*f.y,.5*f3.y-.5*f2.y));
  mat2x4 D=mat2x4(vec4(-1.5*f2.x+2.*f.x-.5,4.5*f2.x-5.*f.x,-4.5*f2.x+4.*f.x+.5,1.5*f2.x-f.x),vec4(-1.5*f2.y+2.*f.y-.5,4.5*f2.y-5.*f.y,-4.5*f2.y+4.*f.y+.5,1.5*f2.y-f.y));
  vec3 r=vec3(0);
  for(int j=0;j<4;j++){ vec4 h; for(int i=0;i<4;i++) { ivec2 q=ivec2(b)+ivec2(i-1,j-1); h[i]=fine?on(q).r:at(q).r; } float a=dot(h,W[0]); r+=vec3(a*W[1][j],dot(h,D[0])*W[1][j]/cell,a*D[1][j]/cell); }
  return r;
}
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
// Noise in space with its slope: x is the value, yzw the slope.
float hash3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec4 rough(vec3 x){
  vec3 i=floor(x),f=x-i,u=f*f*f*(f*(f*6.-15.)+10.),t=30.*f*f*(f*(f-2.)+1.); vec2 e=vec2(1,0);
  float a=hash3(i),b=hash3(i+e.xyy),c=hash3(i+e.yxy),d=hash3(i+e.yyx),g=hash3(i+e.xxy),h=hash3(i+e.yxx),k=hash3(i+e.xyx),l=hash3(i+1.);
  float k1=b-a,k2=c-a,k3=d-a,k4=a-b-c+g,k5=a-c-d+h,k6=a-b-d+k,k7=-a+b+c+d-g-h-k+l;
  return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,t*(vec3(k1,k2,k3)+u.yzx*vec3(k4,k5,k6)+u.zxy*vec3(k6,k4,k5)+k7*u.yzx*u.zxy)); }
float iso(float h,float d,float px){ float f=h/d,k=max(fwidth(f),1e-5); return (1.-smoothstep(px*.5,px*.5+1.,abs(fract(f-.5)-.5)/k))*smoothstep(.42,.16,k); }
void main(){
#ifdef SPLIT
  // Close by, the mesh of the finer grid takes over from the coarse one. Where both are drawn they lie on each other.
  { vec2 a=(w.xz-inset.xy)/inset.z,e=min(a,vec2(textureSize(ground,0))-1.-a)*inset.z; float k=smoothstep(0.,150.,min(e.x,e.y))*fineness(w,eye); if(part==0?k>.05:k<.004) discard; }
#endif
  vec2 g=(w.xz+side*.5)/cell; vec3 v=w-eye; float d=length(v); v/=d;
  // The finer grid fades in over its outer 150 metres.
  float fine=0.,unit=inset.z; vec2 p=vec2(0);
  if(inset.z>0.){ p=(w.xz-inset.xy)/inset.z; vec2 e=min(p,vec2(textureSize(ground,0))-1.-p)*inset.z; fine=smoothstep(0.,150.,min(e.x,e.y)); }
  vec2 px=max(abs(dFdx(p)),abs(dFdy(p))); float dot_=max(px.x,px.y)*inset.z;
  // What lies here: how far inside a piste and a paved place, in metres; rock; groomed.
  vec4 what=inset.z>0.?textureLod(mask,(p+.5)/vec2(textureSize(ground,0)),clamp(log2(max(max(px.x,px.y),1e-3)),0.,4.)):vec4(0); float edge=max(.9,dot_),in_=(what.r*255.-128.)*.25;
  float run=smoothstep(-edge,edge,in_)*fine*step(.004,what.r),road=smoothstep(-edge,edge,(what.g*255.-128.)*.25)*fine*step(.004,what.g);
  L=int(clamp(floor(log2(max(max(px.x,px.y),1e-3))+.5),0.,4.)); float half_=exp2(float(L)); p=(p+.5)/half_-.5; unit*=half_;
  vec3 l=fine<1.?land(g,cell,false):vec3(0); if(fine>0.) l=mix(l,land(p,unit,true),fine);
  vec2 s=l.yz;
  // Ridges a little lighter, gullies a little darker: what a soft sky does.
  ivec2 q=ivec2(g+.5); float bend=clamp((at(q).r-.25*(at(q+ivec2(4,0)).r+at(q-ivec2(4,0)).r+at(q+ivec2(0,4)).r+at(q-ivec2(0,4)).r))/cell*.55,-1.,1.);
  float dark=smoothstep(1.,24.,shade(g)),wood=0.; vec3 tree=vec3(0);
  if(fine>0.){
    vec2 c=blend(p),to=normalize(moon.xz); float rise=moon.y/length(moon.xz),short_=0.;
    for(int i=1;i<6;i++){ float far=float(i)*max(unit*1.1,4.5); vec2 h=blend(p+to*far/unit); short_=max(short_,smoothstep(0.,3.,h.r+abs(h.g)-l.x-max(0.,c.g)-far*rise)); }
    dark=max(dark,short_*.75*fine);
    // Close up the snow shows between the trees, which stand there themselves.
    wood=smoothstep(1.,4.,c.g)*fine*(1.-run)*(look<2?mix(.42,1.,smoothstep(700.,2600.,d)):1.);
    if(wood>0.){
      vec2 k=vec2(1,0); vec2 r=vec2(dot(blend(p+k.xy)-blend(p-k.xy),vec2(1,.6)),dot(blend(p+k.yx)-blend(p-k.yx),vec2(1,.6)))/(2.*unit);
      vec3 m=normalize(vec3(-r.x,1.,-r.y)); tree=mix(vec3(.026,.046,.074),mix(vec3(.190,.262,.345),vec3(.330,.415,.520),fresh),pow(max(0.,dot(m,moon)),1.3))*(1.-.45*dark);
    }
  }
  // Wind marks on the snow, only close up. They are drawn, not measured.
  float close=smoothstep(4200.,1300.,d),tilt=length(s); vec2 bare_=s;
  if(close*(1.-run)>0.){ vec2 u=mat2(.8,.6,-.6,.8)*w.xz*vec2(.030,.075); float e=.35; float n0=noise(u)+.5*noise(u*2.7),nx=noise(u+vec2(e,0))+.5*noise((u+vec2(e,0))*2.7),ny=noise(u+vec2(0,e))+.5*noise((u+vec2(0,e))*2.7); s+=vec2(nx-n0,ny-n0)*mix(.20,.10,fine)*close*(1.-run); }
  vec3 n=normalize(vec3(-s.x,1.,-s.y));
  float lit=max(0.,dot(n,moon))*(1.-.55*dark),steep=smoothstep(.80,.60,n.y);
  // Rock stands out where snow cannot lie: on steep ground, and sooner where the map says that it is rock. Close up it breaks into faces, and snow stays on its ledges.
  float ston=0.,crack=0.,hue=0.; float cliff=smoothstep(mix(.92,.62,what.b*fine),mix(1.30,.98,what.b*fine),tilt)*(1.-run)*(1.-wood);
  if(cliff>.01&&fine>0.&&look<2){
    vec3 a=vec3(w.x,l.x,w.z),m=normalize(vec3(-bare_.x,1.,-bare_.y)),t=vec3(0); float sum=0.,amp=1.,f=.045,pm=max(dot_,.02);
    // Every step half as large. Steps smaller than a pixel are left out.
    for(int i=0;i<5;i++){ float seen_=amp*smoothstep(.9,.25,f*pm); if(seen_<=.01) break; vec4 r=rough(a*vec3(1.,.62,1.)*f+float(i)*7.3); float e=r.x*2.-1.; sum+=(1.-2.*abs(e))*seen_; t-=sign(e)*r.yzw*vec3(1.,.62,1.)*seen_*(1.-.12*float(i)); amp*=.62; f*=2.13; }
    vec3 k=normalize(m+.62*(t-m*dot(t,m))*vec3(1.,.8,1.)*-1.); crack=sum; hue=rough(vec3(0,l.x*.09,0)+a*.012).x;
    float ledge=smoothstep(.60,.80,k.y+.07*sum),near=smoothstep(5200.,2600.,d);
    ston=cliff*mix(1.,1.-.92*ledge,near)*fine; n=normalize(mix(n,k,near*cliff*fine)); lit=max(0.,dot(n,moon))*(1.-.55*dark);
  }
  steep=mix(steep,0.,fine);
  vec3 c=mix(vec3(.040,.063,.112),vec3(.470,.565,.715),pow(lit,1.7)); c+=vec3(.012,.018,.032)*n.y; c*=mix(1.,.55,steep); c*=1.+.38*bend; c*=1.+.45*smoothstep(7000.,2500.,d);
  // Snow as deep as reported: depth is cm at the base and at the top, and their heights. In between it is interpolated; where it is thin, and first where it is steep, the ground shows.
  float cm=max(0.,mix(depth.x,depth.y,min(1.2,(l.x-depth.z)/(depth.w-depth.z))));
  float patchy=.5,bare=0.;
  if(cm<130.) { patchy=noise(w.xz*.011)*.6+noise(w.xz*.047)*.4; bare=1.-smoothstep(6.,30.,cm*mix(1.,.28,smoothstep(.90,.62,n.y))+(patchy-.5)*34.*smoothstep(130.,40.,cm)); }
  bare*=1.-.85*run;
  c=mix(c*(1.12+.08*fresh),vec3(.072,.070,.078)*(.45+1.5*lit)*(.75+.5*patchy),bare*.9);
  c+=vec3(.055,.080,.121)*pow(1.-max(0.,dot(n,-v)),4.)*(1.-ston);
  // A prepared piste: smooth and a little brighter, in strips as wide as the machine that made it, with a low bank along its edge.
  float bank=(1.-smoothstep(0.,1.8,abs(in_+.6)))*smoothstep(2.2,.8,dot_)*fine*step(.004,what.r),strip=0.;
  if(run>0.&&in_<30.5){ float q=in_/5.6,z=abs(fract(q)-.5)*5.6; strip=((mod(floor(q),2.)*2.-1.)*.5-1.3*smoothstep(2.35,2.75,z))*smoothstep(3.6,1.2,dot_)+.55*sin(in_*4.2)*smoothstep(.62,.25,dot_); strip*=what.a*run; }
  c=mix(c,c*1.10+vec3(.012,.016,.022),run); c*=1.+.08*strip-.20*bank;
  vec3 stone=mix(vec3(.105,.112,.135),vec3(.150,.142,.140),hue)*(.30+2.1*pow(lit,1.25))*(1.+.42*clamp(crack,-1.2,1.)); c=mix(c,stone,ston);
  vec3 tar=mix(vec3(.10,.115,.15),vec3(.30,.35,.44),smoothstep(.45,.8,noise(w.xz*.21)*.6+noise(w.xz*.9)*.4))*(.45+.75*lit); c=mix(c,tar,road);
  c=mix(c,vec3(.56,.68,.88),max(iso(l.x,20.,0.)*.075,iso(l.x,100.,.2)*.22)*(1.-.4*steep));
  c=mix(c*(1.+.22*fine),tree*(1.+.3*close),wood*.88);
  // Below the line where snow turns to rain it lies wet: darker and greyer.
  c=mix(c,mix(vec3(dot(c,vec3(.3,.55,.15))),c,.7)*vec3(.58,.60,.62),wet(w));
  // The brightest snow stays blue instead of running into white.
  if(c.b>.7) c*=(.7+.24*(1.-exp((.7-c.b)/.24)))/c.b;
  // A little mist where it is low and far away.
  c=mix(c,vec3(.075,.112,.185),.42*smoothstep(low+450.,low-150.,w.y)*smoothstep(1500.,9000.,d));
  if(look==0){
    // The night is dark enough for what is lit to carry the picture, and light enough for the ground to keep its shape.
    c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.88)*.76;
  } else if(look==1){
    // A painted ski map by day: warm sun, blue shadow, grey rock, dark green wood.
    float sun=smoothstep(.04,.72,lit);
    // Shortly after sunrise and before sunset the heights glow, the valley lies in blue shade already and the shadows are deeper.
    float high=smoothstep(low+150.,low+1100.,w.y),warm=dusk*(1.-storm.x); sun*=mix(1.,mix(.35,1.,high),warm);
    vec3 snow=mix(mix(vec3(.47,.60,.86),vec3(.40,.47,.76),warm),mix(vec3(1.,.985,.95),vec3(1.,.80,.64),warm),sun)*(1.+.14*bend);
    snow=mix(snow,snow*vec3(1.05,1.035,1.01)+.012,run)*(1.+.055*strip)*mix(vec3(1),vec3(.80,.87,.96),bank*.8);
    vec3 rock=mix(vec3(.27,.29,.36),mix(vec3(.63,.59,.55),vec3(.72,.50,.39),warm),sun)*(.8+.4*noise(w.xz*.05));
    c=mix(snow,rock,max(steep*.8,bare*.9));
    c=mix(c,mix(vec3(.25,.28,.37),mix(vec3(.60,.57,.55),vec3(.70,.61,.52),hue)*mix(vec3(1),vec3(1.12,.84,.70),warm),sun)*(1.+.36*clamp(crack,-1.2,1.)),ston);
    c=mix(c,mix(vec3(.40,.42,.47),vec3(.84,.87,.92),smoothstep(.45,.8,noise(w.xz*.21)*.6+noise(w.xz*.9)*.4))*mix(.72,1.,sun),road);
    c=mix(c,mix(vec3(.07,.16,.19),vec3(.26,.40,.28),sun),wood*.92);
    c=mix(c,vec3(.30,.42,.66),max(iso(l.x,20.,0.)*.05,iso(l.x,100.,.2)*.13));
    c=mix(c,c*vec3(.55,.62,.70),wet(w));
    c=mix(c,mix(vec3(.74,.83,.95),vec3(.66,.68,.86),warm),.55*smoothstep(low+450.,low-150.,w.y)*smoothstep(1500.,9000.,d));
  } else {
    // A printed map: paper, soft grey relief, brown contours, pale green wood. No single trees.
    float sh=smoothstep(-.25,.9,dot(n,moon))*(1.-.25*dark);
    c=vec3(.955,.94,.895)*mix(.70,1.05,sh);
    c=mix(c,vec3(.74,.73,.75)*mix(.62,1.02,sh),max(steep*.55,cliff*fine*.6));
    c=mix(c,vec3(1.,.995,.975)*mix(.80,1.04,sh),run*.75); c*=1.-.16*bank; c=mix(c,vec3(.90,.87,.80),road*.8);
    c=mix(c,vec3(.78,.87,.70)*mix(.80,1.03,sh),wood*.85);
    c*=1.-.12*wet(w);
    c=mix(c,vec3(.58,.37,.20),max(iso(l.x,20.,0.)*.26,max(iso(l.x,100.,.2)*.62,iso(l.x,500.,1.3)*.85)));
  }
  // Light of a village on the snow around it: strongest on open snow, little on wood and rock.
  if(look==0&&fine>0.){ float g=texture(glow,(w.xz-inset.xy)/(inset.z*(vec2(textureSize(ground,0))-1.))).r; if(g>.004) c+=vec3(1.,.72,.44)*pow(g,1.4)*mix(.62,1.,smoothstep(700.,3200.,d))*(.10+.95*dot(c,vec3(.3,.55,.15)))*(1.-.6*wood)*fine; }
  // Single crystals flash where they happen to face the light. Each is about a pixel, whatever the distance, and goes out as the camera moves on.
  if(look<2&&d<2600.&&storm.x<=0.){
    float grid=exp2(ceil(log2(max(dot_,.02)*3.))); vec2 u=w.xz/grid,cell_=floor(u); float who=hash(cell_+grid*17.),turn=hash(cell_*1.7+31.);
    float flash=smoothstep(.93,1.,sin(who*60.+dot(v,vec3(turn-.5,who-.5,fract(turn*9.)-.5))*160.))*step(.95,fract(who*37.)),dot2=smoothstep(.5,.12,length(u-cell_-.5));
    c+=vec3(1.,.985,.94)*flash*dot2*smoothstep(.25,.75,lit)*(1.-ston)*(1.-wood)*(1.-road)*(1.-bare)*smoothstep(2600.,900.,d)*(look==1?.55:.42)*fine;
  }
  float far=max(smoothstep(.28,.487,length(w.xz)/side),smoothstep(.9,1.7,d/side)*.8);
  o=vec4(mix(air(c,w,d),beyond(sky(v.y),gl_FragCoord.xy/vec2(textureSize(behind,0))),far),1.);
}`];
// The coarser mountains around the one that is shown (scripts/build-backdrop.ts): one strip of the grid per instance, no buffers. `put`: its scale and place in the frame of the resort.
// It is painted on its own into a picture (`behind`), and whatever fades out at the rim of the resort fades into that picture instead of into the sky.
const BACKDROP = [`
uniform mat4 m; uniform highp sampler2D wide; uniform vec4 put; uniform float n; uniform int every; out vec3 w,nrm; out vec2 b;
float H(ivec2 i){ return texelFetch(wide,clamp(i,ivec2(0),ivec2(int(n)-1)),0).r; }
void main(){ ivec2 i=min(ivec2(gl_VertexID>>1,gl_InstanceID+(gl_VertexID&1))*every,ivec2(int(n)-1)),e=ivec2(every,0); b=(vec2(i)-(n-1.)*.5)*put.w;
  nrm=vec3(H(i-e)-H(i+e),2.*put.w*put.x*float(every),H(i-e.yx)-H(i+e.yx));
  w=vec3(b.x*put.x+put.y,H(i),b.y*put.x+put.z); gl_Position=m*vec4(w,1); }`, `
in vec3 w,nrm; in vec2 b; uniform vec3 eye,moon; uniform vec4 put,ends; uniform float n,low,open; out vec4 o; ${AIR}
float iso(float h,float d,float px){ float f=h/d,k=max(fwidth(f),1e-5); return (1.-smoothstep(px*.5,px*.5+1.,abs(fract(f-.5)-.5)/k))*smoothstep(.42,.16,k); }
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
void main(){
  vec3 nn=normalize(nrm),v=w-eye; float d=length(v); v/=d;
  float lit=max(0.,dot(nn,moon)),tilt=length(nn.xz)/max(nn.y,.05),steep=smoothstep(.85,1.45,tilt);
  // Wood on the slopes below the tree line, more ragged than a line: a guess from height and steepness, as nothing here is mapped, and so only a tint,
  // like the rough ground at the rim of the resort, which shows no wood at all.
  float wood=smoothstep(2050.,1700.,w.y+260.*(noise(w.xz*.0011)-.5))*smoothstep(.16,.34,tilt)*(1.-steep);
  vec3 c;
  if(look==0){
    c=mix(vec3(.040,.058,.100),vec3(.36,.43,.56),pow(lit,1.15)); c=mix(c,mix(vec3(.030,.040,.062),vec3(.17,.19,.24),lit),steep*.8);
    c=mix(c,mix(vec3(.012,.022,.036),vec3(.085,.115,.150),lit),wood*.3); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.88)*.76;
    c=mix(c,vec3(.057,.085,.14),.42*smoothstep(low+450.,low-150.,w.y)*smoothstep(1500.,9000.,d));
  } else if(look==1){
    float rocky=smoothstep(.62,1.25,tilt+.25*(noise(w.xz*.004)-.5)),sun=smoothstep(.10,.62,lit),high=smoothstep(low+150.,low+1100.,w.y),warm=dusk*(1.-storm.x); sun*=mix(1.,mix(.35,1.,high),warm);
    c=mix(mix(vec3(.42,.54,.80),vec3(.37,.43,.70),warm),mix(vec3(1.,.985,.95),vec3(1.,.80,.64),warm),sun);
    c=mix(c,mix(vec3(.27,.29,.36),mix(vec3(.63,.59,.55),vec3(.72,.50,.39),warm),sun),rocky*.8);
    c=mix(c,mix(vec3(.07,.16,.19),vec3(.26,.40,.28),sun),wood*.45);
    c=mix(c,mix(vec3(.74,.83,.95),vec3(.66,.68,.86),warm),.2*smoothstep(low+450.,low-150.,w.y)*smoothstep(1500.,9000.,d));
  } else {
    float sh=smoothstep(-.25,.9,dot(nn,moon));
    c=vec3(.955,.94,.895)*mix(.70,1.05,sh); c=mix(c,vec3(.74,.73,.75)*mix(.62,1.02,sh),steep*.55); c=mix(c,vec3(.78,.87,.70)*mix(.80,1.03,sh),wood*.3);
    c=mix(c,vec3(.58,.37,.20),max(iso(w.y,20.,0.)*.26,max(iso(w.y,100.,.2)*.62,iso(w.y,500.,1.3)*.85)));
  }
  // Below the snow the land is bare, and the sea is the sea. Seen from as high as the camera goes between resorts far apart.
  float bare=smoothstep(1000.,350.,w.y),sea=step(w.y,.5);
  c=mix(c,look==0?mix(vec3(.050,.066,.085),vec3(.028,.046,.085),sea):look==1?mix(vec3(.60,.63,.52)*mix(.72,1.,lit),vec3(.52,.68,.86),sea):mix(vec3(.90,.915,.84)*mix(.9,1.,lit),vec3(.80,.87,.92),sea),max(bare*.85,sea));
  c=air(c*(1.-.3*wet(w)),w,d);
  // Far off it goes: into the sky (ends.z), or out of the picture to show the wider mountains behind it (ends.w). At its own rim it ends.
  float rim=max(abs(b.x),abs(b.y))/((n-1.)*put.w),gone=smoothstep(ends.x,ends.y,d);
  o=vec4(mix(c,sky(v.y),gone*ends.z),(1.-smoothstep(.43,.495,rim))*(1.-gone*ends.w)*open);
}`];
// The finer grid as a mesh, a patch at a time, only near the camera. Each point moves from the coarse surface to its own height as the camera comes closer.
const CLOSER = [`
layout(location=0) in vec2 at; uniform mat4 m; uniform vec3 eye; uniform vec2 corner; uniform vec4 inset; uniform float side,cell; uniform int every; uniform highp sampler2D heights,ground; ${FINER} out vec3 w;
float h(ivec2 q){ return texelFetch(heights,min(q*every,ivec2(${N - 1})),0).r; }
void main(){
  ivec2 size=textureSize(ground,0),q=min(ivec2(corner+at+.5),size-1); vec2 p=inset.xy+vec2(q)*inset.z;
  vec2 u=(p+side*.5)/cell/float(every),b=floor(u),f=u-b; ivec2 i=ivec2(b); float x=h(i+ivec2(1,0)),y=h(i+ivec2(0,1)),z;
  if(f.x+f.y<1.){ float o=h(i); z=o+f.x*(x-o)+f.y*(y-o); } else { float o=h(i+1); z=o+(1.-f.x)*(y-o)+(1.-f.y)*(x-o); }
  float fine=texelFetch(ground,q,0).r; vec2 e=min(vec2(q),vec2(size-1-q))*inset.z;
  w=vec3(p.x,z,p.y); w.y+=(fine-z)*smoothstep(0.,150.,min(e.x,e.y))*fineness(w,eye); gl_Position=m*vec4(w,1); }`, TERRAIN[1]];
const SPLIT = ([vertex, fragment]) => [vertex, `\n#define SPLIT\n${fragment}`];
/** Trees per side of one patch, in points of the finer grid. A patch is drawn or left out as a whole. */
const PATCH = 96;
/** Points per side of one square of the coarse surface. */
const SQUARE = 32;
// One tree: a spire of one or three tiers, each two sides wide, turned towards the camera. Its height is the measured one, at the scale of the mountain.
// `keep`: with distance the later trees of a patch shrink away; the ground below has the colour of the wood.
const TREES = [`
layout(location=0) in vec4 at; layout(location=1) in vec2 tree; layout(location=2) in float gap;
uniform mat4 m; uniform vec3 eye,moon,right,corner,span; uniform float tiers,total,most,gone,side,low,fresh; out vec3 c; ${AIR} ${FINER}
void main(){
  vec3 p=corner+at.xyz*span; p.y+=gap*.0625*fineness(p,eye); float h=tree.x*63.75,d=distance(p,eye),rank=float(gl_InstanceID)/total,keep=min(1.,most/(d*d));
  h*=clamp((keep-rank)*6./max(keep,.01),0.,1.)*smoothstep(gone,gone*.8,d);
  int v=gl_VertexID%6; float tier=float(gl_VertexID/6),from=tier*.27,to=tier+1.<tiers?from+.5:1.,r=h*(.2-.05*tier)+.25*step(.1,h);
  bool tip=v==2||v==5; float x=tip||v==1||v==3?0.:v==0?-1.:1.,near=v==1||v==3?1.:0.;
  vec3 to_=normalize(vec3(eye.x-p.x,0,eye.z-p.z)),n=normalize(right*(v<3?-.8:.8)+to_*.5+vec3(0,.4,0));
  vec3 w=p+vec3(0,h*(tip?to:from)-1.5,0)+(right*x+to_*near)*r;
  float up=(w.y-p.y)/max(h,1.),lit=max(0.,dot(n,moon))*(1.-.7*at.w);
  c=mix(vec3(.022,.040,.066),vec3(.250,.335,.440),lit)*mix(.55,1.25,up)*mix(.85,1.15,tree.y);
  c+=mix(vec3(.10,.125,.165)*smoothstep(.55,1.,up),vec3(.17,.20,.25)*smoothstep(.1,.9,up),fresh)*(1.-.6*at.w);
  if(look==1) c=mix(vec3(.05,.13,.16),vec3(.25,.40,.27),lit)*mix(.6,1.25,up)*mix(.85,1.15,tree.y)+vec3(.5)*smoothstep(.75,1.,up)*fresh; else c*=.76;
  vec3 a=w-eye; c=mix(c,look==1?vec3(.74,.83,.95):vec3(.057,.085,.14),(look==1?.55:.42)*smoothstep(low+450.,low-150.,w.y)*smoothstep(1500.,9000.,d));
  gl_Position=m*vec4(w,1);
  c=air(c*(1.-.3*wet(w)),w,d); c=mix(c,beyond(sky(a.y/d),gl_Position.xy/gl_Position.w*.5+.5),max(smoothstep(.28,.487,length(w.xz)/side),smoothstep(.9,1.7,d/side)*.8));
}`, `
in vec3 c; out vec4 o; void main(){ o=vec4(c,1); }`];
// What a lift is made of, as small boxes at their real size: pylons, stations, and the cabins or chairs that ride the cable.
// kind: 0 steel, 1 cabin, 2 station, 3 chair.
const GEAR = [`
layout(location=0) in vec3 at; layout(location=1) in vec2 along; layout(location=2) in vec3 size; layout(location=3) in float kind;
uniform mat4 m; uniform vec3 eye,moon; uniform float gone; out vec3 c; ${AIR}
void main(){
  int f=gl_VertexID/6,k=gl_VertexID%6,q=k<3?k:k==3?2:k==4?1:3,ax=f/2; float s=float(f%2)*2.-1.; vec2 uv=vec2(q&1,q>>1)*2.-1.;
  vec3 l=vec3(0),n=vec3(0); l[ax]=s; l[(ax+1)%3]=uv.x; l[(ax+2)%3]=uv.y; n[ax]=s;
  float d=distance(at,eye); l*=size*.5*smoothstep(gone,gone*.7,d);
  vec2 across=vec2(-along.y,along.x); vec3 w=at+vec3(along.x*l.x+across.x*l.z,l.y,along.y*l.x+across.y*l.z),nw=vec3(along.x*n.x+across.x*n.z,n.y,along.y*n.x+across.y*n.z);
  float lit=.35+.65*max(0.,dot(nw,moon)),top=step(.5,n.y),ride=step(.5,kind)*step(kind,1.5)+step(2.5,kind);
  vec3 steel=look==1?vec3(.40,.43,.48):look==2?vec3(.36,.33,.30):vec3(.34,.38,.48),body=look==1?vec3(.74,.14,.10):look==2?vec3(.62,.20,.10):vec3(.62,.54,.80),house=look==1?vec3(.42,.31,.24):look==2?vec3(.50,.44,.38):vec3(.26,.28,.36);
  c=(kind<.5?steel:kind<1.5||kind>2.5?body:house)*lit;
  // Snow lies on a station roof by day; by night the windows of a cabin are lit.
  if(kind>1.5&&kind<2.5&&look==1) c=mix(c,vec3(.95,.97,1.)*lit,top);
  if(look==0&&kind>.5&&kind<1.5&&n.y==0.) c+=vec3(1.,.78,.45)*.55*step(abs(l.y),size.y*.28);
  c=air(c,w,d); gl_Position=m*vec4(w,1);
}`, `
in vec3 c; out vec4 o; void main(){ o=vec4(c,1); }`];
const STARS = [`
uniform vec3 right,up,ahead; uniform vec4 lens; out vec3 d;
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,.99999,1); d=ahead+right*(p.x+lens.z)/lens.x+up*(p.y+lens.w)/lens.y; }`, `
in vec3 d; out vec4 o; ${AIR}
float r(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){ vec3 v=normalize(d),g=v*170.,c=floor(g); float s=0.; if(r(c)>.9965) s=smoothstep(.16,.0,length(fract(g)-.5))*r(c+7.); vec4 far=textureLod(behind,gl_FragCoord.xy/vec2(textureSize(behind,0)),0.); o=vec4(mix(sky(v.y)+(look==0?vec3(.75,.82,1.):vec3(0))*s*smoothstep(.03,.25,v.y)*(1.-storm.x),far.rgb,far.a),1); }`];
// Never thinner than `thin` pixels, and as wide as a real piste (`metres`) once that is more. `extra` pixels go around it, for an edge.
const LINE = [`
layout(location=0) in vec3 p; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec3 e;
uniform mat4 m; uniform vec2 px; uniform float thin,metres,extra; out float x,t,end,deep; flat out float wide;
void main(){
  vec4 c=m*vec4(p,1),A=m*vec4(a,1),B=m*vec4(b,1); vec2 q=(B.xy/B.w-A.xy/A.w)*px; q=length(q)>1e-4?normalize(q):vec2(1,0);
  wide=max(thin,metres/max(c.w,1.))+extra; deep=c.w;
  // Half a line's width further at both ends, for the round end.
  c.xy+=(vec2(-q.y,q.x)*e.x+q*e.z)*wide/px*c.w; c.z-=.0012*c.w; gl_Position=c; x=e.x; t=e.y; end=abs(e.z);
}`, `
in float x,t,end,deep; flat in float wide; uniform vec4 col; uniform vec2 cut; uniform float dots,dash,arrows,reach,feather,ticks,time,flow,dir,ink,beads,spark,space; uniform vec3 mist; out vec4 o;
void main(){
  float m=max(fwidth(t),1e-3),off=length(vec2(x,max(end,max(cut.x-t,t-cut.y)/(wide*m))));
  if(off>1.) discard;
  float a=col.a*(1.-smoothstep(1.-max(1.4/wide,feather),1.,off)); vec3 c=col.rgb;
  // The sign for a cable on a printed map: a fine line with short strokes across it.
  if(ticks>0.){ float s=exp2(ceil(log2(m*ticks))),k=abs(fract(t/s)-.5)*s/m,h=abs(x)*wide; a*=max(1.-smoothstep(.6,1.5,k),1.-smoothstep(.8,1.6,h)); }
  // Dots and arrows keep about the same size on the screen: their spacing doubles as the view moves away.
  if(dots>0.){ float s=exp2(ceil(log2(m*dots))); a*=1.-smoothstep(-.6,.6,abs(fract(t/s)-.5)*s/m-s/m*.24); }
  // Long dashes keep one length along the whole line: over a rough glacier the measure above changes from one point to the next and would chop them up.
  if(dash>0.) a*=1.-smoothstep(-.6,.6,(abs(fract(t/dash)-.5)-.26)*dash/m);
  if(arrows>0.){ float s=exp2(ceil(log2(m*arrows))),k=abs(fract((t+abs(x)*wide*m*.7)/s)-.5)*s/m; c=mix(c,c*.18,.75*(1.-smoothstep(.7,1.7,k))*smoothstep(4.5,7.,wide)*(1.-smoothstep(.55,.75,abs(x)))); }
  // An open piste: bright arrowheads run down it, one place further every second, as on the guide line of a racing game.
  // Between them only a faint track is left, and less of it the nearer the view comes, where the snow itself shows the piste.
  // flow: how strongly it is lit. dir: which way is down.
  if(flow>0.){
    // The further in, the further apart: from near the snow itself shows the piste, and a few arrowheads are enough to tell which way is down.
    // Their spacing stays about the same on the screen. It can only double or halve, so every second arrowhead fades in or out as the view moves, and none appears at once.
    // Arrowheads stand a fixed distance apart on the ground (space, a power of two in metres, about 20 px in the whole view), so coming nearer never puts more of them into the picture.
    // Only from further away than the whole view, and at the far end of it, do they go by the screen instead: there the spacing doubles, and every second one fades out first.
    float lg=log2(m*19.5),far_=exp2(floor(lg)),s=max(far_,space),at=(t*dir-(1.-abs(x))*wide*m*1.1)/s-time*space/s,q=fract(at),d=q*s/m,len=min(max(wide*2.6,7.),.56*s/m),v=smoothstep(0.,.12*len+.5,d)*(1.-smoothstep(.84*len,len,d));
    if(far_>=space)v*=mix(1.,1.-smoothstep(.1,.9,lg-floor(lg)),mod(floor(at),2.));
    v*=1.-.4*smoothstep(24.,60.,wide);
    // On dark ground the arrowheads are light; on snow and paper light would be lost, so there they are the deeper tone and the track is fuller.
    c=mix(c,ink>0.?c*.5:mix(c,vec3(1.,.98,.92),.82),min(1.,v*smoothstep(.5,.95,q)*(ink>0.?.9:.7)*flow)); a*=mix((ink>0.?mix(.85,.6,min(flow,1.)):mix(.62,.26,min(flow,1.)))*(1.-.6*smoothstep(12.,36.,wide)),1.,v);
  }
  // beads: metres from one to the next, the same along the whole line, so that they stay round.
  // A lift: beads of light climb its cable, round where a piste has arrowheads, so that up and down are told apart at a glance.
  if(beads>0.){ float s=beads,q=fract(-t*dir/s-time)-.5; a*=1.-smoothstep(.55,1.,length(vec2(q*s/(m*wide),x))); }
  // Snow thrown up along the chosen piste: specks that run down a little faster than the arrowheads, drift outwards and die away.
  if(spark>0.){
    float s=exp2(ceil(log2(m*10.))),v=t*dir/s-time*1.5,n=floor(v),h=fract(sin(n*12.9898)*43758.5453),g=fract(sin(n*78.233)*12543.21),life=fract(time*.75+h);
    vec2 d=vec2((fract(v)-.5)*s/m,(x-(g*2.-1.)*(.3+.6*life))*wide); float size=(.8+1.2*h)*spark;
    a=col.a*(1.-smoothstep(size*.35,size,length(d)))*sin(life*3.14159)*step(.35,g+h*.5)*(1.-smoothstep(.8,1.,off));
  }
  // Lines far behind what is looked at fade into the air, like the mountain under them.
  float k=smoothstep(reach*1.05,reach*2.3,deep); c=mix(c,mix(mist,c,.45),k); a*=1.-.3*k;
  o=vec4(c,a);
}`];
// Round spots along a line, combined by taking the brightest: bends do not add up to bright knots.
const GLOW = [`
layout(location=0) in vec3 p; layout(location=3) in vec2 e; uniform mat4 m; uniform float size,from,to;
void main(){ gl_Position=m*vec4(p,1); gl_Position.z-=.004*gl_Position.w; gl_PointSize=size; if(e.y<from||e.y>to||e.x>0.) gl_Position=vec4(2,2,2,1); }`, `
uniform vec3 col; out vec4 o; void main(){ o=vec4(col*pow(1.-min(1.,length(gl_PointCoord-.5)*2.),2.),1); }`];
/** A station: a small disc with a dark edge. */
const DOT = [GLOW[0], `
uniform vec3 col; uniform float size,alpha; out vec4 o;
void main(){ float r=length(gl_PointCoord-.5)*size,R=size*.5; o=vec4(mix(col,vec3(.027,.043,.078),smoothstep(R*.62-.6,R*.62+.6,r)),alpha*(1.-smoothstep(R-1.2,R,r))); }`];

/**
 * onPick(id): a piste, lift or entrance was clicked; null for a place with nothing there. panels: elements over the picture that names must keep clear of.
 * lens: an element over the canvas and under the names; its --close goes from 0 far away to 1 close up.
 * sheet: an element for the heights of the printed map, below the veil behind the panels, so that they pale with the mountain.
 * Throws when the browser has no WebGL 2.
 */
export function createMountain(canvas, tags, onPick, panels = [], lens = null, sheet = null) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) throw new Error('WebGL 2 is not available');
  const still = matchMedia('(prefers-reduced-motion: reduce)'), handy = matchMedia(PHONE), phone = () => handy.matches, tall = () => innerWidth < 1100 && innerHeight > innerWidth;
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
    if (u.behind) { gl.useProgram(p); gl.uniform1i(u.behind, 7); }
    return { p, u };
  };
  let detail = null, ready = null, gentle = false, low = 0, slow = false, late = 0, last = 0, resting = 0, tries = 0;
  // What falls, and the last camera it was drawn with. `few`: the share of it this computer can keep up with.
  // present: how much of the resort is there, 1, or less while it goes into the mountains around it or comes out of them. lightFrom: where the light comes from while that changes.
  // around: the valley that the resort shares with others, if it does; afar: all the mountains that the resorts stand in, much coarser.
  let around = null, afar = null, behind = null, wanted = '', present = 1, fade = null, lightFrom = null;
  // parted: how far the mist around the resort has parted to show those mountains. 0 while the camera rests in a resort, where they would only look coarse; 1 on a journey.
  let parted = 0, part = null;
  const backs = new Map();
  let sky = null, falling = null, dirty = false, visible = true, few = 1, pace = 0, aired = 0;
  let follow = null;
  let P, buffers = [], relief = null, terrain = null, view = null, camera = null, flight = null, frame = 0, eye = null;
  let runs = new Map(), lifts = new Map(), style = { runs: new Map(), lifts: new Map(), names: [], route: null }, chosen = { ids: [], warn: false, at: 0 };
  let dress = 0, scene = null, mask = null, tiles = null, known_ = null, gear = null, near = false, moving = false, calm = true, clock = 0, timed = false, before = null, kept = false, air_ = null, lamps = null, lit = null, shone = null, gusts = 0, evening = null, dusk = 0, blows = heading(null), loose = {};
  let surface, lines, squares = [], signs = [], pointed = null, heights = null, ground_ = null, dark = null, coarse = 1, patches = [], places = [], held = new Map(), blocked = [], stood = '', close = [], resting_ = 0, figured = null, figuring = null, stated = new Map();
  const start = () => { P = { terrain: program(TERRAIN), split: program(SPLIT(TERRAIN)), closer: program(SPLIT(CLOSER)), stars: program(STARS), backdrop: program(BACKDROP), trees: program(TREES), gear: program(GEAR), line: program(LINE), glow: program(GLOW), dot: program(DOT) }; falling = null; before = null; air_ = createAir(gl, program); loose = {}; behind = null; if (around) around.heights = null; if (afar) afar.heights = null; };
  start();

  function upload(target, data) { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); }
  function texture(w, h, pairs) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, w, h, 0, gl.RG, gl.FLOAT, pairs);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return t;
  }
  /** Where the light comes from: the left of the first view, so every resort shows its shape. It stays put when the camera turns. */
  const moonlight = (from = lightFrom ?? view.from) => { const a = (from - 74) * RAD; return unit([Math.sin(a) * 0.766, 0.5, -Math.cos(a) * 0.766]); };
  /** Metres that each point lies below the edge of the shadow behind a ridge, 0 in the light. Every point looks at the one before it, going away from the moon. */
  function shadows(relief, from) {
    const { h, step } = relief, m = moonlight(from), top = Math.max(Math.abs(m[0]), Math.abs(m[2])), dx = m[0] / top, dz = m[2] / top, drop = (Math.hypot(dx, dz) * step * m[1]) / Math.hypot(m[0], m[2]);
    const edge = new Float32Array(N * N), out = new Float32Array(N * N), rows = Math.abs(m[2]) >= Math.abs(m[0]), ahead = Math.sign(rows ? dz : dx), side = rows ? dx : dz;
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const j = ahead > 0 ? N - 1 - k : k, o = rows ? j * N + i : i * N + j, u = i + side, a = Math.floor(u), t = u - a;
      let e = -Infinity;
      if (k && a >= 0 && a < N - 1) { const p = rows ? (j + ahead) * N + a : a * N + j + ahead, n = p + (rows ? 1 : N); e = edge[p] * (1 - t) + edge[n] * t - drop; }
      edge[o] = Math.max(h[o], e); out[o] = edge[o] - h[o];
    }
    return out;
  }
  /** Height of the surface as it is drawn, which is coarser than the measured ground. */
  function drawn(x, z) {
    const { h, step, side } = relief, n = Math.floor((N - 1) / coarse), u = clamp((x + side / 2) / step / coarse, 0, n - 0.001), v = clamp((z + side / 2) / step / coarse, 0, n - 0.001), i = u | 0, j = v | 0, a = u - i, b = v - j;
    const at = (q, w) => h[(j + w) * coarse * N + (i + q) * coarse], p = at(1, 0), q = at(0, 1);
    if (a + b < 1) { const o = at(0, 0); return o + a * (p - o) + b * (q - o); }
    const o = at(1, 1); return o + (1 - a) * (q - o) + (1 - b) * (p - o);
  }
  /** The finer height of the ground, between its points. */
  function fine(x, z) {
    const { cell, w, h, pairs } = detail, u = clamp((x - detail.x) / cell, 0, w - 1.001), v = clamp((z - detail.z) / cell, 0, h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, p = 2 * (j * w + i), q = p + 2 * w;
    return (pairs[p] * (1 - a) + pairs[p + 2] * a) * (1 - b) + (pairs[q] * (1 - a) + pairs[q + 2] * a) * b;
  }
  /** How far it lies above the surface drawn from afar; nothing at the edge of the finer grid. */
  function gap(x, z) {
    const e = Math.min(x - detail.x, z - detail.z, detail.x + (detail.w - 1) * detail.cell - x, detail.z + (detail.h - 1) * detail.cell - z), t = clamp(e / 150, 0, 1);
    return t && (fine(x, z) - drawn(x, z)) * t * t * (3 - 2 * t);
  }
  /** Marks what was measured on top of a house as a house, so that no trees grow there: below 0 in the finer grid. */
  function clearHouses(houses, on = detail, first = 0, last = houses.length) {
    const { x, z, cell, w, h, pairs } = on;
    for (let k = first; k < Math.min(last, houses.length); k++) {
      const [, , ...flat] = houses[k];
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < flat.length; i += 2) { a = Math.min(a, flat[i]); c = Math.max(c, flat[i]); b = Math.min(b, flat[i + 1]); d = Math.max(d, flat[i + 1]); }
      const more = cell * 0.8, near = (px, pz) => { let on = false; for (let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2) { const [p, q, r, s] = [flat[i], flat[i + 1], flat[j], flat[j + 1]], l = (r - p) ** 2 + (s - q) ** 2 || 1, t = clamp(((px - p) * (r - p) + (pz - q) * (s - q)) / l, 0, 1); if (Math.hypot(px - p - t * (r - p), pz - q - t * (s - q)) < more) return true; if (q > pz !== s > pz && px < ((r - p) * (pz - q)) / (s - q) + p) on = !on; } return on; };
      for (let j = Math.max(0, Math.ceil((b - more - z) / cell)); j <= Math.min(h - 1, (d + more - z) / cell); j++) for (let i = Math.max(0, Math.ceil((a - more - x) / cell)); i <= Math.min(w - 1, (c + more - x) / cell); i++) { const o = 2 * (j * w + i) + 1; if (pairs[o] > 0 && near(x + i * cell, z + j * cell)) pairs[o] = -pairs[o]; }
    }
  }
  /** Trees where the canopy was measured, with the measured height, a few patches at a time so that the picture keeps moving. The tops come first in each patch, so they are the ones left from afar. */
  function plant() {
    for (const p of patches) { gl.deleteVertexArray(p.vao); gl.deleteBuffer(p.buffer); }
    patches = [];
    if (!detail) return;
    const mine = patches, jobs = [], { x, z, cell, w, h, pairs } = detail, size = PATCH * cell;
    let seed = 1; const chance = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    const high = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : pairs[2 * (j * w + i) + 1]);
    for (let b = 0; b < h; b += PATCH) for (let a = 0; a < w; a += PATCH) jobs.push([a, b]);
    const patch = ([a, b]) => {
      const found = [];
      for (let j = b; j < Math.min(h, b + PATCH); j++) for (let i = a; i < Math.min(w, a + PATCH); i++) {
        const t = pairs[2 * (j * w + i) + 1];
        if (t < 3) continue;
        const top = t >= high(i - 1, j) && t > high(i + 1, j) && t >= high(i, j - 1) && t > high(i, j + 1);
        // A crown is about a third as wide as the tree is high.
        for (let k = Math.floor(Math.min(3, (cell / (0.4 * t + 1.5)) ** 2) + chance()) || +top; k > 0; k--) {
          const px = x + (i + chance() - 0.5) * cell, pz = z + (j + chance() - 0.5) * cell;
          found.push({ px, pz, y: drawn(px, pz), t: t * (0.8 + 0.25 * chance()), tint: chance(), order: chance() * (top ? 0.5 : 1) });
        }
      }
      if (!found.length) return;
      found.sort((p, q) => p.order - q.order);
      let y0 = Infinity, y1 = -Infinity; for (const { y } of found) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const corner = [x + (a - 0.5) * cell, y0, z + (b - 0.5) * cell], span = [size, Math.max(1, y1 - y0), size], data = new Uint16Array(found.length * 6), { step, side } = relief;
      found.forEach(({ px, pz, y, t, tint }, k) => {
        const o = Math.round((pz + side / 2) / step) * N + Math.round((px + side / 2) / step);
        data.set([(px - corner[0]) / span[0], (y - y0) / span[1], (pz - corner[2]) / span[2], clamp((dark[o] - t) / 20, 0, 1)].map((v) => Math.round(clamp(v, 0, 1) * 65535)), k * 6);
        data[k * 6 + 4] = Math.round(Math.min(255, t * 4)) | (Math.round(tint * 255) << 8); data[k * 6 + 5] = Math.round(clamp(gap(px, pz), -2000, 2000) * 16);
      });
      const vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 12, 0); gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, true, 12, 8); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.SHORT, false, 12, 10); gl.vertexAttribDivisor(2, 1);
      patches.push({ vao, buffer, corner, span, count: found.length, middle: corner.map((v, i) => v + span[i] / 2), radius: Math.hypot(...span) / 2 + 30 });
    };
    const some = () => {
      if (patches !== mine || gl.isContextLost()) return;
      for (const end = performance.now() + 6; jobs.length && performance.now() < end;) patch(jobs.pop());
      gl.bindVertexArray(null);
      if (jobs.length) setTimeout(some, 10); else kick();
    };
    some();
  }
  /** How near something round is, or Infinity when it is not in the picture. */
  function seen(middle, r) {
    const { x, y, z, lens: [fx, fy, ox, oy] } = eye, v = sub(middle, eye.at), d = -dot(v, z);
    return d < -r || Math.abs(fx * dot(v, x) - ox * d) > d + r * (fx + 1.1) || Math.abs(fy * dot(v, y) - oy * d) > d + r * (fy + 1.1) ? Infinity : Math.max(1, Math.hypot(...v) - r);
  }
  /** Up to this distance from the camera the ground is drawn with its finer heights; 0 while everything is further away, and on computers that would stutter. */
  const closeup = () => { const most = phone() ? 2000 : 3000; return detail && !slow && camera.far < most * 1.25 ? Math.min(most, 700 + camera.far * 1.2) : 0; };
  /** True where the finer mesh alone is seen, so that the coarse surface below it need not be drawn. */
  const covered = ({ middle: [x, y, z], radius: r }, near) => near > 0 && Math.hypot(x - eye.at[0], y - eye.at[1], z - eye.at[2]) + r < near * 0.88 && Math.min(x - detail.x, z - detail.z, detail.x + (detail.w - 1) * detail.cell - x, detail.z + (detail.h - 1) * detail.cell - z) > r + 150;
  /** At most this many trees in one picture. */
  const most = () => (phone() ? 25_000 : 80_000) / (slow ? 3 : 1);
  function wood(storm) {
    const { x, lens: [, fy] } = eye, found = [];
    // Trees thin out with the square of the distance, as the ground they stand on gets smaller. All of them where a tall one is 6 pixels high, none below 3.
    const pixel = 2 / (fy * canvas.clientHeight * Math.min(2, devicePixelRatio || 1)), tall_ = 15 / pixel, gone = tall_ / 3;
    for (const p of patches) {
      const near = seen(p.middle, p.radius);
      if (near <= gone) found.push({ p, near });
    }
    if (!found.length) return;
    const share = (all, near) => Math.min(1, all / near ** 2), limit = most();
    let all = (tall_ / 6) ** 2;
    for (let i = 0; i < 12; i++) { let n = 0; for (const { p, near } of found) n += p.count * share(all, near); if (n <= limit) break; all *= Math.max(0.5, limit / n); }
    const { u } = P.trees;
    gl.useProgram(P.trees.p); gl.uniform1i(u.look, dress); gl.uniform1f(u.closeup, closeup()); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.moon, ...moonlight()); gl.uniform3f(u.right, ...x); gl.uniform1f(u.most, all); gl.uniform1f(u.gone, gone); gl.uniform1f(u.side, relief.side); gl.uniform1f(u.low, low); gl.uniform1f(u.fresh, +!!style.snow?.fresh); gl.uniform4f(u.storm, ...storm); gl.uniform1f(u.dusk, dusk);
    for (const { p, near } of found.sort((a, b) => a.near - b.near)) {
      const tiers = tall_ / near > 24 ? 3 : 1;
      gl.uniform3f(u.corner, ...p.corner); gl.uniform3f(u.span, ...p.span); gl.uniform1f(u.total, p.count); gl.uniform1f(u.tiers, tiers);
      gl.bindVertexArray(p.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * tiers, Math.ceil(p.count * share(all, near)));
    }
  }
  /** Where the mountain is known in heavy snow: a small picture, white along the open pistes and lifts, or all of them while none is open. */
  function known() {
    if (known_?.style === style && known_.relief === relief) return known_.picture;
    const size = 256, step = relief.side / size, reach = 700, out = new Uint8Array(size * size), open = [...[...runs].filter(([id]) => (style.runs.get(id)?.look ?? 'closed') !== 'closed'), ...[...lifts].filter(([id]) => style.lifts.get(id))].map(([, o]) => o);
    for (const { path } of open.length ? open : [...runs.values()]) for (let i = 0; i < path.length; i += 5) {
      const u = (path[i][0] / relief.side + 0.5) * size - 0.5, v = (path[i][2] / relief.side + 0.5) * size - 0.5, r = reach / step;
      for (let b = Math.max(0, Math.ceil(v - r)); b <= Math.min(size - 1, v + r); b++) for (let a = Math.max(0, Math.ceil(u - r)); a <= Math.min(size - 1, u + r); a++) { const k = 255 * (1 - Math.hypot(a - u, b - v) / r), o = b * size + a; if (k > out[o]) out[o] = k; }
    }
    gl.deleteTexture(known_?.picture ?? null);
    const picture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, picture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, out); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    known_ = { style, relief, picture }; return picture;
  }
  /** What lies and stands on the ground, and the patches of its finer mesh. */
  function layOut() {
    scene?.free(); scene = null; gl.deleteTexture(mask); mask = null;
    for (const o of tiles?.held ?? []) gl.deleteBuffer(o);
    if (tiles) gl.deleteVertexArray(tiles.vao);
    tiles = null;
    if (!detail) return;
    const { w, h, x, z, cell, pairs } = detail;
    if (detail.scene) {
      mask = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, mask); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, detail.scene.mask); gl.generateMipmap(gl.TEXTURE_2D);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      scene = createScene(gl, program, detail.scene, { fine, gap });
    }
    // A phone takes every second point where they are close together.
    const skip = phone() && cell < 6 ? 2 : 1, n = PATCH / skip, points = new Float32Array((n + 1) ** 2 * 2), corners = new Uint16Array(n * n * 6), list = [];
    for (let j = 0, o = 0; j <= n; j++) for (let i = 0; i <= n; i++) { points[o++] = i * skip; points[o++] = j * skip; }
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; for (const v of [a, b, a + 1, a + 1, b, b + 1]) corners[o++] = v; }
    for (let j = 0; j < h - 1; j += PATCH) for (let i = 0; i < w - 1; i += PATCH) {
      let low_ = Infinity, high = -Infinity; for (let b = j; b < Math.min(h, j + PATCH + 1); b += 4) for (let a = i; a < Math.min(w, i + PATCH + 1); a += 4) { const v = pairs[2 * (b * w + a)]; low_ = Math.min(low_, v); high = Math.max(high, v); }
      list.push({ corner: [i, j], middle: [x + (i + PATCH / 2) * cell, (low_ + high) / 2, z + (j + PATCH / 2) * cell], radius: Math.hypot(PATCH * cell * 0.71, (high - low_) / 2) + 30 });
    }
    const vao = gl.createVertexArray(), held_ = [gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, held_[0]); gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, held_[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW); gl.bindVertexArray(null);
    tiles = { vao, held: held_, list, count: corners.length };
  }
  /** The corners of the finer ground: west, north, east and south. Where a resort has none, everything counts as inside. */
  const inset = () => (detail ? [detail.x, detail.z, detail.x + (detail.w - 1) * detail.cell, detail.z + (detail.h - 1) * detail.cell] : [-1e6, -1e6, 1e6, 1e6]);
  /** Where the wind finds loose snow: off the ridges that lie across it, and over open slopes. Without wind it is not looked for. */
  function loosen() {
    const from = `${blows}`; if (!gusts || !relief || (loose.relief === relief && loose.detail === detail && loose.from === from)) return;
    loose = { relief, detail, from };
    air_.ridges(detail ? crests(relief.h, N, relief.step, 500, blows, inset()).map(([x, y, z, sharp]) => [x, y + Math.max(0, gap(x, z)), z, sharp]) : [], 16);
    air_.drifts(detail ? slopes(relief.h, N, relief.step, 700, inset(), (x, z) => { const i = Math.round((x - detail.x) / detail.cell), j = Math.round((z - detail.z) / detail.cell); return Math.abs(detail.pairs[2 * (j * detail.w + i) + 1] ?? 0) < 1; }) : [], 6);
  }
  /** Puts the finer grid on the graphics card, or an empty one while there is none. */
  function refine() {
    layOut(); furnish(); plant(); lamps = null; loosen();
    gl.deleteTexture(ground_); ground_ = detail ? texture(detail.w, detail.h, detail.pairs) : texture(1, 1, new Float32Array(2));
    if (!detail) return;
    // Smaller copies, each point the mean of four: seen from afar the fine one would flicker.
    detail.halves ??= [...halves(detail)];
    for (const [level, a, b, half] of detail.halves) gl.texImage2D(gl.TEXTURE_2D, level, gl.RG32F, a, b, 0, gl.RG, gl.FLOAT, half);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
    return raise();
  }
  /** The smaller copies of the finer grid, one after the other: [level, width, height, numbers]. */
  function* halves({ w, h, pairs }) {
    for (let level = 1; level < 5; level++) {
      const a = w >> 1, b = h >> 1, half = new Float32Array(a * b * 2);
      for (let j = 0, o = 0; j < b; j++) for (let i = 0; i < a; i++) for (let c = 0; c < 2; c++, o++) { const p = (2 * j * w + 2 * i) * 2 + c, q = p + 2 * w; half[o] = (pairs[p] + pairs[p + 2] + pairs[q] + pairs[q + 2]) / 4; }
      yield [level, a, b, half];
      [w, h, pairs] = [a, b, half];
    }
  }
  /**
   * Has the houses and roads built: a little with each picture on a journey, when the camera must not be held, and in larger pieces behind a cover.
   * Resolves when they all stand; the lamps and lit windows follow then.
   */
  async function raise() {
    const mine = scene; if (!mine) return;
    let had = 0;
    let was = performance.now() - 16;
    while (!mine.more(gentle ? share_(was) : 30)) {
      was = performance.now();
      if (mine.built !== had) { had = mine.built; kept = false; kick(); }
      await (gentle ? breath() : new Promise((done) => setTimeout(done)));
      if (scene !== mine) return;
    }
    lamps = null; kept = false; kick();
  }
  /** A point on a lift's cable, `d` metres from its first station, and the way the cable runs there. */
  const onCable = (o, d) => { const n = o.path.length - 1, u = clamp(d / o.span, 0, 1) * n, i = Math.min(n - 1, u | 0), t = u - i, a = o.path[i], b = o.path[i + 1], q = unit([b[0] - a[0], 0, b[2] - a[2]]); return { at: a.map((v, k) => v + (b[k] - v) * t), along: [q[0], q[2]] }; };
  /** Pylons and stations stand still and are sent once; what rides the cable gets a buffer of its own, filled again for every picture. */
  function furnish() {
    const all = terrain.lifts.map((l) => ({ id: l.id, pylons: l.pylons, o: lifts.get(l.id), ride: l.type === 'railway' ? 'train' : l.type === 'cable_car' ? 'jig' : /gondola|cable|funicular/.test(l.type ?? '') ? 'cabin' : /chair/.test(l.type ?? '') ? 'chair' : 'drag' })).filter(({ o }) => o);
    if (gear) { for (const g of [gear.fixed, gear.riding]) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.buffer); } }
    const fixed = [], ground = (x, z) => relief.ground(x, z) + (detail ? gap(x, z) : 0), box = (list, at, along, size, kind) => list.push(...at, ...along, ...size, kind);
    for (const { o, pylons, ride } of all) {
      // A railway runs on the ground, and its stations are houses of the map.
      if (ride === 'train') { o.span = o.length; continue; }
      o.span = Math.hypot(o.path.at(-1)[0] - o.path[0][0], o.path.at(-1)[2] - o.path[0][2]) || 1;
      for (const d of [0, o.span]) { const { at, along } = onCable(o, d), y = ground(at[0], at[2]); box(fixed, [at[0], y + 2.5, at[2]], along, [11, 5, 8], 2); }
      // Pylons stand where the map has them; where it has none, one about every 150 m.
      // A cable car crosses whole valleys without one, so there none is made up.
      const posts = ride === 'jig' ? 0 : Math.floor(o.span / 150), first = o.path[0], run = unit([o.path.at(-1)[0] - first[0], 0, o.path.at(-1)[2] - first[2]]);
      const along_ = pylons?.length ? pylons.map((p) => { const [x, z] = relief.place(p); return (x - first[0]) * run[0] + (z - first[2]) * run[2]; }) : Array.from({ length: posts }, (_, i) => ((i + 0.5) / posts) * o.span);
      for (const d of along_) {
        if (d < 6 || d > o.span - 6) continue;
        const { at, along } = onCable(o, d), y = ground(at[0], at[2]), tall = at[1] - y + 1;
        if (tall < 4) continue;
        box(fixed, [at[0], y + tall / 2, at[2]], along, [0.8, tall, 0.8], 0); box(fixed, [at[0], at[1] + 0.8, at[2]], along, [0.6, 0.5, 6.4], 0);
      }
    }
    const set = (data, usage) => {
      const vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      [[0, 3, 0], [1, 2, 12], [2, 3, 20], [3, 1, 32]].forEach(([at, size, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 36, from); gl.vertexAttribDivisor(at, 1); });
      return { vao, buffer, count: data.length / 9 };
    };
    gear = { all, fixed: set(new Float32Array(fixed), gl.STATIC_DRAW), riding: set(new Float32Array(9), gl.DYNAMIC_DRAW) };
  }
  /** Cabins go up on the right of the cable and come down on the left, at the pace of a real lift. A lift that is closed stands still. */
  function ride(seconds) {
    const data = [];
    for (const { id, o, ride } of gear.all) {
      const goes = style.lifts.get(id), shuttle = (pace, wait) => { const way = o.span / pace, t = goes ? (seconds % (2 * (way + wait))) : 0; return t < way ? t / way : t < way + wait ? 1 : t < 2 * way + wait ? 1 - (t - way - wait) / way : 0; };
      // Two large cabins, one going up while the other comes down.
      if (ride === 'jig') {
        const at_ = 10 + (o.span - 20) * shuttle(10, 20);
        for (const side of [1, -1]) { const { at, along } = onCable(o, side > 0 ? at_ : o.span - at_), x = at[0] - along[1] * 4 * side, z = at[2] + along[0] * 4 * side; data.push(x, at[1] - 2.5, z, ...along, 0.3, 5, 0.3, 0, x, at[1] - 6.2, z, ...along, 5.5, 3.2, 3.4, 1); }
        continue;
      }
      // One short train; its carriages follow the bends.
      if (ride === 'train') {
        const from = 45 + (o.span - 60) * shuttle(6, 30);
        for (const back of [0, 15, 30]) { const { at, along } = onCable(o, from - back); data.push(at[0], relief.ground(at[0], at[2]) + (detail ? gap(at[0], at[2]) : 0) + 2.1, at[2], ...along, 13.5, 3.2, 2.6, 1); }
        continue;
      }
      const apart = ride === 'cabin' ? 70 : ride === 'chair' ? 45 : 30, pace = ride === 'cabin' ? 5 : ride === 'chair' ? 3.5 : 3, moved = style.lifts.get(id) ? (seconds * pace) % apart : 0, rises = o.path.at(-1)[1] > o.path[0][1];
      for (const side of [1, -1]) for (let d = moved; d < o.span - 8; d += apart) {
        if (d < 8) continue;
        const { at, along } = onCable(o, (side > 0) === rises ? d : o.span - d), x = at[0] - along[1] * 2.6 * side, z = at[2] + along[0] * 2.6 * side;
        if (ride === 'cabin') { data.push(x, at[1] - 1.5, z, ...along, 0.18, 2.6, 0.18, 0, x, at[1] - 3.9, z, ...along, 2.6, 2.4, 2.2, 1); }
        else if (ride === 'chair') { data.push(x, at[1] - 1.6, z, ...along, 0.16, 3, 0.16, 0, x, at[1] - 3.3, z, ...along, 0.9, 0.9, 3.2, 3); }
        else if (side > 0) data.push(x, at[1] - 2, z, ...along, 0.14, 4, 0.14, 0, x, at[1] - 4, z, ...along, 0.14, 0.14, 1.3, 0);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gear.riding.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW); gear.riding.count = data.length / 9;
  }
  /** Drawn only from near enough to tell a cabin from a speck. */
  function machinery(storm) {
    const { u } = P.gear, pixel = 2 / (eye.lens[1] * canvas.clientHeight), gone = 2.5 / (0.6 * pixel);
    near = !!gear && camera.far < gone;
    if (!near) return;
    ride(window.__clock ?? (still.matches ? 0 : performance.now() / 1000));
    gl.useProgram(P.gear.p); gl.uniform1i(u.look, dress); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.moon, ...moonlight()); gl.uniform1f(u.gone, gone * 1.6); gl.uniform4f(u.storm, ...storm); gl.uniform1f(u.dusk, dusk);
    for (const g of [gear.fixed, gear.riding]) { gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, g.count); }
  }
  let grid = null;
  /**
   * Everything build() needs worked out for a resort, without touching what is on the screen: its points, shadows, pistes and lifts.
   * In steps, so that it can be done ahead of a journey, a little with each picture: done in one go it held the picture for a tenth of a second and more.
   */
  function* shape(relief, terrain, from) {
    const wild = terrain.routes ?? [], ways = [...terrain.pistes, ...wild];
    const { h, step, side, ground, place } = relief, skip = phone() ? 2 : 1, n = Math.floor((N - 1) / skip) + 1, points = new Float32Array(n * n * 3), fresh = grid?.n !== n, corners = fresh ? new Uint32Array((n - 1) ** 2 * 6) : null;
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i * skip, b = j * skip, k = b * N + a;
      points[o++] = a * step - side / 2; points[o++] = h[k]; points[o++] = b * step - side / 2;
    }
    yield;
    // In squares, so that those outside the picture can be left out.
    const squares = [];
    for (let b = 0, o = 0; b < n - 1; b += SQUARE) for (let a = 0; a < n - 1; a += SQUARE) {
      const first = o, i1 = Math.min(n - 1, a + SQUARE), j1 = Math.min(n - 1, b + SQUARE); let y0 = Infinity, y1 = -Infinity;
      for (let j = b; j < j1; j++) for (let i = a; i < i1; i++) { const k = j * n + i, y = points[3 * k + 1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (fresh) { corners[o] = k; corners[o + 1] = k + n; corners[o + 2] = k + 1; corners[o + 3] = k + 1; corners[o + 4] = k + n; corners[o + 5] = k + n + 1; } o += 6; }
      const wide = SQUARE * skip * step; squares.push({ first: first * 4, count: o - first, middle: [a * skip * step - side / 2 + wide / 2, (y0 + y1) / 2, b * skip * step - side / 2 + wide / 2], radius: Math.hypot(wide * 0.71, (y1 - y0) / 2 + 40) });
    }
    yield;
    const both = new Float32Array(N * N * 2), dark = shadows(relief, from);
    yield;
    for (let i = 0; i < N * N; i++) { both[2 * i] = h[i]; both[2 * i + 1] = dark[i]; }
    let low = Infinity; for (const o of [...terrain.pistes, ...terrain.lifts, ...wild]) for (const p of [o.line[0], o.line.at(-1)]) low = Math.min(low, ground(...place(p)));
    yield;
    const data = [];
    /** The line on the ground in metres, a point about every 14. */
    const trace = (line, lift) => {
      const c = line.map(place), at = [0];
      for (let i = 1; i < c.length; i++) at.push(at[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
      const total = at.at(-1), count = Math.max(2, Math.ceil(total / 14)), flat = [];
      for (let q = 0, i = 1; q <= count; q++) {
        const d = (total * q) / count;
        while (i < c.length - 1 && at[i] < d) i++;
        const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), x = c[i - 1][0] + (c[i][0] - c[i - 1][0]) * t, z = c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t;
        flat.push([x, z]);
      }
      // The map draws bends as corners; people ride curves. Both ends stay where they are.
      if (!lift) for (let k = 0; k < 6; k++) { let last = flat[0]; for (let i = 1; i < count; i++) { const now = flat[i]; flat[i] = [0, 1].map((a) => (last[a] + 2 * now[a] + flat[i + 1][a]) / 4); last = now; } }
      return { flat, total };
    };
    const add = ({ flat, total }, length, lift) => {
      const path = [], count = flat.length - 1;
      for (const [x, z] of flat) path.push([x, ground(x, z) + 5, z]);
      if (lift) { const a = path[0][1], b = path.at(-1)[1]; path.forEach((p, i) => { p[1] = Math.max(p[1] + 6, a + ((b - a) * i) / count); }); }
      const first = data.length / 12, put = (i, end) => { for (const s of [-1, 1]) data.push(...path[i], ...path[Math.max(0, i - 1)], ...path[Math.min(count, i + 1)], s, (i / count) * (length ?? total), end); };
      put(0, -1); path.forEach((_, i) => put(i, 0)); put(count, 1);
      return { first, count: data.length / 12 - first, path, length: length ?? total };
    };
    const traces = [], stations = terrain.lifts.flatMap((l) => [l.line[0], l.line.at(-1)].map(place));
    for (const r of ways) { traces.push(trace(r.line)); if (traces.length % 24 === 0) yield; }
    for (const o of traces) { o.box = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, z] of o.flat) { o.box[0] = Math.min(o.box[0], x); o.box[1] = Math.min(o.box[1], z); o.box[2] = Math.max(o.box[2], x); o.box[3] = Math.max(o.box[3], z); } }
    let turn_ = 0;
    for (const { flat } of traces) { for (const back of [false, true]) {
      // Rounding a bend moves a piste away from the ones that start or end on it: those follow, so junctions stay closed.
      const at = (i) => flat[back ? flat.length - 1 - i : i], [x, z] = at(0);
      let best = JOIN, to = null;
      // Thousands of ends against thousands of pieces: only pistes whose box comes near are looked at, and nothing is made on the way, or putting a resort in place would hold the picture for half a second.
      for (const o of traces) if (o.flat !== flat && x > o.box[0] - JOIN && x < o.box[2] + JOIN && z > o.box[1] - JOIN && z < o.box[3] + JOIN) for (let i = 1, f = o.flat; i < f.length; i++) {
        const a = f[i - 1][0], b = f[i - 1][1], c = f[i][0], d = f[i][1], t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), 0, 1), qx = a + (c - a) * t, qz = b + (d - b) * t, far = Math.hypot(qx - x, qz - z);
        if (far < best) { best = far; to = [qx, qz]; }
      }
      if (to) [1, 0.65, 0.35, 0.12].slice(0, flat.length - 1).forEach((k, i) => { const p = at(i); p[0] += (to[0] - x) * k; p[1] += (to[1] - z) * k; });
      else {
        // The last steps to a lift are often not on the map.
        const near = stations.map((s) => [Math.hypot(s[0] - x, s[1] - z), s]).sort((p, q) => p[0] - q[0])[0];
        if (near && near[0] > 1 && near[0] < WALK) flat[back ? 'push' : 'unshift']([...near[1]]);
      }
    } if (++turn_ % 24 === 0) yield; }
    const runs = new Map(), lifts = new Map();
    for (let i = 0; i < traces.length; i++) { const r = ways[i]; runs.set(r.id, { ...add(traces[i], r.lengthM), flatAt: r.flatAt, steepAt: r.steepAt }); if (i % 24 === 23) yield; }
    for (const l of terrain.lifts) { const cable = l.type !== 'railway'; lifts.set(l.id, add(trace(l.line, cable), l.lengthM, cable)); }
    yield;
    return { skip, n, points, corners, squares, both, dark, low, runs, lifts, from, lines: new Float32Array(data) };
  }
  const finish = (job) => { let s; do s = job.next(); while (!s.done); return s.value; };
  /** Waits for the next picture, or a moment where none is painted. */
  const breath = () => new Promise((done) => { const t = setTimeout(done, 80); requestAnimationFrame(() => { clearTimeout(t); done(); }); });
  /** How long such work may take out of one picture, in milliseconds: a quarter of the time since the picture before, so a slow device is not slowed much further and still gets done. */
  const share_ = (since) => clamp((performance.now() - since) * 0.25, 4, 30);
  /** Works a resort out ahead, a few milliseconds with each picture, for build() to take over. */
  function prepare(r, t, from) {
    const mine = ready = { relief: r, terrain: t, from, job: shape(r, t, from), made: null };
    (async () => { let was = performance.now() - 16; while (ready === mine && !mine.made) { const until = performance.now() + share_(was); was = performance.now(); let s; do s = mine.job.next(); while (!s.done && performance.now() < until); if (s.done) mine.made = s.value; else await breath(); } })();
  }
  function build() {
    for (const b of buffers) gl.deleteBuffer(b);
    gl.deleteVertexArray(surface ?? null); gl.deleteVertexArray(lines ?? null); buffers = [];
    // What was worked out ahead is taken over, and finished here if the journey was quicker than the work.
    const from = lightFrom ?? view.from, ahead_ = ready?.relief === relief && ready.terrain === terrain && ready.from === from ? ready : null; ready = null;
    let made = ahead_ ? ahead_.made ?? finish(ahead_.job) : null;
    if (!made || made.skip !== (phone() ? 2 : 1) || (grid?.n !== made.n && !made.corners)) made = finish(shape(relief, terrain, from));
    const { n, points, corners } = made; coarse = made.skip; squares = made.squares;
    surface = gl.createVertexArray(); gl.bindVertexArray(surface); upload(gl.ARRAY_BUFFER, points);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    // Which points make which triangles is the same for every resort, and six million numbers: kept from one to the next, or a change of resort would stand still for it.
    if (grid?.n !== n) { gl.deleteBuffer(grid?.buffer ?? null); grid = { n, buffer: gl.createBuffer() }; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, grid.buffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW); } else gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, grid.buffer);
    dark = made.dark; gl.deleteTexture(heights); heights = texture(N, N, made.both);
    low = made.low;
    refine();
    runs = made.runs; lifts = made.lifts;
    furnish();
    places = [...runs.values(), ...lifts.values()].flatMap((o) => o.path.filter((_, i) => i % 4 === 0 || i === o.path.length - 1));
    lines = gl.createVertexArray(); gl.bindVertexArray(lines); upload(gl.ARRAY_BUFFER, made.lines);
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 3, 36]].forEach(([at, size, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 48, from); });
  }

  // The canvas may be taller than the picture it was made for: `base` is the height the picture keeps, `drop` how far down in the canvas it stands. 0: the whole canvas.
  // aside: how much of the right edge a panel covers; the middle of the picture moves left by half of that.
  let base = 0, drop = 0, aside = 0;
  const high = () => base || canvas.clientHeight;
  function look(c = camera) {
    const a = c.from * RAD, e = c.above * RAD, middle = [c.x, c.y, c.z];
    const at = [c.x + Math.sin(a) * Math.cos(e) * c.far, c.y + Math.sin(e) * c.far, c.z - Math.cos(a) * Math.cos(e) * c.far];
    const z = unit(sub(at, middle)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = (1 / Math.tan(17 * RAD)) * (high() / canvas.clientHeight), wide = canvas.clientWidth / canvas.clientHeight;
    const near = c.far * 0.03, end = Math.max(60_000, c.far * 4), ox = phone() ? aside / canvas.clientWidth : -0.02, oy = (high() * (1 + (phone() ? 0.02 : tall() ? -0.38 : -0.04)) + 2 * drop) / canvas.clientHeight - 1;
    const V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, at), -dot(y, at), -dot(z, at), 1]);
    const lens = new Float32Array([f / wide, 0, 0, 0, 0, f, 0, 0, ox, oy, (end + near) / (near - end), -1, 0, 0, (2 * end * near) / (near - end), 0]);
    return { m: multiply(lens, V), at, x, y, z, lens: [f / wide, f, ox, oy], ends: [near, end] };
  }
  const project = (p, e = eye) => {
    const { m } = e, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * canvas.clientWidth, (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * canvas.clientHeight, w];
  };
  /** The nearest camera that has every one of these points in the free part of the picture. */
  function frameOf(points, from, above, least = 0, left = 0.19) {
    const range = (i) => { const v = points.map((p) => p[i]); return [Math.min(...v), Math.max(...v)]; }, mid = ([a, b]) => (a + b) / 2;
    const c = { x: mid(range(0)), y: mid(range(1)), z: mid(range(2)), from, above, far: 0 }, w = canvas.clientWidth, h = high(), small = phone();
    const free = 1 - aside / w, [l, r, t, b] = small ? (canvas.clientHeight < 500 && w > canvas.clientHeight ? [0.05 * free, 0.95 * free, 0.25, 0.9] : [0.04, 0.96, 0.2, 0.83]) : tall() ? [0.05, 0.95, 0.17, 0.43] : [left, 0.76, 0.15, 0.78];
    let lo = 1500, hi = relief.side * 1.6;
    for (let i = 0; i < 14; i++) {
      c.far = (lo + hi) / 2;
      const e = look(c), fits = points.every((p) => { const [x, y, d] = project(p, e); return d > 0 && x > l * w && x < r * w && y - drop > t * h && y - drop < b * h; });
      if (fits) hi = c.far; else lo = c.far;
    }
    c.far = Math.max(hi, least);
    return c;
  }
  /** Everything that can be ridden, or the whole resort when nothing can. */
  const lineOf = (id) => runs.get(id) ?? lifts.get(id);
  const spot = ([lon, lat]) => { const [x, z] = relief.place([lon, lat]); return [x, relief.ground(x, z) + 8, z]; };
  const home = () => {
    // Entrances and stops must not end up behind the words at the bottom left.
    const gates = style.names.filter((n) => n.letter || n.kind === 'halt').map((n) => spot(n.at)), first = whole(gates);
    if (phone() || tall()) return first;
    const e = look(first), hidden = (p) => { const [x, y] = project(p, e); return x < 460 && y - drop > high() - 380; };
    if (!(style.route ? [routePoints()[0], routePoints().at(-1)] : gates).some(hidden)) return first;
    // On a small window that would make the resort tiny; the picture can be moved, so it stays readable instead.
    const beside = whole(gates, Math.min(0.42, 500 / canvas.clientWidth));
    return beside.far > first.far * 1.3 ? first : beside;
  };
  const whole = (gates, left) => {
    if (style.route) return frameOf(routePoints(), view.from, view.above, 3000, left);
    const all = [...runs].filter(([id]) => !style.focus || style.focus.has(id)), open = all.filter(([id]) => (style.runs.get(id)?.look ?? 'closed') !== 'closed'), shown = (open.length ? open : all).map(([, r]) => r);
    // Where there are no pistes, the lifts are what people come for.
    if (!terrain.pistes.length) shown.push(...lifts.values());
    return frameOf([...shown.flatMap((r) => r.path.filter((_, i) => i % 6 === 0)), ...gates], view.from, view.above, style.focus ? 3600 : 6000, left);
  };
  const partOf = (o, a, b) => { const n = o.path.length - 1, [i, j] = [a, b].sort((x, y) => x - y).map((v) => clamp(Math.round((v / o.length) * n), 0, n)); return o.path.slice(i, j + 1); };
  const routePoints = () => style.route.flatMap((p) => partOf(lineOf(p.id), p.from, p.to));

  /** Fewer pixels while it moves, on computers that would stutter otherwise. */
  const scale = () => (slow && late ? 1 : Math.min(2, devicePixelRatio || 1));
  /** metres: half the width on the ground. dots, arrows: about how many pixels apart. */
  /** How well lines and signs can be read from where the camera is: 1 over the resort as a whole and closer, 0 from so far that they would run into one blot. */
  let stand = '', whole_ = 1;
  function legible() {
    const key = `${canvas.clientWidth}x${canvas.clientHeight}x${runs.size}x${relief.cx}`;
    if (key !== stand) { stand = key; whole_ = home().far; }
    const t = clamp((camera.far / whole_ - 1.7) / 0.9, 0, 1); return 1 - t * t * (3 - 2 * t);
  }
  function stroke(o, colour, alpha, thin, { metres = 0, extra = 0, cut = [-1, 1e9], dots = 0, dash = 0, arrows = 0, behind = 0, feather = 0, add = false, full = false, ticks = 0, flow = 0, live = 0, beads = 0, spark = 0, shade = o.shade ?? 1 } = {}) {
    const { u } = P.line, k = scale(), slim = phone() && metres && !full ? 0.55 : 1; // the firm lines of pistes, not lifts, are thinner on a phone
    gl.uniform2f(u.cut, ...cut); gl.uniform1f(u.dots, dots * k); gl.uniform1f(u.dash, dash && 2 ** Math.ceil(Math.log2((dash * k * camera.far * 2) / (eye.lens[1] * canvas.height)))); gl.uniform1f(u.arrows, arrows * k); gl.uniform1f(u.thin, thin * k * slim); gl.uniform1f(u.extra, extra * k * (phone() ? 0.6 : 1));
    gl.uniform1f(u.metres, (metres * slim * eye.lens[1] * canvas.height) / 2); gl.uniform1f(u.feather, feather); gl.uniform1f(u.ticks, ticks * k);
    gl.uniform1f(u.flow, flow); gl.uniform1f(u.dir, o.path.at(-1)[1] > o.path[0][1] ? -1 : 1); gl.uniform1f(u.time, clock * live); gl.uniform1f(u.beads, beads && 2 ** Math.ceil(Math.log2((beads * k * camera.far * 2) / (eye.lens[1] * canvas.height)))); gl.uniform1f(u.spark, spark); gl.uniform1f(u.ink, +(dress > 0));
    if (add) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    // Faint where a ridge hides it, so a piste never seems to end.
    const see = legible(); if (!see) { if (add) gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); return; } alpha *= see * shade; behind *= see * shade;
    if (behind) { gl.disable(gl.DEPTH_TEST); gl.uniform4f(u.col, ...colour, behind); gl.drawArrays(gl.TRIANGLE_STRIP, o.first, o.count); gl.enable(gl.DEPTH_TEST); }
    gl.uniform4f(u.col, ...colour, alpha); gl.drawArrays(gl.TRIANGLE_STRIP, o.first, o.count);
    if (add) gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  function glow(o, colour, strength, size, to = 1e9, from = -1) {
    const { u } = P.glow;
    gl.uniform3f(u.col, ...colour.map((v) => v * strength * (o.shade ?? 1) * legible())); gl.uniform1f(u.size, size * scale()); gl.uniform1f(u.to, to); gl.uniform1f(u.from, from); gl.drawArrays(gl.POINTS, o.first, o.count);
  }
  /** How far apart arrowheads stand on the ground, in metres: what 20 to 40 px are in the middle of the whole view, as a power of two. Found once for a size of the picture. */
  let spaced = '', space_ = 64;
  function spacing(h) {
    const key = `${canvas.clientWidth}x${h}x${runs.size}`;
    if (key !== spaced) { spaced = key; space_ = 2 ** Math.ceil(Math.log2((19.5 * scale() * home().far * 2) / (eye.lens[1] * h))); }
    return space_;
  }
  /** For ?fps: how many arrowheads are in the picture, counted the way the shader spaces them. */
  function arrowheads(open, h) {
    let n = 0;
    for (const [, o] of open) for (let i = 1; i < o.path.length; i++) {
      const a = o.path[i - 1], b = o.path[i], p = project(a), q = project(b), k = h / canvas.clientHeight;
      if (p[2] <= 0 || q[2] <= 0 || q[0] < 0 || q[0] > canvas.clientWidth || q[1] < 0 || q[1] > canvas.clientHeight) continue;
      const metres = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), px = Math.hypot(q[0] - p[0], q[1] - p[1]) * k;
      if (px > 0.01) { n += metres / Math.max(2 ** Math.floor(Math.log2((metres / px) * 19.5)), space_); }
    }
    return Math.round(n);
  }
  /** All that stands still: the ground, and what stands and lies on it. */
  /**
   * The coarser mountains around, painted into a picture of their own that stays on texture unit 7: the sky pass lays it out as wallpaper,
   * and the rim of the resort fades into it. Without such mountains the picture is one clear point, and everything fades into the sky as before.
   */
  function surround(storm, w, h) {
    behind ??= (() => { const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return { blank, w: 0, h: 0 }; })();
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, behind.blank); gl.activeTexture(gl.TEXTURE0);
    if ((!around && !afar) || parted <= 0) return;
    for (const a of [afar, around]) if (a && !a.heights) {
      a.heights = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, a.heights); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, a.n, a.n, 0, gl.RED, gl.FLOAT, a.h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    }
    if (behind.w !== w || behind.h !== h) {
      if (behind.picture) { gl.deleteTexture(behind.picture); gl.deleteRenderbuffer(behind.depth); gl.deleteFramebuffer(behind.frame); }
      behind.picture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, behind.picture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      behind.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, behind.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      behind.frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, behind.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, behind.picture, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, behind.depth);
      behind.w = w; behind.h = h;
    }
    const { p, u } = P.backdrop;
    gl.bindFramebuffer(gl.FRAMEBUFFER, behind.frame); gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.useProgram(p); gl.bindVertexArray(null); gl.uniform1i(u.wide, 0);
    gl.uniform1i(u.look, dress); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.moon, ...moonlight()); gl.uniform4f(u.storm, ...storm); gl.uniform1f(u.dusk, dusk); gl.uniform1f(u.open, parted);
    // The wider mountains first, coarsely while the camera is low, then the valley over them. The valley gives way to them where it is far from the camera.
    const layer = (a, every, ends) => {
      const count = Math.ceil((a.n - 1) / every) + 1;
      gl.bindTexture(gl.TEXTURE_2D, a.heights); gl.uniform1f(u.low, a.low); gl.uniform1f(u.n, a.n); gl.uniform1i(u.every, every); gl.uniform4f(u.ends, ...ends);
      gl.uniform4f(u.put, relief.k / a.k, (a.cx - relief.cx) * relief.k, -(a.cy - relief.cy) * relief.k, a.step);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * count, count - 1);
    };
    if (afar) layer(afar, camera.far < 26_000 ? 2 : 1, [Math.max(45_000, camera.far * 1.3), Math.max(130_000, camera.far * 3.4), 0.9, 0]);
    if (around) {
      if (afar) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      layer(around, 1, afar ? [22_000, 58_000, 0, 1] : [22_000, 58_000, 0.9, 0]);
      if (afar) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, behind.picture); gl.activeTexture(gl.TEXTURE0);
  }
  function world(storm, h) {
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    // Trees first: what they cover, the costlier ground does not have to draw.
    // The printed map shows wood as a colour, not as trees.
    if (patches.length && dress !== 2) wood(storm);
    const fineTo = closeup(), depth = style.snow?.depth ?? [200, 200, 0, 1];
    if (!dress) lightUp();
    const textures = [heights, ground_, mask, shone];
    const ground = ({ p, u }) => {
      gl.useProgram(p); gl.uniform1i(u.look, dress); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform1f(u.side, relief.side); gl.uniform1f(u.cell, relief.step);
      [u.heights, u.ground, u.mask, u.glow].forEach((at, i) => { gl.uniform1i(at, i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, textures[i]); }); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1f(u.low, low); gl.uniform4f(u.inset, detail?.x ?? 0, detail?.z ?? 0, detail?.cell ?? 0, 0); gl.uniform3f(u.moon, ...moonlight()); gl.uniform4f(u.depth, ...depth); gl.uniform1f(u.fresh, +!!style.snow?.fresh); gl.uniform4f(u.storm, ...storm); gl.uniform1f(u.dusk, dusk); gl.uniform1f(u.closeup, fineTo);
    };
    if (fineTo) {
      ground(P.closer); gl.uniform1i(P.closer.u.part, 1); gl.uniform1i(P.closer.u.every, coarse); gl.bindVertexArray(tiles.vao);
      for (const t of tiles.list.map((t) => ({ t, d: seen(t.middle, t.radius) })).filter(({ d }) => d < fineTo).sort((a, b) => a.d - b.d)) { gl.uniform2f(P.closer.u.corner, ...t.t.corner); gl.drawElements(gl.TRIANGLES, tiles.count, gl.UNSIGNED_SHORT, 0); }
    }
    ground(fineTo ? P.split : P.terrain); if (fineTo) gl.uniform1i(P.split.u.part, 0);
    gl.bindVertexArray(surface);
    for (const { q } of squares.map((q) => ({ q, d: seen(q.middle, q.radius) })).filter(({ q, d }) => d < Infinity && !covered(q, fineTo)).sort((a, b) => a.d - b.d)) gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, q.first);
    if (scene) {
      const set = (u) => { gl.uniform1i(u.look, dress); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.moon, ...moonlight()); gl.uniform1f(u.side, relief.side); gl.uniform1f(u.low, low); gl.uniform4f(u.depth, ...depth); gl.uniform4f(u.storm, ...storm); gl.uniform1f(u.dusk, dusk); gl.uniform1f(u.closeup, fineTo); };
      // Roads lie on the ground, a little towards the camera, so they come before what stands beside them.
      const pixel = 2 / (eye.lens[1] * h);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); scene.draw('roads', seen, 5 / pixel, set); gl.depthMask(true); gl.disable(gl.BLEND);
      scene.draw('houses', seen, 6 / pixel, set);
    }
    gl.useProgram(P.stars.p); gl.uniform1i(P.stars.u.look, dress); gl.uniform3f(P.stars.u.right, ...eye.x); gl.uniform3f(P.stars.u.up, ...eye.y); gl.uniform3f(P.stars.u.ahead, ...eye.z.map((v) => -v)); gl.uniform4f(P.stars.u.lens, ...eye.lens); gl.uniform4f(P.stars.u.storm, ...storm); gl.uniform1f(P.stars.u.dusk, dusk); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!dress) { air_.light(share(storm, fineTo, h)); }
  }
  /** What the lamps and the blown snow need to know of the mountain. */
  const share = (storm, fineTo, h) => (u) => { gl.uniform1i(u.look, dress); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.right, ...eye.x); gl.uniform3f(u.up, ...eye.y); gl.uniform1f(u.side, relief.side); gl.uniform1f(u.unit, 2 / (eye.lens[1] * h)); gl.uniform1f(u.closeup, fineTo); gl.uniform4f(u.storm, ...storm); gl.uniform1f(u.dusk, dusk); };
  /** Street lamps, and brighter ones at both ends of every lift that runs. */
  function lightUp() {
    if (lamps && lit === style) return;
    if (!lamps) {
      const on = ([x, z], ...rest) => [x, relief.ground(x, z), z, detail ? gap(x, z) : 0, ...rest], street = scene?.lamps ?? [], rooms = scene?.rooms ?? [], n = 512;
      lamps = street.map((p) => on(p, 16, 0.8));
      air_.town(rooms.map((r) => on(r, Math.min(r[3] * 0.55, 14), 0.35 + 0.65 * r[2])), villages(rooms).map((v) => on(v, v[3], 0.2 * v[2])));
      gl.deleteTexture(shone); shone = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shone);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, shine([...street.map(([x, z]) => [x, z, 0.55, 26]), ...rooms.map(([x, z, much]) => [x, z, 0.9 * much, 48])], n, inset()));
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    lit = style;
    const ends = [...lifts].filter(([id]) => style.lifts.get(id)).flatMap(([, o]) => [o.path[0], o.path.at(-1)]).map(([x, , z]) => [x, relief.ground(x, z), z, detail ? gap(x, z) : 0, 48, 1]);
    air_.lamps([...lamps, ...ends]);
  }
  /** What the key is asked about: { run(style of a piste), lift(id), name(sign), mark }, each may be missing; null for nothing. */
  let asking = null, askedAt = 0;
  /** Whether a name or sign on the mountain is one of those the key is asked about. */
  const litName = (n) => !!asking && !!(asking.name?.(n) || n.ids?.some((id) => lineOf(id)?.level > 0 || (asking.mark && style.runs.get(id)?.mark)));
  /**
   * Every line gets a level: 1 is what the key is asked about, -1 all the rest, 0 when nothing is asked; it changes over a sixth of a second.
   * Its shade is how strongly the line is then drawn. When nothing here is of the kind asked about, nothing steps back. Says whether any is still changing.
   */
  function shadeLines(now) {
    const step = still.matches ? 9 : Math.min(60, now - askedAt) / 160, inside = (id) => !style.focus || style.focus.has(id); askedAt = now;
    const all = [...[...runs].map(([id, o]) => [o, !!asking?.run && inside(id) && asking.run(style.runs.get(id) ?? { look: 'closed' }), !!asking?.mark && inside(id) && !!style.runs.get(id)?.mark]), ...[...lifts].map(([id, o]) => [o, !!asking?.lift && inside(id) && asking.lift(id), false])];
    const some = !!asking && (all.some(([, on, mark]) => on || mark) || style.names.some((n) => asking.name?.(n)));
    let changing = false;
    const ease = (from, to) => { const v = from < to ? Math.min(to, from + step) : Math.max(to, from - step); if (v !== to) changing = true; return v; };
    for (const [o, on, mark] of all) { o.level = ease(o.level ?? 0, some ? (on ? 1 : -1) : 0); o.marked = ease(o.marked ?? 0, some ? (mark ? 1 : -1) : 0); o.shade = 1 + 0.75 * Math.min(0, o.level); }
    tags.classList.toggle('asked', some);
    return changing;
  }
  function draw(now) {
    const w = Math.round(canvas.clientWidth * scale()), h = Math.round(canvas.clientHeight * scale());
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    eye = look({ ...camera, above: clear() }); clock = window.__clock ?? (still.matches ? 0 : (performance.now() / 1000) % 64); moving = false;
    const storm = [strength(sky), sky ? (sky.rainMm ? sky.lineM ?? 1e5 : -1e5) : 0, sky?.cloudM ?? 0, camera.far];
    dusk = dress === 1 ? evening ?? Math.round(lowSun(...(terrain.pistes[0] ?? terrain.lifts[0]).line[0], Date.now()) * 50) / 50 : 0;
    // While the camera rests, the mountain is drawn once and kept; each picture then only adds what moves on it.
    const now_ = [camera.x, camera.y, camera.z, camera.far, camera.from, camera.above, w, h, base, drop, aside, dress, closeup(), patches.length, most(), style, detail, scene, dusk, around, afar, lightFrom, present, parted, ...storm], same = !!before && now_.every((v, i) => v === before[i]);
    if (!same) { kept = false; follow?.({ ...camera, above: eye.above }, project, { wide: canvas.clientWidth, foot: (phone() ? high() * 0.84 : tall() ? high() * 0.46 : high() - 74) + drop, small: phone() }); }
    before = now_;
    falling ??= createWeather(gl, program);
    gl.viewport(0, 0, w, h);
    if (!kept) {
      redrawn++; surround(storm, w, h); falling.open(w, h); world(storm, h); kept = true;
      // From as high as the camera goes between resorts the whole picture lies outside the resort, so the soft focus and the thin haze kept for what lies outside let go, or nothing would be sharp.
      const aloft = parted * clamp((camera.far - 14_000) / 26_000, 0, 1);
      falling.keep(eye, dress, inset(), relief.step, 16 * scale() * (1 - 0.85 * aloft), 1 - parted * (0.7 + 0.24 * aloft));
    }
    falling.bring(!!sky);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    machinery(storm);
    // Loose snow, when there is wind to carry it: less of it while more falls, and none where it rains up to the top. A printed map has no weather of its own.
    if (gusts && !(sky && !sky.snowCm) && dress !== 2 && (style.snow?.depth?.[1] ?? 1) > 0) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, heights); air_.blow((u) => { share(storm, closeup(), h)(u); gl.uniform1i(u.heights, 0); gl.uniform1f(u.cell, relief.step); }, clock, gusts * (sky ? 0.6 : 1), blows, slow ? 0.5 : 1); moving = true; }

    const { GOLD, WARN, PALE, LIFT, HERE, WILD, NIGHT, MIST } = TONES[dress], GRADES = SIGNS[+(dress > 0)];
    const changing = shadeLines(now);
    const line = () => { gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.m, false, eye.m); gl.uniform2f(P.line.u.px, w / 2, h / 2); gl.uniform1f(P.line.u.reach, camera.far); gl.uniform1f(P.line.u.space, spacing(h)); gl.uniform3f(P.line.u.mist, ...MIST); };
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(lines); line();
    // What is not asked about steps back: everything but the route, or the other parts of the resort.
    const inside = (id) => !style.focus || style.focus.has(id), soft = (id) => (style.route ? 0.4 : !inside(id) ? 0.3 : style.loud ? (style.loud.has(id) ? 1 : faint(id) ? Math.min(style.hush, 0.3) : style.hush) : faint(id) ? 0.4 : 1);
    // Coloured by grade for one reader, colour no longer says what suits: strength does.
    const faint = (id) => style.grades && style.suits && runs.has(id) && look_(id) !== 'good' && !isWild(id);
    const look_ = (id) => style.runs.get(id)?.look ?? 'closed', gradeOf = (id) => style.runs.get(id)?.grade, isWild = (id) => look_(id) === 'wild', isOpen = (id) => look_(id) !== 'closed' && !isWild(id);
    // Around a chosen place the other lines give up their colours, or the gold ones would seem to lead away from it.
    const colourOf = (id) => (style.place ? PALE : isWild(id) ? WILD : style.grades ? GRADES[gradeOf(id)] ?? PALE : look_(id) === 'good' ? GOLD : PALE), dark = (id) => style.grades && !style.place && gradeOf(id) === 'black';
    for (const [id, l] of lifts) if (!style.lifts.get(id)) stroke(l, LIFT, 0.4 * soft(id), 0.9, { dots: 7 });
    // Ways down that are no pistes: long dashes in a colour of their own, with no arrows, no light and no band of groomed snow. Nobody has made them safe.
    for (const [id, r] of runs) if (isWild(id)) { stroke(r, NIGHT, (dress ? 0.25 : 0.55) * soft(id), 2.2, { extra: 1.6, feather: 0.6, dash: 22 }); stroke(r, colourOf(id), 0.95 * soft(id), 2.2, { dash: 22, behind: 0.15 * soft(id) }); }
    // Not open: dots on a faint thread, so the whole resort still shows where a piste runs. No arrows, no light, no band of snow: nothing that says it can be skied.
    for (const [id, r] of runs) if (look_(id) === 'closed') { const c = dark(id) || !style.grades ? PALE : colourOf(id); stroke(r, NIGHT, (dress ? 0.18 : 0.4) * soft(id), 1.4, { extra: 1.2, feather: 0.6 }); stroke(r, c, 0.22 * soft(id), 1.1); stroke(r, c, 0.78 * soft(id), 1.3, { dots: 7 }); }
    // As on a printed map: first a dark edge under everything that is open, then the colours, so crossings stay clean. The best on top.
    const open = [...runs].filter(([id]) => isOpen(id)).sort(([a], [b]) => (look_(a) === 'good') - (look_(b) === 'good'));
    if (gauge) heads = arrowheads(open, h);
    // By night the pistes that suit are lit, and their light falls on the snow beside them.
    if (dress === 0 && !style.grades && !style.route && !style.place) { gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.m, false, eye.m); gl.blendEquation(gl.MAX); for (const [id, r] of open) if (look_(id) === 'good') glow(r, GOLD, 0.42 * soft(id), phone() ? 30 : 52); gl.blendEquation(gl.FUNC_ADD); line(); }
    const best = (id) => (style.grades && !style.suits) || look_(id) === 'good';
    // Dyed into the snow: a soft band that keeps the shading of the ground under it (by night, light that falls on it), and a fine line to read.
    // A black piste cannot be light, so by night its band is pale.
    // An open piste is a faint track with arrowheads of light running down it; the ones that suit are wider and brighter. A soft shadow sets it on the ground, and by night its light falls on the snow.
    const shape = (id) => ({ metres: HALF * (best(id) ? 1.25 : 0.8), full: true }), thin = (id) => (best(id) ? 3.2 : 2.2);
    if (!dress) for (const [id, r] of open) if (best(id)) stroke(r, dark(id) ? PALE : colourOf(id), 0.3 * soft(id), 4.5, { metres: HALF * 2, feather: 0.75, add: true, full: true });
    for (const [id, r] of open) stroke(r, dark(id) && !dress ? EDGE : NIGHT, (dress ? 0.22 : 0.5) * soft(id), thin(id), { ...shape(id), extra: 2, feather: 0.75 });
    for (const [id, r] of open) stroke(r, colourOf(id), soft(id), thin(id), { ...shape(id), flow: best(id) ? 1 : 0.4, live: 0.25, feather: 0.2, behind: 0.15 * soft(id) });
    moving ||= open.length > 0 || style.lifts.size > 0;
    for (const [id, r] of runs) { const { mark } = ((!style.grades || style.suits) && !style.route && !style.place && inside(id) && style.runs.get(id)) || {}; if (mark) stroke(r, WARN, faint(id) ? 1 : Math.min(1, 1.7 * soft(id)), 1.7, { metres: HALF * 0.6, feather: 0.35, cut: mark === 'flat' ? r.flatAt : r.steepAt, behind: 0.3 * soft(id), shade: 1 + 0.75 * Math.min(0, r.marked), extra: 2.5 * Math.max(0, r.marked) }); }
    // A lift is a cable: straight and firm, with an edge that sets it off from snow, trees and pistes alike: light by day, dark by night. From near, where its pylons and cabins show, it is a little thinner.
    // On the printed map it is the map-maker's sign, a line with strokes across it.
    for (const [id, l] of lifts) if (style.lifts.get(id)) { const dim = soft(id); if (dress === 2) { stroke(l, PAPER, 0.8 * dim, near ? 1 : 0.6, { extra: near ? 1.6 : 3.6 }); stroke(l, LIFT, dim, near ? 1 : 0.6, { extra: near ? 0 : 2.4, ticks: near ? 0 : 9, behind: 0.3 * dim }); } else { const w = near ? 1 : 1.3; stroke(l, dress ? [1, 1, 1] : NIGHT, (dress ? 0.85 : 0.8) * dim, w, { extra: 1.6, feather: 0.4 }); stroke(l, LIFT, dim, w, { behind: 0.3 * dim }); } }
    // From afar, where no cabin can be seen, faint beads climb every open lift, slowly.
    if (!near) for (const [id, l] of lifts) if (style.lifts.get(id) && !chosen.ids.includes(id)) stroke(l, dress ? LIFT : [1, 0.95, 1], (dress ? 0.95 : 0.8) * soft(id), dress ? 2.5 : 1.9, { beads: 13, live: 0.125 });
    // What the key is asked about: the same lines, firmer. Their arrowheads and beads keep their places and their pace, so nothing jumps and only their strength changes.
    for (const [id, l] of lifts) if (l.level > 0) {
      if (!style.lifts.get(id)) { stroke(l, NIGHT, (dress ? 0.3 : 0.6) * l.level, 1.8, { extra: 1.4, dots: 7 }); stroke(l, LIFT, l.level, 1.8, { dots: 7, behind: 0.3 * l.level }); continue; }
      stroke(l, dress ? [1, 1, 1] : NIGHT, 0.9 * l.level, 2.4, { extra: 2, feather: 0.4 }); stroke(l, LIFT, l.level, 2.4, { behind: 0.4 * l.level });
      if (!near) stroke(l, dress ? [1, 1, 1] : NIGHT, 0.8 * l.level, 1.7, { beads: 13, live: 0.125 });
    }
    for (const [id, r] of runs) if (r.level > 0) {
      const tone = dark(id) && !dress ? PALE : colourOf(id), k = r.level;
      if (isWild(id)) { stroke(r, NIGHT, (dress ? 0.3 : 0.6) * k, 3.2, { extra: 1.8, feather: 0.6, dash: 22 }); stroke(r, tone, k, 3.2, { dash: 22, behind: 0.3 * k }); continue; }
      if (!isOpen(id)) { const plain = dark(id) || !style.grades ? PALE : tone; stroke(r, NIGHT, (dress ? 0.3 : 0.6) * k, 2.6, { extra: 1.6, dots: 7 }); stroke(r, plain, k, 2.6, { dots: 7, behind: 0.3 * k }); continue; }
      const band = { metres: HALF * 1.3, full: true };
      stroke(r, NIGHT, (dress ? 0.3 : 0.6) * k, 3.4, { ...band, extra: 2.2, feather: 0.7 });
      stroke(r, tone, 0.45 * k, 3.4, { ...band, feather: 0.15, behind: 0.25 * k }); stroke(r, tone, k, 3.4, { ...band, flow: 1.2, live: 0.25, feather: 0.15 });
    }
    const over = pointed && !chosen.ids.includes(pointed) ? lineOf(pointed) : null;
    // Pointed at: drawn the way the chosen one is, at half its strength, with no specks. A firm filled line would look like another map laid on top.
    if (over && lifts.has(pointed)) { stroke(over, dress ? [1, 1, 1] : NIGHT, 0.9, 1.8, { extra: 1.8, feather: 0.4 }); stroke(over, LIFT, 1, 1.8, { behind: 0.3 }); stroke(over, dress ? [1, 1, 1] : NIGHT, 0.8, 1.6, { beads: 10, live: 0.25 }); }
    else if (over) {
      const tone = dark(pointed) && !dress ? PALE : colourOf(pointed), band = { metres: HALF * 1.3, full: true };
      stroke(over, NIGHT, dress ? 0.3 : 0.6, 3.4, { ...band, extra: 2.2, feather: 0.7 });
      stroke(over, dress ? [1, 1, 1] : tone, dress ? 0.4 : 0.28, 3.4, { ...band, extra: 5, feather: 0.85, add: !dress });
      stroke(over, tone, 1, 3.4, { ...band, flow: 1.2, live: 0.5, feather: 0.15, behind: 0.25 });
    }
    const t = still.matches ? 1 : Math.min(1, (now - chosen.at) / 1100), drawn = 1 - (1 - t) ** 3, first = chosen.ids[0], picked = chosen.ids.map(lineOf).filter(Boolean), lift = lifts.has(first), on = lift ? LIFT : isWild(first) ? WILD : style.grades ? colourOf(first) : chosen.warn ? WARN : GOLD;
    gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.m, false, eye.m); gl.blendEquation(gl.MAX);
    for (const r of picked) glow(r, dark(first) && !lift ? PALE : on, 0.42, phone() ? 36 : 64, r.length * drawn);
    gl.blendEquation(gl.FUNC_ADD); line();
    if (style.route) {
      const cut = (p) => [Math.min(p.from, p.to) - 1, Math.max(p.from, p.to) + 1];
      for (const p of style.route) stroke(lineOf(p.id), NIGHT, 0.85, 3, { metres: lifts.has(p.id) ? 0 : HALF, extra: 1.8, cut: cut(p) });
      for (const p of style.route) stroke(lineOf(p.id), lifts.has(p.id) ? LIFT : GOLD, 1, lifts.has(p.id) ? 2.2 : 3, { metres: lifts.has(p.id) ? 0 : HALF, arrows: lifts.has(p.id) ? 0 : 56, cut: cut(p), behind: 0.5 });
    }
    if (style.place) {
      // What leads to a place, and what leads away from it: the same firm lines in two colours, running the way people ride. What is closed stays dotted.
      const all = [[style.place.arrive, HERE], [style.place.leave, GOLD]].flatMap(([parts, colour]) => parts.map((p) => ({ o: lineOf(p.id), colour, rides: lifts.has(p.id), open: p.open, cut: [p.from, p.to] }))).filter(({ o }) => o), run = all.filter((p) => p.open);
      gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.m, false, eye.m); gl.blendEquation(gl.MAX);
      if (!dress) for (const { o, colour, cut, rides } of run) if (!rides) glow(o, colour, 0.3, phone() ? 26 : 46, cut[1], cut[0]);
      gl.blendEquation(gl.FUNC_ADD); line();
      for (const { o, colour, cut, open, rides } of all) if (!open) { stroke(o, NIGHT, 0.4, 1.8, { extra: 1.4, dots: 8, cut }); stroke(o, colour, 0.95, 1.8, { dots: 8, cut, behind: 0.3 }); } else stroke(o, NIGHT, dress ? 0.35 : 0.7, rides ? 2.2 : 3.4, { metres: rides ? 0 : HALF * 1.25, full: true, extra: 2.4, feather: 0.7, cut });
      for (const { o, colour, cut, rides } of run) {
        if (rides) { stroke(o, colour, 1, 2.2, { cut, behind: 0.3 }); stroke(o, dress ? [1, 1, 1] : NIGHT, dress ? 1 : 0.8, 1.7, { beads: 10, live: 0.5, cut }); continue; }
        const band = { metres: HALF * 1.25, full: true, feather: 0.15, cut };
        stroke(o, colour, 0.5, 3.4, { ...band, behind: 0.3 }); stroke(o, colour, 1, 3.4, { ...band, flow: 1.5, live: 0.5 });
      }
    }
    const wide = { metres: lift ? 0 : HALF }, cutAt = (r) => [-1, r.length * drawn + 0.1];
    // What was chosen moves plainly; everything else only faintly and slowly, and is repainted half as often while nothing is chosen.
    calm = !picked.length && !style.place;
    if (lift) {
      for (const r of picked) stroke(r, NIGHT, 0.7, 2.6, { ...wide, extra: 3.2, cut: cutAt(r) });
      for (const r of picked) stroke(r, EDGE, 1, 2.6, { ...wide, extra: 1.7, cut: cutAt(r), behind: 0.35 });
      for (const r of picked) stroke(r, on, 1, 2.6, { ...wide, cut: cutAt(r), behind: 0.3 });
      for (const r of picked) stroke(r, dress ? [1, 1, 1] : NIGHT, dress ? 1 : 0.8, dress ? 2.2 : 1.7, { ...wide, beads: 10, live: 0.5, cut: cutAt(r) });
    } else {
      const band = { metres: HALF * 1.5, full: true };
      for (const r of picked) stroke(r, NIGHT, dress ? 0.35 : 0.7, 4, { ...band, extra: 2.6, feather: 0.7, cut: cutAt(r) });
      if (dark(first)) for (const r of picked) stroke(r, EDGE, 0.9, 4, { ...band, extra: 1.3, cut: cutAt(r) });
      // Its light falls on the snow beside it: added by night, a pale rim by day and on paper.
      for (const r of picked) stroke(r, dress ? [1, 1, 1] : dark(first) ? PALE : on, dress ? 0.5 : 0.4, 4, { ...band, extra: 7, feather: 0.85, add: !dress, cut: cutAt(r) });
      for (const r of picked) stroke(r, on, 0.45, 4, { ...band, feather: 0.15, cut: cutAt(r), behind: 0.3 });
      for (const r of picked) stroke(r, on, 1, 4, { ...band, flow: 1.5, live: 1, feather: 0.15, cut: cutAt(r) });
      if (!still.matches) for (const r of picked) stroke(r, [1, 0.98, 0.93], 1, 4, { ...band, extra: 9, spark: scale() * (dress ? 1.5 : 1.1), live: 1, add: !dress, cut: cutAt(r) });
    }
    gl.useProgram(P.dot.p); gl.uniformMatrix4fv(P.dot.u.m, false, eye.m); gl.uniform1f(P.dot.u.from, -1); gl.uniform1f(P.dot.u.to, 1e9); gl.uniform3f(P.dot.u.col, ...LIFT);
    for (const [id, l] of lifts) if (style.lifts.get(id)) {
      const big = id === pointed || chosen.ids.includes(id);
      gl.uniform1f(P.dot.u.size, (big ? 13 : 9) * scale() * (phone() ? 0.75 : 1)); gl.uniform1f(P.dot.u.alpha, soft(id) * l.shade * legible());
      for (const at of [l.first, l.first + l.count - 2]) gl.drawArrays(gl.POINTS, at, 1);
    }
    gl.depthMask(true);
    // A resort that is going or coming: the mountains around it, as they are seen from here, laid over all of it.
    if (present < 1 && parted > 0 && (around || afar)) {
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendColor(0, 0, 0, 1 - present); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      gl.useProgram(P.stars.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    }
    if (sky) falling.close();
    // Close up the picture is framed like a model on a table: darker corners, and out of focus at the top and bottom.
    lens?.style.setProperty('--close', dress === 2 ? 0 : clamp((5200 - camera.far) / 2600, 0, 1).toFixed(2));
    names();
    return t < 1 || changing;
  }
  const letters = document.createElement('canvas').getContext('2d'), widths = new Map();
  const widthOf = (text, on) => {
    const size = phone() ? (on ? 13 : 11.5) : on ? 16 : 13, key = `${size} ${text}`;
    if (!widths.has(key)) { letters.font = `500 ${size}px Jost, system-ui, sans-serif`; widths.set(key, letters.measureText(text).width); }
    return widths.get(key);
  };
  // Widths measured before the typeface arrived are wrong.
  document.fonts?.ready.then(() => { widths.clear(); kick(); });
  function measure() {
    const o = canvas.getBoundingClientRect();
    blocked = panels.filter((e) => !e.closest('[inert]')).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height && r.top < o.bottom && r.bottom > o.top).map((r) => [r.left - o.left - 8, r.top - o.top - 8, r.right - o.left + 8, r.bottom - o.top + 8]);
  }
  /** Where the sign of a camera may stand, in pixels from its place. */
  const ASIDE = [[0, 0], [0, -22], [22, 0], [-22, 0], [0, 22], [20, -20], [-20, -20], [34, 0], [-34, 0], [0, -38]];
  /** The sign for a whole village of shops may stand further away, where the village itself is full of names. */
  const AROUND = [...ASIDE, [0, 40], [30, -34], [-30, -34], [30, 32], [-30, 32], [50, 0], [-50, 0], [0, -56], [0, 58], [48, -30], [-48, -30], [48, 30], [-48, 30]];
  /** On a phone, from this distance on there is room for every name. */
  const CLOSE = 2400;
  /**
   * Names on their lines and signs at their places. A name keeps its place on the ground: when a panel, a ridge or another name covers it, it fades out there and comes back there.
   * Only one that cannot be seen anyway gets another place, and only once the picture is at rest. What shows is harder to hide than what is hidden is to show, so nothing flickers at an edge.
   * Closed pistes get their names close up, or when pointed at.
   */
  /** Signs that stand beside their place and may move a little to stay visible. */
  const boarded = (kind) => kind === 'halt' || kind === 'service', stands = (kind) => kind === 'camera' || boarded(kind);
  let crews = new Map();
  function names(rest = false) {
    const w = canvas.clientWidth, h = canvas.clientHeight, small = phone(), taken = [], count = new Map(), seen = camera_();
    rest ||= !held.size || seen === stood; stood = seen; signs = [];
    close = [3600, CLOSE].map((far, i) => camera.far < far * (close[i] ? 1.05 : 1));
    const isOn = (n) => n.chosen || n.ids?.some((id) => chosen.ids.includes(id)), isAt = (n) => (pointed !== null && (n.id === pointed || n.ids?.includes(pointed))) || !!(asking?.open && asking.name?.(n));
    const all = style.names.map((n, i) => {
      const nth = count.get(n.id) ?? 0, key = `${n.id}|${nth}`; count.set(n.id, nth + 1);
      return { n, i, key, was: held.get(key), on: isOn(n), at: isAt(n) };
    });
    // A stop has one place, a number has its whole piste: the number moves. Shops that are only switched on come after the names, so they never push one away.
    const first = ({ n, on }) => (on ? 0 : n.after ? 4 : n.letter || boarded(n.kind) ? 1 : small && n.number ? 2 : 3);
    all.sort((a, b) => first(a) - first(b) || !!b.was?.shown - !!a.was?.shown || a.i - b.i);
    // Shops of one village stand in the same spot when seen from far: those within the width of a sign become one, which says how many it stands for.
    crews = new Map();
    // Of several kinds the sign shows none, only that there is something to do.
    const heads = [], mixed = new Set();
    for (const a of all) {
      if (a.n.kind !== 'service') continue;
      const p = project(spot(a.n.at));
      if (p[2] < 0) continue;
      const near = (small ? 32 : 28) + (a.was?.joined ? 6 : 0), head = heads.find((o) => o.icon === a.n.icon && Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < near);
      if (head && !a.on) { a.joined = true; crews.get(head.id).push(a.n.id); if (head.sign !== a.n.sign) mixed.add(head.id); } else { heads.push({ id: a.n.id, icon: a.n.icon, sign: a.n.sign, p }); crews.set(a.n.id, [a.n.id]); }
    }
    const keep = new Map([...tags.children].map((e) => [e.dataset.key, e])), now = new Map(), out = [];
    for (const { n: item, key, was, on, at: over, joined } of all) {
      if (joined) { now.set(key, { f: 0, shown: false, joined }); continue; }
      const crew = crews.get(item.id)?.length ?? 1, text = crew > 1 && item.many ? item.many(crew) : item.text;
      const { ids = [], kind, at, part, number, letter, icon, minor } = item, forced = on || over;
      // A phone shows the whole mountain in a few centimetres: names there wait until it is closer.
      const wanted = !(minor && !on && camera.far > (small ? CLOSE : 3000)) && !(small && !on && !letter && !number && !item.always && !stands(kind) && kind !== 'spot' && camera.far > 5600);
      if (!wanted && !forced && !was) continue;
      const path = at ? [spot(at)] : part ? partOf(lineOf(part.id), part.from, part.to) : ids.map(lineOf).filter(Boolean).reduce((a, l) => (l.path.length > a.length ? l.path : a), []);
      if (!path.length) continue;
      const sign = letter || icon || number, mark = letter ? 20 : (number ? 20 : 0) + (icon ? 18 : 0) + (number && icon ? 5 : 0) || 8, high = small ? (on ? 24 : 20) : on ? 30 : 24;
      const full = !sign || on || (number ? !icon && (!small || close[1]) : (close[0] || item.always) && !letter && !stands(kind) && kind !== 'spot'), raised = !sign || (number && !small && !icon);
      const wide = (open) => mark + (open ? widthOf(text, on) + (letter ? 7 : 6) : 0) + (open || !letter ? (sign && !open ? 6 : 16) : 0);
      const place = (f) => {
        const p3 = stands(kind) ? path[0] : path[Math.round(f * (path.length - 1))], p = project(p3);
        if (stands(kind)) { p[0] += AROUND[f][0]; p[1] += AROUND[f][1]; }
        // The mark of a sign stays where it is when its name opens, so the pointer does not lose it.
        const left = (open) => (letter ? p[0] - (open ? 18 : 10) : raised ? p[0] - wide(open) / 2 : p[0] - mark / 2 - (open ? 8 : 3));
        return { f, p3, behind: p[2] < 0, left, x: left(full), y: letter ? p[1] - 18 : raised ? p[1] - high / 2 - 7 : p[1] };
      };
      /** What hides it at a place: 'panel', 'name', 'away', or nothing. */
      const hidden = ({ p3, behind, x, y }, shown) => {
        const long = wide(full), badge = crew > 1 && !full ? 9 : 0, more = shown ? -4 : 0, edge = shown ? -long : stands(kind) ? 2 : 6;
        const [side, up] = small && number && !full ? [0, -1] : [small ? 10 : 6, 3], box = [x - side - more, y - high / 2 - up - more - badge, x + long + side + more + badge, y + high / 2 + up + more], hits = ([a, b, c, d]) => box[0] < c && box[2] > a && box[1] < d && box[3] > b;
        if (behind || x < edge || x + long > w - edge || y < (shown ? -high : 14) || y > h - (shown ? -high : 16) || (!on && !letter && !inSight(p3, shown ? 45 : 12))) return 'away';
        if (blocked.some(([a, b, c, d]) => hits(shown ? [a + 6, b + 6, c - 6, d - 6] : [a, b, c, d]))) return 'panel';
        return taken.some(hits) ? 'name' : (taken.push(box), '');
      };
      let spot_ = was && place(was.f), why = !spot_ ? 'new' : wanted ? hidden(spot_, was.shown) : 'unwanted';
      if (forced || (wanted && rest && !was?.shown) ? why === 'new' || (why && why !== 'panel' && why !== 'unwanted' && !was?.shown) : false) {
        const spots = stands(kind) ? [...(kind === 'service' ? AROUND : ASIDE).keys()] : path.length === 1 ? [0] : [0.5, 0.36, 0.64, 0.22, 0.78, 0.1, 0.9, ...(small && number ? [0.02, 0.98] : [])];
        for (const f of spots) { const s = place(f); if (!hidden(s, false)) { spot_ = s; why = wanted ? '' : 'unwanted'; break; } }
        // Whatever is pointed at shows its name, if need be over others.
        if (!spot_ && over) spot_ = spots.map(place).find((s) => !s.behind && s.x > 6 && s.x + wide(true) < w - 6 && s.y > 14 && s.y < h - 16) ?? null;
      }
      if (!spot_) continue;
      const shown = !why || (over && !spot_.behind), open = full || over;
      now.set(key, { f: spot_.f, shown: !why });
      // The name of an open sign keeps out of the panel beside it, and its own room from the others.
      const from = spot_.left(open), end = on ? blocked.reduce((m, [l, t, , b]) => (l > from + mark && t < spot_.y && b > spot_.y ? Math.min(m, l) : m), w - 7) : w - 7;
      const x = forced && !raised && !letter ? Math.min(from, end - wide(open)) : from;
      if (on && why && shown) taken.push([x - 6, spot_.y - high / 2 - 3, x + wide(open) + 6, spot_.y + high / 2 + 3]);
      if (shown) signs.push({ id: item.id, x, y: spot_.y, to: x + wide(open), half: high / 2, more: small && kind === 'spot' ? 8 : 0 });
      out.push([{ ...item, text, crew, sign: mixed.has(item.id) ? '' : item.sign ?? '' }, key, x, spot_.y - high / 2, on, open, over && !on, shown, litName(item)]);
    }
    held = now;
    heightSigns(taken, rest);
    // One element for each name, which only changes its look, so that it can fade.
    const elements = out.map(([{ text, kind, grade, number, letter, icon, crew, sign }, key, x, y, on, open, over, shown, lit_]) => {
      const s = keep.get(key) ?? document.createElement('span'), look = [text, kind, grade, number, letter, icon, open, crew, sign].join('|');
      if (s.dataset.look !== look) {
        s.replaceChildren(); s.dataset.key = key; s.dataset.look = look;
        const mark = (c, words = '') => { const e = document.createElement('i'); e.className = c; e.textContent = words; s.append(e); };
        if (letter) mark('pin', letter); else if (number) mark(`number ${kind}`, number);
        if (icon) { mark(`${stands(kind) ? 'board' : 'ride'} ${icon} ${sign}`); if (crew > 1 && !open) { s.lastChild.dataset.crew = crew; } } else if (!letter && !number) mark(`grade ${grade ?? ''}`);
        if (open) s.append(text);
      }
      s.className = [kind, on && 'on', over && 'over', lit_ && 'lit', open ? 'open' : 'bare', !shown && 'off'].filter(Boolean).join(' ');
      s.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      return s;
    });
    // Moving an element in the page would restart its fade, so new ones are only added and old ones removed.
    const stay = new Set(elements);
    for (const e of [...tags.children]) if (!stay.has(e)) e.remove();
    for (const e of elements) if (!e.parentNode) tags.append(e);
    clearTimeout(resting_); if (!rest) resting_ = setTimeout(() => { if (eye && relief) names(true); }, 260);
  }
  /**
   * What the printed map says about heights, found once for a resort and again when its finer ground has arrived.
   * Finding it takes a few tenths of a second, so it is done a little with each picture and the numbers follow when they are found; until then those of the coarser ground stay.
   */
  function heightsOf() {
    if (figured?.relief === relief && figured.detail === detail) return figured;
    if (figuring?.relief !== relief || figuring.detail !== detail) figure();
    return figured?.relief === relief ? figured : { all: [] };
  }
  function* heightsIn() {
    const [a, b, c, d] = inset(), area = [a + 200, b + 200, c - 200, d - 200], wide = [a - 600, b - 600, c + 600, d + 600], real = (x, z) => drawn(x, z) + (detail ? gap(x, z) : 0), all = [];
    const add = (kind, k, p, more) => all.push({ key: `height|${kind}|${k}`, kind, ...p, ...more });
    // Beyond the finer ground a summit is only known to a few metres.
    const known = (p) => detail && p.x > a && p.z > b && p.x < c && p.z < d;
    (yield* summitsIn(relief, N, wide, real)).forEach((p, k) => add('summit', k, p, { metres: known(p) ? p.metres : Math.round(p.metres / 10) * 10 }));
    stations(terrain.lifts.map((l) => ({ ...l, path: lifts.get(l.id).path }))).forEach((p, k) => add('station', k, p, { x: p.at[0], z: p.at[2] }));
    yield;
    const found = yield* numbersIn(relief, N, area, [...runs.values(), ...lifts.values()].map((o) => o.path));
    for (const [k, p] of found.entries()) {
      // The line is painted from the finest heights: the number moves up or down the slope until it is on it.
      let { x, z } = p; const [ax, az] = p.along;
      for (let i = 0; i < 4; i++) { const by = clamp((p.metres - real(x, z)) / p.steep, -15, 15) * 0.8; x += az * by; z -= ax * by; }
      if (Math.abs(real(x, z) - p.metres) < 4) add('contour', k, p, { x, z });
      if (k % 400 === 399) yield;
    }
    return all;
  }
  async function figure() {
    const mine = figuring = { relief, detail }, job = heightsIn(), still_ = () => figuring === mine && relief === mine.relief && detail === mine.detail;
    for (let was = performance.now() - 16; ;) {
      // On a journey the camera must not be held at all; at rest a little more is taken, so that the numbers are soon there.
      const until = performance.now() + (flight ? share_(was) : 12); was = performance.now();
      let s; do s = job.next(); while (!s.done && performance.now() < until);
      if (s.done) { figured = { ...mine, all: s.value }; figuring = null; if (eye) names(true); return; }
      await breath();
      // Another resort, or finer ground, has come meanwhile: what was being found is of no use.
      if (!still_()) { if (figuring === mine) figuring = null; return; }
    }
  }
  /** Heights take the room that names and signs leave. Each has one place, where it fades in and out like a name. */
  function heightSigns(taken, rest) {
    if (!sheet || (dress !== 2 && !sheet.firstChild)) return;
    const keep = new Map([...sheet.children].map((e) => [e.dataset.key, e]));
    const w = canvas.clientWidth, h = canvas.clientHeight, small = phone(), out = [], now = new Map();
    for (const { key, kind, x, z, at, along, metres, apart, climb, top, ids } of dress === 2 ? heightsOf().all : []) {
      // Of the part that is shown, like the names.
      if (ids && style.focus && !ids.some((id) => style.focus.has(id))) continue;
      const was = stated.get(key), far = camera.far / (was?.shown ? 1.08 : 1), main = kind === 'contour' && metres % MAIN === 0;
      // From how far away it is shown.
      const until = kind === 'station' ? (climb < 250 || small || !top ? 4500 : 1e9) : apart * (kind === 'summit' ? 14 : 16);
      if (!was && far > until * 1.25) continue;
      let why = far > until;
      const p3 = at ?? [x, drawn(x, z) + (detail && closeup() ? gap(x, z) : 0) + 2, z], p = project(p3), text = main || kind !== 'contour' ? `${metres} m` : `${metres}`, long = figureWidth(text, main || kind === 'summit' ? 14 : 12.5);
      let turn = 0, side = was?.side ?? 0;
      if (p[2] <= 0) continue;
      if (along) {
        const q = project([x + along[0] * 20, p3[1], z + along[1] * 20]); turn = Math.atan2(q[1] - p[1], q[0] - p[0]);
        if (turn > Math.PI / 2) turn -= Math.PI; else if (turn < -Math.PI / 2) turn += Math.PI;
        // A number that stands nearly upright is not read.
        why ||= Math.abs(turn) > (was?.shown ? 1.05 : 0.95);
      }
      const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), more = was?.shown ? -3 : 2;
      /** The middle of the words. Those of a summit or a station stand beside its sign. */
      const middle = (k) => (kind === 'contour' ? [p[0], p[1]] : kind === 'summit' ? [p[0], p[1] + 14] : [[p[0] + long / 2 + 9, p[1]], [p[0] - long / 2 - 9, p[1]], [p[0], p[1] - 16], [p[0], p[1] + 16]][k]);
      const free = (k) => {
        const [mx, my] = middle(k), a = (long * c + 14 * s) / 2 + more, b = (kind === 'summit' ? 15 : (14 * c + long * s) / 2) + more, box = [mx - a, my - b, mx + a, my + b];
        // The ring of a station lies in the middle of its own height, which stands close beside it.
        const own = ([a, b, c, d]) => kind === 'station' && c - a < 45 && a < p[0] && c > p[0] && b < p[1] && d > p[1];
        if (box[0] < 4 || box[2] > w - 4 || box[1] < 4 || box[3] > h - 4 || [...blocked, ...taken].some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1] && !own(o))) return false;
        taken.push(box); return true;
      };
      why ||= !inSight(p3, was?.shown ? 45 : 14);
      if (!why) { if (free(side)) why = false; else { const other = rest && !was?.shown && kind === 'station' ? [0, 1, 2, 3].find((k) => k !== side && free(k)) : undefined; if (other === undefined) why = true; else side = other; } }
      if (why && !was) continue;
      now.set(key, { shown: !why, side });
      const e = keep.get(key) ?? document.createElement('span'), [mx, my] = middle(side), name = `${kind}${main ? ' main' : ''}${why ? ' off' : ''}`;
      if (e.textContent !== text) { e.dataset.key = key; e.textContent = text; }
      if (e.className !== name) e.className = name;
      e.style.transform = `translate(${mx.toFixed(1)}px,${my.toFixed(1)}px) translate(-50%,-50%) rotate(${turn.toFixed(3)}rad)`;
      out.push(e);
    }
    stated = now;
    // Like the names: only added and removed, never moved, so that a fade is not started again.
    const stay = new Set(out);
    for (const e of [...sheet.children]) if (!stay.has(e)) e.remove();
    for (const e of out) if (!e.parentNode) sheet.append(e);
  }
  const figureWidth = (text, size) => { const key = `figure ${size} ${text}`; if (!widths.has(key)) { letters.font = `600 ${size}px Jost, system-ui, sans-serif`; widths.set(key, letters.measureText(text).width); } return widths.get(key); };
  const camera_ = () => JSON.stringify([camera, base, drop, canvas.clientHeight]);
  const signAt = (x, y, more = 4) => {
    const off = (s) => Math.hypot(Math.max(0, s.x - x, x - s.to), Math.max(0, Math.abs(y - s.y) - s.half)) - s.more;
    return signs.map((s) => [off(s), s.id]).filter(([d]) => d <= more).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  };
  /** The piste or lift under a place in the picture. Open ones win when several are close. */
  function lineAt(x, y, within) {
    let best = null, near = within;
    // What is closed is easy to miss, so a finger has to be nearer to it; otherwise no place would count as empty.
    const shut = within > 30 ? 18 : 6;
    const w = canvas.clientWidth, width = (d) => Math.max(0, (HALF * eye.lens[1] * canvas.clientHeight) / 2 / d - 4);
    const search = (all, more) => { for (const [id, o] of all) for (const p of o.path) { const s = project(p); if (s[2] < 0 || Math.abs(s[0] - x) > w / 4) continue; const d = Math.hypot(s[0] - x, s[1] - y) - (o.flatAt === undefined ? 0 : width(s[2])) + more(id); if (d < near && inSight(p)) { near = d; best = id; } } };
    search(runs, (id) => ({ good: 0, plain: 2, wild: 2 })[style.runs.get(id)?.look] ?? shut);
    search(lifts, (id) => (style.lifts.get(id) ? 1 : shut));
    return best;
  }
  /** For a finger, what lies right under it comes first, then lines and signs further around it. */
  const under = (x, y, within) => signAt(x, y) ?? lineAt(x, y, within) ?? signAt(x, y, within);

  const next = () => { if (!frame && relief && !gl.isContextLost()) frame = requestAnimationFrame(tick); };
  const kick = () => { timed = false; dirty = true; next(); };
  // window.__clock, in seconds, holds the time still for filming.
  let beat = 0;
  let ran = 0, pulse = 0, every = 1, nth = 0, eased = 0, worst = 0;
  // Whatever moves, moves with the pictures the screen shows, at one steady pace: a clock of its own made the map fast after a click and slow a moment later.
  // Every picture where something was chosen, cabins are near or snow blows; every second one on a phone, and where only the faint arrows drift, which move a fraction of a pixel in that time.
  // Nothing is painted while the page is hidden, the map is out of sight or motion is unwanted.
  // Where that comes too slowly it takes one picture more between, and tries the faster pace again after a while: one slow moment must not hold it back for good.
  const fluent = () => moving && visible && !still.matches && !document.hidden && window.__clock === undefined;
  const skip = () => every + (phone() || (calm && !near && !gusts) ? 1 : 0);
  // ?fps in the address shows how fast the map is painted, to find out why it stutters on one computer and not on another.
  const gauge = new URLSearchParams(location.search).has('fps') ? document.body.appendChild(Object.assign(document.createElement('output'), { style: 'position:fixed;left:8px;bottom:8px;z-index:99;padding:4px 8px;border-radius:6px;background:#000c;color:#fff;font:12px/1.4 monospace;pointer-events:none;white-space:pre' })) : null;
  let shown = 0, painted = 0, spent = 0, since = performance.now(), heads = 0;
  if ('__clock' in window) window.__kick = kick;
  // For the speed test: what each picture cost the page itself, whether the mountain was drawn again for it, and when the graphics card was done with it.
  let spy = null, redrawn = 0;
  function note(t, n) {
    if (spy.length > 6000) return;
    const fence = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null; gl.flush();
    spy.push({ at: t, cpu: performance.now() - t, world: redrawn !== n, fence, gpu: null });
  }
  // A picture that draws the mountain again can take the graphics card longer than the screen waits. Handed over all the same, they queue: on a phone
  // with 90 pictures a second and a card that manages 42 of these, each was shown 130 ms late and the browser held the page for 100 ms five times a second.
  // So no more than two are under way at once; the next waits for the card, and the pictures come evenly and follow the finger closely.
  const queued = [];
  function sent(t) {
    if (!gl.fenceSync) return;
    queued.push({ fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), at: t }); gl.flush();
  }
  function crowded() {
    if (gl.isContextLost()) { queued.length = 0; return false; }
    // A card that does not answer within 150 ms is not waited for: better a late picture than none.
    const now = performance.now();
    while (queued.length && (now - queued[0].at > 150 || gl.getSyncParameter(queued[0].fence, gl.SYNC_STATUS) === gl.SIGNALED)) gl.deleteSync(queued.shift().fence);
    return queued.length >= 2;
  }
  function tick(now) {
    frame = 0;
    if (!canvas.clientWidth) return;
    if (gauge) {
      shown++;
      if (now - since > 1000) { gauge.textContent = `${shown} frames/s  ${painted} painted/s  ${painted ? (spent / painted).toFixed(1) : '-'} ms each, ${worst.toFixed(0)} at most\n${fluent() ? 'every ' + skip() : 'still'}${slow ? '  slow' : ''}  ${canvas.width}x${canvas.height}  ${heads} arrowheads`; shown = painted = spent = worst = 0; since = now; }
      if (!frame) frame = requestAnimationFrame(tick);
    }
    if (dirty && crowded()) { if (!frame) frame = requestAnimationFrame(tick); return; }
    if (dirty) { dirty = false; const t = performance.now(), n = redrawn; paint(now); if (redrawn !== n) sent(t); if (spy) note(t, n); if (gauge) { gl.finish(); const took = performance.now() - t; painted++; spent += took; worst = Math.max(worst, took); } }
    if (fluent()) {
      const gap = now - ran; ran = now; pulse = gap < 250 ? pulse * 0.9 + gap * 0.1 : 0;
      if (pulse > 38 && every < 3) { every++; pulse = 0; eased = now; }
      else if (every > 1 && now - eased > 6000) { every--; pulse = 0; eased = now; }
      if (!dirty && ++nth % skip() === 0) { timed = true; dirty = true; }
      next();
    }
    if (!sky || !falling) return;
    falling.draw(now, sky, eye, camera.far, (phone() ? 18_000 : 42_000) * few, { known: known(), wide: relief.side, look: dress, to: blows });
    if (still.matches || !visible) return;
    // Fewer of them where the pictures come too slowly.
    const gap = now - aired; aired = now; pace = gap < 250 ? pace * 0.95 + gap * 0.05 : 0;
    if (pace > 26 && few > 0.2) { few /= 2; pace = 0; }
    next();
  }
  function paint(now) {
    // A picture painted by the clock, for the arrows and cabins, says nothing about how fast this computer is: the wait before it is our own.
    if (timed) last = 0;
    else {
      const took = now - last; last = now;
      // One long picture is a hitch (a resort arriving, a look changed, a piste chosen), not a slow computer: each counts for 60 ms at most and
      // only about half a second of them in a row says slow. A phone that painted 80 pictures a second was found slow three times over by its hitches.
      late = took < 250 ? late * 0.9 + Math.min(took, 60) * 0.1 : late && 1;
      // A computer found slow gets another try after a while, twice: one bad moment must not cost it the trees and the fine ground for the whole visit.
      if (late > 36 && !slow) { slow = true; if (tries++ < 2) setTimeout(() => { slow = false; late = 0; last = 0; kick(); }, 20_000 * tries); }
    }
    if (slow && !timed) { late ||= 1; clearTimeout(resting); resting = setTimeout(() => { late = 0; last = 0; kick(); }, 220); }
    // A picture that took long (a resort being put in place) must not make what is moving jump ahead: it waits for it.
    const here = performance.now(), lost = beat && here - beat > 120 ? here - beat - 34 : 0; beat = here;
    if (lost) for (const a of [flight, fade, part]) if (a && a.made < here - lost) a.at += lost;
    if (flight) {
      const t = still.matches ? 1 : clamp((now - flight.at) / flight.ms, 0, 1);
      Object.assign(camera, along(flight, t));
      if (t === 1) flight = null;
    }
    if (fade) {
      const t = still.matches ? 1 : clamp((now - fade.at) / fade.ms, 0, 1), e = t * t * (3 - 2 * t);
      present = fade.from + (fade.to - fade.from) * e; if (fade.light) lightFrom = fade.light[0] + (fade.light[1] - fade.light[0]) * e;
      if (t === 1) { if (fade.light) lightFrom = null; fade = null; }
    }
    if (part) {
      const t = still.matches ? 1 : clamp((now - part.at) / part.ms, 0, 1);
      parted = part.from + (part.to - part.from) * t * t * (3 - 2 * t); if (t === 1) part = null;
    }
    if (draw(now) || flight || fade || part) kick();
  }
  /** The angle of the camera, raised where it would end up inside a mountain. */
  function clear() {
    let above = camera.above;
    for (; above < 80; above += 1.5) { const { at } = look({ ...camera, above }); if (Math.max(Math.abs(at[0]), Math.abs(at[2])) > relief.side / 2 || at[1] > relief.ground(at[0], at[2]) + 60) break; }
    return above;
  }
  /** How far the middle of the picture may get from the nearest piste or lift, in metres. */
  const LEASH = 250;
  function nearest(x, z) {
    let d = Infinity, q = null;
    for (const p of places) { const e = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (e < d) { d = e; q = p; } }
    return { d: Math.sqrt(d), q };
  }
  /** Moves what the camera looks at. Beyond the resort it gets heavy, give: how much of the way it still goes. */
  function shift(x, z, give = 0) {
    const free = Math.max(LEASH, Math.min(nearest(camera.x, camera.z).d, 900)), { d, q } = nearest(x, z);
    const to = d <= free ? d : Math.min(free + (d - free) * give, LEASH * 2.4), k = d ? Math.max(to, Math.min(d, free)) / d : 1;
    camera.x = q[0] + (x - q[0]) * k; camera.z = q[2] + (z - q[2]) * k;
    // Close to the ground there, or zooming in would end in the air or inside a slope.
    const y = relief.ground(camera.x, camera.z), room = camera.far * 0.06;
    camera.y += (clamp(camera.y, y - room, y + room) - camera.y) * 0.15;
  }
  function settle() {
    const { d, q } = nearest(camera.x, camera.z);
    if (d > LEASH && slack) fly({ x: q[0] + ((camera.x - q[0]) * LEASH) / d, z: q[2] + ((camera.z - q[2]) * LEASH) / d }, 380);
    slack = false;
  }
  /** Where the mountain is under a place in the picture, or null for the sky. */
  function hit(x, y) {
    const [sx, sy, ox, oy] = eye.lens, a = ((x / canvas.clientWidth) * 2 - 1 + ox) / sx, b = (1 - (y / canvas.clientHeight) * 2 + oy) / sy;
    const v = unit([0, 1, 2].map((i) => eye.x[i] * a + eye.y[i] * b - eye.z[i])), at = (d) => [0, 1, 2].map((i) => eye.at[i] + v[i] * d), over = (d) => { const p = at(d); return p[1] - relief.ground(p[0], p[2]); };
    for (let d = 100, was = 0; d < relief.side * 2; d *= 1.02) {
      if (over(d) < 0) { let lo = was, hi = d; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (over(m) < 0) hi = m; else lo = m; } return { p: at(hi), d: hi }; }
      was = d;
    }
    return null;
  }
  function pan(dx, dy) {
    const a = camera.from * RAD, k = ((grip ?? camera.far) * 2) / (eye.lens[1] * canvas.clientHeight), up = (dy * k) / Math.max(0.4, Math.sin(camera.above * RAD)), side = dx * k;
    const x = camera.x + Math.cos(a) * side + Math.sin(a) * -up, z = camera.z + Math.sin(a) * side + Math.cos(a) * up;
    if (nearest(x, z).d > LEASH) slack = true;
    shift(x, z, 0.3);
  }
  /** Zooms towards a place on the mountain, which stays under the pointer. */
  function zoomAt(far, p) {
    const k = reach(far) / camera.far;
    camera.far *= k;
    if (p && k !== 1) { camera.y = p[1] + (camera.y - p[1]) * k; shift(p[0] + (camera.x - p[0]) * k, p[2] + (camera.z - p[2]) * k); }
  }
  const turn = (dx, dy) => { camera.from += dx * 0.25; camera.above = clamp(camera.above + dy * 0.2, 16, 75); };
  function fly(to, ms = 1100, speed = motion()) {
    const turn = (((to.from ?? camera.from) - camera.from + 540) % 360 + 360) % 360 - 180;
    flight = { start: { ...camera }, to: { ...camera, ...to, from: camera.from + turn }, at: performance.now(), ms, speed, made: performance.now() }; kick();
  }
  /** Where a flight is after the part t of its time. One that set out from rest eases in and out; one that took over from another keeps the speed that one had (per millisecond), and loses it on the way. */
  const along = (f, t) => {
    const at = {}, e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, a = 3 * t * t - 2 * t ** 3, b = (t ** 3 - 2 * t * t + t) * f.ms;
    for (const k in f.to) at[k] = f.speed ? f.start[k] + (f.to[k] - f.start[k]) * a + (f.speed[k] ?? 0) * b : f.start[k] + (f.to[k] - f.start[k]) * e;
    return at;
  };
  /** How fast the camera is moving now, per millisecond; null at rest. */
  const motion = () => {
    if (!flight || still.matches) return null;
    const t = clamp((performance.now() - flight.at) / flight.ms, 0, 1), d = 0.004, a = along(flight, Math.max(0, t - d)), b = along(flight, Math.min(1, t + d)), v = {};
    for (const k in a) v[k] = (b[k] - a[k]) / ((Math.min(1, t + d) - Math.max(0, t - d)) * flight.ms || 1);
    return v;
  };
  /** The resort goes into the mountains around it (to 0) or comes out of them (to 1); light: [from, to] in degrees, where the light turns meanwhile. */
  const mist = (to, ms, wait = 0) => { if (to !== parted || part) { part = { from: parted, to, at: performance.now() + wait, ms, made: performance.now() }; kick(); } };
  const dissolve = (to, ms, wait = 0, light = null) => { fade = { from: present, to, at: performance.now() + wait, ms, light, made: performance.now() }; kick(); };
  const reach = (far) => clamp(far, 500, relief.side);
  const fingers = new Map();
  let moved = 0, pinch = null, grip = null, turning = false, slack = false;
  const point = (id) => { if (id !== pointed) { pointed = id; canvas.style.cursor = id ? 'pointer' : ''; kick(); } };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // Drag moves the mountain; the right button, or a key held down, turns it. One finger moves; two zoom, turn and tilt.
  canvas.addEventListener('pointerdown', (e) => {
    if (!camera || !eye) return;
    fingers.set(e.pointerId, [e.offsetX, e.offsetY]); canvas.setPointerCapture(e.pointerId); pinch = null; flight = null;
    if (fingers.size === 1) { moved = 0; turning = e.button > 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey; grip = clamp(hit(e.offsetX, e.offsetY)?.d ?? camera.far, camera.far * 0.4, camera.far * 2); } else moved = 99;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = fingers.get(e.pointerId);
    if (!p) { if (camera && eye && !flight && e.pointerType === 'mouse') point(under(e.offsetX, e.offsetY, 12)); return; }
    const dx = e.offsetX - p[0], dy = e.offsetY - p[1];
    fingers.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], now = { gap: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, y: (a[1] + b[1]) / 2 };
      if (pinch) { camera.far = reach((camera.far * pinch.gap) / now.gap); camera.from -= ((now.angle - pinch.angle + 540) % 360) - 180; camera.above = clamp(camera.above + (now.y - pinch.y) * 0.2, 16, 75); }
      pinch = now;
    } else if (fingers.size === 1 && moved > 4) { point(null); if (turning) turn(dx, dy); else pan(dx, dy); }
    if (moved > 20) canvas.dispatchEvent(new Event('turned'));
    kick();
  });
  canvas.addEventListener('pointerleave', () => { if (!fingers.size) point(null); });
  canvas.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); pinch = null; if (!fingers.size && camera) settle(); });
  /** False behind a ridge. */
  const inSight = (p, up = 12) => {
    for (let i = 1; i < 60; i++) {
      const t = (i / 60) ** 2, x = p[0] + (eye.at[0] - p[0]) * t, y = p[1] + up + (eye.at[1] - p[1] - up) * t, z = p[2] + (eye.at[2] - p[2]) * t;
      if (Math.max(Math.abs(x), Math.abs(z)) > relief.side / 2) return true;
      if (relief.ground(x, z) > y) return false;
    }
    return true;
  };
  // The wheel zooms. The page scrolls when it is already scrolled, or when there is nothing left to zoom out.
  let zooming = 0;
  canvas.addEventListener('wheel', (e) => {
    if (!camera || (scrollY > 0 && !base)) return;
    const now = performance.now(), delta = e.deltaY * [1, 18, 400][e.deltaMode], out = delta > 0 && camera.far >= relief.side * 0.995;
    if (out && now - zooming > 300 && !e.ctrlKey && !base) return;
    e.preventDefault(); zooming = now; flight = null;
    zoomAt(camera.far * Math.exp(clamp(delta, -120, 120) * (e.ctrlKey ? 0.01 : 0.0014)), delta < 0 ? hit(e.offsetX, e.offsetY)?.p : null); kick();
  }, { passive: false });
  canvas.addEventListener('pointerup', (e) => {
    if (!fingers.delete(e.pointerId)) return;
    pinch = null;
    if (fingers.size) { grip = camera.far; return; }
    settle();
    if (moved > 6 || turning) return;
    const id = under(e.offsetX, e.offsetY, e.pointerType === 'mouse' ? 14 : 36);
    onPick(id);
  });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { queued.length = 0; buffers = []; grid = null; gear = null; start(); surface = lines = undefined; heights = ground_ = mask = null; patches = []; scene = tiles = known_ = shone = lamps = null; if (relief) { build(); kick(); } });
  const resized = new ResizeObserver(() => { measure(); kick(); });
  for (const e of [canvas, ...panels]) resized.observe(e);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && sky) next(); }).observe(canvas);

  let ahead = null, risen = false;
  /** The coarser mountains of a valley that several resorts share (group: its name, '' for none). They arrive when they arrive; until then the rim fades into the sky. */
  const surrounded = (group) => {
    const name = group.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (name !== wanted) around = null;
    wanted = name;
    if (name && !around) back(name).then((b) => { if (b && wanted === name) { around = b; kick(); } });
    // The wider mountains are not needed for the first picture, so they are asked for once that has had its turn.
    if (!afar) setTimeout(() => back('alps').then((b) => { if (b && !afar) { afar = b; kick(); } }), 1500);
  };
  const back = (name) => { if (!backs.has(name)) backs.set(name, readBackdrop(`terrain/${name}.backdrop.gz`).catch((e) => { console.warn(e); return null; })); return backs.get(name); };
  const readFine = async (resort) => {
    const d = await readDetail(`terrain/${resort}.detail.gz`);
    if (d) d.scene = await readScene(`terrain/${resort}.scene.gz`, d.w, d.h).catch((e) => { console.warn(e); return null; });
    return d;
  };
  return {
    /** The heights of a resort. The finer part is asked for at the same moment, so that it is not a second wait. */
    read(resort, heard) { ahead = { resort, fine: readFine(resort) }; ahead.fine.catch(() => {}); return readRelief(`terrain/${resort}.relief.gz`, heard); },
    /** Shows another resort, with what read() gave. `next` as in show(). */
    load(t, first, next, r, group = '', pass = false) {
      // Passing: the resort before lies in the same mountains, so the camera stays where it is in them and travels to the new one.
      const old = pass && relief && camera && (around || afar) ? { ...camera, x: (camera.x / relief.k + relief.cx - r.cx) * r.k, z: (camera.z / relief.k - relief.cy + r.cy) * r.k, far: (camera.far * r.k) / relief.k } : null, speed = old && motion(), lit = view?.from;
      relief = r; surrounded(group); terrain = t; detail = null; view = first; style = next; flight = null; chosen = { ids: [], warn: false, at: 0 }; risen = false;
      pointed = asking = null; held = new Map(); stated = new Map(); build(); measure(); camera = home();
      present = 1; fade = null; lightFrom = null; if (!old) { parted = 0; part = null; }
      if (old) {
        const to_ = camera;
        const way = Math.hypot(to_.x - old.x, to_.z - old.z), to = to_, ms = way > 15_000 ? 2800 : clamp(1300 + way / 6, 1700, 3600), turn = ((first.from - lit + 540) % 360 + 360) % 360 - 180;
        camera = old; fly(to, ms, speed); present = 0; lightFrom = lit; dissolve(1, Math.min(1100, ms * 0.6), 0, [lit, lit + turn]);
        // The mist closes again over the last part of the way down, when the resort itself fills the picture.
        mist(0, ms * 0.55, ms * 0.38);
      }
      kick();
      // The mountain is there already; the finer part follows when it has arrived. The promise says when, for whoever keeps the picture covered until then.
      const fine = ahead?.resort === t.resort ? ahead.fine : readFine(t.resort);
      ahead = null;
      // On a journey none of this is done in one go: it is spread over many pictures, so that the camera is never held.
      return fine.then(async (d) => {
        if (!d || terrain !== t) return;
        gentle = !!old;
        // What can be worked out before anything changes is, in pieces on a journey: the trees under houses, and the smaller copies of the ground.
        const pause = async () => { if (gentle) await breath(); return terrain === t; };
        if (!(await pause())) return;
        if (d.scene) for (let k = 0; k < d.scene.houses.length; k += 1500) { clearHouses(d.scene.houses, d, k, k + 1500); if (!(await pause())) return; }
        if (!d.halves) { d.halves = []; for (const half of halves(d)) { d.halves.push(half); if (!(await pause())) return; } }
        // Behind a cover the houses are waited for. On a journey they are not: they go on being built while the camera comes down, and the panels must not wait for a village.
        detail = d; const built = refine(); kick();
        if (gentle) built?.then(() => { if (detail === d) gentle = false; }); else await built;
      }, (e) => console.warn(e));
    },
    /** Whether a change to a resort of this group can be a journey through mountains both stand in. */
    passable: (group) => !!relief && !still.matches && (afar ? true : !!around && !!group && wanted === group.toLowerCase().replace(/[^a-z0-9]+/g, '-')),
    /** Before a journey to a resort (r: what read() gave, t: its map, first: its view): its points, shadows and pistes are worked out while the camera is on its way, so that putting it in place does not hold the camera. */
    expect(r, t, first) { if (relief && first) prepare(r, t, lightFrom ?? first.from); },
    /** Up, to where the mountains around are seen, before such a journey. */
    rise() { if (!relief || risen) return; risen = true; mist(1, 800); fly({ far: reach(Math.max(camera.far * 1.8, 13_000)), above: Math.max(camera.above, 38) }, 900); },
    /** How long the camera is still on its way, in milliseconds. */
    travel: () => (flight ? Math.max(0, flight.at + flight.ms - performance.now()) : 0),
    /**
     * The journey itself, before the resort is changed: over to where the next one (r: what read() gave; first: its view) lies, turned the way it will be looked at.
     * The resort that is left stays as it is, pistes and all, and falls behind. Says how long that takes, in milliseconds.
     */
    toward(r, first, group = '') {
      if (!relief) return 0;
      const x = (r.cx - relief.cx) * relief.k, z = -(r.cy - relief.cy) * relief.k, way = Math.hypot(x - camera.x, z - camera.z), long = way > 30_000, ms = long ? 3000 : clamp(1400 + way / 6, 1800, 3800);
      // Between resorts far apart the camera goes up until both are in the picture; its height is then about half the way.
      risen = true; mist(1, 500); fly({ x, z, y: r.ground(0, 0), from: first?.from ?? camera.from, above: Math.max(first?.above ?? camera.above, long ? 48 : 30), ...(long ? { far: clamp(way * 0.8, camera.far, 150_000) } : {}) }, ms);
      if (group) back(group.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      // Towards the end, when it is far behind and the camera has slowed down, it goes into the mountains; then the next one can take its place unseen.
      // Between resorts far apart that moment is half way and high up, where the camera is fastest and neither resort is more than a speck: the camera never comes to rest over mountains that are only coarse.
      if (long) { dissolve(0, ms * 0.25, ms * 0.2); return ms * 0.5; }
      dissolve(0, ms * 0.36, ms * 0.5);
      return ms * 0.87;
    },
    /** Down again, when the journey does not take place. */
    land() { if (relief && risen) { risen = false; fly(home()); if (present < 1) dissolve(1, 500); mist(0, 600); } },
    /** When the finer ground of the resort that read() was last asked for has arrived. */
    fine: (resort) => (ahead?.resort === resort ? ahead.fine.then(() => {}, () => {}) : Promise.resolve()),
    /** runs: id -> { look: 'good' | 'plain' | 'closed' | 'wild', mark: 'flat' | 'steep' | null, grade }; lifts: id -> running; names: [{ id, text, ids | at | part, kind, grade, number, letter, icon, minor }], most important first, minor ones only close up, `always` ones on a phone too; grades: colour by grade; suits: whether they are judged for a reader, those that are not 'good' then step back; route: [{ id, from, to }] or null, the rest then steps back; focus: ids to look at, or null for all; loud: ids drawn in full, the others as strong as `hush`, or null for all; place: { arrive, leave }, each [{ id, from, to, open }], what leads to a chosen place and away from it, or null; snow: { depth: [cm at the base, cm at the top, height of the base, height of the top] or null when not reported, fresh: snow on the trees }. */
    show(next) { style = next; kick(); },
    /** Brings out what the key is asked about, and lets the rest step back: { run: (style of a piste) => bool, lift: (id) => bool, name: (sign) => bool, mark: true for the warned stretches, open: true to open the names }; null to stop. */
    light(what) { if (what !== asking) { asking = what; askedAt = performance.now(); kick(); } },
    /** Paints what has changed at once instead of with the next picture. */
    now() { if (dirty && relief && !gl.isContextLost()) { cancelAnimationFrame(frame); tick(performance.now()); } },
    choose(ids, warn, move) {
      chosen = { ids, warn, at: performance.now() };
      const points = ids.map(lineOf).filter(Boolean).flatMap((r) => r.path);
      if (move && points.length) fly(frameOf(points, camera.from, camera.above, 3300));
      kick();
    },
    /** Brings these parts of lines, [{ id, from, to }], into the picture. */
    gather(parts) { const points = relief ? parts.filter((p) => lineOf(p.id)).flatMap((p) => partOf(lineOf(p.id), p.from, p.to)) : []; if (points.length) fly(frameOf(points, camera.from, camera.above, 3300)); },
    /** Goes to one place. */
    /** `least`: metres to stay away. Shops of one village stand close together and need a nearer look than a stop. */
    visit(at, least = 3300) { if (relief) fly(frameOf([spot(at)], camera.from, camera.above, least)); },
    home: () => { if (relief) fly(home()); },
    zoom: (k) => { if (!relief) return; const far = reach(camera.far * k), y = relief.ground(camera.x, camera.z); fly({ far, y: k < 1 ? y + ((camera.y - y) * far) / camera.far : camera.y }, 420); },
    turn: (degrees) => { if (relief) fly({ from: (flight?.to.from ?? camera.from) + degrees }, 420); },
    /** Turns until north is at the top, the short way round, the longer the way the longer it takes. */
    north() { if (!relief) return; const way = Math.abs(((180 - camera.from + 540) % 360 + 360) % 360 - 180); if (way > 0.5) fly({ from: 180 }, 420 + way * 4); },
    /** 'night', 'day' or 'map': how the mountain and the lines are painted. */
    look(name) { dress = Math.max(0, LOOKS.indexOf(name)); kick(); },
    /** What falls, as in src/sky.ts, with `cloudM`, the height of the clouds; null for nothing. */
    /** what: what falls, or null; gustKmh: gusts at the top; fromDeg: where the wind comes from; null when unknown. low: how low the sun stands, from 0 to 1, instead of by the clock. */
    weather(what, gustKmh = null, fromDeg = null, low = null) { sky = what; evening = low; gusts = blowing(gustKmh); blows = heading(fromDeg); if (air_ && relief) loosen(); kick(); },
    /** Lets the canvas be larger than its picture, which stays as large as in a canvas `height` pixels tall and stands `down` pixels lower: more of the mountain shows, and nothing moves. 0 for the usual. */
    stretch(height, down = 0, right = 0) { base = height; drop = down; aside = right; kick(); },
    /** To be called when panels over the picture come or go. */
    cleared() { measure(); kick(); },
    /** Calls `told` with the camera, the way from places to the screen, and the room there is, whenever the picture changes: for the compass. */
    follow(told) { follow = told; before = null; kick(); },
    /** The ids of all the shops that the sign with this id stands for just now. */
    crew: (id) => crews.get(id) ?? [id],
    get camera() { return { ...camera }; },
    /** For ?test: how the picture is painted right now. */
/** Starts or ends the record the speed test reads. */
    probe(on) { for (const e of spy ?? []) if (e.fence) gl.deleteSync(e.fence); spy = on ? [] : null; },
    /** The record so far, one entry a picture; to be read with every picture of the screen, which is when the graphics card's answers are looked up. */
    get probed() { const now = performance.now(); for (const e of spy ?? []) if (e.fence && gl.getSyncParameter(e.fence, gl.SYNC_STATUS) === gl.SIGNALED) { e.gpu = now - e.at; gl.deleteSync(e.fence); e.fence = null; } return spy ?? []; },
    get pace() { const names = gl.getExtension('WEBGL_debug_renderer_info'); return { width: canvas.width, height: canvas.height, every: skip(), slow, flakes: few, card: String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) }; },
    project: (id) => { const r = lineOf(id); return project(r.path[r.path.length >> 1]); },
  };
}
