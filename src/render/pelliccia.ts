import { MATERIE, materia, type Beast, type Kind } from '../sim/species.ts';
import { CARCASSE, ventre } from './carcasse.ts';
import { ALTRI, forma, haForma } from './forme3d.ts';
import { OSSA, PASSO_V, type Modello } from './pelle3d.ts';
import { SPECIE, lunghezza } from './specie3d.ts';
import { LUCE_VERTICI, LUCE_VIVI, TESTA_300 } from './shaders.ts';

/** La pelliccia: la pelle, poi tanti gusci sempre più larghi dove restano solo i peli. */

/** Tutti i corpi che la fucina prepara: prima i mammiferi, i più grandi sullo schermo. */
const TUTTI = [...Object.keys(SPECIE), ...ALTRI] as Kind[];
const NOISE = `
float h3(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1+7.)*.3+n3(p*4.3+3.)*.15;}`;

const VS = `${TESTA_300}layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec2 aF;layout(location=4)in vec3 aT;layout(location=5)in vec4 aI;layout(location=6)in vec4 aW;
uniform vec4 uB[${OSSA * 3}];uniform vec3 uAt;uniform float uUnit,uShell,uBlink,uAvanti,uSopra;uniform vec2 uGira;uniform mat4 uPV;uniform vec3 uVerso;uniform float uApre,uSpecchio;uniform vec4 uPiano;
${LUCE_VERTICI}
out vec3 vR,vN,vC,vT,vP;out vec2 vF;out float vSnow,vZ;
void main(){vec4 r0=vec4(0),r1=vec4(0),r2=vec4(0);
 for(int i=0;i<4;i++){int k=int(aI[i])*3;r0+=uB[k]*aW[i];r1+=uB[k+1]*aW[i];r2+=uB[k+2]*aW[i];}
 vec3 q=aP;if(aF.y>.5&&aF.y<1.5)q-=aN*aF.x*uBlink;
 if(aF.y>3.2&&aF.y<3.4)q-=aN*aF.x*smoothstep(.05,.8,uApre);
 vec4 p4=vec4(q,1);vec3 p=vec3(dot(r0,p4),dot(r1,p4),dot(r2,p4));
 vN=normalize(vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN)));vT=vec3(dot(r0.xyz,aT),dot(r1.xyz,aT),dot(r2.xyz,aT));
 vR=aP;vC=aC;vF=aF;
 if(aF.y>3.5)vT=aT;
 if(uShell>0.&&aF.y<.5){float l=aF.x*(1.+1.7*uSpecchio*smoothstep(-.42,-.46,aP.x)*smoothstep(.6,.76,aC.b)),h=uShell;p+=vN*l*h*(1.-.5*h)*.9+vT*l*h*(.35+.85*h)+vec3(0,0,-1)*l*h*h*.2;}
 // Le ossa rimaste sole si abbattono sul terreno.
 p-=uPiano.xyz*dot(p,uPiano.xyz)*uPiano.w;
 mat2 g=mat2(uGira.x,uGira.y,-uGira.y,uGira.x);p.xy=g*p.xy;vN.xy=g*vN.xy;if(aF.y<3.5)vT.xy=g*vT.xy;
 vZ=p.z*uUnit;vP=vec3(uAt.x+p.x*uUnit,uAt.z+vZ,uAt.y-p.y*uUnit);
 gl_Position=uPV*vec4(vP,1.);
 // Nelle lenti sta davanti a tutto; altrove si fa largo quanto basta tra i fili d'erba.
 vec3 q2=uSopra>.5?uOcchio+(vP-uOcchio)*uAvanti:vP-uVerso*uAvanti;vec4 d=uPV*vec4(q2,1.);
 gl_Position.z=d.z/max(d.w,.01)*gl_Position.w;
 vSnow=neveA(uAt.z/330.);}`;

const FS = `${TESTA_300}
in vec3 vR,vN,vC,vT,vP;in vec2 vF;in float vSnow,vZ;out vec4 o;
uniform vec3 uL,uTint,E;uniform vec3 uVela;uniform float uShell,uDet,uPx,uAlpha,uEmis,uStripe,uFerite,uLustro,uSquame,uAcqua,uInSole,uApre,uLunga,uFilo;uniform vec4 uBuco;${LUCE_VIVI}${NOISE}
vec3 day(vec3 c,vec3 n){
 c=mix(c,vec3(.95,.97,1.),vSnow*.3*smoothstep(.35,.95,n.z)*step(uEmis,.3));
 // Sott'acqua i colori si spengono nel verde.
 float giu=uFilo-vP.y;
 c=mix(c,vec3(.19,.30,.25)*(.6+.4*dot(c,vec3(.4))),max(uAcqua,smoothstep(-.05,.45,giu)*.85));
 // Dove il corpo esce dall'acqua il pelo è bagnato, e intorno c'è un filo di schiuma.
 c*=1.-.3*smoothstep(-.9,-.1,giu);c=mix(c,vec3(.86,.92,.94),smoothstep(.13,.03,abs(giu+.03))*.6);
 // I disegni hanno già il loro chiaroscuro: qui prendono il colore della luce, dal sole e dal cielo.
 c=pigmento(c);float d=dot(n,uL);
 vec3 l=c*(uSoleC*(.30+.62*smoothstep(-.35,.8,d))*uInSole+mix(uTerraC,uVolta,n.z*.4+.6)*1.12);
 l+=c*uSoleC*pow(1.-max(dot(n,E),0.),3.)*max(dot(-E,uL),0.)*uInSole*.8;
 if(uEmis>.3)return mix(l,c*1.15,uEmis);
 // Di notte l'occhio si abitua: chi è vivo si stacca dal buio, con un filo di luna sul bordo.
 return aria(l+(c*vec3(.72,.88,1.12)+vec3(.05,.07,.11)*pow(1.-max(dot(n,E),0.),2.5))*uEmis,vP);}
void main(){
 // Sotto il pelo dell'acqua il corpo svanisce in poco spazio.
 if(uFilo-vP.y>hash(gl_FragCoord.xy*.917)*.9)discard;
 if(uAlpha<.99&&hash(gl_FragCoord.xy*.731)>uAlpha)discard;
 vec3 n=normalize(vN);float orlo=0.,dentro=0.;
 if(uApre>0.){
  // La pelle si apre dal ventre verso fuori, con un bordo irregolare: testa, dorso e zampe restano per ultimi.
  if(vF.y<3.5&&(vF.y<2.5||vF.y>3.05)){vec3 q=(vR-uBuco.xyz)*uLunga;q.xz=clamp(q.xz,vec2(-.5,-9.),vec2(9.,.3));q*=vec3(1.,1.7,q.z>0.?2.1:1.35);float e=length(q)+(fb(vR*uLunga*11.)-.5)*.24-uBuco.w;
   if(vF.y>3.05){if(e>.09&&uApre<.97)discard;}else if(e<0.)discard;else orlo=smoothstep(.055,0.,e);if(vF.y<.5&&!gl_FrontFacing){dentro=1.;n=-n;}}
  // Le penne cadono una alla volta; qualcuna resta attaccata all'osso.
  if(vF.y>3.5){if(hash(vec2(floor(vT.x)*7.3,vR.y>0.?3.1:9.7))<smoothstep(.35,1.,uApre)*.8)discard;}
  else if(vF.y>3.2&&fb(vR*uLunga*17.)<smoothstep(.55,.98,uApre)*.95)discard;
 }
 if(vF.y>.5&&vF.y<2.5){if(uShell>0.)discard;float s=max(dot(n,normalize(uL+E)),0.);
  o=vec4(vF.y<1.5?day(vC,n)+(uSoleC*.3*uInSole+uVolta*.5)*(vec3(.85)*(vF.y>1.3?0.:vF.y>1.1?smoothstep(.978,.988,s):smoothstep(.93,.965,s))+vec3(.25,.17,.1)*max(-n.z*.5+.3,0.)*.6):day(vC+vec3(.4)*pow(s,18.),n),1);return;}
 if(vF.y>3.5){
  // Penne, membrane, elitre: due facce, sempre rivolte a chi guarda.
  if(uShell>0.)discard;bool sotto=dot(n,E)<0.;if(sotto)n=-n;
  float q=fract(vT.x),lato=abs(q-.5)*2.,fw=fwidth(vT.x);vec3 c=vC*uVela;float al=1.;
  if(vF.y<4.5){
   // Ogni penna ha la punta tonda; le remiganti dei grandi veleggiatori sono staccate come dita.
   float punta=1.-.07*lato*lato-vF.x*.05;if(vT.y>punta||(vF.x>.01&&vT.y>.5&&lato>1.-vF.x*.55*smoothstep(.5,.85,vT.y)))discard;
   float solco=mix(smoothstep(1.,.72,lato),1.,smoothstep(.2,.6,fw));
   float barbe=.5+.5*sin(vT.y*90.-lato*9.);barbe=mix(barbe,.5,smoothstep(.15,.5,fw*3.));
   c*=mix(.70,1.04,solco)*(.95+.1*barbe)*(1.-.18*smoothstep(punta-.14,punta,vT.y));
  }else{
   float vena=mix(smoothstep(.80,.97,lato),.2,smoothstep(.25,.7,fw));
   if(vF.y<5.5){float t2=abs(fract(vT.y*(5.+vT.x*.3))-.5)*2.;vena=max(vena,.6*smoothstep(.88,.98,t2)*(1.-smoothstep(.2,.6,fw*2.)));c*=1.-.55*vena;al=min(1.,vF.x*(.72+.7*vena));}
   else c*=1.-.28*vena*step(.001,fw);
  }
  float d=clamp(dot(n,uL)*.5+.5,0.,1.);if(sotto)c*=.86;
  vec3 r=c*mix(vec3(.55,.57,.62),vec3(1.16,1.10,1.),d);float s=pow(max(dot(n,normalize(uL+E)),0.),30.);
  r+=s*(vF.y>4.5?.12+.35*uLustro:.05)*vec3(1.,.97,.9);
  o=vec4(day(r,n)*al,al);return;}
 float h=uShell,a=1.;vec3 p=vR*uDet;
 float folto=smoothstep(.010,.026,vF.x/uPx);float ciocca=fb(p*.42),filo=n3(p*3.1+3.);
 if(h>0.){if(vF.y>2.5||vF.x<.0035*uPx)discard;float d=filo*.86+ciocca*.2;float y=h*mix(.42,.72,folto);a=smoothstep(y+.02,y+.26,d);if(a<.06)discard;}
 vec3 T=normalize(vT+n*.45+vec3(0,0,-.12)),H=normalize(uL+E);
 float dl=dot(n,uL),wr=clamp(dl*.62+.42,0.,1.),th=dot(T,H),sp=pow(max(1.-th*th,0.),22.)*smoothstep(-.1,.5,dl);
 float ao=mix(mix(.93,.70,folto),1.05,h);if(vF.x<.0035*uPx||vF.y>2.5)ao=.95;
 vec3 base=vC;
 // I cinghialetti nascono a strisce.
 if(uStripe>0.){float b=sin(vR.z*62.+sin(vR.x*7.)*.5);base=mix(base,mix(vec3(.34,.23,.15),vec3(.80,.64,.42),smoothstep(.0,.5,b)),uStripe*smoothstep(.62,.5,vR.x)*smoothstep(.36,.46,vR.z));}
 if(vF.y<.5)base*=uTint;
 // Dove i denti hanno preso il pelo è scuro e bagnato: qualche macchia sui fianchi, la groppa e la gola.
 if(uFerite>0.&&vF.y<.5){float s=fb(vR*uLunga*8.+vec3(3.,sign(vR.y)*5.,1.));float f=smoothstep(.71-.13*uFerite,.80-.09*uFerite,s)*smoothstep(0.,.25,uFerite);
  base=mix(base,vec3(.15,.072,.06)*(.7+.6*filo),f*.74);}
 if(uApre>0.){base=mix(base,mix(vec3(.30,.13,.10),vec3(.34,.24,.17),uApre),max(orlo*.8,dentro));if(vF.y>3.2)base=mix(base,vec3(.25,.15,.11),uApre*.7);}
 // Squame: file sfalsate, ognuna col suo bordo.
 if(uSquame>0.&&vF.y<3.5){vec2 g=vec2(vR.x,atan(vR.y,vR.z*1.4+.02)*.09)*uDet*vec2(1.5,2.2)*.55/max(uSquame*.6,.4);g.y+=.5*mod(floor(g.x),2.);vec2 e=fract(g)-.5;
  float k=smoothstep(.1,.5,length(e+vec2(.18,0.)));k=mix(k,.45,smoothstep(.3,.9,fwidth(g.x)));base*=mix(1.1,.80,k);}
 vec3 c=base*mix(.92,1.08,ciocca)*(.93+.14*filo);
 vec3 luce=mix(vec3(.46,.47,.51),vec3(1.20,1.12,1.),wr);luce*=.80+.20*(n.z*.5+.5);
 c=c*luce*ao+sp*vec3(.30,.25,.18)*h*(.35+base)*.8;
 if(uLustro>0.){float s=max(dot(n,H),0.);c+=uLustro*(.42*pow(s,60.)+.13*pow(s,9.))*vec3(1.,.98,.93)*smoothstep(.02,.006,vF.x/uPx)*(1.-h);}
 float rim=pow(1.-max(dot(n,E),0.),3.);c+=base*rim*vec3(.5,.46,.36)*smoothstep(-.3,.6,n.z)*h;
 // Vicino a terra l'erba toglie luce.
 c*=.82+.18*smoothstep(0.,1.6,vZ);
 o=vec4(day(c,n)*a,a);}`;

export interface Manto {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  /** Unità di mondo per metro. */
  unit: number;
  bones: Float32Array;
  tint: [number, number, number];
  alpha: number;
  /** Palpebre chiuse, 0..1. */
  lid: number;
  /** Il pelo bianco della groppa aperto a ventaglio, 0..1: solo il capriolo. */
  specchio?: number;
  /** Con palchi, corna o zanne. */
  horns: boolean;
  stripe: number;
  /** Morsi e zannate che si vedono sul pelo, 0..1. */
  ferite?: number;
  /** Nelle lenti e in quota: davanti a tutto. */
  above: boolean;
  /** Il corpo di chi presta gli occhi: sta a un palmo dalla telecamera e non va avvicinato. */
  mio?: boolean;
  glow: number;
  /** Colore delle ali e delle pinne, se non è quello del corpo. */
  vela?: [number, number, number];
  /** Quanto è immerso, 0..1. */
  acqua?: number;
  /** Quota del pelo dell'acqua, per chi guada o nuota con la schiena fuori. */
  pelo?: number;
  /** Pixel per unità di mondo, lì dove sta. */
  px: number;
  /** Quanto prende il sole, 0..1. */
  sole: number;
  /** Di quanto ruotarlo in pianta: nelle lenti si gira con chi guarda. */
  gira: number;
  /** Una carcassa: quanto è consumata, da che lato è il cielo, e quanto le ossa si sono abbattute sul piano del terreno. */
  resti?: { apre: number; lato: number; piano: [number, number, number, number] };
}
interface Pezzo {
  vao: WebGLVertexArrayObject;
  tutto: number;
  nudo: number;
}
/** Quanto basta per la sagoma di un corpo vista dal sole. */
const FS_OMBRA = `${TESTA_300}in vec3 vR,vN,vC,vT,vP;in vec2 vF;in float vSnow,vZ;out vec4 o;void main(){o=vec4(gl_FragCoord.z);}`;

/** Un programma e i nomi di ciò che gli si passa. */
export interface Programma {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

const FERMO: [number, number, number, number] = [0, 0, 1, 0];
/** Raggio dell'apertura, in lunghezze del corpo: prima ventre e torace, solo alla fine testa e piedi. */
const apertura = (a: number): number => (a < 0.75 ? 0.02 + a * 0.76 : 0.59 + (a - 0.75) * 4.4);

export class Pelliccia {
  private pieno: Programma;
  private ombra: Programma;
  private vicini = new Map<Kind, Pezzo>();
  private lontani = new Map<Kind, Pezzo>();
  /** Ossa e carne, fitte e rade. */
  private resti = new Map<string, Pezzo>();
  private distanza = 100;
  /** Quanti corpi e quanti gusci nell'ultimo fotogramma: serve a misurare. */
  conta = { corpi: 0, gusci: 0 };

  constructor(private gl: WebGL2RenderingContext, make: (vs: string, fs: string) => Programma, private illumina: (p: Programma) => void) {
    this.pieno = make(VS, FS);
    this.ombra = make(VS, FS_OMBRA);
    try {
      const fucina = new Worker(new URL('./fucina.ts', import.meta.url), { type: 'module' });
      let mancano = (TUTTI.length + 1 + MATERIE.length + CARCASSE.length) * 2;
      fucina.onmessage = (e: MessageEvent<Modello>) => {
        this.carica(e.data);
        if (!--mancano) fucina.terminate();
      };
      fucina.postMessage(TUTTI);
    } catch {
      // Senza thread restano le figure piatte.
    }
  }

  /** Vero se il corpo di questa specie è pronto. */
  pronta(kind: Kind): boolean {
    return this.lontani.has(kind);
  }
  private carica(m: Modello): void {
    const gl = this.gl;
    const s = m.pelle;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, s.vertici, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.indici, gl.STATIC_DRAW);
    let o = 0;
    [3, 3, 3, 2, 3, 4, 4].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, PASSO_V * 4, o * 4);
      o += n;
    });
    gl.bindVertexArray(null);
    const pezzo = { vao, tutto: s.indici.length, nudo: s.nudo };
    if (m.resti) this.resti.set(m.kind + (m.fine ? '+' : ''), pezzo);
    else (m.fine ? this.vicini : this.lontani).set(m.kind, pezzo);
  }

  private stendi(u: Programma['u'], m: Manto): void {
    this.gl.uniform1f(u.uApre, m.resti?.apre ?? 0);
    this.gl.uniform4f(u.uPiano, ...(m.resti?.piano ?? FERMO));
  }

  /** Ciò che vale per tutto il fotogramma. `occhio` è il verso da cui si guarda, con y a nord e z in alto. */
  prepara(pv: Float32List, occhio: [number, number, number], sole: [number, number, number], distanza: number): void {
    const { gl } = this;
    const { p, u } = this.pieno;
    this.distanza = distanza;
    this.conta = { corpi: 0, gusci: 0 };
    gl.useProgram(p);
    this.illumina(this.pieno);
    gl.uniformMatrix4fv(u.uPV, false, pv);
    gl.uniform3f(u.uVerso, -occhio[0], -occhio[2], occhio[1]);
    gl.uniform3f(u.E, ...occhio);
    gl.uniform3f(u.uL, ...sole);
  }

  /** La sagoma nella mappa delle ombre: solo la pelle, senza peli. */
  ombreggia(pv: Float32List, corpi: Manto[]): void {
    const { gl } = this;
    const { p, u } = this.ombra;
    gl.useProgram(p);
    this.illumina(this.ombra);
    gl.uniformMatrix4fv(u.uPV, false, pv);
    gl.uniform3f(u.uVerso, 0, 0, 0);
    gl.uniform1f(u.uAvanti, 0);
    gl.uniform1f(u.uSopra, 0);
    gl.uniform2f(u.uGira, 1, 0);
    gl.uniform1f(u.uShell, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    for (const m of corpi) {
      const spolpato = (m.resti?.apre ?? 0) > 0.6 ? this.resti.get(m.kind) : undefined;
      const pezzo = spolpato ?? this.lontani.get(m.kind);
      if (!pezzo || m.above || (m.acqua ?? 0) > 0 || m.alpha < 0.5 || m.unit * m.px < 26) continue;
      gl.bindVertexArray(pezzo.vao);
      gl.uniform4fv(u['uB[0]'], m.bones);
      gl.uniform3f(u.uAt, m.x, m.y, m.z);
      gl.uniform1f(u.uUnit, m.unit);
      gl.uniform1f(u.uBlink, 0);
      this.stendi(u, m);
      gl.drawElements(gl.TRIANGLES, (spolpato ? m.resti!.apre < 0.9 : m.horns) ? pezzo.tutto : pezzo.nudo, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }

  disegna(m: Manto): void {
    const { gl } = this;
    const { p, u } = this.pieno;
    const altro = haForma(m.kind) ? forma(m.kind) : null;
    // Un pezzo di carne: niente pelo, solo un velo di umido.
    const carico = materia(m.kind);
    const carne = (m.kind as string) === 'carne' || carico;
    const len = altro ? 1 : carne ? 0.42 : lunghezza(SPECIE[m.kind as keyof typeof SPECIE]!);
    // Pixel per metro del modello: decide quanto dettaglio serve.
    const ppm = m.unit * m.px;
    const px = ppm * len;
    const pezzo = (px > 110 && this.vicini.get(m.kind)) || this.lontani.get(m.kind);
    if (!pezzo) return;
    const pelo = ppm * len * 0.027;
    // Chi ha squame o corazza non ha bisogno di gusci; le piume sono più corte del pelo.
    const n = carne || (altro && altro.pelo === 0) ? 0 : Math.min(altro ? 9 : 16, Math.max(3, Math.ceil(pelo * 1.5)));
    const scala = len / 1.2;
    // Peli più fini di un pixel sfarfallerebbero: da lontano si infittiscono a scatti.
    const fino = 50 / len;
    const det = fino * Math.pow(2, Math.min(0, Math.floor(Math.log2(ppm / 3.2 / fino))));
    gl.useProgram(p);
    gl.bindVertexArray(pezzo.vao);
    gl.uniform4fv(u['uB[0]'], m.bones);
    gl.uniform3f(u.uAt, m.x, m.y, m.z);
    gl.uniform1f(u.uBlink, m.lid);
    gl.uniform3f(u.uTint, ...m.tint);
    gl.uniform3f(u.uVela, ...(m.vela ?? m.tint));
    gl.uniform1f(u.uLustro, altro?.lustro ?? (carne && !carico ? 0.4 : 0));
    gl.uniform1f(u.uSquame, altro?.squame ?? 0);
    gl.uniform1f(u.uAcqua, m.acqua ?? 0);
    gl.uniform1f(u.uFilo, m.pelo ?? -1e4);
    gl.uniform1f(u.uAlpha, m.alpha);
    gl.uniform1f(u.uEmis, m.glow);
    gl.uniform1f(u.uStripe, m.stripe);
    gl.uniform1f(u.uSpecchio, m.specchio ?? 0);
    gl.uniform1f(u.uFerite, m.ferite ?? 0);
    gl.uniform1f(u.uLunga, 1 / len);
    gl.uniform1f(u.uSopra, m.above ? 1 : 0);
    gl.uniform1f(u.uAvanti, m.mio ? 0 : m.above ? 0.09 : (m.acqua ?? 0) > 0 ? 2.5 : Math.min(1.4, 0.35 + this.distanza * 0.004) + (m.resti ? 1.1 : 0));
    gl.uniform1f(u.uInSole, m.sole);
    gl.uniform2f(u.uGira, Math.cos(m.gira), -Math.sin(m.gira));
    gl.uniform1f(u.uUnit, m.unit);
    gl.uniform1f(u.uDet, det);
    gl.uniform1f(u.uPx, scala);
    gl.uniform1f(u.uShell, 0);
    this.stendi(u, m);
    const sotto = m.resti && m.resti.apre > 0 ? ((px > 110 && this.resti.get(`${m.kind}+`)) || this.resti.get(m.kind)) : undefined;
    // Finché ossa e carne non sono pronte la pelle resta intera.
    const apre = sotto ? m.resti!.apre : 0;
    gl.uniform1f(u.uApre, apre);
    if (sotto) {
      const [vx, vy, vz] = ventre(m.kind as Beast);
      gl.uniform4f(u.uBuco, vx, vy * m.resti!.lato, vz, apertura(apre));
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const quanti = m.horns ? pezzo.tutto : pezzo.nudo;
    // Sparita la pelle restano corna, becchi e unghie, che nel modello stanno in fondo.
    const spoglio = apre > 0.97;
    const da = spoglio ? pezzo.nudo : 0;
    if (quanti > da) gl.drawElements(gl.TRIANGLES, quanti - da, gl.UNSIGNED_INT, da * 4);
    gl.enable(gl.CULL_FACE);
    if (!spoglio) for (let i = 1; i <= n; i++) {
      gl.uniform1f(u.uShell, i / n);
      gl.drawElements(gl.TRIANGLES, pezzo.nudo, gl.UNSIGNED_INT, 0);
    }
    gl.disable(gl.CULL_FACE);
    if (sotto) {
      gl.bindVertexArray(sotto.vao);
      gl.uniform1f(u.uShell, 0);
      gl.uniform1f(u.uLustro, 0);
      gl.uniform1f(u.uSquame, 0);
      gl.drawElements(gl.TRIANGLES, spoglio ? sotto.nudo : sotto.tutto, gl.UNSIGNED_INT, 0);
    }
    this.conta.corpi++;
    this.conta.gusci += n;
  }
}
