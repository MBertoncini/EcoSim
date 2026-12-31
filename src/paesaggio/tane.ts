import * as THREE from 'three';
import { Rng } from '../sim/rng.ts';
import { TAGLIA, type Beast } from '../sim/species.ts';
import { TRACK } from '../sim/paura.ts';
import type { World } from '../sim/world.ts';
import { ALBERO, type Alberi, type Sguardo } from './alberi.ts';
import { LUCE, NEVE, RUMORE, type Luce } from './luce.ts';
import { ALTO, type Rilievo } from '../sim/rilievo.ts';
import { SUOLO } from './terreno.ts';

/** Tane, nidi, covi e grotte: forme vere, con un dentro buio, posate sul terreno o sugli alberi. */

type V3 = [number, number, number];
/** Di che cosa è fatto un pezzo: decide il colore. */
const TERRA = 0;
const SASSO = 1;
const LEGNO = 2;
const FOGLIE = 3;
const ERBA = 4;
const SABBIA = 5;
const MUSCHIO = 6;
const CORTECCIA = 7;
const PAGLIA = 8;

const liscio = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Irregolarità morbida, sempre uguale nello stesso punto. */
const gobbe = (x: number, y: number, z: number): number => Math.sin(x * 1.9 + z * 1.3 + 1) * 0.5 + Math.sin(y * 2.7 - x * 1.1 + 4) * 0.3 + Math.sin(z * 3.1 + y * 1.7) * 0.35;

/** Come si scava una tana: misure della bocca e di ciò che la copre. */
interface Scavo {
  /** Mezza larghezza e altezza della bocca. */
  w: number;
  h: number;
  /** Mezza larghezza e altezza del cumulo. */
  W: number;
  H: number;
  /** Quanto sporge davanti e dietro. */
  avanti: number;
  dietro: number;
  di: number;
  /** Quanta erba ci cresce sopra. */
  verde: number;
  /** Quanto è irregolare. */
  mosso?: number;
  /** Dalla bocca esce acqua: il fondo è il suo letto. */
  acqua?: boolean;
}

/** Una forma in costruzione. La bocca guarda sempre verso +z. */
export class Forma {
  p: number[] = [];
  n: number[] = [];
  /** Materiale, luce che ci arriva, erba o tinta. */
  m: number[] = [];
  ix: number[] = [];
  constructor(readonly r: Rng) {}

  /** Una pelle tesa su righe di punti; `centro` dice da che parte sta il dentro (`verso` -1: si guarda da dentro). */
  pelle(righe: V3[][], centro: (i: number) => V3, verso: number, tinta: (i: number, k: number) => V3): void {
    const o = this.p.length / 3;
    const l = righe[0].length;
    righe.forEach((riga, i) => riga.forEach((c, k) => {
      const [a, b] = [righe[Math.max(0, i - 1)][k], righe[Math.min(righe.length - 1, i + 1)][k]];
      const [d, e] = [riga[Math.max(0, k - 1)], riga[Math.min(l - 1, k + 1)]];
      const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const n = u.cross(new THREE.Vector3(e[0] - d[0], e[1] - d[1], e[2] - d[2]));
      const q = centro(i);
      const via = new THREE.Vector3(c[0] - q[0], c[1] - q[1], c[2] - q[2]);
      if (n.lengthSq() < 1e-9) n.copy(via);
      n.normalize();
      if (n.dot(via) * verso < 0) n.negate();
      this.p.push(...c);
      this.n.push(n.x, n.y, n.z);
      this.m.push(...tinta(i, k));
    }));
    for (let i = 0; i < righe.length - 1; i++) for (let k = 0; k < l - 1; k++) {
      const a = o + i * l + k;
      this.ix.push(a, a + l, a + 1, a + 1, a + l, a + l + 1);
    }
  }

  /** Un cumulo con la sua galleria: il buio in fondo è un fondo vero, non una macchia. */
  scavo(s: Scavo, passi = 11, lati = 14): void {
    const { w, h, W, H, avanti, dietro, di, verde } = s;
    const mosso = s.mosso ?? 0.12;
    const fuori: V3[][] = [];
    const arco = (z: number, lw: number, lh: number, orlo: number, giu = 0): V3[] => {
      const riga: V3[] = [];
      for (let k = -1; k <= lati + 1; k++) {
        const a = (Math.min(lati, Math.max(0, k)) / lati) * Math.PI;
        const g = 1 + mosso * orlo * gobbe((Math.cos(a) * lw * 3) / W, (Math.sin(a) * lh * 3) / H, (z * 3) / W);
        // Ai lati la terra scende sotto il prato, così non resta mai un bordo sospeso.
        if (k < 0 || k > lati) riga.push([Math.cos(a) * (lw * 1.3 + lh * 0.35), -0.35 * H, z - orlo * 0.1 * W]);
        else riga.push([Math.cos(a) * lw * g, Math.max(0, Math.sin(a)) ** 0.85 * lh * g - giu, z]);
      }
      return riga;
    };
    fuori.push(arco(avanti, w * 1.02, h * 1.02, 0), arco(avanti + w * 0.16, w * 1.16, h * 1.12, 0.3));
    for (let i = 0; i <= passi; i++) {
      const t = i / passi;
      const su = t < 0.36 ? mix(h * 1.3, H, liscio(0, 0.36, t)) : H * Math.max(0, Math.cos(((t - 0.36) / 0.64) * 1.5708)) ** 0.75 - 0.25 * H * liscio(0.8, 1, t);
      const largo = t < 0.45 ? mix(w * 1.42, W, liscio(0, 0.45, t)) : W * (1 - 0.5 * liscio(0.45, 1, t));
      // In fondo il cumulo si immerge nel terreno.
      fuori.push(arco(mix(avanti, -dietro, t), largo, su, 1, 0.4 * H * liscio(0.6, 1, t)));
    }
    this.pelle(fuori, (i) => [0, i > passi * 0.5 ? -H : 0, fuori[Math.min(i + 2, fuori.length - 1)][0][2]], 1, (i, k) => [di, i ? (k < 1 || k > lati + 1 ? 0.7 : 1) : 0.62, i < 3 ? verde * 0.3 * i : verde]);
    // La galleria si stringe e si perde nel buio.
    const lungo = (avanti + dietro) * 0.62;
    const dentro: V3[][] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      dentro.push(arco(avanti - t * lungo, w * (1.02 - 0.3 * t), h * (1.02 - 0.32 * t), 0));
    }
    const luce = (i: number): number => 0.62 * (1 - i / 5) ** 1.6;
    this.pelle(dentro, (i) => [0, h * 0.3, dentro[i][0][2]], -1, (i) => [di, luce(i), 0]);
    const f = dentro[5];
    this.pelle([f, f.map((): V3 => [0, 0, f[0][2] - 0.1])], () => [0, h * 0.3, avanti], 1, () => [di, 0, 0]);
    if (!s.acqua) this.pelle(dentro.map((d) => [-1, -0.5, 0, 0.5, 1].map((x): V3 => [x * d[lati + 1][0] * -1.05, Math.min(0.08 * h, 0.5), d[1][2]])), () => [0, -9, 0], 1, (i) => [di === SASSO ? TERRA : di, luce(i), 0]);
  }

  /** La terra buttata fuori scavando: un ventaglio davanti alla bocca. */
  ventaglio(z: number, largo: number, lungo: number, alto: number, di: number): void {
    const righe: V3[][] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      righe.push(Array.from({ length: 19 }, (_, k): V3 => {
        const a = (k / 18) * Math.PI * 2;
        const g = 1 + 0.13 * gobbe(Math.cos(a) * 2, 0, Math.sin(a) * 2 + largo);
        return [Math.cos(a) * t * largo * g, alto * (1 - t * t) * (1 + 0.3 * gobbe(Math.cos(a) * t * 5, 1, Math.sin(a) * t * 5)) - 0.12 * alto * t - 0.06 * t, z + Math.sin(a) * t * lungo * g];
      }));
    }
    this.pelle(righe, () => [0, -99, z], 1, (i) => [di, 0.95, -0.01 - i / 5]);
  }

  sasso(c: V3, g: V3, giro: number, chiaro = 1): void {
    // Pietra spaccata: una palla tagliata da piani a caso, ogni sasso dai suoi.
    const tagli = Array.from({ length: 11 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 11;
      const a = i * 2.4 + giro * 5;
      const l = Math.sqrt(1 - y * y);
      return new THREE.Vector4(Math.cos(a) * l, y, Math.sin(a) * l, 0.66 + 0.2 * (0.5 + 0.5 * Math.sin(giro * 31 + i * 5.3)));
    });
    const s = new THREE.IcosahedronGeometry(1, Math.max(...g) > 2.2 ? 3 : 1);
    const q = s.getAttribute('position');
    const e = new THREE.Euler(giro * 0.3, giro, giro * 0.17);
    const v = new THREE.Vector3();
    const o = this.p.length / 3;
    for (let i = 0; i < q.count; i++) {
      v.fromBufferAttribute(q, i);
      let k = 1.08;
      for (const t of tagli) {
        const d = v.x * t.x + v.y * t.y + v.z * t.z;
        if (d * k > t.w) k = t.w / d;
      }
      k *= 1.14 + 0.05 * gobbe(v.x * 3 + giro, v.y * 3, v.z * 3);
      const n = v.clone();
      v.multiplyScalar(k).multiply(new THREE.Vector3(...g)).applyEuler(e);
      n.divide(new THREE.Vector3(...g)).normalize().applyEuler(e);
      this.p.push(c[0] + v.x, c[1] + v.y, c[2] + v.z);
      this.n.push(n.x, n.y, n.z);
      this.m.push(SASSO, chiaro * (0.72 + 0.28 * Math.min(1, Math.max(0, v.y / g[1] + 1))), 0.5 + 0.5 * Math.sin(giro * 7));
      this.ix.push(o + i);
    }
    s.dispose();
  }

  /** Un ramo, una radice, uno stecco: un tubo che segue i suoi punti. */
  ramo(punti: V3[], raggi: number[], lati: number, di = LEGNO, luce = 1, tinta = 0.5): void {
    const righe = punti.map((c, i): V3[] => {
      const [a, b] = [punti[Math.max(0, i - 1)], punti[Math.min(punti.length - 1, i + 1)]];
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
      const v = new THREE.Vector3().crossVectors(d, u);
      return Array.from({ length: lati + 1 }, (_, k): V3 => {
        const t = (k / lati) * Math.PI * 2;
        const [p, q] = [Math.cos(t) * raggi[i], Math.sin(t) * raggi[i]];
        return [c[0] + u.x * p + v.x * q, c[1] + u.y * p + v.y * q, c[2] + u.z * p + v.z * q];
      });
    });
    this.pelle(righe, (i) => punti[i], 1, () => [di, luce, tinta]);
  }

  /** Una tavola: centro, mezze misure, tinta. */
  asse(c: V3, g: V3, tinta: number): void {
    const s = new THREE.BoxGeometry(g[0] * 2, g[1] * 2, g[2] * 2);
    const [q, n, x] = [s.getAttribute('position'), s.getAttribute('normal'), s.getIndex()!];
    const o = this.p.length / 3;
    for (let i = 0; i < q.count; i++) {
      this.p.push(c[0] + q.getX(i), c[1] + q.getY(i), c[2] + q.getZ(i));
      this.n.push(n.getX(i), n.getY(i), n.getZ(i));
      this.m.push(LEGNO, 1, tinta);
    }
    for (let i = 0; i < x.count; i++) this.ix.push(o + x.getX(i));
    s.dispose();
  }

  /** Una foglia secca, appena accartocciata. */
  foglia(c: V3, n: V3, lungo: number, di = FOGLIE, luce = 1): void {
    const v = new THREE.Vector3(...n).normalize();
    const u = new THREE.Vector3(this.r.range(-1, 1), this.r.range(-1, 1), this.r.range(-1, 1)).cross(v).normalize();
    const w = new THREE.Vector3().crossVectors(u, v);
    const o = this.p.length / 3;
    const t = this.r.next();
    for (const [a, b, h] of [[-1, 0, 0.25], [0, -0.42, 0], [0, 0.42, 0], [1, 0, 0.3]]) {
      this.p.push(c[0] + (u.x * a + w.x * b + v.x * h) * lungo, c[1] + (u.y * a + w.y * b + v.y * h) * lungo, c[2] + (u.z * a + w.z * b + v.z * h) * lungo);
      this.n.push(v.x, v.y, v.z);
      this.m.push(di, luce, t);
    }
    this.ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }

  /** Un filo d'erba, piegato verso `via`. */
  filo(c: V3, via: V3, largo: number, di = ERBA): void {
    const l = Math.hypot(via[0], via[2]) || 1;
    const [a, b] = [(-via[2] / l) * largo, (via[0] / l) * largo];
    const o = this.p.length / 3;
    const t = this.r.next();
    const punti: [V3, number][] = [
      [[c[0] - a, c[1], c[2] - b], 0.45], [[c[0] + a, c[1], c[2] + b], 0.45],
      [[c[0] + via[0] * 0.35 - a * 0.7, c[1] + via[1] * 0.65, c[2] + via[2] * 0.35 - b * 0.7], 0.8], [[c[0] + via[0] * 0.35 + a * 0.7, c[1] + via[1] * 0.65, c[2] + via[2] * 0.35 + b * 0.7], 0.8],
      [[c[0] + via[0], c[1] + via[1], c[2] + via[2]], 1],
    ];
    for (const [q, luce] of punti) {
      this.p.push(...q);
      this.n.push(0, 1, 0);
      this.m.push(di, luce, t);
    }
    this.ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4);
  }
  /** Un ciuffo d'erba attorno a un punto. */
  ciuffo(c: V3, fili: number, alto: number, largo: number): void {
    const { r } = this;
    for (let i = 0; i < fili; i++) {
      const a = r.range(0, 6.28);
      const d = r.range(0, largo);
      const h = alto * r.range(0.6, 1.1);
      this.filo([c[0] + Math.cos(a) * d, c[1] - 0.05 * alto, c[2] + Math.sin(a) * d], [Math.cos(a) * h * 0.4, h, Math.sin(a) * h * 0.4], alto * 0.045);
    }
  }

  /** Una conca intrecciata di stecchi, con il fondo morbido all'altezza zero. */
  nido(raggio: number, orlo: number, sotto: number, stecchi: number, grosso: number, fondo: number): void {
    const { r } = this;
    const giro = (raggi: [number, number][]): V3[][] => raggi.map(([d, y]) => Array.from({ length: 15 }, (_, k): V3 => {
      const a = (k / 14) * Math.PI * 2;
      return [Math.cos(a) * d, y, Math.sin(a) * d];
    }));
    this.pelle(giro([[raggio * 0.35, -sotto], [raggio * 0.8, -sotto * 0.55], [raggio * 0.93, 0], [raggio * 0.88, orlo * 0.8]]), () => [0, 0, 0], 1, (i) => [LEGNO, 0.5 + 0.1 * i, 0.3]);
    this.pelle(giro([[raggio * 0.88, orlo * 0.8], [raggio * 0.66, orlo * 0.35], [raggio * 0.4, 0.02], [0, 0]]), () => [0, orlo * 3, 0], -1, (i) => [fondo, 0.85 - 0.12 * i, 0.5]);
    for (let i = 0; i < stecchi; i++) {
      const t = r.next();
      const a = r.range(0, 6.28);
      const y = mix(-sotto * 0.75, orlo, t);
      const d = raggio * mix(0.72, 1, Math.sqrt(t)) * r.range(0.88, 1.06);
      const via = a + 1.57 + r.range(-0.5, 0.5);
      const l = raggio * r.range(0.4, 0.8);
      const su = r.range(-0.16, 0.2) * raggio;
      const c: V3 = [Math.cos(a) * d, y, Math.sin(a) * d];
      const [dx, dz] = [Math.cos(via) * l, Math.sin(via) * l];
      this.ramo([[c[0] - dx, c[1] - su, c[2] - dz], [c[0] + dx, c[1] + su, c[2] + dz]], [grosso, grosso * 0.55], 3, LEGNO, 0.7 + 0.3 * t, r.next());
    }
  }

  /** Un cavo nel tronco: il labbro di corteccia ricresciuta attorno al buio. Mezza larghezza 1. */
  cavo(alto: number, rilievo: number): void {
    const n = 16;
    const giro = (d: number, z: number): V3[] => Array.from({ length: n + 1 }, (_, k): V3 => {
      const a = (k / n) * Math.PI * 2;
      const g = d * (1 + 0.05 * gobbe(Math.cos(a) * 3, Math.sin(a) * 3, 2));
      const x = Math.cos(a) * g;
      // Segue la rotondità del fusto.
      return [x, Math.sin(a) * g * alto, z + Math.sqrt(Math.max(0, 1.9 - Math.min(1.9, x * x))) - Math.sqrt(1.9)];
    });
    this.pelle([giro(1.45, -0.12), giro(1.24, rilievo * 0.8), giro(1.08, rilievo), giro(0.92, rilievo * 0.6), giro(0.86, 0.06)], () => [0, 0, -2], 1, (i) => [CORTECCIA, [0.9, 1, 1, 0.6, 0.2][i], i > 1 ? 0.9 : 0.4]);
    this.pelle([giro(0.86, 0.06), giro(0.5, 0.05), giro(0, 0.05)], () => [0, 0, -2], 1, (i) => [CORTECCIA, i ? 0 : 0.2, 0.2]);
  }

  /**
   * Quando compare ogni pezzo mentre la casa si costruisce: -1 le pelli, che crescono; 0 sassi e tronchi, che c'erano già;
   * da 0 a 1 stecchi, foglie e fili, dal basso in alto. Un pezzo è tutto ciò che è cucito insieme.
   */
  private ordine(): Float32Array {
    const { p, m, ix } = this;
    const n = p.length / 3;
    const capo = Int32Array.from({ length: n }, (_, i) => i);
    const cerca = (i: number): number => {
      while (capo[i] !== i) i = capo[i] = capo[capo[i]];
      return i;
    };
    for (let i = 0; i < ix.length; i += 3) for (const k of [1, 2]) capo[cerca(ix[i + k])] = cerca(ix[i]);
    const pezzi = new Map<number, { n: number; y: number }>();
    for (let i = 0; i < n; i++) {
      const c = cerca(i);
      const o = pezzi.get(c);
      if (o) {
        o.n++;
        o.y = Math.min(o.y, p[i * 3 + 1]);
      } else pezzi.set(c, { n: 1, y: p[i * 3 + 1] });
    }
    const minuti = [...pezzi.values()].filter((o) => o.n < 40);
    const [giu, su] = [Math.min(...minuti.map((o) => o.y)), Math.max(...minuti.map((o) => o.y))];
    const quando = new Map([...pezzi].map(([c, o], i) => {
      const di = m[c * 3];
      const caso = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
      const v = o.n >= 40 ? (di === SASSO ? 0 : -1) : di === SASSO || di === CORTECCIA || di === SABBIA ? 0 : 0.06 + 0.9 * (0.65 * ((o.y - giu) / (su - giu || 1)) + 0.35 * (caso - Math.floor(caso)));
      return [c, v];
    }));
    return Float32Array.from({ length: n }, (_, i) => quando.get(cerca(i))!);
  }

  geometria(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('fatto', new THREE.Float32BufferAttribute(this.m, 3));
    g.setAttribute('ordine', new THREE.BufferAttribute(this.ordine(), 1));
    g.setIndex(this.ix);
    return g;
  }
}

/** Foglie sparse su una cupola. */
function copri(f: Forma, n: number, W: number, H: number, z0: number, z1: number, lungo: number, bocca: number): void {
  for (let i = 0; i < n; i++) {
    const a = f.r.range(0, 6.28);
    const y = f.r.next() ** 0.8;
    const o = Math.sqrt(1 - y * y);
    const v: V3 = [Math.cos(a) * o, y, Math.sin(a) * o];
    // La bocca resta libera.
    if (v[2] > 0.45 && Math.abs(v[0] * W) < bocca && y * H < bocca * 1.5) continue;
    f.foglia([v[0] * W * 1.02, v[1] * H * 1.02 + 0.03, v[2] > 0 ? v[2] * z1 : v[2] * z0], [v[0] + f.r.range(-0.4, 0.4), v[1] + 0.35, v[2] + f.r.range(-0.4, 0.4)], lungo * f.r.range(0.7, 1.25), FOGLIE, 0.65 + 0.35 * y);
  }
}
/** Un letto d'erba schiacciata, con l'orlo ancora in piedi. */
function letto(f: Forma, rx: number, rz: number, alto: number, fili: number): void {
  const righe = [0, 0.4, 0.75, 1].map((t, i) => Array.from({ length: 17 }, (_, k): V3 => {
    const a = (k / 16) * Math.PI * 2;
    return [Math.cos(a) * rx * t, [0.1, 0.12, 0.25, -0.1][i] * alto, Math.sin(a) * rz * t];
  }));
  f.pelle(righe, () => [0, -99, 0], 1, (i) => [ERBA, 0.4 + 0.1 * i, 0.6]);
  for (let i = 0; i < fili; i++) {
    const a = f.r.range(0, 6.28);
    const orlo = i % 2 !== 0;
    const d = orlo ? f.r.range(0.86, 1.18) : f.r.range(0.1, 0.8);
    const c: V3 = [Math.cos(a) * rx * d, 0.05, Math.sin(a) * rz * d];
    const h = alto * f.r.range(0.7, 1.15);
    // Davanti l'orlo è aperto: di lì si entra.
    if (orlo && Math.sin(a) > 0.75) continue;
    if (orlo) f.filo(c, [Math.cos(a) * h * 0.55, h, Math.sin(a) * h * 0.55], 0.09 * Math.sqrt(alto));
    else {
      // Fili piegati dal peso, più o meno tutti dalla stessa parte.
      const g = 0.6 + f.r.gauss() * 0.7;
      f.filo([c[0] * 0.9, 0.16 * alto, c[2] * 0.9], [Math.cos(g) * h * 0.55, alto * 0.12, Math.sin(g) * h * 0.55], 0.07 * Math.sqrt(alto), i % 8 ? ERBA : PAGLIA);
    }
  }
}

interface Modello {
  fai: (f: Forma) => void;
  /** Mezza misura: serve a scartare chi non si vede. */
  r: number;
  /** Quanto si adagia sul terreno: 1 lo segue punto per punto, 0 resta rigido. */
  adagio: number;
  /** Quanta terra nuda c'è attorno. */
  spoglio?: number;
}

/** Le forme, in unità di mondo e in proporzione a chi ci abita. */
export const MODELLI = {
  topo: { r: 2.6, adagio: 1, spoglio: 1.6, fai: (f) => {
    f.scavo({ w: 0.62, h: 0.8, W: 1.5, H: 1.35, avanti: 0.7, dietro: 1.7, di: TERRA, verde: 0.55, mosso: 0.16 }, 8, 12);
    f.ventaglio(1.5, 1.25, 1.1, 0.24, TERRA);
    // Gusci di ghianda e semi rosicchiati sulla soglia.
    for (let i = 0; i < 5; i++) f.foglia([f.r.range(-1, 1), 0.27, f.r.range(1.1, 2.1)], [0, 1, 0.2], 0.17);
    for (const [x, y, z] of [[-1.4, 0.2, 0.1], [1.45, 0.2, -0.3], [0.3, 0.2, -1.7], [-0.5, 1.1, -0.4], [0.5, 1.15, -0.1], [0.1, 0.9, -0.9]]) f.ciuffo([x, y, z], 6, 1.2, 0.35);
  } },
  marmotta: { r: 5.4, adagio: 1, spoglio: 3.6, fai: (f) => {
    f.scavo({ w: 1.35, h: 1.75, W: 3.3, H: 2.75, avanti: 1.7, dietro: 3.6, di: TERRA, verde: 0.85 });
    f.ventaglio(3.6, 2.9, 2.5, 0.6, TERRA);
    f.sasso([-2.1, 0.5, 1.7], [1, 0.8, 0.9], 1);
    f.sasso([2.2, 0.4, 1.9], [0.8, 0.65, 0.9], 2.4);
    // Il sasso piatto dove la sentinella si alza in piedi.
    f.sasso([-0.4, 2.7, -0.5], [1.5, 0.42, 1.1], 0.5);
    f.sasso([2.6, 0.2, 4.2], [0.5, 0.35, 0.45], 3.3);
    for (let i = 0; i < 7; i++) f.ciuffo([f.r.range(-2.8, 2.8), 0.7, f.r.range(-3, -0.6)], 6, 1.5, 0.45);
  } },
  volpe: { r: 9.5, adagio: 1, spoglio: 6, fai: (f) => {
    f.scavo({ w: 2.2, h: 3.1, W: 5.4, H: 4.9, avanti: 2.8, dietro: 5.2, di: TERRA, verde: 0.8 }, 13, 18);
    f.ventaglio(5.6, 4.6, 3.6, 0.75, TERRA);
    // Le radici fanno da architrave.
    f.ramo([[-4.8, -0.3, 1], [-3.2, 2.2, 2.7], [-1.3, 3.8, 3.1], [1, 4, 3], [3, 2.6, 2.9], [3.9, -0.3, 3.7]], [0.5, 0.48, 0.42, 0.36, 0.28, 0.15], 6, CORTECCIA);
    f.ramo([[1.2, 5, -1], [0.7, 4.7, 1.6], [-0.7, 3.5, 3.3], [-1, 2.3, 3.4]], [0.42, 0.34, 0.2, 0.05], 5, CORTECCIA);
    f.ramo([[3.4, 3.2, -1], [3.2, 3, 1.7], [2.4, 1.5, 3.5], [3, -0.2, 4.6]], [0.4, 0.3, 0.2, 0.08], 5, CORTECCIA);
    f.ramo([[-2, 4.3, 0.8], [-1.6, 3.6, 3], [-1.7, 2.4, 3.3]], [0.22, 0.14, 0.03], 4, CORTECCIA);
    f.sasso([-3.4, 0.5, 3.9], [0.9, 0.75, 0.8], 1.3);
    for (let i = 0; i < 10; i++) f.ciuffo([f.r.range(-3.6, 3.6), 2, f.r.range(-4, 0.4)], 6, 2, 0.7);
  } },
  lupo: { r: 12.5, adagio: 0.9, spoglio: 7.5, fai: (f) => {
    f.scavo({ w: 2.8, h: 4.2, W: 7, H: 6.3, avanti: 3.4, dietro: 7, di: TERRA, verde: 0.7 }, 13, 18);
    f.ventaglio(7, 5.6, 4.3, 0.7, TERRA);
    // Un lastrone appoggiato su due massi.
    f.sasso([0.2, 5.4, 2.4], [5, 1.05, 2.7], 0.12);
    f.sasso([-4.4, 1.8, 3], [1.8, 2.9, 2.1], 0.7);
    f.sasso([4.6, 1.6, 2.9], [1.9, 2.7, 2.2], 2.1);
    f.sasso([-6.3, 0.6, 4.8], [1.3, 1, 1.2], 3.2);
    f.sasso([5.6, 0.3, 6], [0.9, 0.7, 0.8], 4.1);
    f.sasso([2.6, 5.6, -2.6], [2, 1.2, 1.7], 5);
    // Ossa rosicchiate dai lupacchiotti.
    f.ramo([[1.7, 0.8, 6.6], [2.8, 0.85, 7.3]], [0.13, 0.13], 4, SABBIA, 1, 1);
    f.ramo([[-2, 0.8, 7.6], [-1.2, 0.8, 7.1]], [0.1, 0.1], 4, SABBIA, 1, 1);
    for (let i = 0; i < 11; i++) f.ciuffo([f.r.range(-5, 5), 2.7, f.r.range(-5.5, -0.6)], 6, 2.2, 0.9);
  } },
  orso: { r: 16, adagio: 0.85, spoglio: 9, fai: (f) => {
    f.scavo({ w: 4.3, h: 6.1, W: 9.6, H: 9, avanti: 4.4, dietro: 9.5, di: TERRA, verde: 0.75 }, 15, 20);
    f.ventaglio(9, 7.2, 5, 0.7, TERRA);
    // Un tronco caduto fa da architrave, con le radici ancora attaccate.
    f.ramo([[-10, 5.4, 3.6], [-5, 7, 4.2], [0, 7.5, 4.4], [5, 7.2, 4.1], [9.6, 5.8, 3.2]], [0.9, 1.15, 1.2, 1.1, 0.95], 9, CORTECCIA);
    for (const [y, z] of [[7.4, 5], [5, 5.4], [3.6, 3], [6.6, 1.8]]) f.ramo([[-9.6, 5.4, 3.6], [-11, mix(5.4, y, 0.7), mix(3.6, z, 0.7)], [-12, y, z]], [0.5, 0.3, 0.06], 4, CORTECCIA);
    f.sasso([-6.4, 2.4, 3.6], [2.7, 3.8, 2.8], 0.4);
    f.sasso([6.7, 2.2, 3.5], [2.8, 3.5, 2.6], 1.9);
    f.sasso([-8.6, 0.8, 6.4], [1.6, 1.3, 1.5], 2.8);
    f.sasso([8.2, 0.5, 6.6], [1.2, 1, 1.4], 3.9);
    f.sasso([-3, 8.4, -2.6], [2.6, 1.5, 2.2], 5.2);
    f.ramo([[4, 8.2, 0], [3.2, 6.9, 5], [2.9, 4.8, 5.3], [3.2, 3.7, 5.2]], [0.4, 0.3, 0.16, 0.04], 5, CORTECCIA);
    f.ramo([[-1.5, 8.6, 1], [-1.8, 6.6, 5.4], [-1.6, 5, 5.3]], [0.32, 0.2, 0.04], 5, CORTECCIA);
    for (let i = 0; i < 26; i++) f.foglia([f.r.range(-5, 5), 0.75, f.r.range(4, 11)], [f.r.range(-0.3, 0.3), 1, 0], 0.5);
    for (let i = 0; i < 14; i++) f.ciuffo([(i % 2 ? 1 : -1) * f.r.range(5.6, 7.6), 4, f.r.range(-6, 0)], 6, 2.4, 1.2);
  } },
  riccio: { r: 4.6, adagio: 1, spoglio: 2, fai: (f) => {
    f.scavo({ w: 1.1, h: 1.35, W: 3.2, H: 2.7, avanti: 2.2, dietro: 3, di: FOGLIE, verde: 0.4 });
    copri(f, 190, 3.35, 2.75, 3.2, 2.7, 0.52, 1.15);
    for (let i = 0; i < 26; i++) {
      const a = f.r.range(0, 6.28);
      f.foglia([Math.cos(a) * f.r.range(3, 4.4), 0.12, Math.sin(a) * f.r.range(3, 4.4)], [0, 1, 0], 0.45);
    }
    for (const [x, z, g] of [[-1.8, 0.8, 0.4], [1.4, -0.6, 2.2], [0.3, 1.3, 1.2]]) f.ramo([[x - Math.cos(g) * 1.9, 1.7, z - Math.sin(g) * 1.9], [x, 2.7, z], [x + Math.cos(g) * 1.8, 1.8, z + Math.sin(g) * 1.8]], [0.13, 0.11, 0.05], 4);
  } },
  biscia: { r: 2.6, adagio: 1, spoglio: 1, fai: (f) => {
    f.scavo({ w: 0.5, h: 0.5, W: 1.8, H: 1.1, avanti: 1.2, dietro: 1.7, di: FOGLIE, verde: 0.15 }, 8, 12);
    copri(f, 90, 1.9, 1.15, 1.8, 1.55, 0.36, 0.55);
    f.sasso([1.6, 0.2, 0.9], [0.6, 0.42, 0.5], 1.1);
    f.sasso([-1.5, 0.2, 1.1], [0.45, 0.35, 0.5], 2.6);
    f.ramo([[-1.6, 0.8, -0.5], [0, 1.25, 0.2], [1.5, 0.7, -0.2]], [0.09, 0.08, 0.04], 4);
  } },
  cinghiale: { r: 8, adagio: 1, spoglio: 5.5, fai: (f) => {
    // La lestra: un letto di foglie in una conca, chiuso da frasche.
    const righe = [0, 0.45, 0.72, 0.86, 1.05].map((t, i) => Array.from({ length: 21 }, (_, k): V3 => {
      const a = (k / 20) * Math.PI * 2;
      const orlo = 1 - 0.7 * liscio(0.5, 0.95, Math.sin(a));
      return [Math.cos(a) * 6.6 * t, [0.25, 0.35, 1.2, 1.35, -0.4][i] * (i > 1 ? orlo : 1) * (1 + 0.2 * gobbe(Math.cos(a) * 3, 0, Math.sin(a) * 3)), Math.sin(a) * 5.2 * t];
    }));
    f.pelle(righe, () => [0, -99, 0], 1, (i) => [FOGLIE, [0.6, 0.62, 0.8, 1, 0.8][i], 0.35]);
    for (let i = 0; i < 150; i++) {
      const a = f.r.range(0, 6.28);
      const d = Math.sqrt(f.r.next()) * 1.08;
      f.foglia([Math.cos(a) * 6.6 * d, d > 0.6 && Math.sin(a) < 0.6 ? 1.35 * (1 - Math.abs(d - 0.8) * 2.4) + 0.22 : 0.55, Math.sin(a) * 5.2 * d], [f.r.range(-0.5, 0.5), 1, f.r.range(-0.5, 0.5)], f.r.range(0.5, 0.9), FOGLIE, d < 0.6 ? 0.85 : 1);
    }
    for (let i = 0; i < 30; i++) {
      const a = f.r.range(2.3, 7.1);
      const [x, z] = [Math.cos(a) * 5.4, Math.sin(a) * 4.2];
      const g = a + 1.57 + f.r.range(-0.6, 0.6);
      const l = f.r.range(1.4, 3);
      f.ramo([[x - Math.cos(g) * l, 0.6, z - Math.sin(g) * l], [x, f.r.range(1.3, 2.3), z], [x + Math.cos(g) * l, f.r.range(0.8, 2.2), z + Math.sin(g) * l]], [0.16, 0.13, 0.04], 4, LEGNO, 1, f.r.next());
    }
  } },
  covo: { r: 4, adagio: 1, fai: (f) => letto(f, 2.7, 2, 2.5, 210) },
  giaciglio: { r: 6, adagio: 1, fai: (f) => letto(f, 4.6, 3.4, 2.7, 340) },
  sassi: { r: 2.6, adagio: 0.8, spoglio: 0.9, fai: (f) => {
    // Lastre appoggiate l'una all'altra, con una fessura buia in mezzo.
    f.scavo({ w: 0.6, h: 0.55, W: 1.3, H: 0.95, avanti: 0.7, dietro: 1.2, di: SASSO, verde: 0 }, 6, 8);
    f.sasso([-1.15, 0.4, 0.35], [0.75, 0.75, 0.95], 0.6);
    f.sasso([1.15, 0.35, 0.3], [0.7, 0.65, 1], 2);
    f.sasso([0.05, 1.12, 0.15], [1.6, 0.34, 1.15], 0.25);
    f.sasso([0.3, 0.5, -1.1], [1.1, 0.7, 0.6], 3.5);
    f.sasso([1.7, 0.1, 1.3], [0.4, 0.26, 0.35], 4.4);
    f.sasso([-1.6, 0.1, 1.4], [0.3, 0.22, 0.3], 5.1);
    f.ciuffo([-1.7, 0, -0.5], 7, 1.5, 0.3);
  } },
  cunicolo: { r: 4, adagio: 1, spoglio: 1.4, fai: (f) => {
    // Un gradino di sabbia nella riva: davanti è a picco, dietro torna prato. Vicini, i gradini fanno una parete sola.
    f.scavo({ w: 0.62, h: 0.95, W: 2.7, H: 1.5, avanti: 0.7, dietro: 3.6, di: SABBIA, verde: 0.8, mosso: 0.2 }, 10, 14);
    f.ventaglio(1.3, 1.6, 0.9, 0.2, SABBIA);
    for (const [x, y, z] of [[-1.5, 1, 0], [0.2, 1.4, -0.5], [1.6, 0.9, -0.2], [-0.7, 1.1, -1.6], [1, 0.9, -1.8]]) f.ciuffo([x, y, z], 6, 1.2, 0.5);
  } },
  piattaforma: { r: 5.6, adagio: 0, fai: (f) => f.nido(4.2, 0.95, 2.6, 130, 0.13, PAGLIA) },
  corvo: { r: 3.4, adagio: 0, fai: (f) => f.nido(2.7, 0.9, 1.6, 85, 0.085, PAGLIA) },
  rupe: { r: 10, adagio: 0, fai: (f) => {
    // Uno spuntone di roccia, e sopra il nido che ogni anno si alza.
    f.sasso([0, 1.4, 0], [6, 5.2, 5], 0.3);
    f.sasso([0.3, -4.5, 0.6], [5.6, 6.5, 5.2], 5.7);
    f.sasso([-4.4, -0.8, 1.6], [3.6, 4, 3.4], 1.4);
    f.sasso([4.6, -1, 0.8], [3.4, 3.8, 3.7], 2.6);
    f.sasso([0.8, -1.6, 4.4], [4, 3.2, 3], 3.9);
    f.sasso([0.4, -1, -4.2], [4.4, 5, 3.2], 4.8);
    const da = f.p.length;
    f.nido(4.3, 1.1, 2.4, 120, 0.15, PAGLIA);
    for (let i = da + 1; i < f.p.length; i += 3) f.p[i] += 7.5;
  } },
  scoiattolo: { r: 3, adagio: 0, fai: (f) => {
    // Una palla di rametti e foglie, con l'ingresso di lato.
    const palla = Array.from({ length: 9 }, (_, i) => Array.from({ length: 15 }, (_, k): V3 => {
      const [b, a] = [(i / 8) * Math.PI, (k / 14) * Math.PI * 2];
      const g = 1.75 * (1 + 0.08 * gobbe(Math.cos(a) * 3, b * 3, Math.sin(a) * 3));
      return [Math.sin(b) * Math.cos(a) * g, Math.cos(b) * g * 0.9, Math.sin(b) * Math.sin(a) * g];
    }));
    f.pelle(palla, () => [0, 0, 0], 1, (i) => [FOGLIE, 0.9 - 0.05 * i, 0.25]);
    for (let i = 0; i < 110; i++) {
      const v = new THREE.Vector3(f.r.gauss(), f.r.gauss(), f.r.gauss()).normalize();
      if (v.z > 0.8) continue;
      if (i % 2) f.foglia([v.x * 1.85, v.y * 1.68, v.z * 1.85], [v.x, v.y, v.z], f.r.range(0.3, 0.55), FOGLIE, 0.8 + 0.2 * v.y);
      else {
        const t = new THREE.Vector3(f.r.gauss(), f.r.gauss() * 0.5, f.r.gauss()).cross(v).normalize().multiplyScalar(f.r.range(0.7, 1.4));
        f.ramo([[v.x * 1.8 - t.x, v.y * 1.65 - t.y, v.z * 1.8 - t.z], [v.x * 1.95, v.y * 1.8, v.z * 1.95], [v.x * 1.8 + t.x, v.y * 1.65 + t.y, v.z * 1.8 + t.z]], [0.06, 0.06, 0.03], 3, LEGNO, 0.9, f.r.next());
      }
    }
    const da = f.p.length;
    f.cavo(1, 0.25);
    for (let i = da; i < f.p.length; i += 3) [f.p[i], f.p[i + 1], f.p[i + 2]] = [f.p[i] * 0.62, f.p[i + 1] * 0.62, f.p[i + 2] * 0.62 + 1.72];
    for (let i = f.m.length - (f.p.length - da); i < f.m.length; i += 3) f.m[i] = LEGNO;
  } },
  pettirosso: { r: 3.4, adagio: 0, fai: (f) => {
    // Una coppa di muschio e foglie, mezza coperta.
    const giro = (d: number, y: number, z = 0): V3[] => Array.from({ length: 15 }, (_, k): V3 => {
      const a = (k / 14) * Math.PI * 2;
      const g = 1 + 0.07 * gobbe(Math.cos(a) * 4, y * 3, Math.sin(a) * 4);
      return [Math.cos(a) * d * g, y, z + Math.sin(a) * d * g];
    });
    f.pelle([giro(0.4, -0.7), giro(1, -0.35), giro(1.2, 0.2), giro(1.05, 0.5)], () => [0, 0, 0], 1, (i) => [MUSCHIO, 0.65 + 0.12 * i, 0.5]);
    f.pelle([giro(1.05, 0.5), giro(0.75, 0.25), giro(0.4, 0.02), giro(0, 0)], () => [0, 3, 0], -1, (i) => [PAGLIA, 0.7 - 0.1 * i, 0.3]);
    // Sta tra l'edera e il muschio che salgono sul tronco.
    for (let i = 0; i < 90; i++) {
      const y = f.r.range(-3.2, 2.1);
      const x = f.r.gauss() * (1.05 - 0.2 * y);
      f.foglia([x, y, -0.95 - 0.1 * x * x + (y < -0.5 ? f.r.range(0, 0.9 - 0.2 * y) : f.r.range(0, 0.25))], [f.r.range(-0.4, 0.4), 0.5, 1], f.r.range(0.28, 0.5), i % 6 ? MUSCHIO : FOGLIE, y < -0.4 ? 0.65 : 0.95);
    }
    for (let i = 0; i < 40; i++) {
      const a = f.r.range(0, 6.28);
      const y = f.r.range(-0.4, 0.5);
      f.foglia([Math.cos(a) * 1.15, y, Math.sin(a) * 1.15], [Math.cos(a), 0.3, Math.sin(a)], 0.28, i % 3 ? MUSCHIO : FOGLIE, 0.8);
    }
  } },
  cavo: { r: 1.8, adagio: 0, fai: (f) => f.cavo(1.12, 0.3) },
  fessura: { r: 2.6, adagio: 0, fai: (f) => f.cavo(1.75, 0.36) },
  grotta: { r: 21, adagio: 0.7, spoglio: 8, fai: (f) => {
    f.scavo({ w: 5.6, h: 7.4, W: 13, H: 12, avanti: 4.5, dietro: 12, di: SASSO, verde: 0, mosso: 0.2 }, 15, 20);
    f.sasso([0.4, 10, 2.6], [8.4, 2.9, 4.6], 0.15);
    f.sasso([-8.2, 3.4, 3.2], [3.6, 6, 4.2], 0.9);
    f.sasso([8.6, 3, 3], [3.9, 5.4, 4], 2.3);
    f.sasso([-11.6, 0.6, 5.4], [2.8, 2.6, 2.6], 3.4);
    f.sasso([11, 0.2, 6.2], [2.3, 1.9, 2.2], 4.6);
    f.sasso([4.4, 12, -3], [4.6, 2.4, 4], 5.6);
    f.sasso([-5, 11, -4], [4.6, 2.8, 4.4], 1.8);
    f.sasso([-3.9, 0.1, 8.6], [1.2, 0.8, 1], 2.9);
    f.sasso([4.6, 0, 10], [0.9, 0.6, 0.8], 0.9);
    // Stalattiti sotto la volta, appena dentro.
    for (const [x, y, l] of [[-3, 6.3, 1.7], [-1.4, 7.2, 1.1], [0.7, 7.3, 2], [2.4, 6.8, 1.3], [3.7, 5.6, 1.5]]) f.ramo([[x, y + 0.6, 3.6], [x, y - l * 0.5, 3.6], [x, y - l, 3.6]], [0.42, 0.24, 0.03], 5, SASSO, 0.6);
    for (let i = 0; i < 9; i++) f.ciuffo([f.r.range(-9, 9), 8 - 0.5 * i, f.r.range(-8, -3)], 7, 2.4, 1);
  } },
  risorgiva: { r: 14, adagio: 0.7, fai: (f) => {
    f.scavo({ w: 3.6, h: 3.4, W: 8.6, H: 6.6, avanti: 3, dietro: 8, di: SASSO, verde: 0, mosso: 0.2, acqua: true }, 13, 18);
    f.sasso([0, 5.2, 1.8], [5.4, 1.7, 3], 0.2);
    f.sasso([-5.6, 1.4, 2.4], [2.4, 3.2, 2.7], 1);
    f.sasso([5.7, 1.2, 2.2], [2.5, 2.9, 2.6], 2.5);
    f.sasso([-7, 0.2, 5], [1.5, 1.2, 1.4], 4);
    f.sasso([6.8, 0.1, 5.2], [1.3, 1, 1.2], 5.2);
    for (let i = 0; i < 34; i++) f.foglia([f.r.range(-4.6, 4.6), f.r.range(4.4, 6.8), f.r.range(2, 4.4)], [f.r.range(-0.5, 0.5), 0.8, 0.6], 0.6, MUSCHIO);
  } },
  inghiottitoio: { r: 9, adagio: 0.9, fai: (f) => {
    // Un pozzo tra i massi: l'acqua ci cade dentro e sparisce.
    const giro = (d: number, y: number): V3[] => Array.from({ length: 19 }, (_, k): V3 => {
      const a = (k / 18) * Math.PI * 2;
      const g = 1 + 0.12 * gobbe(Math.cos(a) * 3, 0, Math.sin(a) * 3);
      return [Math.cos(a) * d * g, y, Math.sin(a) * d * 0.8 * g];
    });
    f.pelle([giro(5.6, 0.1), giro(4.6, 0.75), giro(3.7, 0.6), giro(2.6, 0.35), giro(0, 0.3)], () => [0, -99, 0], 1, (i) => [SASSO, [0.8, 0.9, 0.35, 0, 0][i], 0.2]);
    for (let i = 0; i < 9; i++) {
      const a = 0.9 + (i / 9) * 5.6;
      const s = f.r.range(1.1, 2.1);
      f.sasso([Math.cos(a) * 5.2, s * 0.35, Math.sin(a) * 4.3], [s * 1.1, s, s], i * 1.7);
    }
  } },
  alveare: { r: 4.4, adagio: 0.2, spoglio: 2.4, fai: (f) => {
    // Un'arnia di paglia intrecciata, a giri, su un'asse.
    const righe: V3[][] = [];
    const giri = 9;
    for (let i = 0; i <= giri * 4; i++) {
      const t = i / (giri * 4);
      const d = 2.9 * Math.sqrt(Math.max(0, 1 - t ** 2.6)) + 0.13 * Math.abs(Math.sin(t * giri * Math.PI));
      righe.push(Array.from({ length: 21 }, (_, k): V3 => [Math.cos((k / 20) * 6.2832) * d, 0.75 + t * 4.9, Math.sin((k / 20) * 6.2832) * d]));
    }
    f.pelle(righe, () => [0, 1, 0], 1, (i) => [PAGLIA, 0.45 + 0.55 * Math.abs(Math.sin((i / 4) * Math.PI)), 0.8]);
    const da = f.p.length;
    f.cavo(0.8, 0.2);
    for (let i = da; i < f.p.length; i += 3) [f.p[i], f.p[i + 1], f.p[i + 2]] = [f.p[i] * 0.62, f.p[i + 1] * 0.62 + 1.5, f.p[i + 2] * 0.62 + 3.16];
    for (let i = f.m.length - (f.p.length - da); i < f.m.length; i += 3) f.m[i] = PAGLIA;
    for (let i = -2; i <= 2; i++) f.asse([i * 1.3, 0.55, 0.25], [0.61, 0.17, 3.6 + 0.12 * Math.sin(i * 5)], 0.5 + i * 0.12);
    for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.6], [2.4, 2.6]]) f.ramo([[x, 0.5, z], [x, -1.2, z]], [0.35, 0.35], 5);
  } },
  formicaio: { r: 3.2, adagio: 1, spoglio: 2.2, fai: (f) => {
    const righe = Array.from({ length: 9 }, (_, i) => Array.from({ length: 19 }, (_, k): V3 => {
      const [t, a] = [i / 8, (k / 18) * Math.PI * 2];
      const g = 1 + 0.08 * gobbe(Math.cos(a) * 3, t * 4, Math.sin(a) * 3);
      return [Math.cos(a) * 2.6 * t * g, 2.7 * Math.cos(t * 1.62) * g, Math.sin(a) * 2.6 * t * g];
    }));
    f.pelle(righe, () => [0, 0, 0], 1, (i) => [FOGLIE, 1 - i * 0.04, 0.22]);
    // Aghi e stecchi, e qualche ingresso.
    for (let i = 0; i < 150; i++) {
      const [a, t] = [f.r.range(0, 6.28), Math.sqrt(f.r.next())];
      const [x, y, z] = [Math.cos(a) * 2.6 * t, 2.7 * Math.cos(t * 1.6) + 0.06, Math.sin(a) * 2.6 * t];
      const g = f.r.range(0, 6.28);
      const l = f.r.range(0.2, 0.5);
      f.ramo([[x - Math.cos(g) * l, y + 0.05, z - Math.sin(g) * l], [x + Math.cos(g) * l, y + f.r.range(-0.15, 0.15), z + Math.sin(g) * l]], [0.035, 0.025], 3, i % 3 ? PAGLIA : LEGNO, 1, f.r.next());
    }
    for (const [a, t] of [[1.3, 0.45], [2, 0.7], [0.7, 0.75], [4.4, 0.5]]) f.sasso([Math.cos(a) * 2.62 * t, 2.72 * Math.cos(t * 1.6), Math.sin(a) * 2.62 * t], [0.17, 0.13, 0.17], a, 0);
  } },
} satisfies Record<string, Modello>;
export type Nome = keyof typeof MODELLI;

/** Quale forma ha la casa di ogni specie. Chi non c'è non ne costruisce. */
export const CASA: Partial<Record<Beast, Nome>> = {
  topo: 'topo', marmotta: 'marmotta', volpe: 'volpe', lupo: 'lupo', orso: 'orso', riccio: 'riccio', biscia: 'biscia', cinghiale: 'cinghiale',
  lepre: 'covo', capriolo: 'giaciglio', lucertola: 'sassi', vipera: 'sassi', rondine: 'cunicolo', gruccione: 'cunicolo',
  cicogna: 'piattaforma', corvo: 'corvo', aquila: 'rupe', scoiattolo: 'scoiattolo', pettirosso: 'pettirosso', cinciallegra: 'cavo', picchio: 'cavo', allocco: 'fessura',
};

const VS = `
attribute vec3 fatto;attribute float ordine;attribute vec4 iA,iB;attribute vec3 iC;varying float vR;varying vec3 vP,vN,vM;varying vec2 vV;uniform float uTempo;uniform sampler2D uQ;uniform vec2 uMondo;${NEVE}
void main(){
 // iB: giro, quanto si adagia, altezza sull'albero, tinta.
 float c=cos(iB.x),s=sin(iB.x);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
 // iC: quanto è costruita, quanto è in buono stato, di quanto sta sotto terra prima che la si scavi (0: è un nido).
 float f=iC.x,regge=f*(.35+.65*smoothstep(0.,.7,iC.y));
 if(ordine>0.&&ordine>regge||f<=0.){gl_Position=vec4(2.,2.,2.,1.);vP=vN=vM=vec3(0.);vV=vec2(0.);vR=1.;return;}
 // Un nido fatto a metà, o che si disfa, è pieno di buchi.
 vec3 q=position;vM=fatto;vR=iC.z>0.||ordine>=0.?1.:regge;
 if(iC.z>0.){
  // All'inizio è una buca bassa; il cumulo cresce con la terra buttata fuori. L'erba ci torna quando nessuno scava più.
  float meno=1.-f;q*=mix(.42,1.,f);q.y-=(meno*meno*meno*.42+.1*(1.-iC.y))*iC.z;
  if(fatto.z>0.&&ordine<0.)vM.z*=smoothstep(.75,1.,f);
 }else if(ordine<0.){float k=mix(.45,1.,smoothstep(0.,.7,f));q.xz*=k;if(position.y<6.)q.y*=k;}
 vec3 p=R*q*iA.w;vec3 w=iA.xyz+p;
 if(iB.y>0.)w.y+=(texture2D(uQ,w.xz/uMondo).r-texture2D(uQ,iA.xz/uMondo).r)*iB.y;
 // I nidi dondolano con il loro albero.
 float alto=iB.z/${ALBERO}.,raffica=sin(uTempo*.7+iA.x*.02+iA.z*.013)*.5+.5;
 w.x+=alto*alto*(sin(uTempo*1.1+iA.x*.1)*.5+raffica)*1.1;
 vP=w;vN=normalize(R*normal);vV=vec2(iB.w,neveA(iA.y/${ALTO}.));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const FS = `
precision highp float;varying vec3 vP,vN,vM;varying vec2 vV;varying float vR;uniform float uTaglio;${RUMORE}${LUCE}${SUOLO.replace(NEVE, 'uniform vec4 uStagione;')}
void main(){
 if(vP.y<uTaglio)discard;
 if(vR<.98&&noise(vP.xz*2.3+vP.y*2.9)>vR*1.15-.08)discard;
 vec3 n=normalize(vN);vec2 w=vP.xz,u=w/uMondo;float ao=vM.y,t=vM.z;int m=int(vM.x+.5);
 float r=fbm(w*.9+vP.y*.8),r2=noise(w*2.6+vP.y*3.1);vec4 a=texture2D(uA,u),b=texture2D(uB,u);vec3 c;
 // Il ventaglio di terra si sfrangia nel prato.
 if(t<0.){if(hash(gl_FragCoord.xy*.61)>smoothstep(1.,.5,(r-.5)*1.1-t))discard;t=0.;}
 vec4 pend=suoloA(vP);float brullo=max(smoothstep(.6,1.05,length(pend.xy)),smoothstep(.4,.7,a.b));
 vec3 suolo=mix(mix(vec3(.23,.145,.075),vec3(.37,.25,.14),r),vec3(.56,.38,.20),a.g*.75);suolo=mix(suolo,vec3(.40,.33,.27)*(.75+.5*r),brullo*.7);
 if(m==0||m==5){
  c=m==0?suolo:mix(vec3(.50,.36,.20),vec3(.70,.55,.33),r*.7+.3*noise(vec2(vP.y*3.4,r*2.)));
  // Le ossa sono sabbia molto chiara.
  if(m==5&&t>.9)c=vec3(.74,.70,.60);
  else c=mix(c,mix(prato(w,a,b),vec3(.42,.38,.27),brullo*.75)*(.8+.5*r2),smoothstep(.42,.72,n.y+(r-.5)*.7)*smoothstep(0.,.5,t+(r-.5)*.3));
 }else if(m==1){
  vec3 f=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(f,n)<0.)f=-f;n=normalize(mix(n,f,.72));
  // Strati, fessure scure, licheni, e muschio dove si posa l'acqua.
  float vena=noise(vec2(vP.y*1.5+r*2.2,dot(w,vec2(.13,.09)))),crepa=smoothstep(.05,.0,abs(noise(vec2(dot(w,vec2(.5,.36)),vP.y*.28)+r*.7)-.5));
  c=mix(vec3(.25,.22,.22),vec3(.50,.43,.36),vena*.7+r*.3+.2*(t-.5));c=mix(c,vec3(.62,.58,.50)*(.72+.45*vena),b.b*.6);
  c*=1.-.55*crepa;c=mix(c,vec3(.50,.47,.23),smoothstep(.60,.74,noise(w*.8+vP.y*.9+9.))*.4);
  c=mix(c,vec3(.17,.23,.065),smoothstep(.55,.95,n.y+(r-.5)*1.1)*.8*(1.-a.g));n=normalize(n+vec3(r2-.5,0.,r-.5)*.5);
 }else if(m==2)c=mix(vec3(.19,.11,.055),vec3(.44,.29,.16),t*.65+r2*.35);
 else if(m==3){c=mix(vec3(.24,.115,.045),vec3(.56,.30,.095),t);c=mix(c,vec3(.42,.34,.13),step(.8,t)*.7);c*=.75+.5*r2;}
 else if(m==4){vec3 g=prato(w,a,b);c=mix(g*.6,g*mix(vec3(1.25,1.32,1.),vec3(1.7,1.45,.85),t)+vec3(.05,.045,0.),ao);}
 else if(m==6)c=mix(vec3(.10,.17,.045),vec3(.27,.36,.09),r2*.6+t*.4);
 else if(m==7){c=mix(vec3(.17,.105,.065),vec3(.36,.25,.165),noise(vec2(dot(w,vec2(3.,2.)),vP.y*2.2))*.7+t*.35);c=mix(c,vec3(.16,.22,.06),smoothstep(.55,.95,n.y+(r-.5)*.6)*.6);}
 else c=mix(vec3(.38,.27,.11),vec3(.72,.55,.26),t*.55+r2*.45);
 c*=.9+.2*vV.x;
 // La neve si posa fuori, mai in galleria.
 c=mix(c,vec3(.84,.87,.92),smoothstep(.15,.7,vV.y)*smoothstep(.2,.7,n.y+(r-.5)*.8)*smoothstep(.55,.8,ao));
 vec3 o=illumina(c,n,pend.z*ombraVicina(vP+n*.4,.0015)*smoothstep(.12,.75,ao),ao)*smoothstep(-.03,.55,ao);
 // L'erba in controluce si accende.
 if(m==4)o+=c*uSoleC*pow(max(dot(normalize(vP-uOcchio),uSole),0.),2.5)*ao*.6;
 gl_FragColor=vec4(aria(o,vP),.35);}`;

/** Dove sta una casa, già orientata. */
interface Posto {
  x: number;
  y: number;
  z: number;
  s: number;
  giro: number;
  /** Altezza da terra, se sta su un albero. */
  su: number;
  /** L'albero che la regge: se si fa trasparente lui, sparisce anche lei. */
  albero?: number;
  tinta: number;
  nome: Nome;
  /** Di chi è: 0 se non è una casa. */
  id: number;
  /** Quanto è costruita e in che stato è. */
  fatto: number;
  cura: number;
}
/** Le case scavate: di quanto affonda la forma quando non c'è ancora niente. */
const FONDO: Partial<Record<Nome, number>> = { topo: 1.4, marmotta: 2.9, volpe: 5, lupo: 6.4, orso: 9, riccio: 2.8, biscia: 1.2, cunicolo: 1.6, sassi: 1 };
/** Cavi che nell'albero c'erano già: chi arriva li arreda soltanto. */
const TROVATI = new Set<Beast>(['cinciallegra', 'allocco']);
/** Le gallerie vere, in cui si può guardare fuori da dentro: mezza bocca, altezza, dove comincia e dove finisce. */
const GALLERIE: Partial<Record<Nome, [w: number, h: number, avanti: number, dietro: number]>> = {
  topo: [0.62, 0.8, 0.7, 1.7], marmotta: [1.35, 1.75, 1.7, 3.6], volpe: [2.2, 3.1, 2.8, 5.2], lupo: [2.8, 4.2, 3.4, 7], orso: [4.3, 6.1, 4.4, 9.5], riccio: [1.1, 1.35, 2.2, 3],
  biscia: [0.5, 0.5, 1.2, 1.7], sassi: [0.6, 0.55, 0.7, 1.2], cunicolo: [0.62, 0.95, 0.7, 3.6], grotta: [5.6, 7.4, 4.5, 12],
};
/** Com'è una casa vista da dentro. `galleria` è vera se davanti agli occhi c'è un corridoio di terra, falsa se c'è solo un buco nel legno o tra i rametti. */
export interface Dentro {
  x: number;
  y: number;
  z: number;
  /** Da che parte si esce. */
  giro: number;
  w: number;
  h: number;
  /** Quanta galleria c'è tra chi guarda e la bocca. */
  lungo: number;
  /** Di quanto sale o scende la galleria: segue il pendio. */
  china: number;
  galleria: boolean;
}

export class Tane {
  readonly gruppo = new THREE.Group();
  private maglie = new Map<Nome, { m: THREE.Mesh; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute; c: THREE.InstancedBufferAttribute; n: number }>();
  /** Lo stato con cui ogni casa è disegnata: insegue quello vero senza scatti. */
  private viste = new Map<number, [fatto: number, cura: number]>();
  private posti: Posto[] = [];
  private conto = 0;
  private quante = -1;
  private materiali: THREE.Material[];

  constructor(private w: World, private rl: Rilievo, private luce: Luce, private alberi: Alberi, taglio: THREE.IUniform) {
    const { carte, u } = luce;
    const uQ = { value: carte.quota };
    const m = new THREE.ShaderMaterial({ uniforms: { ...u, uA: { value: carte.a }, uB: { value: carte.b }, uQ, uTaglio: taglio }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide });
    const o = new THREE.ShaderMaterial({ uniforms: { uTempo: u.uTempo, uNevi: u.uNevi, uStagione: u.uStagione, uMondo: u.uMondo, uQ }, vertexShader: VS, fragmentShader: 'void main(){gl_FragColor=vec4(gl_FragCoord.z);}', side: THREE.DoubleSide });
    this.materiali = [m, o];
    for (const nome of Object.keys(MODELLI) as Nome[]) {
      const f = new Forma(new Rng(nome.length * 131 + nome.charCodeAt(0)));
      MODELLI[nome].fai(f);
      const maglia = new THREE.Mesh(f.geometria(), m);
      maglia.frustumCulled = false;
      maglia.visible = false;
      maglia.userData.ombra = o;
      this.gruppo.add(maglia);
      this.maglie.set(nome, { m: maglia, ...this.fila(maglia.geometry, 16), n: 0 });
    }
    this.censisci();
  }

  private fila(g: THREE.BufferGeometry, posti: number): { a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute; c: THREE.InstancedBufferAttribute } {
    g.dispose();
    const [a, b, c] = ['iA', 'iB', 'iC'].map((nome, i) => {
      const v = new THREE.InstancedBufferAttribute(new Float32Array(posti * (i < 2 ? 4 : 3)), i < 2 ? 4 : 3).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(nome, v);
      return v;
    });
    return { a, b, c };
  }

  /** Dove sono adesso tutte le case, e verso dove guardano. */
  private censisci(): void {
    const { w, rl, posti } = this;
    posti.length = 0;
    this.quante = w.fauna.dens.length;
    const metti = (nome: Nome, x: number, y: number, z: number, s: number, vx: number, vy: number, su: number, id: number): void => {
      const c = Math.sin(id * 12.9898) * 43758.5453;
      posti.push({ nome, x, y, z: rl.z(x, y) + z, s, giro: Math.atan2(vx, vy), su, tinta: c - Math.floor(c), id: 0, fatto: 1, cura: 1 });
    };
    /** Le case crescono e invecchiano; ciò che è lì da sempre no. */
    const segna = (d: { id: number; kind: Beast; fatto: number; cura: number }): void => {
      const p = posti[posti.length - 1];
      p.id = d.id;
      p.fatto = TROVATI.has(d.kind) ? 1 : d.fatto;
      p.cura = d.cura;
    };
    const valle = (x: number, y: number, id: number): [number, number] => rl.bocca(x, y, id);
    const alberi = new Map(w.trees.map((t) => [t.id, t]));
    const grandi = w.fauna.dens.filter((d) => ['orso', 'lupo', 'volpe', 'cinghiale'].includes(d.kind));
    for (const d of w.fauna.dens) {
      const nome = CASA[d.kind];
      // Chi ha preso casa in una grotta non scava.
      if (!nome || w.site(d.x, d.y, 3)) continue;
      // Un giaciglio sulla soglia di una tana grande ci finirebbe dentro: dorme al riparo, e il letto non si vede.
      if ((nome === 'covo' || nome === 'giaciglio') && grandi.some((g) => Math.hypot(g.x - d.x, g.y - d.y) < 9)) continue;
      const t = d.tree ? alberi.get(d.tree) : undefined;
      let [vx, vy] = valle(d.x, d.y, d.id);
      // Una casa è a misura di chi ci abita.
      const s = (0.92 + 0.16 * (((d.id * 0.618) % 1 + 1) % 1)) * TAGLIA[d.kind];
      // Il nido dell'aquila sporge dalla parete, in piano, alla quota dove lei si posa.
      if (nome === 'rupe') {
        metti(nome, d.x, d.y, 0, 1, vx, vy, 0, d.id);
        segna(d);
        // Lo spuntone di roccia c'è comunque.
        posti[posti.length - 1].fatto = Math.max(0.05, d.fatto);
        continue;
      }
      if (d.z > 0 && t) {
        // Sugli alberi: il lato che guarda a sud, dove il legno è più asciutto.
        const g = Math.sin(d.id * 2.3) * 1.1;
        [vx, vy] = [Math.sin(g), Math.cos(g)];
        const f = this.alberi.fusto(t, d.z);
        if (nome === 'cavo' || nome === 'fessura') {
          const k = Math.min((nome === 'fessura' ? 1.15 : 0.8) * TAGLIA[d.kind] * 1.2, f.r * 0.8);
          metti(nome, f.x + vx * f.r, f.y + vy * f.r, d.z, k, vx, vy, d.z, d.id);
        } else if (nome === 'scoiattolo' || nome === 'pettirosso') {
          const via = f.r + (nome === 'scoiattolo' ? 1.3 : 0.8) * TAGLIA[d.kind];
          metti(nome, f.x + vx * via, f.y + vy * via, d.z - (nome === 'pettirosso' ? 0.3 : 0), s, vx, vy, d.z, d.id);
        } else metti(nome, f.x, f.y, d.z, s, vx, vy, d.z, d.id);
        segna(d);
        // La quota è quella del piede dell'albero, non del punto sotto il nido.
        posti[posti.length - 1].albero = t.id;
        posti[posti.length - 1].z += rl.z(t.x, t.y) - rl.z(posti[posti.length - 1].x, posti[posti.length - 1].y);
        continue;
      }
      if (t) {
        // Tra le radici si entra dal lato opposto al tronco.
        const l = Math.hypot(d.x - t.x, d.y - t.y) || 1;
        vx += ((d.x - t.x) / l) * 0.9;
        vy += ((d.y - t.y) / l) * 0.9;
        [vx, vy] = rl.inVista(vx, vy);
      } else if (d.kind === 'rondine') {
        const p = w.nearestPond(d.x, d.y);
        [vx, vy] = [p.x - d.x, p.y - d.y];
      } else if (nome === 'cunicolo') {
        // Chi vive in colonia scava nella stessa parete: tutti i fori guardano dalla stessa parte.
        const [a, b] = rl.pendio(d.x, d.y, 9);
        [vx, vy] = [-a * 4, 0.5 - b * 4];
      }
      const [a, b] = rl.pendio(d.x, d.y, 6);
      // Su una parete di roccia nessuno alza un cumulo: ci si infila tra le lastre.
      if (nome === 'marmotta' && Math.hypot(a, b) > 0.75) metti('sassi', d.x, d.y, 0, s * 2.1, vx, vy, 0, d.id);
      else metti(nome, d.x, d.y, 0, d.kind === 'vipera' ? s * 1.35 : nome === 'cunicolo' ? s * 0.72 : s, vx, vy, 0, d.id);
      segna(d);
    }
    const vive = new Set(w.fauna.dens.map((d) => d.id));
    for (const id of this.viste.keys()) if (!vive.has(id)) this.viste.delete(id);
    w.acqua.sites.forEach((o, i) => {
      if (o.kind !== 'sorgente') metti(o.kind, o.x, o.y, 0, 1, ...valle(o.x, o.y, i + 1), 0, i + 3);
    });
    for (const n of w.nests) metti(n.type, n.x, n.y, 0, 1, ...valle(n.x, n.y, n.id), 0, n.id);
    this.calpesta();
  }

  /** Davanti a una tana l'erba non cresce: lo si scrive sulla carta dei sentieri. */
  private calpesta(): void {
    const { carte } = this.luce;
    const { wide } = this.w.paura;
    const c = carte.soglie;
    c.fill(0);
    const alto = c.length / wide;
    for (const p of this.posti) {
      const m: Modello = MODELLI[p.nome];
      if (!m.spoglio || p.fatto <= 0) continue;
      // Le maglie della carta sono larghe: sotto questa misura una soglia andrebbe persa.
      const r = Math.max(3, m.spoglio * p.s * (0.4 + 0.6 * p.fatto));
      // Il centro sta un po' avanti, dove si passa.
      const [x, y] = [p.x + Math.sin(p.giro) * r * 0.35, p.y + Math.cos(p.giro) * r * 0.35];
      const forza = Math.min(1, 0.25 + r * 0.12) * Math.min(1, p.fatto * 3);
      for (let j = Math.max(0, Math.floor((y - r) / TRACK)); j <= Math.min(alto - 1, (y + r) / TRACK); j++) for (let i = Math.max(0, Math.floor((x - r) / TRACK)); i <= Math.min(wide - 1, (x + r) / TRACK); i++) {
        const v = forza * (1 - liscio(0.55, 1.15, Math.hypot((i + 0.5) * TRACK - x, (j + 0.5) * TRACK - y) / r));
        const k = j * wide + i;
        if (v > c[k]) c[k] = v;
      }
    }
  }

  /** La casa da cui si sta guardando: si disegna anche se il suo albero si è fatto da parte. */
  mia = 0;
  /** Dove sta davvero la conca di un nido aperto: punto e quota del fondo. Niente se l'albero che lo regge non si vede. */
  conca(id: number): { x: number; y: number; z: number; giro: number } | null {
    const p = this.posti.find((o) => o.id === id);
    if (p?.albero !== undefined && id !== this.mia && this.alberi.velati.has(p.albero)) return null;
    return p ? { x: p.x, y: p.y, z: p.z + (p.nome === 'rupe' ? 7.5 : 0), giro: Math.atan2(Math.cos(p.giro), Math.sin(p.giro)) } : null;
  }

  /** La casa di qualcuno vista da dentro; niente se non ha un interno, o se è un nido aperto da cui si vede il cielo. */
  dentro(d: { id: number; x: number; y: number }): Dentro | null {
    const p = this.posti.find((o) => o.id === d.id) ?? this.posti.find((o) => o.nome === 'grotta' && Math.hypot(o.x - d.x, o.y - d.y) < 4);
    if (!p) return null;
    const [vx, vy] = [Math.sin(p.giro), Math.cos(p.giro)];
    const giro = Math.atan2(vy, vx);
    const g = GALLERIE[p.nome];
    if (g) {
      const [w, h, avanti, dietro] = g;
      const lungo = (avanti + dietro) * 0.5 * p.s;
      const via = avanti * p.s - lungo;
      // Su un pendio forte la galleria è storta: ci si affaccia di più, fino quasi alla soglia.
      const ripido = Math.hypot(...this.rl.pendio(p.x, p.y)) * MODELLI[p.nome].adagio;
      const affaccio = via + lungo * 0.75 * Math.max(0, Math.min(1, (ripido - 0.35) * 2.5));
      const [x, y] = [p.x + vx * affaccio, p.y + vy * affaccio];
      // Il cumulo segue il pendio: anche chi ci sta dentro.
      const china = Math.atan(((this.rl.z(x + vx * lungo, y + vy * lungo) - this.rl.z(x, y)) / lungo) * MODELLI[p.nome].adagio);
      return { x, y, china, z: p.z + (this.rl.z(x, y) - this.rl.z(p.x, p.y)) * MODELLI[p.nome].adagio, giro, w: w * 0.75 * p.s, h: h * 0.72 * p.s, lungo, galleria: true };
    }
    if (p.nome === 'cavo' || p.nome === 'fessura') return { x: p.x + vx * 0.35, y: p.y + vy * 0.35, z: p.z, giro, w: p.s, h: p.s * (p.nome === 'fessura' ? 1.75 : 1.12), lungo: p.s * 2, china: 0, galleria: false };
    if (p.nome === 'scoiattolo') return { x: p.x + vx * 2.1 * p.s, y: p.y + vy * 2.1 * p.s, z: p.z, giro, w: 0.62 * p.s, h: 0.62 * p.s, lungo: 1.5 * p.s, china: 0, galleria: false };
    return null;
  }

  /** Mette in scena le case in vista. `alto` è quanti punti occupa un'unità di mondo a distanza 1. */
  aggiorna(g: Sguardo, alto: number): void {
    if (++this.conto % 90 === 0 || this.quante !== this.w.fauna.dens.length) this.censisci();
    const { occhio } = g;
    for (const f of this.maglie.values()) f.n = 0;
    for (const p of this.posti) {
      if (p.albero !== undefined && p.id !== this.mia && this.alberi.velati.has(p.albero)) continue;
      const r = MODELLI[p.nome].r * p.s;
      // Sotto i pochi punti di grandezza nessuno le vedrebbe.
      if ((r * alto) / Math.hypot(p.x - occhio.x, p.y - occhio.z, p.z - occhio.y) < 3.5 || !g.vede(p.x, p.y, p.z, r)) continue;
      const f = this.maglie.get(p.nome)!;
      if ((f.n + 1) * 4 > f.a.array.length) {
        const [a, b, c] = [f.a.array, f.b.array, f.c.array];
        Object.assign(f, this.fila(f.m.geometry, f.n * 2));
        f.a.array.set(a);
        f.b.array.set(b);
        f.c.array.set(c);
      }
      const o = f.n++ * 4;
      const [a, b] = [f.a.array, f.b.array];
      a[o] = p.x;
      a[o + 1] = p.z;
      a[o + 2] = p.y;
      a[o + 3] = p.s;
      b[o] = p.giro;
      b[o + 1] = MODELLI[p.nome].adagio;
      b[o + 2] = p.su;
      b[o + 3] = p.tinta;
      let v = this.viste.get(p.id);
      if (!v) this.viste.set(p.id, (v = [p.fatto, p.cura]));
      if (p.id) for (const [i, vero] of [p.fatto, p.cura].entries()) v[i] += (vero - v[i]) * 0.03;
      const q = (o / 4) * 3;
      f.c.array[q] = p.id ? v[0] : 1;
      f.c.array[q + 1] = p.id ? v[1] : 1;
      f.c.array[q + 2] = p.id ? FONDO[p.nome] ?? 0 : 0;
    }
    for (const { m, a, b, c, n } of this.maglie.values()) {
      m.visible = n > 0;
      (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
      if (!n) continue;
      for (const v of [a, b, c]) {
        v.clearUpdateRanges();
        v.addUpdateRange(0, n * v.itemSize);
        v.needsUpdate = true;
      }
    }
  }

  libera(): void {
    for (const { m } of this.maglie.values()) m.geometry.dispose();
    for (const m of this.materiali) m.dispose();
  }
}
