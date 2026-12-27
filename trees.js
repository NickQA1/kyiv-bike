// Street trees: procedural branching skeletons dressed with twig cards baked from leaf photos (Poly Haven, CC0).
//   const T = await loadTrees(q)  - textures and geometries (call once, before buildTrees)
//   buildTrees(scene, q, chunked) - same job as trees() in life.js: near mesh, mid mesh, far billboard
// Rebuild of the images: src/trees_leaf.py, src/trees_bake.mjs, src/trees_pack.py
import * as THREE from './lib/three.module.js';
import { hash, ground } from './terrain.js';
import { U, hook } from './city.js';

const VARIANTS = 3, VIEWS = 8, CARD = 10.4, CARDY = -.2, CUT = .4;
const CR = [3.1, 3.5, 3.1];                                 // mean crown radii, used by the analytic self-shadow
export const BAKE = { VARIANTS, VIEWS, CARD, CARDY, BARK: '1.,1.,1.' };
let A = null;

// ---------- textures: coverage-preserving mips, colour weighted by alpha
const LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const SRG = new Uint8Array(4097).map((_, i) => { const c = i / 4096; return Math.round(255 * (c < .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)); });
async function pixels(url) { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height); }
async function leafTex(name, aniso, srcCut = .5) {
  const [col, al] = await Promise.all([pixels(`./m/${name}.webp`), pixels(`./m/${name}_a.webp`)]), W = col.width, H = col.height, d = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + x) * 4, t = ((H - 1 - y) * W + x) * 4; d[t] = col.data[s]; d[t + 1] = col.data[s + 1]; d[t + 2] = col.data[s + 2]; d[t + 3] = al.data[s]; }
  let want = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > srcCut * 255) want++; want /= W * H;
  const mips = [{ data: d, width: W, height: H }]; let src = d, w = W, h = H;
  while (w > 1 || h > 1) {
    const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1), o = new Uint8Array(w2 * h2 * 4), hist = new Uint32Array(256), sx = w > 1 ? 4 : 0, sy = h > 1 ? w * 4 : 0;
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = (y * (h > 1 ? 2 : 1) * w + x * (w > 1 ? 2 : 1)) * 4, t = (y * w2 + x) * 4; let r = 0, g = 0, b = 0, a = 0, k = 0; for (const j of [i, i + sx, i + sy, i + sx + sy]) { const m = src[j + 3] + 4; r += LIN[src[j]] * m; g += LIN[src[j + 1]] * m; b += LIN[src[j + 2]] * m; k += m; a += src[j + 3]; } o[t] = SRG[r / k * 4096 | 0]; o[t + 1] = SRG[g / k * 4096 | 0]; o[t + 2] = SRG[b / k * 4096 | 0]; o[t + 3] = a / 4; hist[a >> 2]++; }
    mips.push({ data: o, width: w2, height: h2, hist }); src = o; w = w2; h = h2;
  }
  for (const m of mips.slice(1)) { let n = 0, v = 255; const N = m.width * m.height * want; while (v > 1 && n + m.hist[v] < N) n += m.hist[v--]; const s = Math.min(4, CUT * 255 / Math.max(v, 1)); for (let i = 3; i < m.data.length; i += 4) m.data[i] = Math.min(255, m.data[i] * s); delete m.hist; }
  const t = new THREE.DataTexture(d, W, H); t.mipmaps = mips; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
const plain = async (name, aniso, srgb, rep) => { const t = await new THREE.TextureLoader().loadAsync(`./m/${name}.webp`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };

// ---------- skeleton
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), GA = 2.39996;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const KIND = [                                               // height, clear stem, crown radius, widest point (0..1 of the crown), stem radius, limbs, seed
  { H: 9.0, clear: 2.3, R: 3.0, wide: .36, r: .17, limbs: 14, seed: 11 },
  { H: 8.2, clear: 2.1, R: 3.35, wide: .42, r: .19, limbs: 13, seed: 29 },
  { H: 9.7, clear: 2.5, R: 2.7, wide: .33, r: .165, limbs: 15, seed: 47 },
];
function skeleton(K) {
  const r = rng(K.seed), rr = (a, b) => a + r() * (b - a), br = [], tips = [], y0 = K.clear * .86, env = y => { const t = Math.min(1, Math.max(0, (y - y0) / (K.H - y0))); return K.R * (t < K.wide ? Math.sqrt(1 - ((K.wide - t) / K.wide) ** 2 * .72) : Math.sqrt(Math.max(0, 1 - ((t - K.wide) / (1 - K.wide)) ** 2))); };
  const grow = (p, d, len, r0, r1, n, up, wob, lvl) => { const pts = [p.clone()], dir = d.clone(), q = p.clone(); for (let i = 0; i < n; i++) { dir.x += rr(-wob, wob); dir.z += rr(-wob, wob); dir.y += up / n + rr(-wob, wob) * .6; dir.normalize(); q.addScaledVector(dir, len / n); pts.push(q.clone()); } const b = { pts, r0, r1, lvl, len }; br.push(b); return b; };
  const at = (b, t) => { const f = t * (b.pts.length - 1), i = Math.min(b.pts.length - 2, f | 0), a = b.pts[i], c = b.pts[i + 1]; return { p: a.clone().lerp(c, f - i), d: c.clone().sub(a).normalize(), r: b.r0 + (b.r1 - b.r0) * t }; };
  const trunk = grow(V(0, -.15, 0), V(rr(-.04, .04), 1, rr(-.04, .04)), K.H * .86, K.r, .028, 7, .1, .055, 0);
  let az = rr(0, 6.28);
  for (let i = 0; i < K.limbs; i++) {
    const t = i / (K.limbs - 1), h = K.clear + (K.H * .80 - K.clear) * t ** 1.12, o = at(trunk, (h + .15) / (K.H * .86)); az += GA + rr(-.35, .35); const el = .5 + t * .62 + rr(-.12, .12), d = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    let L = .4; while (L < 5) { const p = o.p.clone().addScaledVector(d, L); if (Math.hypot(p.x, p.z) > env(p.y) * .84 || p.y > K.H * .95) break; L += .1; } L *= rr(.86, 1.05);
    const limb = grow(o.p, d, L, Math.min(o.r * .62, .022 + L * .021), .012, 4, i < 4 ? .1 : .28, .13, 1), nS = Math.max(3, Math.round(L * 1.55));
    for (let j = 0; j < nS; j++) { const s = .3 + .66 * (j + rr(.1, .7)) / nS, a = at(limb, s), side = j % 2 ? 1 : -1, n = V().crossVectors(a.d, V(0, 1, 0)).normalize(), e = a.d.clone().multiplyScalar(rr(.55, .85)).addScaledVector(n, side * rr(.55, .95)).add(V(0, rr(-.12, .5), 0)).normalize(), l = (1 - s * .55) * L * rr(.42, .62), sub = grow(a.p, e, l, a.r * .62, .006, 2, .12, .12, 2);
      for (let k = 0; k < 2; k++) { const b = at(sub, rr(.35, .8)), m = V(rr(-1, 1), rr(-.4, .8), rr(-1, 1)); const tw = grow(b.p, b.d.clone().multiplyScalar(.7).add(m.multiplyScalar(.7)).normalize(), rr(.4, .75), b.r * .7, .004, 1, 0, 0, 3); tips.push([tw, a.p]); } tips.push([sub, a.p]); } tips.push([limb, at(limb, .7).p]);
  }
  tips.push([trunk, at(trunk, .9).p]); tips.push([trunk, at(trunk, .9).p]);
  const C = V(0, y0 + (K.H - y0) * .48, 0), hy = (K.H - y0) * .56, cards = [];
  for (const [b, clump] of tips) {                          // twigs along the outer part of every fine branch
    const n = b.lvl === 0 ? 5 : b.lvl === 1 ? 4 : b.lvl === 2 ? 4 : 3;
    for (let i = 0; i < n; i++) { const t = b.lvl < 2 ? rr(.62, 1) : i ? rr(.25, 1) : 1, a = at(b, t); const d = a.d.clone().multiplyScalar(i ? .55 : 1).add(V(rr(-1, 1), rr(-.75, .65), rr(-1, 1)).multiplyScalar(i ? .85 : .35)).normalize(), L = rr(.82, 1.12) * (b.lvl === 0 ? .9 : 1), out = a.p.clone().sub(C); out.y *= K.R / hy; out.normalize();
      const nn = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).addScaledVector(out, .7).add(V(0, .35, 0)); nn.addScaledVector(d, -nn.dot(d)).normalize(); const mid = a.p.clone().addScaledVector(d, L * .5); if (Math.hypot(mid.x, mid.z) > env(mid.y) * 1.12 + .15 || mid.y < K.clear * .8) continue; cards.push({ p: a.p, d, nn, L, clump, k: r() * 4 | 0, h: r(), key: r() }); }
  }
  trunk.pts.splice(1, 0, at(trunk, .4 / (K.H * .86)).p);  // short root flare
  cards.sort((a, b) => a.key - b.key); return { br, cards, C, hy, K };
}

// ---------- geometry. aT: ambient light, leaf flutter, hue; aE: position inside the unit crown
const buf = () => ({ p: [], n: [], u: [], t: [], e: [], ix: [] });
const finish = b => { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(b.p, 3)); g.setAttribute('normal', F(b.n, 3)); g.setAttribute('uv', F(b.u, 2)); g.setAttribute('aT', F(b.t, 3)); g.setAttribute('aE', F(b.e, 3)); g.setIndex(b.ix); g.computeBoundingSphere(); return g; };
const inside = (S, v) => [v.x / (S.K.R * 1.06), (v.y - S.C.y) / (S.hy * 1.06), v.z / (S.K.R * 1.06)];
const light = (S, v) => { const e = inside(S, v), r = Math.min(1, Math.hypot(...e)); return (.26 + .78 * r ** 2) * (.86 + .14 * Math.min(1, Math.max(-1, e[1] * 1.3))); };
function bark(S, sides, keep) {                              // sides per branch level, keep: thinnest level drawn
  const b = buf(), X = V(), Y = V();
  for (const c of S.br) {
    const N = sides[c.lvl]; if (c.lvl > keep || !N) continue; const step = sides.step && c.pts.length > 2 ? 2 : 1, P = c.pts.filter((_, i) => i % step === 0 || i === c.pts.length - 1), n = P.length, cone = c.lvl >= 2, rep = c.lvl === 0 ? 2 : 1, base = b.p.length / 3; let v = 0;
    const ref = Math.abs(P[1].y - P[0].y) > .9 * P[1].distanceTo(P[0]) ? V(1, 0, 0) : V(0, 1, 0);
    P.forEach((p, i) => { const d = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(); X.crossVectors(d, ref).normalize(); Y.crossVectors(d, X); if (i) v += p.distanceTo(P[i - 1]) * (c.lvl === 0 ? .9 : 1.4); const f = c.lvl ? i / (n - 1) : Math.max(0, p.y / (S.K.H * .86)); let rad = c.r0 + (c.r1 - c.r0) * f ** (c.lvl ? .8 : .88); if (c.lvl === 0 && i === 0) rad *= 1.42;
      if (cone && i === n - 1) { b.p.push(p.x, p.y, p.z); b.n.push(d.x, d.y, d.z); b.u.push(.5, v); b.t.push(light(S, p), 0, .5); b.e.push(...inside(S, p)); return; }
      for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2, x = X.x * Math.cos(a) + Y.x * Math.sin(a), y = X.y * Math.cos(a) + Y.y * Math.sin(a), z = X.z * Math.cos(a) + Y.z * Math.sin(a), q = V(p.x + x * rad, p.y + y * rad, p.z + z * rad); b.p.push(q.x, q.y, q.z); b.n.push(x, y, z); b.u.push(j / N * rep, v); b.t.push(c.lvl === 0 && p.y < S.K.clear ? .55 + .3 * Math.max(0, 1 - p.y / S.K.clear) - (i ? 0 : .3) : light(S, p) * .8, 0, .5); b.e.push(...inside(S, q)); } });
    const w = N + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < N; j++) { const a = base + i * w + j; if (cone && i === n - 2) b.ix.push(a, a + 1, base + (n - 1) * w); else b.ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  }
  return finish(b);
}
function crown(S, count, scale) {
  const b = buf(), n = V();
  for (const c of S.cards.slice(0, count)) {
    const L = c.L * scale, o = c.p.clone().addScaledVector(c.d, (c.L - L) * .5), s = V().crossVectors(c.d, c.nn), k = b.p.length / 3;
    for (const [i, j] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) {
      const v = o.clone().addScaledVector(s, i * L).addScaledVector(c.d, j * L), e = inside(S, v), en = V(...e).normalize(), cn = v.clone().sub(c.clump).normalize(); n.copy(en).multiplyScalar(.75).addScaledVector(cn, .5).addScaledVector(c.nn, .28 * Math.sign(c.nn.dot(en) || 1)).add(V(0, .16, 0)).normalize();
      b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z); b.u.push((c.k % 2 + .5 + i * .996) / 2, ((c.k >> 1) + .002 + j * .996) / 2); b.t.push(light(S, v), j, c.h); b.e.push(...e);
    }
    b.ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return finish(b);
}
function billboard() { const g = new THREE.BufferGeometry(), h = CARD / 2, F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F([-h, CARDY, 0, h, CARDY, 0, h, CARDY + CARD, 0, -h, CARDY + CARD, 0], 3)); g.setAttribute('normal', F([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', F([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeBoundingSphere(); return g; }

// ---------- shading
const swap = (s, k, a, b) => { if (!s[k].includes(a)) console.warn('trees.js: shader chunk not found', a); s[k] = s[k].replace(a, b); };
const VS = `uniform float uTime;uniform vec3 uSun;varying vec3 vP,vT;varying float vH,vS,vTr;
// sunlight left after crossing the crown (an ellipsoid of leaves) towards the sun
float sunIn(vec3 e,vec3 d){float a=dot(d,d),b=dot(e,d),c=dot(e,e)-1.,q=b*b-a*c;if(q<=0.)return 1.;q=sqrt(q);float t=max((-b+q)/a,0.)-max((-b-q)/a,0.);return .06+.94*exp(-t*DENS);}
vec3 sway(vec3 p,vec3 w,float f){float h=max(p.y-1.5,0.);float g=sin(uTime*.55+w.x*.03+w.z*.02)*.5+.6;vec3 o=vec3(sin(uTime*1.1+w.x*.11),0.,cos(uTime*.9+w.z*.13))*h*h*.0011*g;return o+f*g*vec3(sin(uTime*2.3+w.x*1.9+p.y*2.),cos(uTime*2.9+w.z*2.1+p.x*2.),sin(uTime*2.6+w.y*2.3))*.022;}`;
const LAMP = `uniform float uNight;uniform vec4 uW;uniform sampler2D uLamp;varying vec3 vP,vT;varying float vH,vS;uniform float uSnow,uFall,uSpr;varying float vTr;
vec3 leafy(vec3 c,float h){float l=max(c.g,.01)*1.9;vec3 a=vTr<.42?vec3(.95,.62,.06):vTr<.70?vec3(.92,.36,.04):vTr<.84?vec3(.62,.10,.05):vec3(.62,.60,.12);c=mix(c,a*l*(.8+.4*h),uFall);vec3 s=c*vec3(1.25,1.28,.78);if(vTr>.70)s=mix(s,mix(vec3(.98,.95,.96),vec3(.96,.66,.76),step(.86,vTr))*(l*1.1+.22),.8);c=mix(c,s,uSpr);return mix(c,vec3(.74,.79,.87)*(.62+l*.8),uSnow);}
vec3 lampT(){return vec3(1.,.72,.40)*texture2D(uLamp,(vP.xz-uW.xy)/uW.zw).r*uNight*1.5*exp(-abs(vH-4.)*.12);}\n`;
// leaves let light through: a wide diffuse lobe from behind plus a glow around the sun
const LEAFLIGHT = `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{vec3 L=directionalLights[0].direction;float nl=dot(normal,L);float tr=.30*saturate(.45-nl*.8)+.10+.55*pow(saturate(dot(-geometryViewDir,L)),4.);reflectedLight.directDiffuse+=diffuseColor.rgb*mix(vec3(1.55,1.5,.55),vec3(.8),max(max(uSnow,uFall*.4),uSpr*step(.70,vTr)))*directionalLights[0].color*RECIPROCAL_PI*tr*LEAFY;}
#endif
reflectedLight.directDiffuse*=SHADE;reflectedLight.directSpecular=min(reflectedLight.directSpecular*SHADE*.3,vec3(.05));
// skylight inside a crown arrives filtered through other leaves
reflectedLight.indirectDiffuse*=mix(vec3(1.),mix(vec3(1.16,1.1,.42),vec3(1.),max(uSnow,uSpr*step(.70,vTr))),LEAFY);reflectedLight.indirectSpecular*=.25;`;
// one-pixel soft edge centred on the cut, so alpha-to-coverage keeps the leaf area at every distance
const EDGE = `diffuseColor.a=clamp((diffuseColor.a-alphaTest)/clamp(fwidth(diffuseColor.a),.02,.45)+.62,0.,1.);if(diffuseColor.a<.08)discard;`;
// the blend equation only forces the stored alpha to 1: otherwise the page behind the canvas shines through leaf edges
const SOFTEDGE = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
const NOFLIP = () => THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0');
const solid = (m, key, leaf) => hook(m, key, s => {
  swap(s, 'vertexShader', '#include <common>', `#include <common>\n#define DENS ${leaf ? '.85' : '.65'}\nattribute vec3 aT,aE;${VS}`);
  swap(s, 'vertexShader', '#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
mat4 iM=instanceMatrix;
#else
mat4 iM=mat4(1.);
#endif
vec4 wp=iM*vec4(position,1.);transformed+=sway(position,wp.xyz,${leaf ? 'aT.y' : '0.'});vP=wp.xyz;vH=position.y;vT=aT;vTr=fract(sin(dot(floor(iM[3].xz),vec2(12.9898,78.233)))*4375.85);
vec3 sl=uSun*mat3(iM);sl=normalize(sl/vec3(dot(iM[0],iM[0]),dot(iM[1],iM[1]),dot(iM[2],iM[2])));vS=sunIn(aE,sl/vec3(${CR.map(v => v.toFixed(2))})*3.);`);
}, s => {
  swap(s, 'fragmentShader', '#include <common>', '#include <common>\n' + LAMP);
  swap(s, 'fragmentShader', '#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=vT.x${leaf ? '*mix(vec3(.78,.86,.84),vec3(1.24,1.16,1.02),vT.z);if(fract(vT.z*17.31)<uSnow*.90+uFall*.28+uSpr*.22)discard;diffuseColor.rgb=leafy(diffuseColor.rgb,vT.z)' : ''};`);
  if (leaf) { swap(s, 'fragmentShader', '#include <alphatest_fragment>', 'vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));diffuseColor.a*=smoothstep(.02,.22,abs(dot(fn,normalize(vViewPosition))));' + EDGE); swap(s, 'fragmentShader', '#include <normal_fragment_begin>', NOFLIP()); }
  swap(s, 'fragmentShader', '#include <lights_fragment_end>', leaf ? LEAFLIGHT.replaceAll('SHADE', 'vS').replaceAll('LEAFY', '1.') : '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=vS;reflectedLight.directSpecular*=vS;');
  if (!leaf) swap(s, 'fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uSnow>.01){float up=(normal*mat3(viewMatrix)).y;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.93),uSnow*smoothstep(.15,.55,up));}');
  swap(s, 'fragmentShader', '#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*lampT();\n#include <opaque_fragment>');
});
// far trees: one quad turned to the camera, blended between the two nearest of 8 baked views, lit with baked normals
const far = (m, nrm) => hook(m, 'tree-far', s => {
  swap(s, 'vertexShader', '#include <common>', `#include <common>\n#define DENS .85\nvarying vec2 vA,vB,vQ;varying float vM;varying vec3 vR,vF,vL,vC;${VS}`);
  swap(s, 'vertexShader', '#include <color_vertex>', `#include <color_vertex>\nfloat kd=0.;vC=vec3(1.);
#ifdef USE_INSTANCING_COLOR
kd=floor(instanceColor.b/4.);vC=instanceColor.rgb-vec3(0.,0.,kd*4.);vColor=vec4(1.);
#endif`);
  swap(s, 'vertexShader', '#include <begin_vertex>', `
#ifdef USE_INSTANCING
mat4 iM=instanceMatrix;
#else
mat4 iM=mat4(1.);
#endif
float sc=length(iM[0].xyz);vec3 tc=normalize(vec3(cameraPosition.x-iM[3].x,0.,cameraPosition.z-iM[3].z)+vec3(1e-4,0.,0.));vF=tc;vR=vec3(tc.z,0.,-tc.x);
vec3 lc=tc*mat3(iM)/sc,lr=vec3(lc.z,0.,-lc.x);float an=atan(lc.x,lc.z)/6.2831853*${VIEWS}.;an+=an<0.?${VIEWS}.:0.;float a0=floor(an);vM=smoothstep(.3,.7,an-a0);
vec2 cell=vec2(${1 / VIEWS},1./${VARIANTS}.),q=mix(vec2(.004),vec2(.996),uv);float row=${VARIANTS}.-1.-kd;vA=(vec2(mod(a0,${VIEWS}.),row)+q)*cell;vB=(vec2(mod(a0+1.,${VIEWS}.),row)+q)*cell;
vec3 transformed=lr*position.x+vec3(0.,position.y,0.);vec4 wp=iM*vec4(transformed,1.);transformed+=sway(position,wp.xyz,0.);vP=wp.xyz;vH=position.y;vT=vec3(1.);vTr=fract(sin(dot(floor(iM[3].xz),vec2(12.9898,78.233)))*4375.85);vS=1.;
vQ=vec2(position.x/3.1,(position.y-5.45)/3.7);vL=vec3(dot(uSun,vR)/3.1,uSun.y/3.5,dot(uSun,vF)/3.1)*3.;`);
}, s => {
  swap(s, 'fragmentShader', '#include <common>', `#include <common>\n#define DENS .85\nuniform sampler2D tN;varying vec2 vA,vB,vQ;varying float vM;varying vec3 vR,vF,vL,vC;${LAMP}${VS.slice(VS.indexOf('float sunIn'), VS.indexOf('vec3 sway'))}`);
  swap(s, 'fragmentShader', '#include <map_fragment>', 'vec4 cA=texture2D(map,vA),cB=texture2D(map,vB);float kA=cA.a*(1.-vM)+.001,kB=cB.a*vM+.001;diffuseColor*=vec4((cA.rgb*kA+cB.rgb*kB)/(kA+kB)*vC,mix(cA.a,cB.a,vM));{float lf=smoothstep(.0,.03,diffuseColor.g-diffuseColor.r);vec2 tq=floor(vec2(vQ.x*26.,vQ.y*30.)+vTr*50.);float hq=fract(sin(dot(tq,vec2(12.98,78.23)))*4375.85);diffuseColor.a*=1.-step(hq,lf*(uSnow*.55+uFall*.15+uSpr*.12));vec3 fc=leafy(diffuseColor.rgb,hq);fc=mix(fc,mix(vec3(.16,.14,.13),fc,.55+.45*step(.5,fract(hq*9.))),uSnow);diffuseColor.rgb=mix(diffuseColor.rgb,fc,lf);}');
  swap(s, 'fragmentShader', '#include <alphatest_fragment>', EDGE);
  swap(s, 'fragmentShader', '#include <normal_fragment_begin>', 'vec3 nq=(texture2D(tN,vA).xyz*kA+texture2D(tN,vB).xyz*kB)/(kA+kB)*2.-1.;vec3 normal=normalize((viewMatrix*vec4(vR*nq.x+vec3(0.,nq.y,0.)+vF*nq.z,0.)).xyz);vec3 nonPerturbedNormal=normal;float bare=smoothstep(-.78,-1.,vQ.y);vec3 cq=vec3(vQ,sqrt(max(0.,1.-dot(vQ,vQ)))*.72)*mix(.96,1.,bare);float sh=sunIn(cq,vL);');
  swap(s, 'fragmentShader', '#include <lights_fragment_end>', LEAFLIGHT.replaceAll('SHADE', 'sh').replaceAll('LEAFY', 'smoothstep(.0,.03,diffuseColor.g-diffuseColor.r)'));
  swap(s, 'fragmentShader', '#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*lampT();\n#include <opaque_fragment>');
}, { tN: { value: nrm } });

// ---------- public
export async function loadTrees(q) {
  if (A) return A; const hi = q.hi, an = hi ? 8 : 4, need = n => leafTex(n, an).catch(e => { throw new Error('trees: ' + n + ' ' + (e?.message || e)); });
  const [leafMap, leafN, barkMap, barkN, farMap, farN] = await Promise.all([need(hi ? 'tree_leaf' : 'tree_leaf_s'), plain('tree_leaf_n', 2), plain('tree_bark', an, true, true), plain('tree_bark_n', an, false, true), leafTex('tree_far', 2).catch(() => null), plain('tree_far_n', 1).catch(() => null)]);
  const sk = KIND.map(skeleton), N = hi ? [560, 1.15, 200, 1.88] : [250, 1.6, 110, 2.3];
  const near = sk.map(S => ({ leaf: crown(S, N[0], N[1]), bark: hi ? bark(S, [9, 4, 3, 3], 3) : bark(S, Object.assign([6, 3, 3, 0], { step: 1 }), 2) })), mid = sk.map(S => ({ leaf: crown(S, N[2], N[3]), bark: hi ? bark(S, Object.assign([5, 3, 3, 0], { step: 1 }), 2) : bark(S, Object.assign([4, 3, 0, 0], { step: 1 }), 1) }));
  const leaf = solid(new THREE.MeshStandardMaterial({ map: leafMap, normalMap: leafN, normalScale: new THREE.Vector2(1.2, 1.2), alphaTest: CUT, ...SOFTEDGE, side: THREE.DoubleSide, roughness: .62, envMapIntensity: .8 }), 'tree-leaf', true);
  const wood = solid(new THREE.MeshStandardMaterial({ map: barkMap, normalMap: barkN, normalScale: new THREE.Vector2(1.3, 1.3), roughness: .95, envMapIntensity: .8 }), 'tree-bark', false);
  const card = farMap && far(new THREE.MeshStandardMaterial({ map: farMap, alphaTest: CUT, ...SOFTEDGE, roughness: .75, envMapIntensity: .8 }), farN);
  return A = { leafMap, barkMap, near, mid, far: billboard(), mats: { leaf, wood, card } };
}
const TINT = [[1, 1, 1], [1.05, 1.03, .9], [.88, .95, .9], [1.12, 1.06, .84], [.93, 1, .84], [.84, .9, .88]];
let BU = null;
/** shrubs from the same leaves as the trees: [close up, further away] and their material; pink: a cherry in blossom each spring */
export function shrubs() {
  if (BU) return BU; const M = A.mats.leaf, fit = (g, s, y, r = s) => { g.scale(r, s, r); g.translate(0, y, 0); return g; }, sk = KIND.map(skeleton), pink = M.clone(), f = M.onBeforeCompile;
  pink.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replaceAll('vTr>.70', 'true').replaceAll('step(.70,vTr)', '1.').replaceAll('step(.86,vTr)', '1.').replaceAll('vec3(.96,.66,.76)', 'vec3(1.,.55,.72)'); }; pink.customProgramCacheKey = () => 'tree-sakura';
  // shrubs keep more of their cover in winter: a snowy bush, not loose flakes
  const bush = M.clone(); bush.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replace('uSnow*.90', 'uSnow*.30'); }; bush.customProgramCacheKey = () => 'tree-bush';
  return BU = { near: sk.slice(0, 2).map((S, i) => fit(crown(S, 150, 2), .25, -.42, .3 + i * .05)), far: sk.slice(0, 2).map((S, i) => fit(crown(S, 46, 3.4), .25, -.42, .3 + i * .05)), leaf: bush, pink, cherry: { leaf: fit(crown(sk[1], 200, 1.9), .56, 0, .74), bark: fit(bark(sk[1], Object.assign([5, 3, 3, 0], { step: 1 }), 2), .56, 0, .74), wood: A.mats.wood } };
}
export function buildTrees(tr, q, chunked) {               // tr: flat x, z, kind of one 80 m cell
  if (!A) throw new Error('buildTrees: await loadTrees(q) first'); const lists = Array.from({ length: VARIANTS }, () => []), all = [];
  for (let i = 0; i < tr.length; i += 3) {
    const x = tr[i], z = tr[i + 1], k = tr[i + 2], s = (k ? .78 : .92) + hash(x, z + 1) * .4, v = Math.min(VARIANTS - 1, hash(x, z + 7) * VARIANTS | 0), t = TINT[hash(x, z + 5) * TINT.length | 0], b = .92 + hash(x, z + 6) * .16;
    const e = { x, z, y: ground(x, z) - .06, a: hash(x, z + 2) * 6.283, s, h: s * (.92 + hash(x, z + 3) * .22), c: new THREE.Color(t[0] * b, t[1] * b, t[2] * b) }; lists[v].push(e); all.push({ ...e, c: new THREE.Color(t[0] * b, t[1] * b, t[2] * b + v * 4) });
  }
  const nearR = Math.min(q.treeNear || (q.hi ? 60 : 40), q.tree * .7), { leaf, wood, card } = A.mats;
  lists.forEach((l, v) => { const bare = l.map(e => ({ ...e, c: null })), n = A.near[v], m = A.mid[v]; chunked(n.leaf, leaf, l, 80, nearR, 0, true); chunked(n.bark, wood, bare, 80, nearR, 0, true); chunked(m.leaf, leaf, l, 80, q.tree, nearR, true); chunked(m.bark, wood, bare, 80, q.tree, nearR, true); });
  if (card) chunked(A.far, card, all, 80, q.treeFar, q.tree);
}
