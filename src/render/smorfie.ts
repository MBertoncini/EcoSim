import { C, drift, fiatoUlulo, glance, type Moto } from './moto.ts';

/**
 * La faccia del lupo, istante per istante: bocca, labbra, lingua e orecchie dicono che cosa sta provando.
 * I gesti vengono dai lupi veri: chi minaccia arriccia il labbro e punta le orecchie, chi ha paura le schiaccia,
 * chi ha corso ansima con la lingua fuori, chi ascolta gira un orecchio alla volta.
 */
export interface Orecchio {
  /** Piegato all'indietro, fino a schiacciarsi sul collo (1.4); in avanti se è negativo. */
  dietro: number;
  /** Aperto di lato. */
  fuori: number;
  /** Girato su se stesso: la coppa guarda di lato e poi indietro. */
  gira: number;
}
export interface Smorfia {
  /** Mandibola: 0 chiusa, 1 lo sbadiglio. */
  apre: number;
  /** Labbro di sopra arricciato sui denti. */
  ringhio: number;
  /** Lingua fuori dai denti. */
  lingua: number;
  /** Punta della lingua: verso l'alto a leccarsi il naso, verso il basso quando penzola o raccoglie l'acqua. */
  punta: number;
  /** Lingua di lato. */
  lato: number;
  orecchie: [Orecchio, Orecchio];
  /** Testa piegata su una spalla, e alzata, in radianti. */
  piega: number;
  alza: number;
  /** Palpebre chiuse dal gesto. */
  occhi: number;
  /** Naso arricciato, 0..1, e mandibola spostata di lato, -1..1: li usa chi fiuta e mastica in fretta. */
  naso?: number;
  storta?: number;
}

const sat = (v: number): number => Math.min(1, Math.max(0, v));
/** Sale tra `a` e `b`, scende tra `c` e `d`. */
const arco = (t: number, a: number, b: number, c: number, d: number): number => {
  const k = Math.min(sat((t - a) / (b - a)), sat((d - t) / (d - c)));
  return k * k * (3 - 2 * k);
};

export function smorfia(m: Moto): Smorfia {
  const { a, t, act, go } = m;
  const id = a.id;
  const s: Smorfia = { apre: 0, ringhio: 0, lingua: 0, punta: 0, lato: 0, orecchie: [{ dietro: 0, fuori: 0, gira: 0 }, { dietro: 0, fuori: 0, gira: 0 }], piega: 0, alza: 0, occhi: 0 };
  const morto = sat(m.pose[C.dead]);
  if (morto > 0.05) {
    // Inerte: la mandibola cede, la lingua scivola di lato, le orecchie ricadono.
    s.apre = 0.2 * morto;
    s.lingua = 0.45 * morto;
    s.lato = 0.5;
    s.punta = -0.4;
    for (const o of s.orecchie) [o.dietro, o.fuori] = [0.45, 0.5];
    return s;
  }
  const orecchie = (dietro: number, fuori = 0, gira = 0): void => {
    for (const o of s.orecchie) [o.dietro, o.fuori, o.gira] = [dietro, fuori, gira];
  };
  /** Ognuna per conto suo: resta ferma, poi scatta verso un rumore. */
  const ascolta = (k: number, ritmo = 0.6): void => s.orecchie.forEach((o, i) => {
    const g = glance(id * 3 + i * 17, t * ritmo + i * 0.4);
    o.gira += k * Math.max(0, g) * 1.3;
    o.dietro += k * (Math.max(0, g) * 0.3 - 0.08);
    o.fuori += k * Math.max(0, g) * 0.25;
  });
  const sbadiglio = (k: number): void => {
    s.apre = Math.max(s.apre, k);
    s.lingua = Math.max(s.lingua, 0.35 * k);
    s.punta += 0.75 * k;
    s.occhi = Math.max(s.occhi, sat(k * 1.8 - 0.5));
    s.alza += 0.22 * k;
    for (const o of s.orecchie) [o.dietro, o.fuori] = [o.dietro + 0.75 * k, o.fuori + 0.3 * k];
  };
  /** Un colpo di lingua sul naso. */
  const lecca = (k: number): void => {
    s.apre = Math.max(s.apre, 0.16 * k);
    s.lingua = Math.max(s.lingua, 0.75 * k);
    s.punta += 1.15 * k;
  };
  const trotto = go * m.gait[1];
  const galoppo = go * (m.gait[2] + m.gait[3]);

  switch (act) {
    case 'azzanna':
      // I denti chiusi sulla presa: il labbro sale, le orecchie stanno indietro, al sicuro.
      s.apre = 0.4 + 0.08 * Math.sin(t * 2.3 + id);
      s.ringhio = 1;
      orecchie(0.8, 0.15);
      break;
    case 'cozza':
      // Il duello: tutti i denti fuori, la mandibola che scatta.
      s.apre = 0.22 + 0.4 * Math.pow(Math.max(0, Math.sin(t * 5.2 + id)), 3);
      s.ringhio = 1;
      s.lingua = 0.1;
      orecchie(0.25 + 0.5 * Math.max(0, drift(id, t * 0.8)), 0.1);
      break;
    case 'voltata':
    case 'dimena':
      s.apre = 0.35 + 0.15 * Math.sin(t * 6 + id);
      s.ringhio = 0.9;
      orecchie(1.1, 0.5);
      break;
    case 'carica':
      s.apre = 0.2;
      s.ringhio = 0.55;
      orecchie(0.1);
      break;
    case 'insegue':
      s.apre = 0.16 + 0.14 * galoppo;
      s.lingua = 0.2 * galoppo;
      orecchie(-0.12 + 0.6 * galoppo);
      break;
    case 'fugge':
      s.apre = 0.2 + 0.14 * galoppo;
      s.lingua = 0.25;
      orecchie(1.05, 0.3);
      break;
    case 'striscia':
      // Tutto puntato sulla preda.
      orecchie(-0.2, -0.12);
      break;
    case 'gela':
    case 'manca':
      orecchie(0.75, 0.45);
      break;
    case 'cede':
      s.apre = 0.25;
      s.lingua = 0.3;
      orecchie(1.1, 0.6);
      break;
    case 'strappa': {
      // Morde, tira con i denti stretti, poi manda giù.
      const c = (t * 0.49 + id * 0.16) % 1;
      s.apre = 0.42 * arco(c, 0.02, 0.12, 0.16, 0.26) + 0.24 * Math.pow(Math.max(0, Math.sin(t * 11)), 2) * arco(c, 0.6, 0.66, 0.9, 0.96);
      s.ringhio = 0.6 * arco(c, 0.05, 0.2, 0.5, 0.65);
      if (c > 0.94) lecca(1);
      orecchie(0.35 * Math.max(0, drift(id, t * 0.5)));
      ascolta(0.7);
      break;
    }
    case 'bruca':
    case 'sgranocchia':
      s.apre = 0.13 + 0.13 * Math.sin(t * 11);
      ascolta(0.6);
      break;
    case 'beve': {
      // La lingua si piega all'indietro a cucchiaio, tocca l'acqua e la tira su.
      const c = Math.sin(t * 15);
      s.apre = 0.24 + 0.05 * c;
      s.lingua = 0.5 + 0.45 * c;
      s.punta = -0.75 - 0.35 * c;
      orecchie(0.12);
      ascolta(0.8, 0.8);
      break;
    }
    case 'ansima':
      orecchie(0.3, 0.15);
      break;
    case 'ulula': {
      // Labbra raccolte e bocca socchiusa: l'ululato cresce, trema e si spegne.
      const su = fiatoUlulo(m);
      s.apre = su * (0.34 + 0.07 * Math.sin(t * 6));
      s.lingua = 0.05 * su;
      orecchie(0.1 + 0.75 * su, 0.12 * su);
      break;
    }
    case 'stira': {
      const c = (m.since % 5) / 5;
      orecchie(0.4);
      sbadiglio(arco(c, 0.5, 0.66, 0.78, 0.88));
      break;
    }
    case 'lecca':
    case 'cura':
    case 'pulisce': {
      const k = Math.pow(Math.max(0, Math.sin(t * (act === 'lecca' ? 6.5 : act === 'cura' ? 5.5 : 8))), 0.8);
      const muso = act === 'lecca' && (t * 0.07 + id * 0.31) % 1 <= 0.5;
      if (muso) {
        // Un giro di lingua sulle labbra, poi una pausa.
        if ((t * 0.31) % 1 < 0.45) {
          lecca(k);
          s.lato = 0.7 * Math.sin(t * 3.2);
        }
      } else {
        s.apre = 0.08 + 0.12 * k;
        s.lingua = 0.62 * k;
        s.punta = 0.35 - 0.7 * k;
      }
      orecchie(0.3, 0.25);
      ascolta(0.5);
      break;
    }
    case 'orecchio':
      s.apre = 0.14;
      s.lato = 0.3;
      orecchie(0.4, 0.4);
      break;
    case 'rotola':
      s.apre = 0.32;
      s.lingua = 0.35;
      s.lato = 0.5;
      orecchie(0.3, 0.5);
      break;
    case 'gioca':
      // La faccia da gioco: bocca aperta e morbida, niente labbra arricciate.
      s.apre = 0.36 + 0.14 * Math.sin(t * 6 + id);
      s.lingua = 0.3;
      orecchie(0.25 + 0.45 * drift(id, t * 1.4), 0.2);
      s.piega = 0.3 * drift(id + 2, t * 1.1);
      break;
    case 'corteggia':
    case 'accoppia':
      s.lingua = 0.1;
      s.apre = 0.1;
      orecchie(0.55, 0.3);
      break;
    case 'dorme':
      // Rilassate, un poco aperte; ogni tanto una freme.
      orecchie(0.35, 0.35);
      break;
    case 'allerta':
    case 'sentinella':
      if (a.state.startsWith('ringhia')) {
        s.apre = 0.13 + 0.03 * Math.sin(t * 23);
        s.ringhio = 0.9 + 0.1 * Math.sin(t * 4);
        orecchie(-0.1);
        break;
      }
      orecchie(-0.14, -0.08);
      ascolta(0.55, 0.9);
      // Quando non capisce un rumore piega la testa di lato.
      s.piega = 0.34 * Math.sign(glance(id + 21, t * 0.3)) * arco((t * 0.3) % 1, 0.3, 0.4, 0.75, 0.85) * (1 - go);
      break;
    default: {
      orecchie(0.12 * trotto + 0.55 * galoppo, 0.05);
      ascolta(1 - 0.6 * galoppo);
    }
  }
  if (act === 'fiuta') {
    // Annusa: il naso lavora, le orecchie restano di guardia.
    s.apre = 0.025 + 0.025 * Math.sin(t * 19);
  }
  // Chi ha corso butta fuori il calore dalla lingua, anche mentre continua ad andare.
  const calmo = act === 'niente' || act === 'attende' || act === 'allerta' || act === 'fiuta' || act === 'ansima' || act === 'manca';
  const affanno = act === 'ansima' ? 1 : calmo && !s.ringhio ? sat((0.72 - a.breath) / 0.35) : 0;
  if (affanno > 0) {
    const f = Math.sin(t * 15);
    s.apre = Math.max(s.apre, affanno * (0.4 + 0.07 * f));
    s.lingua = Math.max(s.lingua, affanno * (0.72 + 0.13 * f));
    s.punta = -0.5 * affanno;
    s.lato = 0.35 * Math.sin(id * 2.7) * affanno;
  } else if (act === 'niente' || act === 'attende') {
    // Al trotto e al galoppo la bocca si socchiude.
    s.apre = Math.max(s.apre, 0.12 * trotto + 0.3 * galoppo);
    s.lingua = Math.max(s.lingua, 0.25 * galoppo);
    const c = (t * 0.043 + id * 0.37) % 1;
    if (go < 0.2 && a.fear < 0.2) {
      // Da fermo, ogni tanto, uno sbadiglio o un colpo di lingua sul naso.
      if (act === 'attende') sbadiglio(arco(c, 0.1, 0.14, 0.165, 0.18));
      lecca(arco(c, 0.5, 0.507, 0.512, 0.522) + arco(c, 0.53, 0.537, 0.542, 0.552));
    }
  }
  if (m.shot === 'risveglio') sbadiglio(arco(m.part('risveglio'), 0.25, 0.5, 0.65, 0.85));
  if (m.shot === 'morso') {
    s.apre = Math.max(s.apre, 0.45 * m.blow('morso'));
    s.ringhio = Math.max(s.ringhio, 0.7 * m.blow('morso'));
  }
  if (m.shot === 'scrollata') orecchie(0.3 + 0.7 * Math.sin(t * 34) * m.blow('scrollata'), 0.4);
  // Con qualcosa in bocca non si chiude, e la lingua sta al suo posto.
  if (m.prey) {
    s.apre = Math.max(0.3, Math.min(s.apre, 0.4));
    s.ringhio = Math.max(s.ringhio, 0.2);
    s.lingua = 0;
  }
  if (a.fear > 0.6 && act !== 'azzanna') for (const o of s.orecchie) o.dietro = Math.max(o.dietro, 0.6);
  if (a.ferite > 0.4) for (const o of s.orecchie) o.dietro = Math.max(o.dietro, 0.5);
  s.lingua = Math.min(1, s.lingua);
  return s;
}
