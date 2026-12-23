import { WL } from '../world/world.js';
import * as THREE from 'three';
import { BLOCKS } from '../world/blocks.js';
import { bakeMaterials, bakeCards, bakeNoise, bakeWater, bakePuff } from './bake.js';

// Palette texture: row 0 is colour and kind, row 1 says what the stuff is made of.
const MATS = { // 0 soil, 1 brick, 2 boards, 3 roof tiles, 4 cobbles, 5 plaster, 6 thatch, 7 bark, 8 rock, 9 metal, 10 paving, 11 window, 12 hide and cloth, 13 grass, 14 sand
  1: 'BRICK BRICKD', 2: 'PLANK PLANKD TIMBER DOOR PAINTG', 3: 'ROOFRED ROOFBLUE ROOFGREEN SLATE TERRA COPPER', 4: 'COBBLE ROADCOB', 5: 'PLASTER OCHRE ROSE SKY CONCRETE WHITE MARBLE MUD MUDL CLAY SANDSTONE', 6: 'THATCH HAY', 7: 'LOG PINELOG BIRCH BAMBOO CACTUS', 8: 'STONE DEEP MOSS ORE REDROCK REDROCK2 REDROCK3 PEBBLE CHAR', 9: 'SOLAR', 15: 'STEEL', 16: 'GLASS GLASSD', 17: 'IRON GOLD BELL LAMP GLOW', 10: 'PAVE ROADGLOW', 11: 'WINDOW', 12: 'HIDE HIDED CLOTH RED BLUE YELLOW', 13: 'GRASS GRASS2 GRASSDRY SNOWGRASS', 14: 'SAND REDSAND GRAVEL PATH ASPHALT SNOW',
};
const pal = new Float32Array(256 * 8), c = new THREE.Color(), byName = Object.fromEntries(BLOCKS.map((b) => [b.name, b.id]));
for (const b of BLOCKS) { c.setHex(b.hex); pal.set([c.r, c.g, c.b, b.kind], b.id * 4); }
for (const [k, names] of Object.entries(MATS)) for (const n of names.split(' ')) pal[(256 + byName[n]) * 4] = +k;
const palTex = new THREE.DataTexture(pal, 256, 2, THREE.RGBAFormat, THREE.FloatType); palTex.needsUpdate = true;
export const blockColor = BLOCKS.map((b) => new THREE.Color(b.hex));

// Shared by everything that draws the world.
export const U = {
  uPal: { value: palTex }, uMats: { value: bakeMaterials() }, uCards: { value: bakeCards() }, uNoi: { value: bakeNoise() }, uTime: { value: 0 }, uCenter: { value: new THREE.Vector2() }, uRadius: { value: 90 },
  uSeason: { value: new THREE.Vector4(1, 0, 0, 0) }, uSnow: { value: 0 }, uLate: { value: 0 }, uTread: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, uTrail: { value: Array.from({ length: 24 }, () => new THREE.Vector2()) }, uTreadN: { value: 0 }, uHeat: { value: 0 }, uWet: { value: 0 }, uRainy: { value: 0 }, uWatr: { value: bakeWater() }, uPuff: { value: bakePuff() }, uDrift: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uMirr: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirOn: { value: 0 }, uPlane: { value: 0 }, uWave: { value: null }, uWaveO: { value: new THREE.Vector4(0, 0, 0, 0) }, uLush: { value: 0 }, uSkyC: { value: new THREE.Color(0x9fc4dc) }, uNight: { value: 0 }, uWind: { value: 0.2 }, uCloud: { value: 0.2 },
  uCut: { value: new THREE.Vector4() }, uOpenA: { value: new THREE.Vector4() }, uOpenC: { value: new THREE.Vector4() }, uOpenD: { value: new THREE.Vector2(0, 0) }, uSky: { value: new THREE.Color() }, uFlash: { value: 0 }, uDetail: { value: 1 },
  // what the second half of the frame may look at: the solid scene, its depth, and the lit air (see air.js)
  uScene: { value: null }, uDepth: { value: null }, uVol: { value: null }, uDeep: { value: 0 }, uPix: { value: new THREE.Vector2() }, uProj: { value: new THREE.Vector4(1, 1, 0, 0) }, uNF: { value: new THREE.Vector2(2, 1600) }, uCamP: { value: new THREE.Vector3() }, uMist: { value: new THREE.Vector4(0, 7, 0.8, 0) }, uFogC: { value: new THREE.Color() }, uFocus: { value: 100 }, uCeil: { value: 84 }, uVeil: { value: 1 },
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
uniform vec3 uSkyC; uniform float uRainy,uLush,uLate; uniform float uTime,uRadius,uSnow,uHeat,uWet,uNight,uWind,uCloud,uFlash,uDetail; uniform vec2 uCenter,uDrift; uniform vec4 uSeason,uCut; uniform vec3 uSun,uSunC; uniform float uPlane;
`;
// One map of the clouds, shared by the clouds themselves, their shadows and their reflections.
export const CLOUDS = 'float cloudCov(vec2 p){ p-=uDrift; float n=vn(p*.016+vec2(uTime*.0021,-uTime*.0013))*.56+vn(p*.041+9.+vec2(-uTime*.0052,uTime*.0041))*.28+vn(p*.10+3.+uTime*.011)*.16, c=mix(.665,.24,uCloud); return smoothstep(c,c+.17,n); }\n';
export { WORLD_U, FAST };
// Leaves, fronds, flowers and seed heads are square cards with everything outside the shape cut away.
const CUT = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uCards;
vec4 cardAt(int mode,vec2 uv,float seed){ float l=mode==1?floor(mod(seed*7.3,4.)):float(mode+2); if(mode==1){ float k=mod(seed*13.7,4.); if(k<1.) uv=uv.yx; else if(k<2.) uv.x=1.-uv.x; else if(k<3.) uv=1.-uv; } return texture(uCards,vec3(uv,l)); }
bool cutCard(int mode,vec4 t,float px,float kd,float win){ return t.a<mix(.5,.26,clamp(px*60.-.3,0.,1.))||(mode==1&&(kd<2.5||kd>6.5)&&t.b<win*.80); }
`;
const VERT_HEAD = /* glsl */`
#ifdef TOPPLE
varying vec3 vReal; uniform mat4 uHome;
#endif
attribute vec4 aData; attribute float aNq; uniform sampler2D uPal; uniform vec4 uTread[24]; uniform vec2 uTrail[24]; uniform int uTreadN; ${WORLD_U}
varying vec3 vWP; varying float vAO; flat varying vec4 vPal; flat varying vec3 vFN; varying vec3 vN; varying vec2 vUv2; flat varying int vMode; flat varying float vMat; flat varying float vSeed; flat varying float vTer; varying vec3 vCol; varying float vGr;
const vec3 NRM[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
vec3 unpackN(float v,int di){ if(v<.5) return NRM[di]; float a=(floor(v/256.)-128.)/127.,b=(mod(v,256.)-128.)/127.; vec3 n=vec3(a,1.-abs(a)-abs(b),b); if(n.y<0.){ float q=n.x; n.x=(1.-abs(n.z))*(n.x<0.?-1.:1.); n.z=(1.-abs(q))*(n.z<0.?-1.:1.); } return normalize(n); }
`;
const SWAY = /* glsl */`
vec3 transformed = position;
{ vec3 w0=(modelMatrix*vec4(position,1.)).xyz; float am=floor(aData.w/16.)/16.*(.10+uWind*.55);
  if(am>0.){ float ph=uTime*(1.2+uWind*2.2)+w0.x*.35+w0.z*.27, gust=.6+.4*sin(uTime*.5+w0.x*.05+w0.z*.04); transformed.x+=64.*am*gust*(sin(ph)+.35*sin(ph*2.7+w0.z*3.)+uWind*1.4); transformed.z+=64.*am*gust*.6*cos(ph*.83+w0.x*2.); transformed.y-=64.*am*am*gust*.5;
    // grass and flowers lean away from whoever walks through, and rise again behind them
    if(uTreadN>0){ float lift=smoothstep(.0,.35,floor(aData.w/16.)/16.); vec2 push=vec2(0.); for(int i=0;i<24;i++){ if(i>=uTreadN) break; vec4 a=uTread[i]; float up=w0.y-a.y; if(up<-.6||up>1.7) continue; vec2 s=uTrail[i]-a.xz,d=w0.xz-a.xz; float ss=dot(s,s),k=ss>1e-4?clamp(dot(d,s)/ss,0.,1.):0.; d-=s*k; float l=length(d),f=(1.-smoothstep(a.w*.25,a.w,l))*(1.-.75*k); if(f>0.) push+=(l>.02?d/l:vec2(.7,.7))*f; } float m=min(length(push),1.)*lift; if(m>0.){ push=normalize(push)*m; transformed.xz+=64.*push*.42; transformed.y-=64.*m*.24; } } } }
`;
const VARY = '#include <worldpos_vertex>\n { vWP=(modelMatrix*vec4(position,1.)).xyz; vAO=aData.z; int bi=int(aData.x+.5); vPal=texelFetch(uPal,ivec2(bi,0),0); vMat=texelFetch(uPal,ivec2(bi,1),0).r; int di2=int(aData.y+.5); vFN=NRM[di2]; vN=unpackN(aNq,di2); vMode=int(mod(aData.w,16.)+.5); vTer=vMode==6?1.:0.; if(vMode==6) vMode=0; vCol=vPal.rgb; vGr=vPal.a>.5&&vPal.a<1.5||vPal.a>4.5&&vPal.a<5.5&&vPal.g>vPal.r*1.05&&vPal.g>vPal.b*1.6?1.:0.; int ci=gl_VertexID&3; vUv2=vec2(ci==1||ci==2?1.:0.,ci>1?1.:0.); vSeed=float((gl_VertexID>>2)&1023)*.37;\n#ifdef TOPPLE\n vReal=vWP; vWP=(uHome*vec4(position,1.)).xyz;\n#endif\n }';
// The building that stands open: walls (x0, z0, x1, z1), then the height it is cut at, the lower cut for near walls, and which walls are near.
const OPENED = /* glsl */`uniform vec4 uOpenA,uOpenC; uniform vec2 uOpenD;
bool opened(vec3 q){ if(uOpenA.z<=uOpenA.x) return false; if(q.x<uOpenA.x-1.35||q.x>uOpenA.z+1.35||q.z<uOpenA.y-1.35||q.z>uOpenA.w+1.35) return false; if(uOpenD.x>0.&&q.y>uOpenD.y&&q.x>uOpenA.x+uOpenD.x&&q.x<uOpenA.z-uOpenD.x&&q.z>uOpenA.y+uOpenD.x&&q.z<uOpenA.w-uOpenD.x) return true; bool n=(uOpenC.z>.5&&q.x>uOpenA.z-1.3)||(uOpenC.z<-.5&&q.x<uOpenA.x+1.3)||(uOpenC.w>.5&&q.z>uOpenA.w-1.3)||(uOpenC.w<-.5&&q.z<uOpenA.y+1.3); return q.y>(n?uOpenC.y:uOpenC.x); }
`;
const FRAG_HEAD = 'uniform vec3 uSky;\n#ifdef TOPPLE\nvarying vec3 vReal; uniform mat4 uTurn;\n#define RP vReal\n#else\n#define RP vWP\n#endif\n' + WORLD_U + FAST + CLOUDS + CUT + OPENED + 'varying vec3 vWP; varying float vAO; flat varying vec4 vPal; flat varying vec3 vFN; varying vec3 vN; varying vec2 vUv2; flat varying int vMode; flat varying float vMat; flat varying float vSeed; flat varying float vTer; varying vec3 vCol; varying float vGr; vec4 gCard=vec4(0.);\n';
const CLIP = /* glsl */`
{ if(RP.y<uPlane) discard; if(opened(RP)) discard; if(uOpenA.z>uOpenA.x&&RP.y>uOpenC.y+.4){ vec2 o=clamp(RP.xz,uOpenA.xy,uOpenA.zw); if(distance(o,RP.xz)>1.3){ vec3 a=cameraPosition,b=vec3((uOpenA.x+uOpenA.z)*.5,uOpenC.y,(uOpenA.y+uOpenA.w)*.5),d=b-a; float L=length(d); d/=L; float t=dot(RP-a,d); if(t<L&&length(RP-a-d*t)<2.+5.6*t/L) discard; } } if(distance(RP.xz,uCenter)>uRadius+(vMode>0?.6:0.)) discard;
  #ifdef CUTOUT
  if(vMode==5){ if(vPal.a<2.5&&uSeason.w>.45||vPal.a>6.5&&uSeason.w>.45) discard; }
  else if(vMode>0){ gCard=cardAt(vMode,vUv2,vSeed); if(cutCard(vMode,gCard,length(fwidth(vUv2)),vPal.a,uSeason.w)) discard; }
  #endif
  if((uCut.w>2.5?vMode>0||vTer<.5:uCut.w>1.5?vMode>0:uCut.w>.5)&&RP.y>uCut.y+1.2){ vec3 a=cameraPosition,b=uCut.xyz+vec3(0,1.5,0),d=b-a; float L=length(d); d/=L; float t=dot(RP-a,d); if(t<L-1.){ float r=length(RP-a-d*t); if(uCut.w>1.5?r<(vMode>0?4.:1.7):r<5.5&&h21(gl_FragCoord.xy)>smoothstep(2.6,5.5,r)) discard; } } }
`;
// Which way a material runs across a face.
const SURFACE = /* glsl */`
uniform sampler2DArray uMats; uniform sampler2D uWatr;
#define WLINE ${(WL + 0.82).toFixed(2)}
float seam(float x,float p,float w,float f){ float d=abs(fract(x/p+.5)-.5)*p; return (1.-smoothstep(w,w+f+.01,d))*min(1.,2.*w/(f+.001)+.25); }
vec2 surfUV(vec3 p,vec3 n){ vec3 a=abs(n); if(a.y>.94) return p.xz; if(vMat>2.5&&vMat<3.5||vMat>5.5&&vMat<6.5){ if(a.y>.3){ vec3 t=normalize(vec3(n.z,0.,-n.x)+1e-4); return vec2(dot(p,t),p.y*1.35); } } if(a.y>.7) return p.xz; return a.x>a.z?p.zy:p.xy; }
`;
const COLOR = /* glsl */`
vec3 bp=floor(vWP-vFN*.02); float kd=vPal.a; vec3 col=vTer>.5?vCol:vPal.rgb; float rockK=0.; float glowE=0.; vec3 glowC=vec3(0.); gN=normalize(vN); float gGlass=0.;
{
  float hb=vn(vWP.xz*1.9+vWP.y*1.3), low=vn(vWP.xz*.045), mid=vn(vWP.xz*.16+7.); int mat=int(vMat+.5); float px=length(fwidth(vWP)); float nearK=(1.-smoothstep(.05,.42,px))*uDetail;
  if(vTer>.5){ // open land: turf or sand on top, bare rock where it grows steep, one flowing into the other
    vec3 a=abs(gN); float oth=vMat>12.5&&vMat<13.5?14.:vMat; vec2 tp=vWP.xz*.25; vec4 t=mix(texture(uMats,vec3(tp,oth)),texture(uMats,vec3(tp,13.)),vGr); col*=t.r*2.; vec2 b=(t.ba-.5)*2.*nearK;
    rockK=smoothstep(.71,.52,gN.y+(mid-.5)*.20+(vn(vWP.xz*1.1+vWP.y*.7)-.5)*.10); float sx=a.x/(a.x+a.z+1e-4); sx=smoothstep(.3,.7,sx); vec3 rc=mix(vCol*.86,vec3(.235,.222,.205)*(.82+.4*low),vGr); vec4 r=mix(texture(uMats,vec3(vWP.xy*.21,8.)),texture(uMats,vec3(vWP.zy*.21,8.)),sx); rc*=r.r*2.*(.86+.22*vn(vec2(vWP.y*1.7+mid*2.,3.)));
    vec3 so=vec3(.20,.12,.065)*t.r*2.; float edge=rockK*(1.-rockK)*4.; vec3 n0=gN; gN=normalize(mix(n0+vec3(b.x,0.,b.y),n0+vec3((r.b-.5)*2.*nearK*(1.-sx),(r.a-.5)*2.*nearK,(r.b-.5)*2.*nearK*sx),rockK)); col=mix(col,so,edge*.45*vGr); if(rockK>.0) col=mix(col,rc,rockK*(1.-edge*.25)); }
  else if(vMode==0&&mat>14){ // smooth modern skins: wide panels, sheets of glass, plain metal
    vec2 su=surfUV(vWP,gN); float w=px*.7, low2=vn(su*vec2(.5,.35)+3.);
    if(mat==15){ float j=max(seam(su.x,4.,.022,w),seam(su.y,4.,.022,w))*nearK; col*=(.93+.12*low2)*(1.-.42*j); }
    else if(mat==16){ float m=max(seam(su.x,1.5,.055,w),max(seam(su.y,4.,.10,w),seam(su.y-1.4,4.,.03,w))); gGlass=1.-m; col=mix(col*vec3(.42,.50,.56),vec3(.30,.33,.36),m); }
    else col*=.92+.14*vn(su*vec2(1.,9.)); }
  else if(vMode==0){ vec2 su=surfUV(vWP,gN); vec4 t=texture(uMats,vec3(su*.25,vMat)); vec3 two=mat==1?vec3(.46,.41,.35):mat==11?vec3(.78,.73,.64):vPal.r>.7?vec3(.07,.06,.055):col*.8; gGlass=mat==11?1.-step(.5,t.g):0.; col=mix(col*t.r*2.,two,t.g*(mat==11?1.:.9));
    vec2 b=(t.ba-.5)*2.*nearK; vec3 a=abs(gN),tu=a.y>.7&&!(vMat>2.5&&vMat<3.5&&a.y<.94)?vec3(1,0,0):a.y>.3?normalize(vec3(gN.z,0.,-gN.x)+1e-4):a.x>a.z?vec3(0,0,1):vec3(1,0,0),tv=a.y>.94||(a.y>.7&&!(vMat>2.5&&vMat<3.5))?vec3(0,0,1):vec3(0,1,0); gN=normalize(gN+tu*b.x+tv*b.y); }
  if(vTer>.5?vGr>.01:(kd>.5&&kd<1.5||kd>4.5&&kd<5.5&&col.g>col.r*1.05&&col.g>col.b*1.6)){ // grass
    vec3 bare=col;
    col*=mix(vec3(.80,.90,.82),vec3(1.16,1.07,.90),low); col*=.90+.20*mid;
    vec3 sp=col*vec3(.98,1.10,.92), au=mix(col,vec3(.46,.33,.10),.42+.2*mid), wi=mix(col,vec3(.42,.40,.27),.45);
    col=sp*uSeason.x+col*uSeason.y+au*uSeason.z+wi*uSeason.w; col=mix(col,vec3(.17,.33,.07)*(.8+.4*mid),uLush); col=mix(col,vec3(.62,.47,.19)*(.85+.3*mid),uHeat*.72); if(vMode==0&&vFN.y>.5) col*=.93+.12*hb; if(vTer>.5) col=mix(bare,col,vGr*(1.-rockK));
  } else if(kd>1.5&&kd<2.5){ // leaves
    float q=clamp((vn(vWP.xz*.21+3.)*.75+vn(vWP.xz*.9)*.25-.5)*1.9+.5,0.,1.); col*=.84+.34*vn(vWP.xz*.12+vWP.y*.1); col*=mix(vec3(.9,.95,.9),vec3(1.12,1.05,.9),q);
    vec3 au=mix(mix(vec3(.66,.11,.05),vec3(.80,.26,.05),smoothstep(.12,.34,q)),mix(vec3(.88,.48,.06),col*vec3(1.3,1.,.7),smoothstep(.72,.9,q)),smoothstep(.4,.62,q)); vec3 wi=mix(vec3(.24,.17,.11),vec3(.34,.27,.19),q);
    col=col*vec3(1.03,1.13,.9)*uSeason.x+col*uSeason.y+au*(.7+.5*gCard.b)*uSeason.z+wi*uSeason.w; col=mix(col,vec3(.45,.33,.13),uHeat*.4);
  } else if(kd>6.5&&kd<7.5){ vec3 su=vec3(.16,.42,.11); col=col*uSeason.x+mix(col,su,.12)*uSeason.y+vec3(.85,.33,.12)*uSeason.z+vec3(.3,.22,.18)*uSeason.w; }
  else if(kd>2.5&&kd<3.5) col*=.82+.3*vn(vWP.xz*.2+vWP.y*.15);
  if(vMode==1||vMode==2){ col*=(.34+1.05*gCard.r)*(1.+.25*gCard.g); col=mix(col,col*vec3(1.25,1.18,.7),step(.8,gCard.b)*.5); }
  if(vMode==5) col*=.58; if(vMode==3){ col*=.35+.85*gCard.r; col=mix(col,vPal.r>.9&&vPal.g>.45&&vPal.b<.1?vec3(.12,.05,.02):vec3(.95,.62,.08),gCard.g*step(.06,abs(vPal.g-.33))); } if(vMode==4) col*=.35+.85*gCard.r;
  float up=smoothstep(.25,.75,vN.y); if(vWP.y<WLINE&&up>.3&&vMode==0&&vPal.r>.45&&vPal.r<.9){ float uw=smoothstep(0.,1.2,WLINE-vWP.y); gN=normalize(mix(gN,vec3(0.,1.,0.),uw*.9)); col=mix(col,vec3(.60,.52,.36)*(.85+.3*mid),uw*.6); }
  if(kd!=6.) { float cover=smoothstep(.0,.35,uSnow*1.35-.38*vn(vWP.xz*.23)-.12*vn(vWP.xz*3.)); float amt=up*cover; if(vMode>0||kd>4.5&&kd<5.5) amt=cover*(vMode==0?.6:.75); if(mat==11) amt=0.; col=mix(col,vec3(.86,.92,.99)*(.95+.05*hb),amt); gN=normalize(mix(gN,vN,amt*.8)); }
  if(vMode==0&&up>.6){ // fallen leaves in autumn, puddles after rain
    vec2 lp=vWP.xz*4.2,lc=floor(lp); float lh=h21(lc+9.),la=lh*40.; vec2 lq=fract(lp)-.5-.3*(vec2(h21(lc+3.),h21(lc+5.))-.5); lq=mat2(cos(la),sin(la),-sin(la),cos(la))*lq; float lf=step(.72,lh)*smoothstep(.26,.18,length(lq*vec2(1.,1.9)))*smoothstep(.42,.66,vn(vWP.xz*.12+3.))*uSeason.z*step(.5,step(.5,kd)*step(kd,1.5)); col=mix(col,mix(vec3(.72,.26,.06),vec3(.82,.52,.10),h21(lc+4.)),lf*.85);
    float pd=smoothstep(.60,.68,vn(vWP.xz*.42+11.))*step(.985,vN.y)*smoothstep(.25,.9,uWet)*(1.-uSnow); if(kd>3.5) pd=0.; float rp=sin(length(fract(vWP.xz*.8)-.5)*34.-uTime*9.+h21(floor(vWP.xz*.8))*6.)*uRainy; col=mix(col,mix(col*.45,uSkyC,.55+.10*rp),pd*.75); }
  col*=1.-up*uWet*.30*(1.-uSnow);
  if(kd>3.5&&kd<4.5){ float lit=step(mix(.38,.87,uLate),h31(floor(bp/vec3(2.,4.,2.))+.5)); float g=mat==11||mat==16?gGlass:1.; glowC=mix(vec3(1.,.62,.24),vec3(1.,.83,.55),h31(floor(bp/vec3(2.,4.,2.)))); glowE=uNight*lit*1.35*g; vec3 V=normalize(cameraPosition-vWP),R=reflect(-V,normalize(vN)); float fr=.10+.75*pow(1.-abs(dot(V,vN)),3.); vec3 skyc=mix(vec3(.50,.47,.40),mix(vec3(.80,.86,.90),vec3(.38,.60,.86),smoothstep(0.,.7,R.y)),smoothstep(-.12,.12,R.y)); if(mat==16){ skyc*=.80+.34*vn(R.xz*3.+R.y*5.+floor(surfUV(vWP,vFN)/vec2(1.5,4.))*.13); fr=.34+.6*pow(1.-abs(dot(V,vN)),3.); } col=mix(col,skyc*(1.-uNight*.9),fr*g); }
  if(kd>5.5&&kd<6.5){ glowC=vPal.rgb*(.85+.3*sin(uTime*7.+hb*20.)*step(vPal.b,.4)); glowE=.85+.85*uNight; }
  if(kd>7.5){ glowC=vec3(1.,.72,.34); glowE=uNight*2.6+.1; }
  float ao=vAO/3.; col*=mix(.50,1.,ao);
  if(vWP.y<WLINE-.1&&vFN.y>.5&&vPal.r>.55&&vMode==0){ vec2 cq=vWP.xz*.16; float ca=min(texture2D(uWatr,cq+uTime*vec2(.013,.009)).a,texture2D(uWatr,cq*1.13-uTime*vec2(.011,.014)).a); col+=vec3(.75,.86,.70)*pow(1.-ca,6.)*(1.-uNight)*(1.-uCloud*.6)*smoothstep(0.,.8,WLINE-vWP.y); } // light dancing on the bed
  if(vMode==0&&vMat>13.5&&vWP.y>WLINE-.1) col*=mix(.62,1.,smoothstep(.0,.55,vWP.y-WLINE+.12*mid)); // damp sand by the water
  { vec2 sh=vWP.xz+uSun.xz/max(uSun.y,.35)*(70.-vWP.y+20.); col*=1.-cloudCov(sh)*.34*(1.-uNight*.7)*(1.-smoothstep(.6,.95,uCloud)); }
}
diffuseColor.rgb=col;
`;
// Light passes through leaves and grass, so their far side glows a little instead of going black.
const LIT = /* glsl */`float faceDirection=1.; 
#ifdef TOPPLE
 gN=mat3(uTurn)*gN;
#endif
 vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;`;
// Wet stone, glass, metal and glazed tiles catch the sun and the sky; leaves glow with the sun behind them; fresh snow glitters.
const SHINE = /* glsl */`{ vec3 V=normalize(cameraPosition-RP),H=normalize(uSun+V); float nl=dot(gN,uSun),nv=max(dot(gN,V),0.),lit=nl>.03?clamp(reflectedLight.directDiffuse.g*3.14159/max(diffuseColor.g*uSunC.g*nl,1e-4),0.,1.):0., up2=smoothstep(.25,.75,vN.y); int mt=int(vMat+.5);
  float gl=vMode>0?0.:mt==9||mt==17?.55:mt==15?.3:mt==16?.85*gGlass:mt==11?.75*gGlass:mt==3?.14:mt==10?.08:mt==8?.05:0.; gl=max(gl,uWet*(1.-uSnow)*(vMode>0?.05:mt==13||mt==0?.03+.07*up2:mt==14?.05+.10*up2:.05+.34*up2)*(1.-smoothstep(50.,170.,distance(cameraPosition,RP))*.85)); float e=mix(18.,190.,gl);
  reflectedLight.directDiffuse+=uSunC*lit*pow(max(dot(gN,H),0.),e)*gl*(.35+e*.012); reflectedLight.indirectDiffuse+=mix(uSky,uSkyC,.5)*gl*(.04+.85*pow(1.-nv,4.));
  if(vMode>0&&vMode<5||vMode==5){ float tr=pow(max(dot(-V,uSun)*.5+.5,0.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.2,.6)*uSunC*tr*(.10+.22*lit)*(1.-uSnow)*(vAO/3.*.7+.3); }
  float sp=step(.9965,h31(floor(vWP*15.)+floor(V*9.)))*smoothstep(.5,.9,uSnow)*up2*lit; reflectedLight.directDiffuse+=uSunC*sp*1.3; }`;
export function blockMaterial(cut) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); if (cut) m.defines = { ...m.defines, CUTOUT: '' }; m.customProgramCacheKey = () => (cut ? 'cut' : 'solid');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', 'int di=int(aData.y+.5); vec3 objectNormal=unpackN(aNq,di);')
      .replace('#include <begin_vertex>', SWAY).replace('#include <worldpos_vertex>', VARY);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD + 'vec3 gN;\n' + SURFACE)
      .replace('#include <clipping_planes_fragment>', CLIP).replace('#include <color_fragment>', COLOR).replace('#include <normal_fragment_begin>', LIT).replace('#include <normal_fragment_maps>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glowC*glowE+col*uFlash*.6;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + SHINE);
  };
  return m;
}
// The same bark and leaves on something that moves: colours stay with the tree while its light turns.
export function toppleMaterial(cut, home, turn) {
  const m = blockMaterial(cut), base = m.onBeforeCompile; m.defines = { ...m.defines, TOPPLE: '' }; m.customProgramCacheKey = () => 'topple' + cut; m.onBeforeCompile = (s) => { base(s); s.uniforms.uHome = home; s.uniforms.uTurn = turn; }; return m;
}
export const solidMaterial = () => blockMaterial(false);
export const leafMaterial = () => blockMaterial(true);
export function depthMaterial(cut) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); if (cut) m.defines = { ...m.defines, CUTOUT: '' }; m.customProgramCacheKey = () => 'depth' + !!cut;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec4 aData; uniform sampler2D uPal; varying vec3 vWP; varying vec2 vUv2; flat varying int vMode; flat varying float vSeed; flat varying float vKd;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(position,1.)).xyz; vMode=int(mod(aData.w,16.)+.5); vKd=texelFetch(uPal,ivec2(int(aData.x+.5),0),0).a; int ci=gl_VertexID&3; vUv2=vec2(ci==1||ci==2?1.:0.,ci>1?1.:0.); vSeed=float((gl_VertexID>>2)&1023)*.37;');
    s.fragmentShader = 'varying vec3 vWP; varying vec2 vUv2; flat varying int vMode; flat varying float vSeed; flat varying float vKd; uniform vec2 uCenter; uniform float uRadius; uniform vec4 uSeason;\n' + 'precision highp int;\n' + CUT + OPENED + s.fragmentShader.replace('void main() {', `void main() { if(distance(vWP.xz,uCenter)>uRadius||opened(vWP)) discard;
      #ifdef CUTOUT
      if(vMode==5){ if((vKd<2.5||vKd>6.5)&&uSeason.w>.45) discard; } else if(vMode>0){ if(cutCard(vMode,cardAt(vMode,vUv2,vSeed),.006,vKd,uSeason.w)) discard; }
      #endif
    `);
  };
  return m;
}
const WAVE = `vec3 waves(vec2 p,float d){ float t=uTime,k=clamp(d*.4,0.,1.)*(.05+uWind*.18); vec3 o=vec3(0.); vec4 W[5]=vec4[5](vec4(.42,.17,1.25,1.),vec4(-.13,.50,1.55,.62),vec4(.78,-.34,2.15,.36),vec4(1.02,.92,2.75,.20),vec4(-.62,1.55,3.2,.12)); for(int i=0;i<5;i++){ float a=dot(p,W[i].xy)+t*W[i].z,s=sin(a),e=exp((s-1.)*1.15); o+=W[i].w*vec3(e*2.-.95,e*2.3*cos(a)*W[i].xy); } return o*k; }\nfloat swell(vec2 p,float d){ return waves(p,d).x; }\n`;
export function waterMaterial(curtain = false) {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'water' + curtain;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aData; uniform float uTime,uWind; varying vec3 vWP; varying vec3 vWD; ${curtain ? 'attribute vec3 aN;' : ''}\n${WAVE}`)
      .replace('#include <beginnormal_vertex>', curtain ? 'vec3 objectNormal=aN;' : 'vec3 objectNormal=vec3(0,1,0);')
      .replace('#include <begin_vertex>', curtain ? `vec3 transformed=position; if(position.y>${WL}.5) transformed.y+=swell(position.xz,aData.x/16.);` : 'vec3 transformed=position; {vec3 w=(modelMatrix*vec4(position,1.)).xyz; if(aData.w<.5) transformed.y+=64.*swell(w.xz,aData.x/16.);}')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz; vWD=vec3(aData.x/16.,aData.z/255.,aData.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WORLD_U + FAST + CLOUDS + 'uniform sampler2D uWatr,uMirr,uScene,uDepth,uVol; uniform float uDeep; uniform vec2 uPix,uNF; uniform vec3 uFogC; float lz(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); } uniform mat4 uMirM; uniform float uMirOn; uniform vec3 uSky; varying vec3 vWP; varying vec3 vWD; vec3 wE=vec3(0.); float net(vec2 p){ float t=uTime; vec2 w=vec2(vn(p*.7+t*.35),vn(p*.7+7.-t*.31))*1.1; float a=vn(p*1.25+w+t*.22),b=vn(p*1.9-w.yx+19.-t*.27); return pow(1.-abs(a-.5)*2.,7.)*.65+pow(1.-abs(b-.5)*2.,8.)*.5; } uniform sampler2D uWave; uniform vec4 uWaveO;\n' + WAVE)
      .replace('#include <clipping_planes_fragment>', curtain ? '' : 'if(distance(vWP.xz,uCenter)>uRadius) discard;')
      .replace('#include <color_fragment>', curtain ? /* glsl */`
      { float dn=clamp((WLINE-vWP.y)*.2,0.,1.); vec2 q=vec2(vWP.x+vWP.z,vWP.y); float ray=smoothstep(.45,.8,vn(vec2(q.x*.5+uTime*.12,q.y*.12)))*(1.-dn); vec3 c=mix(vec3(.10,.40,.43),vec3(.015,.10,.17),dn)+vec3(.10,.16,.14)*ray; float top=smoothstep(.22,.0,WLINE-vWP.y); c=mix(c,vec3(.55,.78,.80),top*.55); diffuseColor=vec4(mix(c,vec3(.62,.80,.90),uSnow*.7*(1.-dn)),mix(.62,.90,dn)); }` : /* glsl */`
      { vec2 p=vWP.xz; float t=uTime,d=vWD.x; vec3 V=normalize(cameraPosition-vWP);
        if(vWD.z>.5){ // falling water: strands that stretch and speed up, breaking to white
          float x=vWP.x+vWP.z; float y=vWP.y; float a=vn(vec2(x*2.6,y*.30+t*2.6)),b=vn(vec2(x*6.5+7.,y*.55+t*4.1)),c=vn(vec2(x*.9+3.,y*.16+t*1.7)); float w=a*.45+b*.33+c*.32; float wh=smoothstep(.36,.72,w+vWD.y*.35);
          vec3 fc=mix(vec3(.10,.40,.47),vec3(.90,.96,.98),wh); fc=mix(fc,vec3(.75,.89,.97),smoothstep(.5,.9,uSnow)*.6); diffuseColor=vec4(fc,mix(.62,.97,wh)); wE=uSunC*(.03*wh+.05*pow(b,6.)); }
        else {
          vec4 a=texture2D(uWatr,p*.040+vec2(t*.010,t*.006)),b=texture2D(uWatr,p.yx*.095+vec2(-t*.017,t*.012)),c=texture2D(uWatr,p*.26+vec2(t*.030,-t*.036));
          vec2 g=((a.xy-.5)*.55+(b.xy-.5)*.55+(c.xy-.5)*.42)*(.34+uWind*.9)*clamp(.35+d*.4,0.,1.); vec2 gb=((a.xy-.5)*.5+(b.xy-.5)*.28)*(.3+uWind*.5);
          vec3 sw=waves(p,d); g+=sw.yz*.8; gb+=sw.yz*.5; float wf=0.,wh2=0.; { vec2 wu=(p-uWaveO.xy)*uWaveO.z; if(uWaveO.z>0.&&wu.x>0.&&wu.y>0.&&wu.x<1.&&wu.y<1.){ float e=uWaveO.w; vec4 q0=textureLod(uWave,wu,0.); vec2 dg=vec2(textureLod(uWave,wu+vec2(e,0.),0.).r-textureLod(uWave,wu-vec2(e,0.),0.).r,textureLod(uWave,wu+vec2(0.,e),0.).r-textureLod(uWave,wu-vec2(0.,e),0.).r)*6.5; dg/=1.+length(dg)*.8; g+=dg*(1.-smoothstep(.5,.9,uSnow)); gb+=dg*.8; wh2=q0.r; wf=clamp(q0.b*.9,0.,1.); } }
          if(uRainy>.05&&uSnow<.4) for(int i=0;i<2;i++){ vec2 rp=p*(1.15+float(i)*.55)+float(i)*3.7,ci=floor(rp); float h=h21(ci+float(i)*17.),ag=fract(t*.8+h*7.); vec2 q=fract(rp)-.5-.25*(vec2(h21(ci+3.),h21(ci+9.))-.5); float l=length(q)+.001,f=(l-ag*.45)*9.; g+=q/l*sin(f*3.)*exp(-f*f)*(1.-ag)*.55*step(h,uRainy*1.1); }
          { vec4 e=texture2D(uWatr,p*.71+vec2(-t*.05,t*.043)); g+=(e.xy-.5)*.20*(.5+uWind)*smoothstep(140.,40.,distance(cameraPosition,vWP)); }
          vec3 n=normalize(vec3(-g.x,1.,-g.y)); float nv=max(dot(n,V),0.); float fr=.04+.90*pow(1.-nv,3.1);
          vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 sk=mix(uSky*1.05,uSkyC*1.15,smoothstep(.05,.75,R.y)); vec3 Rc=reflect(-V,normalize(vec3(-g.x*.16,1.,-g.y*.16))); float cc=cloudCov(p+Rc.xz/max(Rc.y,.2)*46.); sk=mix(sk,mix(uSky,uSunC*.30+uSky*.5,.6),cc*.42);
          vec4 mq=uMirM*vec4(vWP.x,WLINE,vWP.z,1.); vec2 mu=mq.xy/mq.w+g*vec2(.08,.13); vec4 mr=texture2D(uMirr,mu)*.34; { float bl=.0022+.0045*min(length(g),1.); mr+=(texture2D(uMirr,mu+vec2(bl*.6,bl*1.8))+texture2D(uMirr,mu-vec2(bl*.6,bl*1.8)))*.2+(texture2D(uMirr,mu+vec2(-bl,bl*4.))+texture2D(uMirr,mu-vec2(-bl,bl*4.)))*.13; } sk=mix(sk,mr.rgb/max(mr.a,.01),mr.a*uMirOn);
          float ab=1.-exp(-d*.55); vec3 w=mix(vec3(.12,.46,.46),vec3(.010,.115,.20),ab); w*=.92+.22*(a.b-.5); float A=mix(.34,.97,1.-exp(-d*.85));
          vec3 H=normalize(uSun+V); float nh=max(dot(normalize(vec3(n.x*1.35,n.y,n.z*1.35)),H),0.); vec3 gl=uSunC*(pow(nh,420.)*6.5+pow(nh,60.)*.16+step(.955,h21(floor(p*6.)+floor(t*4.)))*smoothstep(.42,.0,length(fract(p*6.)-.5))*pow(nh,24.)*2.2*sin(fract(t*4.)*3.14))*(1.-cc*.7)*(1.-uCloud*.7); { float low=smoothstep(.75,.30,uSun.y); vec3 Rl=normalize(vec3(R.x,R.y*.55,R.z)); gl+=uSunC*low*pow(max(dot(Rl,normalize(vec3(uSun.x,uSun.y*.55,uSun.z))),0.),26.)*(.10+.55*smoothstep(.45,.75,b.b*.5+c.b*.5))*(1.-uCloud*.8); }
          // foam: a lacy edge that breathes in and out along the shore, and whitecaps in a gale
          float br=.5+.5*sin(t*.75+a.b*8.+p.x*.11-p.y*.07),patchy=smoothstep(.30,.72,vn(p*.23+vec2(t*.05,-t*.04))*.65+vn(p*.71-t*.07)*.35),lace=smoothstep(mix(.17,.36,patchy),.04,min(b.a,c.a*1.1)),s=vWD.y; float fo=smoothstep(.70,1.12,s+.26*br-.12)*mix(lace*.8,.22+.78*lace,patchy)*smoothstep(.02,.3,d); fo=max(fo,smoothstep(.10,.03,abs(s-.30-.38*br))*lace*.38*s*patchy); fo=max(fo,smoothstep(.80,.98,a.b*.55+b.b*.45+uWind*.36-.10)*lace*step(.3,uWind)*smoothstep(1.,3.,d));
          fo=max(fo,wf*(.25+.75*lace)); fo=max(fo,smoothstep(.62,1.05,sw.x/(.09+uWind*.33))*lace*lace*smoothstep(.4,.95,uWind)*.8*smoothstep(1.5,4.,d));
          { float roll=fract(d*.42+t*.16+vn(p*.13)*1.3),br2=smoothstep(.0,.10,roll)*(1.-smoothstep(.10,.42,roll)); fo=max(fo,br2*smoothstep(1.5,.7,d)*smoothstep(.05,.4,d)*(.3+uWind)*lace*smoothstep(.35,.7,vn(p*.17+t*.05)+uWind*.3)); }
          fo=clamp(fo,0.,1.)*.9; A=max(A,fr); A=mix(A,1.,fo)*smoothstep(.0,.34,d);
          float ice=smoothstep(.45,.95,uSnow+s*.2-.25*vn(p*.21)); vec3 ic=mix(vec3(.52,.72,.83),vec3(.86,.93,.97),smoothstep(.35,.7,vn(p*.33)*.6+vn(p*1.3)*.4)); ic=mix(ic,vec3(.95,.98,1.),smoothstep(.05,.0,a.a)*.6);
          // look through the surface: the bed bends with the ripples and the deep swallows red first
          if(uDeep>.5&&vWD.z<.5){ vec2 u=gl_FragCoord.xy*uPix; float z=dot(vWP-cameraPosition,-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])),L0=length(cameraPosition-vWP)/z; vec2 of=gb*clamp(d,0.,1.6)*3.2/z*vec2(1.,-1.)*min(1.,z*.02+.4); float zs=lz(textureLod(uDepth,u+of,0.).r); if(zs<z+.02){ of=vec2(0.); zs=lz(textureLod(uDepth,u,0.).r); }
            float path=max(zs-z,0.)*L0; path=min(path,d*3.+.6); vec3 tr=exp(-path*vec3(.74,.30,.26)); vec3 bed=vec3(textureLod(uScene,u+of*.9,0.).r,textureLod(uScene,u+of,0.).g,textureLod(uScene,u+of*1.1,0.).b);
            { vec3 bp=vWP-V*path; float k=net(bp.xz*1.05+uSun.xz*path*.4)*smoothstep(.04,.55,path)*exp(-path*.30)*(1.-uNight)*(1.-uCloud*.75)*(1.-smoothstep(.3,.7,uSnow))*smoothstep(170.,60.,distance(cameraPosition,vWP)); bed*=.90+k*.85; bed+=uSunC*vec3(.022,.030,.024)*k; } vec3 sc=mix(vec3(.035,.30,.31),vec3(.008,.10,.18),1.-exp(-path*.34)); sc*=.86+.5*(a.b-.35); sc+=vec3(.04,.17,.13)*clamp((a.b-.42)*1.6+uWind*.2+sw.x*1.4+wh2*1.2,0.,1.)*pow(max(dot(-V,uSun)*.5+.5,0.),2.); float op=1.-exp(-path*.62); float k=(1.-fo)*(1.-ice*.9);
            w=mix(sc*op*(1.-fr),vec3(.93,.97,.98),fo); w=mix(w,ic,ice*.95); wE=bed*tr*(1.-fr)*k+sk*fr*(1.-fo)*(1.-ice*.75)*smoothstep(0.,.12,d)+gl*(1.-ice*.7)*(1.-fo); A=1.; diffuseColor=vec4(w,1.); }
          else {
          w=mix(w,vec3(.93,.97,.98),fo); w=mix(w,ic,ice); A=mix(A,.97,ice*step(.02,d)); wE=(sk*fr*(1.-fo)*(1.-ice*.75)+gl*(1.-ice*.7))/max(A,.25); diffuseColor=vec4(w,A); } } }`)
      .replace('#include <emissivemap_fragment>', curtain ? '' : 'totalEmissiveRadiance+=wE+diffuseColor.rgb*uFlash*.5;').replace('#include <fog_fragment>', '#include <fog_fragment>\n if(uDeep>.5){ vec4 v=texture2D(uVol,gl_FragCoord.xy*uPix); gl_FragColor.rgb=gl_FragColor.rgb*v.g+uSunC*v.r+uFogC*(1.-v.g); }').replace(/WLINE/g, (WL + 0.82).toFixed(2));
  };
  return m;
}
// Clouds you could fly through: a layer of soft billows, lit through by the sun, marched one ray per pixel.
export function cloudMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: Object.assign({ uY: { value: 80 }, uSee: { value: 1 }, uSky2: U.uSky }, U), vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'precision highp sampler3D; uniform sampler3D uPuff; uniform sampler2D uDepth; uniform float uDeep; uniform vec2 uPix,uNF;' + WORLD_U + FAST + CLOUDS + /* glsl */`
    uniform float uY,uSee; uniform vec3 uSky; varying vec3 vP; const float TH=21.;
    // the tops run ahead of the feet because the wind is stronger up there; edges fold over, feet fray, crowns stay round
    vec2 lean(float h){ return vec2(1.,.35)*h*h*(1.5+uWind*8.); }
    float prof(float h,float c){ return smoothstep(0.,.10,h)*smoothstep(1.,.24,h/(.22+.78*c)); }
    float dens(vec3 p){ float h=(p.y-uY)/TH; if(h<0.||h>1.) return 0.; p.xz-=lean(h); float c=cloudCov(p.xz); if(c<.02) return 0.; float cp=c*prof(h,c); if(cp<.03) return 0.; vec3 q=vec3(p.xz-uDrift*1.06,p.y*1.25-uTime*.10).xzy; q+=(texture(uPuff,q*.011+uTime*.0011).r-.5)*vec3(9.,5.,9.);
      float n=texture(uPuff,q*.026).r*.58+texture(uPuff,q*.071+.3).r*.26; if(cp-(1.-n-.16)*.74<=0.) return 0.; float e=texture(uPuff,q*.19+.7+uTime*.004).r, e2=texture(uPuff,q*.43+.2-uTime*.007).r; float k=smoothstep(.0,.35,h); n+=mix(1.-e,e,k)*.11+mix(1.-e2,e2,k)*.05; return clamp((cp-(1.-n)*.74)*3.9,0.,1.); }
    float shade(vec3 p){ float h=(p.y-uY)/TH; if(h<0.||h>1.) return 0.; p.xz-=lean(h); float c=cloudCov(p.xz); if(c<.02) return 0.; vec3 q=vec3(p.xz-uDrift*1.06,p.y*1.25-uTime*.10).xzy; return clamp((c*prof(h,c)-(1.-texture(uPuff,q*.034).r)*.74)*3.6,0.,1.); }
    void main(){ vec3 ro=cameraPosition,rd=normalize(vP-ro); float a=(uY-ro.y)/rd.y,b=(uY+TH-ro.y)/rd.y,t0=max(min(a,b),0.),t1=max(a,b); vec2 o=ro.xz-uCenter; float A=dot(rd.xz,rd.xz),B=dot(o,rd.xz),C=dot(o,o)-uRadius*uRadius,D=B*B-A*C; if(D<0.) discard; D=sqrt(D); t0=max(t0,(-B-D)/A); t1=min(t1,(-B+D)/A); if(uDeep>.5){ float dz=textureLod(uDepth,gl_FragCoord.xy*uPix,0.).r; vec3 fw=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); t1=min(t1,uNF.x*uNF.y/(uNF.y-dz*(uNF.y-uNF.x))/max(dot(rd,fw),.05)); } if(t1<=t0) discard;
      const int N=30; float st=min((t1-t0)/float(N),2.8),t=t0+st*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),T=1.; vec3 col=vec3(0.); float day=1.-uNight, storm=smoothstep(.45,1.,uCloud); float mu=max(dot(rd,uSun),0.),ph=.72+.45*pow(mu,5.)+1.5*pow(mu,40.);
      float low=smoothstep(.72,.34,uSun.y)*day*(1.-storm), edge=pow(mu,9.)*(1.-storm*.7); vec3 sc=uSunC*mix(.40,.13,storm)*ph, am=mix(uSky*1.02,vec3(dot(uSky,vec3(.33)))*.72,storm);
      for(int i=0;i<N;i++){ vec3 p=ro+rd*t; float d=dens(p); if(d>.01){ float rim=smoothstep(uRadius,uRadius-13.,distance(p.xz,uCenter)); d*=rim; float l=dens(p+uSun*1.8)*.8+shade(p+uSun*4.8)*1.3+shade(p+uSun*10.)*1.5; float li=(exp(-l*1.35)+.32*exp(-l*.32))*(1.-.5*exp(-d*5.)); float h=(p.y-uY)/TH; vec3 c=sc*li*1.28+am*(.34+.62*h)*(1.-.30*storm*(1.-h)); c+=uSunC*vec3(1.,.62,.52)*low*(1.-h)*.16*exp(-l*.35); c+=uSunC*edge*exp(-l*.8)*(1.-d)*.55; c+=vec3(.62,.68,.95)*uFlash*(.35+1.8*pow(vn(p.xz*.03+floor(uTime*3.)),4.)); float k=1.-exp(-d*st*.42); col+=c*k*T; T*=1.-k; if(T<.03) break; } t+=st; if(t>t1) break; }
      float al=(1.-T)*uSee; if(al<.004) discard; gl_FragColor=vec4(col/max(1.-T,.001),al); }` });
}
export function strataMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'strata';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aN; attribute vec4 aData; uniform sampler2D uPal; varying vec3 vWP; varying float vG; varying float vArc; flat varying vec4 vPal;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=aN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP=position; vG=aData.y; vArc=aData.z; vPal=texelFetch(uPal,ivec2(int(aData.x+.5),0),0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WORLD_U + NOISE + 'varying vec3 vWP; varying float vG; varying float vArc; flat varying vec4 vPal;')
      .replace('#include <color_fragment>', /* glsl */`
      { float al=vArc; vec3 b=vec3(al,vWP.y,0.); float d=vG-vWP.y+.18*(vn(vec2(al*.9,2.))-.5); float w=b.y+3.*vn(vec2(al*.05,3.))+1.5*vn(vec2(al*.16,9.)); vec3 c;
        if(d<.35) c=vPal.rgb*(vPal.a>.5&&vPal.a<1.5?mix(vec3(1.),vec3(.95,.8,.55),uSeason.z*.7):vec3(1.)); else if(d<3.5) c=mix(vec3(.27,.13,.055),vec3(.20,.095,.04),step(1.5,d)); else if(w<14.) c=vec3(.085,.092,.12); else { float k=mod(floor(w*.5),4.); c=k<1.?vec3(.26,.27,.30):k<2.?vec3(.34,.27,.21):k<3.?vec3(.21,.22,.26):vec3(.30,.31,.33); }
        if(d<.4&&uSnow>.5) c=mix(c,vec3(.9,.95,1.),.8); float h=vn(b.xy*1.6+7.); c*=.86+.26*h; if(d>5.){ float o1=vn(b.xy*1.1+31.),o2=vn(b.xy*1.3+57.); c=mix(c,vec3(.75,.42,.16),smoothstep(.90,.93,o1)); c=mix(c,vec3(.2,.62,.66),smoothstep(.92,.95,o2)*step(8.,d)); }
        vec2 sp=b.xy; float rk=vn(sp*vec2(.9,2.4))*.55+vn(sp*vec2(2.6,5.))*.3+vn(sp*9.)*.15; float cr=abs(vn(sp*vec2(.6,1.7)+4.)-.5)*2.; c*=(.66+.62*rk)*mix(.72,1.,smoothstep(0.,.10,cr)); if(d>.5&&d<5.){ float st=vn(sp*4.); c=mix(c,vec3(.30,.27,.24)*(.8+.4*rk),step(.80,st)*.8); } diffuseColor.rgb=c; }`);
  };
  return m;
}
// Plain box material for actors; clipped by the CPU.
export function actorMaterial(glow = false) { return glow ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshLambertMaterial(); }
