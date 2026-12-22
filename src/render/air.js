// The scene is drawn in two halves. First everything solid. Then corner shading, mist and sunbeams are worked out from its depth.
// Then water, smoke, rain and clouds are drawn on top, and those can look at what lies behind them.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { U, FAST, WORLD_U } from './materials.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Out: sunlight caught by the air, how much of the view gets through it, corner shading, distance.
const MARCH = /* glsl */`
precision highp sampler2DShadow; uniform sampler2D uDepth; uniform vec4 uProj; uniform vec2 uNF; uniform mat4 uCamM; uniform sampler2DShadow uSh; uniform mat4 uShM; uniform vec4 uMist; uniform float uFocus; varying vec2 vUv; ${WORLD_U}${FAST}
float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
vec3 vpos(vec2 uv){ float z=lin(textureLod(uDepth,uv,0.).r); return vec3((uv*2.-1.+uProj.zw)/uProj.xy*z,-z); }
void main(){
  vec2 px=1./vec2(textureSize(uDepth,0)); vec3 p=vpos(vUv); float z=-p.z, ig=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), ao=1.; bool sky=z>uNF.y*.9;
  if(!sky){ vec2 e=px*1.5; vec3 r=vpos(vUv+vec2(e.x,0.))-p,l=p-vpos(vUv-vec2(e.x,0.)),u=vpos(vUv+vec2(0.,e.y))-p,d=p-vpos(vUv-vec2(0.,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
    float R=clamp(z*.022,.9,2.6), sr=min(R*uProj.y/z*.5,.12), s=0.; float asp=uProj.x/uProj.y;
    for(int i=0;i<AON;i++){ float f=(float(i)+ig)/float(AON),a=float(i)*2.39996+ig*6.283; vec3 v=vpos(vUv+vec2(cos(a)*asp,sin(a))*sr*(.08+.92*f))-p; float vv=dot(v,v); s+=pow(max(1.-vv/(R*R),0.),2.)*max(dot(v,n)-.012*sqrt(z)*.35,0.)/(sqrt(vv)+.05); }
    ao=clamp(1.-s*2.5/float(AON),0.,1.); ao*=ao*.5+.5; ao=mix(ao,1.,smoothstep(110.,300.,z)*.65); }
  // walk along the view through the air above the land
  vec3 ro=cameraPosition,wp=(uCamM*vec4(p,1.)).xyz,rd=wp-ro; float L=length(rd); rd/=L; vec2 o=ro.xz-uCenter; float A=dot(rd.xz,rd.xz)+1e-6,B=dot(o,rd.xz),C=dot(o,o)-uRadius*uRadius,D=B*B-A*C, sun=0., T=1.;
  if(D>0.){ D=sqrt(D); float t0=max((-B-D)/A,0.),t1=min((-B+D)/A,L),a=(62.-ro.y)/rd.y,b=(24.-ro.y)/rd.y; if(rd.y<0.){ t0=max(t0,a); t1=min(t1,b); } else { t1=min(t1,ro.y>62.?0.:a); }
    if(t1>t0){ float st=(t1-t0)/float(VN),t=t0+st*ig; for(int i=0;i<VN;i++){ vec3 q=ro+rd*t; float h=max(q.y-27.,0.), w=vn(q.xz*.055+uTime*vec2(.10,.04)+q.y*.05)*.6+vn(q.xz*.14-uTime*vec2(.06,.10)+q.y*.12)*.4; float d=uMist.x*exp(-h/uMist.y)*mix(1.,smoothstep(.25,.75,w)*1.7,uMist.z)+uMist.w*(.6+.4*w); d*=(1.-smoothstep(uRadius-6.,uRadius,distance(q.xz,uCenter)))*smoothstep(uFocus*.45,uFocus*1.05,t);
      vec4 s=uShM*vec4(q,1.); float lit=textureLod(uSh,vec3(s.xy,s.z-.002),0.); float k=1.-exp(-d*st); sun+=T*k*lit; T*=1.-k; t+=st; } } }
  float ph=dot(rd,uSun); sun*=.32+.95*pow(max(ph,0.),5.)+.3*max(ph,0.);
  gl_FragColor=vec4(sun,T,ao,min(z,2000.)); }`;
// The march is speckled on purpose; averaging a 4x4 tile, only across pixels at the same distance, turns the speckle into smooth air.
const SOFT = /* glsl */`uniform sampler2D uRaw; varying vec2 vUv; void main(){ ivec2 c=ivec2(gl_FragCoord.xy),m=textureSize(uRaw,0)-1; float z=texelFetch(uRaw,c,0).a; vec3 s=vec3(0.); float w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec4 q=texelFetch(uRaw,clamp(c+ivec2(x,y),ivec2(0),m),0); float k=exp(-abs(q.a-z)/(z*.02+.08))+1e-4; s+=q.rgb*k; w+=k; } gl_FragColor=vec4(s/w,z); }`;
const BLUR = /* glsl */`uniform sampler2D uVol,uDepth; uniform vec2 uNF; uniform vec3 uFogC,uSunC; varying vec2 vUv;
  void main(){ float d=texture2D(uDepth,vUv).r,z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); vec2 px=1./vec2(textureSize(uVol,0)); vec3 s=vec3(0.); float w=1e-4; for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec4 q=texture2D(uVol,vUv+(vec2(float(x),float(y))*1.4-.7)*px); float k=exp(-abs(q.a-min(z,2000.))/(z*.012+.05))+1e-3; s+=q.rgb*k; w+=k; } s/=w;
    gl_FragColor=vec4(uSunC*s.r+uFogC*(1.-s.g),s.g*mix(1.,s.b,.92)); }`;

const LAY = 'uniform sampler2D uC; varying vec2 vUv; void main(){ vec2 p=1./vec2(textureSize(uC,0)); gl_FragColor=(texture2D(uC,vUv+p)+texture2D(uC,vUv-p)+texture2D(uC,vUv+vec2(p.x,-p.y))+texture2D(uC,vUv+vec2(-p.x,p.y)))*.25; }';

export class ScenePass extends Pass {
  constructor(scene, camera, sun, q) {
    super(); this.scene = scene; this.camera = camera; this.sun = sun; this.q = q; this.needsSwap = false; this.deep = q.aa > 0 && q.air > 0; if (!this.deep) return;
    this.half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.half.texture.minFilter = this.half.texture.magFilter = THREE.LinearFilter; this.smooth = this.half.clone(); this.cl = this.half.clone();
    this.lay = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { uC: { value: this.cl.texture } }, vertexShader: VS, fragmentShader: LAY, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.soft = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { uRaw: { value: this.half.texture } }, vertexShader: VS, fragmentShader: SOFT, depthTest: false, depthWrite: false }));
    this.march = new FullScreenQuad(new THREE.ShaderMaterial({ defines: { AON: q.air > 1 ? 12 : 8, VN: q.air > 1 ? 18 : 10 }, uniforms: { ...U, uCamM: { value: camera.matrixWorld }, uSh: { value: null }, uShM: { value: sun.shadow.matrix } }, vertexShader: VS, fragmentShader: MARCH, depthTest: false, depthWrite: false }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: BLUR, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  }
  setSize(w, h) { this.w = w; this.h = h; this.half?.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.smooth?.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.cl?.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); }
  render(r, _, read) {
    const c = this.camera, auto = r.autoClear, P = c.projectionMatrix.elements; r.autoClear = false; U.uPix.value.set(1 / read.width, 1 / read.height); U.uProj.value.set(P[0], P[5], P[8], P[9]); U.uNF.value.set(c.near, c.far); U.uDeep.value = this.deep ? 1 : 0; U.uCamP.value.copy(c.position);
    c.layers.set(0); r.setRenderTarget(read); r.clear(); r.render(this.scene, c);
    if (this.deep) { U.uDepth.value = read.depthTexture; const u = this.march.material.uniforms; u.uSh.value = this.sun.shadow.map?.depthTexture ?? null; if (u.uSh.value) { r.setRenderTarget(this.half); this.march.render(r); r.setRenderTarget(this.smooth); this.soft.render(r); U.uVol.value = this.smooth.texture; r.setRenderTarget(read); this.mix.render(r); } U.uScene.value = read.texture; }
    // Clouds are soft, so half size is plenty. They lie over the rain and smoke seen from above, and behind them seen from below.
    const near = () => { c.layers.set(1); r.setRenderTarget(read); r.render(this.scene, c); };
    if (!this.deep) { near(); c.layers.set(2); r.render(this.scene, c); }
    else { const above = c.position.y > U.uCeil.value, clouds = () => { if (!U.uVeil.value) return; U.uPix.value.set(1 / this.cl.width, 1 / this.cl.height); c.layers.set(2); r.setRenderTarget(this.cl); const a = r.getClearAlpha(), k = r.getClearColor(new THREE.Color()); r.setClearColor(0, 0); r.clear(); r.render(this.scene, c); r.setClearColor(k, a); U.uPix.value.set(1 / read.width, 1 / read.height); r.setRenderTarget(read); this.lay.render(r); }; if (!above) clouds(); near(); if (above) clouds(); }
    c.layers.set(0); r.autoClear = auto;
  }
  dispose() { this.half?.dispose(); this.smooth?.dispose(); this.cl?.dispose(); this.lay?.dispose(); this.soft?.dispose(); this.march?.dispose(); this.mix?.dispose(); }
}
