// Buildings, ground, bridges, landmarks.
import * as THREE from './lib/three.module.js';
import { world, dec, hash, ground, coarse, tileLines } from './terrain.js';
import { drawn } from './outdoors.js';
import { L, facades, detail, canvas, paint, prepare, photo } from './textures.js';
import { buildDeck } from './bridges.js';
import { buildB12, custom } from './b12.js';

export const WX = 44160, WZ = 44160, SEC = 3680;            // the whole city, metres; one streamed sector

export const U = { uNight: { value: 0 }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uLamp: { value: null }, uW: { value: new THREE.Vector4() }, uBikeP: { value: new THREE.Vector3() }, uBikeD: { value: new THREE.Vector3(0, 0, 1) }, uTime: { value: 0 }, uZA: { value: new THREE.Vector3(0, 0, 1) }, uZB: { value: new THREE.Vector3(0, 0, 1) }, uZa: { value: null }, uZb: { value: null }, uPh: { value: null }, uWl: { value: null }, uSky: { value: null }, uDay: { value: 1 }, uCap: { value: 0 }, uNa: { value: null }, uNb: { value: null }, uWear: { value: null }, uSnow: { value: 0 }, uFall: { value: 0 }, uSpr: { value: 0 }, uHead: { value: new THREE.Vector2(1, 0) }, uGrey: { value: 0 }, uOpen: { value: new THREE.Vector3() } };
export const HEAD = `vec3 headAt(vec3 p,vec3 n){vec3 V=p-uBikeP;float d=length(V)+.01;V/=d;float c=dot(V,uBikeD),on=smoothstep(.08,.7,uNight);
  float b=smoothstep(.80,.97,c)*3./(1.+d*d*.03);                                                          // bicycle lamp
  float k=smoothstep(.70,.96,c)*(.35+.65*smoothstep(.90,.995,c))*(1.-.93*smoothstep(.03,.11,V.y-uBikeD.y))*9./(1.+d*d*.007)*smoothstep(110.,50.,d);  // low beam with its cut-off
  return vec3(1.,.95,.84)*on*mix(b,k,uHead.y)*uHead.x*mix(.45,1.,max(-dot(n,V),0.));}
`, SNOW = `vec3 winter(vec3 c,float k){return mix(c,vec3(.80,.85,.93),k);}
`;
const LIB = `
uniform float uNight,uTime,uDay,uCap,uSnow,uFall,uSpr,uGrey;uniform vec2 uHead;uniform sampler2D uSky;uniform vec4 uW;uniform vec3 uTop,uHor,uSun,uSunC,uBikeP,uBikeD;uniform sampler2D uLamp,uZa,uZb,uPh,uWl;uniform vec3 uZA,uZB;
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 photoSky(vec3 d,float l){vec2 u=vec2(atan(d.z,d.x)/6.2831853+.234,acos(clamp(d.y,-.05,1.))/3.1415927/.53125);vec3 e=textureLod(uSky,u,l).rgb;e*=e;e=e/max(1.-e,.012);float g=dot(e,vec3(.3,.5,.2));return mix(e,mix(vec3(.62,.66,.72),vec3(.40,.45,.53),smoothstep(0.,.7,d.y))*(.82+.30*min(g,1.4)),uGrey);}  // CC0 panorama, turned so that its sun is ours
vec3 skyAt(vec3 d){float t=clamp(d.y,0.,1.);vec3 c=mix(uHor,uTop,pow(t,.55));float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,350.)*4.+pow(s,8.)*.12)*(1.-uNight);return uDay>.01?mix(c,min(photoSky(d,1.),vec3(6.)),uDay):c;}
vec4 zoneAt(vec2 p){vec2 a=(p-uZA.xy)/uZA.z,b=(p-uZB.xy)/uZB.z;vec4 A=texture2D(uZa,a),B=texture2D(uZb,b);A.a*=step(abs(a.x-.5),.5)*step(abs(a.y-.5),.5);B.a*=step(abs(b.x-.5),.5)*step(abs(b.y-.5),.5);return A.a>B.a?A:B;}  // aerial photo
vec3 lampAt(vec3 p,float h){float l=texture2D(uLamp,(p.xz-uW.xy)/uW.zw).r;return vec3(1.,.72,.40)*l*uNight*2.6*exp(-max(h-1.,0.)*.13);}
${HEAD}${SNOW}`;
export const hook = (m, key, vs, fs, extra = {}) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U, extra); vs && vs(s); fs && fs(s); }; m.customProgramCacheKey = () => key; return m; };
/** Snow on everything that faces up, street lamps and headlights for plain materials. road: a driven surface keeps wheel tracks. */
export function weather(s, road, lamp = true, snow = true) {
  Object.assign(s.uniforms, U); const f = s.fragmentShader, own = f.includes('uniform float uNight;'); if (!f.includes('#include <normal_fragment_maps>') || !f.includes('#include <opaque_fragment>')) return;
  s.fragmentShader = (own ? f.replace('uniform float uNight;', '') : f).replace('#include <common>', '#include <common>\nuniform sampler2D uWear;\n' + LIB).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float snK=0.;vec3 wN=normalize(normal*mat3(viewMatrix)),wP=cameraPosition-vViewPosition*mat3(viewMatrix);
${snow ? '' : 'if(false)'}if(uSnow>.01){vec2 wx=wP.xz;float sn=texture2D(uWear,wx*.11).r*.6+texture2D(uPh,wx*.41).r*.5;float sk=uSnow*smoothstep(.42,.72,wN.y+sn*.12)*${road ? 'smoothstep(.62,.95,sn+.12)*.55' : 'smoothstep(.12,.42,sn+.12)*.94'};snK=sk;diffuseColor.rgb=winter(diffuseColor.rgb,sk);roughnessFactor=mix(roughnessFactor,.85,sk);metalnessFactor*=1.-sk;}`)
    .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor*.6)*(${lamp ? 'lampAt(wP,2.)*mix(.42,.24,snK)*(.5+.5*abs(wN.y))+' : ''}headAt(wP,wN)${snow ? '' : '+vec3(.10,.12,.18)*uNight'});\n#include <opaque_fragment>`);
}
THREE.Material.prototype.onBeforeCompile = function (s) { if (this.isMeshStandardMaterial && !this.userData.dry) weather(s, this.userData.road); };
THREE.Material.prototype.customProgramCacheKey = function () { return 'w' + (this.isMeshStandardMaterial ? this.userData.dry ? 1 : this.userData.road ? 2 : 3 : 0); };
const rep = (s, k, a, b) => { s[k] = s[k].replace(a, b); };

let facMat;
export function buildingMaterial(q) {
  return facMat = hook(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85 }), 'fac', s => {
    rep(s, 'vertexShader', '#include <common>', `#include <common>\nattribute vec3 tint;attribute vec2 fuv;attribute vec3 aux;varying vec3 vT,vA,vP,vNw;varying vec2 vF;`);
    rep(s, 'vertexShader', '#include <begin_vertex>', `#include <begin_vertex>\nvT=pow(tint,vec3(2.2));vF=fuv;vA=aux;vNw=normal;vP=(modelMatrix*vec4(position,1.)).xyz;`);
  }, s => {
    rep(s, 'fragmentShader', '#include <common>', `#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray uFac;uniform sampler2D uNa,uNb;varying vec3 vT,vA,vP,vNw;varying vec2 vF;${LIB}
      vec4 fT;float fR,fL,fSh,fAo,fRo;vec3 fN;vec2 gx,gy,cel,fHit;float lay;
      const float DEP=.26;
      vec4 fac(vec2 uv){vec2 f=clamp(uv-cel,.004,.996);f.y=1.-f.y;return textureGrad(uFac,vec3(f,lay),vec2(gx.x,-gx.y),vec2(gy.x,-gy.y));}`);
    rep(s, 'fragmentShader', '#include <color_fragment>', `
      fL=floor(vA.x+.5);cel=floor(vF);fR=h21(cel+floor(vA.y+.5)*vec2(17.,9.));lay=fL;
      if(fL<.5&&fR>.8)lay=8.;if(abs(fL-1.)<.5&&fR>.72)lay=9.;
      gx=dFdx(vF);gy=dFdy(vF);vec3 V0=vP-cameraPosition;float cd=length(V0);V0/=cd;vec3 Nw=normalize(vNw);if(dot(Nw,V0)>0.)Nw=-Nw;
      vec3 px=dFdx(vP),py=dFdy(vP),p2=cross(py,Nw),p1=cross(Nw,px);float det=dot(px,p2);det=abs(det)<1e-9?1e-9:det;vec3 gu=(p2*gx.x+p1*gy.x)/det,gv=(p2*gx.y+p1*gy.y)/det;
      fN=Nw;fSh=1.;fAo=1.;fHit=vF;float near=1.-smoothstep(${q.hi ? '38.,64.' : '16.,30.'},cd),wallK=step(abs(Nw.y),.3)*step(fL,9.5)*step(.5,abs(fL-5.));
      if(near*wallK>.01){                                  // march into the relief, then towards the sun
        float vn=max(-dot(V0,Nw),.16),D=DEP*near;vec3 P=(V0+Nw*vn)/vn;vec2 o=vec2(dot(gu,P),dot(gv,P));float t=0.,dt=D/${q.hi ? '12.' : '6.'},h=0.,pt=0.,ph=0.;
        for(int i=0;i<${q.hi ? 13 : 7};i++){h=D*(1.-fac(vF+o*t).a);if(t>=h)break;pt=t;ph=h;t+=dt;}
        float a1=t-h,b1=ph-pt;t=t-dt*clamp(a1/max(a1+b1,1e-4),0.,1.);fHit=vF+o*t;
        float sn=dot(uSun,Nw);if(sn>.04&&uNight<.9){vec3 Q=(uSun-Nw*sn)/sn;vec2 so=vec2(dot(gu,Q),dot(gv,Q));float oc=0.;for(int i=1;i<=${q.hi ? 6 : 3};i++){float k=t*float(i)/${q.hi ? '6.5' : '3.5'};float hh=D*(1.-fac(fHit+so*k).a);oc=max(oc,smoothstep(.0,.03,(t-k)-hh));}fSh=1.-oc*near;}
        vec2 e=vec2(.010*length(gu),.010*length(gv));float h0=fac(fHit).a,hx=fac(fHit+vec2(e.x,0.)).a-h0,hy=fac(fHit+vec2(0.,e.y)).a-h0;
        fN=normalize(Nw-(normalize(gu)*hx+normalize(gv)*hy)*2.2*near);fAo=1.-.45*near*smoothstep(.02,DEP,t);
      }
      fT=fac(fHit);
      vec3 base=vT*fT.r*1.32;float wear=h21(floor(vP.xz*.5)+floor(vP.y*.5))*.05;base*=.97+wear;float gh=vP.y-vA.z;base*=mix(.66,1.,smoothstep(-.4,2.8,gh));fAo*=mix(.6,1.,smoothstep(-.2,3.2,gh));
      vec2 wu=vec2(dot(vP.xz,vec2(Nw.z,-Nw.x)),vP.y);if(abs(Nw.y)>.7)wu=vP.xz;vec3 wl=texture2D(uWl,wu*.31).rgb,w2=texture2D(uWl,wu*.071).rgb;float brk=step(.74,h21(vec2(floor(vA.y+.5),3.)))*step(fL,2.5);fRo=.88;
      float st=texture2D(uWl,vec2(wu.x*.55,wu.y*.045)).r;                                                     // rain streaks
      if(fL<9.5||fL>11.5){base*=mix(.62+wl.r*.76,.12+texture2D(uWl,wu*.62).g*1.75,brk)*(.86+w2.r*.4)*(.8+st*.4)*1.1;
        vec3 nt=mix(texture2D(uNa,wu*.31).xyz,texture2D(uNb,wu*.62).xyz,brk);nt.xy=nt.xy*2.-1.;fRo=mix(.75,1.,nt.z);float nf=(1.-smoothstep(12.,60.,cd))*(1.-fT.g)*(1.-fT.b*.7);vec3 tg=abs(Nw.y)>.7?vec3(1.,0.,0.):vec3(Nw.z,0.,-Nw.x),bt=abs(Nw.y)>.7?vec3(0.,0.,-1.):vec3(0.,1.,0.);fN=normalize(fN+(tg*nt.x+bt*nt.y)*nf*mix(.7,1.,brk));}
      if(abs(fL-10.)<.5){fRo=.55;}
      diffuseColor.rgb=mix(base,vec3(.80,.78,.73)*(.7+wl.r*.6),fT.b*.75);
      if(vNw.y>.2&&abs(fL-11.)>.5){vec4 zo=zoneAt(vP.xz);diffuseColor.rgb=mix(diffuseColor.rgb,zo.rgb,zo.a*smoothstep(.2,.45,vNw.y));}
      if(uSnow>.01&&abs(fL-11.)>.5){float sk=uSnow*max(smoothstep(.22,.55,vNw.y+wl.r*.2-.08),smoothstep(.30,.62,fN.y)*near*.9);diffuseColor.rgb=winter(diffuseColor.rgb,sk*.95);fRo=mix(fRo,.85,sk);}`);
    rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor=fRo;');
    rep(s, 'fragmentShader', '#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(fN,0.)).xyz);');
    rep(s, 'fragmentShader', '#include <aomap_fragment>', 'reflectedLight.directDiffuse*=fSh;reflectedLight.directSpecular*=fSh;reflectedLight.indirectDiffuse*=fAo;reflectedLight.indirectSpecular*=fAo*.6;');
    rep(s, 'fragmentShader', '#include <opaque_fragment>', `
      vec3 V=V0,N=Nw;
      vec3 Rf=reflect(V,N);outgoingLight+=diffuseColor.rgb*(lampAt(vP,gh)*(.6+.4*abs(N.y))+headAt(vP,N));
      if(uNight>.05&&fL<2.5&&abs(N.y)<.3){float sd=h21(vec2(floor(vA.y+.5),9.));float wx=dot(vP.xz,vec2(N.z,-N.x))/4.6,q=fract(wx)-.5;float up=max(gh-.4,0.);float sp=exp(-q*q*(26./(1.+up*.35)))*exp(-up*.10)*smoothstep(0.,.6,gh);outgoingLight+=diffuseColor.rgb*mix(vec3(1.,.66,.30),vec3(1.,.84,.62),fract(sd*7.))*uNight*step(.50,sd)*(sp*1.9+.16*exp(-up*.06));}
      if(fT.g>.02){vec3 Q=normalize(Rf+(fR-.5)*.05);vec3 bl=mix(vec3(.30,.27,.22)*(.55+.45*uDay),vec3(.03,.035,.06),uNight);vec3 rs=mix(bl,skyAt(vec3(Q.x,max(Q.y,0.),Q.z))*.85,smoothstep(.10,.42,Q.y+(fract(fR*5.)-.5)*.16));float fz=.10+.90*pow(1.-max(dot(-V,N),0.),4.);if(fL>2.5&&fL<3.5)fz=max(fz,.5);
        vec3 room=vec3(.05,.052,.055);float shop=step(5.5,fL)*step(fL,7.5);
        if(near>.02){vec2 f=fHit-cel;vec3 r=vec3(dot(gu,V),dot(gv,V),max(-dot(V,N),.05)/mix(3.2,5.,shop));vec3 ir=1./(abs(r)+1e-4);vec3 k=ir*vec3(r.x>0.?1.-f.x:f.x,r.y>0.?1.-f.y:f.y,1.);float tm=min(k.x,min(k.y,k.z));vec3 hp=vec3(f,0.)+r*tm;vec3 wc=vec3(.52,.47,.41)+.13*cos(6.28*(vec3(0.,.12,.3)+fR*3.));
          float it=tm==k.z?.55:tm==k.y?(r.y>0.?.9:.3):.42;it*=1.-hp.z*.55;vec3 ob=wc*mix(1.,step(.5,fract(hp.y*4.+.2))*.6+.5*h21(floor(vec2(hp.x*7.,hp.y*4.)+fR*50.)),step(hp.z,1.1)*shop*step(.98,hp.z));room=mix(room,ob*it*mix(.16,.42,shop),near);
          if(shop<.5&&fract(fR*7.7)>.35){float w=.10+.30*fract(fR*13.);float cu=max(step(f.x,.33+w*.5),step(1.-w*.5-.33,f.x));float nt=step(.7,fract(fR*31.));float fo=.75+.25*sin(f.x*150.+sin(f.y*4.)*1.5);room=mix(room,mix(vec3(.42,.39,.35),wc*.5,step(.6,fract(fR*19.)))*fo*.75,max(cu,nt*.65)*near);}
        }else room=mix(room,vec3(.22,.2,.18),step(.62,fract(fR*7.7))*.4);
        room*=.45+.55*fSh;vec3 gl=mix(room*(1.-uNight*.85),rs,fz);
        float on=step(shop>.5?.25:.56,fract(fR*3.7));gl+=on*uNight*mix(vec3(1.,.62,.28),vec3(.9,.82,.68),fract(fR*11.))*(.25+.5*fract(fR*23.)+room*1.6);outgoingLight=mix(outgoingLight,gl,fT.g);}
      if(abs(fL-11.)<.5){vec3 Ng=normalize(vNw);if(dot(Ng,V)>0.)Ng=-Ng;vec3 rf=reflect(V,Ng);vec3 r=mix(mix(vec3(.30,.27,.22),vec3(.03,.035,.06),uNight),skyAt(vec3(rf.x,max(rf.y,0.),rf.z)),smoothstep(-.15,.2,rf.y));outgoingLight=outgoingLight*.35+vT*r*1.35+uNight*vT*.25;}
      #include <opaque_fragment>`);
  }, { uFac: { value: facades(q.hi ? 2 : 1) } });
}

// ---------- geometry builder (one per map chunk)
export class GB {
  constructor() { this.p = []; this.n = []; this.t = []; this.f = []; this.a = []; this.i = []; }
  v(x, y, z, n, t, u, v, l, s, b) { this.p.push(x, y, z); this.n.push(n[0], n[1], n[2]); this.t.push(t[0], t[1], t[2]); this.f.push(u, v); this.a.push(l, s, b); return this.p.length / 3 - 1; }
  quad(x0, z0, x1, z1, y0, y1, n, t, u, v0, v1, l, s, b, y0b = y0, y1b = y1) { const a = this.v(x0, y0, z0, n, t, u, v0, l, s, b), c = this.v(x0, y1, z0, n, t, u, v1, l, s, b), d = this.v(x1, y1b, z1, n, t, 0, v1, l, s, b), e = this.v(x1, y0b, z1, n, t, 0, v0, l, s, b); this.i.push(a, c, d, a, d, e); }
  tri(a, b, c, t, l, s, base) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const m = Math.hypot(...n) || 1; n = n.map(q => q / m); if (n[1] < 0) { n = n.map(q => -q);[b, c] = [c, b]; } const k = Math.abs(n[0]) > Math.abs(n[2]) ? 2 : 0; for (const q of [a, b, c]) this.i.push(this.v(...q, n, t, q[k] / 5, q[1] / 5, l, s, base)); }
  box(cx, cy, cz, w, h, d, t, l = L.FLAT, ang = 0, s = 0, b = cy) { const c = Math.cos(ang), n = Math.sin(ang), P = [[-w, d], [w, d], [w, -d], [-w, -d]].map(([a, e]) => [cx + (a * c + e * n) / 2, cz + (-a * n + e * c) / 2]); for (let i = 0; i < 4; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % 4], m = Math.hypot(x1 - x0, z1 - z0) || 1; let N = [(z1 - z0) / m, 0, -(x1 - x0) / m]; if (N[0] * (x0 + x1 - 2 * cx) + N[2] * (z0 + z1 - 2 * cz) < 0) N = [-N[0], 0, -N[2]]; this.quad(x0, z0, x1, z1, cy, cy + h, N, t, 1, 0, 1, l, s, b); } for (const y of [cy + h, cy]) { const q = P.map(([x, z]) => [x, y, z]); this.tri(q[0], q[1], q[2], t, l, s, b); this.tri(q[0], q[2], q[3], t, l, s, b); } }
  lathe(cx, cy, cz, prof, t, l = L.FLAT, seg = 16, sx = 1, sz = 1, b = cy) { let pr = null; prof.forEach(([r, y], k) => { const q = prof[Math.min(k + 1, prof.length - 1)], o = prof[Math.max(k - 1, 0)], dr = q[0] - o[0], dy = q[1] - o[1], m = Math.hypot(dr, dy) || 1, row = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); row.push(this.v(cx + c * r * sx, cy + y, cz + s * r * sz, [c * dy / m, -dr / m, s * dy / m], t, i / seg * 6, y / 4, l, 1, b)); } if (pr) for (let i = 0; i < seg; i++) this.i.push(pr[i], row[i], row[i + 1], pr[i], row[i + 1], pr[i + 1]); pr = row; }); }
  mesh(mat) { if (!this.i.length) return null; const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s, a.BYTES_PER_ELEMENT < 4)); F('position', new Float32Array(this.p), 3); F('normal', new Int8Array(this.n.map(v => Math.round(v * 127))), 3); F('tint', new Uint8Array(this.t), 3); F('fuv', new Float32Array(this.f), 2); F('aux', new Float32Array(this.a), 3); g.setIndex(this.i.length > 65535 * 3 || this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}
export const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const mul = (c, k) => c.map(v => Math.min(255, v * k));
const V2 = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; };
const BAY = [3.1, 3.6, 3.3, 3, 4.2, 4, 0, 0];
const DOME = [[1, 0], [.97, .22], [.88, .45], [.72, .68], [.5, .86], [.25, .97], [0, 1]], ONION = [[1, 0], [1.14, .1], [1.18, .22], [1.06, .38], [.8, .53], [.46, .67], [.2, .8], [.07, .93], [0, 1]];

const calm = (c, m = .42) => { const hi = Math.max(...c), lo = Math.min(...c), s = hi ? (hi - lo) / hi : 0, gold = c[0] > 180 && c[1] > 140 && c[2] < 120; if (c[2] === hi) m *= .3; else if (c[1] === hi) m *= .6; if (gold || s <= m) return c; const k = m / s; return c.map(v => hi - (hi - v) * k); };   // map colours can be neon
function building(g, b, seed, rich) {
  const [rings, h10, m10, st, cw, cr, rt, rh10, fl, base100, low, inset, part, pcx = b[0][0][0] / 10, pcz = b[0][0][1] / 10] = b;
  const HUT = ['#c9b79a', '#b7c0b2', '#d6d0c2', '#a9b4bb', '#c7a58c', '#bdb7ab', '#d9cfae'], base = base100 / 100, wall = calm(hex(st === 5 && cw === '#c9c4b8' ? HUT[Math.floor(hash(seed, 21) * 7)] : cw)), roof = calm(hex(cr), .75), R = rings.map(r => dec(r, 100)), o = R[0], n = o.length / 2;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0, A = 0; for (let i = 0; i < n; i++) { const x = o[i * 2], z = o[i * 2 + 1], j = (i + 1) % n; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); const k = x * o[j * 2 + 1] - o[j * 2] * z; A += k; cx += (x + o[j * 2]) * k; cz += (z + o[j * 2 + 1]) * k; } cx /= 3 * A; cz /= 3 * A;
  const rad = Math.min(x1 - x0, z1 - z0) / 2, top = base + h10 / 10, bot = base + m10 / 10, golden = roof[0] > 180 && roof[1] > 140 && roof[2] < 120, rl = golden ? L.GOLD : L.ROOF, rc = golden ? [255, 190, 60] : roof;
  let rh = rt ? (rh10 / 10 || [0, rad * .6, rad, rad * 1.7, rad * .55, rad * .5, .8, rad * .8][rt]) : 0; if (rt === 3) rh = Math.max(rh, rad * 1.5); const eave = rt === 3 ? Math.max(bot, top - rh10 / 10) : Math.max(bot, top - Math.min(rh, h10 / 10 - m10 / 10)); if (rt !== 3) rh = Math.min(rh, top - eave);
  const eY = (x, z) => rt === 6 ? top - rh + rh * Math.max(0, 1 - Math.hypot(x - pcx / 10, z - pcz / 10) / (Math.hypot(cx - pcx / 10, cz - pcz / 10) * 2 || 1)) * 1 : eave;
  const flat = rt === 6 ? eY : null, gf = (st < 4) && !part && eave - bot > 6 ? (st === 1 ? 5 : 4.2) : 0, shop = st === 1 ? L.SHOP2 : st === 0 ? (hash(seed, 3) > .45 ? L.SHOP : L.HIST) : st === 3 ? L.GLASS : L.SHOP2, fls = Math.max(1, gf ? fl - 1 : fl), foot = low === null ? bot : Math.min(low / 100, bot, ...Array.from({ length: n }, (_, i) => ground(o[i * 2], o[i * 2 + 1]) - .4));
  let front = -1; if (st === 5 && !part && hash(seed, 22) < .62) { let m = 2.6; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(o[j * 2] - o[i * 2], o[j * 2 + 1] - o[i * 2 + 1]); if (l > m) { m = l; front = i; } } }
  R.forEach((r, ri) => {
    const m = r.length / 2; for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], ln = Math.hypot(bx - ax, bz - az); if (ln < .02) continue; const N = [(bz - az) / ln, 0, -(bx - ax) / ln], blank = ln < 1.9 || st === 5 && !(ri === 0 && i === front) || (eave - bot) < 2.2, bays = blank ? ln / 4 : Math.max(1, Math.round(ln / (st === 5 ? 3.4 : BAY[st]))), l = blank ? L.PLAIN : st === 5 ? L.SHOP2 : st, y0 = bot + gf, ya = flat ? flat(ax, az) : eave, yb = flat ? flat(bx, bz) : eave;
      if (foot < bot - .05) g.quad(ax, az, bx, bz, foot, bot, N, mul(wall, .62), ln / 4, 0, (bot - foot) / 4, L.PLAIN, seed, base);
      if (gf) g.quad(ax, az, bx, bz, bot, y0, N, st === 1 ? mul(wall, .86) : wall, blank ? ln / 4 : Math.max(1, Math.round(ln / (st === 1 ? 4.4 : BAY[st]))), 0, 1, blank ? L.PLAIN : shop, seed, base);
      g.quad(ax, az, bx, bz, y0, ya, N, wall, bays, 0, blank ? (eave - y0) / 4 : st === 4 ? Math.max(1, Math.round((eave - y0) / 5.5)) : fls, l, seed, base, y0, yb);
    }
  });
  // cornices: mitred slabs that throw real relief onto the façade
  if (rich && !part && (st === 0 || st === 1) && fl > 1 && n < 90) {
    const slab = (y, h, out, c) => { const q = []; for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, k = (i + 1) % n; let a = [o[i * 2 + 1] - o[p * 2 + 1], -(o[i * 2] - o[p * 2])], d = [o[k * 2 + 1] - o[i * 2 + 1], -(o[k * 2] - o[i * 2])]; const la = Math.hypot(...a) || 1, ld = Math.hypot(...d) || 1; a = [a[0] / la, a[1] / la]; d = [d[0] / ld, d[1] / ld]; const s = [a[0] + d[0], a[1] + d[1]], w = Math.max(.5, (s[0] * s[0] + s[1] * s[1]) / 2); q.push(o[i * 2] + s[0] / w * out, o[i * 2 + 1] + s[1] / w * out); } for (let i = 0; i < n; i++) { const k = (i + 1) % n, X0 = q[i * 2], Z0 = q[i * 2 + 1], X1 = q[k * 2], Z1 = q[k * 2 + 1], ln = Math.hypot(X1 - X0, Z1 - Z0) || 1; g.quad(X0, Z0, X1, Z1, y, y + h, [(Z1 - Z0) / ln, 0, -(X1 - X0) / ln], c, ln / 4, 0, .1, L.PLAIN, seed, base); for (const Y of [y, y + h]) { const nn = [0, Y === y ? -1 : 1, 0], a = g.v(X0, Y, Z0, nn, c, 0, 0, L.PLAIN, seed, base), b_ = g.v(X1, Y, Z1, nn, c, 1, 0, L.PLAIN, seed, base), c_ = g.v(o[k * 2], Y, o[k * 2 + 1], nn, c, 1, .1, L.PLAIN, seed, base), d_ = g.v(o[i * 2], Y, o[i * 2 + 1], nn, c, 0, .1, L.PLAIN, seed, base); g.i.push(a, b_, c_, a, c_, d_); } } };
    const c = mul(wall, 1.1); slab(eave - .55, .6, st ? .7 : .5, c); if (gf) slab(bot + gf - .15, .3, .2, c); if (st === 1 && fl > 5) slab(eave - (eave - bot - gf) / fls - .1, .35, .35, c);
  }
  // roofs
  const cap = (ring, holes, y, c, l, s = 1) => { const C = V2(ring), HH = holes.map(V2), all = [C, ...HH].flat(); for (const f of THREE.ShapeUtils.triangulateShape(C, HH)) g.tri(...f.map(i => [all[i].x, typeof y === 'function' ? y(all[i].x, all[i].y, i) : y, all[i].y]), c, l, seed, base); };
  if (inset) {
    const q = dec(inset[0], 100), y = eave + inset[1]; cap(o, [q], (a, b_, i) => i < n ? eave + .05 : y, rc, L.ROOF); cap(q, [], y, mul(rc, .9), L.ROOF);
    if (rich) for (let k = 0; k < 3; k++) { const i = Math.floor(hash(seed, k) * q.length / 2), f = .25 + .3 * hash(seed, k + 5), x = q[i * 2] + (cx - q[i * 2]) * f * .4, z = q[i * 2 + 1] + (cz - q[i * 2 + 1]) * f * .4; g.box(x, y - .3, z, .8, 1.7, .6, [150, 95, 75], L.FLAT, hash(seed, 9), 0, base); }
  } else if (!rt || rt === 6) { cap(o, R.slice(1), flat || top, golden ? rc : rt ? rc : mul(rc, .85), golden ? L.GOLD : rt ? L.ROOF : L.FLAT); if (!part && st === 2) g.box(cx, top, cz, 4, 2.6, 5, mul(wall, .85), L.PLAIN, 0, seed, base); }
  else if (rt === 2 || rt === 3 || (rt === 7 && n !== 4)) {
    const P = rt === 3 ? ONION : DOME; let prev = null; P.forEach(([s, y], k) => { const q = P[Math.min(k + 1, P.length - 1)], w = P[Math.max(k - 1, 0)], ds = (q[0] - w[0]) * rad, dy = (q[1] - w[1]) * rh, m = Math.hypot(ds, dy) || 1, row = []; for (let i = 0; i <= n; i++) { const x = o[(i % n) * 2] - cx, z = o[(i % n) * 2 + 1] - cz, r = Math.hypot(x, z) || 1; row.push(g.v(cx + x * s, eave + y * rh, cz + z * s, [x / r * dy / m, -ds / m, z / r * dy / m], rc, i * .5, y * 2, rl, seed, base)); } if (prev) for (let i = 0; i < n; i++) g.i.push(prev[i], row[i], row[i + 1], prev[i], row[i + 1], prev[i + 1]); prev = row; });
    if (rt === 3 || (golden && rt === 2)) { const y = eave + rh, s = Math.max(.6, rad * .55), G = [255, 200, 80]; g.box(cx, y - .1, cz, .12 * s, 1.6 * s, .12 * s, G, L.GOLD, 0, 0, base); g.box(cx, y + s * .95, cz, .95 * s, .12 * s, .12 * s, G, L.GOLD, 0, 0, base); }
  } else if (n === 4 && rt !== 1) {
    const e = Math.hypot(o[2] - o[0], o[3] - o[1]) > Math.hypot(o[4] - o[2], o[5] - o[3]) ? 1 : 0, q = i => [o[((i + e) % 4) * 2], eave, o[((i + e) % 4) * 2 + 1]], a = q(0), b_ = q(1), c = q(2), d = q(3), mid = (p, r, y) => [(p[0] + r[0]) / 2, y, (p[2] + r[2]) / 2];
    if (rt === 7) { for (let k = 0; k < 8; k++) { const f = t => { const s = (1 - Math.cos(t * Math.PI)) / 2, y = eave + Math.sin(t * Math.PI) * rh, l = (p, r) => [p[0] + (r[0] - p[0]) * s, y, p[2] + (r[2] - p[2]) * s]; return [l(a, b_), l(d, c)]; }, [p, r] = f(k / 8), [s, t] = f((k + 1) / 8); g.tri(p, r, t, rc, rl, seed, base); g.tri(p, t, s, rc, rl, seed, base); g.tri(mid(a, b_, eave), p, s, wall, L.PLAIN, seed, base); g.tri(mid(d, c, eave), r, t, wall, L.PLAIN, seed, base); } }
    else { let r0 = mid(a, b_, eave + rh), r1 = mid(c, d, eave + rh); if (rt === 5) { const p = r0, k = .28; r0 = [p[0] + (r1[0] - p[0]) * k, p[1], p[2] + (r1[2] - p[2]) * k]; r1 = [r1[0] + (p[0] - r1[0]) * k, p[1], r1[2] + (p[2] - r1[2]) * k]; } const gc = rt === 5 ? rc : wall, gl = rt === 5 ? rl : L.PLAIN; g.tri(a, b_, r0, gc, gl, seed, base); g.tri(c, d, r1, gc, gl, seed, base); g.tri(b_, c, r1, rc, rl, seed, base); g.tri(b_, r1, r0, rc, rl, seed, base); g.tri(d, a, r0, rc, rl, seed, base); g.tri(d, r0, r1, rc, rl, seed, base); }
  } else for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.tri([o[i * 2], eave, o[i * 2 + 1]], [o[j * 2], eave, o[j * 2 + 1]], [cx, eave + rh, cz], rc, rl, seed, base); }
}

function fountains(g, list) {
  for (const [X, Z, r10] of list) { const x = X / 10, z = Z / 10, r = Math.min(r10 / 10, 9); let y = -99; for (let a = 0; a < 6; a++) y = Math.max(y, ground(x + Math.cos(a) * r, z + Math.sin(a) * r)); y -= .15; g.lathe(x, y - .3, z, [[r, -1], [r, .75], [r - .3, .75], [r - .3, .5], [0, .5]], [172, 160, 150], L.FLAT, 24, 1, 1, y); g.lathe(x, y + .2, z, [[r - .3, .34], [0, .35]], [120, 165, 180], L.GOLD, 24, 1, 1, y); if (r > 2) for (let k = 0; k < 7; k++) { const a = k * 1.047, d = k ? r * .55 : 0, h = k ? 1.5 : 3.2; g.lathe(x + Math.cos(a) * d, y + .3, z + Math.sin(a) * d, [[.05, 0], [.09, h * .6], [.2, h * .92], [.06, h]], [228, 240, 245], L.FLAT, 6, 1, 1, y); } }
}

// curbs, retaining walls, fences, bridges share the building material
const SEG = { curb: (b, p) => b(p, .22, .13, [176, 170, 162], L.FLAT), wall: (b, p) => b(p, .45, 1.5, [158, 142, 128], L.PLAIN), fence: (b, p, g) => { const t = [52, 58, 56]; b(p, .04, .05, t, L.FLAT, 1.1, 0); b(p, .04, .05, t, L.FLAT, .25, 0); const l = Math.hypot(p[2] - p[0], p[3] - p[1]), n = Math.min(40, Math.ceil(l / 1.6)); for (let k = 0; k < n; k++) { const x = p[0] + (p[2] - p[0]) * k / n, z = p[1] + (p[3] - p[1]) * k / n; g.box(x, ground(x, z) - .1, z, .06, 1.25, .06, t, L.FLAT); } } };
function strip(g, segs) {
  const get = () => g;
  const box = (p, w, h, t, l, dy = 0, dn = .3, yf = ground) => { for (let i = 0; i + 3 < p.length; i += 2) { const x0 = p[i], z0 = p[i + 1], x1 = p[i + 2], z1 = p[i + 3], L0 = Math.hypot(x1 - x0, z1 - z0); if (L0 < .05) continue; const N = Math.ceil(L0 / 8), nx = (z1 - z0) / L0, nz = -(x1 - x0) / L0, g = get((x0 + x1) / 2, (z0 + z1) / 2); if (!g) continue; for (let k = 0; k < N; k++) { const a = k / N, b = (k + 1) / N, X0 = x0 + (x1 - x0) * a, Z0 = z0 + (z1 - z0) * a, X1 = x0 + (x1 - x0) * b, Z1 = z0 + (z1 - z0) * b, y0 = yf(X0, Z0) + dy, y1 = yf(X1, Z1) + dy, o = w / 2; for (const s of [1, -1]) g.quad(X0 + nx * o * s, Z0 + nz * o * s, X1 + nx * o * s, Z1 + nz * o * s, y0 - dn, y0 + h, [nx * s, 0, nz * s], t, L0 / N / 4, 0, .2, l, 1, y0, y1 - dn, y1 + h); const U1 = [0, 1, 0], q = [[X0 + nx * o, y0 + h, Z0 + nz * o], [X0 - nx * o, y0 + h, Z0 - nz * o], [X1 - nx * o, y1 + h, Z1 - nz * o], [X1 + nx * o, y1 + h, Z1 + nz * o]].map(v => g.v(...v, U1, t, .1, .1, l, 1, y0)); g.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } } };
  for (const [k, p] of segs) SEG[k](box, p, g);
}
// Buildings live in 184 m chunks that are built around the rider and dropped behind them.
const inside = (p, x, z) => { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
export class City {
  constructor(scene, q, lms) {
    U.uPh.value = photo('det'); U.uWl.value = photo('wall'); U.uNa.value = photo('n_plaster', 'm'); U.uNb.value = photo('n_brick', 'm'); U.uWear.value = photo('wear', 'm');
    this.scene = scene; this.q = q; this.lms = lms; this.mat = buildingMaterial(q); this.C = 184; this.ch = new Map(); this.decks = new Set(); for (const d of world.decks) if (d.L > 350) this.deck(d, null);
  }
  deck(d, s) { if (this.decks.has(d.id)) return; this.decks.add(d.id); const l = buildDeck(d); for (const m of l) this.scene.add(m); if (s) s.decks.push([d.id, l]); }
  *add(s) {
    const C = this.C, w = s.w, at = (x, z) => { const i = Math.floor((x - s.x0) / C), j = Math.floor((z - s.z0) / C), k = s.id + ',' + i + ',' + j; let c = this.ch.get(k); if (!c) this.ch.set(k, c = { s, x: s.x0 + (i + .5) * C, z: s.z0 + (j + .5) * C, b: [], s_: [], f: [], m: null, on: false }); return c; };
    const L = this.lms.filter(l => l.x > s.x0 - 300 && l.x < s.x0 + SEC + 300 && l.z > s.z0 - 300 && l.z < s.z0 + SEC + 300), gone = []; let n = 0;      // map outlines that a hand-made model replaces
    const mid = o => { let x = 0, z = 0; for (let i = 0; i < o.length; i += 2) { x += o[i]; z += o[i + 1]; } return [x / o.length * 2, z / o.length * 2]; };
    const keep = w.bld.filter(b => { const p = b[0][0]; if (custom(p)) return false; const x = p[0] / 100, z = p[1] / 100; for (const l of L) { if (Math.abs(x - l.x) > 330 || Math.abs(z - l.z) > 330) continue; const o = dec(p, 100), [mx, mz] = mid(o); if ((l.clear || []).some(c => inside(o, c[0], c[1])) || l.cp && inside(l.cp, mx, mz)) { gone.push(o); return false; } } return true; });
    yield; keep.forEach((b, i) => { const p = b[0][0]; if (gone.length && b[12]) { const [x, z] = mid(dec(p, 100)); if (gone.some(o => inside(o, x, z))) return; } at(p[0] / 100, p[1] / 100).b.push([b, i % 997]); }); yield;
    for (const k of ['curb', 'wall', 'fence']) for (const c of w[k]) { const p = dec(c); for (let i = 0; i + 3 < p.length; i += 2) at((p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2).s_.push([k, [p[i], p[i + 1], p[i + 2], p[i + 3]]]); if (++n % 500 === 0) yield; }
    for (const f of w.fountain) if (!this.lms.some(l => /zasnovnyky|slava/.test(l.id) && Math.hypot(l.x - f[0] / 10, l.z - f[1] / 10) < 25)) at(f[0] / 10, f[1] / 10).f.push(f);
    s.decks = []; for (const d of world.decks) if (d.x >= s.x0 && d.x < s.x0 + SEC && d.z >= s.z0 && d.z < s.z0 + SEC && !this.decks.has(d.id)) { this.deck(d, s); yield; }
    if (!this.b12 && s.x0 < -3776 && s.x0 + SEC > -3776 && s.z0 < 268 && s.z0 + SEC > 268) { this.b12 = true; buildB12(this.scene); }
  }
  drop(c) { if (c.m) { this.scene.remove(c.m); c.m.geometry.dispose(); c.m = null; } c.on = false; }
  remove(s) { for (const [k, c] of this.ch) if (c.s === s) { this.drop(c); this.ch.delete(k); } for (const [id, l] of s.decks || []) { this.decks.delete(id); for (const m of l) { this.scene.remove(m); m.geometry.dispose(); } } s.decks = []; }
  update(x, z, n = 1) {                                      // build the n nearest missing chunks
    const R = this.q.city, want = []; for (const c of this.ch.values()) { const d = Math.hypot(c.x - x, c.z - z); if (c.on && d > R + 260) this.drop(c); else if (!c.on && d < R) want.push([d, c]); }
    want.sort((a, b) => a[0] - b[0]); for (const [, c] of want.slice(0, n)) { const g = new GB(); for (const [b, s] of c.b) building(g, b, s, true); strip(g, c.s_); fountains(g, c.f); c.m = g.mesh(this.mat); if (c.m) this.scene.add(c.m); c.on = true; } return want.length - n;
  }
}

// ---------- ground: painted map tiles + close-up detail by surface kind
const tex2 = (c, a) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = a; return t; };
export class Ground {
  constructor(scene, q) {
    this.q = q; this.scene = scene; this.S = 184; this.det = detail(); this.na = photo('n_asph', 'm'); this.np = photo('n_pave', 'm'); this.tiles = []; this.work = canvas(q.near); this.free = []; this.packs = new Map(); this.ortho = new Set(world.ortho.tiles); const [X, Z, , NI, NJ] = world.frame;
    world.ortho.zones.forEach((z, i) => { const t = tex2(q.img['z' + i], q.aniso); t.needsUpdate = true; U[i ? 'uZb' : 'uZa'].value = t; U[i ? 'uZB' : 'uZA'].value.set(z[1], z[2], z[3]); });
    const st = this.sat = tex2(q.img.satG || q.img.sat, 8); st.needsUpdate = true; const fw = new THREE.Vector4(X, Z, WX, WZ), m = this.mat(st, fw, { uNear: { value: st }, uOn: { value: 0 }, uT: { value: new THREE.Vector3(0, 0, 1) } }), N = 23, ix = []; this.low = new Map();
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const k = b * (N + 1) + a; ix.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); }
    for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) { const p = [], n = []; for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) { const x = X + i * SEC + a * 160, z = Z + j * SEC + b * 160, v = new THREE.Vector3(coarse(x - 90, z) - coarse(x + 90, z), 180, coarse(x, z - 90) - coarse(x, z + 90)).normalize(); p.push(x, coarse(x, z), z); n.push(v.x, v.y, v.z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); const me = new THREE.Mesh(g, m); me.matrixAutoUpdate = false; scene.add(me); this.low.set(i + '_' + j, me); }
    this.ix = {}; for (const m of [1, 2, 4]) for (const q of [1, m]) { const I = [], N = 12 * m, w = N + 1, d = w * q; for (let b = 0; b < N; b += q) for (let a = 0; a < N; a += q) { const k = b * w + a; I.push(k, k + d, k + q, k + q, k + d, k + d + q); } this.ix[m + (q > 1 ? 'far' : '')] = new THREE.BufferAttribute(new Uint16Array(I), 1); }   // 'far' skips the fine vertices
  }
  mat(ft, fw, own) {
    return hook(new THREE.MeshStandardMaterial({ roughness: .9 }), 'gnd', s => { rep(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vP;'); rep(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); }, s => {
        rep(s, 'fragmentShader', '#include <common>', `#include <common>\nuniform sampler2D uFar,uNear,uDet,uGa,uGp,uWear;uniform float uOn;uniform vec3 uT;uniform vec4 uFw;varying vec3 vP;${LIB}\nfloat wet,gR,snC;vec3 gN;`);
        rep(s, 'fragmentShader', '#include <color_fragment>', `
          snC=0.;float cd=length(vP-cameraPosition),nr=1.-smoothstep(5.,40.,cd);vec2 jp=(texture2D(uPh,vP.xz*1.3).rg-.5)*.34*nr;vec3 fa=texture2D(uFar,(vP.xz-uFw.xy)/uFw.zw).rgb;vec3 c=uOn>.5?texture2D(uNear,(vP.xz+jp-uT.xy)/uT.z).rgb:fa;
          float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));float grass=smoothstep(.012,.04,c.g-max(c.r,c.b));float warm=smoothstep(.012,.04,c.r-c.b)*(1.-grass)*step(c.g,c.r+.01);float asp=(1.-grass)*(1.-warm);float soil=warm*smoothstep(.42,.52,(c.r-c.b)/max(c.r,.01));
          vec4 zo=zoneAt(vP.xz);vec3 d=texture2D(uPh,vP.xz*.41).rgb,d2=texture2D(uPh,vP.zx*.13).rgb;vec4 d3=texture2D(uDet,vP.zx*.013);vec2 pv=mat2(.77,.64,-.64,.77)*vP.xz;float cob=step(c.r,.27);float pav=mix(texture2D(uPh,pv*.45).g,texture2D(uWl,pv*.5).b,cob)*1.9;
          float k=asp*(.45+d.r*.72+d2.r*.38)+warm*mix(mix(.92,pav,.85),.35+d.b*.75+d2.r*.5+d.g*.25,soil)+grass*(.02+d.b*.88+d2.b*.36);
          k*=.8+.42*d3.a;vec3 w1=texture2D(uWear,vP.xz*.083).rgb,w3=texture2D(uWear,vP.zx*.27).rgb;float mk=smoothstep(.46,.6,mn)*uOn;
          if(mk>.01){float rub=smoothstep(.40,.62,d.r*.45+w3.r*.3+w1.b*.12+d3.a*.32);c=mix(c,vec3(.125,.124,.123),mk*rub*.88);asp=max(asp,mk);warm*=1.-mk;grass*=1.-mk;k=mix(k,.62+d.r*.5+w3.r*.25,mk);}
          float ck=smoothstep(.40,.18,w1.g)*asp*uOn*smoothstep(.50,.68,d3.a)*(1.-mk*.5);k*=1.-.28*ck;k*=1.+(w3.b-.5)*.35*asp;
          vec3 q=c*mix(1.,k,uOn>.5?1.:.35);
          vec2 na=texture2D(uGa,vP.xz*.41).xy*2.-1.;vec3 np=texture2D(uGp,pv*.45).xyz;np.xy=np.xy*2.-1.;np.xy=mat2(.77,-.64,.64,.77)*np.xy;vec2 nn=na*(asp*.9+grass*1.4)+np.xy*warm*(1.-cob)*1.1;nn.x+=ck*.3;gN=vec3(nn.x,0.,-nn.y)*(1.-smoothstep(8.,55.,cd))*max(uOn,.3);gR=mix(.93,.72+.25*np.z,warm*(1.-cob));gR=mix(gR,.74,asp*(1.-d.r)*.7);q=mix(q,q*vec3(1.12,1.02,.7),grass*smoothstep(.45,.75,d3.a)*.6);
          q=mix(q,fa,uOn*.5*smoothstep(45.,170.,cd));if(uOn<.5)c=mix(c,zo.rgb,zo.a);float gg=smoothstep(.0,.05,c.g-max(c.r,c.b));vec3 f3=texture2D(uPh,vP.xz*1.1).rgb;float hf=mix((d.r*.6+f3.r*.4)*2.,(d.b*.6+f3.b*.4)*2.,gg);{vec3 al=c*mix(1.,hf*.8+.2,.35+.65*nr);float lu=dot(al,vec3(.3,.6,.1));al=mix(vec3(lu)*vec3(1.05,1.,.93),al,smoothstep(.0,.06,al.g-max(al.r,al.b))*.8+.2);c=mix(q,al*.62,zo.a);}wet=asp*(1.-zo.a*.6);
          if(uFall>.01){vec2 lc0=floor(vP.xz*8.),lq=fract(vP.xz*8.)-.5;float lf=h21(lc0),l2=h21(lc0+7.),la=h21(lc0+3.)*6.28;lq+=(vec2(l2,fract(la*3.))-.5)*.3;lq=mat2(cos(la),sin(la),-sin(la),cos(la))*lq;float lsh=smoothstep(.115,.075,lq.x*lq.x*(1.2+l2)+lq.y*lq.y*3.2*(1.+lq.x*1.6));float nl=smoothstep(.35,.7,w1.b*.6+d3.a*.5);float gz=max(grass,gg*zo.a);c=mix(c,c*vec3(1.75,1.12,.55),gz*.75*uFall);vec3 lc=mix(vec3(.55,.30,.03),vec3(.42,.12,.02),l2);float am=(gz*.55+warm*.22+asp*.05)*nl;float kn=1.-smoothstep(14.,45.,cd);c=mix(c,mix(vec3(.50,.25,.03),lc,kn)*(.6+d.b*.8),mix(am*.8,step(1.-am,lf)*lsh,kn)*uFall);}
          if(uSpr>.01)c*=mix(vec3(1.),vec3(1.12,1.32,.80),max(grass,gg*zo.a)*uSpr);
          if(uSnow>.01){float nz=w1.b*.45+d3.a*.55+(d.r-.5)*.25;float lum=dot(c,vec3(.3,.6,.1));float gz=mix(max(grass,soil),max(gg,smoothstep(.10,.03,lum)),zo.a);float side=mix(warm*(1.-soil)*(1.-cob*.4),0.,zo.a);
            float rd=smoothstep(.50,.78,nz)*.62+.10+.10*w3.b;float cv=mix(rd,.55+.45*smoothstep(.30,.55,nz),side);cv=mix(cv,.97,gz);cv*=1.-mk*.45*(1.-gz);cv*=uSnow;snC=cv;
            c*=mix(1.,.72,uSnow*(1.-gz)*(1.-side));c=winter(c,cv)*(1.-(1.-d.b)*.10*cv);gN*=1.-cv*.75;gR=mix(gR,.86,cv);wet*=1.-cv;wet+=uSnow*asp*(1.-cv)*1.5;}
          diffuseColor.rgb=c;`);
        rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.4,1.);');
        rep(s, 'fragmentShader', '#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gN,0.)).xyz);');
        rep(s, 'fragmentShader', '#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*(lampAt(vP,0.)*mix(1.6,.62,snC)+headAt(vP,vec3(0.,1.,0.)));
          {vec3 V=normalize(vP-cameraPosition);float f=pow(1.-max(-V.y,0.),6.);outgoingLight=mix(outgoingLight,skyAt(reflect(V,vec3(0.,1.,0.))),f*wet*.10);}
          #include <opaque_fragment>`);
      }, { uFar: { value: ft }, uFw: { value: fw }, uDet: { value: this.det }, uGa: { value: this.na }, uGp: { value: this.np }, ...own });
  }
  *add(s) {                                                  // far picture of the sector, then its 20 x 20 tiles
    const S = this.S, F = this.q.far, far = canvas(F), fc = far.getContext('2d', { willReadFrequently: false }), pc = canvas(F / 4), pg = pc.getContext('2d'), [X, Z] = world.frame, k = this.q.img.sat.width / WX; fc.drawImage(this.q.img.sat, (s.x0 - X) * k, (s.z0 - Z) * k, SEC * k, SEC * k, 0, 0, F, F); if (!s.items) prepare(s); yield;
    for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { paint(pg, s.x0 + a * SEC / 4, s.z0 + b * SEC / 4, SEC / 4, F / 4, [s]); fc.globalAlpha = .6; fc.drawImage(pc, a * F / 4, b * F / 4); yield; }
    fc.globalAlpha = 1; world.ortho.zones.forEach((z, i) => fc.drawImage(this.q.img['z' + i], (z[1] - s.x0) / SEC * F, (z[2] - s.z0) / SEC * F, z[3] / SEC * F, z[3] / SEC * F)); pc.width = 1; s.far = far;
    const ft = s.ft = tex2(far, 8), fw = new THREE.Vector4(s.x0, s.z0, SEC, SEC), mine = [];
    for (let j = 0; j < 20; j++) { for (let i = 0; i < 20; i++) {
      const x0 = s.x0 + i * S, z0 = s.z0 + j * S, qy = !!s.qt?.has(j * 20 + i), [AX, AZ, sub] = tileLines(s, i, j, qy ? 4 : 1), N = 12 * sub, p = new Float32Array((N + 1) ** 2 * 3), n = new Float32Array(p.length); let o = 0; for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++, o += 3) { const x = x0 + AX[a], z = z0 + AZ[b], e = 6, u = ground(x - e, z) - ground(x + e, z), v = ground(x, z - e) - ground(x, z + e), l = Math.hypot(u, 12, v); p[o] = x; p[o + 1] = ground(x, z); p[o + 2] = z; if (qy) drawn(s, x, z, p, o); n[o] = u / l; n[o + 1] = 12 / l; n[o + 2] = v / l; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(this.ix[qy ? sub : sub > 1 ? sub + 'far' : 1]);
      const own = { uNear: { value: ft }, uOn: { value: 0 }, uT: { value: new THREE.Vector3(x0, z0, S) } }, key = Math.round((x0 + 2944) / S) + '_' + Math.round((z0 + 2944) / S), me = new THREE.Mesh(g, this.mat(ft, fw, own)); me.receiveShadow = true; me.matrixAutoUpdate = false; mine.push({ sub: qy ? 1 : sub, s, x0, z0, own, tex: null, me, k: this.ortho.has(key) ? key : null }); } if (j % 2) yield; }
    for (const t of mine) this.scene.add(t.me); this.tiles.push(...mine); this.low.get(s.id).visible = false;
  }
  remove(s) { this.low.get(s.id).visible = true; this.tiles = this.tiles.filter(t => { if (t.s !== s) return true; this.scene.remove(t.me); t.me.geometry.dispose(); t.me.material.dispose(); if (t.tex) this.free.push(t.tex); return false; }); s.ft?.dispose(); s.ft = null; if (s.far) { s.far.width = 1; s.far = null; } while (this.free.length > (this.q.hi ? 6 : 1)) this.free.pop().dispose(); }
  /** after the graphics context was lost: every painted tile is gone; paint them again, smaller if asked */
  renew(px) { for (const t of this.tiles) if (t.tex) { t.own.uOn.value = 0; t.tex.dispose(); t.tex = null; } for (const f of this.free) f.dispose(); this.free = []; if (px) { this.q.near = px; this.work.width = this.work.height = px; } }
  show(x, z) { for (const t of this.tiles) { const d = Math.hypot(t.x0 + 92 - x, t.z0 + 92 - z); t.me.visible = d < 3000; if (t.sub > 1) { const i = this.ix[d < 420 ? t.sub : t.sub + 'far']; if (t.me.geometry.index !== i) t.me.geometry.setIndex(i); } } }
  async aerial(k) { const [i, j] = k.split('_').map(Number), p = Math.floor(i / 4) + '_' + Math.floor(j / 4); let q = this.packs.get(p); if (!q) { this.packs.set(p, q = fetch(`./o/p${p}.json`).then(r => r.json())); if (this.packs.size > 5) this.packs.delete(this.packs.keys().next().value); } const b = atob((await q)[k]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return createImageBitmap(new Blob([u], { type: 'image/webp' })); }
  update(x, z, r) {                                        // sharpen at most one tile per call
    let best = null; const S = this.S; for (const t of this.tiles) { const d = Math.hypot(Math.max(t.x0 - x, 0, x - t.x0 - S), Math.max(t.z0 - z, 0, z - t.z0 - S)); if (t.tex && d > this.q.sharp + 70) { t.own.uOn.value = 0; this.free.push(t.tex); t.tex = null; } else if (!t.tex && !t.wait && d < this.q.sharp && (!best || d < best.d)) best = { t, d }; }
    if (!best) return false; const t = best.t; if (t.k && !t.img) { t.wait = true; this.aerial(t.k).then(i => { t.img = i; }, () => { t.k = null; }).finally(() => { t.wait = false; }); return true; }
    const wc = this.work.getContext('2d'); paint(wc, t.x0, t.z0, S, this.q.near); if (t.img) { wc.setTransform(1, 0, 0, 1, 0, 0); wc.drawImage(t.img, 0, 0, this.q.near, this.q.near); t.img.close(); t.img = null;
      const cp = new Path2D(), kk = this.q.near / S; let any = false; for (const a of world.ortho.parks || []) { const p = dec(a); let l = 1e9, u = 1e9, r_ = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { l = Math.min(l, p[i]); r_ = Math.max(r_, p[i]); u = Math.min(u, p[i + 1]); d = Math.max(d, p[i + 1]); } if (r_ < t.x0 || l > t.x0 + S || d < t.z0 || u > t.z0 + S) continue; any = true; for (let i = 0; i < p.length; i += 2) cp[i ? 'lineTo' : 'moveTo']((p[i] - t.x0) * kk, (p[i + 1] - t.z0) * kk); cp.closePath(); }
      if (any) { wc.save(); wc.clip(cp, 'nonzero'); paint(wc, t.x0, t.z0, S, this.q.near, undefined, false); wc.restore(); wc.setTransform(1, 0, 0, 1, 0, 0); } } let tx = this.free.pop(); if (!tx) tx = tex2(this.work, this.q.aniso);
    tx.needsUpdate = true; r.initTexture(tx); t.tex = tx; t.own.uNear.value = tx; t.own.uOn.value = 1; return true;
  }
}

export function sky(scene, q) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 vD;${LIB}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<${q.hi ? 5 : 3};i++){s+=a*ns(p);p=p*2.1+7.;a*=.5;}return s;}
    void main(){vec3 d=normalize(vD);vec3 c;if(uDay>.99)c=photoSky(d,0.);else{c=skyAt(d);}if(uCap>.5){c=min(c,vec3(9.));c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.03,1.,.96),.45);c=mix(c,uHor*.42*vec3(1.,.95,.86),smoothstep(.02,-.10,d.y));}if(d.y>.01&&uDay<.99){vec2 p=d.xz/(d.y+.12)*1.5+uTime*.004;float n=fb(p),n2=fb(p+uSun.xz*.25);float k=smoothstep(.48,.78,n)*smoothstep(.01,.18,d.y);vec3 cl=mix(uHor*1.05+uSunC*.12,mix(uHor,uTop,.4)*.8,clamp((n2-.35)*1.6,0.,1.));c=mix(c,cl,k*.8*(1.-uNight*.6)*(1.-uDay));
      vec2 g=floor(d.xz/(d.y+.3)*160.);c+=uNight*step(.9988,h21(g))*h21(g+3.)*.7*(1.-k);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = -1; scene.add(s); return s;
}
let wm = null;
const lake = (l, rs, s, y) => { const C = V2(dec(rs[0], s)), HH = rs.slice(1).map(r => V2(dec(r, s))), a = [C, ...HH].flat(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.flatMap(v => [v.x, y, v.y]), 3)); g.setIndex(THREE.ShapeUtils.triangulateShape(C, HH).flatMap(f => [f[0], f[2], f[1]])); const m = new THREE.Mesh(g, wm); m.matrixAutoUpdate = false; return m; };
export function farWater(scene) { if (!wm) wm = waterMat(); for (const [l, ...rs] of world.core.water) scene.add(lake(l, rs, 1, l / 10 - .35)); }
export function river(scene, s) {                          // lakes, bays and the Dnipro inside one sector, each at its own level
  if (!wm) wm = waterMat(); s.wat = [];
  for (const [l, ...rs] of s.w.water) { const m = lake(l, rs, 10, l / 10); scene.add(m); s.wat.push(m); }
}
function waterMat() {
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } }, fog: true, vertexShader: 'varying vec3 vP;varying float vFogDepth;void main(){vP=position;vec4 v=modelViewMatrix*vec4(position,1.);vFogDepth=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: `varying vec3 vP;varying float vFogDepth;uniform vec3 fogColor,uOpen;uniform float fogDensity;${LIB}
    void main(){vec2 p=vP.xz;float t=uTime;float am=exp(-vFogDepth*.006);vec3 n=normalize(vec3(am,1.,am)*vec3(sin(p.x*.21+t*.9+sin(p.y*.13))*.012+sin(p.y*.9+p.x*.35-t*1.7)*.016+sin(p.x*2.3-p.y*1.1+t*2.6)*.014+sin(p.y*4.7+p.x*2.9+t*3.4)*.010,1.,cos(p.y*.27+t*.8+sin(p.x*.17))*.012+cos(p.x*1.1-p.y*.4+t*1.3)*.016+cos(p.y*2.6+p.x*.9-t*2.3)*.014+cos(p.x*5.1-p.y*3.3+t*3.1)*.010));vec3 V=normalize(vP-cameraPosition),r=reflect(V,n);r.y=abs(r.y);float f=.1+.9*pow(1.-max(dot(-V,n),0.),4.);vec3 c=mix(vec3(.05,.12,.13)*(1.-uNight*.8),skyAt(r),f);if(uSnow>.01){float i1=sin(p.x*.031+sin(p.y*.017)*2.)+sin(p.y*.023+sin(p.x*.041)*1.6)+sin(p.x*.13+p.y*.17)*.35;float ic=smoothstep(.1,.45,i1)*uSnow;if(uOpen.z>0.)ic*=smoothstep(uOpen.z*.8,uOpen.z,length(p-uOpen.xy)+i1*5.);c=mix(c,vec3(.62,.69,.76)*(.5+.5*uSunC.r)*mix(1.,.10,uNight)*(.9+.1*sin(p.x*1.7)*sin(p.y*1.3)),ic*.9);}float k=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);gl_FragColor=vec4(mix(c,fogColor,k),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  m.side = THREE.DoubleSide; return m;
}
