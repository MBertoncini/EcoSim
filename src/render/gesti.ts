import type { Beast } from '../sim/species.ts';
import { C, glance, type Moto } from './moto.ts';

/** I gesti di un uccello posato: valgono per la figura piatta e per il corpo in tre dimensioni. Angoli in radianti, positivi verso l'alto. */
const TAU = Math.PI * 2;
const frac = (v: number): number => v - Math.floor(v);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export interface Gesti {
  /** Quanto si stacca da terra, nella stessa misura di `n`. */
  lift: number;
  pitch: number;
  neck: number;
  head: number;
  /** Allungo del collo. */
  reach: number;
  /** Ali che sbattono da posato, 0..1. */
  flutter: number;
  /** Su una zampa sola. */
  one: number;
}
export function gestiUccello(m: Moto, kind: Beast, n: number, walks: boolean): Gesti {
  const { a, t } = m;
  const air = m.pose[C.air];
  const go = m.go;
  const p = m.phase;
  let lift = 0;
  let pitch = kind === 'cinciallegra' ? 0.3 : 0;
  let neck = glance(a.id, t * 1.1) * 0.13 * (1 - go);
  let head = glance(a.id + 3, t * 1.4) * 0.14 * (1 - go);
  let reach = 1;
  let flutter = Math.max(0, air * 2);
  let one = 0;
  const hopping = go > 0.05 && !walks;
  if (hopping) {
    const q = frac(p * 2);
    lift = go * Math.sin(Math.PI * Math.min(1, q * 1.5)) * 0.13 * n;
    pitch += go * (q < 0.66 ? Math.cos(q * 1.5 * Math.PI) * 0.18 : 0);
  } else if (go > 0.05) {
    // La testa scatta avanti a ogni passo e poi aspetta il corpo.
    const q = frac(p * 2);
    neck += go * (q < 0.35 ? mix(0.1, -0.12, q / 0.35) : mix(-0.12, 0.1, (q - 0.35) / 0.65));
    lift = go * Math.cos(TAU * 2 * p) * 0.008 * n;
    pitch += go * Math.sin(TAU * p) * 0.03;
  }
  switch (m.act) {
    case 'canta': {
      const c = frac(t * 0.31 + a.id * 0.2) < 0.72 ? 1 : 0;
      const trill = Math.sin(t * (kind === 'corvo' ? 11 : kind === 'cuculo' ? 6 : 26));
      if (kind === 'corvo') {
        // Il corvo si sporge in avanti e gonfia il collo a ogni «cra».
        const caw = Math.pow(Math.max(0, Math.sin(t * 4.2 + a.id)), 2) * c;
        pitch -= caw * 0.24;
        neck -= caw * 0.16;
        head += caw * 0.34;
        flutter = Math.max(flutter, caw * 0.12);
      } else {
        neck += c * (0.26 + trill * 0.03);
        head += c * (0.24 + trill * 0.09);
        pitch += c * 0.07;
      }
      break;
    }
    case 'strappa':
    case 'sgranocchia':
    case 'bruca':
    case 'fiuta':
    case 'toglie':
    case 'attende': {
      const c = frac(t * (kind === 'corvo' ? 0.62 : 0.9) + a.id * 0.3);
      const peck = m.act === 'attende' ? 0 : Math.pow(Math.max(0, Math.sin(c * TAU)), 1.5);
      pitch -= peck * 0.62;
      neck -= peck * 0.6;
      reach = 1 + peck * 0.25;
      head += peck * (0.1 + Math.sin(t * 24) * 0.06);
      break;
    }
    case 'tambura': {
      const drums = /^tambura/.test(a.state);
      const on = frac(t * (drums ? 0.42 : 0.3) + a.id * 0.17) < (drums ? 0.4 : 0.28);
      const hit = on ? Math.abs(Math.sin(t * (drums ? 46 : 15))) : 0;
      // Prende la rincorsa col collo e colpisce col becco.
      neck += on ? 0.32 - hit * 0.42 : glance(a.id, t) * 0.3;
      head -= hit * 0.1;
      pitch += on ? 0.05 : 0;
      break;
    }
    case 'affonda': {
      const q = frac(t * 0.9);
      const stab = q < 0.16 ? q / 0.16 : Math.max(0, 1 - (q - 0.16) / 0.5);
      pitch -= 0.34 + stab * 0.2;
      neck -= 0.5 + stab * 1.05;
      head -= 0.2 + stab * 0.2;
      reach = 1 + stab * 0.4;
      break;
    }
    case 'batte':
    case 'corteggia': {
      if (kind === 'cicogna') {
        // Testa rovesciata sul dorso, poi giù, battendo il becco.
        const c = 0.5 + 0.5 * Math.sin(t * 1.5 + a.id);
        neck += mix(-0.2, 0.9, c);
        head += mix(-0.3, 1.5, c) + Math.sin(t * 40) * 0.05;
      } else {
        neck += Math.sin(t * 5) * 0.2 - 0.1;
        pitch += Math.sin(t * 5 + 1) * 0.12;
        flutter = Math.max(flutter, 0.22 + 0.16 * Math.sin(t * 19));
      }
      break;
    }
    case 'accoppia':
      if (a.female) {
        pitch -= 0.2;
        neck += 0.12;
        flutter = Math.max(flutter, 0.1);
      } else {
        flutter = 0.62;
        pitch += 0.12 + Math.sin(t * 11) * 0.05;
        neck -= 0.32;
      }
      break;
    case 'zampa':
      one = 1;
      neck -= 0.18;
      head -= 0.3;
      reach = 0.86;
      break;
    case 'dorme':
      neck -= 0.12;
      head -= 0.16;
      reach = 0.9;
      lift -= 0.03 * n + Math.sin(t * 1.5 + a.id) * 0.004 * n;
      break;
    default:
      if (kind === 'cicogna' && go > 0.2) neck -= 0.28;
  }
  if (m.shot === 'morso') {
    const q = m.blow('morso');
    pitch -= 0.3 * q;
    neck += (-0.4 + Math.sin(t * 19) * 0.2) * q;
  }
  return { lift, pitch, neck, head, reach, flutter, one };
}
