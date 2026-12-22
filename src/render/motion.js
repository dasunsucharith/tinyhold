// Motion blur from the camera's own movement. Each point's depth tells where it was on the last frame, so near things
// streak more than far ones, and turning, panning and zooming all look right. Costs nothing while the camera rests.
// Aircraft are blurred by their own speed as well, and go soft when they pass between the eye and what it is looking at.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const MOST = 6; // aircraft in one picture
export const SHUTTER = { off: 0, soft: 1 / 90, film: 1 / 42, strong: 1 / 22 }; // seconds the "film" is exposed, whatever the frame rate
const FS = /* glsl */`uniform sampler2D tDiffuse,uDepth; uniform mat4 uBack,uInv,uNow; uniform float uAmt; uniform vec4 uKeep; uniform vec4 uObj[MOST],uMov[MOST],uScr[MOST]; uniform int uNum; uniform float uAsp; varying vec2 vUv;
  float in1(vec3 p,vec4 o){ return step(length((p-o.xyz)*vec3(1.,2.1,1.)),o.w); }
  vec3 spot(vec2 uv){ vec4 w=uInv*vec4(vec3(uv,texture2D(uDepth,uv).r)*2.-1.,1.); return w.xyz/w.w; }
  float held(vec2 uv){ if(uKeep.w<=0.) return 0.; vec4 w=uInv*vec4(vec3(uv,texture2D(uDepth,uv).r)*2.-1.,1.); vec3 d=(w.xyz/w.w-uKeep.xyz)*vec3(1.,.7,1.); return 1.-smoothstep(uKeep.w*.7,uKeep.w,length(d)); }
  bool plane(vec4 c){ /* uScr: middle on screen, reach, softness */
    vec3 here=spot(vUv); int hit=-1; float me=0.; for(int i=0;i<MOST;i++){ if(i>=uNum) break; if(in1(here,uObj[i])>.5){ hit=i; me=1.; break; } vec2 d=(vUv-uScr[i].xy)*vec2(uAsp,1.); if(hit<0&&length(d)<uScr[i].z) hit=i; } if(hit<0) return false;
    vec4 o=uObj[hit],mv=uMov[hit]; float own=me; if(me<.5){ vec2 e=1.5/vec2(textureSize(tDiffuse,0)); me=max(max(in1(spot(vUv+vec2(e.x,0.)),o),in1(spot(vUv-vec2(e.x,0.)),o)),max(in1(spot(vUv+vec2(0.,e.y)),o),in1(spot(vUv-vec2(0.,e.y)),o))); } /* the soft pixels right on the edge */ float soft=uScr[hit].w; vec3 p=own>.5?here:o.xyz; vec4 n=uNow*vec4(p,1.); vec4 b=uBack*uNow*vec4(p-mv.xyz,1.); if(b.w<=0.||n.w<=0.) return false;
    vec2 v=(n.xy/n.w-b.xy/b.w)*.5*uAmt; float l=length(v); if(l>.11) v*=.11/l; if(l+soft<.0012) return false;
    float ig=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); float w=me>.5&&own<.5?.001:1.; vec3 s=c.rgb*w; float got=me; for(int i=0;i<TAPS*2;i++){ float k=(float(i)+ig)/float(TAPS*2),a=float(i)*2.39996+ig*6.283; vec2 u=vUv+v*(k-.5)+vec2(cos(a)/uAsp,sin(a))*soft*sqrt(fract(k*7.3+ig)); u=clamp(u,vec2(.001),vec2(.999)); float h=in1(spot(u),o); got+=h; s+=min(mix(me>.5?texture2D(tDiffuse,u).rgb:c.rgb,texture2D(tDiffuse,u).rgb,h),vec3(12.)); w+=1.; }
    if(got<.5) return false; gl_FragColor=vec4(s/w,c.a); return true; }
  void main(){ vec4 c=texture2D(tDiffuse,vUv); if(uNum>0&&plane(c)) return; vec4 q=uBack*vec4(vec3(vUv,texture2D(uDepth,vUv).r)*2.-1.,1.); if(q.w<=0.){ gl_FragColor=c; return; }
    vec2 v=(vUv-(q.xy/q.w*.5+.5))*uAmt*(1.-held(vUv)); vec2 res=vec2(textureSize(tDiffuse,0)); float l=length(v); if(l>.05) v*=.05/l; float px=length(v*res); if(px<.6){ gl_FragColor=c; return; }
    float ig=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5; vec3 s=c.rgb; float w=1.;
    for(int i=0;i<TAPS;i++){ vec2 u=clamp(vUv+v*((float(i)+.5+ig)/float(TAPS)-.5),vec2(.001),vec2(.999)); float k=1.-held(u)+1e-3; s+=min(texture2D(tDiffuse,u).rgb,vec3(12.))*k; w+=k; }
    gl_FragColor=vec4(s/w,c.a); }`;

const vecs = () => Array.from({ length: MOST }, () => new THREE.Vector4());
export class MotionPass extends Pass {
  constructor(camera, taps) {
    super(); this.camera = camera; this.enabled = false; this.last = new THREE.Matrix4(); this.now = new THREE.Matrix4(); this.t = 0; this.p = new THREE.Vector3();
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { TAPS: taps, MOST }, uniforms: { uNow: { value: new THREE.Matrix4() }, uObj: { value: vecs() }, uMov: { value: vecs() }, uScr: { value: vecs() }, uNum: { value: 0 }, uAsp: { value: 1 }, tDiffuse: { value: null }, uDepth: { value: null }, uBack: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uAmt: { value: 0 }, uKeep: { value: new THREE.Vector4() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FS, depthTest: false, depthWrite: false }));
  }
  // Compare this frame's view with the last one. keep is someone the camera follows, who stays sharp.
  track(shutter, keep, fast, focus = 80) {
    const was = this.was ?? new Map(), is = (this.was = new Map()), c = this.camera, u = this.quad.material.uniforms, t = performance.now(), dt = Math.max(0.002, (t - this.t) / 1000), had = this.t > 0; this.t = t; c.updateMatrixWorld(); this.now.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); u.uInv.value.copy(this.now).invert(); u.uNow.value.copy(this.now); u.uBack.value.multiplyMatrices(this.last, u.uInv.value); this.last.copy(this.now); this.enabled = false; u.uNum.value = 0; for (const o of fast ?? []) is.set(o.id, o); if (!had || dt > 0.5) return;
    // a jump to another place is a cut, not a movement
    let far = 0; for (const [x, y] of [[0, 0], [-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) for (const z of [0.9, 0.995]) { const p = this.p.set(x, y, z).applyMatrix4(u.uBack.value); far = Math.max(far, Math.hypot(p.x - x, p.y - y)); } if (!(far < 0.9)) return;
    const e = c.position, near = [...is.values()].map((o) => [Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z), o]).filter(([d]) => d < 260).sort((p, q) => p[0] - q[0]); let n = 0; const tan = Math.tan(c.fov * Math.PI / 360);
    for (const [d, o] of near) { if (n >= MOST) break; const b = was.get(o.id), p = this.p.set(o.x, o.y, o.z).applyMatrix4(this.now), z = d; if (!b || p.z > 1 || Math.abs(p.x) > 1.6 || Math.abs(p.y) > 1.6) continue; const mx = o.x - b.x, my = o.y - b.y, mz = o.z - b.z, hop = Math.hypot(mx, my, mz); if (hop > 12) continue; const soft = Math.min(0.022, Math.max(0, 0.6 - z / Math.max(20, focus)) * 0.05), streak = shutter / dt * hop / (z * tan * 2); u.uObj.value[n].set(o.x, o.y, o.z, o.r); u.uMov.value[n].set(mx, my, mz, 0); u.uScr.value[n].set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, o.r / (Math.max(4, z) * tan * 2) + Math.min(0.11, streak) + soft, soft); n++; }
    u.uNum.value = n; u.uAsp.value = c.aspect;
    u.uAmt.value = shutter / dt; if (keep) u.uKeep.value.set(keep.x, keep.y + 1, keep.z, 2.4); else u.uKeep.value.w = 0; this.enabled = n > 0 || far * u.uAmt.value > 0.0008;
  }
  render(r, write, read) { const u = this.quad.material.uniforms; u.tDiffuse.value = read.texture; u.uDepth.value = read.depthTexture; r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r); }
  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
}
