import { expect, test } from 'vitest';
import { NONFUGGE, cervello, decideFuga, fiatone, immagina, percepisce, progetta, respiro, type Attesa, type Riparo } from '../src/sim/cervello.ts';
import { restore, snapshot } from '../src/sim/memoria.ts';
import { VERT, type Beast } from '../src/sim/species.ts';
import { accese, stimoli } from '../src/sim/stimoli.ts';
import { DT, World, dist, type Animal } from '../src/sim/world.ts';

/** Nessuno dice al lupo cosa fare: si controlla che scelga cose sensate, e diverse quando le cose stanno diversamente. */
type Bestia = Animal & { kind: Beast };
const w = new World('vista', 1);
const nuovo = (kind: Beast, x: number, y: number, su: Partial<Animal> = {}): Bestia => {
  const a = w.fauna['arrive'](kind, false) as Bestia;
  return Object.assign(a, { x, y, z: 0, age: VERT[kind].adult + 40, energy: 0.4, breath: 1, thirst: 0, fear: 0, ferite: 0, ill: null, dir: 0, vel: 0, cervello: null }, su);
};
const LEPRE: Attesa = { presa: 0.72, pasto: 0.6, allarme: 28, arma: 0.03, scampo: Infinity };
const caccia = (su: Partial<Animal>, d = 60, coperto = false, preda: Partial<Animal> = {}): ReturnType<typeof progetta> => {
  const lupo = nuovo('lupo', 500, 400, su);
  percepisce(w, lupo, nuovo('lepre', 500 + d, 400, { state: 'bruca l’erba', ...preda }), 'vista', DT);
  return progetta(w, lupo, LEPRE, [], () => coperto, () => true);
};
const aperto: Riparo = { folto: () => 0, passa: () => true, teme: () => 0 };
const fuga = (d: number, vel: number, verso: number, r = aperto): ReturnType<typeof decideFuga> => {
  const lepre = nuovo('lepre', 500, 400);
  const lupo = nuovo('lupo', 500 - d, 400, { vel, dir: verso, moving: vel > 0 });
  Object.assign(lupo, { px: lupo.x - Math.cos(verso) * vel * DT, py: lupo.y - Math.sin(verso) * vel * DT });
  percepisce(w, lepre, lupo, 'vista', DT);
  return decideFuga(w, lepre, r, 0);
};

test('chi ha fame ci prova, chi è sazio e senza fiato lascia perdere', () => {
  expect(caccia({ energy: 0.3 })).not.toBeNull();
  expect(caccia({ energy: 0.98, breath: 0.1 }, 110)).toBeNull();
});

test('il fiato si spende correndo e si riprende al passo, e senza fiato non si scatta', () => {
  expect(respiro('lupo', 1)).toBeLessThan(0);
  expect(respiro('lupo', 0.3)).toBeGreaterThan(0);
  expect(respiro('lepre', 1)).toBeLessThan(respiro('lupo', 1));
  expect(fiatone(0)).toBeLessThan(fiatone(1));
});

test('non corre sempre allo stesso modo: lo sforzo dipende da distanza, fiato e preda', () => {
  const passi = new Set<number>();
  for (const d of [12, 30, 60, 110]) for (const breath of [0.15, 1]) for (const coperto of [true, false]) passi.add(caccia({ breath }, d, coperto)?.passo ?? -1);
  expect(passi.size).toBeGreaterThanOrEqual(3);
});

test('di chi non vede più gli resta un’idea, che invecchia e sbaglia', () => {
  const lupo = nuovo('lupo', 500, 400);
  const lepre = nuovo('lepre', 540, 400);
  percepisce(w, lupo, lepre, 'vista', DT);
  const t = cervello(lupo).traccia!;
  expect(t.sicuro).toBe(1);
  lepre.x = 700;
  for (let i = 0; i < 40; i++) immagina(t, DT);
  expect(t.sicuro).toBeLessThan(0.9);
  expect(dist(t.x - 700, t.y - 400)).toBeGreaterThan(80);
});

test('la lepre non scappa da un lupo che passa lontano, ma da uno che le corre addosso sì', () => {
  const lontano = fuga(120, 5, Math.PI / 2);
  expect(lontano.nome).toBe(NONFUGGE);
  const addosso = fuga(18, 18, 0);
  expect(addosso.passo).toBeGreaterThan(0.6);
  // E non gli va incontro.
  expect(Math.cos(addosso.verso)).toBeGreaterThan(-0.3);
});

test('caccia vera: il lupo affamato insegue credendo a ciò che percepisce, e il salvataggio riprende identico', () => {
  const m = new World('vista', 1);
  for (let i = 0; i < 900; i++) m.step();
  expect(m.animals.some((a) => a.kind === 'lepre' && a.cervello)).toBe(true);
  const n = restore(structuredClone(snapshot(m)));
  for (let i = 0; i < 300; i++) {
    m.step();
    n.step();
  }
  const dove = (o: World): string => o.animals.filter((a) => a.kind === 'lupo' || a.kind === 'lepre').map((a) => `${a.id} ${a.x} ${a.y} ${a.state} ${a.cervello?.scelta?.nome}`).join('\n');
  expect(dove(n)).toBe(dove(m));
});

test('un salvataggio di prima, senza cervello, si apre e va avanti', () => {
  const vecchio = structuredClone(snapshot(new World('vista', 1))) as unknown as { world: { animals: Record<string, unknown>[] } };
  expect(vecchio.world.animals.length).toBeGreaterThan(0);
  for (const a of vecchio.world.animals) delete a.cervello;
  const n = restore(vecchio as never);
  for (let i = 0; i < 50; i++) n.step();
  expect(n.animals.every((a) => a.cervello !== undefined)).toBe(true);
});

test('gli stimoli dicono da dove vengono, e guardarli non cambia il mondo', () => {
  const m = new World('vista', 1);
  for (let i = 0; i < 100; i++) m.step();
  const prima = JSON.stringify(snapshot(m)).length;
  for (const a of m.animals.filter((o) => ['lupo', 'lepre', 'aquila', 'gerride', 'rana'].includes(o.kind)).slice(0, 80)) {
    const s = stimoli(m, a);
    for (const x of s) expect(x.forza).toBeGreaterThan(0);
    for (const v of Object.values(accese(a, s))) expect(v >= 0 && v <= 1).toBe(true);
  }
  expect(JSON.stringify(snapshot(m)).length).toBe(prima);
});
