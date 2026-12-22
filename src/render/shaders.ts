/** Quanto è "schiacciato" il terreno: vista obliqua, come un diorama. */
export const PERSP = 0.62;

const COMMON = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return s; }
`;

const LIGHT = `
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
uniform sampler2D uField; uniform vec2 uSize; uniform vec4 uSeason; uniform float uSnow; uniform float uRain;
uniform vec3 uSky; uniform float uNight; uniform float uLevel;
${COMMON}${LIGHT}
void main(){
  vec2 w=vWorld;
  float grain=noise(w*7.)*.5+noise(w*17.)*.5;
  vec3 paper=vec3(.945,.912,.835)*(.965+.05*grain)-.02*noise(w*1.3);
  vec4 f=texture(uField,w/uSize);
  float n=fbm(w*.09), n2=fbm(w*.26+40.);
  float wet=f.r, soil=f.g;
  float bed=f.b*2.+(n2-.5)*.10, d=bed/uLevel;
  // Prato: velature sovrapposte, dall'ocra secco al verde umido
  vec3 dry=vec3(.80,.70,.44), mid=vec3(.56,.64,.33), lush=vec3(.33,.49,.27);
  float g=clamp(wet*.95+soil*.35+(n-.5)*.7-.12,0.,1.);
  vec3 meadow=mix(mix(dry,mid,smoothstep(.1,.5,g)),lush,smoothstep(.45,.95,g));
  meadow=mix(meadow,vec3(.74,.53,.27),uSeason.z*.58);
  meadow=mix(meadow,vec3(.66,.62,.52),uSeason.w*.55);
  float pool=abs(fract(n*4.+n2*.6)-.5)*2.;
  meadow*=.93+.10*smoothstep(0.,.35,pool);
  meadow*=.94+.10*grain;
  meadow=mix(meadow,vec3(.93,.95,.98)*(.95+.06*grain),smoothstep(0.,.55,uSnow*1.5-n2*.7));
  meadow=mix(meadow,vec3(.68,.72,.22),f.a*.75);
  // Stagno, con le linee di costa delle vecchie incisioni
  float depth=smoothstep(1.,.35,d);
  vec3 water=mix(vec3(.50,.68,.62),vec3(.13,.31,.38),depth);
  water=mix(water,uSky,.30);
  float rip=noise(vec2(w.x*.9+uTime*.35,w.y*2.4-uTime*.22))*noise(vec2(w.x*1.7-uTime*.25,w.y*3.6+uTime*.3));
  water+=vec3(.34,.35,.30)*smoothstep(.30,.80,rip)*(1.-uNight*.7);
  water-=.05*smoothstep(.3,.1,rip);
  vec3 q3=fract(floor(w*5.).xyx*.1031); q3+=dot(q3,q3.yzx+33.33);
  float star=step(.9965,fract((q3.x+q3.y)*q3.z))*uNight;
  water+=star*(.5+.5*sin(uTime*2.+w.x*9.))*1.6;
  float px=fwidth(d)+.003;
  for(int i=0;i<3;i++){ float r=.93-.085*float(i)-.02*float(i*i);
    water=mix(water,vec3(.12,.2,.22),(1.-smoothstep(px,px*2.2,abs(d-r)))*(.32-.09*float(i))); }
  if(uSnow>.45) water=mix(water,vec3(.80,.87,.90)*(.93+.1*n2),smoothstep(.45,.9,uSnow)*.85);
  float shore=1.-smoothstep(1.-px,1.+px,d);
  vec3 mud=mix(meadow,vec3(.45,.36,.24),smoothstep(1.13,1.,d)*.55*(1.-uSnow));
  // Dove l'acqua si è ritirata resta il fango, che asciugando si crepa.
  float bare=smoothstep(1.03,.96,bed)*(1.-uSnow);
  float crack=smoothstep(.10,.02,abs(noise(w*1.5)-.5))*.35;
  mud=mix(mud,vec3(.60,.50,.36)*(.88+.18*n2-crack)*mix(1.,.72,smoothstep(1.14,1.,d)),bare);
  vec3 col=mix(mud,water,shore);
  col=mix(col,vec3(.16,.13,.1),(1.-smoothstep(px,px*2.,abs(d-1.)))*.5);
  // Oltre il margine il prato si scioglie nella carta
  vec2 e=min(w,uSize-w);
  float edge=min(e.x,e.y*1.1)+(n-.5)*13.+(n2-.5)*5.;
  float mask=smoothstep(2.4,4.2,edge);
  float rim=smoothstep(2.4,3.4,edge)*(1.-smoothstep(3.4,7.5,edge));
  col*=1.-rim*.15;
  vec3 stain=mix(paper,meadow,.20*smoothstep(-5.,3.,edge));
  // Le nuvole passano sul prato, non sulla carta.
  o=vec4(mix(stain*uLight,lit(col,w),mask),1);
}`;

export const SPRITE_VS = `#version 300 es
in vec2 aCorner;
layout(location=1) in vec4 iA; // x y z cella
layout(location=2) in vec4 iB; // w h ax ay
layout(location=3) in vec4 iC; // rot sway tipo emissione
layout(location=4) in vec4 iD; // rgba
uniform vec2 uCam; uniform vec2 uScale; uniform float uWind; uniform float uTime; uniform vec2 uShadow; uniform float uIsShadow;
out vec2 vUv; out vec4 vTint; out vec2 vWorld; out float vH; flat out float vKind; flat out float vEmis;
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
  float big=step(999.5,iA.w), id=iA.w-1000.*big;
  float col=mod(id,16.), row=floor(id/16.);
  vUv=(vec2(col,row)+vec2(aCorner.x,1.-aCorner.y)*(.972+big*1.)+.014)/16.;
  vTint=iD; vWorld=vec2(w.x+l.x,w.y); vH=h; vKind=iC.z; vEmis=iC.w;
}`;

export const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec4 vTint; in vec2 vWorld; in float vH; flat in float vKind; flat in float vEmis; out vec4 o;
uniform sampler2D uAtlas; uniform float uIsShadow; uniform vec4 uSeason; uniform float uSnow; uniform vec3 uGlow;
${COMMON}${LIGHT}
void main(){
  vec4 t=texture(uAtlas,vUv);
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
  if(vKind<1.5&&vEmis<.01) c=mix(c,vec3(.95,.97,1.)*t.a,uSnow*hold*smoothstep(.4,2.6,vH));
  if(vKind<1.5) {
    vec3 l=lit(c,vWorld);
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
