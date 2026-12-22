import * as THREE from 'three';
import { BLOCKS } from '../world/blocks.js';

const pal = new Float32Array(256 * 4), c = new THREE.Color();
for (const b of BLOCKS) { c.setHex(b.hex); pal.set([c.r, c.g, c.b, b.kind], b.id * 4); }
const palTex = new THREE.DataTexture(pal, 256, 1, THREE.RGBAFormat, THREE.FloatType); palTex.needsUpdate = true;
export const blockColor = BLOCKS.map((b) => new THREE.Color(b.hex));

// Shared by everything that draws the world.
export const U = {
  uPal: { value: palTex }, uTime: { value: 0 }, uCenter: { value: new THREE.Vector2() }, uRadius: { value: 90 },
  uSeason: { value: new THREE.Vector4(1, 0, 0, 0) }, uSnow: { value: 0 }, uHeat: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 }, uWind: { value: 0.2 }, uCloud: { value: 0.2 },
  uCut: { value: new THREE.Vector4() }, uSky: { value: new THREE.Color() }, uFlash: { value: 0 }, uDetail: { value: 1 },
};
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
const WORLD_U = /* glsl */`
uniform float uTime,uRadius,uSnow,uHeat,uWet,uNight,uWind,uCloud,uFlash,uDetail; uniform vec2 uCenter; uniform vec4 uSeason,uCut;
`;
const VERT_HEAD = /* glsl */`
attribute vec4 aData; uniform sampler2D uPal; ${WORLD_U}
varying vec3 vWP; varying float vAO; flat varying vec4 vPal; flat varying vec3 vFN; varying float vTop;
const vec3 NRM[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
`;
const SWAY = /* glsl */`
vec3 transformed = position;
{ vec3 w0=(modelMatrix*vec4(position,1.)).xyz; float kd=texelFetch(uPal,ivec2(int(aData.x+.5),0),0).a;
  float am = (kd>1.5&&kd<3.5)||kd>6.5&&kd<7.5 ? .05+uWind*.3 : kd>4.5&&kd<5.5 ? aData.w*mod(position.y,16.)/16.*(.22+uWind*.7) : 0.;
  float ph=uTime*(1.1+uWind*2.2)+w0.x*.35+w0.z*.27; transformed.x+=16.*am*(sin(ph)+uWind*1.2); transformed.z+=16.*am*.6*cos(ph*.83+w0.y*.3); }
`;
const CLIP = /* glsl */`
{ vec2 cb=floor(vWP.xz-vFN.xz*.02)+.5; if(distance(cb,uCenter)>uRadius) discard;
  if(uCut.w>.5&&vWP.y>uCut.y+1.2){ vec3 a=cameraPosition,b=uCut.xyz+vec3(0,1.5,0),d=b-a; float L=length(d); d/=L; float t=dot(vWP-a,d); if(t<L-1.){ float r=length(vWP-a-d*t); if(r<5.5&&h21(gl_FragCoord.xy)>smoothstep(2.6,5.5,r)) discard; } } }
`;
const COLOR = /* glsl */`
vec3 bp=floor(vWP-vFN*.02); float kd=vPal.a; vec3 col=vPal.rgb; float glowE=0.; vec3 glowC=vec3(0.);
{
  float hb=h31(bp), low=vn(bp.xz*.045), mid=vn(bp.xz*.16+7.);
  if(kd>.5&&kd<1.5||kd>4.5&&kd<5.5&&col.g>col.r*1.05&&col.g>col.b*1.6){ // grass
    col*=mix(vec3(.80,.90,.82),vec3(1.16,1.07,.90),low); col*=.93+.16*mid;
    vec3 sp=col*vec3(.98,1.10,.92), au=mix(col,vec3(.46,.33,.10),.42+.2*mid), wi=mix(col,vec3(.42,.40,.27),.45);
    col=sp*uSeason.x+col*uSeason.y+au*uSeason.z+wi*uSeason.w; col=mix(col,vec3(.62,.47,.19)*(.85+.3*mid),uHeat*.72);
  } else if(kd>1.5&&kd<2.5){ // leaves
    vec2 tc=floor(vWP.xz/6.); float q=h21(tc+3.); col*=.84+.34*vn(bp.xz*.12+bp.y*.1); col*=mix(vec3(.9,.95,.9),vec3(1.12,1.05,.9),q);
    vec3 au=q<.34?vec3(.78,.24,.05):q<.62?vec3(.86,.46,.06):q<.84?vec3(.66,.11,.05):col*vec3(1.3,1.,.7);
    vec3 wi=mix(vec3(.24,.17,.11),vec3(.34,.27,.19),q);
    col=col*vec3(1.03,1.13,.9)*uSeason.x+col*uSeason.y+au*(.8+.35*hb)*uSeason.z+wi*uSeason.w; col=mix(col,vec3(.45,.33,.13),uHeat*.4);
  } else if(kd>6.5&&kd<7.5){ vec3 su=vec3(.16,.42,.11)*(.85+.3*hb); col=col*uSeason.x+mix(col,su,.12)*uSeason.y+vec3(.85,.33,.12)*uSeason.z+vec3(.3,.22,.18)*uSeason.w; }
  else if(kd>2.5&&kd<3.5) col*=.82+.3*vn(bp.xz*.2+bp.y*.15);
  col*=.92+.15*hb;
  // little pixels and bevels inside each tiny block
  vec3 q3=fract(vWP); vec2 fu=abs(vFN.x)>.5?q3.yz:abs(vFN.y)>.5?q3.xz:q3.xy; float px=length(fwidth(vWP)); float near=(1.-smoothstep(.05,.30,px))*uDetail;
  float solid=step(1.5,abs(kd-5.5)+1.); col*=1.+(h31(floor(vWP*5.-vFN*.1))-.5)*.11*near;
  vec2 e=min(fu,1.-fu); float ed=min(e.x,e.y); if(vTop<.5) col*=mix(1.,mix(.83,1.03,smoothstep(.0,.09,ed)),near*(kd>3.5&&kd<4.5?.4:.8));
  float up=step(.5,vFN.y);
  if(kd!=6.) { float cover=smoothstep(.0,.35,uSnow*1.35-.38*vn(bp.xz*.23)-.1*hb); float amt=up*cover; if(vTop>.5||kd>4.5&&kd<5.5) amt=cover*.75; if(kd>1.5&&kd<3.5) amt=max(amt,cover*.22); col=mix(col,vec3(.90,.95,1.)*(.95+.05*hb),amt); }
  col*=1.-up*uWet*.26*(1.-uSnow);
  if(kd>3.5&&kd<4.5){ float lit=step(.38,h31(floor(bp/vec3(2.,4.,2.))+.5)); glowC=mix(vec3(1.,.62,.24),vec3(1.,.83,.55),h31(floor(bp/vec3(2.,4.,2.)))); glowE=uNight*lit*1.35; col=mix(col*1.05,vec3(.75,.9,1.),pow(1.-abs(dot(normalize(cameraPosition-vWP),vFN)),3.)*.45*(1.-uNight)); }
  if(kd>5.5&&kd<6.5){ glowC=vPal.rgb*(.85+.3*sin(uTime*7.+hb*20.)*step(vPal.b,.4)); glowE=1.7; }
  if(kd>7.5){ glowC=vec3(1.,.72,.34); glowE=uNight*2.6+.1; }
  float ao=vAO/3.; col*=mix(.58,1.,ao);
  float cs=smoothstep(.45,.72,vn(vWP.xz*.018+vec2(uTime*.022,uTime*.009))); col*=1.-cs*.20*(1.-uNight);
  float eg=uRadius-distance(bp.xz+.5,uCenter); col*=1.+.10*(1.-smoothstep(0.,1.5,eg))*up;
}
diffuseColor.rgb=col;
`;
export function blockMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', 'int di=int(aData.y+.5); vec3 objectNormal=NRM[di];')
      .replace('#include <begin_vertex>', SWAY)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=(modelMatrix*vec4(position,1.)).xyz; vAO=aData.z; vPal=texelFetch(uPal,ivec2(int(aData.x+.5),0),0); vFN=NRM[di]; vTop=DECOF;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WORLD_U + NOISE + 'varying vec3 vWP; varying float vAO; flat varying vec4 vPal; flat varying vec3 vFN; varying float vTop;')
      .replace('#include <clipping_planes_fragment>', CLIP).replace('#include <color_fragment>', COLOR)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glowC*glowE+col*uFlash*.6;');
  };
  return m;
}
export function solidMaterial() { const m = blockMaterial(); m.defines = { ...m.defines, DECOF: '0.' }; m.customProgramCacheKey = () => 'solid'; return m; }
export function decoMaterial() { const m = blockMaterial(); m.defines = { ...m.defines, DECOF: '1.' }; m.customProgramCacheKey = () => 'deco'; return m; }
export function depthMaterial() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'varying vec3 vWP; uniform vec2 uCenter; uniform float uRadius;\n' + s.fragmentShader.replace('void main() {', 'void main() { if(distance(vWP.xz,uCenter)>uRadius) discard;'); };
  return m;
}
export function waterMaterial(curtain = false) {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'water' + curtain;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aData; uniform float uTime,uWind; varying vec3 vWP; varying vec3 vWD; ${curtain ? 'attribute vec3 aN;' : ''}`)
      .replace('#include <beginnormal_vertex>', curtain ? 'vec3 objectNormal=aN;' : 'vec3 objectNormal=vec3(0,1,0);')
      .replace('#include <begin_vertex>', curtain ? 'vec3 transformed=position;' : 'vec3 transformed=position; {vec3 w=(modelMatrix*vec4(position,1.)).xyz; transformed.y+=16.*(.05+uWind*.10)*(sin(uTime*1.5+w.x*.6)+cos(uTime*1.2+w.z*.5+w.x*.2));}')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=(modelMatrix*vec4(position,1.)).xyz; vWD=vec3(aData.x,aData.z/255.,aData.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WORLD_U + NOISE + 'uniform vec3 uSky; varying vec3 vWP; varying vec3 vWD;')
      .replace('#include <clipping_planes_fragment>', curtain ? '' : 'if(distance(floor(vWP.xz)+.5,uCenter)>uRadius) discard;')
      .replace('#include <color_fragment>', curtain ? 'diffuseColor=vec4(mix(vec3(.05,.27,.36),vec3(.62,.80,.90),uSnow*.7),.80);' : /* glsl */`
      { vec2 b=floor(vWP.xz); float d=smoothstep(.5,5.,vWD.x); vec3 w=mix(vec3(.17,.60,.62),vec3(.03,.25,.42),d); w*=.92+.16*h21(b+floor(uTime*1.3+h21(b)*8.));
        float r=vn(vWP.xz*.35+vec2(uTime*.35,-uTime*.2))*vn(vWP.xz*.6-vec2(uTime*.3)); float sp=step(.50,r)*step(.55,h21(floor(vWP.xz*2.)+floor(uTime*2.)));
        vec3 v=normalize(cameraPosition-vWP); float fr=pow(1.-max(v.y,0.),2.5); w=mix(w,uSky,fr*.75); w+=vec3(.5,.55,.5)*sp*(1.-uNight*.7);
        float foam=smoothstep(.35,1.,vWD.y+.35*sin(uTime*1.2+(vWP.x+vWP.z)*.9)*vWD.y)*step(.35,vn(floor(vWP.xz*3.)*.9+uTime*.2)); w=mix(w,vec3(.92,.98,1.),foam*.72);
        float ice=smoothstep(.45,.95,uSnow+vWD.y*.2-.25*vn(b*.2)); w=mix(w,vec3(.72,.87,.95)*(.93+.1*h21(b)),ice*.9); diffuseColor=vec4(w,mix(mix(.62,.93,d),.96,ice));
        if(vWD.z>.5){ float col=floor((vWP.x+vWP.z)*4.); float st=vn(vec2(col*.9,floor(vWP.y*3.)*.33+uTime*(3.2+h21(vec2(col,1.))))); vec3 fc=mix(vec3(.30,.70,.82),vec3(.93,.98,1.),smoothstep(.38,.72,st)); fc=mix(fc,vec3(1.),vWD.y*.7); fc=mix(fc,vec3(.75,.89,.97),smoothstep(.5,.9,uSnow)*.6); diffuseColor=vec4(fc,.93); } }`)
      .replace('#include <emissivemap_fragment>', curtain ? '' : 'totalEmissiveRadiance+=diffuseColor.rgb*uFlash*.5;');
  };
  return m;
}
export function strataMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'strata';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aN; attribute vec4 aData; uniform sampler2D uPal; varying vec3 vWP; varying float vG; flat varying vec3 vFN; flat varying vec4 vPal;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=aN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=position; vG=aData.y; vFN=aN; vPal=texelFetch(uPal,ivec2(int(aData.x+.5),0),0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WORLD_U + NOISE + 'varying vec3 vWP; varying float vG; flat varying vec3 vFN; flat varying vec4 vPal;')
      .replace('#include <color_fragment>', /* glsl */`
      { vec3 b=floor(vWP-vFN*.02); float d=vG-b.y; float al=b.x*.7+b.z*.6; float w=b.y+3.*vn(vec2(al*.05,3.))+1.5*vn(vec2(al*.16,9.)); vec3 c;
        if(d<.5) c=vPal.rgb*(vPal.a>.5&&vPal.a<1.5?mix(vec3(1.),vec3(.95,.8,.55),uSeason.z*.7):vec3(1.)); else if(d<3.5) c=mix(vec3(.27,.13,.055),vec3(.20,.095,.04),step(1.5,d)); else if(w<14.) c=vec3(.085,.092,.12); else { float k=mod(floor(w*.5),4.); c=k<1.?vec3(.26,.27,.30):k<2.?vec3(.34,.27,.21):k<3.?vec3(.21,.22,.26):vec3(.30,.31,.33); }
        if(d<.5&&uSnow>.5) c=mix(c,vec3(.9,.95,1.),.8); float h=h31(b); c*=.84+.3*h; if(d>5.&&h>.985) c=vec3(.75,.42,.16); else if(d>8.&&h<.006) c=vec3(.2,.62,.66);
        vec3 q=fract(vWP); vec2 f=abs(vFN.x)>.5?q.yz:q.xy; vec2 e=min(f,1.-f); c*=mix(.72,1.04,smoothstep(0.,.1,min(e.x,e.y))); c*=1.+(h31(floor(vWP*5.))-.5)*.1; diffuseColor.rgb=c; }`);
  };
  return m;
}
// Plain box material for actors; clipped by the CPU.
export function actorMaterial(glow = false) { return glow ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshLambertMaterial(); }
