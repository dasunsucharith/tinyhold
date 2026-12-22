// Smoke, flame, sparks, drops and glows. Each is a card that faces the camera, but shaped and lit as if it had volume.
import * as THREE from 'three';
import { U } from './materials.js';
export const SMOKE_K = 0, FIRE_K = 1, SPARK_K = 2, DROP_K = 3, ORB_K = 4, SOLID_K = 9;
const CAP = 4200, STRIDE = 16;
export class Fx {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new Float32Array(CAP * STRIDE); this.o = new Float32Array(CAP * STRIDE); this.key = new Float32Array(CAP); this.ord = []; this.n = 0;
    const b = (this.buf = new THREE.InstancedInterleavedBuffer(this.o, STRIDE).setUsage(THREE.DynamicDrawUsage)); ['iPos', 'iCol', 'iDat', 'iVel'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); this.g = g;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`attribute vec4 iPos,iCol,iDat,iVel; varying vec2 q; varying vec4 vC; flat varying vec4 vD; varying float vZ; flat varying float vS,vH; flat varying vec3 vSun;
        void main(){ vC=iCol; vH=iVel.x; vD=iDat; vS=iPos.w; vec4 c=viewMatrix*vec4(iPos.xyz,1.); q=position.xy; vec2 p=q*iPos.w; int k=int(iDat.x+.5);
          if(k==2||k==3){ vec3 v=(viewMatrix*vec4(iVel.xyz,0.)).xyz; float l=length(v.xy); vec2 d=l>.01?v.xy/l:vec2(0.,1.); p=d*q.y*(iPos.w+min(l*(k==2?.045:.028),k==2?1.6:.7))+vec2(-d.y,d.x)*q.x*iPos.w; }
          else if(k==0){ float a=iDat.z*6.283+iDat.y*(iDat.z-.5)*1.6,s=sin(a),o=cos(a); p=mat2(o,s,-s,o)*p; vSun=vec3(0.); }
          vec3 sv=(viewMatrix*vec4(uSun,0.)).xyz; float a=k==0?iDat.z*6.283+iDat.y*(iDat.z-.5)*1.6:0.; vSun=vec3(mat2(cos(a),-sin(a),sin(a),cos(a))*sv.xy,sv.z); c.xy+=p; vZ=-c.z; gl_Position=projectionMatrix*c; }`.replace('attribute vec4 iPos', 'uniform vec3 uSun; attribute vec4 iPos'),
      fragmentShader: /* glsl */`precision highp sampler3D; uniform sampler3D uPuff; uniform sampler2D uDepth; uniform float uDeep,uFlash,uNight; uniform vec2 uPix,uNF; uniform vec3 uSunC,uSky; varying vec2 q; varying vec4 vC; flat varying vec4 vD; varying float vZ; flat varying float vS,vH; flat varying vec3 vSun;
        float puff(vec2 p,float s){ return texture(uPuff,vec3(p*.24+vD.z*3.7,s)).r*.55+texture(uPuff,vec3(p*.62+vD.z*9.1,s*1.7)).r*.45; }
        float body(vec2 p,float s){ float r=dot(p,p); { float a=(1.-min(r,1.))*(.5+vD.y*2.4)*(vD.z>.5?1.:-1.),n=sin(a),o=cos(a); p=mat2(o,n,-n,o)*p; } return (1.-r)*1.25-(1.-puff(p,s))*(1.18+.55*vD.y); }
        void main(){ int k=int(vD.x+.5); float r=dot(q,q),soft=1.,age=vD.y; if(uDeep>.5){ float d=texture2D(uDepth,gl_FragCoord.xy*uPix).r,z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); soft=clamp((z-vZ)/(k==0?vS*.75+.05:k==1?vS*.35+.05:.06),0.,1.); }
          if(k==0){ if(r>1.) discard; float s=vD.z*5.+age*.22+vD.w,b=body(q,s),a=smoothstep(.0,.55,b)*vC.a*soft; if(a<.004) discard; float sh=body(q+vSun.xy*.34,s+vSun.z*.03); float li=clamp(.55+(b-sh)*1.7+.25*vSun.z*sqrt(1.-r),.08,1.4);
            vec3 c=vC.rgb*(uSunC*.36*li+mix(uSky,vec3(dot(uSky,vec3(.33))),.45)*(.50+.30*b))+vC.rgb*uFlash*.7; c+=vec3(1.5,.50,.12)*vH*pow(1.-age,4.)*(.35+.65*b); a*=1.-.35*smoothstep(.45,1.,age)*(1.-b); gl_FragColor=vec4(c*a,a); }
          else if(k==1){ vec2 p=q; p.x*=1.+.55*smoothstep(-.4,1.,p.y); p.y=p.y*.9+.08; float s=vD.z*5.+age*.7,n=texture(uPuff,vec3(p.x*.26+vD.z*3.,p.y*.20-age*.75+vD.z*7.,s)).r*.6+texture(uPuff,vec3(p.x*.6+vD.z,p.y*.45-age*1.6,s*1.6)).r*.4; float h=(1.-dot(p,p))*1.55-(1.-n)*1.35-age*.55; if(h<.01) discard; h=clamp(h,0.,1.);
            vec3 c=mix(vec3(.55,.035,.0),vec3(1.9,.42,.03),smoothstep(.0,.35,h)); c=mix(c,vec3(3.1,1.55,.28),smoothstep(.28,.65,h)); c=mix(c,vec3(3.6,2.9,1.5),smoothstep(.62,1.,h)); float a=smoothstep(0.,.22,h)*vC.a*soft; gl_FragColor=vec4(c*a*vD.w,a*.45); }
          else if(k==2){ float a=exp(-q.x*q.x*5.)*(1.-smoothstep(.25,1.,abs(q.y)))*vC.a*soft; gl_FragColor=vec4(vC.rgb*a*vD.w*2.1+vec3(1.)*pow(a,4.)*.8,a*.1); }
          else if(k==3){ float a=(1.-smoothstep(.35,1.,abs(q.x)))*(1.-smoothstep(.45,1.,abs(q.y)))*vC.a*soft; float hi=exp(-pow(q.x+.3,2.)*16.); gl_FragColor=vec4((uSky*.85+uSunC*(.10+.42*hi)+vC.rgb*.12)*a,a*.72); }
          else { float a=exp(-r*5.)*(1.-smoothstep(.6,1.,r))*vC.a; float core=exp(-r*46.); gl_FragColor=vec4(vC.rgb*(a*.42+core*vD.y*2.4)*vD.w,a*.03); } }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.layers.set(1); scene.add(this.mesh);
  }
  put(k, x, y, z, s, col, alpha, age, seed, extra = 1, vx = 0, vy = 0, vz = 0) { if (this.n >= CAP) return; const i = this.n * STRIDE, a = this.a, c = U.uCamP.value; this.key[this.n++] = (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = s; a[i + 4] = col.r; a[i + 5] = col.g; a[i + 6] = col.b; a[i + 7] = alpha; a[i + 8] = k; a[i + 9] = age; a[i + 10] = seed; a[i + 11] = extra; a[i + 12] = vx; a[i + 13] = vy; a[i + 14] = vz; }
  end() { const n = this.n, K = this.key, O = this.ord; O.length = n; for (let i = 0; i < n; i++) O[i] = i; O.sort((a, b) => K[b] - K[a]); for (let i = 0; i < n; i++) { const f = O[i] * STRIDE, t = i * STRIDE; for (let j = 0; j < STRIDE; j++) this.o[t + j] = this.a[f + j]; } this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * STRIDE); this.buf.needsUpdate = true; this.g.instanceCount = n; this.mesh.visible = n > 0; this.n = 0; }
}
