import * as THREE from 'three';
import { CELL, GH, GW, H, W, type World } from '../sim/world.ts';
import { LUCE, NEVE, RUMORE, type Luce } from './luce.ts';
import { ALTO, type Rilievo } from '../sim/rilievo.ts';

/** Terreno, monti lontani, cielo e acqua. */

/** I colori del suolo, uguali per la terra e per l'erba che ci cresce sopra. */
export const SUOLO = `
uniform sampler2D uA,uB;${NEVE}
/** Pennellate lunghe: rumore stirato lungo una direzione. */
float setola(vec2 p,vec2 d,float l){d=normalize(d+1e-4);return noise(vec2(dot(p,d)/l,dot(p,vec2(-d.y,d.x)))+noise(p*.13)*1.5);}
vec3 prato(vec2 w,vec4 a,vec4 b){
 float n=fbm(w*.013),n2=fbm(w*.05+40.),n3=noise(w*.0052+7.);
 float g=clamp(a.r*.8+(n-.5)*1.05+.27,0.,1.);
 vec3 secco=vec3(.60,.46,.15),medio=vec3(.27,.41,.09),umido=vec3(.115,.27,.085);
 vec3 c=mix(mix(secco,medio,smoothstep(.12,.5,g)),umido,smoothstep(.45,.9,g));
 // Macchie di colore, come sulla tavolozza: ocra, oliva, verdazzurro.
 c=mix(c,vec3(.52,.40,.085),smoothstep(.56,.78,n2)*.3);
 c=mix(c,vec3(.12,.30,.20),smoothstep(.55,.8,n3)*.42);
 c=mix(c,vec3(.44,.45,.17),smoothstep(.22,.5,b.a)*.5);
 c=mix(c,mix(vec3(.72,.46,.21),vec3(.60,.27,.13),smoothstep(.35,.65,n)),smoothstep(.15,.8,a.g+(n2-.5)*.35)*.9);
 c=mix(c,vec3(.50,.47,.24),b.b*.45);
 // Nel sottobosco, muschio e foglie morte.
 c=mix(c,mix(vec3(.13,.16,.05),vec3(.24,.14,.055),smoothstep(.4,.65,n2)),smoothstep(.15,.75,a.a)*.72);
 // Le stagioni: verde nuovo, oro, paglia spenta.
 float v=1.-a.g*.7;
 c=mix(c,c*vec3(.86,1.16,.72),uStagione.x*.55*v);
 c=mix(c,mix(vec3(.50,.30,.075),vec3(.40,.17,.045),smoothstep(.45,.7,n2)),uStagione.z*.52*v);
 c=mix(c,vec3(.34,.29,.17),uStagione.w*.5*v);
 return c;}
`;

const VS = `
varying vec3 vP;varying vec3 vN;
#ifdef FUORI
attribute vec3 normale;
#endif
void main(){vP=position;
#ifdef FUORI
vN=normale;
#else
vN=vec3(0.,1.,0.);
#endif
gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;

const FS = `
precision highp float;varying vec3 vP;varying vec3 vN;uniform float uTaglio;uniform sampler2D uCorr,uMappe;uniform float uGonfi[3];uniform int uMappa;
${RUMORE}${LUCE}${SUOLO}
void main(){
 if(vP.y<uTaglio)discard;
 vec2 w=vP.xz,u=w/uMondo;float l=length(vP-uOcchio);
#ifdef FUORI
 vec3 n=normalize(vN);float ombra=1.,ao=.92;vec4 a=vec4(.32,0.,0.,0.),b=vec4(1.,1.,0.,0.);
 float selva=smoothstep(.42,.6,fbm(w*.0022+3.)+.1);
 float rip=1.-n.y;b.a=smoothstep(60.,330.,vP.y)*.6;
 a.a=selva*smoothstep(390.,250.,vP.y+90.*fbm(w*.01));a.b=0.;
#else
 vec4 s=suoloA(vP);vec3 n=normalize(vec3(-s.x,1.,-s.y));float ombra=s.z,ao=s.w;
 vec4 a=texture2D(uA,u),b=texture2D(uB,u);vec4 mp=texture2D(uMappe,u);
#endif
 float vicino=smoothstep(900.,120.,l);
 // Grana del terreno: abbastanza grossa da reggere la pennellata.
 float e=mix(3.5,1.2,vicino);float r0=fbm(w/e/6.),rx=fbm((w+vec2(e,0.))/e/6.),rz=fbm((w+vec2(0.,e))/e/6.);
 float ripido=length(n.xz)/max(n.y,.05);
 vec3 c=prato(w,a,b);
#ifndef FUORI
 // Sentieri: erba schiacciata, poi terra nuda. Dove si bruca troppo l'erba è rasa e giallina.
 c=mix(c,mix(vec3(.42,.35,.17),vec3(.33,.225,.12),smoothstep(.25,.7,mp.r)),smoothstep(.07,.45,mp.r+(r0-.5)*.1)*.72);
 c=mix(c,vec3(.50,.43,.17),smoothstep(.4,.05,mp.b)*.4);
 c=mix(c,vec3(.52,.58,.05),texture2D(uCorr,u).a*.8);
#endif
 vec2 giu=normalize(n.xz+1e-4);
 // Roccia: strati, facce calde al sole e lilla in ombra.
 float vena=fbm(w*.035+vP.y*vec2(.05,.028)+fbm(w*.02)*1.4);
 float col=fbm(w*.13+vP.y*vec2(.09,.13));
 vec3 pietra=mix(vec3(.35,.34,.35),vec3(.57,.54,.50),smoothstep(.3,.7,vena));
 pietra=mix(pietra,vec3(.36,.33,.42),smoothstep(.45,.75,col)*.6);pietra=mix(pietra,vec3(.60,.50,.40),smoothstep(.62,.8,fbm(w*.03+9.))*.4);
 float quotaR=smoothstep(170.,330.,vP.y);
 float roccia=smoothstep(.72,1.15,ripido+(r0-.5)*.9+quotaR*.42);
 roccia=max(roccia,smoothstep(.45,.75,a.b+(r0-.5)*.5));
 roccia=max(roccia,b.b*smoothstep(.52,.66,fbm(w*.06+70.))*.8);
 roccia*=1.-.75*smoothstep(.2,.7,a.a);
 // La pietra si rompe in blocchi: ogni blocco ha il suo grigio, e tra l'uno e l'altro c'è una fessura.
 float sasso=0.;
 if(roccia>.05&&vicino>.02){// In tre dimensioni: su una parete i blocchi non si allungano verso il basso.
  vec3 q=vP*vec3(.085,.12,.10)+(r0-.5)*1.1;vec3 g0=floor(q-.5);float a1=9.,a2=9.,id=0.;
  for(int k=0;k<8;k++){vec3 g=g0+vec3(float(k&1),float((k>>1)&1),float(k>>2));vec2 h2=g.xz+g.y*vec2(7.1,3.7);vec3 p=g+.5+(vec3(hash(h2),hash(h2+17.3),hash(h2+31.7))-.5)*.7-q;float d=dot(p,p);if(d<a1){a2=a1;a1=d;id=hash(h2+5.1);}else if(d<a2)a2=d;}
  sasso=smoothstep(.0,.09,sqrt(a2)-sqrt(a1));// Le fessure si interrompono e si perdono: è roccia spaccata, non un lastricato.
  float rotta=smoothstep(.42,.62,noise(w*.045+vP.y*.06+40.));pietra*=mix(1.,(.86+.26*id)*mix(1.,mix(.72,1.,sasso),rotta),vicino);}
 c=mix(c,pietra,roccia);
 n=normalize(n+vec3(r0-rx,0.,r0-rz)*mix(.55,1.7,roccia));
 // Neve: si posa dove non è troppo ripido, e scivola nei canaloni.
 float cade=neveA(vP.y/${ALTO}.);
 float neve=smoothstep(.12,.62,cade+(fbm(w*.018+21.)-.5)*.55-ripido*.16*(1.-cade*.6));
 neve*=smoothstep(1.95,1.1,ripido+(col-.5)*.8);
 c=mix(c,vec3(.86,.88,.93),neve);
 // Ogni macchia ha una tinta un po' sua, come colore steso a colpi.
 float colpo=setola(w*mix(.12,.5,vicino),vec2(.8,.6),mix(3.,1.1,roccia));
 c*=.80+.40*colpo;c=mix(c,c*vec3(1.16,.98,.78),smoothstep(.55,.8,noise(w*.09+3.))*.5*(1.-neve));
#ifndef FUORI
 float vera=ombraVicina(vP+n*1.2,.0012);
 // Lontano dalle ombre precise, sotto gli alberi è buio comunque.
 ombra*=min(vera,mix(1.,1.-.6*smoothstep(.1,.6,a.a),smoothstep(300.,600.,l)));
 ao*=1.-.38*smoothstep(.1,.7,a.a);
 // Rive: sabbia bagnata, poi il torrente.
 vec4 cr=texture2D(uCorr,u);float gonfio=uGonfi[int(cr.b*2.+.5)];
 float riva=b.r*2.,st=b.g*16.-6.-gonfio;
 float sabbia=smoothstep(1.22,1.02,riva+(r0-.5)*.16)*(1.-roccia);
 c=mix(c,vec3(.46,.36,.23)*(.75+.5*r0),sabbia*.85*(1.-neve*.8));
 float ghiaia=smoothstep(2.6,.6,st+(r0-.5)*2.6);
 c=mix(c,mix(vec3(.35,.32,.29),vec3(.60,.55,.48),noise(w*.9)),ghiaia*.9*(1.-neve*.75));
 float acqua=smoothstep(.5,-.1,st+(r0-.5)*.8)*smoothstep(.98,1.08,riva);
#endif
 vec3 o=illumina(c,n,ombra,ao);
 // La neve in controluce riprende il blu del cielo.
 o+=neve*uVolta*.16*(1.-ombra*.5);
#ifndef FUORI
 if(acqua>0.){
  vec2 d=cr.rg*2.-1.;float t1=fract(uTempo*.5),t2=fract(uTempo*.5+.5);
  float k=mix(noise((w-d*t1*5.)*vec2(.9,1.2)),noise((w-d*t2*5.+7.)*vec2(.9,1.2)),abs(t1*2.-1.));
  vec3 m=normalize(vec3((k-.5)*.35,1.,(noise(w*.8+uTempo)-.5)*.35)),v=normalize(vP-uOcchio),q=reflect(v,m);q.y=abs(q.y);
  float fr=.06+.75*pow(1.-max(dot(-v,m),0.),3.);
  vec3 z=mix(illumina(vec3(.05,.15,.15),m,ombra,1.),cielo(q,0.),fr);
  float sp=smoothstep(.60,.76,k)*(.25+smoothstep(.1,.6,ripido));z+=illumina(vec3(.85),m,ombra,1.)*sp*.7;
  z+=uSoleC*pow(max(dot(q,uSole),0.),90.)*ombra*.8;
  z=mix(z,illumina(vec3(.62,.72,.80),m,ombra,1.),smoothstep(.55,.95,cade)*.75);
  o=mix(o,z,acqua);}
 if(uMappa>0){
  // Le mappe tematiche: tinte piatte a gradini, come in un atlante.
  float v=uMappa==1?sqrt(mp.g*1.2):uMappa==2?mp.b:uMappa==3?sqrt(mp.a*1.4):pow(mp.r,.4);
  float k=floor(clamp(v,0.,.999)*7.+(noise(w*.5)-.5)*.5)/6.;
  vec3 t=uMappa==1?mix(vec3(.90,.76,.42),vec3(.36,.012,.03),k):uMappa==2?mix(vec3(.82,.56,.20),vec3(.015,.16,.035),k):uMappa==3?mix(vec3(.86,.78,.62),vec3(.12,.02,.19),k):mix(vec3(.82,.76,.58),vec3(.12,.035,.01),k);
  float f=dot(o,vec3(.33));o=t*mix(.55,clamp(f*2.2,.5,1.15),.45);}
#endif
 gl_FragColor=vec4(aria(o,vP),.4*roccia*vicino);}`;

const CIELO_VS = 'uniform vec3 uOcchio;varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(uOcchio+position*50.,1.);gl_Position=vec4(p.xy,p.w*.999999,p.w);}';

const ACQUA_FS = `
precision highp float;varying vec3 vP;uniform sampler2D uRifl,uQ,uB;uniform vec2 uSchermo;uniform float uSpecchio,uTaglio,uAlghe;
${RUMORE}${LUCE}${NEVE}
void main(){
 if(uTaglio>-900.)discard;
 vec2 w=vP.xz,u=w/uMondo;float fondo=vP.y-texture2D(uQ,u).r;
 if(fondo<-.35||texture2D(uB,u).r*2.>1.3)discard;float gelo=smoothstep(.4,.85,neveA(vP.y/${ALTO}.));
 vec3 v=normalize(vP-uOcchio);float l=length(vP-uOcchio);
 // Increspature allungate dal vento, più calme lontano.
 float t=uTempo;vec2 q=w*vec2(.10,.32);
 float o1=noise(q+vec2(t*.22,t*.35)),o2=noise(q*2.7+vec2(-t*.3,t*.5)),o3=noise(w*.012+vec2(t*.03,0.));
 float calma=smoothstep(.38,.62,o3);
 vec2 g=(vec2(o1,o2)-.5)*mix(.35,1.,calma);
 vec3 n=normalize(vec3(g.x*.13,1.,g.y*.13+(o1-.5)*.12));
 float fr=.05+.95*pow(1.-max(dot(-v,vec3(0.,1.,0.)),0.),4.);fr=clamp(fr,.12,.93);
 vec3 r=reflect(v,n);r.y=abs(r.y);
 vec3 spec=cielo(r,1.);
 if(uSpecchio>.5){vec2 s=gl_FragCoord.xy/uSchermo;s+=vec2(g.x*.012,g.y*.03+(o1-.5)*.022)*clamp(260./l,.18,1.);spec=texture2D(uRifl,clamp(s,.002,.998)).rgb;}
 float ombra=suoloA(vP).z*ombraVicina(vP,.0012);
 float prof=smoothstep(0.,11.,fondo);
 vec3 corpo=mix(vec3(.21,.27,.17),vec3(.012,.085,.105),prof);corpo=mix(corpo,vec3(.075,.13,.028),smoothstep(.3,1.,uAlghe)*(.35+.35*o3));
 corpo=illumina(corpo,vec3(0.,1.,0.),ombra*.8+.2,1.);
 vec3 c=mix(corpo,spec,fr);
 // Il sole si spezza in scaglie.
 vec3 rs=reflect(v,normalize(vec3(g.x*.5,1.,g.y*.6)));
 c+=uSoleC*pow(max(dot(rs,uSole),0.),240.)*1.6*ombra;
 c+=illumina(vec3(.75,.72,.66),vec3(0.,1.,0.),ombra,1.)*smoothstep(.9,.1,fondo+(o2-.5)*1.1)*.28;
 // D'inverno gela: una lastra opaca, con le crepe.
 if(gelo>0.){float cr=smoothstep(.035,.0,abs(noise(w*.13)-.5))*.5;vec3 g=illumina(mix(vec3(.60,.72,.80),vec3(.84,.88,.92),smoothstep(.35,.7,fbm(w*.05)))-cr*.22,vec3(0.,1.,0.),ombra,1.);c=mix(c,mix(g,spec,fr*.35),gelo*.9);}
 gl_FragColor=vec4(aria(c,vP),.12);}`;

export class Terreno {
  readonly gruppo = new THREE.Group();
  /** Gli specchi d'acqua, da nascondere mentre si disegna il riflesso. */
  readonly acque: THREE.Mesh[] = [];
  readonly comuni: Record<string, THREE.IUniform>;
  private specchio: THREE.WebGLRenderTarget;
  private riflessa = new THREE.PerspectiveCamera();

  constructor(private luce: Luce, private r: Rilievo) {
    const { carte } = luce;
    this.specchio = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
    this.comuni = {
      ...luce.u, uA: { value: carte.a }, uB: { value: carte.b }, uQ: { value: carte.quota }, uCorr: { value: carte.corrente }, uMappe: { value: carte.mappe }, uMappa: { value: 0 }, uGonfi: { value: new Float32Array(3) }, uTaglio: { value: -1e4 },
      uRifl: { value: this.specchio.texture }, uSchermo: { value: new THREE.Vector2(1, 1) },
    };
    const cielo = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.ShaderMaterial({ uniforms: this.comuni, vertexShader: CIELO_VS, side: THREE.DoubleSide, depthWrite: false, fragmentShader: `precision highp float;varying vec3 vD;${RUMORE}${LUCE}void main(){vec3 d=normalize(vD);vec3 c=cielo(vec3(d.x,max(d.y,.002),d.z),1.);gl_FragColor=vec4(mix(c,mix(uFosch,uOrizz,.3),smoothstep(.0,-.06,d.y)),uStelle);}` }),
    );
    cielo.frustumCulled = false;
    cielo.renderOrder = 9;
    this.gruppo.add(cielo);
    this.vicino();
    this.lontano();
    this.laghi();
  }

  private materiale(fuori: boolean): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({ uniforms: this.comuni, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, defines: fuori ? { FUORI: 1 } : {} });
  }

  /** Il prato, a riquadri: si disegnano solo quelli in vista, e dopo ciò che li copre. */
  private vicino(): void {
    const m = this.materiale(false);
    const q = this.r.quota;
    const lato = 80;
    // I riquadri uguali condividono lo stesso intreccio: sulla mappa grande sono novanta milioni di byte in meno.
    const intrecci = new Map<string, THREE.BufferAttribute>();
    for (let j0 = 0; j0 < GH - 1; j0 += lato) for (let i0 = 0; i0 < GW - 1; i0 += lato) {
      const nx = Math.min(lato, GW - 1 - i0) + 1;
      const ny = Math.min(lato, GH - 1 - j0) + 1;
      const p = new Float32Array(nx * ny * 3);
      let o = 0;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        p[o++] = (i0 + i + 0.5) * CELL;
        p[o++] = q[(j0 + j) * GW + i0 + i];
        p[o++] = (j0 + j + 0.5) * CELL;
      }
      let intreccio = intrecci.get(`${nx}-${ny}`);
      if (!intreccio) {
        const ix = new Uint16Array((nx - 1) * (ny - 1) * 6);
        o = 0;
        for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
          const a = j * nx + i;
          for (const v of [a, a + nx, a + 1, a + 1, a + nx, a + nx + 1]) ix[o++] = v;
        }
        intrecci.set(`${nx}-${ny}`, (intreccio = new THREE.BufferAttribute(ix, 1)));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setIndex(intreccio);
      g.computeBoundingSphere();
      const riquadro = new THREE.Mesh(g, m);
      riquadro.renderOrder = 3;
      this.gruppo.add(riquadro);
    }
  }

  /** I monti e le colline oltre il margine. */
  private lontano(): void {
    const passo = 26;
    const [x0, y0] = [-3900, -4400];
    const nx = Math.ceil((W + 7800) / passo);
    const ny = Math.ceil((H + 7600) / passo);
    const p = new Float32Array(nx * ny * 3);
    const n = new Float32Array(nx * ny * 3);
    const ix = new Uint32Array((nx - 1) * (ny - 1) * 6);
    for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * passo;
      const y = y0 + j * passo;
      p[o++] = x;
      p[o++] = this.r.fuori(x, y);
      p[o++] = y;
    }
    const z = (i: number, j: number): number => p[(Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))) * 3 + 1];
    const v = new THREE.Vector3();
    for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      v.set(z(i - 1, j) - z(i + 1, j), 2 * passo, z(i, j - 1) - z(i, j + 1)).normalize().toArray(n, o);
      o += 3;
    }
    for (let j = 0, o = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      for (const k of [a, a + nx, a + 1, a + 1, a + nx, a + nx + 1]) ix[o++] = k;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normale', new THREE.BufferAttribute(n, 3));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = new THREE.Mesh(g, this.materiale(true));
    m.frustumCulled = false;
    m.renderOrder = 4;
    this.gruppo.add(m);
  }

  private laghi(): void {
    for (const l of this.r.laghi) {
      const g = new THREE.PlaneGeometry(l.rx * 3.4, l.ry * 3.4).rotateX(-Math.PI / 2).translate(l.x, 0, l.y);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...this.comuni, uSpecchio: { value: 0 }, uAlghe: { value: 0 }, uPelo: { value: l.z } }, side: THREE.DoubleSide, fragmentShader: ACQUA_FS,
        vertexShader: 'varying vec3 vP;uniform float uPelo;void main(){vP=vec3(position.x,uPelo,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      }));
      // La lastra sale e scende col livello: i confini si tengono larghi.
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(l.x, l.z - 8, l.y), l.rx * 2.6 + 30);
      m.userData.lago = l;
      m.renderOrder = 2;
      this.acque.push(m);
      this.gruppo.add(m);
    }
  }

  /** Livelli, alghe e piene di adesso, e quale mappa è stesa sul prato. */
  aggiorna(w: World, mappa: number): void {
    if (this.r.livelli()) this.luce.carte.pelo.needsUpdate = true;
    this.acque.forEach((m, i) => {
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uPelo.value = this.r.laghi[i].z;
      u.uAlghe.value = w.algae[i];
    });
    (this.comuni.uGonfi.value as Float32Array).set(w.brims);
    this.comuni.uMappa.value = mappa;
  }

  libera(): void {
    this.specchio.dispose();
    for (const m of this.gruppo.children as THREE.Mesh[]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }

  misura(w: number, h: number, parte: number): void {
    this.specchio.setSize(Math.max(1, Math.round(w * parte)), Math.max(1, Math.round(h * parte)));
    (this.comuni.uSchermo.value as THREE.Vector2).set(w, h);
  }

  /** Del riflesso serve solo la parte di schermo dove c'è il lago. */
  private ritaglia(l: Rilievo['laghi'][0], cam: THREE.PerspectiveCamera): void {
    const { width: w, height: h, scissor } = this.specchio;
    let [x0, y0, x1, y1] = [1, 1, -1, -1];
    const p = new THREE.Vector3();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      p.set(l.x + sx * l.rx * 1.35, l.z, l.y + sy * l.ry * 1.35).applyMatrix4(cam.matrixWorldInverse);
      // Un angolo alle spalle: il lago può riempire tutto.
      if (p.z > -2) [x0, y0, x1, y1] = [-1, -1, 1, 1];
      else {
        p.applyMatrix4(cam.projectionMatrix);
        [x0, y0, x1, y1] = [Math.min(x0, p.x), Math.min(y0, p.y), Math.max(x1, p.x), Math.max(y1, p.y)];
      }
    }
    const f = (v: number, m: number): number => Math.min(1, Math.max(0, v * 0.5 + 0.5 + m));
    const [a, b, c, d] = [f(x0, -0.03), f(y0, -0.06), f(x1, 0.03), f(y1, 0.06)];
    scissor.set(Math.floor(a * w), Math.floor(b * h), Math.max(1, Math.ceil((c - a) * w)), Math.max(1, Math.ceil((d - b) * h)));
    this.specchio.scissorTest = true;
  }

  /** Disegna la scena capovolta sotto lo specchio d'acqua più grande in vista. */
  rifletti(r: THREE.WebGLRenderer, scena: THREE.Scene, cam: THREE.PerspectiveCamera, prima: () => void, dopo: () => void): void {
    const vista = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let scelto: THREE.Mesh | null = null;
    let quanto = 0;
    for (const m of this.acque) {
      (m.material as THREE.ShaderMaterial).uniforms.uSpecchio.value = 0;
      m.visible = vista.intersectsObject(m);
      const l = m.userData.lago as Rilievo['laghi'][0];
      const v = (l.rx * l.ry) / (Math.hypot(cam.position.x - l.x, cam.position.y - l.z, cam.position.z - l.y) + 40) ** 2;
      if (m.visible && v > quanto && cam.position.y > l.z) [scelto, quanto] = [m, v];
    }
    if (!scelto || quanto < 0.012) return;
    const l0 = scelto.userData.lago as Rilievo['laghi'][0];
    const z = l0.z;
    const s = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * z, 0, 0, 1, 0, 0, 0, 0, 1);
    const c = this.riflessa;
    c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    c.projectionMatrix.copy(cam.projectionMatrix);
    c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    c.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, s);
    c.matrixWorld.multiplyMatrices(s, cam.matrixWorld);
    const occhio = this.luce.u.uOcchio.value as THREE.Vector3;
    occhio.y = 2 * z - occhio.y;
    this.comuni.uTaglio.value = z - 0.3;
    const viste = this.acque.map((m) => m.visible);
    for (const m of this.acque) m.visible = false;
    prima();
    this.ritaglia(l0, cam);
    r.setRenderTarget(this.specchio);
    r.clear();
    r.render(scena, c);
    dopo();
    this.acque.forEach((m, i) => (m.visible = viste[i]));
    this.comuni.uTaglio.value = -1e4;
    occhio.y = 2 * z - occhio.y;
    (scelto.material as THREE.ShaderMaterial).uniforms.uSpecchio.value = 1;
  }
}
