// Seasons and what falls from the sky: snow in winter, leaves in autumn, petals in spring.
import * as THREE from './lib/three.module.js';
import { U } from './city.js';

export const SEASON = { winter: { snow: 1, fall: 0, spr: 0, t: 'Зима' }, spring: { snow: 0, fall: 0, spr: 1, t: 'Весна' }, summer: { snow: 0, fall: 0, spr: 0, t: 'Літо' }, autumn: { snow: 0, fall: 1, spr: 0, t: 'Осінь' } };
export const YEAR = ['winter', 'spring', 'summer', 'autumn'];
export const today = () => YEAR[Math.floor((new Date().getMonth() + 1) % 12 / 3)];

const FALL = `uniform float uTime,uNight,uSnow,uFall,uSpr,uPx;uniform vec4 uW;uniform sampler2D uLamp;uniform vec3 uBikeP,uBikeD;uniform vec2 uHead;attribute float aR;varying vec3 vC;varying float vA;
void main(){float s=aR;`;
export class Sky {                                            // points in a box that travels with the camera
  constructor(scene, q) {
    this.q = q; const mk = (n, box, body, frag) => {
      const p = new Float32Array(n * 3).map(() => Math.random()), r = new Float32Array(n).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 1));
      const m = new THREE.ShaderMaterial({ uniforms: { ...U, uPx: this.px ??= { value: 600 } }, transparent: true, depthWrite: false, vertexShader: FALL + `vec3 B=vec3(${box});` + body, fragmentShader: `varying vec3 vC;varying float vA;void main(){vec2 u=gl_PointCoord-.5;${frag}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; scene.add(o); return o;
    };
    const wrap = 'vec3 w=cameraPosition+(fract(position+(o-cameraPosition)/B)-.5)*B;vec4 v=viewMatrix*vec4(w,1.);float d=-v.z;vA=smoothstep(.7,2.2,d)*(1.-smoothstep(B.x*.34,B.x*.5,d));gl_Position=projectionMatrix*v;';
    const lit = 'vec3 H=w-uBikeP;float hd=length(H);float hb=smoothstep(.72,.95,dot(H/max(hd,.1),uBikeD))*uHead.x*smoothstep(.1,.6,uNight)/(1.+hd*hd*.01);float L=texture2D(uLamp,(w.xz-uW.xy)/uW.zw).r;';
    this.snow = mk(q.hi ? 11000 : 3800, '34.,20.,34.', `float a=uTime*(.7+s*.6)+s*40.;vec3 o=vec3(uTime*.9+sin(a)*.5,-uTime*(1.1+s*.7),uTime*.35+cos(a*.8)*.5);${wrap}${lit}gl_PointSize=clamp(uPx*(.028+.034*fract(s*17.))/max(d,.5),1.2,16.);vC=mix(vec3(.92,.95,1.),vec3(.05,.06,.09),uNight)+vec3(1.,.74,.44)*L*uNight*1.6+vec3(1.,.95,.85)*hb*1.4;vA*=.9*uSnow;}`, 'float a=smoothstep(.5,.12,length(u));gl_FragColor=vec4(vC,a*vA);');
    this.leaf = mk(q.hi ? 420 : 160, '44.,16.,44.', `float a=uTime*(1.2+s)+s*60.;float k=uFall+uSpr*.8;vec3 o=vec3(uTime*.8+sin(a)*1.1,-uTime*(.6+s*.5),uTime*.3+cos(a*.7)*1.1);${wrap}${lit}gl_PointSize=clamp(uPx*mix(.07,.032,uSpr)*(.45+.55*abs(sin(a*1.7)))/max(d,.5),1.5,26.);float h=fract(s*31.);vec3 c=mix(mix(vec3(.80,.47,.04),vec3(.62,.20,.03),h),vec3(.95,.72,.78),uSpr);vC=c*(mix(.85,.10,uNight)+L*uNight*1.4+hb);vA*=step(s,k);}`, 'if(dot(u,u)*(1.+2.*abs(u.x*u.y)*6.)>.2)discard;gl_FragColor=vec4(vC,vA);');
  }
  update(h, inside) { this.px.value = h * .9; this.snow.visible = U.uSnow.value > .02 && !inside; this.leaf.visible = Math.max(U.uFall.value, U.uSpr.value) > .02 && !inside; }
}
