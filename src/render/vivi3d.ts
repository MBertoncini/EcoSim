import type { Beast, Kind } from '../sim/species.ts';
import { RAGNO, SPIRE, VERTEBRE, ZAMPE, forma, type Forma } from './forme3d.ts';
import { VOLO, gestiUccello } from './gesti.ts';
import { C, drift, glance, type Moto } from './moto.ts';
import { inclina, type Voglia } from './moto3d.ts';
import { OSSA } from './pelle3d.ts';
import type { V3 } from './specie3d.ts';

/** Le pose in tre dimensioni di chi non è un mammifero di terra. Angoli in radianti; x avanti, y a sinistra, z in alto. */
type R3 = [number, number, number, number, number, number, number, number, number];
const TAU = Math.PI * 2;
const I: R3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const frac = (v: number): number => v - Math.floor(v);
const wrap = (a: number): number => a - TAU * Math.round(a / TAU);
const sat = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const smooth = (a: number, b: number, v: number): number => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Gira a sinistra. */
const rz = (a: number): R3 => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];
/** Alza ciò che sta davanti. */
const ry = (a: number): R3 => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
/** Alza il fianco sinistro. */
const rx = (a: number): R3 => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
function mul(a: R3, b: R3): R3 {
  const o = [] as unknown as R3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]);
  return o;
}
const app = (r: R3, v: V3): V3 => [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]];
/** Rotazione attorno a un asse nel piano del corpo. */
function giro(k: V3, a: number): R3 {
  const [x, y, z] = k;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

/** Le ossa di un corpo: ognuna ruota attorno al suo punto, trascinata da quella da cui dipende. */
class Ossatura {
  readonly M = new Float32Array(OSSA * 12);
  readonly loc: R3[] = [];
  readonly sca: number[] = [];
  readonly off: V3[] = [];
  private A: Float32Array[] = [];
  constructor(readonly f: Forma) {
    f.ossa.forEach(() => {
      this.loc.push(I);
      this.sca.push(1);
      this.off.push([0, 0, 0]);
    });
  }
  /** Tutto a riposo. */
  zero(): void {
    this.loc.fill(I);
    this.sca.fill(1);
    for (let i = 0; i < this.off.length; i++) this.off[i] = [0, 0, 0];
  }
  /** `R` e `t`: dove sta il corpo intero nel mondo. */
  risolvi(R: R3, t: V3): Float32Array {
    const { M, f } = this;
    for (let i = 0; i < f.ossa.length; i++) {
      const { su, at } = f.ossa[i];
      const P = su < 0 ? null : this.A[su];
      const PR = (P ? [P[0], P[1], P[2], P[4], P[5], P[6], P[8], P[9], P[10]] : R) as R3;
      const pt: V3 = P ? [P[3], P[7], P[11]] : t;
      const L = mul(PR, this.loc[i]);
      const k = this.sca[i];
      const o = this.off[i];
      const g = app(PR, [at[0] + o[0], at[1] + o[1], at[2] + o[2]]);
      const h = app(L, at);
      const m = (this.A[i] ??= new Float32Array(12));
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) m[r * 4 + c] = L[r * 3 + c] * k;
        m[r * 4 + 3] = pt[r] + g[r] - h[r] * k;
      }
      M.set(m, i * 12);
    }
    return M;
  }
  punto(i: number, p: V3): V3 {
    const m = this.A[i];
    return [0, 4, 8].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2] + m[r + 3]) as V3;
  }
}
/** Il corpo intero ruota attorno a `p`, che finisce in `q`. */
const attorno = (R: R3, p: V3, q: V3): V3 => {
  const r = app(R, p);
  return [q[0] - r[0], q[1] - r[1], q[2] - r[2]];
};
const LATI = [1, -1];
/** Azioni con cui il becco arriva a terra. */
const BECCA = new Set(['strappa', 'sgranocchia', 'bruca', 'fiuta', 'toglie']);
const SENZA_CODA = 0.12;

/** Quanto si abbassa in volo la testa di chi ha il collo corto. */
const INCASSA = 0.04;
const CORTO = new Set<Beast>(['allocco', 'pettirosso', 'cinciallegra', 'picchio', 'rondine']);

/** Battito d'ali: quanto è ampio per ogni specie. */
const BATTITO: Partial<Record<Beast, number>> = { pettirosso: 1.05, cuculo: 0.8, corvo: 0.86, cicogna: 0.82, allocco: 0.86, aquila: 0.92, gruccione: 0.9, picchio: 1, rondine: 0.9, cinciallegra: 1.05 };
/** Quanto si china ogni specie per arrivare a terra col becco: si calcola una volta. */
const beccata = new Map<Beast, number>();

/** Uccelli, pipistrello, rettili: seguono un `Moto`, come i mammiferi. */
export class Vivente {
  muso: V3 = [0, 0, 0];
  /** Appena sopra e dietro gli occhi, come in `Corpo3D`. Chi non è un uccello non ce l'ha. */
  fronte: V3 | null = null;
  private o: Ossatura;
  private th = 0;
  private piega = 0;
  private sonno = 0;
  private pronto = false;
  private x = 0;
  private y = 0;
  /** Aggrappato a un tronco, che gli sta davanti. */
  tronco = false;
  /** Il tronco su cui un serpente si arrampica: centro, raggio, e da che parte tiene la testa. */
  fusto: { x: number; y: number; r: number; verso: number } | null = null;

  constructor(readonly kind: Beast, readonly moto: Moto) {
    this.o = new Ossatura(forma(kind));
  }
  avanza(x: number, y: number, dt: number, w: Voglia): void {
    const d = this.pronto ? wrap(-w.dir - this.th) : 0;
    if (!this.pronto) this.th = -w.dir;
    this.pronto = true;
    this.x = x;
    this.y = y;
    // Un'aquila ha due metri d'ali: gira larga, e più si inclina più gira.
    const grande = this.kind === 'aquila' && this.moto.pose[C.air] > 0.5;
    const giro = d * (1 - Math.exp(-dt * (grande ? 4 : 9)));
    this.th += giro;
    if (dt > 0) this.piega += (Math.max(-0.9, Math.min(0.9, (giro / dt) * (grande ? 1.15 : 0.4))) - this.piega) * (1 - Math.exp(-dt * (grande ? 2.5 : 5)));
    this.sonno += ((this.moto.act === 'dorme' ? 1 : 0) - this.sonno) * (1 - Math.exp(-dt * 3));
  }
  /** Pendenza del terreno sotto di lui, verso est e verso nord. */
  suolo: [number, number] = [0, 0];
  private liscia = 0;
  posa(w: Voglia): Float32Array {
    const M = this.figura(w);
    inclina(M, this.suolo[0], this.suolo[1]);
    return M;
  }
  private figura(w: Voglia): Float32Array {
    this.o.zero();
    switch (this.kind) {
      case 'pipistrello': return this.pipistrello();
      case 'lucertola': return this.lucertola();
      case 'biscia':
      case 'vipera': return this.serpente(w);
      default: return this.uccello(w);
    }
  }

  private uccello(w: Voglia): Float32Array {
    const { o, moto: m, kind } = this;
    const f = o.f;
    const { tilt, alto, gamba, cammina } = f.dati;
    const g = gestiUccello(m, kind, 1, cammina);
    const { a, t } = m;
    const dead = m.get(C.dead);
    const vola = smooth(0.15, 0.85, m.pose[C.air]) * (1 - dead * 0.85);
    const terra = 1 - vola;
    const A: V3 = [Math.cos(tilt), 0, Math.sin(tilt)];
    const N: V3 = [-A[2], 0, A[0]];
    const power = m.pose[C.wing];
    const fase = m.flap;
    const aquila = kind === 'aquila';
    const picchiata = aquila ? m.pose[VOLO.picchia] * vola : 0;
    const frena = aquila ? m.pose[VOLO.frena] * vola : 0;
    const artiglia = aquila ? m.pose[VOLO.artigli] * vola : 0;
    const lungo = f.lungo;
    const cicogna = kind === 'cicogna';
    if (kind === 'cinciallegra') g.pitch -= 0.3;

    // ---- posato
    let becca = 0;
    if (m.act === 'beve' && m.z < 0.6) {
      // Gli uccelli non succhiano: riempiono il becco, poi rovesciano la testa e lasciano scendere l'acqua.
      const c = frac(t * 0.4 + a.id * 0.3);
      becca = smooth(0, 0.14, c) * (1 - smooth(0.5, 0.64, c));
      const manda = smooth(0.6, 0.74, c) * (1 - smooth(0.86, 1, c));
      g.neck += manda * 0.12;
      g.head += manda * 0.42;
    } else if (m.act === 'pesca' && m.z < 0.6) becca = Math.pow(Math.max(0, Math.sin(frac(t * 0.9 + a.id * 0.3) * TAU)), 1.2);
    else if (BECCA.has(m.act) && m.z < 0.6) {
      // Nella figura piatta bastava chinarsi; qui il becco deve toccare davvero.
      const c = frac(t * (kind === 'corvo' ? 0.62 : 0.9) + a.id * 0.3);
      becca = Math.pow(Math.max(0, Math.sin(c * TAU)), 1.2);
      g.pitch += Math.pow(Math.max(0, Math.sin(c * TAU)), 1.5) * 0.62;
      g.neck += Math.pow(Math.max(0, Math.sin(c * TAU)), 1.5) * 0.6;
    } else if (m.act === 'affonda') {
      const q = frac(t * 0.9);
      becca = 0.55 + 0.45 * (q < 0.16 ? q / 0.16 : Math.max(0, 1 - (q - 0.16) / 0.5));
      g.pitch = g.neck = g.head = 0;
    }
    if (m.shot === 'morso' && m.z < 0.6) becca = Math.max(becca, m.blow('morso'));
    const kk = becca > 0.01 ? becca * this.beccata() : 0;
    const su = this.tronco ? 1.38 - tilt : 0;
    const dorme = this.sonno * terra * (1 - dead);
    // Il corpo si abbassa sulle zampe per riposare.
    const cova = dorme * gamba * (cicogna && m.act !== 'dorme' ? 0 : cicogna ? 0.75 : 0.55);
    const pitchT = Math.max(-0.95, g.pitch) - kk * 0.8 + su;
    const salita = Math.max(-0.75, Math.min(0.55, m.climb * (aquila ? 0.05 : 0.09))) - picchiata * 0.55;
    const pitchV = lerp(-tilt + (aquila ? 0 : 0.08) + salita * 0.7 + (1 - power) * 0.03, -tilt + 0.8, frena);
    const pitch = lerp(lerp(pitchT, pitchV, vola), -tilt, dead);
    const rollio = vola * (this.piega + Math.sin(t * 1.3 + a.id) * (aquila ? 0.03 : 0.05));
    const largo = Math.max(...f.vol.slice(0, 1).map((v) => v.rc));
    const sobbalzo = -Math.sin(fase + 0.5) * power * 0.05;
    const z = lerp(lerp(alto + g.lift / lungo - cova - kk * 0.03, sobbalzo, vola), largo * 0.95, dead);
    // Chi cade si corica attorno alla propria schiena, non attorno all'orizzontale: per chi sta ritto è molto diverso.
    const R = mul(rz(this.th), mul(rx(dead * 1.45), mul(ry(pitch), rx(rollio))));
    const T = attorno(R, f.ossa[0].at, [0, 0, z]);
    // La testa resta dritta sull'orizzonte mentre il corpo si inclina.
    const compensa = lerp(-pitch * (this.tronco ? 0.95 : 0.55), -pitch + (pitch + tilt) * 0.8 * picchiata, vola);
    const steso = cicogna ? vola : 0;
    // Chi ha il collo corto vola con la testa incassata, in linea col corpo: gira solo la testa.
    const tozzo = CORTO.has(kind) ? vola * 0.7 : 0;
    const n1 = lerp(g.neck * 0.6 + compensa * 0.4 - kk * 0.55, compensa * 0.4 * (1 - tozzo) - steso * 0.95, vola);
    const n2 = lerp(g.neck * 0.5 + compensa * 0.3 - kk * 0.5, compensa * 0.3 * (1 - tozzo) - steso * 0.15, vola);
    const h = lerp(g.head + compensa * 0.3 - kk * 0.25, compensa * (0.3 + 0.7 * tozzo) + steso * 1.05, vola);
    const vivo = 1 - dead;
    const guarda = glance(a.id + 9, t * 0.8) * (0.75 - 0.35 * m.go) * terra * vivo * (1 - sat(becca * 3)) * (1 - dorme) * (this.tronco ? 0.2 : 1);
    // Per dormire infila il becco tra le penne del dorso.
    this.liscia += ((m.act === 'liscia' ? 1 : 0) - this.liscia) * 0.06;
    // Oppure se le passa una a una nel becco.
    const cura = this.liscia * terra * vivo;
    const infila = (dorme * (kind === 'allocco' ? 0.12 : 1) + cura * (0.72 + 0.1 * Math.sin(t * 6.3) + 0.14 * Math.sin(t * 0.9))) * (a.id % 2 ? 1 : -1);
    const cicala = cicogna && m.act === 'batte' ? (0.5 + 0.5 * Math.sin(t * 1.5 + a.id)) : 0;
    o.loc[1] = mul(rz(guarda * 0.3 + infila * 0.5), ry((n1 - dead * 0.5) * 1));
    o.loc[2] = mul(rz(guarda * 0.3 + infila * 0.8), ry(n2 * vivo + cicala * 0.4));
    if (tozzo) o.off[1] = [-N[0] * tozzo * INCASSA, 0, -N[2] * tozzo * INCASSA].map((v, i) => v * (kind === 'allocco' ? 3 : 1) - A[i] * tozzo * 0.02) as V3;
    // In virata la testa resta in bolla con l'orizzonte.
    o.loc[3] = mul(rz(guarda * 0.7 + infila * 1.35 + (aquila ? vola * (glance(a.id, t * 0.4) * 0.25 + this.piega * 0.3) : 0)), mul(ry(h * vivo - infila * infila * 0.1), rx(-vola * this.piega * 0.6)));
    const canta = m.act === 'canta' && g.head > 0.12 ? 0.35 : m.act === 'batte' ? 0.18 + 0.18 * Math.sin(t * 40) : 0;
    o.loc[4] = ry(-canta);
    o.loc[5] = mul(ry(lerp(0.1 * Math.pow(Math.max(0, Math.sin(t * 1.7 + a.id * 2)), 12) * -2, Math.sin(fase - 1.6) * power * 0.12 + salita * -0.3 * (1 - picchiata), vola) - (this.tronco ? 0.12 : 0)), rx(vola * this.piega * 0.5));
    if (f.dati.coda) {
      const largo = vola * (aquila ? m.pose[VOLO.coda] : cicogna || kind === 'corvo' ? 0.25 * (1 - power) : 0);
      const gira = aquila ? vola * (this.piega * 0.25 + drift(a.id, t * 0.7) * 0.1) : 0;
      o.loc[5] = mul(o.loc[5], mul(rx(gira), ry(frena * 0.35)));
      o.loc[22] = giro(f.dati.coda, -largo * 0.5);
      o.loc[23] = giro(f.dati.coda, largo * 0.5);
    }

    // ---- ali
    const sbatte = Math.min(1, g.flutter) * terra * vivo;
    const aperte = Math.max(vola, sbatte > 0.08 ? 0.35 + 0.65 * sbatte : 0, dead * 0.35);
    const forza = Math.max(power * vola, sbatte > 0.08 ? 0.75 : 0) * vivo;
    const ph = vola > 0.3 ? fase : t * TAU * (m.act === 'accoppia' ? 4 : 3);
    const sw = BATTITO[kind]!;
    const raccolta = Math.max(picchiata, (kind === 'cinciallegra' || kind === 'picchio' || kind === 'pettirosso') && vola > 0.5 ? (1 - power) * 0.85 : 0, dead * 0.8);
    LATI.forEach((q, i) => {
      const b = 6 + i * 3;
      const batte = Math.sin(ph) + (aquila ? 0.18 * Math.sin(2 * ph) : 0);
      const spinge = forza * sw * batte;
      const punta = forza * sw * Math.sin(ph - 1.15);
      const sale = forza * Math.max(0, Math.cos(ph));
      const chiude = Math.max(sale * 0.35, raccolta);
      // Ali ferme a V; i polsi correggono di continuo, uno per volta.
      const diedro = aquila ? 0.17 - forza * 0.08 + frena * 0.45 - picchiata * 0.2 : 0.1;
      const polso = aquila ? drift(a.id + i * 7, t * 0.8) * 0.06 * (1 - forza) : 0;
      const avanti = aquila ? frena * 0.3 + forza * 0.16 * Math.max(0, -Math.sin(ph)) : 0;
      // In picchiata: prima il gomito e il polso si piegano a W, poi le ali aderiscono al corpo, a goccia.
      const goccia = picchiata * picchiata;
      if (aquila) {
        o.loc[b] = mul(giro(A, q * (diedro + spinge * 0.72)), giro(N, q * (picchiata * 0.45 + goccia * 0.55 - avanti)));
        o.loc[b + 1] = mul(giro(A, q * (punta * 0.32 - 0.05)), giro(N, -q * (sale * 0.3 + picchiata * 0.6 + goccia * 0.75)));
        o.loc[b + 2] = mul(giro(A, q * (punta * 0.45 + 0.06 * (1 - forza))), giro(N, q * (sale * 0.75 + picchiata * 0.95 + goccia * 0.95 + polso)));
      } else {
        o.loc[b] = mul(giro(A, q * (diedro + spinge * 0.72)), giro(N, q * (raccolta * 0.75 - avanti)));
        o.loc[b + 1] = mul(giro(A, q * (punta * 0.32 - 0.05)), giro(N, -q * chiude * 0.5));
        o.loc[b + 2] = mul(giro(A, q * (punta * 0.45 + 0.06 * (1 - forza))), giro(N, q * (chiude * 1.35 + polso)));
      }
      // Le dita si piegano all'insù sotto il peso, e si afflosciano quando l'ala risale.
      o.loc[20 + i] = giro(A, q * (vola * 0.2 * (1 - raccolta) + forza * (0.42 * Math.max(0, -Math.cos(ph)) - 0.4 * Math.max(0, Math.cos(ph)))));
      o.sca[b] = Math.max(0.001, aperte);
      // L'ala chiusa vibra appena quando si riassesta.
      o.sca[12 + i] = Math.max(0.001, 1 - smooth(0.2, 0.5, aperte));
      o.loc[12 + i] = rx(q * 0.12 * Math.pow(Math.max(0, Math.sin(t * 1.7 + a.id * 2)), 12));
    });

    // ---- zampe: il piede sta dove poggia, la caviglia si piega all'indietro.
    [14, 17].forEach((b, i) => {
      const [an, ca, pi] = [f.ossa[b].at, f.ossa[b + 1].at, f.ossa[b + 2].at];
      if (!cicogna && vola > 0.5 && dead < 0.5) {
        // Raccolte sotto la coda; per afferrare e per posarsi si tendono in avanti, a dita aperte.
        o.loc[b] = ry(lerp(tilt - 1.38, 0.75 + (i ? 0.12 : 0) - pitch, artiglia));
        o.loc[b + 1] = ry(lerp(-0.5, 0.15, artiglia));
        o.loc[b + 2] = ry(lerp(-1.2, 0.45, artiglia));
        o.sca[b] = lerp(0.8, 1, artiglia);
        return;
      }
      if (cicogna && vola > 0.5 && dead < 0.5) {
        // Stese dietro la coda, appena pendenti.
        o.loc[b] = ry(-1.12 - pitch);
        o.loc[b + 1] = ry(-0.62);
        o.loc[b + 2] = ry(-1.1);
        return;
      }
      if (dead > 0.5) {
        o.loc[b] = ry(-0.5);
        o.loc[b + 1] = ry(0.3);
        o.loc[b + 2] = ry(-0.9);
        return;
      }
      let px = pi[0];
      let pz = pi[2];
      let pende = 0;
      if (cammina && m.go > 0.02) {
        const c = frac(m.phase + (i ? 0.5 : 0));
        const amp = (m.go * 0.102) / lungo;
        if (c < 0.6) {
          px += amp * (1 - (2 * c) / 0.6);
          pende = m.go * 0.5 * smooth(0.45, 0.6, c);
        } else {
          const e = (c - 0.6) / 0.4;
          px += amp * (2 * e * e * (3 - 2 * e) - 1);
          pz += m.go * gamba * 0.36 * Math.sin(Math.PI * e);
          pende = m.go * (0.5 * (1 - e) + Math.sin(Math.PI * e) * 0.6);
        }
      } else if (g.lift > 0) {
        pz += g.lift / lungo;
        pende = Math.min(0.7, g.lift * 10);
      }
      if (g.one && i) {
        pz += gamba * 0.55;
        px += gamba * 0.08;
        pende = 1.1;
      }
      const c0 = f.ossa[0].at;
      const [dx, dz] = [an[0] - c0[0], an[2] - c0[2]];
      const hx = c0[0] + dx * Math.cos(pitch) - dz * Math.sin(pitch);
      const hz = z + dx * Math.sin(pitch) + dz * Math.cos(pitch);
      if (this.tronco) {
        // Le unghie stanno sul legno, davanti al petto.
        px = hx + gamba * 0.95;
        pz = hz + gamba * (0.25 + 0.35 * i);
        pende = -1.3;
      }
      const l1 = Math.hypot(ca[0] - an[0], ca[2] - an[2]);
      const l2 = Math.hypot(pi[0] - ca[0], pi[2] - ca[2]);
      const [vx, vz] = [px - hx, pz - hz];
      const d = Math.max(Math.abs(l1 - l2) + 1e-4, Math.min((l1 + l2) * 0.998, Math.hypot(vx, vz)));
      const dir = Math.atan2(vz, vx);
      const alfa = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
      const beta = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))));
      const a1 = dir - alfa;
      const a2 = a1 + Math.PI - beta;
      const r1 = a1 - Math.atan2(ca[2] - an[2], ca[0] - an[0]) - pitch;
      const r2 = a2 - Math.atan2(pi[2] - ca[2], pi[0] - ca[0]) - pitch - r1;
      o.loc[b] = ry(r1);
      o.loc[b + 1] = ry(r2);
      o.loc[b + 2] = ry(-pitch - r1 - r2 - pende);
    });
    if (dead > 0) this.abbandona(dead, A, N);
    const M = o.risolvi(R, T);
    const artigli = vola > 0.5 && (kind === 'allocco' || kind === 'aquila');
    this.muso = artigli ? o.punto(16, f.ossa[16].at) : o.punto(3, f.dati.muso);
    const [cranio, becco] = [f.ossa[3].at, f.dati.muso];
    const [bx, bz] = [becco[0] - cranio[0], becco[2] - cranio[2]];
    const l = Math.hypot(bx, bz);
    const ra = f.vol[4].ra;
    const [stacco, dietro] = [ra * 2.3 + l * 0.1, 0.1];
    this.fronte = o.punto(3, [cranio[0] - (bz / l) * stacco - bx * dietro, 0, cranio[2] + (bx / l) * stacco - bz * dietro]);
    void w;
    return M;
  }
  /** Chi è caduto giace sul fianco destro: collo e zampe a terra, un'ala chiusa sotto, l'altra riversa dietro la schiena. */
  private abbandona(k: number, A: V3, N: V3): void {
    const { o } = this;
    const { ossa, vol } = o.f;
    const r = vol[0].rc;
    const testa = vol[4];
    const d = Math.hypot(testa.a[0] - vol[0].c[0], testa.a[2] - vol[0].c[2]) + r * 0.2;
    const cala = Math.asin(Math.min(0.3, Math.max(0, r * 0.95 - testa.ra * 0.9) / d));
    o.loc[1] = mul(o.loc[1], mul(rz(-cala * k), ry(0.25 * k)));
    o.loc[3] = mul(o.loc[3], mul(ry(0.6 * k), rz(cala * k)));
    const verso = this.kind === 'pipistrello' ? 0 : k;
    // L'ala di sopra si apre e ricade oltre la schiena.
    const ala = Math.hypot(ossa[8].at[0] - ossa[6].at[0], ossa[8].at[1] - ossa[6].at[1]);
    const giu = Math.asin(Math.min(0.9, (r * 0.9 + ossa[6].at[1]) / ala)) * 1.25;
    o.loc[6] = mul(giro(A, (Math.PI + giu - 1.45) * verso), giro(N, 0.5 * verso));
    o.loc[7] = mul(giro(A, 0), giro(N, -0.35 * verso));
    o.loc[8] = mul(giro(A, -giu * verso), giro(N, 0.7 * verso));
    const aperta = smooth(0.1, 0.6, k);
    o.sca[6] = Math.max(o.sca[6], aperta);
    o.sca[9] = Math.max(0.001, o.sca[9] * (1 - aperta));
    o.sca[12] = Math.max(0.001, 1 - aperta);
    o.sca[13] = Math.max(o.sca[13], aperta);
    [14, 17].forEach((b, i) => {
      const [an, pi] = [ossa[b].at, ossa[b + 2].at];
      const alto = r * 0.95 + an[1] - 0.02 - i * 0.01;
      o.loc[b] = mul(rx(-Math.asin(Math.min(0.9, alto / Math.max(0.05, an[2] - pi[2]))) * k), ry((i ? -0.25 : -0.75) * k));
      o.loc[b + 1] = ry(0.35 * k);
    });
  }
  /** Di quanto deve chinarsi questa specie perché il becco tocchi terra. */
  private beccata(): number {
    let k = beccata.get(this.kind);
    if (k !== undefined) return k;
    const o = new Ossatura(forma(this.kind));
    const { at } = o.f.ossa[0];
    let [lo, hi] = [0, 2];
    for (let i = 0; i < 14; i++) {
      k = (lo + hi) / 2;
      const p = -0.8 * k;
      const e = -p * 0.55;
      o.loc[1] = ry(e * 0.4 - k * 0.55);
      o.loc[2] = ry(e * 0.3 - k * 0.5);
      o.loc[3] = ry(e * 0.3 - k * 0.25);
      const R = ry(p);
      o.risolvi(R, attorno(R, at, [0, 0, at[2] - 0.03 * k]));
      if (o.punto(3, o.f.dati.muso)[2] > 0.012) lo = k;
      else hi = k;
    }
    beccata.set(this.kind, k!);
    return k!;
  }

  private pipistrello(): Float32Array {
    const { o, moto: m } = this;
    const { t, a } = m;
    const dead = m.get(C.dead);
    if (m.pose[C.air] < 0.5) {
      // Appeso per i piedi, avvolto nelle ali; ogni tanto si scuote.
      const trema = Math.pow(Math.max(0, drift(a.id, t * 0.7)), 6) * Math.sin(t * 30) * 0.2;
      const dondola = Math.sin(t * 1.1 + a.id) * 0.05 + trema;
      for (const b of [2, 5]) o.sca[b] = 0.001;
      o.loc[1] = mul(rz(glance(a.id, t * 0.5) * 0.5), ry(0.35));
      const R = mul(rz(Math.PI / 2 + 0.5 * m.side + dondola), dead > 0.4 ? rx(Math.PI) : ry(-Math.PI / 2 + dondola * 0.5));
      this.muso = [0, 0, -0.3];
      return o.risolvi(R, attorno(R, dead > 0.4 ? [0, 0, 0] : [-0.33, 0, 0], [0, 0, dead > 0.4 ? 0.13 : 0.5]));
    }
    const f = m.flap;
    for (const [q, b] of [[1, 2], [-1, 5]]) {
      const su = Math.max(0, Math.cos(f));
      o.loc[b] = mul(rx(q * (0.15 + 0.85 * Math.sin(f))), rz(q * su * 0.2));
      o.loc[b + 1] = mul(rx(q * 0.45 * Math.sin(f - 0.9)), rz(-q * su * 0.35));
      o.loc[b + 2] = mul(rx(q * 0.5 * Math.sin(f - 1.6)), rz(q * su * 0.8));
      o.sca[q > 0 ? 8 : 9] = 0.001;
    }
    o.loc[1] = mul(rz(Math.sin(t * 6) * 0.2), ry(0.1));
    const R = mul(rz(this.th), mul(ry(0.15 + Math.max(-0.5, Math.min(0.5, m.climb * 0.08))), rx(this.piega * 1.2 + Math.sin(t * 3 + a.id) * 0.15)));
    const M = o.risolvi(R, [0, 0, -Math.sin(f + 0.4) * 0.07]);
    this.muso = o.punto(1, o.f.dati.muso);
    return M;
  }

  private lucertola(): Float32Array {
    const { o, moto: m } = this;
    const { a, t, go } = m;
    const dead = m.get(C.dead);
    const w = TAU * m.run * 0.34;
    // Un'onda va dalla testa alla coda; le zampe si alternano in diagonale.
    const onda = (d: number): number => Math.cos(w - d * 5) * go * 0.34 + drift(a.id, t * 0.5 - d) * 0.14 * (1 - go) * d * 2;
    const ferma = (1 - go) * (1 - dead);
    const flette = go < 0.2 && m.act === 'sole' ? Math.pow(Math.max(0, Math.sin(t * 5)), 2) * (frac(t * 0.11 + a.id * 0.3) > 0.75 ? 1 : 0) : 0;
    const alza = (0.18 * ferma * (0.5 + 0.5 * glance(a.id + 3, t * 0.4)) + flette * 0.25) * 1;
    o.loc[1] = mul(rz(-onda(0) * 0.7 + glance(a.id, t * 0.6) * 0.45 * ferma), ry(alza));
    o.loc[2] = mul(rz(-onda(0) * 0.3 + glance(a.id + 1, t * 0.8) * 0.3 * ferma), ry(-alza * 0.4));
    o.loc[3] = rz(-onda(0.2) * 1.1);
    for (let i = 0; i < 5; i++) o.loc[4 + i] = rz(-onda(0.35 + i * 0.13) * (0.6 + i * 0.12) + (i ? drift(a.id + 4, t * 0.25 + i * 0.2) * 0.2 * ferma : 0));
    o.sca[4] = Math.max(SENZA_CODA, a.tail);
    for (let l = 0; l < 2; l++) LATI.forEach((q, i) => {
      const b = 9 + l * 4 + i * 2;
      const e = ((l + i) % 2 ? 1 : -1) * 1;
      const passo = Math.sin(w) * e * 0.6 * go;
      const su = Math.max(0, Math.cos(w) * e) * 0.35 * go;
      o.loc[b] = mul(rz(-q * passo), rx(q * (su - flette * 0.3 - dead * 0.4)));
      o.loc[b + 1] = rz(-q * passo * 0.4);
    });
    const R = mul(rz(this.th - onda(0) * 0.12), mul(ry(flette * 0.12), rx(dead * Math.PI * 0.96)));
    const c = o.f.ossa[0].at;
    const M = o.risolvi(R, attorno(R, [0.05, 0, c[2]], [0.05 * Math.cos(this.th), 0.05 * Math.sin(this.th), c[2] + flette * 0.03 + 0.03]));
    this.muso = o.punto(2, o.f.dati.muso);
    return M;
  }

  /** Il corpo passa esattamente dove è passata la testa. */
  private serpente(w: Voglia): Float32Array {
    const { o, moto: m, kind } = this;
    const { a, t } = m;
    const vipera = kind === 'vipera';
    const L = w.unita;
    const u = L / (vipera ? 7.6 : 9.8);
    const n = SPIRE - 1;
    const passo = L / n;
    const dead = m.get(C.dead);
    const [X, Y] = [this.x, this.y];
    const scia = m.trail;
    if (!scia.length || Math.hypot(scia[0][0] - X, scia[0][1] - Y) > 12) {
      scia.length = 0;
      for (let i = 0; i <= 24; i++) scia.push([X - Math.cos(a.dir) * i * (L / 20), Y - Math.sin(a.dir) * i * (L / 20)]);
    }
    if (Math.hypot(scia[0][0] - X, scia[0][1] - Y) > 0.25) scia.unshift([X, Y]);
    if (scia.length > 120) scia.length = 120;
    const via: [number, number][] = [[X, Y]];
    let j = 0;
    let da: [number, number] = [X, Y];
    let resta = passo;
    while (via.length <= n && j < scia.length) {
      const [tx, ty] = scia[j];
      const d = Math.hypot(tx - da[0], ty - da[1]);
      if (d >= resta) {
        da = [da[0] + ((tx - da[0]) * resta) / d, da[1] + ((ty - da[1]) * resta) / d];
        via.push(da);
        resta = passo;
      } else {
        resta -= d;
        da = [tx, ty];
        j++;
      }
    }
    while (via.length <= n) {
      const q = via[via.length - 1];
      via.push([q[0] - Math.cos(a.dir) * passo, q[1] - Math.sin(a.dir) * passo]);
    }
    const spira = smooth(0, 1, m.pose[C.coil]) * (1 - dead);
    const colpo = m.shot === 'morso' ? Math.sin(m.part('morso') * Math.PI) : 0;
    const alza = Math.max(m.act === 'insegue' || m.act === 'striscia' || m.act === 'allerta' ? 0.6 : 0.06, colpo) * (1 - dead);
    const r = (vipera ? 0.036 : 0.0245) * L;
    const P: V3[] = via.map(([x, y], i) => {
      const p = via[Math.max(0, i - 1)];
      const q = via[Math.min(n, i + 1)];
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
      const k = i / n;
      // L'onda è ferma rispetto al terreno: il serpente vi scorre dentro, come su un binario.
      const amp = (vipera ? 0.62 : 0.72) * u * (0.25 + 0.75 * sat(k * 5)) * (1 - 0.35 * k);
      const lat = Math.sin(((m.run - i * passo) * TAU) / (3.6 * u)) * amp + dead * Math.sin(i * 0.5) * 0.3 * u;
      const ax = x - X + (-(p[1] - q[1]) / l) * lat;
      const ay = y - Y + ((p[0] - q[0]) / l) * lat;
      // Arrotolato: ogni giro largo quanto basta a non entrare nel precedente.
      const g = k * 13.5 + a.id;
      const rr = r * 1.15 + (k * 13.5 * r * 2.1) / TAU;
      const z = r * 0.95 + spira * smooth(0.22, 0, k) * r * 1.9 + Math.pow(Math.max(0, 1 - i / 5), 2) * alza * u * 0.95;
      const davanti = colpo * Math.max(0, 1 - i / 6) * 1.2 * u;
      return [lerp(ax, Math.cos(g) * rr, spira) + Math.cos(a.dir) * davanti, -(lerp(ay, Math.sin(g) * rr, spira) + Math.sin(a.dir) * davanti), z];
    });
    const { fusto } = this;
    if (fusto) {
      // In salita sta avvolto al tronco: la testa in cima, il corpo che gli gira sotto fino a terra.
      const su = smooth(0.1, 1.2, m.z);
      const giro = fusto.r + r;
      let g = fusto.verso;
      let z = r;
      for (let i = 0; i <= n; i++) {
        const terra = z <= r * 0.95 - m.z;
        const largo = giro + (i ? 0 : r * 0.8) + (terra ? r * 1.6 : 0);
        const q: V3 = [fusto.x - X + Math.cos(g) * largo, -(fusto.y - Y + Math.sin(g) * largo), z];
        P[i] = P[i].map((v, e) => lerp(v, q[e], su)) as V3;
        g += (passo * (terra ? 1 : 0.84)) / largo;
        z = Math.max(r * 0.95 - m.z, z - passo * 0.54);
      }
    }
    const M = o.M;
    for (let i = 0; i <= n; i++) {
      const p = P[Math.max(0, i - 1)];
      const q = P[Math.min(n, i + 1)];
      const d: V3 = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
      const R = mul(rz(Math.atan2(d[1], d[0])), mul(ry(i ? Math.atan2(d[2], Math.hypot(d[0], d[1])) : 0), rx(dead * 2.6)));
      const at = o.f.ossa[i].at;
      const c = app(R, at);
      for (let k = 0; k < 3; k++) {
        for (let e = 0; e < 3; e++) M[i * 12 + k * 4 + e] = R[k * 3 + e];
        M[i * 12 + k * 4 + 3] = P[i][k] / L - c[k];
      }
    }
    void t;
    const h = app([M[0], M[1], M[2], M[4], M[5], M[6], M[8], M[9], M[10]], o.f.dati.muso);
    this.muso = [h[0] + M[3], h[1] + M[7], h[2] + M[11]];
    return M;
  }
}

// ----------------------------------------------------------- i più piccoli

/** Ciò che serve sapere di un animale piccolo per metterlo in posa: niente memoria, solo il momento presente. */
export interface Piccolo {
  kind: Kind;
  id: number;
  /** Verso nella simulazione. */
  dir: number;
  /** Su uno stelo, un favo, una parete: il dorso guarda chi osserva. */
  parete: boolean;
  /** Passo in cicli e quanto sta camminando. */
  fase: number;
  go: number;
  muove: boolean;
  vola: boolean;
  acqua: boolean;
  /** Slancio della rana e dei pesci che saltano, -1..1. */
  slancio: number;
  carico: number;
  stato: string;
  /** Morto: zampe richiuse, 0..1. */
  curl: number;
  t: number;
}
const PARETE: R3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
const fatte = new Map<Kind, Ossatura>();
/** Quante coppie d'ali battono insieme e quanto in fretta. */
const RITMO: Partial<Record<Kind, number>> = { ape: 78, fuco: 70, regina: 70, vespa: 72, coccinella: 60, libellula: 34, effimera: 15, cavalletta: 40, farfalla: 8.5 };
/** Le ali a riposo: quanto si chiudono all'indietro, e quanto si alzano. */
const RIPOSO: Partial<Record<Kind, [number, number]>> = { ape: [0.85, 0.05], fuco: [0.8, 0.05], regina: [0.85, 0.05], vespa: [0.85, 0.08], libellula: [1.35, 0.75], effimera: [0.9, 1.25], coccinella: [0.95, -0.25], cavalletta: [1.35, -0.3] };

export function posaPiccolo(p: Piccolo): Float32Array {
  const f = forma(p.kind);
  let o = fatte.get(p.kind);
  if (!o) fatte.set(p.kind, (o = new Ossatura(f)));
  o.zero();
  const { t, id } = p;
  const w = p.fase * TAU;
  let R = rz(-p.dir);
  let pos: V3 = [0, 0, 0];
  switch (p.kind) {
    case 'scardola':
    case 'trota':
    case 'luccio': {
      const scatta = p.stato === 'guizza via' || p.stato.startsWith('scatta') || p.stato.startsWith('insegue');
      const forza = (0.5 + p.go * (scatta ? 1.5 : 0.7)) * (1 - p.curl);
      // Il corpo è un'onda sola che cresce verso la coda.
      const onda = (x: number): number => {
        const d = 0.5 - x;
        return -(Math.cos(w - d * 3.4) * -3.4 * (0.012 + 0.1 * d * d) + Math.sin(w - d * 3.4) * 0.2 * d) * forza * 1.6;
      };
      let prima = 0;
      VERTEBRE.forEach((x, i) => {
        const g = onda(x);
        o!.loc[i] = rz(g - prima);
        prima = g;
      });
      LATI.forEach((q, i) => (o!.loc[5 + i] = rz(q * (0.25 + 0.3 * Math.sin(t * 3.2 + i * 1.5 + id)))));
      R = mul(R, mul(ry(p.slancio * 0.75), rx(p.curl * 1.4)));
      pos = [0, 0, 0.04 + p.curl * 0.04];
      break;
    }
    case 'girino': {
      const g = p.muove ? 13 : 3;
      const cresce = smooth(0.6, 1, p.carico);
      for (let i = 0; i < 3; i++) o.loc[1 + i] = rz(Math.sin(t * g + id - i * 0.9) * (0.2 + i * 0.12) * (1 - p.curl));
      o.sca[1] = 1 - cresce * 0.75;
      for (const b of [4, 5]) o.sca[b] = Math.max(0.001, smooth(0.55, 0.8, p.carico));
      LATI.forEach((q, i) => (o!.loc[4 + i] = rz(q * 0.4 * Math.sin(t * g * 0.5 + id))));
      break;
    }
    case 'rana': {
      const nuota = p.acqua && p.muove ? 0.5 + 0.5 * Math.sin(t * 7 + id) : 0;
      const e = p.acqua && p.muove ? nuota : p.muove ? smooth(-0.6, 0.25, p.slancio) : 0;
      LATI.forEach((q, i) => {
        o!.loc[7 + i * 3] = rz(q * 2.15 * e);
        o!.loc[8 + i * 3] = rz(-q * 2.1 * e);
        o!.loc[9 + i * 3] = mul(rz(q * 2.6 * e), ry(-0.35 * e));
        o!.loc[3 + i * 2] = mul(rz(q * (1.1 * e)), rx(-q * 0.2 * e));
        o!.loc[4 + i * 2] = rz(q * 0.5 * e);
      });
      const gracida = p.stato === 'gracida' ? Math.pow(Math.max(0, Math.sin(t * 5 + id)), 2) : 0;
      o.sca[2] = 0.8 + 0.12 * Math.abs(Math.sin(t * 9 + id)) + gracida * 0.95;
      o.loc[1] = mul(rz(glance(id, t * 0.4) * 0.12 * (1 - e)), ry(-0.25 * e));
      R = mul(R, mul(ry((p.acqua ? 0 : 0.35 * p.slancio) * (p.muove ? 1 : 0) - 0.12 * e), rx(p.curl * 2.8)));
      pos = [0, 0, 0.16 - 0.12 * e * (p.acqua ? 1 : 0) + p.curl * 0.06];
      return finisci(o, p, mul(p.parete ? PARETE : I, R), attorno(R, f.ossa[0].at, pos));
    }
    case 'bruco':
    case 'larva': {
      // Un'onda che lo percorre: ogni anello si alza, avanza, si riappoggia.
      const n = f.ossa.length;
      for (let i = 0; i < n; i++) {
        const s = p.muove ? t * 7 : t * 1.6;
        const h = Math.pow(Math.max(0, Math.sin(s + i * 0.95 + id)), 1.5) * (p.muove ? 0.05 : 0.008) * (1 - p.curl);
        const c = p.curl * 1.9 * (i / (n - 1) - 0.5) + (i / (n - 1) - 0.5) * 0.35 * Math.sin(id);
        o.off[i] = [(Math.sin(c) / (c || 1) - 1) * f.ossa[i].at[0] + h * 0.25, (1 - Math.cos(c)) * 0.42 * 0.6, h];
        o.loc[i] = mul(rz(c), ry(i === n - 1 ? -0.15 + 0.2 * Math.sin(t * (p.muove ? 2 : 6) + id) : 0));
      }
      if (p.curl) R = mul(R, rx(p.curl * 1.5));
      break;
    }
    case 'crisalide':
      R = mul(rz(id), ry(Math.sin(t * 1.2 + id) * 0.05));
      pos = [0, 0, -0.9];
      return finisci(o, p, R, attorno(R, [0, 0, 0.9], [0, 0, 0]));
    case 'pupa':
      R = rz(Math.sin(id) * 2);
      break;
    case 'ragno': {
      const ferma = p.muove ? 0 : 1;
      for (let l = 0; l < 4; l++) LATI.forEach((q, i) => {
        const b = RAGNO + l * 4 + i * 2;
        const e = (l + i) % 2 ? 1 : -1;
        o!.loc[b] = mul(rz(-q * Math.sin(w) * e * 0.28 * p.go), rx(q * (Math.max(0, Math.cos(w) * e) * 0.3 * p.go + 0.03 * ferma * Math.sin(t * 2 + l + id) - p.curl * 0.2)));
        o!.loc[b + 1] = rx(-q * p.curl * 1.5);
      });
      o.loc[1] = ry(0.04 * Math.sin(t * 1.7 + id));
      R = mul(R, rx(p.curl * Math.PI));
      return finisci(o, p, mul(p.parete ? PARETE : I, R), app(p.parete ? PARETE : I, attorno(R, [0, 0, 0.17], [0, 0, 0.17])));
    }
    default: {
      const farfalla = p.kind === 'farfalla';
      const vola = p.vola && !p.curl;
      const rit = RITMO[p.kind] ?? 60;
      const batte = Math.sin(t * rit + id);
      LATI.forEach((q, i) => {
        if (farfalla) {
          // In volo battono ampie; posata le apre e chiude piano al sole.
          const g = vola ? 0.35 + 0.95 * batte : 0.62 + 0.62 * Math.sin(t * 1.3 + id);
          o!.loc[3 + i] = rx(q * (p.curl ? 1.35 : g));
          o!.loc[5 + i] = rx(q * (p.curl ? 1.3 : g * 0.92 - (vola ? 0.12 * Math.cos(t * rit + id) : 0)));
          return;
        }
        const [indietro, su] = RIPOSO[p.kind] ?? [0, 0];
        const doppie = p.kind === 'ape' || p.kind === 'fuco' || p.kind === 'regina' || p.kind === 'vespa' || p.kind === 'libellula' || p.kind === 'effimera';
        for (const [b, fase] of doppie ? [[3 + i, 0], [5 + i, p.kind === 'libellula' ? 2.2 : 0.5]] : [[3 + i, 0]]) {
          o!.loc[b] = vola ? mul(rx(q * (0.15 + 0.8 * Math.sin(t * rit + id + fase))), rz(q * -0.1)) : mul(rx(q * su * (p.kind === 'libellula' && Math.sin(t * 0.8 + id) > 0.7 ? 0.2 : 1)), rz(q * indietro));
        }
        if (p.kind === 'coccinella' || p.kind === 'cavalletta') {
          // Le ali vere stanno piegate sotto quelle dure.
          o!.sca[3 + i] = vola ? 1 : 0.001;
          o!.loc[5 + i] = vola ? mul(rz(-q * (p.kind === 'coccinella' ? 0.95 : 1.15)), rx(q * 0.45)) : I;
        }
      });
      const pattina = p.kind === 'gerride';
      for (let l = 0; l < 3; l++) LATI.forEach((q, i) => {
        const b = ZAMPE + l * 4 + i * 2;
        if (vola) {
          o!.loc[b] = mul(rz(q * 0.35 * (l ? 1 : -0.3)), rx(-q * 0.55));
          o!.loc[b + 1] = rx(-q * 0.6);
        } else if (p.curl) {
          o!.loc[b] = rx(-q * p.curl * 0.55);
          o!.loc[b + 1] = rx(-q * p.curl * 1.5);
        } else if (pattina) {
          // Remano insieme con le zampe di mezzo.
          o!.loc[b] = l === 1 ? rz(q * 0.55 * Math.sin(w) * p.go) : I;
        } else {
          const e = (l + i) % 2 ? 1 : -1;
          const salta = p.kind === 'cavalletta' && l === 2 ? 0.35 : 1;
          o!.loc[b] = mul(rz(-q * Math.sin(w) * e * 0.33 * p.go * salta), rx(q * Math.max(0, Math.cos(w) * e) * 0.32 * p.go * salta));
          if (p.kind === 'cavalletta' && l === 2 && p.stato === 'canta') o!.loc[b] = ry(0.12 * Math.sin(t * 34 + id));
        }
      });
      o.loc[1] = mul(rz(glance(id, t * 0.9) * 0.3 * (vola || p.curl ? 0 : 1)), ry(0.06 * Math.sin(t * 5 + id)));
      const lungo = p.kind === 'libellula' || p.kind === 'effimera';
      o.loc[2] = ry((vola && !lungo ? 0.22 : 0) + 0.05 * Math.sin(t * (vola ? 5 : 8) + id));
      R = mul(R, mul(ry(vola ? 0.12 + 0.06 * Math.sin(t * 4 + id) : p.kind === 'cavalletta' && p.slancio > 0.2 ? 0.4 * p.slancio : 0), rx(p.curl * Math.PI)));
      const c = f.ossa[0].at;
      const base = p.parete ? PARETE : I;
      return finisci(o, p, mul(base, R), app(base, attorno(R, [0, 0, c[2]], [0, 0, vola ? 0 : p.curl ? c[2] * 0.75 : c[2]])));
    }
  }
  const base = p.parete ? PARETE : I;
  return finisci(o, p, mul(base, R), app(base, pos));
}
/** Copia le ossa: lo scheletro è condiviso da tutta la specie. */
function finisci(o: Ossatura, _p: Piccolo, R: R3, t: V3): Float32Array {
  return o.risolvi(R, t).slice();
}
