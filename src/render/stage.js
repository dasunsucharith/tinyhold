// Renderer, sky, light, the wooden plinth, and the lens that makes it feel like a miniature.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ScenePass } from './air.js';
import { MotionPass, SHUTTER } from './motion.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { U, NOISE } from './materials.js';
import { BASE } from './terrain.js';
import { WL } from '../world/world.js';
import { clamp, lerp, smooth } from '../core/noise.js';

export const QUALITY = { low: { air: 0, mirror: 0, px: 1, shadow: 2048, aa: 0, maxR: 96, bloom: false, blur: 0.6, deco: 45 }, medium: { air: 1, mirror: 0.3, px: 1.25, shadow: 3072, aa: 4, maxR: 128, bloom: true, blur: 1, deco: 75 }, high: { air: 2, mirror: 0.42, px: 1.75, shadow: 4096, aa: 4, maxR: 168, bloom: true, blur: 1, deco: 110 } };
const Lens = {
  uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2() }, uBlur: { value: 1 }, uFlash: U.uFlash, uFade: { value: 1 } },
  vertexShader: 'varying vec2 vUv0; void main(){ vUv0=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uBlur,uFlash,uFade; varying vec2 vUv0;
  uniform float uHeat,uTime,uNight; void main(){ vec2 vUv=vUv0; vUv+=vec2(sin(vUv.y*90.+uTime*3.1),cos(vUv.x*70.+uTime*2.3))*.00055*smoothstep(.55,1.,uHeat)*(1.-uNight); float d=abs(vUv.y-.47); float r=smoothstep(.17,.56,d)*uBlur*uRes.y*.0085; vec3 c=texture2D(tDiffuse,vUv).rgb; float w=1.;
    if(r>.4){ for(int i=1;i<26;i++){ float f=float(i); float a=f*2.39996; float q=sqrt(f/25.)*r; vec3 s=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*q/uRes).rgb; float k=1.+min(dot(s,vec3(.3)),3.)*.6; c+=s*k; w+=k; } } c/=w;
    float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.09); c*=mix(vec3(.95,.985,1.05),vec3(1.035,1.,.955),smoothstep(.04,.75,l)); /* cool shade, warm light */ vec2 v=vUv-.5; c*=1.-dot(v,v)*.52; c+=vec3(.75,.8,1.)*uFlash*.10; gl_FragColor=vec4(c*uFade,1.); }`,
};
const C = (h) => new THREE.Color(h), KEYS = [ // hour, sky top, horizon, sun colour, sun power, ambient colour, ambient power
  [0, C(0x0a1230), C(0x24335f), C(0x8fb0ff), 0.85, C(0x5a78c0), 0.95], [4.8, C(0x17204a), C(0x5b5480), C(0x9fb4ff), 0.5, C(0x6a78b8), 0.9], [6.3, C(0x6f8fc4), C(0xffc79a), C(0xffb070), 1.9, C(0xc9b6d8), 1.15],
  [8.5, C(0x8fc3e6), C(0xf2ecd9), C(0xffe7bf), 3.0, C(0xcfe2f2), 1.35], [12, C(0x86c5ea), C(0xe9f3ee), C(0xfff3dc), 3.4, C(0xd8e9f5), 1.45], [16, C(0x8fbfe0), C(0xfbe8c6), C(0xffe0ac), 3.1, C(0xdbe0ea), 1.35],
  [18.4, C(0x7b7fc0), C(0xffa877), C(0xff9050), 2.1, C(0xd8a8b8), 1.1], [19.9, C(0x2a2f66), C(0x9a6a90), C(0xa0a0ff), 0.4, C(0x7f7fc0), 0.95], [21.5, C(0x0d1636), C(0x2b3a6b), C(0x8fb0ff), 0.85, C(0x5a78c0), 0.95], [24, C(0x0a1230), C(0x24335f), C(0x8fb0ff), 0.85, C(0x5a78c0), 0.95]];

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.92;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xdfe8ee, 5000, 9000); this.camera = new THREE.PerspectiveCamera(30, 1, 2, 1600);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06; this.sun.layers.enable(1); this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1); this.hemi.layers.enable(1); this.scene.add(this.hemi);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: C(0) }, b: { value: C(0) }, uNight: U.uNight, uTime: U.uTime, uSun: U.uSun, uSunC: U.uSunC, uCloud: U.uCloud, uDrift: U.uDrift, uSnow: U.uSnow, uFar: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOISE + `uniform vec3 a,b,uSun,uSunC; uniform float uNight,uTime,uCloud,uSnow,uFar; uniform vec2 uDrift; varying vec3 p;
          float fb(vec2 q){ return vn(q)*.5+vn(q*2.1+3.)*.26+vn(q*4.4+7.)*.15+vn(q*9.1+1.)*.09; }
          void main(){ vec3 n=normalize(p); float t=smoothstep(-.9,.55,n.y); vec3 c=mix(b*.80,mix(b,a,smoothstep(.35,1.,t)),smoothstep(0.,.45,t)); float cl=1.-smoothstep(.35,.8,uCloud); vec3 q=n*150.,g=floor(q); float hs=h31(g+50.),s=step(.994,hs)*smoothstep(.42,.05,length(fract(q)-.5)); float band=exp(-pow(dot(n,normalize(vec3(.5,.42,-.75)))*3.4,2.)),mk=vn(n.xz*9.+n.y*5.)*.6+vn(n.xz*23.)*.4; c+=uNight*cl*(s*mix(vec3(1.,.82,.66),vec3(.72,.84,1.),h31(g+9.))*(.7+.5*sin(uTime*(1.5+hs*2.)+hs*900.))*1.4+band*mk*mk*vec3(.16,.17,.28));
          float mu=dot(n,uSun),day=1.-uNight; c+=uSunC*day*(pow(max(mu,0.),7.)*.055+pow(max(mu,0.),90.)*.22)*(1.-uCloud*.6)+uSunC*day*smoothstep(.9993,.9997,mu)*9.*cl;
          float md=smoothstep(.99915,.9994,mu); c=mix(c,vec3(.95,.96,1.)*(1.05+.5*vn(n.xy*160.)),md*uNight*cl); c+=vec3(.35,.42,.62)*uNight*cl*pow(max(mu,0.),160.)*.7;
          if(n.y>.03){ vec2 cp=n.xz/(n.y+.12)*2.2+uDrift*.004; float ci=vn(cp*vec2(1.,3.2)+vn(cp*2.)*1.4)*.62+vn(cp*vec2(3.1,8.))*.38; c=mix(c,b*1.12+uSunC*.03*day,smoothstep(.50,.86,ci)*.42*smoothstep(.03,.3,n.y)*(.35+.65*day)); }
          { float day1=1.-uNight, toSun=max(dot(normalize(n.xz+1e-4),normalize(uSun.xz+1e-4)),0.); vec3 lit=mix(b,vec3(dot(b,vec3(.33))),.25)*1.06+uSunC*(.045+.10*pow(toSun,3.))*(1.-uCloud*.6), dim=mix(a,b,.52)*mix(.80,.62,uCloud);
            vec2 sv=normalize(uSun.xz+1e-4)*.05+vec2(0.);
            if(n.y<.02){ vec2 cp=n.xz/(.03-n.y)*.42+uDrift*.0011; float f=fb(cp*1.3),g=fb(cp*1.3+sv*3.); float k=smoothstep(.36,.66,f)*smoothstep(.02,-.10,n.y)*uFar; vec3 cc=mix(dim,lit,clamp(.5+(f-g)*5.,0.,1.)); c=mix(c,cc,k*.72); }
            for(int i=0;i<3;i++){ float fi=float(i),cs=cos(uTime*.0011*(fi+1.)),sn=sin(uTime*.0011*(fi+1.)); vec2 r0=normalize(n.xz+1e-4),u=mat2(cs,sn,-sn,cs)*r0*(2.7+fi*1.3)+20.+fi*31.; float hgt=(fb(u)-.36)*(.40-fi*.09)-.055-fi*.055; float e=hgt-n.y, puffs=(fb(u*3.4+vec2(n.y*(17.+fi*6.),-n.y*(13.+fi*5.)))-.5)*.075; float k=smoothstep(-.004,.014,e+puffs)*smoothstep(-.34,-.12,n.y)*uFar; float top=smoothstep(.13,.0,e+puffs*2.4); vec3 cc=mix(dim,lit*(1.+.10*top),.25+.75*top); c=mix(c,mix(cc,b,.42-fi*.14),k*.80); }
            vec2 mt=vec2(floor(uTime/7.),0.); float mh=h21(mt+5.),mp=fract(uTime/7.)*7.; if(uNight>.5&&mh>.45&&mp<.9){ vec3 m0=normalize(vec3(sin(mh*61.),.16+.3*h21(mt+9.),cos(mh*61.))),md=normalize(vec3(cos(mh*37.),-.35,sin(mh*37.))); vec3 h=normalize(m0+md*mp*.42); vec3 r=n-h; float al=dot(r,md); c+=vec3(.9,.95,1.)*exp(-pow(length(r-md*al)*900.,2.))*smoothstep(-.13,0.,al)*step(al,.002)*(1.-mp/.9)*2.*(1.-uCloud); }
            float au=uNight*smoothstep(.35,.7,uSnow)*(1.-smoothstep(.3,.7,uCloud)); if(au>.01&&n.y>-.12){ vec2 r1=normalize(n.xz+1e-4); for(int i=0;i<3;i++){ float fi=float(i),w=vn(r1*2.2+fi*7.+vec2(uTime*.03,uTime*.05)+40.)*.34+fi*.07-.06, d=n.y-w; float ray=.45+.55*vn(r1*34.+fi*11.+vec2(uTime*.4,-uTime*.3)+90.); float v=smoothstep(-.012,.012,d)*exp(-max(d,0.)*9.)*ray*smoothstep(.25,.6,vn(r1*1.7+fi*3.+uTime*.04+60.)); c+=mix(vec3(.10,.85,.45),vec3(.45,.20,.75),clamp(d*5.,0.,1.))*v*au*.42; } }
          } gl_FragColor=vec4(c,1.); }` })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    // plinth
    this.base = new THREE.Group(); const wood = new THREE.MeshLambertMaterial({ color: 0x5a3a26 }), dark = new THREE.MeshLambertMaterial({ color: 0x35221a }), brass = new THREE.MeshLambertMaterial({ color: 0xc89b4a, emissive: 0x2a1a05 });
    const cyl = (r0, r1, h, y, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 128), m); q.position.y = y; q.receiveShadow = true; this.base.add(q); };
    cyl(1.014, 1.02, 2.2, BASE - 1.1, wood); cyl(1.024, 1.024, 0.5, BASE - 0.2, brass); cyl(1.04, 1.06, 3.4, BASE - 3.9, dark); cyl(1.066, 1.066, 0.5, BASE - 5.8, brass);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1.75, 96), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; void main(){ float d=length(u); gl_FragColor=vec4(.05,.03,.06,.42*(1.-smoothstep(.98,1.7,d))); }' })); sh.rotation.x = -Math.PI / 2; sh.position.y = BASE - 6; this.base.add(sh); this.scene.add(this.base);
    const m = localStorage.getItem('th.motion'); this.motionName = m in SHUTTER ? m : matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'film'; this.setQuality('high'); addEventListener('resize', () => this.resize());
  }
  setQuality(q) {
    this.qname = q; this.q = QUALITY[q]; U.uDetail.value = 1; this.sun.shadow.mapSize.setScalar(this.q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.composer?.dispose();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.aa, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.composer = new EffectComposer(this.renderer, rt); this.pass?.dispose(); this.composer.addPass((this.pass = new ScenePass(this.scene, this.camera, this.sun, this.q)));
    this.motion?.dispose(); this.composer.addPass((this.motion = new MotionPass(this.camera, q === 'high' ? 16 : q === 'medium' ? 12 : 8)));
    if (this.q.bloom) this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.36, 0.75, 1.05)); this.lens = new ShaderPass(Lens); for (const k of ['uFlash', 'uHeat', 'uTime', 'uNight']) this.lens.uniforms[k] = U[k]; this.composer.addPass(this.lens); this.composer.addPass(new OutputPass()); this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.q.px); this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.lens.uniforms.uRes.value.set(w * pr, h * pr); }
  // hour 0-24, w weather, focus centre, r radius
  light(hour, w, x, y, z, r, flash, dist = 100, low = 0) {
    let i = 0; while (KEYS[i + 1][0] < hour) i++; const a = KEYS[i], b = KEYS[i + 1], t = smooth(0, 1, (hour - a[0]) / (b[0] - a[0])), m = (k) => a[k].clone().lerp(b[k], t), n = (k) => lerp(a[k], b[k], t);
    const gloom = clamp((w.cloud - 0.3) / 0.7, 0, 1), grey = C(0x6d7a88).multiplyScalar(0.35 + 0.65 * (1 - U.uNight.value)), top = m(1).lerp(grey, gloom * 0.8), hor = m(2).lerp(grey.clone().multiplyScalar(1.25), gloom * 0.7); if (w.heat > 0.05) hor.lerp(C(0xffcf8a), w.heat * 0.4);
    this.sky.material.uniforms.a.value.copy(top); this.sky.material.uniforms.b.value.copy(hor); U.uSky.value.copy(top).lerp(hor, 0.5); U.uSkyC.value.copy(top).lerp(hor, 0.35).multiplyScalar(0.8); { const f = clamp(w.fog, 0, 1), F = this.scene.fog; F.color.copy(hor).lerp(C(w.dust > 0.1 ? 0xd9b482 : 0xe6ecef).multiplyScalar(0.18 + 0.82 * (1 - U.uNight.value)), w.dust > 0.1 ? 0.75 : 0.5); const thin = this.pass?.deep ? 3.2 : 1; F.near = dist * lerp(4, 0.62 * thin, Math.sqrt(f)); F.far = dist * lerp(14, 2.0 * thin, Math.sqrt(f)); if (f > 0.01) { hor.lerp(F.color, f * 0.7); this.sky.material.uniforms.b.value.copy(hor); } } this.sky.material.uniforms.uFar.value = (1 - clamp(w.fog * 1.4 + w.dust, 0, 1)) * (1 - 0.35 * gloom); this.sky.position.copy(this.camera.position);
    const night = hour < 5.6 || hour > 19.4, ang = night ? ((hour + 24 - 19.4) % 24) / 10.2 : (hour - 5.6) / 13.8, az = lerp(-1.25, 1.25, ang) + 0.6, alt = Math.sin(ang * Math.PI) * (0.72 - low * 0.24) + 0.34;
    const d = new THREE.Vector3(-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt));
    this.sun.color.copy(m(3)); this.sun.intensity = n(4) * (1 - gloom * 0.72) + flash * 4; this.hemi.color.copy(m(5)); this.hemi.groundColor.set(0x9a8560).multiplyScalar(0.75); this.hemi.intensity = 1.35 * n(6) * (1 - gloom * 0.18) + flash * 1.5;
    const c = this.sun.shadow.camera, R = Math.max(40, r + 8), texel = 2 * R / this.q.shadow; if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 520; c.updateProjectionMatrix(); }
    const sx = Math.round(x / texel) * texel, sz = Math.round(z / texel) * texel; this.sun.target.position.set(sx, y, sz); this.sun.position.set(sx + d.x * 260, y + d.y * 260, sz + d.z * 260);
    this.base.position.set(x, 0, z); this.base.scale.set(r, 1, r); U.uNight.value = 1 - smooth(5.2, 7, hour) + smooth(18, 19.8, hour); U.uLate.value = 1 - smooth(5, 6.2, hour) + smooth(20.8, 23, hour); U.uSun.value.copy(d); U.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    { const low1 = 1 - smooth(0.35, 0.95, d.y), f = clamp(w.fog, 0, 1), wet = w.snowing ? w.rain * 0.8 : w.rain, day = 1 - U.uNight.value; U.uFocus.value = dist; U.uMist.value.set(0.0012 + low1 * 0.0035 + f * 2.1 / Math.max(dist, 45) + wet * 0.003, lerp(9, 6, f), 0.9, 0.0006 + low1 * 0.0012 + wet * 0.0022 + f * 0.12 / Math.max(dist, 45) + w.dust * 0.012 + w.heat * 0.0008); U.uFogC.value.copy(hor).multiplyScalar(0.78).lerp(C(w.dust > 0.1 ? 0xd9a868 : 0xd5dfe6).multiplyScalar(0.12 + 0.72 * day), Math.max(f * 0.5, w.dust * 0.8)); }
  }
  // What the water mirrors: the land and trees seen from below its surface, small and every other frame.
  reflect(terrain) {
    const cam = this.camera, y = WL + 0.82, on = this.q.mirror > 0 && cam.position.y > y + 1; U.uMirOn.value = on ? 1 : 0; if (!on || this.f % 2 === 0) return;
    const w = Math.round(innerWidth * this.q.mirror * 1.4), h = Math.round(innerHeight * this.q.mirror * 1.4); this.rt ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const v = (this.vcam ??= new THREE.PerspectiveCamera()), dir = cam.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); v.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z); v.up.set(up.x, -up.y, up.z); v.lookAt(v.position.x + dir.x, v.position.y - dir.y, v.position.z + dir.z); v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    const hid = [], hide = (o) => { if (o.visible) { o.visible = false; hid.push(o); } }; for (const o of this.scene.children) if (o !== terrain.group && !o.isLight) hide(o); for (const o of terrain.group.children) if (o.material === terrain.mats.water || !o.castShadow) hide(o);
    const R = this.renderer, a0 = R.getClearAlpha(), c0 = R.getClearColor(new THREE.Color()), fog = this.scene.fog; U.uPlane.value = y - 0.15; const cut = U.uCut.value.w; U.uCut.value.w = 0; R.setClearColor(0, 0); R.setRenderTarget(this.rt); R.clear(); R.render(this.scene, v); R.setRenderTarget(null); R.setClearColor(c0, a0); U.uPlane.value = 0; U.uCut.value.w = cut; for (const o of hid) o.visible = true;
    U.uMirr.value = this.rt.texture; U.uMirM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
  }
  // Make the shaders ready without holding up the page: the driver builds them side by side.
  async warm(terrain) {
    const R = this.renderer, one = new THREE.Group(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); for (const m of new Set(Object.values(terrain.mats))) { const o = new THREE.Mesh(g, m); o.receiveShadow = true; one.add(o); }
    this.scene.add(one); const was = R.getRenderTarget(), c = this.camera.layers.mask; this.camera.layers.enableAll(); R.setRenderTarget(this.composer.readBuffer); let wait; try { wait = R.compileAsync(this.scene, this.camera); } finally { R.setRenderTarget(was); this.camera.layers.mask = c; this.scene.remove(one); } await wait; g.dispose();
  }
  setMotion(m) { this.motionName = m; localStorage.setItem('th.motion', m); }
  render(keep, fast, focus) { this.motion.track(SHUTTER[this.motionName], keep, fast, focus); this.f = (this.f || 0) + 1; if (this.f % 2 === 0 || this.f < 5) this.renderer.shadowMap.needsUpdate = true; this.composer.render(); }
}
