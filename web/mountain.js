// The mountain at night: real terrain, contour lines, and pistes drawn by how well they suit the rider.
// Plain WebGL 2. The mountain is only drawn when something changed.

import { AIR, createWeather, strength } from './weather.js';

const N = 1000, EARTH = 6378137, RAD = Math.PI / 180;
/** The three looks, and the colours of the lines in each: what suits, what to avoid, the other open pistes, lifts, the dark line under everything open, and what far lines fade into. The key in style.css uses the same colours. */
const LOOKS = ['night', 'day', 'map'];
const TONES = [
  { GOLD: [1, 0.8, 0.5], WARN: [1, 0.52, 0.44], PALE: [0.62, 0.74, 0.93], LIFT: [0.8, 0.68, 1], NIGHT: [0.02, 0.032, 0.06], MIST: [0.16, 0.22, 0.34] },
  { GOLD: [1, 0.56, 0], WARN: [0.84, 0.12, 0.14], PALE: [0.3, 0.5, 0.84], LIFT: [0.13, 0.12, 0.16], NIGHT: [0.16, 0.26, 0.48], MIST: [0.62, 0.72, 0.88] },
  { GOLD: [0.93, 0.47, 0], WARN: [0.84, 0.12, 0.14], PALE: [0.4, 0.5, 0.64], LIFT: [0.13, 0.12, 0.16], NIGHT: [0.36, 0.28, 0.2], MIST: [0.8, 0.78, 0.74] },
];
/** The colours on the signs. A black line would vanish at night, so black pistes are drawn dark with a pale edge. */
const GRADES = { green: [0.33, 0.83, 0.47], blue: [0.33, 0.6, 1], red: [1, 0.33, 0.33], black: [0.03, 0.04, 0.07] };
/** The white edge around what is chosen, and the dark one under every line. */
const FLOW = +new URLSearchParams(location.search).get('flow') || 0;
let clock = 0;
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
in vec3 w; uniform vec3 eye,moon; uniform float side,cell,low; uniform highp sampler2D heights,ground; uniform vec4 inset,depth; uniform float fresh; out vec4 o; ${AIR}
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
float iso(float h,float d,float px){ float f=h/d,k=max(fwidth(f),1e-5); return (1.-smoothstep(px*.5,px*.5+1.,abs(fract(f-.5)-.5)/k))*smoothstep(.42,.16,k); }
void main(){
  vec2 g=(w.xz+side*.5)/cell; vec3 v=w-eye; float d=length(v); v/=d;
  // The finer grid fades in over its outer 150 metres.
  float fine=0.,unit=inset.z; vec2 p=vec2(0);
  if(inset.z>0.){ p=(w.xz-inset.xy)/inset.z; vec2 e=min(p,vec2(textureSize(ground,0))-1.-p)*inset.z; fine=smoothstep(0.,150.,min(e.x,e.y)); }
  vec2 px=max(abs(dFdx(p)),abs(dFdy(p))); L=int(clamp(floor(log2(max(max(px.x,px.y),1e-3))+.5),0.,4.)); float half_=exp2(float(L)); p=(p+.5)/half_-.5; unit*=half_;
  vec3 l=fine<1.?land(g,cell,false):vec3(0); if(fine>0.) l=mix(l,land(p,unit,true),fine);
  vec2 s=l.yz;
  // Ridges a little lighter, gullies a little darker: what a soft sky does.
  ivec2 q=ivec2(g+.5); float bend=clamp((at(q).r-.25*(at(q+ivec2(4,0)).r+at(q-ivec2(4,0)).r+at(q+ivec2(0,4)).r+at(q-ivec2(0,4)).r))/cell*.55,-1.,1.);
  float dark=smoothstep(1.,24.,shade(g)),wood=0.; vec3 tree=vec3(0);
  if(fine>0.){
    vec2 c=blend(p),to=normalize(moon.xz); float rise=moon.y/length(moon.xz),short_=0.;
    for(int i=1;i<6;i++){ float far=float(i)*max(unit*1.1,4.5); vec2 h=blend(p+to*far/unit); short_=max(short_,smoothstep(0.,3.,h.r+h.g-l.x-c.g-far*rise)); }
    dark=max(dark,short_*.75*fine);
    wood=smoothstep(1.,4.,c.g)*fine;
    if(wood>0.){
      vec2 k=vec2(1,0); vec2 r=vec2(dot(blend(p+k.xy)-blend(p-k.xy),vec2(1,.6)),dot(blend(p+k.yx)-blend(p-k.yx),vec2(1,.6)))/(2.*unit);
      vec3 m=normalize(vec3(-r.x,1.,-r.y)); tree=mix(vec3(.026,.046,.074),mix(vec3(.190,.262,.345),vec3(.330,.415,.520),fresh),pow(max(0.,dot(m,moon)),1.3))*(1.-.45*dark);
    }
  }
  // Wind marks on the snow, only close up. They are drawn, not measured.
  float close=smoothstep(4200.,1300.,d);
  if(close>0.){ vec2 u=mat2(.8,.6,-.6,.8)*w.xz*vec2(.030,.075); float e=.35; float n0=noise(u)+.5*noise(u*2.7),nx=noise(u+vec2(e,0))+.5*noise((u+vec2(e,0))*2.7),ny=noise(u+vec2(0,e))+.5*noise((u+vec2(0,e))*2.7); s+=vec2(nx-n0,ny-n0)*mix(.20,.10,fine)*close; }
  vec3 n=normalize(vec3(-s.x,1.,-s.y));
  float lit=max(0.,dot(n,moon))*(1.-.55*dark),steep=smoothstep(.80,.60,n.y);
  vec3 c=mix(vec3(.040,.063,.112),vec3(.470,.565,.715),pow(lit,1.7)); c+=vec3(.012,.018,.032)*n.y; c*=mix(1.,.55,steep); c*=1.+.38*bend; c*=1.+.45*smoothstep(7000.,2500.,d);
  // Snow as deep as reported: depth is cm at the base and at the top, and their heights. In between it is interpolated; where it is thin, and first where it is steep, the ground shows.
  float cm=max(0.,mix(depth.x,depth.y,min(1.2,(l.x-depth.z)/(depth.w-depth.z))));
  float patchy=.5,bare=0.;
  if(cm<130.) { patchy=noise(w.xz*.011)*.6+noise(w.xz*.047)*.4; bare=1.-smoothstep(6.,30.,cm*mix(1.,.28,smoothstep(.90,.62,n.y))+(patchy-.5)*34.*smoothstep(130.,40.,cm)); }
  c=mix(c*(1.12+.08*fresh),vec3(.072,.070,.078)*(.45+1.5*lit)*(.75+.5*patchy),bare*.9);
  c+=vec3(.055,.080,.121)*pow(1.-max(0.,dot(n,-v)),4.);
  c=mix(c,vec3(.56,.68,.88),max(iso(l.x,20.,0.)*.075,iso(l.x,100.,.2)*.22)*(1.-.4*steep));
  c=mix(c*(1.+.22*fine),tree*(1.+.3*close),wood*.88);
  c*=1.-.36*wet(w.y);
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
    vec3 snow=mix(vec3(.47,.60,.86),vec3(1.,.985,.95),sun)*(1.+.14*bend);
    vec3 rock=mix(vec3(.27,.29,.36),vec3(.63,.59,.55),sun)*(.8+.4*noise(w.xz*.05));
    c=mix(snow,rock,max(steep*.8,bare*.9));
    c=mix(c,mix(vec3(.07,.16,.19),vec3(.26,.40,.28),sun),wood*.92);
    c=mix(c,vec3(.30,.42,.66),max(iso(l.x,20.,0.)*.05,iso(l.x,100.,.2)*.13));
    c*=1.-.25*wet(w.y);
    c=mix(c,vec3(.74,.83,.95),.55*smoothstep(low+450.,low-150.,w.y)*smoothstep(1500.,9000.,d));
  } else {
    // A printed map: paper, soft grey relief, brown contours, pale green wood. No single trees.
    float sh=smoothstep(-.25,.9,dot(n,moon))*(1.-.25*dark);
    c=vec3(.955,.94,.895)*mix(.70,1.05,sh);
    c=mix(c,vec3(.74,.73,.75)*mix(.62,1.02,sh),steep*.55);
    c=mix(c,vec3(.78,.87,.70)*mix(.80,1.03,sh),wood*.85);
    c=mix(c,vec3(.58,.37,.20),max(iso(l.x,20.,0.)*.26,iso(l.x,100.,.2)*.62));
  }
  float far=max(smoothstep(.28,.487,length(w.xz)/side),smoothstep(.9,1.7,d/side)*.8);
  o=vec4(mix(air(c,w,d),sky(v.y),far),1.);
}`];
/** Trees per side of one patch, in points of the finer grid. A patch is drawn or left out as a whole. */
const PATCH = 96;
// One tree: a spire of one or three tiers, each two sides wide, turned towards the camera. Its height is the measured one, at the scale of the mountain.
// `keep`: with distance the later trees of a patch shrink away; the ground below has the colour of the wood.
const TREES = [`
layout(location=0) in vec4 at; layout(location=1) in vec2 tree;
uniform mat4 m; uniform vec3 eye,moon,right,corner,span; uniform float tiers,total,most,gone,side,low,fresh; out vec3 c; ${AIR}
void main(){
  vec3 p=corner+at.xyz*span; float h=tree.x*63.75,d=distance(p,eye),rank=float(gl_InstanceID)/total,keep=min(1.,most/(d*d));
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
  c=air(c*(1.-.3*wet(w.y)),w,d); c=mix(c,sky(a.y/d),max(smoothstep(.28,.487,length(w.xz)/side),smoothstep(.9,1.7,d/side)*.8));
  gl_Position=m*vec4(w,1);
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
void main(){ vec3 v=normalize(d),g=v*170.,c=floor(g); float s=0.; if(r(c)>.9965) s=smoothstep(.16,.0,length(fract(g)-.5))*r(c+7.); o=vec4(sky(v.y)+(look==0?vec3(.75,.82,1.):vec3(0))*s*smoothstep(.03,.25,v.y)*(1.-storm.x),1); }`];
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
in float x,t,end,deep; flat in float wide; uniform vec4 col; uniform vec2 cut; uniform float dots,arrows,reach,feather,wob,mul,len,taper,edge,ticks,time,flow,lit,dir; uniform vec3 mist; out vec4 o;
void main(){
  // A brush lifts off the paper: the line narrows to a point at both ends.
  float m=max(fwidth(t),1e-3),nib=taper>0.?mix(.28,1.,smoothstep(0.,taper,min(t,len-t))):1.,off=length(vec2(x/nib,max(end,max(cut.x-t,t-cut.y)/(wide*m))));
  off*=1.+wob*(sin(t*.043)+sin(t*.0171+1.7)+sin(t*.11+4.))*.33;
  if(off>1.) discard;
  float a=col.a*(1.-smoothstep(1.-max(1.4/wide,feather),1.,off)); vec3 c=col.rgb*(1.-edge*smoothstep(.3,.9,off));
  // The sign for a cable on a printed map: a fine line with short strokes across it.
  if(ticks>0.){ float s=exp2(ceil(log2(m*ticks))),k=abs(fract(t/s)-.5)*s/m,h=abs(x)*wide; a*=max(1.-smoothstep(.5,1.3,k),1.-smoothstep(.45,1.2,h)); }
  // Dots and arrows keep about the same size on the screen: their spacing doubles as the view moves away.
  if(dots>0.){ float s=exp2(ceil(log2(m*dots))); a*=1.-smoothstep(-.6,.6,abs(fract(t/s)-.5)*s/m-s/m*.24); }
  if(arrows>0.){ float s=exp2(ceil(log2(m*arrows))),k=abs(fract((t+abs(x)*wide*m*.7)/s)-.5)*s/m; c=mix(c,c*.18,.75*(1.-smoothstep(.7,1.7,k))*smoothstep(4.5,7.,wide)*(1.-smoothstep(.55,.75,abs(x)))); }
  // Trial: light that runs down the piste. Every pattern repeats after 4 seconds.
  if(flow>0.){ vec3 hi=mix(c,vec3(1.,.98,.92),.82);
    if(flow<1.5){ float ph=fract((t-time*105.)/420.),head=pow(ph,2.5)*(1.-smoothstep(.93,1.,ph)); c=mix(c*.8,hi,head*lit); a=min(1.,a*(1.+.4*head)); }
    else if(flow<2.5){ float sheen=pow(.5+.5*cos(6.2832*fract((t-time*100.)/400.)),2.),g=smoothstep(.95,.1,abs(x+.15)); c=mix(c*.72,hi,g*(.18+.82*sheen)*lit); }
    else if(flow>5.5){ // A lift: a fine cable, and small cabins that ride up it.
      float s=exp2(ceil(log2(m*44.))),k=abs(fract(t*dir/s-time*.5)-.5)*s/m,h=abs(x)*wide,car=(1.-smoothstep(6.,7.4,k))*(1.-smoothstep(4.,5.2,h));
      a=col.a*max(car,(1.-smoothstep(.7,1.5,h))*.85); c=mix(c,hi,car*.25*lit); }
    else if(flow>4.5){ // A trail of light: a faint track, and bright streaks with long tails that run down it.
      float ph=fract(t*dir/360.-time*.5),head=pow(ph,2.2)*(1.-smoothstep(.95,1.,ph)); c=mix(c,hi,head*head*.8*lit); a*=mix(mix(.6,.3,lit),1.,head); }
    else if(flow>3.5){ // Arrowheads that run down the piste, as on the guide line of a racing game. Between them only a faint track.
      float sp=max(13.,wide*3.4),s=exp2(ceil(log2(m*sp))),q=fract((t*dir-(1.-abs(x))*wide*m*1.1)/s-time),v=smoothstep(.42,.5,q)*(1.-smoothstep(.9,.98,q));
      c=mix(c,hi,v*smoothstep(.5,.95,q)*.7*lit); a*=mix(mix(.62,.26,lit),1.,v); }
    else { float ph=fract((t-time*40.)/80.),drop=smoothstep(0.,.25,ph)*(1.-smoothstep(.72,.8,ph)); c=mix(c*.9,hi,pow(ph/.8,3.)*drop*lit); a*=mix(.35,1.,drop); } }
  // Lines far behind what is looked at fade into the air, like the mountain under them.
  float k=smoothstep(reach*1.05,reach*2.3,deep); c=mix(c,mix(mist,c,.45),k); a*=1.-.3*k;
  o=mul>0.?vec4(mix(vec3(1),c,a),1):vec4(c,a);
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
 * Throws when the browser has no WebGL 2.
 */
export function createMountain(canvas, tags, onPick, panels = []) {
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
  let detail = null, low = 0, slow = false, late = 0, last = 0, resting = 0;
  // What falls, and the last camera it was drawn with. `few`: the share of it this computer can keep up with.
  let sky = null, falling = null, dirty = false, visible = true, few = 1, pace = 0, aired = 0;
  let P, buffers = [], relief = null, terrain = null, view = null, camera = null, flight = null, frame = 0, eye = null;
  let runs = new Map(), lifts = new Map(), style = { runs: new Map(), lifts: new Map(), names: [], route: null }, chosen = { ids: [], warn: false, at: 0 };
  let dress = 0, gear = null, near = false;
  let surface, lines, triangles = 0, signs = [], pointed = null, heights = null, ground_ = null, dark = null, coarse = 1, patches = [], places = [], held = new Map(), blocked = [], stood = '', close = [], resting_ = 0;
  const start = () => { P = { terrain: program(TERRAIN), stars: program(STARS), trees: program(TREES), gear: program(GEAR), line: program(LINE), glow: program(GLOW), dot: program(DOT) }; falling = null; };
  start();

  function upload(target, data) { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); }
  function texture(w, h, pairs) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, w, h, 0, gl.RG, gl.FLOAT, pairs);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return t;
  }
  /** Where the light comes from: the left of the first view, so every resort shows its shape. It stays put when the camera turns. */
  const moonlight = () => { const a = (view.from - 74) * RAD; return unit([Math.sin(a) * 0.766, 0.5, -Math.cos(a) * 0.766]); };
  /** Metres that each point lies below the edge of the shadow behind a ridge, 0 in the light. Every point looks at the one before it, going away from the moon. */
  function shadows() {
    const { h, step } = relief, m = moonlight(), top = Math.max(Math.abs(m[0]), Math.abs(m[2])), dx = m[0] / top, dz = m[2] / top, drop = (Math.hypot(dx, dz) * step * m[1]) / Math.hypot(m[0], m[2]);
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
      const corner = [x + (a - 0.5) * cell, y0, z + (b - 0.5) * cell], span = [size, Math.max(1, y1 - y0), size], data = new Uint16Array(found.length * 5), { step, side } = relief;
      found.forEach(({ px, pz, y, t, tint }, k) => {
        const o = Math.round((pz + side / 2) / step) * N + Math.round((px + side / 2) / step);
        data.set([(px - corner[0]) / span[0], (y - y0) / span[1], (pz - corner[2]) / span[2], clamp((dark[o] - t) / 20, 0, 1)].map((v) => Math.round(clamp(v, 0, 1) * 65535)), k * 5);
        data[k * 5 + 4] = Math.round(Math.min(255, t * 4)) | (Math.round(tint * 255) << 8);
      });
      const vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 10, 0); gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, true, 10, 8); gl.vertexAttribDivisor(1, 1);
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
  /** At most this many trees in one picture. */
  const most = () => (phone() ? 25_000 : 80_000) / (slow ? 3 : 1);
  function wood(storm) {
    const { x, y, z, lens: [fx, fy, ox, oy] } = eye, seen = [];
    // Trees thin out with the square of the distance, as the ground they stand on gets smaller. All of them where a tall one is 6 pixels high, none below 3.
    const pixel = 2 / (fy * canvas.clientHeight * Math.min(2, devicePixelRatio || 1)), tall_ = 15 / pixel, gone = tall_ / 3;
    for (const p of patches) {
      const v = sub(p.middle, eye.at), d = -dot(v, z), r = p.radius, near = Math.max(1, Math.hypot(...v) - r);
      if (near > gone || d < -r || Math.abs(fx * dot(v, x) - ox * d) > d + r * (fx + 1.1) || Math.abs(fy * dot(v, y) - oy * d) > d + r * (fy + 1.1)) continue;
      seen.push({ p, near });
    }
    if (!seen.length) return;
    const share = (all, near) => Math.min(1, all / near ** 2), limit = most();
    let all = (tall_ / 6) ** 2;
    for (let i = 0; i < 12; i++) { let n = 0; for (const { p, near } of seen) n += p.count * share(all, near); if (n <= limit) break; all *= Math.max(0.5, limit / n); }
    const { u } = P.trees;
    gl.useProgram(P.trees.p); gl.uniform1i(u.look, dress); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.moon, ...moonlight()); gl.uniform3f(u.right, ...x); gl.uniform1f(u.most, all); gl.uniform1f(u.gone, gone); gl.uniform1f(u.side, relief.side); gl.uniform1f(u.low, low); gl.uniform1f(u.fresh, +!!style.snow?.fresh); gl.uniform4f(u.storm, ...storm);
    for (const { p, near } of seen.sort((a, b) => a.near - b.near)) {
      const tiers = tall_ / near > 24 ? 3 : 1;
      gl.uniform3f(u.corner, ...p.corner); gl.uniform3f(u.span, ...p.span); gl.uniform1f(u.total, p.count); gl.uniform1f(u.tiers, tiers);
      gl.bindVertexArray(p.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * tiers, Math.ceil(p.count * share(all, near)));
    }
  }
  /** Puts the finer grid on the graphics card, or an empty one while there is none. */
  function refine() {
    plant();
    gl.deleteTexture(ground_); ground_ = detail ? texture(detail.w, detail.h, detail.pairs) : texture(1, 1, new Float32Array(2));
    if (!detail) return;
    // Smaller copies, each point the mean of four: seen from afar the fine one would flicker.
    let { w, h, pairs } = detail;
    for (let level = 1; level < 5; level++) {
      const a = w >> 1, b = h >> 1, half = new Float32Array(a * b * 2);
      for (let j = 0, o = 0; j < b; j++) for (let i = 0; i < a; i++) for (let c = 0; c < 2; c++, o++) { const p = (2 * j * w + 2 * i) * 2 + c, q = p + 2 * w; half[o] = (pairs[p] + pairs[p + 2] + pairs[q] + pairs[q + 2]) / 4; }
      gl.texImage2D(gl.TEXTURE_2D, level, gl.RG32F, a, b, 0, gl.RG, gl.FLOAT, half);
      [w, h, pairs] = [a, b, half];
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
  }
  /** A point on a lift's cable, `d` metres from its first station, and the way the cable runs there. */
  const onCable = (o, d) => { const n = o.path.length - 1, u = clamp(d / o.span, 0, 1) * n, i = Math.min(n - 1, u | 0), t = u - i, a = o.path[i], b = o.path[i + 1], q = unit([b[0] - a[0], 0, b[2] - a[2]]); return { at: a.map((v, k) => v + (b[k] - v) * t), along: [q[0], q[2]] }; };
  /** Pylons and stations stand still and are sent once; what rides the cable gets a buffer of its own, filled again for every picture. */
  function furnish(all) {
    if (gear) { for (const g of [gear.fixed, gear.riding]) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.buffer); } }
    const fixed = [], { ground } = relief, box = (list, at, along, size, kind) => list.push(...at, ...along, ...size, kind);
    for (const { o, pylons } of all) {
      o.span = Math.hypot(o.path.at(-1)[0] - o.path[0][0], o.path.at(-1)[2] - o.path[0][2]) || 1;
      for (const d of [0, o.span]) { const { at, along } = onCable(o, d), y = ground(at[0], at[2]); box(fixed, [at[0], y + 2.5, at[2]], along, [11, 5, 8], 2); }
      // Pylons stand where the map has them; where it has none, one about every 150 m.
      const posts = Math.floor(o.span / 150), first = o.path[0], run = unit([o.path.at(-1)[0] - first[0], 0, o.path.at(-1)[2] - first[2]]);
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
      const gap = ride === 'cabin' ? 70 : ride === 'chair' ? 45 : 30, pace = ride === 'cabin' ? 5 : ride === 'chair' ? 3.5 : 3, moved = style.lifts.get(id) ? (seconds * pace) % gap : 0, rises = o.path.at(-1)[1] > o.path[0][1];
      for (const side of [1, -1]) for (let d = moved; d < o.span - 8; d += gap) {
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
    ride(window.__flowTime ?? performance.now() / 1000);
    gl.useProgram(P.gear.p); gl.uniform1i(u.look, dress); gl.uniformMatrix4fv(u.m, false, eye.m); gl.uniform3f(u.eye, ...eye.at); gl.uniform3f(u.moon, ...moonlight()); gl.uniform1f(u.gone, gone * 1.6); gl.uniform4f(u.storm, ...storm);
    for (const g of [gear.fixed, gear.riding]) { gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, g.count); }
  }
  function build() {
    for (const b of buffers) gl.deleteBuffer(b);
    gl.deleteVertexArray(surface ?? null); gl.deleteVertexArray(lines ?? null); buffers = [];
    const { h, step, side, ground, place } = relief, skip = coarse = phone() ? 2 : 1, n = Math.floor((N - 1) / skip) + 1, points = new Float32Array(n * n * 3), corners = new Uint32Array((n - 1) ** 2 * 6);
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i * skip, b = j * skip, k = b * N + a;
      points[o++] = a * step - side / 2; points[o++] = h[k]; points[o++] = b * step - side / 2;
    }
    for (let j = 0, o = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; corners[o++] = a; corners[o++] = a + n; corners[o++] = a + 1; corners[o++] = a + 1; corners[o++] = a + n; corners[o++] = a + n + 1; }
    triangles = corners.length;
    surface = gl.createVertexArray(); gl.bindVertexArray(surface); upload(gl.ARRAY_BUFFER, points);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    upload(gl.ELEMENT_ARRAY_BUFFER, corners);
    const both = new Float32Array(N * N * 2); dark = shadows();
    for (let i = 0; i < N * N; i++) { both[2 * i] = h[i]; both[2 * i + 1] = dark[i]; }
    gl.deleteTexture(heights); heights = texture(N, N, both);
    low = Infinity; for (const o of [...terrain.pistes, ...terrain.lifts]) for (const p of [o.line[0], o.line.at(-1)]) low = Math.min(low, ground(...place(p)));
    refine();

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
    const traces = terrain.pistes.map((r) => trace(r.line)), stations = terrain.lifts.flatMap((l) => [l.line[0], l.line.at(-1)].map(place));
    for (const { flat } of traces) for (const back of [false, true]) {
      // Rounding a bend moves a piste away from the ones that start or end on it: those follow, so junctions stay closed.
      const at = (i) => flat[back ? flat.length - 1 - i : i], [x, z] = at(0);
      let best = JOIN, to = null;
      for (const o of traces) if (o.flat !== flat) for (let i = 1; i < o.flat.length; i++) {
        const [a, b] = o.flat[i - 1], [c, d] = o.flat[i], t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), 0, 1), q = [a + (c - a) * t, b + (d - b) * t], far = Math.hypot(q[0] - x, q[1] - z);
        if (far < best) { best = far; to = q; }
      }
      if (to) [1, 0.65, 0.35, 0.12].slice(0, flat.length - 1).forEach((k, i) => { const p = at(i); p[0] += (to[0] - x) * k; p[1] += (to[1] - z) * k; });
      else {
        // The last steps to a lift are often not on the map.
        const near = stations.map((s) => [Math.hypot(s[0] - x, s[1] - z), s]).sort((p, q) => p[0] - q[0])[0];
        if (near && near[0] > 1 && near[0] < WALK) flat[back ? 'push' : 'unshift']([...near[1]]);
      }
    }
    runs = new Map(terrain.pistes.map((r, i) => [r.id, { ...add(traces[i], r.lengthM), flatAt: r.flatAt, steepAt: r.steepAt }]));
    lifts = new Map(terrain.lifts.map((l) => [l.id, add(trace(l.line, true), l.lengthM, true)]));
    furnish(terrain.lifts.map((l) => ({ id: l.id, pylons: l.pylons, o: lifts.get(l.id), ride: /gondola|cable|funicular/.test(l.type ?? '') ? 'cabin' : /chair/.test(l.type ?? '') ? 'chair' : 'drag' })));
    places = [...runs.values(), ...lifts.values()].flatMap((o) => o.path.filter((_, i) => i % 4 === 0 || i === o.path.length - 1));
    lines = gl.createVertexArray(); gl.bindVertexArray(lines); upload(gl.ARRAY_BUFFER, new Float32Array(data));
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 3, 36]].forEach(([at, size, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 48, from); });
  }

  function look(c = camera) {
    const a = c.from * RAD, e = c.above * RAD, middle = [c.x, c.y, c.z];
    const at = [c.x + Math.sin(a) * Math.cos(e) * c.far, c.y + Math.sin(e) * c.far, c.z - Math.cos(a) * Math.cos(e) * c.far];
    const z = unit(sub(at, middle)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(17 * RAD), wide = canvas.clientWidth / canvas.clientHeight;
    const near = c.far * 0.03, end = 60_000, ox = phone() ? 0 : -0.02, oy = phone() ? 0.02 : tall() ? -0.38 : -0.04;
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
    if (!(style.route ? [routePoints()[0], routePoints().at(-1)] : gates).some(hidden)) return first;
    // On a small window that would make the resort tiny; the picture can be moved, so it stays readable instead.
    const aside = whole(gates, Math.min(0.42, 500 / canvas.clientWidth));
    return aside.far > first.far * 1.3 ? first : aside;
  };
  const whole = (gates, left) => {
    if (style.route) return frameOf(routePoints(), view.from, view.above, 3000, left);
    const all = [...runs].filter(([id]) => !style.focus || style.focus.has(id)), open = all.filter(([id]) => (style.runs.get(id)?.look ?? 'closed') !== 'closed'), shown = (open.length ? open : all).map(([, r]) => r);
    return frameOf([...shown.flatMap((r) => r.path.filter((_, i) => i % 6 === 0)), ...gates], view.from, view.above, style.focus ? 3600 : 6000, left);
  };
  const partOf = (o, a, b) => { const n = o.path.length - 1, [i, j] = [a, b].sort((x, y) => x - y).map((v) => clamp(Math.round((v / o.length) * n), 0, n)); return o.path.slice(i, j + 1); };
  const routePoints = () => style.route.flatMap((p) => partOf(lineOf(p.id), p.from, p.to));

  /** Fewer pixels while it moves, on computers that would stutter otherwise. */
  const scale = () => (slow && late ? 1 : Math.min(2, devicePixelRatio || 1));
  /** metres: half the width on the ground. dots, arrows: about how many pixels apart. */
  function stroke(o, colour, alpha, thin, { metres = 0, extra = 0, cut = [-1, 1e9], dots = 0, arrows = 0, behind = 0, feather = 0, wob = 0, mode = '', full = false, taper = 0, edge = 0, ticks = 0, flow = 0, lit = 1, up = false } = {}) {
    const { u } = P.line, k = scale(), slim = phone() && metres && !full ? 0.55 : 1; // pistes, not lifts, are thinner on a phone; a band is not, or it would be a thin line again
    gl.uniform2f(u.cut, ...cut); gl.uniform1f(u.dots, dots * k); gl.uniform1f(u.arrows, arrows * k); gl.uniform1f(u.thin, thin * k * slim); gl.uniform1f(u.extra, extra * k * (phone() ? 0.6 : 1));
    gl.uniform1f(u.metres, (metres * slim * eye.lens[1] * canvas.height) / 2); gl.uniform1f(u.feather, feather); gl.uniform1f(u.len, o.length); gl.uniform1f(u.flow, flow); gl.uniform1f(u.dir, (o.path.at(-1)[1] > o.path[0][1]) === up ? 1 : -1); gl.uniform1f(u.lit, lit); gl.uniform1f(u.time, clock); gl.uniform1f(u.taper, taper); gl.uniform1f(u.edge, edge); gl.uniform1f(u.ticks, ticks * k); gl.uniform1f(u.wob, wob); gl.uniform1f(u.mul, +(mode === 'mul'));
    if (mode === 'mul') gl.blendFunc(gl.DST_COLOR, gl.ZERO); if (mode === 'add') gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    // Faint where a ridge hides it, so a piste never seems to end.
    if (behind) { gl.disable(gl.DEPTH_TEST); gl.uniform4f(u.col, ...colour, behind); gl.drawArrays(gl.TRIANGLE_STRIP, o.first, o.count); gl.enable(gl.DEPTH_TEST); }
    gl.uniform4f(u.col, ...colour, alpha); gl.drawArrays(gl.TRIANGLE_STRIP, o.first, o.count);
    if (mode) gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  function glow(o, colour, strength, size, to = 1e9, from = -1) {
    const { u } = P.glow;
    gl.uniform3f(u.col, ...colour.map((v) => v * strength)); gl.uniform1f(u.size, size * scale()); gl.uniform1f(u.to, to); gl.uniform1f(u.from, from); gl.drawArrays(gl.POINTS, o.first, o.count);
  }
  function draw(now) {
    const w = Math.round(canvas.clientWidth * scale()), h = Math.round(canvas.clientHeight * scale());
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    eye = look({ ...camera, above: clear() }); clock = window.__flowTime ?? (now / 1000) % 4;
    const storm = [strength(sky), sky ? (sky.rainMm ? sky.lineM ?? 1e5 : -1e5) : 0, sky?.cloudM ?? 0, camera.far];
    if (sky) { falling ??= createWeather(gl, program); falling.open(w, h); }
    gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    // Trees first: what they cover, the costlier ground does not have to draw.
    // The printed map shows wood as a colour, not as trees.
    if (patches.length && dress !== 2) wood(storm);
    gl.useProgram(P.terrain.p); gl.uniform1i(P.terrain.u.look, dress); gl.uniformMatrix4fv(P.terrain.u.m, false, eye.m); gl.uniform3f(P.terrain.u.eye, ...eye.at); gl.uniform1f(P.terrain.u.side, relief.side); gl.uniform1f(P.terrain.u.cell, relief.step); gl.uniform1i(P.terrain.u.heights, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, heights); gl.uniform1i(P.terrain.u.ground, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ground_); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(P.terrain.u.low, low); gl.uniform4f(P.terrain.u.inset, detail?.x ?? 0, detail?.z ?? 0, detail?.cell ?? 0, 0);
    gl.uniform3f(P.terrain.u.moon, ...moonlight()); gl.uniform4f(P.terrain.u.depth, ...(style.snow?.depth ?? [200, 200, 0, 1])); gl.uniform1f(P.terrain.u.fresh, +!!style.snow?.fresh); gl.uniform4f(P.terrain.u.storm, ...storm);
    gl.bindVertexArray(surface); gl.drawElements(gl.TRIANGLES, triangles, gl.UNSIGNED_INT, 0);
    machinery(storm);
    gl.useProgram(P.stars.p); gl.uniform1i(P.stars.u.look, dress); gl.uniform3f(P.stars.u.right, ...eye.x); gl.uniform3f(P.stars.u.up, ...eye.y); gl.uniform3f(P.stars.u.ahead, ...eye.z.map((v) => -v)); gl.uniform4f(P.stars.u.lens, ...eye.lens); gl.uniform4f(P.stars.u.storm, ...storm); gl.drawArrays(gl.TRIANGLES, 0, 3);

    const { GOLD, WARN, PALE, LIFT, NIGHT, MIST } = TONES[dress];
    const line = () => { gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.m, false, eye.m); gl.uniform2f(P.line.u.px, w / 2, h / 2); gl.uniform1f(P.line.u.reach, camera.far); gl.uniform3f(P.line.u.mist, ...MIST); };
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(lines); line();
    // What is not asked about steps back: everything but the route, or the other parts of the resort.
    const inside = (id) => !style.focus || style.focus.has(id), soft = (id) => (style.route ? 0.4 : !inside(id) ? 0.3 : style.loud && !style.loud.has(id) ? style.hush : 1);
    const look_ = (id) => style.runs.get(id)?.look ?? 'closed', gradeOf = (id) => style.runs.get(id)?.grade, isOpen = (id) => look_(id) !== 'closed';
    const colourOf = (id) => (style.grades ? GRADES[gradeOf(id)] ?? PALE : look_(id) === 'good' ? GOLD : PALE), dark = (id) => style.grades && gradeOf(id) === 'black';
    for (const [id, l] of lifts) if (!style.lifts.get(id)) stroke(l, LIFT, 0.4 * soft(id), 0.9, { dots: 7 });
    for (const [id, r] of runs) if (!isOpen(id)) stroke(r, dark(id) || !style.grades ? PALE : colourOf(id), 0.62 * soft(id), 1.1, { dots: 7 });
    // As on a printed map: first a dark edge under everything that is open, then the colours, so crossings stay clean. The best on top.
    const open = [...runs].filter(([id]) => isOpen(id)).sort(([a], [b]) => (look_(a) === 'good') - (look_(b) === 'good'));
    // By night the pistes that suit are lit, and their light falls on the snow beside them.
    if (dress === 0 && !style.grades && !style.route) { gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.m, false, eye.m); gl.blendEquation(gl.MAX); for (const [id, r] of open) if (look_(id) === 'good') glow(r, GOLD, 0.42 * soft(id), phone() ? 30 : 52); gl.blendEquation(gl.FUNC_ADD); line(); }
    const best = (id) => style.grades || look_(id) === 'good';
    // Dyed into the snow: a soft band that keeps the shading of the ground under it (by night, light that falls on it), and a fine line to read.
    // A black piste cannot be light, so by night its band is pale.
    // Each look draws its lines its own way.
    const small = phone();
    if (FLOW) {
      const shape = (id) => ({ metres: HALF * (best(id) ? 1.25 : 0.8), full: true }), thin = (id) => (best(id) ? (FLOW === 4 ? 3.2 : 2.4) : FLOW === 4 ? 2.2 : 1.5);
      if (!dress) for (const [id, r] of open) if (best(id)) stroke(r, colourOf(id), 0.3 * soft(id), 4.5, { metres: HALF * 2, feather: 0.75, mode: 'add', full: true });
      for (const [id, r] of open) stroke(r, NIGHT, (dress ? 0.22 : 0.5) * soft(id), thin(id), { ...shape(id), extra: 2, feather: 0.75 });
      for (const [id, r] of open) stroke(r, colourOf(id), soft(id), thin(id), { ...shape(id), flow: FLOW, lit: best(id) ? 1 : 0.4, feather: 0.2, behind: 0.15 * soft(id) });
    } else if (dress === 1) {
      // Day, a painted map: one stroke of a loaded brush. It breathes in width, is darker at its rim, and lifts to a point at both ends. A soft shadow sets it on the snow.
      const brush = (id) => ({ metres: HALF * (best(id) ? 1.15 : 0.6), wob: 0.3, taper: 70, full: true }), thin = (id) => (best(id) ? (small ? 2.5 : 2.3) : small ? 1.45 : 1.35);
      for (const [id, r] of open) stroke(r, NIGHT, 0.16 * soft(id), thin(id), { ...brush(id), extra: 2.6, feather: 0.85 });
      for (const [id, r] of open) stroke(r, colourOf(id), (best(id) ? 0.93 : 0.8) * soft(id), thin(id), { ...brush(id), feather: 0.28, edge: 0.32, arrows: 70, behind: 0.2 * soft(id) });
    } else if (dress === 2) {
      // The printed map: ink. A crisp line with the paper kept clear around it, so the contours stop short of it.
      const ink = (id) => ({ metres: HALF * (best(id) ? 0.7 : 0.35), full: true }), thin = (id) => (best(id) ? 1.7 : 1);
      for (const [id, r] of open) stroke(r, PAPER, 0.85 * soft(id), thin(id), { ...ink(id), extra: small ? 2.6 : 1.8 });
      for (const [id, r] of open) stroke(r, colourOf(id), soft(id), thin(id), { ...ink(id), arrows: 70, behind: 0.2 * soft(id) });
    } else {
      // Night: light. It falls on the snow in a soft pool and fades out towards both ends; a bright thread runs in it. A black piste cannot be light, so its pool is pale.
      const pool = (id) => (best(id) ? 0.6 : 0.26) * soft(id);
      for (const [id, r] of open) stroke(r, dark(id) ? PALE : colourOf(id), pool(id), best(id) ? (small ? 4.2 : 3.4) : small ? 2.8 : 2.6, { metres: HALF * 1.8, feather: 0.7, mode: 'add', taper: 90, full: true });
      for (const [id, r] of open) if (dark(id)) stroke(r, EDGE, 0.8 * soft(id), 1.25, { metres: HALF * 0.3, extra: 1 });
      for (const [id, r] of open) stroke(r, colourOf(id), soft(id), best(id) ? (small ? 1.15 : 1.25) : small ? 0.7 : 0.9, { metres: HALF * (best(id) ? 0.3 : 0.2), arrows: 70, behind: 0.2 * soft(id), taper: 50, full: true });
    }
    for (const [id, r] of runs) { const { mark } = (!style.grades && !style.route && inside(id) && style.runs.get(id)) || {}; if (mark) stroke(r, WARN, Math.min(1, 1.7 * soft(id)), 1.7, { metres: HALF * 0.6, feather: 0.35, cut: mark === 'flat' ? r.flatAt : r.steepAt, behind: 0.3 * soft(id) }); }
    // A lift is a cable: thin and straight, with a soft shadow in place of an edge. On the printed map it is the map-maker's sign, a fine line with strokes across it.
    for (const [id, l] of lifts) if (style.lifts.get(id)) { const dim = soft(id); if (dress === 2) { stroke(l, PAPER, 0.8 * dim, 0.6, { extra: near ? 1.2 : 3.6 }); stroke(l, LIFT, dim, 0.6, { extra: near ? 0 : 2.4, ticks: near ? 0 : 9, behind: 0.3 * dim }); } else { stroke(l, NIGHT, 0.3 * dim, 0.75, { extra: 2.2, feather: 0.8 }); stroke(l, LIFT, (near ? 0.7 : 1) * dim, near ? 0.5 : 0.75, { behind: 0.3 * dim }); } }
    const over = pointed && !chosen.ids.includes(pointed) ? lineOf(pointed) : null;
    if (over) { stroke(over, EDGE, 0.95, 2.1, { metres: lifts.has(pointed) ? 0 : HALF, extra: 1.6, behind: 0.3 }); stroke(over, lifts.has(pointed) ? LIFT : dark(pointed) ? GRADES.black : colourOf(pointed), 1, 2.1, { metres: lifts.has(pointed) ? 0 : HALF, arrows: lifts.has(pointed) ? 0 : 70 }); }
    const t = still.matches ? 1 : Math.min(1, (now - chosen.at) / 1100), drawn = 1 - (1 - t) ** 3, first = chosen.ids[0], picked = chosen.ids.map(lineOf).filter(Boolean), lift = lifts.has(first), on = lift ? LIFT : style.grades ? colourOf(first) : chosen.warn ? WARN : GOLD;
    gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.m, false, eye.m); gl.blendEquation(gl.MAX);
    for (const r of picked) glow(r, dark(first) && !lift ? PALE : on, 0.42, phone() ? 36 : 64, r.length * drawn);
    gl.blendEquation(gl.FUNC_ADD); line();
    if (style.route) {
      const cut = (p) => [Math.min(p.from, p.to) - 1, Math.max(p.from, p.to) + 1];
      for (const p of style.route) stroke(lineOf(p.id), NIGHT, 0.85, 3, { metres: lifts.has(p.id) ? 0 : HALF, extra: 1.8, cut: cut(p) });
      for (const p of style.route) stroke(lineOf(p.id), lifts.has(p.id) ? LIFT : GOLD, 1, lifts.has(p.id) ? 2.2 : 3, { metres: lifts.has(p.id) ? 0 : HALF, arrows: lifts.has(p.id) ? 0 : 56, cut: cut(p), behind: 0.5 });
    }
    const wide = { metres: lift ? 0 : HALF }, cutAt = (r) => [-1, r.length * drawn + 0.1];
    for (const r of picked) stroke(r, NIGHT, 0.7, 2.6, { ...wide, extra: 3.2, cut: cutAt(r) });
    for (const r of picked) stroke(r, EDGE, 1, 2.6, { ...wide, extra: 1.7, cut: cutAt(r), behind: 0.35 });
    for (const r of picked) stroke(r, on, 1, 2.6, { ...wide, arrows: lift ? 0 : 56, cut: cutAt(r), behind: 0.3 });
    gl.useProgram(P.dot.p); gl.uniformMatrix4fv(P.dot.u.m, false, eye.m); gl.uniform1f(P.dot.u.from, -1); gl.uniform1f(P.dot.u.to, 1e9); gl.uniform3f(P.dot.u.col, ...LIFT);
    for (const [id, l] of lifts) if (style.lifts.get(id)) {
      const big = id === pointed || chosen.ids.includes(id);
      gl.uniform1f(P.dot.u.size, (big ? 13 : 9) * scale() * (phone() ? 0.75 : 1)); gl.uniform1f(P.dot.u.alpha, soft(id));
      for (const at of [l.first, l.first + l.count - 2]) gl.drawArrays(gl.POINTS, at, 1);
    }
    gl.depthMask(true);
    if (sky) falling.close();
    names();
    return t < 1;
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
    blocked = panels.map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height && r.top < o.bottom && r.bottom > o.top).map((r) => [r.left - o.left - 8, r.top - o.top - 8, r.right - o.left + 8, r.bottom - o.top + 8]);
  }
  /** Where the sign of a camera may stand, in pixels from its place. */
  const ASIDE = [[0, 0], [0, -22], [22, 0], [-22, 0], [0, 22], [20, -20], [-20, -20], [34, 0], [-34, 0], [0, -38]];
  /** On a phone, from this distance on there is room for every name. */
  const CLOSE = 2400;
  /**
   * Names on their lines and signs at their places. A name keeps its place on the ground: when a panel, a ridge or another name covers it, it fades out there and comes back there.
   * Only one that cannot be seen anyway gets another place, and only once the picture is at rest. What shows is harder to hide than what is hidden is to show, so nothing flickers at an edge.
   * Closed pistes get their names close up, or when pointed at.
   */
  function names(rest = false) {
    const w = canvas.clientWidth, h = canvas.clientHeight, small = phone(), taken = [], count = new Map(), seen = camera_();
    rest ||= !held.size || seen === stood; stood = seen; signs = [];
    close = [3600, CLOSE].map((far, i) => camera.far < far * (close[i] ? 1.05 : 1));
    const isOn = (n) => n.chosen || n.ids?.some((id) => chosen.ids.includes(id)), isAt = (n) => pointed !== null && (n.id === pointed || n.ids?.includes(pointed));
    const all = style.names.map((n, i) => {
      const nth = count.get(n.id) ?? 0, key = `${n.id}|${nth}`; count.set(n.id, nth + 1);
      return { n, i, key, was: held.get(key), on: isOn(n), at: isAt(n) };
    });
    const first = ({ n, on }) => (on ? 0 : n.letter || (small && n.number) ? 1 : 2);
    all.sort((a, b) => first(a) - first(b) || !!b.was?.shown - !!a.was?.shown || a.i - b.i);
    const keep = new Map([...tags.children].map((e) => [e.dataset.key, e])), now = new Map(), out = [];
    for (const { n: item, key, was, on, at: over } of all) {
      const { text, ids = [], kind, at, part, number, letter, icon, minor } = item, forced = on || over;
      // A phone shows the whole mountain in a few centimetres: names there wait until it is closer.
      const wanted = !(minor && !on && camera.far > (small ? CLOSE : 3000)) && !(small && !on && !letter && !number && !item.always && kind !== 'camera' && camera.far > 5600);
      if (!wanted && !forced && !was) continue;
      const path = at ? [spot(at)] : part ? partOf(lineOf(part.id), part.from, part.to) : ids.map(lineOf).filter(Boolean).reduce((a, l) => (l.path.length > a.length ? l.path : a), []);
      if (!path.length) continue;
      const sign = letter || icon || number, mark = letter ? 20 : (number ? 20 : 0) + (icon ? 18 : 0) + (number && icon ? 5 : 0) || 8, high = small ? (on ? 24 : 20) : on ? 30 : 24;
      const full = !sign || on || (number ? !icon && (!small || close[1]) : (close[0] || item.always) && !letter && kind !== 'camera'), raised = !sign || (number && !small && !icon);
      const wide = (open) => mark + (open ? widthOf(text, on) + (letter ? 7 : 6) : 0) + (open || !letter ? (sign && !open ? 6 : 16) : 0);
      const place = (f) => {
        const p3 = kind === 'camera' ? path[0] : path[Math.round(f * (path.length - 1))], p = project(p3);
        if (kind === 'camera') { p[0] += ASIDE[f][0]; p[1] += ASIDE[f][1]; }
        // The mark of a sign stays where it is when its name opens, so the pointer does not lose it.
        const left = (open) => (letter ? p[0] - (open ? 18 : 10) : raised ? p[0] - wide(open) / 2 : p[0] - mark / 2 - (open ? 8 : 3));
        return { f, p3, behind: p[2] < 0, left, x: left(full), y: letter ? p[1] - 18 : raised ? p[1] - high / 2 - 7 : p[1] };
      };
      /** What hides it at a place: 'panel', 'name', 'away', or nothing. */
      const hidden = ({ p3, behind, x, y }, shown) => {
        const long = wide(full), more = shown ? -4 : 0, edge = shown ? -long : 6;
        const [side, up] = small && number && !full ? [0, -1] : [small ? 10 : 6, 3], box = [x - side - more, y - high / 2 - up - more, x + long + side + more, y + high / 2 + up + more], hits = ([a, b, c, d]) => box[0] < c && box[2] > a && box[1] < d && box[3] > b;
        if (behind || x < edge || x + long > w - edge || y < (shown ? -high : 14) || y > h - (shown ? -high : 16) || (!on && !letter && !inSight(p3, shown ? 45 : 12))) return 'away';
        if (blocked.some(([a, b, c, d]) => hits(shown ? [a + 6, b + 6, c - 6, d - 6] : [a, b, c, d]))) return 'panel';
        return taken.some(hits) ? 'name' : (taken.push(box), '');
      };
      let spot_ = was && place(was.f), why = !spot_ ? 'new' : wanted ? hidden(spot_, was.shown) : 'unwanted';
      if (forced || (wanted && rest && !was?.shown) ? why === 'new' || (why && why !== 'panel' && why !== 'unwanted' && !was?.shown) : false) {
        const spots = kind === 'camera' ? [...ASIDE.keys()] : path.length === 1 ? [0] : [0.5, 0.36, 0.64, 0.22, 0.78, 0.1, 0.9, ...(small && number ? [0.02, 0.98] : [])];
        for (const f of spots) { const s = place(f); if (!hidden(s, false)) { spot_ = s; why = wanted ? '' : 'unwanted'; break; } }
        // Whatever is pointed at shows its name, if need be over others.
        if (!spot_ && over) spot_ = spots.map(place).find((s) => !s.behind && s.x > 6 && s.x + wide(true) < w - 6 && s.y > 14 && s.y < h - 16) ?? null;
      }
      if (!spot_) continue;
      const shown = !why || (over && !spot_.behind), open = full || over;
      now.set(key, { f: spot_.f, shown: !why });
      const x = forced && !raised && !letter ? Math.min(spot_.left(open), w - 7 - wide(open)) : spot_.left(open);
      if (shown) signs.push({ id: item.id, x, y: spot_.y, to: x + wide(open), half: high / 2 });
      out.push([item, key, x, spot_.y - high / 2, on, open, over && !on, shown]);
    }
    held = now;
    // One element for each name, which only changes its look, so that it can fade.
    const elements = out.map(([{ text, kind, grade, number, letter, icon }, key, x, y, on, open, over, shown]) => {
      const s = keep.get(key) ?? document.createElement('span'), look = [text, kind, grade, number, letter, icon, open].join('|');
      if (s.dataset.look !== look) {
        s.replaceChildren(); s.dataset.key = key; s.dataset.look = look;
        const mark = (c, words = '') => { const e = document.createElement('i'); e.className = c; e.textContent = words; s.append(e); };
        if (letter) mark('pin', letter); else if (number) mark(`number ${kind}`, number);
        if (icon) mark(`ride ${icon}`); else if (!letter && !number) mark(`grade ${grade ?? ''}`);
        if (open) s.append(text);
      }
      s.className = [kind, on && 'on', over && 'over', open ? 'open' : 'bare', !shown && 'off'].filter(Boolean).join(' ');
      s.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      return s;
    });
    // Moving an element in the page would restart its fade, so new ones are only added and old ones removed.
    const stay = new Set(elements);
    for (const e of [...tags.children]) if (!stay.has(e)) e.remove();
    for (const e of elements) if (!e.parentNode) tags.append(e);
    clearTimeout(resting_); if (!rest) resting_ = setTimeout(() => { if (eye && relief) names(true); }, 260);
  }
  const camera_ = () => JSON.stringify(camera);
  const signAt = (x, y, more = 4) => {
    const off = (s) => Math.hypot(Math.max(0, s.x - x, x - s.to), Math.max(0, Math.abs(y - s.y) - s.half));
    return signs.map((s) => [off(s), s.id]).filter(([d]) => d <= more).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  };
  /** The piste or lift under a place in the picture. Open ones win when several are close. */
  function lineAt(x, y, within) {
    let best = null, near = within;
    // What is closed is easy to miss, so a finger has to be nearer to it; otherwise no place would count as empty.
    const shut = within > 30 ? 18 : 6;
    const w = canvas.clientWidth, width = (d) => Math.max(0, (HALF * eye.lens[1] * canvas.clientHeight) / 2 / d - 4);
    const search = (all, more) => { for (const [id, o] of all) for (const p of o.path) { const s = project(p); if (s[2] < 0 || Math.abs(s[0] - x) > w / 4) continue; const d = Math.hypot(s[0] - x, s[1] - y) - (o.flatAt === undefined ? 0 : width(s[2])) + more(id); if (d < near && inSight(p)) { near = d; best = id; } } };
    search(runs, (id) => ({ good: 0, plain: 2 })[style.runs.get(id)?.look] ?? shut);
    search(lifts, (id) => (style.lifts.get(id) ? 1 : shut));
    return best;
  }
  /** For a finger, what lies right under it comes first, then lines and signs further around it. */
  const under = (x, y, within) => signAt(x, y) ?? lineAt(x, y, within) ?? signAt(x, y, within);

  const next = () => { if (!frame && relief && !gl.isContextLost()) frame = requestAnimationFrame(tick); };
  const kick = () => { dirty = true; next(); };
  // Cabins move slowly: twelve pictures a second are enough, and none while nobody can see them.
  setInterval(() => { if (near && visible && !still.matches && !document.hidden && window.__flowTime === undefined) kick(); }, 80);
  window.__kick = kick;
  if (FLOW) { setInterval(() => window.__flowTime === undefined && kick(), 40); }
  function tick(now) {
    frame = 0;
    if (!canvas.clientWidth) return;
    if (dirty) { dirty = false; paint(now); }
    if (!sky || !falling) return;
    falling.draw(now, sky, eye, camera.far, (phone() ? 18_000 : 42_000) * few);
    if (still.matches || !visible) return;
    // Fewer of them where the pictures come too slowly.
    const gap = now - aired; aired = now; pace = gap < 250 ? pace * 0.95 + gap * 0.05 : 0;
    if (pace > 26 && few > 0.2) { few /= 2; pace = 0; }
    next();
  }
  function paint(now) {
    const took = now - last; last = now;
    late = took < 250 ? late * 0.8 + took * 0.2 : late && 1;
    if (late > 36) slow = true;
    if (slow) { late ||= 1; clearTimeout(resting); resting = setTimeout(() => { late = 0; last = 0; kick(); }, 220); }
    if (flight) {
      const t = still.matches ? 1 : clamp((now - flight.at) / flight.ms, 0, 1), e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      for (const k in flight.to) camera[k] = flight.start[k] + (flight.to[k] - flight.start[k]) * e;
      if (t === 1) flight = null;
    }
    if (draw(now) || flight) kick();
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
  function fly(to, ms = 1100) {
    const turn = (((to.from ?? camera.from) - camera.from + 540) % 360 + 360) % 360 - 180;
    flight = { start: { ...camera }, to: { ...camera, ...to, from: camera.from + turn }, at: performance.now(), ms }; kick();
  }
  const reach = (far) => clamp(far, 1500, relief.side);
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
    if (!camera || scrollY > 0) return;
    const now = performance.now(), delta = e.deltaY * [1, 18, 400][e.deltaMode], out = delta > 0 && camera.far >= relief.side * 0.995;
    if (out && now - zooming > 300 && !e.ctrlKey) return;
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
  canvas.addEventListener('webglcontextrestored', () => { buffers = []; gear = null; start(); surface = lines = undefined; heights = ground_ = null; patches = []; if (relief) { build(); kick(); } });
  const resized = new ResizeObserver(() => { measure(); kick(); });
  for (const e of [canvas, ...panels]) resized.observe(e);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && sky) next(); }).observe(canvas);

  return {
    /** Shows another resort. `next` as in show(). */
    async load(t, first, next) {
      const r = await readRelief(`terrain/${t.resort}.relief.gz`);
      relief = r; terrain = t; detail = null; view = first; style = next; flight = null; chosen = { ids: [], warn: false, at: 0 };
      pointed = null; held = new Map(); build(); measure(); camera = home(); kick();
      // The mountain is there already; the finer part follows when it has arrived.
      readDetail(`terrain/${t.resort}.detail.gz`).then((d) => { if (d && terrain === t) { detail = d; refine(); kick(); } }, (e) => console.warn(e));
    },
    /** runs: id -> { look: 'good' | 'plain' | 'closed', mark: 'flat' | 'steep' | null, grade }; lifts: id -> running; names: [{ id, text, ids | at | part, kind, grade, number, letter, icon, minor }], most important first, minor ones only close up, `always` ones on a phone too; grades: colour by grade; route: [{ id, from, to }] or null, the rest then steps back; focus: ids to look at, or null for all; loud: ids drawn in full, the others as strong as `hush`, or null for all; snow: { depth: [cm at the base, cm at the top, height of the base, height of the top] or null when not reported, fresh: snow on the trees }. */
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
    zoom: (k) => { if (!relief) return; const far = reach(camera.far * k), y = relief.ground(camera.x, camera.z); fly({ far, y: k < 1 ? y + ((camera.y - y) * far) / camera.far : camera.y }, 420); },
    turn: (degrees) => { if (relief) fly({ from: (flight?.to.from ?? camera.from) + degrees }, 420); },
    /** 'night', 'day' or 'map': how the mountain and the lines are painted. */
    look(name) { dress = Math.max(0, LOOKS.indexOf(name)); kick(); },
    /** What falls, as in src/sky.ts, with `cloudM`, the height of the clouds; null for nothing. */
    weather(what) { sky = what; kick(); },
    get camera() { return { ...camera }; },
    project: (id) => { const r = lineOf(id); return project(r.path[r.path.length >> 1]); },
  };
}
