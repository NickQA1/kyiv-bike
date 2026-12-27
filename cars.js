// Vehicles: brand-free models built by src/cars_build.py (own work), instanced, with distance LODs.
import * as THREE from './lib/three.module.js';
import { U as CU, HEAD as BEAM, SNOW } from './city.js';

const DIR = new URL('./m/', import.meta.url).href, V = new THREE.Vector3(), DIRV = new THREE.Vector3(), M = new THREE.Matrix4(), COL = new THREE.Color();
const MODELS = ['sedan', 'hatch', 'suv', 'van', 'bus', 'c203', 'hellcat', 'prius'];
// kind -> model, "extra" parts shown (taxi sign, route board, trolley poles), usual colours
export const KINDS = {
  sedan: { m: 'sedan', x: 0, c: ['#eeeeea', '#17191c', '#80868b', '#b4b8ba', '#1d3557', '#5d1518', '#3b4043'] },
  hatch: { m: 'hatch', x: 0, c: ['#a3161b', '#eeeeea', '#2c5d8f', '#8b9196', '#1b1d20', '#c9cbc9'] },
  suv: { m: 'suv', x: 0, c: ['#15171a', '#f0f0ec', '#4a5054', '#2b3a33', '#7d8488', '#33261f'] },
  van: { m: 'van', x: 0, c: ['#f1f1ee', '#f1f1ee', '#a9aeb1', '#22364f'] },
  marshrutka: { m: 'van', x: 1, c: ['#f2b50f', '#f2f2ee', '#f2b50f'] },
  taxi: { m: 'sedan', x: 1, c: ['#f0b414', '#f3f3f0', '#f0b414'] },
  trolley: { m: 'bus', x: 1, c: ['#1f56b0', '#f4f3ee'] },
  bus: { m: 'bus', x: 0, c: ['#f4f3ee', '#1f56b0'] },
  c203: { m: 'c203', x: 0, c: ['#121316', '#f1f1ec', '#16294f', '#17402f', '#5a1020', '#6fa3cf', '#b3171c'] },   // never silver: that one is the owner's
  prius: { m: 'prius', x: 0, c: ['#8d9195'] },   // deliveries only
  hellcat: { m: 'hellcat', x: 0, c: ['#b3121a', '#e8641b', '#1f4fb0', '#f1f1ec', '#6fae1f', '#8f979c', '#f0c21a', '#4b1d6b'] },   // never black: that one stands at Борщагівська, 12
};
/** Paint of the owner's own car (one parked c203, see parkOne); no other vehicle uses it. */
export const OWNER_COL = '#a19d9c';
const MIX = ['sedan', 'suv', 'c203', 'taxi', 'marshrutka', 'trolley', 'hellcat', 'sedan', 'c203', 'hatch', 'van', 'suv', 'bus', 'sedan', 'c203', 'taxi', 'hatch', 'hellcat'];
const PMIX = ['sedan', 'suv', 'hatch', 'c203', 'suv', 'hatch', 'hellcat', 'van'];

const dec = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
// joins the mirrored half and the unmirrored parts into one geometry
function geom(half, full, flip2) {
  const h = half && half.v ? half : null, f = full && full.v ? full : null, nv = (h ? h.v * 2 : 0) + (f ? f.v : 0), ni = ((h ? h.f * 2 : 0) + (f ? f.f : 0)) * 3;
  const p = new Float32Array(nv * 3), n = new Int16Array(nv * 3), u = new Uint16Array(nv * 2), a = new Uint8Array(nv * 4), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, q = 0;
  const put = (g, s) => { const P = dec(g.p, Int16Array), N = dec(g.n, Int16Array), I = dec(g.i, Uint16Array); for (let i = 0; i < g.v; i++) { const k = (v + i) * 3; p[k] = P[i * 3] / 4096 * s; p[k + 1] = P[i * 3 + 1] / 4096; p[k + 2] = P[i * 3 + 2] / 4096; n[k] = N[i * 3] * s; n[k + 1] = N[i * 3 + 1]; n[k + 2] = N[i * 3 + 2]; } u.set(dec(g.u, Uint16Array), v * 2); a.set(dec(g.a, Uint8Array), v * 4); for (let i = 0; i < I.length; i += 3) { ix[q++] = I[i] + v; ix[q++] = I[i + (s > 0 ? 1 : 2)] + v; ix[q++] = I[i + (s > 0 ? 2 : 1)] + v; } v += g.v; };
  if (h) { put(h, 1); put(h, -1); } if (f) put(f, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2, true)); g.setAttribute('aP', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const rep = (s, k, a, b) => { if (!s[k].includes(a)) console.warn('cars: shader chunk not found', a); s[k] = s[k].replace(a, b); };

const NIGHT = { value: 0 }, NOL = { uLamp: { value: null }, uW: { value: new THREE.Vector4(0, 0, 1, 1) } };
const HEAD = 'attribute vec4 aP;\n#ifdef CAR_I\nattribute vec4 aI;\n#endif\nuniform vec4 uAx;uniform float uPlate,uWx;varying float vMe,vTy;varying vec3 vWp;varying float vF;';
const ROT = (v, o = '') => `if(aP.x>.5&&aP.x<2.5){float wa=aP.x<1.5?wA.x:wA.y,ca=cos(wa),sa=sin(wa);${v}.yz=mat2(ca,sa,-sa,ca)*${v}.yz;if(aP.x<1.5&&wA.z!=0.){float cs=cos(wA.z),ss=sin(wA.z);${o ? `float ox=sign(${v}.x)*uWx;${v}.x-=ox;` : ''}${v}.xz=mat2(cs,-ss,ss,cs)*${v}.xz;${o ? `${v}.x+=ox;` : ''}}}`;   // rolling forward: the top of the wheel moves to +z
const CI = 'vec3 ip=instanceMatrix[3].xyz;\n#ifdef CAR_I\nvec4 cI=aI;\n#else\nvec4 cI=vec4(ip.x*3.,0.,fract(sin(dot(floor(ip.xz*8.),vec2(12.9898,78.233)))*43758.5453),0.);\n#endif\nvec3 wA=vec3(cI.x,cI.x,0.);\n#ifdef CAR_I\nfloat rr=floor(cI.x/8.);wA=vec3(cI.x-rr*8.,rr*.0245437,(cI.w-step(.5,cI.w))*2.);\n#endif\n';
function vertex(s) {
  rep(s, 'vertexShader', '#include <common>', '#include <common>\n' + HEAD);
  rep(s, 'vertexShader', '#include <uv_vertex>', '#include <uv_vertex>\nvMe=aP.y/255.;vTy=aP.x;' + CI + 'if(aP.x>3.5&&aP.x<4.5)vMapUv.y+=floor(cI.z*7.99)*uPlate;vF=cI.y;');
  rep(s, 'vertexShader', '#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + ROT('objectNormal'));
}
const BEGIN = `#include <begin_vertex>
if(aP.x>.5&&aP.x<2.5){vec2 c=vec2(uAx.z,aP.x<1.5?uAx.x:uAx.y);transformed.yz-=c;${ROT('transformed', 1)}transformed.yz+=c;}
if((aP.x>2.5&&aP.x<3.5&&cI.y<.5)||(aP.x>4.5&&aP.x<5.5&&cI.w<.5))transformed=vec3(0.,uAx.z,0.);`;
// what the lower half of the sky photo cannot give: street, kerbs and house fronts mirrored in the paint
const ENV = `vec3 carEnv(vec3 c,vec3 r){float a=atan(r.x,r.z);float roof=.10+.07*sin(a*3.+vWp.x*.02)+.05*sin(a*7.3+vWp.z*.03)+.03*sin(a*17.);float h=smoothstep(roof+.05,roof-.03,r.y)*smoothstep(-.02,.03,r.y);float g=smoothstep(.03,-.05,r.y);vec3 l=vec3(dot(c,vec3(.3,.6,.1)));c=mix(c,l*vec3(.36,.33,.29)+c*.06,h*.75);return mix(c,l*vec3(.30,.30,.31)*(1.-.5*smoothstep(-.1,-.7,r.y)),g*.8);}`;
function envPatch(s) {
  rep(s, 'fragmentShader', '#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;', 'return carEnv(envMapColor.rgb,reflectVec)*envMapIntensity;'));   // the first match is getIBLRadiance
}
function material(model, tex, lod, U, q) {
  const phys = q.hi && lod === 'near', m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ map: tex.a, roughness: 1, metalness: 1, side: lod === 'near' ? THREE.DoubleSide : THREE.FrontSide }); if (phys) { m.clearcoat = 1; m.clearcoatRoughness = .04; }
  const uni = { tB: { value: tex.b }, uWx: { value: model.wid - .14 }, uAx: { value: new THREE.Vector4(...model.axle) }, uPlate: { value: model.plate[0] }, uCarN: NIGHT, uLamp: U.uLamp, uW: U.uW, uSnow: CU.uSnow, uNight: CU.uNight, uHead: CU.uHead, uBikeP: CU.uBikeP, uBikeD: CU.uBikeD }, two = model.kind === 'bus';
  m.defines = { ...m.defines, ...(model.inst ? { CAR_I: '' } : {}), ...(lod !== 'far' && q.hi ? { CAR_BUMP: '' } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni); vertex(s); rep(s, 'vertexShader', '#include <begin_vertex>', BEGIN + '\nvWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    rep(s, 'fragmentShader', '#include <common>', '#include <common>\nuniform sampler2D tB,uLamp;uniform vec4 uW;uniform float uCarN,uSnow,uNight;uniform vec2 uHead;uniform vec3 uBikeP,uBikeD;varying float vMe,vTy,vF;varying vec3 vWp;' + BEAM + SNOW + ENV); envPatch(s);
    rep(s, 'fragmentShader', '#include <color_fragment>', `vec4 tb=texture2D(tB,vMapUv);vec3 base=diffuseColor.rgb;vec3 pc=vec3(1.);
#if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)
pc=vColor.rgb;
#endif
${two ? 'vec3 pc2=pc.r>.5?vec3(.52,.012,.016):vec3(.86,.60,.03);pc=mix(pc2,pc,smoothstep(.35,.65,base.g/max(base.r,.02)));base=mix(base,vec3(max(base.r,base.g)),smoothstep(.04,.42,tb.b));' : ''}
tb.b=smoothstep(.04,.42,tb.b);diffuseColor.rgb=mix(base,base*pc,tb.b);
#ifdef DOUBLE_SIDED
if(!gl_FrontFacing&&vTy<.5){diffuseColor.rgb=vec3(.02,.02,.021);tb=vec4(.95,.5,0.,1.);}
#endif`);
    rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', phys ? 'float roughnessFactor=mix(tb.r,.50,tb.b);' : 'float roughnessFactor=max(tb.r,.045);');
    rep(s, 'fragmentShader', '#include <metalnessmap_fragment>', `float metalnessFactor=max(vMe,tb.b*${phys ? '.22' : '.12'});`);
    if (phys) rep(s, 'fragmentShader', '#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\nclearcoatNormal=normal;');
    rep(s, 'fragmentShader', '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef CAR_BUMP
{vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);float h0=tb.g;vec2 dh=vec2(texture2D(tB,vMapUv+dx).g-h0,texture2D(tB,vMapUv+dy).g-h0)*.012*smoothstep(26.,10.,vViewPosition.z);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dh.x*r1+dh.y*r2);normal=normalize(abs(dt)*normal-gr*faceDirection);}
#endif
vec3 wN=normalize(normal*mat3(viewMatrix));if(vF<-1.5&&uSnow>.01){float sk=uSnow*smoothstep(.45,.8,wN.y+.10*sin(vWp.x*7.+sin(vWp.z*5.))*sin(vWp.z*6.))*.96;diffuseColor.rgb=winter(diffuseColor.rgb,sk);roughnessFactor=mix(roughnessFactor,.9,sk);metalnessFactor*=1.-sk;tb.b*=1.-sk;}`);
    if (phys) rep(s, 'fragmentShader', '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=tb.b;');
    rep(s, 'fragmentShader', '#include <emissivemap_fragment>', `{float mx=max(base.r,max(base.g,base.b)),mn=min(base.r,min(base.g,base.b));float on=step(-.5,vF)*(1.-smoothstep(.02,.3,tb.b))*(1.-step(.05,vMe))*step(tb.r,.42);float wh=smoothstep(.55,.8,mn),rd=smoothstep(.6,.95,1.-base.g/max(base.r,.001))*smoothstep(.10,.30,base.r),ye=((vTy>2.5&&vTy<3.5)||vTy>6.5)?1.:0.;totalEmissiveRadiance+=on*uCarN*(base*wh*vec3(3.2,3.,2.5)*(vTy>3.5&&vTy<4.5?.03:1.)+vec3(2.6,.10,.05)*rd*(.35+base.r)+base*ye*1.4);}`);
    rep(s, 'fragmentShader', '#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*headAt(vWp,wN);outgoingLight+=diffuseColor.rgb*vec3(1.,.72,.40)*texture2D(uLamp,(vWp.xz-uW.xy)/uW.zw).r*uCarN*1.6*(.35+.65*clamp(transformDirectionByInverseViewMatrix(normal,viewMatrix).y,0.,1.));\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => `car${two ? 2 : 1}${lod}${phys ? 'p' : ''}${model.inst ? 'i' : ''}${q.hi ? 'h' : ''}`; return m;
}
function glassMaterial(model, U, q) {
  const m = new THREE.MeshStandardMaterial({ color: '#0a0d0d', roughness: .03, metalness: 0, transparent: true, opacity: .52, depthWrite: false }); m.envMapIntensity = 1; m.defines = { ...m.defines, ...(model.inst ? { CAR_I: '' } : {}) };
  m.onBeforeCompile = s => {
    rep(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vWp;'); rep(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    rep(s, 'fragmentShader', '#include <common>', '#include <common>\nvarying vec3 vWp;' + ENV); envPatch(s);
    rep(s, 'fragmentShader', '#include <opaque_fragment>', 'float sp=clamp(max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)),0.,1.);outgoingLight/=max(diffuseColor.a+(1.-diffuseColor.a)*sp*.8,.05);diffuseColor.a=diffuseColor.a+(1.-diffuseColor.a)*sp*.8;\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'carglass' + (model.inst ? 'i' : ''); return m;
}

let LIB = null;
const img = (url, size) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { if (!size || i.width <= size) return ok(i); const c = document.createElement('canvas'); c.width = size; c.height = Math.round(size * i.height / i.width); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); ok(c); }; i.onerror = () => no(new Error('cars: ' + url)); i.src = url; });
const strip = g => {                                            // parked cars: no driver, roof sign or poles
  const o = g.clone(), a = g.attributes.aP.array, i = g.index.array; o.setIndex(new THREE.BufferAttribute(i.filter((_, k) => { const t = a[i[k - k % 3] * 4]; return t !== 3 && t !== 5; }), 1)); return o;
};
/** Loads all models once. Await it before creating Fleet or calling parkedCars. */
export async function loadCars(q = {}) {
  if (LIB) return LIB; const L = {};
  await Promise.all(MODELS.map(async k => {
    const [J, a, b] = await Promise.all([fetch(DIR + `car_${k}.json`).then(r => { if (!r.ok) throw new Error('cars: ' + k + ' ' + r.status); return r.json(); }), img(DIR + `car_${k}_a.webp`, q.hi ? 0 : 1024), img(DIR + `car_${k}_b.webp`, q.hi ? 0 : 1024)]);
    const tex = {}; for (const [n, i] of [['a', a], ['b', b]]) { const t = tex[n] = new THREE.Texture(i); t.flipY = false; t.colorSpace = n === 'a' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = q.aniso || 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }
    const n = J.lod[q.hi ? 'near' : 'mid'], f = J.lod.far; L[k] = { kind: k, axle: J.axle, len: J.len, wid: J.wid, lamps: J.lamps, plate: J.plate, tex, near: geom(n.half, n.full), glass: geom(n.glass, n.glassF), far: geom(f.half, f.full) };
  })); return LIB = L;
}
const NEAR = q => q.carNear || (q.hi ? 45 : 26);

// soft contact shadow: one quad per car, alpha from distance to a rounded box
function shadowMat(inst) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 vU;varying vec2 vS;varying float vD;void main(){vU=uv*2.-1.;vS=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);vD=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec2 vU;varying vec2 vS;varying float vD;void main(){vec2 h=vS*.5,p=abs(vU)*h,b=h-vec2(.62);float d=length(max(p-b,0.))+min(max(p.x-b.x,p.y-b.y),0.);float a=1.-smoothstep(-.42,.55,d);gl_FragColor=vec4(0.,0.,0.,a*a*.80*smoothstep(150.,90.,vD));}' });
}
const quad = () => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; };
const size = m => [m.wid * 2 + .62, m.len[0] - m.len[1] + .55, (m.len[0] + m.len[1]) / 2];

/** Moving vehicles. n = number of vehicles, mix = optional array of kind names by index, U = optional {uLamp,uW} for street-lamp light. */
export class Fleet {
  constructor(scene, q, n, mix = null, U = NOL) {
    if (!LIB) throw new Error('cars: await loadCars(q) first'); this.n = n; this.q = q; this.eye = new THREE.Vector3(); this.k = []; this.near = NEAR(q); this.on = new Uint8Array(n); this.m = new Float32Array(n * 16); this.c = new Float32Array(n * 3); this.spin = new Float32Array(n); this.rear = new Float32Array(n); this.steer = new Float32Array(n); this.free = null; this.sp = new Float32Array(n); this.brk = new Float32Array(n); this.stop = null; this.px = new Float32Array(n * 3).fill(NaN); this.driver = new Uint8Array(n).fill(1); this.pn = Float32Array.from({ length: n }, (_, i) => (i * .618034) % 1); const cnt = {};
    for (let i = 0; i < n; i++) { const k = mix ? mix[i % mix.length] : MIX[i % MIX.length]; this.k.push(k); const m = KINDS[k].m; cnt[m] = (cnt[m] || 0) + 1; this.setColor(i, KINDS[k].c[Math.floor(i / 3 + i) % KINDS[k].c.length]); }
    this.sets = {}; for (const k in cnt) {
      const L = LIB[k], mk = { ...L, inst: true }, N = cnt[k], add = (geo, mat, sh) => { const g = geo.clone(), im = new THREE.InstancedMesh(g, mat, N); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); im.aI = a; im.frustumCulled = false; im.castShadow = sh; im.receiveShadow = sh; im.count = 0; im.matrixAutoUpdate = false; scene.add(im); return im; };
      const near = add(L.near, material(mk, L.tex, 'near', U, q), true), glass = add(L.glass, glassMaterial(mk, U, q), false), far = add(L.far, material(mk, L.tex, 'far', U, q), true); glass.renderOrder = 3; for (const im of [near, far]) im.customDepthMaterial = depthMat(mk); this.sets[k] = { near, glass, far, L };
    }
    this.sh = new THREE.InstancedMesh(quad(), shadowMat(), n); this.sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.sh.frustumCulled = false; this.sh.renderOrder = 1; scene.add(this.sh); this.glow = glow(n); this.pool = pool(n); scene.add(this.glow, this.pool);
  }
  kind(i) { return this.k[i]; }
  /** half length and half width of vehicle i, m */
  size(i) { const m = LIB[KINDS[this.k[i]].m]; return [(m.len[0] - m.len[1]) / 2, m.wid]; }
  setColor(i, css) { COL.set(css); this.c[i * 3] = COL.r; this.c[i * 3 + 1] = COL.g; this.c[i * 3 + 2] = COL.b; }
  set(i, matrix, visible = true) {
    this.on[i] = visible ? 1 : 0; const e = matrix.elements; this.m.set(e, i * 16); const k = i * 3, dx = e[12] - this.px[k], dy = e[13] - this.px[k + 1], dz = e[14] - this.px[k + 2], s = Math.hypot(e[8], e[9], e[10]) || 1, d = (dx * e[8] + dy * e[9] + dz * e[10]) / s; if (Math.abs(d) < 4) { const w = d / LIB[KINDS[this.k[i]].m].axle[3], T = 6.2831853; this.spin[i] = (this.spin[i] + w + T) % T; this.rear[i] = (((this.rear[i] + (this.free ?? w)) % T) + T) % T; } { const v = Math.abs(d) < 4 ? Math.abs(d) / Fleet.dt : 0, a = (v - this.sp[i]) / Fleet.dt; this.sp[i] += (v - this.sp[i]) * .35; const w = v < .15 && this.brk[i] > .3 ? 1 : a < -2.2 ? 1 : 0; this.brk[i] += (w - this.brk[i]) * (w ? .3 : .12); } this.px[k] = e[12]; this.px[k + 1] = e[13]; this.px[k + 2] = e[14];
  }
  /** call once per frame after all set(); camera = THREE.Camera or {x,y,z} */
  flush(camera) {
    if (camera) camera.isObject3D ? camera.getWorldPosition(this.eye) : this.eye.set(camera.x, camera.y ?? 1.6, camera.z); for (const k in this.sets) { const s = this.sets[k]; s.a = s.b = 0; } const cd = camera && camera.isCamera ? camera.getWorldDirection(DIRV) : null; let ns = 0, ng = 0, np = 0; const g = this.glow.geometry.attributes, pm = this.pool.instanceMatrix.array, night = NIGHT.value > .08 && !this.dark, lit = !this.dark, FX_ = [];
    for (let i = 0; i < this.n; i++) {
      if (!this.on[i]) continue; const K = KINDS[this.k[i]], s = this.sets[K.m], o = i * 16, m = this.m.subarray(o, o + 16), d = Math.hypot(m[12] - this.eye.x, m[13] - this.eye.y, m[14] - this.eye.z), back = cd && (m[12] - this.eye.x) * cd.x + (m[14] - this.eye.z) * cd.z < -8, nr = !back && d < this.near + (K.m === 'bus' ? 8 : 0), put = (im, j) => { im.instanceMatrix.array.set(m, j * 16); im.instanceColor.array.set(this.c.subarray(i * 3, i * 3 + 3), j * 3); const a = im.aI.array; a[j * 4] = ((this.spin[i] % 6.2831853) + 6.2831853) % 6.2831853 + 8 * Math.floor(this.rear[i] / 6.2831854 * 256); a[j * 4 + 1] = this.dark ? this.snowy ? -2 : -1 : K.x; a[j * 4 + 2] = this.pn[i]; a[j * 4 + 3] = this.driver[i] + this.steer[i] * .5; };
      if (nr) { put(s.near, s.a); put(s.glass, s.a++); } else put(s.far, s.b++);
      const [w, l, c] = size(s.L), h = this.sh.instanceMatrix.array, q = ns++ * 16; for (let j = 0; j < 3; j++) { h[q + j] = m[j] * w; h[q + 4 + j] = m[4 + j]; h[q + 8 + j] = m[8 + j] * l; h[q + 12 + j] = m[12 + j] + m[4 + j] * .03 + m[8 + j] * c; } h[q + 15] = 1;
      const bk = this.stop ? this.stop[0] : this.brk[i], rv = this.stop ? this.stop[1] : 0; if (night || lit && d < 160 && (bk > .3 || rv)) { for (const [x, y, z, t] of s.L.lamps) for (const sg of [1, -1]) { if (!t && !night) continue; const j = ng++; if (j >= g.position.count) break; V.set(x * sg, y, z).applyMatrix4(M.fromArray(m)); g.position.array.set([V.x, V.y, V.z], j * 3); g.aD.array.set([m[8], m[9], m[10], t ? rv ? 3 : 1 + (bk > .3 ? 1 : 0) : 0], j * 4); } if (!night || this.beam) continue; const p = np++ * 16, z = s.L.len[0] + 6.2; for (let j = 0; j < 3; j++) { pm[p + j] = m[j] * 7; pm[p + 4 + j] = m[4 + j]; pm[p + 8 + j] = m[8 + j] * 13; pm[p + 12 + j] = m[12 + j] + m[4 + j] * .05 + m[8 + j] * z; } pm[p + 15] = 1; }
    }
    for (const k in this.sets) { const s = this.sets[k]; for (const [im, c] of [[s.near, s.a], [s.glass, s.a], [s.far, s.b]]) { im.count = c; im.visible = c > 0; if (c) { im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = im.aI.needsUpdate = true; } } }
    this.sh.count = ns; this.sh.instanceMatrix.needsUpdate = true; this.glow.visible = ng > 0; this.pool.visible = np > 0; if (ng) { this.glow.geometry.setDrawRange(0, ng); g.position.needsUpdate = g.aD.needsUpdate = true; this.pool.count = np; this.pool.instanceMatrix.needsUpdate = true; }
  }
  /** colour of vehicle i as css, to hand it over to another fleet */
  color(i) { return '#' + COL.fromArray(this.c, i * 3).getHexString(); }
  /** seconds per frame, set by the main loop: brake lights read slowing down from it */
  static dt = 1 / 60;
  night(level) { NIGHT.value = level; }
  dispose() { for (const k in this.sets) for (const m of ['near', 'glass', 'far']) { const o = this.sets[k][m]; o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); o.customDepthMaterial?.dispose(); o.dispose(); } for (const o of [this.sh, this.glow, this.pool]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } }
  /** front, back, half width, wheelbase, wheel radius and height of vehicle i, m */
  dims(i = 0) { const L = LIB[KINDS[this.k[i]].m]; return { az: [L.axle[0], L.axle[1]], f: L.len[0], b: L.len[1], w: L.wid, base: L.axle[0] - L.axle[1], r: L.axle[3], h: L.near.boundingBox.max.y }; }
}
function depthMat(model) {                                      // shadow pass: hide unused parts, no glass
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.defines = { ...m.defines, ...(model.inst ? { CAR_I: '' } : {}) };
  m.onBeforeCompile = s => { s.uniforms.uAx = { value: new THREE.Vector4(...model.axle) }; rep(s, 'vertexShader', '#include <common>', '#include <common>\nattribute vec4 aP;\n#ifdef CAR_I\nattribute vec4 aI;\n#endif\nuniform vec4 uAx;'); rep(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n#ifdef CAR_I\nfloat ex=aI.y;\n#else\nfloat ex=0.;\n#endif\nif(aP.x>2.5&&aP.x<3.5&&ex<.5)transformed=vec3(0.,uAx.z,0.);'); };
  m.customProgramCacheKey = () => 'cardepth' + (model.inst ? 'i' : ''); return m;
}
function glow(n) {
  const g = new THREE.BufferGeometry(), N = n * 6; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); for (const k of ['position', 'aD']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uCarN: NIGHT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uCarN;attribute vec4 aD;varying vec3 vC;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 d=normalize((modelViewMatrix*vec4(aD.xyz,0.)).xyz)*(aD.w>.5?-1.:1.);float f=dot(d,normalize(-v.xyz));float nn=min(uCarN*1.3,1.);float k=aD.w>.5?smoothstep(-.05,.5,f)*(aD.w>1.5?1.15:.6*nn):nn*(smoothstep(-.02,.35,f)*.45+pow(max(f,0.),24.)*1.1);vC=(aD.w>2.5?vec3(.9,.92,1.):aD.w>.5?vec3(1.,.05,.02):vec3(1.,.93,.80))*k*exp(v.z*.004);v.xyz+=normalize(-v.xyz)*.25;gl_Position=projectionMatrix*v;gl_PointSize=clamp((aD.w>1.5?760.:aD.w>.5?460.:1000.)/-v.z,3.,150.);}', fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-r,0.),3.)*.8+smoothstep(.16,.04,r)*.7;gl_FragColor=vec4(vC*a,1.);}' })); p.frustumCulled = false; p.renderOrder = 5; p.visible = false; return p;
}
function pool(n) {                                              // light thrown on the asphalt ahead of the car
  const m = new THREE.InstancedMesh(quad(), new THREE.ShaderMaterial({ uniforms: { uCarN: NIGHT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 vU;varying float vD;void main(){vU=vec2(uv.x*2.-1.,1.-uv.y);vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);vD=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform float uCarN;varying vec2 vU;varying float vD;void main(){float t=vU.y,w=.22+.7*t;float a=smoothstep(w,w*.25,abs(vU.x))*smoothstep(0.,.10,t)*pow(1.-t,1.6);gl_FragColor=vec4(vec3(1.,.92,.76)*a*.34*uCarN*smoothstep(160.,60.,vD),1.);}' }), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; return m;
}

/** One car standing at a fixed place, empty and with its lamps off. matrix = its pose (model: +z forward, y = 0 on the ground). Call .flush(camera) on the result every frame. */
export function parkOne(scene, q, matrix, U = NOL, kind = 'c203', color = OWNER_COL, plate = '') {
  let k = kind; if (plate) { const m = KINDS[kind].m; k = kind + '/' + plate; LIB[k] ||= { ...LIB[m], tex: { a: named(LIB[m], plate), b: LIB[m].tex.b } }; Object.defineProperty(KINDS, k, { value: { ...KINDS[kind], m: k }, configurable: true }); }     // hidden kind: no other fleet picks it
  const f = new Fleet(scene, q, 1, [k], U); f.setColor(0, color); f.driver[0] = 0; f.dark = true; f.set(0, matrix, true); return f;
}
/** Copy of a model's colour map with every number plate reading `text`; the blue country strip stays. */
function named(L, text) {
  const t = L.tex.a, W = t.image.width, H = t.image.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(t.image, 0, 0);
  const { aP, uv } = L.near.attributes, r = [1, 1, 0, 0]; for (let i = 0; i < aP.count; i++) if (aP.getX(i) === 4) { r[0] = Math.min(r[0], uv.getX(i)); r[1] = Math.min(r[1], uv.getY(i)); r[2] = Math.max(r[2], uv.getX(i)); r[3] = Math.max(r[3], uv.getY(i)); }
  const x = r[0] * W, w = (r[2] - r[0]) * W, h = (r[3] - r[1]) * H; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `700 ${h}px Arial,"Liberation Sans",sans-serif`; const m = g.measureText(text), a = m.actualBoundingBoxAscent, sy = h * .62 / a, sx = Math.min(sy * 1.15, w * .74 / m.width);
  for (let n = 0; n < 8; n++) { const y = (r[1] + n * L.plate[0]) * H; g.fillStyle = '#eeeeea'; g.fillRect(x + w * .125, y + h * .12, w * .845, h * .76); g.save(); g.translate(x + w * .548, y + h * .81); g.scale(sx, sy); g.fillStyle = '#0c0c0e'; g.fillText(text, 0, 0); g.restore(); }
  const o = new THREE.Texture(c); o.flipY = false; o.colorSpace = t.colorSpace; o.anisotropy = t.anisotropy; o.generateMipmaps = true; o.minFilter = t.minFilter; o.needsUpdate = true; return o;
}
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Static parked cars. list: {x,y,z,a,c,kind?}; chunked = the function of life.js (scene, geo, mat, list, size, max, min, shadow). */
export function parkedCars(scene, q, chunked, list, U = NOL) {
  if (!LIB) throw new Error('cars: await loadCars(q) first'); const by = {}, sh = {}, near = q.parkNear || (q.hi ? 26 : 18), far = q.carFar || (q.hi ? 260 : 150), S = 24;
  for (const e of list) { const k = e.kind || PMIX[Math.floor(hash(e.x, e.z) * PMIX.length)], K = KINDS[k], v = { ...e, c: e.c || K.c[Math.floor(hash(e.z, e.x) * K.c.length)], s: 1, h: 1 }; (by[K.m] ||= []).push(v); }
  for (const k in by) { const L = LIB[k], n = material(L, L.tex, 'near', U, q), f = material(L, L.tex, 'far', U, q), g = glassMaterial(L, U, q), w = by[k].map(e => ({ ...e, c: null })); const lo = strip(L.far), px = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); chunked(scene, strip(L.near), n, by[k], S, near, 0, false); chunked(scene, lo, px, w, S, near, 0, true); /* light stand-in that only casts the shadow */ chunked(scene, L.glass, g, w, S, near, 0, false); chunked(scene, lo, f, by[k], S, far, near, true);
    const [a, l, c] = size(L), sg = quad(); sg.scale(a, 1, l); sg.translate(0, .03, c); const sm = shadowMat(); sm.vertexShader = sm.vertexShader.replace(/vS=.*?;vec4/, `vS=vec2(${a.toFixed(3)},${l.toFixed(3)});vec4`); chunked(scene, sg, sm, w, S, Math.min(far, 120), 0, false); }
}
/** Same switch as Fleet.night(), for scenes with parked cars only. */
export const carsNight = v => { NIGHT.value = v; };
