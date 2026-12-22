import * as THREE from 'three';
import { BLOCKS } from '../world/blocks.js';
import { bakeMaterials, bakeCards, bakeNoise } from './bake.js';

// Palette texture: row 0 is colour and kind, row 1 says what the stuff is made of.
const MATS = { // 0 soil, 1 brick, 2 boards, 3 roof tiles, 4 cobbles, 5 plaster, 6 thatch, 7 bark, 8 rock, 9 metal, 10 paving, 11 window, 12 hide and cloth, 13 grass, 14 sand
  1: 'BRICK BRICKD', 2: 'PLANK PLANKD TIMBER DOOR', 3: 'ROOFRED ROOFBLUE ROOFGREEN SLATE TERRA COPPER', 4: 'COBBLE ROADCOB', 5: 'PLASTER OCHRE ROSE SKY CONCRETE WHITE MARBLE MUD MUDL CLAY SANDSTONE', 6: 'THATCH HAY', 7: 'LOG PINELOG BIRCH BAMBOO CACTUS', 8: 'STONE DEEP MOSS ORE REDROCK REDROCK2 REDROCK3 PEBBLE CHAR', 9: 'IRON STEEL GOLD BELL SOLAR GLASS GLASSD LAMP GLOW', 10: 'PAVE ROADGLOW', 11: 'WINDOW', 12: 'HIDE HIDED CLOTH RED BLUE YELLOW', 13: 'GRASS GRASS2 GRASSDRY SNOWGRASS', 14: 'SAND REDSAND GRAVEL PATH ASPHALT SNOW',
};
const pal = new Float32Array(256 * 8), c = new THREE.Color(), byName = Object.fromEntries(BLOCKS.map((b) => [b.name, b.id]));
for (const b of BLOCKS) { c.setHex(b.hex); pal.set([c.r, c.g, c.b, b.kind], b.id * 4); }
for (const [k, names] of Object.entries(MATS)) for (const n of names.split(' ')) pal[(256 + byName[n]) * 4] = +k;
const palTex = new THREE.DataTexture(pal, 256, 2, THREE.RGBAFormat, THREE.FloatType); palTex.needsUpdate = true;
export const blockColor = BLOCKS.map((b) => new THREE.Color(b.hex));

// Shared by everything that draws the world.
export const U = {
  uPal: { value: palTex }, uMats: { value: bakeMaterials() }, uCards: { value: bakeCards() }, uNoi: { value: bakeNoise() }, uTime: { value: 0 }, uCenter: { value: new THREE.Vector2() }, uRadius: { value: 90 },
  uSeason: { value: new THREE.Vector4(1, 0, 0, 0) }, uSnow: { value: 0 }, uHeat: { value: 0 }, uWet: { value: 0 }, uRainy: { value: 0 }, uLush: { value: 0 }, uSkyC: { value: new THREE.Color(0x9fc4dc) }, uNight: { value: 0 }, uWind: { value: 0.2 }, uCloud: { value: 0.2 },
  uCut: { value: new THREE.Vector4() }, uSky: { value: new THREE.Color() }, uFlash: { value: 0 }, uDetail: { value: 1 },
};
// Same names, but smooth noise comes from a small texture: much quicker than working it out for every pixel.
const FAST = /* glsl */`
uniform sampler2D uNoi; float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNoi,(i+f+.5)/256.,0.).r; }
`;
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
const WORLD_U = /* glsl */`
uniform vec3 uSkyC; uniform float uRainy,uLush; uniform float uTime,uRadius,uSnow,uHeat,uWet,uNight,uWind,uCloud,uFlash,uDetail; uniform vec2 uCenter; uniform vec4 uSeason,uCut;
`;
// Leaves, fronds, flowers and seed heads are square cards with everything outside the shape cut away.
const CUT = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uCards;
vec4 cardAt(int mode,vec2 uv,float seed){ float l=mode==1?floor(mod(seed*7.3,4.)):float(mode+2); if(mode==1){ float k=mod(seed*13.7,4.); if(k<1.) uv=uv.yx; else if(k<2.) uv.x=1.-uv.x; else if(k<3.) uv=1.-uv; } return texture(uCards,vec3(uv,l)); }
bool cutCard(int mode,vec4 t,float px,float kd,float win){ return t.a<mix(.5,.26,clamp(px*60.-.3,0.,1.))||(mode==1&&(kd<2.5||kd>6.5)&&t.b<win*.80); }
`;
const VERT_HEAD = /* glsl */`
attribute vec4 aData; attribute float aNq; uniform sampler2D uPal; ${WORLD_U}
varying vec3 vWP; varying float vAO; flat varying vec4 vPal; flat varying vec3 vFN; varying vec3 vN; varying vec2 vUv2; flat varying int vMode; flat varying float vMat; flat varying float vSeed;
const vec3 NRM[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
vec3 unpackN(float v,int di){ if(v<.5) return NRM[di]; float a=(floor(v/256.)-128.)/127.,b=(mod(v,256.)-128.)/127.; vec3 n=vec3(a,1.-abs(a)-abs(b),b); if(n.y<0.){ float q=n.x; n.x=(1.-abs(n.z))*(n.x<0.?-1.:1.); n.z=(1.-abs(q))*(n.z<0.?-1.:1.); } return normalize(n); }
`;
const SWAY = /* glsl */`
vec3 transformed = position;
{ vec3 w0=(modelMatrix*vec4(position,1.)).xyz; float am=floor(aData.w/16.)/16.*(.10+uWind*.55);
  if(am>0.){ float ph=uTime*(1.2+uWind*2.2)+w0.x*.35+w0.z*.27, gust=.6+.4*sin(uTime*.5+w0.x*.05+w0.z*.04); transformed.x+=16.*am*gust*(sin(ph)+.35*sin(ph*2.7+w0.z*3.)+uWind*1.4); transformed.z+=16.*am*gust*.6*cos(ph*.83+w0.x*2.); transformed.y-=16.*am*am*gust*.5; } }
`;
const VARY = '#include <worldpos_vertex>\n { vWP=(modelMatrix*vec4(position,1.)).xyz; vAO=aData.z; int bi=int(aData.x+.5); vPal=texelFetch(uPal,ivec2(bi,0),0); vMat=texelFetch(uPal,ivec2(bi,1),0).r; int di2=int(aData.y+.5); vFN=NRM[di2]; vN=unpackN(aNq,di2); vMode=int(mod(aData.w,16.)+.5); int ci=gl_VertexID&3; vUv2=vec2(ci==1||ci==2?1.:0.,ci>1?1.:0.); vSeed=float((gl_VertexID>>2)&1023)*.37; }';
const FRAG_HEAD = WORLD_U + FAST + CUT + 'varying vec3 vWP; varying float vAO; flat varying vec4 vPal; flat varying vec3 vFN; varying vec3 vN; varying vec2 vUv2; flat varying int vMode; flat varying float vMat; flat varying float vSeed; vec4 gCard=vec4(0.);\n';
const CLIP = /* glsl */`
{ vec2 cb=floor(vWP.xz-vFN.xz*.02)+.5; if(distance(cb,uCenter)>uRadius+(vMode>0?.6:0.)) discard;
  #ifdef CUTOUT
  if(vMode==5){ if(vPal.a<2.5&&uSeason.w>.45||vPal.a>6.5&&uSeason.w>.45) discard; }
  else if(vMode>0){ gCard=cardAt(vMode,vUv2,vSeed); if(cutCard(vMode,gCard,length(fwidth(vUv2)),vPal.a,uSeason.w)) discard; }
  #endif
  if((uCut.w>1.5?vMode>0:uCut.w>.5)&&vWP.y>uCut.y+1.2){ vec3 a=cameraPosition,b=uCut.xyz+vec3(0,1.5,0),d=b-a; float L=length(d); d/=L; float t=dot(vWP-a,d); if(t<L-1.){ float r=length(vWP-a-d*t); if(uCut.w>1.5?r<4.:r<5.5&&h21(gl_FragCoord.xy)>smoothstep(2.6,5.5,r)) discard; } } }
`;
// Which way a material runs across a face.
const SURFACE = /* glsl */`
uniform sampler2DArray uMats;
vec2 surfUV(vec3 p,vec3 n){ vec3 a=abs(n); if(a.y>.94) return p.xz; if(vMat>2.5&&vMat<3.5||vMat>5.5&&vMat<6.5){ if(a.y>.3){ vec3 t=normalize(vec3(n.z,0.,-n.x)+1e-4); return vec2(dot(p,t),p.y*1.35); } } if(a.y>.7) return p.xz; return a.x>a.z?p.zy:p.xy; }
`;
const COLOR = /* glsl */`
vec3 bp=floor(vWP-vFN*.02), mp=floor(vWP*4.-vFN*.05); float kd=vPal.a; vec3 col=vPal.rgb; float glowE=0.; vec3 glowC=vec3(0.); gN=normalize(vN); float gGlass=0.;
{
  float hb=h31(mp), low=vn(vWP.xz*.045), mid=vn(vWP.xz*.16+7.); int mat=int(vMat+.5); float px=length(fwidth(vWP)); float nearK=(1.-smoothstep(.05,.42,px))*uDetail;
  if(vMode==0){ vec2 su=surfUV(vWP,gN); vec4 t=texture(uMats,vec3(su*.25,vMat)); vec3 two=mat==1?vec3(.46,.41,.35):mat==11?vec3(.78,.73,.64):vPal.r>.7?vec3(.07,.06,.055):col*.8; gGlass=mat==11?1.-step(.5,t.g):0.; col=mix(col*t.r*2.,two,t.g*(mat==11?1.:.9));
    vec2 b=(t.ba-.5)*2.*nearK; vec3 a=abs(gN),tu=a.y>.7&&!(vMat>2.5&&vMat<3.5&&a.y<.94)?vec3(1,0,0):a.y>.3?normalize(vec3(gN.z,0.,-gN.x)+1e-4):a.x>a.z?vec3(0,0,1):vec3(1,0,0),tv=a.y>.94||(a.y>.7&&!(vMat>2.5&&vMat<3.5))?vec3(0,0,1):vec3(0,1,0); gN=normalize(gN+tu*b.x+tv*b.y); }
  if(kd>.5&&kd<1.5||kd>4.5&&kd<5.5&&col.g>col.r*1.05&&col.g>col.b*1.6){ // grass
    col*=mix(vec3(.80,.90,.82),vec3(1.16,1.07,.90),low); col*=.90+.20*mid;
    vec3 sp=col*vec3(.98,1.10,.92), au=mix(col,vec3(.46,.33,.10),.42+.2*mid), wi=mix(col,vec3(.42,.40,.27),.45);
    col=sp*uSeason.x+col*uSeason.y+au*uSeason.z+wi*uSeason.w; col=mix(col,vec3(.17,.33,.07)*(.8+.4*mid),uLush); col=mix(col,vec3(.62,.47,.19)*(.85+.3*mid),uHeat*.72); if(vMode==0&&vFN.y>.5) col*=.93+.12*hb;
  } else if(kd>1.5&&kd<2.5){ // leaves
    vec2 tc=floor(vWP.xz/6.); float q=h21(tc+3.); col*=.84+.34*vn(vWP.xz*.12+vWP.y*.1); col*=mix(vec3(.9,.95,.9),vec3(1.12,1.05,.9),q);
    vec3 au=q<.34?vec3(.78,.24,.05):q<.62?vec3(.86,.46,.06):q<.84?vec3(.66,.11,.05):col*vec3(1.3,1.,.7); vec3 wi=mix(vec3(.24,.17,.11),vec3(.34,.27,.19),q);
    col=col*vec3(1.03,1.13,.9)*uSeason.x+col*uSeason.y+au*(.7+.5*gCard.b)*uSeason.z+wi*uSeason.w; col=mix(col,vec3(.45,.33,.13),uHeat*.4);
  } else if(kd>6.5&&kd<7.5){ vec3 su=vec3(.16,.42,.11); col=col*uSeason.x+mix(col,su,.12)*uSeason.y+vec3(.85,.33,.12)*uSeason.z+vec3(.3,.22,.18)*uSeason.w; }
  else if(kd>2.5&&kd<3.5) col*=.82+.3*vn(vWP.xz*.2+vWP.y*.15);
  if(vMode==1||vMode==2){ col*=(.34+1.05*gCard.r)*(1.+.25*gCard.g); col=mix(col,col*vec3(1.25,1.18,.7),step(.8,gCard.b)*.5); }
  if(vMode==5) col*=.58; if(vMode==3){ col*=.35+.85*gCard.r; col=mix(col,vPal.r>.9&&vPal.g>.45&&vPal.b<.1?vec3(.12,.05,.02):vec3(.95,.62,.08),gCard.g*step(.06,abs(vPal.g-.33))); } if(vMode==4) col*=.35+.85*gCard.r;
  float up=smoothstep(.25,.75,vN.y);
  if(kd!=6.) { float cover=smoothstep(.0,.35,uSnow*1.35-.38*vn(vWP.xz*.23)-.12*vn(vWP.xz*3.)); float amt=up*cover; if(vMode>0||kd>4.5&&kd<5.5) amt=cover*(vMode==0?.6:.75); if(mat==11) amt=0.; col=mix(col,vec3(.86,.92,.99)*(.95+.05*hb),amt); gN=normalize(mix(gN,vN,amt*.8)); }
  if(vMode==0&&up>.6){ // fallen leaves in autumn, puddles after rain
    float lf=step(.80,h31(floor(vWP*vec3(5.,1.,5.))+9.))*smoothstep(.42,.66,vn(vWP.xz*.12+3.))*uSeason.z*step(.5,step(.5,kd)*step(kd,1.5)); col=mix(col,mix(vec3(.72,.26,.06),vec3(.82,.52,.10),h31(floor(vWP*5.)+4.)),lf*.8);
    float pd=smoothstep(.60,.68,vn(vWP.xz*.42+11.))*step(.985,vN.y)*smoothstep(.25,.9,uWet)*(1.-uSnow); if(kd>3.5) pd=0.; float rp=sin(length(fract(vWP.xz*.8)-.5)*34.-uTime*9.+h21(floor(vWP.xz*.8))*6.)*uRainy; col=mix(col,mix(col*.45,uSkyC,.55+.10*rp),pd*.75); }
  col*=1.-up*uWet*.30*(1.-uSnow);
  if(kd>3.5&&kd<4.5){ float lit=step(.38,h31(floor(bp/vec3(2.,4.,2.))+.5)); float g=mat==11?gGlass:1.; glowC=mix(vec3(1.,.62,.24),vec3(1.,.83,.55),h31(floor(bp/vec3(2.,4.,2.)))); glowE=uNight*lit*1.35*g; vec3 V=normalize(cameraPosition-vWP),R=reflect(-V,normalize(vN)); float fr=.10+.75*pow(1.-abs(dot(V,vN)),3.); vec3 skyc=mix(vec3(.50,.47,.40),mix(vec3(.80,.86,.90),vec3(.38,.60,.86),smoothstep(0.,.7,R.y)),smoothstep(-.12,.12,R.y)); col=mix(col,skyc*(1.-uNight*.9),fr*g); }
  if(kd>5.5&&kd<6.5){ glowC=vPal.rgb*(.85+.3*sin(uTime*7.+hb*20.)*step(vPal.b,.4)); glowE=1.7; }
  if(kd>7.5){ glowC=vec3(1.,.72,.34); glowE=uNight*2.6+.1; }
  float ao=vAO/3.; col*=mix(.50,1.,ao);
  float cs=smoothstep(.45,.72,vn(vWP.xz*.018+vec2(uTime*.022,uTime*.009))); col*=1.-cs*.20*(1.-uNight);
}
diffuseColor.rgb=col;
`;
// Light passes through leaves and grass, so their far side glows a little instead of going black.
const LIT = /* glsl */`float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;`;
export function blockMaterial(cut) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); if (cut) m.defines = { ...m.defines, CUTOUT: '' }; m.customProgramCacheKey = () => (cut ? 'cut' : 'solid');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', 'int di=int(aData.y+.5); vec3 objectNormal=unpackN(aNq,di);')
      .replace('#include <begin_vertex>', SWAY).replace('#include <worldpos_vertex>', VARY);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD + 'vec3 gN;\n' + SURFACE)
      .replace('#include <clipping_planes_fragment>', CLIP).replace('#include <color_fragment>', COLOR).replace('#include <normal_fragment_begin>', LIT).replace('#include <normal_fragment_maps>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glowC*glowE+col*uFlash*.6;');
  };
  return m;
}
export const solidMaterial = () => blockMaterial(false);
export const leafMaterial = () => blockMaterial(true);
export function depthMaterial(cut) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); if (cut) m.defines = { ...m.defines, CUTOUT: '' }; m.customProgramCacheKey = () => 'depth' + !!cut;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec4 aData; uniform sampler2D uPal; varying vec3 vWP; varying vec2 vUv2; flat varying int vMode; flat varying float vSeed; flat varying float vKd;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(position,1.)).xyz; vMode=int(mod(aData.w,16.)+.5); vKd=texelFetch(uPal,ivec2(int(aData.x+.5),0),0).a; int ci=gl_VertexID&3; vUv2=vec2(ci==1||ci==2?1.:0.,ci>1?1.:0.); vSeed=float((gl_VertexID>>2)&1023)*.37;');
    s.fragmentShader = 'varying vec3 vWP; varying vec2 vUv2; flat varying int vMode; flat varying float vSeed; flat varying float vKd; uniform vec2 uCenter; uniform float uRadius; uniform vec4 uSeason;\n' + 'precision highp int;\n' + CUT + s.fragmentShader.replace('void main() {', `void main() { if(distance(vWP.xz,uCenter)>uRadius) discard;
      #ifdef CUTOUT
      if(vMode==5){ if((vKd<2.5||vKd>6.5)&&uSeason.w>.45) discard; } else if(vMode>0){ if(cutCard(vMode,cardAt(vMode,vUv2,vSeed),.006,vKd,uSeason.w)) discard; }
      #endif
    `);
  };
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
      { vec3 b=floor(vWP*4.-vFN*.05)/4.; float d=vG-vWP.y+1.; float al=b.x*.7+b.z*.6; float w=b.y+3.*vn(vec2(al*.05,3.))+1.5*vn(vec2(al*.16,9.)); vec3 c;
        if(d<.4) c=vPal.rgb*(vPal.a>.5&&vPal.a<1.5?mix(vec3(1.),vec3(.95,.8,.55),uSeason.z*.7):vec3(1.)); else if(d<3.5) c=mix(vec3(.27,.13,.055),vec3(.20,.095,.04),step(1.5,d)); else if(w<14.) c=vec3(.085,.092,.12); else { float k=mod(floor(w*.5),4.); c=k<1.?vec3(.26,.27,.30):k<2.?vec3(.34,.27,.21):k<3.?vec3(.21,.22,.26):vec3(.30,.31,.33); }
        if(d<.4&&uSnow>.5) c=mix(c,vec3(.9,.95,1.),.8); float h=h31(b); c*=.84+.3*h; if(d>5.&&h>.985) c=vec3(.75,.42,.16); else if(d>8.&&h<.006) c=vec3(.2,.62,.66);
        vec2 sp=abs(vFN.x)>.5?vWP.zy:vWP.xy; float rk=vn(sp*vec2(.9,2.4))*.55+vn(sp*vec2(2.6,5.))*.3+vn(sp*9.)*.15; float cr=abs(vn(sp*vec2(.6,1.7)+4.)-.5)*2.; c*=(.66+.62*rk)*mix(.72,1.,smoothstep(0.,.10,cr)); if(d>.5&&d<5.){ float st=vn(sp*4.); c=mix(c,vec3(.30,.27,.24)*(.8+.4*rk),step(.80,st)*.8); } diffuseColor.rgb=c; }`);
  };
  return m;
}
// Plain box material for actors; clipped by the CPU.
export function actorMaterial(glow = false) { return glow ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshLambertMaterial(); }
