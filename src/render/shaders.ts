/** Quanto è "schiacciato" il terreno: vista obliqua, come un diorama. */
export const PERSP = 0.62;

export const COMMON = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
`;

/** La neve dipende dalla quota: il limite sale e scende con le stagioni. */
export const SNOW = `
uniform float uSnows[9];
float snowOn(float h){ float b=clamp(h,0.,1.)*8.; int i=int(min(b,7.)); return mix(uSnows[i],uSnows[i+1],b-float(i)); }
`;

export const LIGHT = `
uniform vec3 uLight; uniform float uTime; uniform float uClouds;
vec3 lit(vec3 c, vec2 w){
  float cl=smoothstep(.42,.68,fbm(w*.022+vec2(uTime*.018,uTime*.007)));
  return c*uLight*(1.-cl*uClouds);
}
`;

export const GROUND_VS = `#version 300 es
in vec2 aPos; out vec2 vWorld;
uniform vec2 uCam; uniform vec2 uHalf;
void main(){ vWorld=uCam+vec2(aPos.x,-aPos.y)*uHalf; gl_Position=vec4(aPos,0,1); }`;

export const GROUND_FS = `#version 300 es
precision highp float;
in vec2 vWorld; out vec4 o;
uniform sampler2D uField; uniform vec2 uSize; uniform sampler2D uTerra; uniform vec4 uSeason;
uniform vec3 uSky; uniform float uNight; uniform sampler2D uAcqua; uniform sampler2D uSuolo; uniform float uLevels[8]; uniform float uBrims[3]; uniform float uAlgae[8];
uniform sampler2D uLand; uniform int uLayer;
${COMMON}${LIGHT}${SNOW}
void main(){
  vec2 w=vWorld;
  float grain=noise(w*7.)*.5+noise(w*17.)*.5;
  vec3 paper=vec3(.945,.912,.835)*(.965+.05*grain)-.02*noise(w*1.3);
  vec4 f=texture(uField,w/uSize);
  vec4 q=texture(uTerra,w/uSize); // quota, luce sul rilievo, aridità, roccia
  float n=fbm(w*.09), n2=fbm(w*.26+40.);
  float snow=snowOn(q.r+(n-.5)*.09*smoothstep(.1,.3,q.r));
  float wet=f.r, soil=f.g;
  float bed=f.b*2.+(n2-.5)*.10, d;
  vec4 wa=texture(uAcqua,w/uSize); // sponda, corrente, calcare
  vec4 wb=texture(uSuolo,w/uSize); // specchio d'acqua, corso, dolina, lago temporaneo
  float lev=max(uLevels[int(wb.r*8.+.5)],.02);
  d=bed/lev;
  // Prato: velature sovrapposte, dall'ocra secco al verde umido
  vec3 dry=vec3(.80,.70,.44), mid=vec3(.56,.64,.33), lush=vec3(.33,.49,.27);
  float g=clamp(wet*.95+soil*.35+(n-.5)*.7-.12,0.,1.);
  vec3 meadow=mix(mix(dry,mid,smoothstep(.1,.5,g)),lush,smoothstep(.45,.95,g));
  meadow=mix(meadow,vec3(.74,.53,.27),uSeason.z*.58);
  meadow=mix(meadow,vec3(.66,.62,.52),uSeason.w*.55);
  meadow=mix(meadow,vec3(.63,.63,.37),smoothstep(.36,.58,q.r)*.55);
  float far=smoothstep(.45,.12,fwidth(w.x));
  // Terra arida: ocra e terracotta, crepata dove è più secca
  vec3 sand=mix(vec3(.87,.73,.50),vec3(.78,.54,.36),smoothstep(.35,.7,n));
  sand*=1.-.2*far*smoothstep(.035,.0,abs(noise(w*1.1+9.)-.5))*smoothstep(.52,.62,n2)*smoothstep(.5,.2,wet);
  meadow=mix(meadow,sand,smoothstep(.1,.8,q.b+(n2-.5)*.35)*(1.-.75*smoothstep(.3,.7,wet)));
  // Altopiano calcareo: erba magra, lastre chiare solcate, doline verdi e umide
  meadow=mix(meadow,vec3(.70,.70,.47)*(.92+.16*n2),wa.a*.5*(1.-wb.b));
  meadow=mix(meadow,vec3(.30,.45,.26),smoothstep(.15,.9,wb.b)*.6);
  // Roccia a strati, con le ombre tratteggiate a china
  float bare0=smoothstep(.34,.6,q.a+(n2-.5)*.55);
  float strata=smoothstep(.12,.0,abs(fract(w.y*.11+n*2.6+w.x*.018)-.5)-.02);
  vec3 stone=mix(vec3(.72,.69,.64),vec3(.53,.52,.53),smoothstep(.3,.7,n2))*(1.-.16*strata);
  float grike=smoothstep(.055,.0,abs(noise(w*vec2(.75,1.1)+n*3.)-.5))+.6*smoothstep(.05,.0,abs(noise(w*1.7+30.)-.5));
  stone=mix(stone,vec3(.87,.86,.81)*(.93+.12*n2)*(1.-.42*min(grike,1.)*max(far,.35)),wa.a);
  meadow=mix(meadow,stone,bare0);
  float pool=abs(fract(n*4.+n2*.6)-.5)*2.;
  meadow*=.93+.10*smoothstep(0.,.35,pool);
  meadow*=.94+.10*grain;
  // Di notte la neve resta chiara, ma non deve accendersi di blu.
  meadow=mix(meadow,vec3(.93,.95,.98)*(.95+.06*grain)*mix(vec3(1.),vec3(.97,.92,.74),uNight),smoothstep(0.,.55,snow*1.5-n2*.7));
  float slope=q.g-.5;
  float hatch=smoothstep(.55,.8,sin((w.x*.8+w.y+n*9.)*2.6)*.5+.5)*smoothstep(.06,.3,-slope)*far;
  meadow*=clamp(1.+slope*1.15,.5,1.35);
  meadow=mix(meadow,vec3(.20,.18,.20),hatch*.30);
  meadow=mix(meadow,vec3(.68,.72,.22),f.a*.75);
  // Sentieri: erba schiacciata, poi terra nuda. Li fa chi passa sempre dalla stessa parte.
  vec4 land=texture(uLand,w/uSize+vec2(n2-.5,n-.5)*.0012);
  meadow=mix(meadow,mix(vec3(.72,.66,.44),vec3(.60,.49,.34),smoothstep(.25,.7,land.r))*(.93+.12*grain),smoothstep(.07,.45,land.r)*.62*(1.-bare0)*(1.-smoothstep(.2,.6,snow)));
  // Dove si bruca troppo l'erba è rasata e giallina.
  meadow=mix(meadow,vec3(.76,.71,.47),smoothstep(.4,.05,land.b)*.35*(1.-bare0)*(1.-snow));
  // Stagno, con le linee di costa delle vecchie incisioni
  float depth=smoothstep(1.,.35,d);
  vec3 water=mix(vec3(.50,.68,.62),vec3(.13,.31,.38),depth);
  // Le alghe tingono l'acqua di verde; dove i pesci le brucano resta limpida.
  water=mix(water,vec3(.34,.47,.20),smoothstep(.3,1.,uAlgae[int(wb.r*8.+.5)])*(.38+.2*n));
  water=mix(water,uSky,.30);
  float rip=noise(vec2(w.x*.9+uTime*.35,w.y*2.4-uTime*.22))*noise(vec2(w.x*1.7-uTime*.25,w.y*3.6+uTime*.3));
  water+=vec3(.34,.35,.30)*smoothstep(.30,.80,rip)*(1.-uNight*.7);
  water-=.05*smoothstep(.3,.1,rip);
  vec3 q3=fract(floor(w*5.).xyx*.1031); q3+=dot(q3,q3.yzx+33.33);
  float star=step(.9965,fract((q3.x+q3.y)*q3.z))*uNight;
  water+=star*(.5+.5*sin(uTime*2.+w.x*9.))*1.6;
  // Sul confine tra due specchi d'acqua il livello salta: la larghezza del tratto si misura sulla forma.
  float px=fwidth(bed)/lev+.003;
  for(int i=0;i<3;i++){ float r=.93-.085*float(i)-.02*float(i*i);
    water=mix(water,vec3(.12,.2,.22),(1.-smoothstep(px,px*2.2,abs(d-r)))*(.32-.09*float(i))); }
  if(snow>.45) water=mix(water,vec3(.80,.87,.90)*(.93+.1*n2),smoothstep(.45,.9,snow)*.85);
  float shore=1.-smoothstep(1.-px,1.+px,d);
  vec3 mud=mix(meadow,vec3(.45,.36,.24),smoothstep(1.13,1.,d)*.55*(1.-snow));
  // Dove l'acqua si è ritirata resta il fango, che asciugando si crepa.
  float bare=smoothstep(1.03,.96,bed)*(1.-snow)*(1.-.72*wb.a);
  float crack=smoothstep(.10,.02,abs(noise(w*1.5)-.5))*.35;
  mud=mix(mud,vec3(.60,.50,.36)*(.88+.18*n2-crack)*mix(1.,.72,smoothstep(1.14,1.,d)),bare);
  vec3 col=mix(mud,water,shore);
  col=mix(col,vec3(.16,.13,.1),(1.-smoothstep(px,px*2.,abs(d-1.)))*.5);
  // Torrenti: ghiaia sul fondo, acqua che corre, schiuma dove il letto è ripido o in piena
  float s=wa.r*16.-6.+(n2-.5)*1.1;
  float brim=uBrims[int(wb.g*2.+.5)], sd=s-brim, ps=min(fwidth(s),.5)+.02;
  if(s<4.){
    float open=smoothstep(.97,1.05,d);
    vec3 gravel=mix(vec3(.66,.61,.52),vec3(.49,.46,.42),smoothstep(.35,.65,noise(w*2.6)))*(.86+.24*noise(w*6.));
    col=mix(col,gravel*(1.-.15*smoothstep(1.,.2,sd)),smoothstep(.9,-.1,s)*(1.-snow)*open);
    vec2 dir=wa.gb*2.-1.;
    float t1=fract(uTime*.55), t2=fract(uTime*.55+.5);
    float run=mix(noise((w-dir*t1*3.4)*vec2(1.5,2.1)),noise((w-dir*t2*3.4+7.)*vec2(1.5,2.1)),abs(t1*2.-1.));
    vec3 rw=mix(vec3(.55,.70,.66),vec3(.20,.42,.47),smoothstep(0.,-2.4,sd));
    rw=mix(rw,vec3(.36,.46,.22),uAlgae[7]*.22);
    rw=mix(rw,uSky,.24)+vec3(.30,.32,.30)*smoothstep(.52,.8,run)*(1.-uNight*.7);
    float foam=smoothstep(.60,.74,run)*clamp(smoothstep(.08,.4,q.r)+max(brim,0.)*.5,0.,.85);
    rw=mix(rw,vec3(.93,.96,.96),foam*(1.-uNight*.5));
    if(snow>.55) rw=mix(rw,vec3(.82,.89,.92)*(.93+.1*n2),smoothstep(.55,1.,snow)*.7);
    col=mix(col,rw,(1.-smoothstep(-ps,ps,sd))*open);
    col=mix(col,vec3(.16,.13,.1),(1.-smoothstep(ps,ps*2.2,abs(sd)))*.42*open);
  }
  // Oltre il margine il prato si scioglie nella carta
  vec2 e=min(w,uSize-w);
  float edge=min(e.x,e.y*1.1)+(n-.5)*13.+(n2-.5)*5.;
  float mask=smoothstep(2.4,4.2,edge);
  float rim=smoothstep(2.4,3.4,edge)*(1.-smoothstep(3.4,7.5,edge));
  col*=1.-rim*.15;
  vec3 stain=mix(paper,meadow,.20*smoothstep(-5.,3.,edge));
  if(uLayer>0&&mask>.5){
    // Le mappe tematiche: tinte piatte a gradini, come in un atlante.
    // Paura, zecche e sentieri si concentrano in pochi posti: la radice fa vedere anche i valori bassi.
    float v=uLayer==1?sqrt(land.g*1.2):uLayer==2?land.b:uLayer==3?sqrt(land.a*1.4):pow(land.r,.4);
    float q=floor(clamp(v,0.,.999)*7.+(noise(w*.5)-.5)*.5)/6.;
    vec3 ramp=uLayer==1?mix(vec3(.97,.90,.72),vec3(.62,.07,.16),q):uLayer==2?mix(vec3(.93,.80,.50),vec3(.10,.42,.18),q):uLayer==3?mix(vec3(.94,.91,.82),vec3(.36,.12,.46),q):mix(vec3(.93,.90,.80),vec3(.35,.18,.08),q);
    col=mix(vec3(dot(col,vec3(.33))),ramp,.72+.22*clamp(q,0.,1.));
  }
  // Le nuvole passano sul prato, non sulla carta.
  // Una mappa si deve leggere anche di notte.
  vec3 seen=uLayer>0?mix(lit(col,w),col,.7):lit(col,w);
  o=vec4(mix(stain*uLight,seen,mask),1);
}`;

export const SPRITE_VS = `#version 300 es
in vec2 aCorner;
layout(location=1) in vec4 iA; // x y z cella
layout(location=2) in vec4 iB; // w h ax ay
layout(location=3) in vec4 iC; // rot sway tipo emissione
layout(location=4) in vec4 iD; // rgba
uniform vec2 uCam; uniform vec2 uScale; uniform float uWind; uniform float uTime; uniform vec2 uShadow; uniform float uIsShadow;
uniform sampler2D uTerra; uniform vec2 uSize;
${SNOW}
out float vSnow; out float vSlope;
out vec2 vUv; out vec4 vTint; out vec2 vWorld; out float vH; flat out float vKind; flat out float vEmis; flat out float vSheet;
const float P=${PERSP};
void main(){
  vec2 l=(aCorner-iB.zw)*iB.xy;
  float s=sin(iC.x), c=cos(iC.x);
  l=vec2(c*l.x-s*l.y, s*l.x+c*l.y);
  float h=iA.z+l.y;
  vec2 w=iA.xy;
  float gust=sin(uTime*.55+w.x*.045-w.y*.03)*.5+.5;
  float sway=(sin(uTime*1.7+w.x*.33+w.y*.21)*.45+sin(uTime*3.1+w.x*.9)*.16+gust*1.2)*uWind;
  float bend=iC.y*sway*pow(max(h,0.),1.45)*.05;
  vec2 p=vec2(w.x+l.x+bend, w.y*P-h+abs(bend)*.18);
  if(uIsShadow>.5) p=vec2(w.x+l.x+bend+h*uShadow.x, w.y*P-h*uShadow.y);
  vec2 q=(p-uCam)*uScale;
  gl_Position=vec4(q.x,-q.y,0,1);
  if(iC.z>2.5) gl_Position=vec4(iA.x+l.x*uScale.x, iA.y+l.y*uScale.y, 0, 1);
  // Da 2000 in su le figure stanno sul secondo foglio, che ha otto caselle per lato.
  vSheet=step(1999.5,iA.w);
  float cell=iA.w-2000.*vSheet, side=16.-8.*vSheet;
  float big=step(999.5,cell), id=cell-1000.*big;
  float col=mod(id,side), row=floor(id/side);
  vec4 tq=textureLod(uTerra,iA.xy/uSize,0.);
  vSnow=snowOn(tq.r); vSlope=tq.g-.5;
  vUv=(vec2(col,row)+vec2(aCorner.x,1.-aCorner.y)*(.972+big*1.)+.014)/side;
  vTint=iD; vWorld=vec2(w.x+l.x,w.y); vH=h; vKind=iC.z; vEmis=iC.w;
}`;

/** Gli animali: triangoli già piegati dallo scheletro. Stessa luce delle altre figure. */
export const MESH_VS = `#version 300 es
layout(location=0) in vec4 iA; // x y dx quota
layout(location=1) in vec4 iB; // u v foglio emissione
layout(location=2) in vec4 iC; // rgba
uniform vec2 uCam; uniform vec2 uScale; uniform sampler2D uTerra; uniform vec2 uSize;
${SNOW}
out float vSnow; out float vSlope;
out vec2 vUv; out vec4 vTint; out vec2 vWorld; out float vH; flat out float vKind; flat out float vEmis; flat out float vSheet;
void main(){
  vec2 q=(vec2(iA.x+iA.z, iA.y*${PERSP}-iA.w)-uCam)*uScale;
  gl_Position=vec4(q.x,-q.y,0,1);
  vec4 tq=textureLod(uTerra,iA.xy/uSize,0.);
  vSnow=snowOn(tq.r); vSlope=tq.g-.5;
  vUv=iB.xy; vTint=iC; vWorld=vec2(iA.x+iA.z,iA.y); vH=iA.w; vKind=0.; vEmis=iB.w; vSheet=iB.z;
}`;

export const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec4 vTint; in vec2 vWorld; in float vH; flat in float vKind; flat in float vEmis; flat in float vSheet; out vec4 o;
uniform sampler2D uAtlas; uniform sampler2D uAtlas2; uniform sampler2D uAtlas3; uniform float uIsShadow; uniform vec4 uSeason; uniform vec3 uGlow; in float vSnow; in float vSlope;
${COMMON}${LIGHT}
void main(){
  vec2 gx=dFdx(vUv), gy=dFdy(vUv);
  vec4 t=vSheet>1.5?textureGrad(uAtlas3,vUv,gx,gy):vSheet>.5?textureGrad(uAtlas2,vUv,gx,gy):textureGrad(uAtlas,vUv,gx,gy);
  if(t.a<.004) discard;
  if(uIsShadow>.5){ o=vec4(.05,.07,.12,1)*t.a*vTint.a*.26; return; }
  vec3 c=t.rgb*vTint.rgb;
  if(vKind>.5&&vKind<1.5){
    c=mix(c,t.rgb*vec3(1.04,.74,.36),uSeason.z*(.5+.45*noise(vWorld*.2)));
    c=mix(c,t.rgb*vec3(.98,.82,.62),uSeason.w*.88);
    c*=mix(.94,1.14,smoothstep(0.,2.2,vH));
    // La base del ciuffo sfuma nel terreno.
    float root=smoothstep(.0,.55,vH); c*=root; t.a*=root;
  }
  // Sugli alberi la neve si posa a chiazze.
  float hold=vKind>.2&&vKind<.4?.7*smoothstep(.40,.66,fbm(vUv*vec2(700.,1500.))):.68;
  if(vKind<1.5&&vEmis<.01) c=mix(c,vec3(.95,.97,1.)*t.a,vSnow*hold*smoothstep(.4,2.6,vH));
  if(vKind<1.5) {
    vec3 l=lit(c,vWorld)*clamp(1.+vSlope*.8,.62,1.2);
    l+=c*uGlow*smoothstep(.8,4.5,vH);
    c=mix(l,c,vEmis);
  }
  o=vec4(c,t.a)*vTint.a;
  if(vKind>1.5&&vKind<2.5) o.a=0.;
}`;

export const QUAD_VS = `#version 300 es
in vec2 aPos; out vec2 vUv; void main(){ vUv=aPos*.5+.5; gl_Position=vec4(aPos,0,1); }`;

export const BLUR_FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform vec2 uDir; uniform float uThreshold;
vec3 s(vec2 u){ vec3 c=texture(uTex,u).rgb; return uThreshold>0.?max(c-uThreshold,0.)/(1.-uThreshold):c; }
void main(){
  vec3 c=s(vUv)*.227;
  c+=(s(vUv+uDir*1.385)+s(vUv-uDir*1.385))*.316;
  c+=(s(vUv+uDir*3.231)+s(vUv-uDir*3.231))*.0703;
  o=vec4(c,1);
}`;

export const POST_FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uTex; uniform sampler2D uBloom; uniform vec2 uPx; uniform float uBloomK; uniform float uTilt;
uniform float uTime; uniform float uFog; uniform vec3 uFogColor; uniform float uRays; uniform vec3 uRayColor; uniform vec2 uCam; uniform vec2 uHalf; uniform float uAspect;
${COMMON}
void main(){
  float band=smoothstep(.22,.55,abs(vUv.y-.48));
  float r=band*uTilt;
  vec3 c=texture(uTex,vUv).rgb;
  if(r>.15){
    vec3 a=c; float k=1.;
    for(int i=0;i<12;i++){ float t=float(i)*2.4; float q=sqrt(float(i+1)/12.)*r;
      a+=texture(uTex,vUv+vec2(cos(t),sin(t))*q*uPx).rgb; k+=1.; }
    c=a/k;
  }
  vec3 b=texture(uBloom,vUv).rgb;
  c+=b*uBloomK;
  vec2 w=uCam+(vUv*2.-1.)*vec2(1.,-1.)*uHalf;
  float fog=fbm(w*.035+vec2(uTime*.05,0.))*.75+fbm(w*.09-vec2(uTime*.03,0.))*.35;
  c=mix(c,uFogColor,clamp(fog*fog*uFog*1.7,0.,.8));
  vec2 v=vUv-.5; v.x*=uAspect;
  float ang=(v.x*.62+v.y*.9)*3.4;
  float ray=smoothstep(.45,.85,noise(vec2(ang*1.6+uTime*.03,uTime*.05)))*.6+smoothstep(.5,.9,noise(vec2(ang*4.+3.,uTime*.08)))*.4;
  c+=uRayColor*ray*uRays*smoothstep(-.9,.9,v.y-v.x*.35);
  c*=1.-.26*smoothstep(.45,1.15,length(v));
  c+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016;
  o=vec4(c,1);
}`;
