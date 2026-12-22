import { type Kind } from './species.ts';
import { DT, dist, type Animal, type World } from './world.ts';

const count = (w: World): number => w.history[w.history.length - 1]?.cavalletta ?? 0;
/** Adulta da qui in poi: canta, si accoppia e sa volare via. */
export const HOPPER_ADULT = 90;
/** Chi la fa saltare via, se si avvicina troppo. */
const SCARY = new Set<Kind>(['lucertola', 'gruccione', 'cicogna', 'riccio', 'rana', 'vipera']);

/** Un anno di vita: nasce in primavera, canta d'estate, depone nel terreno e muore al primo gelo. */
export function hopper(w: World, a: Animal, cold: boolean): void {
  a.moving = false;
  if (cold) {
    a.z *= 0.8;
    a.state = 'intorpidita dal freddo';
    if (w.season > 1 && w.rng.chance(0.035 * DT)) w.kill(a, 'gelo');
    return;
  }
  a.energy -= (DT / 150) * w.toll;
  if (a.energy <= 0) return w.kill(a, 'fame');
  if (a.state === 'salta') {
    a.timer -= DT;
    w.go(a, a.tx, a.ty, 0, 10);
    a.z = Math.sin(Math.max(0, Math.min(1, a.timer / 0.6)) * Math.PI) * 2.4;
    if (a.timer <= 0) {
      a.z = 0;
      a.state = 'esplora';
    }
    return;
  }
  const beat = (w.tick + a.id) % 4 === 0;
  if (beat && a.stay <= 0) {
    let foe: Animal | undefined;
    w.around(a.x, a.y, 2.6 * a.genes.sense, (b) => {
      if (SCARY.has(b.kind) && b.moving) foe = b;
    });
    if (foe) {
      a.stay = 5;
      return hop(w, a, Math.atan2(a.y - foe.y, a.x - foe.x) + w.rng.gauss() * 0.4, 6);
    }
  }
  a.stay = Math.max(0, a.stay - DT);
  if (a.sire && w.yearPhase > 0.3) {
    a.state = 'depone nel terreno';
    a.timer -= DT;
    if (a.timer > 0) return;
    w.lay(a, a.x, a.y, 0);
    w.noteOnce('cavallette', 480, `La cavalletta ${a.name} ha infilato le uova nel terreno: dormiranno tutto l’inverno e si schiuderanno in primavera.`, 'nascita');
    a.state = 'esplora';
    return;
  }
  if (w.yearPhase > 0.27 && w.courtship(a, 24 * a.genes.sense, 2.4)) return;
  a.timer -= DT;
  if (a.state === 'bruca foglie') {
    const p = w.plant(a.target);
    if (p && a.timer > 0) {
      p.size = Math.max(0.2, p.size - 0.004 * DT);
      a.energy = Math.min(1, a.energy + 0.05 * DT);
      if (a.energy < 1) return;
    }
    a.state = 'esplora';
    a.timer = 0;
  }
  if (a.timer > 0) return;
  // Più sono, meno ne resta: l'erba migliore finisce.
  if (w.rng.chance(0.004 * (count(w) / 420) ** 3)) return w.kill(a, 'fame');
  const p = a.energy < 0.7 ? w.bestPlant(a, 7, (o, d) => (o.size > 0.3 ? 1 / (1 + d) : 0)) : null;
  if (p) {
    if (dist(p.x - a.x, p.y - a.y) < 1.2) {
      a.state = 'bruca foglie';
      a.target = p.id;
      a.timer = w.rng.range(4, 9);
      return;
    }
    return hop(w, a, Math.atan2(p.y - a.y, p.x - a.x), Math.min(5, dist(p.x - a.x, p.y - a.y)));
  }
  if (a.energy < 0.5) a.energy += 0.04;
  if (w.rng.chance(0.55)) {
    a.state = !a.female && a.age > HOPPER_ADULT ? 'canta' : 'sta ferma su un filo d’erba';
    a.timer = w.rng.range(3, 8);
    return;
  }
  hop(w, a, a.dir + w.rng.gauss() * 1.2, w.rng.range(2, 5));
}

function hop(w: World, a: Animal, dir: number, far: number): void {
  let x = a.x + Math.cos(dir) * far;
  let y = a.y + Math.sin(dir) * far;
  if (!w.inside(x, y, 9) || w.unease(a, x, y) > w.unease(a, a.x, a.y) + 0.05) {
    x = a.x * 2 - x;
    y = a.y * 2 - y;
  }
  a.tx = x;
  a.ty = y;
  a.timer = 0.6;
  a.state = 'salta';
}

/** Le prime cavallette, già sparse nell'erba asciutta. */
export function stockHoppers(w: World, n: number): void {
  for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
    const p = w.rng.pick(w.plants);
    const k = w.cell(p.x, p.y);
    if (w.baseMoist[k] > 0.55 || w.terra.heat[k] < -10) continue;
    const a = w.addAnimal('cavalletta', p.x + w.rng.gauss() * 2, p.y + w.rng.gauss() * 2, w.freshGenes(w.rng.next(), p.x, p.y));
    a.age = w.rng.range(0, 60);
    a.female = i++ % 2 === 0;
    w.rename(a);
  }
}
