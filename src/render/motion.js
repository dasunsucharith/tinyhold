// Motion blur from the camera's own movement. Each point's depth tells where it was on the last frame, so near things
// streak more than far ones, and turning, panning and zooming all look right. Costs nothing while the camera rests.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export const SHUTTER = { off: 0, soft: 1 / 90, film: 1 / 42, strong: 1 / 22 }; // seconds the "film" is exposed, whatever the frame rate
const FS = /* glsl */`uniform sampler2D tDiffuse,uDepth; uniform mat4 uBack,uInv; uniform float uAmt; uniform vec4 uKeep; varying vec2 vUv;
  float held(vec2 uv){ if(uKeep.w<=0.) return 0.; vec4 w=uInv*vec4(vec3(uv,texture2D(uDepth,uv).r)*2.-1.,1.); vec3 d=(w.xyz/w.w-uKeep.xyz)*vec3(1.,.7,1.); return 1.-smoothstep(uKeep.w*.7,uKeep.w,length(d)); }
  void main(){ vec4 c=texture2D(tDiffuse,vUv); vec4 q=uBack*vec4(vec3(vUv,texture2D(uDepth,vUv).r)*2.-1.,1.); if(q.w<=0.){ gl_FragColor=c; return; }
    vec2 v=(vUv-(q.xy/q.w*.5+.5))*uAmt*(1.-held(vUv)); vec2 res=vec2(textureSize(tDiffuse,0)); float l=length(v); if(l>.05) v*=.05/l; float px=length(v*res); if(px<.6){ gl_FragColor=c; return; }
    float ig=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5; vec3 s=c.rgb; float w=1.;
    for(int i=0;i<TAPS;i++){ vec2 u=clamp(vUv+v*((float(i)+.5+ig)/float(TAPS)-.5),vec2(.001),vec2(.999)); float k=1.-held(u)+1e-3; s+=min(texture2D(tDiffuse,u).rgb,vec3(12.))*k; w+=k; }
    gl_FragColor=vec4(s/w,c.a); }`;

export class MotionPass extends Pass {
  constructor(camera, taps) {
    super(); this.camera = camera; this.enabled = false; this.last = new THREE.Matrix4(); this.now = new THREE.Matrix4(); this.t = 0; this.p = new THREE.Vector3();
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { TAPS: taps }, uniforms: { tDiffuse: { value: null }, uDepth: { value: null }, uBack: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uAmt: { value: 0 }, uKeep: { value: new THREE.Vector4() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FS, depthTest: false, depthWrite: false }));
  }
  // Compare this frame's view with the last one. keep is someone the camera follows, who stays sharp.
  track(shutter, keep) {
    const c = this.camera, u = this.quad.material.uniforms, t = performance.now(), dt = Math.max(0.002, (t - this.t) / 1000), had = this.t > 0; this.t = t; c.updateMatrixWorld(); this.now.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); u.uInv.value.copy(this.now).invert(); u.uBack.value.multiplyMatrices(this.last, u.uInv.value); this.last.copy(this.now); this.enabled = false; if (!had || !shutter || dt > 0.5) return;
    // a jump to another place is a cut, not a movement
    let far = 0; for (const [x, y] of [[0, 0], [-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) for (const z of [0.9, 0.995]) { const p = this.p.set(x, y, z).applyMatrix4(u.uBack.value); far = Math.max(far, Math.hypot(p.x - x, p.y - y)); } if (!(far < 0.9)) return;
    u.uAmt.value = shutter / dt; if (keep) u.uKeep.value.set(keep.x, keep.y + 1, keep.z, 2.4); else u.uKeep.value.w = 0; this.enabled = far * u.uAmt.value > 0.0008;
  }
  render(r, write, read) { const u = this.quad.material.uniforms; u.tDiffuse.value = read.texture; u.uDepth.value = read.depthTexture; r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r); }
  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
}
