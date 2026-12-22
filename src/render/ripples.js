// Water that really moves. A patch of the surface around the camera is a grid of heights and speeds, and every step
// each point is pulled towards its neighbours. Rings, wakes behind swimmers and boats, the way two waves cross and
// the way they bounce back off a bank all come out of that one rule. Banks and quays are walls to it.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { U } from './materials.js';
const N = 384, SPAN = 96, CELL = SPAN / N, DROPS = 24, STEP = 1 / 60;
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const FS = /* glsl */`uniform sampler2D uOld,uLand; uniform vec2 uMove,uAt; uniform vec4 uDrop[${DROPS}]; uniform int uN; varying vec2 v;
vec4 at(vec2 p,vec4 me){ return texture2D(uLand,p).r>.5?texture2D(uOld,p+uMove):vec4(me.r,0.,0.,0.); }
void main(){ vec2 o=v+uMove,e=vec2(1./${N}.,0.); if(texture2D(uLand,v).r<.5||o.x<0.||o.y<0.||o.x>1.||o.y>1.){ gl_FragColor=vec4(0.); return; }
  vec4 c=texture2D(uOld,o),l=at(v-e,c),r=at(v+e,c),d=at(v-e.yx,c),u=at(v+e.yx,c);
  float m=(l.r+r.r+d.r+u.r)*.25, vel=(c.g+(m-c.r)*.17)*.991, h=(c.r+vel)*.9985, foam=mix(c.b,(l.b+r.b+d.b+u.b)*.25,.10)*.978; vec2 w=uAt+v*${SPAN}.;
  for(int i=0;i<${DROPS};i++){ if(i>=uN) break; vec4 q=uDrop[i]; float s=dot(w-q.xy,w-q.xy)/(q.z*q.z); if(s<6.){ h-=q.w*exp(-s)*(1.-s*.55); foam+=abs(q.w)*exp(-s)*1.1; } }
  vec2 k=smoothstep(vec2(0.),vec2(.05),v)*smoothstep(vec2(1.),vec2(.95),v); float ed=mix(.86,1.,k.x*k.y); gl_FragColor=vec4(clamp(h,-1.2,1.2)*ed,clamp(vel,-1.,1.)*ed,min(foam,1.6),1.); }`;
export class Ripples {
  constructor() {
    const rt = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.a = rt(); this.b = rt(); this.drops = []; this.t = 0; this.ox = this.oz = null; this.row = 0;
    this.map = new Uint8Array(SPAN * SPAN * 4); this.land = new THREE.DataTexture(this.map, SPAN, SPAN); this.land.minFilter = this.land.magFilter = THREE.NearestFilter;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, uniforms: { uOld: { value: null }, uLand: { value: this.land }, uMove: { value: new THREE.Vector2() }, uAt: { value: new THREE.Vector2() }, uDrop: { value: Array.from({ length: DROPS }, () => new THREE.Vector4()) }, uN: { value: 0 } } });
    this.quad = new FullScreenQuad(this.mat); U.uWave.value = this.a.texture;
  }
  // Push the surface down at a spot: r is how wide, w how hard.
  drop(x, z, r, w) { if (this.drops.length < 160 && this.ox !== null && x > this.ox && z > this.oz && x < this.ox + SPAN && z < this.oz + SPAN) this.drops.push([x, z, Math.max(r, CELL * 1.3), w]); }
  read(world, a, b) { for (let j = a; j < b; j++) for (let i = 0; i < SPAN; i++) this.map[(j * SPAN + i) * 4] = world.isWater(this.ox + i, this.oz + j) ? 255 : 0; this.land.needsUpdate = true; }
  step(renderer, dt, cx, cz, world) {
    this.r = renderer;
    const m = this.mat.uniforms, ox = Math.round((cx - SPAN / 2) / 8) * 8, oz = Math.round((cz - SPAN / 2) / 8) * 8; m.uMove.value.set(0, 0); this.t = Math.min(this.t + dt, STEP * 3);
    if (this.t < STEP) return; if (ox !== this.ox || oz !== this.oz || world !== this.world) { if (this.ox !== null && world === this.world) m.uMove.value.set((ox - this.ox) / SPAN, (oz - this.oz) / SPAN); else m.uMove.value.set(9, 9); this.ox = ox; this.oz = oz; this.world = world; this.read(world, 0, SPAN); } else { this.read(world, this.row, this.row + 2); this.row = (this.row + 2) % SPAN; }
    m.uAt.value.set(ox, oz); U.uWaveO.value.set(ox, oz, 1 / SPAN, 1 / N); const was = this.r.getRenderTarget();
    while (this.t >= STEP) { this.t -= STEP; const D = this.drops.splice(0, DROPS); D.forEach((d, i) => m.uDrop.value[i].set(d[0], d[1], d[2], d[3])); m.uN.value = D.length; m.uOld.value = this.a.texture; this.r.setRenderTarget(this.b); this.quad.render(this.r); [this.a, this.b] = [this.b, this.a]; m.uMove.value.set(0, 0); }
    this.r.setRenderTarget(was); U.uWave.value = this.a.texture;
  }
}
