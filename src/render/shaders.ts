import { CALPESTIO } from '../paesaggio/calpestio.ts';
import { LUCE, NEVE, RUMORE } from '../paesaggio/luce.ts';

/** Quanto è "schiacciato" ciò che sta steso a terra nei disegni: sono fatti per una vista obliqua. */
export const PERSP = 0.62;

const COMUNE = `#version 300 es
precision highp float;precision highp int;
#define texture2D texture
`;
/** La stessa luce del paesaggio, per chi è disegnato a mano. */
export const LUCE_VIVI = `${RUMORE}${LUCE}${NEVE}
/** Dai colori della tavolozza alla luce vera. */
vec3 pigmento(vec3 c){return pow(max(c,0.),vec3(2.2));}
`;
/** Nei vertici non c'è un pixel da cui tirare a sorte. */
export const LUCE_VERTICI = LUCE_VIVI.replaceAll('gl_FragCoord.xy', 'p.xz');
const VERTICE = `${COMUNE}
uniform mat4 uPV;uniform vec3 uDx,uSu,uVerso;uniform sampler2D uPelo;uniform float uModo,uVento;uniform vec2 uScala;
${LUCE_VERTICI}
out vec2 vUv;out vec4 vTint;out vec3 vP;out float vH;out float vNeve;out float vSole;flat out float vKind;flat out float vEmis;flat out float vSheet;
/** Un solo sguardo alla mappa delle ombre: basta per una figura piccola. */
float soleSu(vec3 p){vec4 q=uSoleM*vec4(p,1.);vec3 u=q.xyz*.5+.5;float s=1.;vec2 e=abs(u.xy-.5);
 if(max(e.x,e.y)<.49&&u.z<1.){s=0.;for(int i=0;i<4;i++)s+=step(u.z-.0022*uStacco,textureLod(uOmbre,u.xy+vec2(float(i&1)-.5,float(i>>1)-.5)*.0022,0.).r)*.25;}
 return s*suoloA(p).z;}
/** \`l\` è lo scostamento sullo schermo dal punto a terra; \`avanti\` quanto la figura si fa largo verso chi guarda. */
void posa(vec3 a,vec2 l,float avanti){
 vec3 b=vec3(a.x,texture(uPelo,a.xy/uMondo).r+a.z,a.y);
 vec4 c;
 if(uModo>.5&&uModo<1.5){vec3 p=vec3(b.x+l.x,0.,b.z-l.y/${PERSP});p.y=max(texture(uPelo,p.xz/uMondo).r,b.y-a.z)+a.z+.06;vP=p;c=uPV*vec4(p,1.);}
 else{vP=b+uDx*l.x+uSu*l.y;c=uPV*vec4(vP,1.);b.y+=l.y;}
 // La profondità è quella di una sagoma dritta in piedi, non di un foglio inclinato.
 if(uModo<1.5){vec4 d=uPV*vec4((uModo>.5?vP:b)-uVerso*avanti,1.);c.z=d.z/max(d.w,.01)*c.w;}
 // Un alone non si taglia contro il prato che ha dietro.
 if(uModo>1.5){vec4 d=uPV*vec4(b-uVerso*5.,1.);c.z=d.z/max(d.w,.01)*c.w;}
 gl_Position=c;}
`;

export const SPRITE_VS = `${VERTICE}${CALPESTIO}
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 iA; // x y z cella
layout(location=2) in vec4 iB; // w h ax ay
layout(location=3) in vec4 iC; // rot sway tipo emissione
layout(location=4) in vec4 iD; // rgba
void main(){
  vec2 l=(aCorner-iB.zw)*iB.xy;
  float s=sin(iC.x), c=cos(iC.x);
  l=vec2(c*l.x-s*l.y, s*l.x+c*l.y);
  float h=iA.z+l.y;
  float gust=sin(uTempo*.55+iA.x*.045-iA.y*.03)*.5+.5;
  float sway=(sin(uTempo*1.7+iA.x*.33+iA.y*.21)*.45+sin(uTempo*3.1+iA.x*.9)*.16+gust*1.2)*uVento;
  float bend=iC.y*sway*pow(max(h,0.),1.45)*.05;
  // Chi viene dopo nell'elenco sta un filo più avanti: i petali sul gambo, il cuore sui petali.
  vec3 a=iA.xyz;vec2 giu=vec2(bend,0.);
  // Chi ha uno stelo si piega contro i corpi: la corolla va dove va la cima del gambo.
  if(iC.y>.2&&uModo<.5){
    vec4 k=calpesta(iA.xy);float q=max(iC.z>.5?h:iA.z,0.),tetto=9.*(1.-k.w);
    float cede=smoothstep(.2,.6,iC.y),basso=smoothstep(0.,.25,k.w)*smoothstep(tetto-.6,tetto+2.,iC.z>.5?iB.y:iA.z);
    vec2 v=k.xy*pow(min(q/2.4,2.2),1.2);v+=normalize(k.xy+vec2(sin(iA.x*9.),cos(iA.y*7.))*.15)*basso*q*.6;
    float lung=length(v);v*=cede*min(1.,q*.9/max(lung,.01));lung=min(lung,q*.9)*cede;
    a.xy+=v;giu.y=(sqrt(max(q*q-lung*lung,0.))-q)-q*.55*clamp(k.z,0.,1.)*cede;
  }
  posa(a,l+giu,(uModo>.5?1.2:.55)+float(gl_InstanceID&255)*.004);
  if(iC.z>2.5) gl_Position=vec4(iA.xy+l*uScala,0,1);
  // Da 2000 in su le figure stanno sul secondo foglio, che ha otto caselle per lato.
  vSheet=step(1999.5,iA.w);
  float cell=iA.w-2000.*vSheet, side=16.-8.*vSheet;
  float big=step(999.5,cell), id=cell-1000.*big;
  float col=mod(id,side), row=floor(id/side);
  vUv=(vec2(col,row)+vec2(aCorner.x,1.-aCorner.y)*(.972+big*1.)+.014)/side;
  vTint=iD; vH=h; vKind=iC.z; vEmis=iC.w;
  vNeve=neveA(texture(uPelo,iA.xy/uMondo).r/330.);
  vSole=soleSu(vec3(iA.x,texture(uPelo,iA.xy/uMondo).r+iA.z+1.,iA.y)+uSole*2.);
}`;

/** Gli animali piatti: triangoli già piegati dallo scheletro. Stessa luce delle altre figure. */
export const MESH_VS = `${VERTICE}
layout(location=0) in vec4 iA; // x y dx quota
layout(location=1) in vec4 iB; // u v foglio emissione
layout(location=2) in vec4 iC; // rgba
void main(){
  posa(vec3(iA.xy,0.),iA.zw,1.6);
  vUv=iB.xy; vTint=iC; vH=iA.w; vKind=0.; vEmis=iB.w; vSheet=iB.z;
  vNeve=neveA(texture(uPelo,iA.xy/uMondo).r/330.);
  vSole=soleSu(vec3(iA.x,texture(uPelo,iA.xy/uMondo).r+1.5,iA.y)+uSole*2.);
}`;

export const SPRITE_FS = `${COMUNE}
in vec2 vUv; in vec4 vTint; in vec3 vP; in float vH; in float vNeve; in float vSole; flat in float vKind; flat in float vEmis; flat in float vSheet; out vec4 o;
uniform sampler2D uAtlas,uAtlas2,uAtlas3; uniform float uPieno;
${LUCE_VIVI}
void main(){
  vec2 gx=dFdx(vUv), gy=dFdy(vUv);
  vec4 t=vSheet>1.5?textureGrad(uAtlas3,vUv,gx,gy):vSheet>.5?textureGrad(uAtlas2,vUv,gx,gy):textureGrad(uAtlas,vUv,gx,gy);
  float a=t.a*vTint.a;
  // Chi ha radici sfuma nella terra, con un bordo irregolare.
  if(vKind>.5&&vKind<1.5) a*=smoothstep(0.,.55,vH-.25*sin(vP.x*9.)*sin(vP.z*7.+vUv.x*160.));
  if(a<.004||(uPieno>.5&&a<.12)) discard;
  vec3 c=t.rgb/max(t.a,.01)*vTint.rgb;
  if(vKind<1.5&&vEmis<.01) c=mix(c,vec3(.95,.97,1.),vNeve*.68*smoothstep(.4,2.6,vH));
  // D'autunno steli e canne ingialliscono, d'inverno sono paglia.
  if(vKind>.5&&vKind<1.5) c=mix(c,dot(c,vec3(.45,.45,.2))*vec3(1.5,1.22,.74),clamp(uStagione.z*.5+uStagione.w*.85,0.,.85));
  c=pigmento(c);
  vec3 l=c;
  if(vKind<1.5){
    vec3 v=normalize(vP-uOcchio);
    float contro=pow(max(dot(v,uSole),0.),3.);
    l=c*(uSoleC*(.34+.34*max(uSole.y,.25)+contro*.5)*vSole+mix(uTerraC,uVolta,.72)*1.12);
    l=mix(l,c*1.15,vEmis);
    l=aria(l,vP);
  }else if(vKind>2.5) l=c*(uSoleC*.4+uVolta);
  else l=c*2.4;
  // Le figure piene si scontornano da sé, quelle velate si sommano al fondo.
  o=uPieno>.5?vec4(l,smoothstep(.12,.72,a)):vec4(l*a,a);
  if(vKind>1.5&&vKind<2.5) o.a=0.;
}`;

/** Vertice comune per la pelliccia: vedi pelliccia.ts. */
export const TESTA_300 = COMUNE;
