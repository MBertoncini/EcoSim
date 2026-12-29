import * as THREE from 'three';
import { Rng } from '../sim/rng.ts';
import { CALPESTIO } from './calpestio.ts';
import { LUCE, RUMORE, type Luce } from './luce.ts';
import { SUOLO } from './terreno.ts';

/** L'erba: un tappeto che segue chi guarda e si adatta al terreno che trova sotto. */

const COMUNE = `
${RUMORE}
uniform sampler2D uA,uB,uQ,uSuolo,uMonti,uMappe;uniform vec2 uMondo,uCentro;uniform float uTempo,uLato,uRaso,uVicino;uniform vec3 uFuoco;${CALPESTIO}
/** Quanto si piega l'erba, e dove: il vento passa a onde. */
vec2 vento(vec2 w){float r=noise(w*.018-vec2(uTempo*.42,uTempo*.12));float t=sin(uTempo*2.1+w.x*.5+w.y*.3)*.16;return vec2(.95,.3)*(smoothstep(.25,.85,r)*.8+t);}
float cresce(vec2 u,vec4 a,vec4 b,vec4 s){
 float r=length(s.xy);
 float k=smoothstep(1.03,1.2,b.r*2.)*smoothstep(1.2,3.6,b.g*16.-6.)*smoothstep(.95,.62,r)*smoothstep(.55,.35,a.b)*smoothstep(.62,.45,b.a);
 vec2 e=min(u,1.-u);return k*step(.004,min(e.x,e.y));}
`;
const VS = `
attribute vec2 iP;attribute vec4 iR;attribute float ciuffo;
varying vec3 vP,vC;varying float vH;varying float vS;
${COMUNE}${SUOLO.replace('uniform sampler2D uA,uB;', '')}
void main(){
 vec2 w=mod(iP*uLato-uCentro+uLato*.5,uLato)-uLato*.5+uCentro,u=w/uMondo;
 vec4 a=texture2D(uA,u),b=texture2D(uB,u),s=texture2D(uSuolo,u);
 float l=length(w-uCentro)/(uLato*.5);
 vec4 mp=texture2D(uMappe,u);float neve=neveA(b.a);
 // Sui sentieri è calpestata, dove si bruca è corta, sotto la neve spunta appena.
 float k=cresce(u,a,b,s)*(1.-.85*smoothstep(.08,.5,mp.r))*(.45+.55*smoothstep(.0,.4,mp.b))*(1.-.8*smoothstep(.15,.6,neve));
 // Al bordo del tappeto l'erba si abbassa fino a sparire nel colore del suolo.
 k*=smoothstep(1.,.62,l);
#ifdef LARGA
 k*=smoothstep(.10,.24,l);
#endif
 float n=fbm(w*.035+5.);
 float h=(1.05+2.1*smoothstep(.35,.8,n)+.7*a.r)*(.65+.7*iR.y)*(1.-.45*a.a)*(1.-.5*smoothstep(.2,.5,b.a))*(1.-.35*a.g);
#ifdef LARGA
 h*=1.12;
#endif
 // Attorno a ciò che si guarda da vicino l'erba si abbassa, o nasconderebbe gli insetti.
 h*=mix(1.,uFuoco.z,smoothstep(uRaso*1.35,uRaso*.15,length(w-uFuoco.xy)));
 // Davanti all'obiettivo non deve crescere niente. Conta la radice, non il singolo vertice:
 // un filo tagliato a metà si stirerebbe da un capo all'altro dello schermo.
 float suolo=texture2D(uQ,u).r,occhio=-(viewMatrix*vec4(w.x,suolo,w.y,1.)).z;
 h*=smoothstep(uVicino,uVicino*2.1,occhio);
 if(k<.02||occhio<uVicino){gl_Position=vec4(2.,2.,2.,1.);vP=vC=vec3(0.);vH=vS=0.;return;}
 float c=cos(iR.x),q=sin(iR.x);vec3 p=position;p.xz=mat2(c,q,-q,c)*p.xz;
 float t=p.y;p.xz*=(.85+.5*iR.z);p.y*=h*k;
 // L'erba cede ai corpi: ogni filo si piega senza allungarsi, e sotto il peso si corica dalla sua parte.
 vec4 cal=calpesta(w+p.xz);float alto=max(p.y,.02),giu=clamp(cal.z,0.,1.);
 vec2 v=vento(w)*t*t*h*.55*(1.-.8*giu);
 vec2 s2=cal.xy*pow(t,1.3)+normalize(p.xz+vec2(q,c)*.2)*giu*alto*.55;float sl=length(s2),sm=min(sl,alto*.94);
 p.xz+=s2*(sm/max(sl,1e-3));p.y=alto*sqrt(1.-sm*sm/(alto*alto))*(1.-.8*giu);
 vec3 o=vec3(w.x+p.x+v.x,suolo-.12+p.y-dot(v,v)*.10,w.y+p.z+v.y);
 vP=o;vH=t;vS=texture2D(uMonti,u).r;
 vec3 base=prato(w,a,b);
 float tinta=iR.w;vec3 punta=base*mix(vec3(1.25,1.32,1.0),vec3(1.75,1.45,.85),smoothstep(.45,1.,tinta))+vec3(.05,.045,.0);
 punta=mix(punta,vec3(.66,.52,.22),step(.93,tinta)*.7);
 vC=mix(base*.62,punta,t);
 // I fili coricati mostrano il fianco: chiari se si guarda nel loro verso, scuri di contro.
 float verso=dot(cal.xy,normalize(w-cameraPosition.xz)),mossa=min(length(cal.xy),1.);
 vC*=(1.+clamp(verso,-1.,1.)*.42*t)*(1.-.26*mossa*(1.-t))*(1.-.45*giu);
 vC=mix(vC,vec3(.80,.84,.89),smoothstep(.1,.5,neve)*(.35+.65*t));
 gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}`;
const FS = `
precision highp float;varying vec3 vP,vC;varying float vH,vS;${RUMORE}${LUCE}
void main(){
 vec3 v=normalize(vP-uOcchio);vec2 g=suoloA(vP).xy;vec3 n=normalize(vec3(-g.x,1.,-g.y));
 float s=vS*nube(vP.xz)*ombraVicina(vP,.0016);
 float d=max(dot(n,uSole),0.)*.7+.3*max(uSole.y,.25);
 float tra=pow(max(dot(v,uSole),0.),2.5)*vH;
 vec3 o=vC*(uSoleC*(d+tra*.95)*s+mix(uTerraC,uVolta,.85)*(.42+.58*vH));
 gl_FragColor=vec4(aria(o,vP),0.);}`;

export class Erba {
  readonly gruppo = new THREE.Group();
  private centri: { u: THREE.IUniform<THREE.Vector2>; avanti: number }[] = [];
  /** Punto che si guarda, e quanto vi resta alta l'erba. */
  readonly fuoco = new THREE.Vector3(0, 0, 1);
  readonly raso = { value: 1 };
  /** Più vicino di così all'obiettivo l'erba non cresce. */
  private vicino = { value: 9 };

  constructor(luce: Luce) {
    const { carte } = luce;
    const base = { ...luce.u, uA: { value: carte.a }, uB: { value: carte.b }, uQ: { value: carte.quota }, uMappe: { value: carte.mappe }, uFuoco: { value: this.fuoco }, uRaso: this.raso, uVicino: this.vicino };
    const r = new Rng(77);
    // Ogni ciuffo sono pochi fili: vicino hanno un nodo e si curvano, lontano sono triangoli.
    const ciuffo = (fili: number, largo: number, filo: number, nodo: boolean): THREE.InstancedBufferGeometry => {
      const p: number[] = [];
      const ix: number[] = [];
      for (let i = 0; i < fili; i++) {
        const o = p.length / 3;
        const a = r.range(0, 6.28);
        const [x, z] = [r.range(-largo, largo), r.range(-largo, largo)];
        const [c, s] = [Math.cos(a) * filo, Math.sin(a) * filo];
        const alto = r.range(0.62, 1);
        const [px, pz] = [r.range(-0.45, 0.45), r.range(-0.45, 0.45)];
        p.push(x - c, 0, z - s, x + c, 0, z + s);
        if (nodo) {
          p.push(x - c * 0.72 + px * 0.35, alto * 0.55, z - s * 0.72 + pz * 0.35, x + c * 0.72 + px * 0.35, alto * 0.55, z + s * 0.72 + pz * 0.35, x + px, alto, z + pz);
          ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4);
        } else {
          p.push(x + px, alto, z + pz);
          ix.push(o, o + 1, o + 2);
        }
      }
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(ix);
      return g;
    };
    const tappeto = (g: THREE.InstancedBufferGeometry, n: number, lato: number, avanti: number, defines: Record<string, number>): void => {
      const a = new Float32Array(n * 2);
      const b = new Float32Array(n * 4);
      const riga = Math.ceil(Math.sqrt(n));
      for (let i = 0; i < n; i++) {
        a.set([((i % riga) + r.next()) / riga, (Math.floor(i / riga) + r.next()) / riga], i * 2);
        b.set([r.range(0, 6.28), r.next(), r.next(), r.next()], i * 4);
      }
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 2));
      g.setAttribute('iR', new THREE.InstancedBufferAttribute(b, 4));
      g.instanceCount = n;
      this.stendi(g, VS, FS, base, lato, avanti, defines);
    };
    tappeto(ciuffo(6, 0.75, 0.085, true), 105000, 250, 85, {});
    tappeto(ciuffo(5, 1.9, 0.3, false), 100000, 900, 330, { LARGA: 1 });
    // Da molto vicino serve un prato più fitto, su un fazzoletto di terra.
    tappeto(ciuffo(6, 0.5, 0.06, true), 60000, 110, 30, {});
  }

  private stendi(g: THREE.InstancedBufferGeometry, vs: string, fs: string, base: Record<string, THREE.IUniform>, lato: number, avanti: number, defines: Record<string, number>): void {
    const u = { value: new THREE.Vector2() };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...base, uCentro: u, uLato: { value: lato } }, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide, defines }));
    m.frustumCulled = false;
    this.centri.push({ u, avanti });
    this.gruppo.add(m);
  }

  /** Il tappeto sta davanti a chi guarda, non attorno. */
  aggiorna(cam: THREE.PerspectiveCamera, meta: THREE.Vector3, occhi = false): void {
    const d = cam.getWorldDirection(new THREE.Vector3());
    const l = Math.hypot(d.x, d.z) || 1;
    const via = Math.hypot(cam.position.x - meta.x, cam.position.z - meta.z);
    // Da molto in alto i fili sono più sottili di un punto: basta il colore del suolo.
    const lontano = cam.position.distanceTo(meta);
    // Con gli occhi di un animale l'erba arriva fin davanti al muso.
    this.vicino.value = occhi ? 2 : Math.min(17, Math.max(9, lontano * 0.04));
    this.gruppo.children.forEach((m, i) => (m.visible = lontano < [420, 900, 130][i]));
    for (const { u, avanti } of this.centri) {
      const k = Math.min(avanti, via + avanti * 0.4) / l;
      u.value.set(cam.position.x + d.x * k, cam.position.z + d.z * k);
    }
  }

  libera(): void {
    for (const m of this.gruppo.children as THREE.Mesh[]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
