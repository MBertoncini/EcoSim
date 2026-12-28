import type { Renderer } from '../render/renderer.ts';
import { H, W, type World } from '../sim/world.ts';

/** Quanto lavorano scheda e processore in ogni vista: lo usa `npm run misura`. */

interface Gioco {
  world(): World;
  renderer: Renderer;
  goal: { x: number; y: number; zoom: number };
  setSpeed(v: number): void;
  skip(s: number): Promise<void>;
}
const attendi = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

export async function misura(g: Gioco): Promise<void> {
  const { renderer: r, goal } = g;
  await attendi(2500);
  const w = g.world();
  const nido = w.nests[0];
  const lago = w.ponds.reduce((a, b) => (a.rx * a.ry > b.rx * b.ry ? a : b));
  const viste: [string, number, number, number][] = [
    ['tutto il prato', W / 2, H / 2, 1], ['lago', lago.x, lago.y, 5], ['riva', lago.x + lago.rx, lago.y - 20, 14], ['bosco', W * 0.145, H * 0.505, 16], ['monti', W * 0.43, H * 0.24, 6], ['alveare', nido?.x ?? 1000, nido?.y ?? 700, 40],
    // La prima vista porta con sé il lavoro dell'avvio, pelli e ritratti: qui si rivede a cose fatte.
    ['di nuovo tutto il prato', W / 2, H / 2, 1],
  ];
  // A tela piena, o la misura cambierebbe da sola.
  r.paesaggio.fissa = true;
  console.log(`MISURA ${r.width}x${r.height}`);
  for (const [nome, x, y, zoom] of viste) {
    Object.assign(goal, { x, y, zoom });
    Object.assign(r.cam, { x, y, zoom: Math.max(zoom, r.minZoom) });
    await attendi(1600);
    r.lavoro = 0;
    const [ora, da] = [performance.now(), r.disegnati];
    await attendi(1800);
    const n = r.disegnati - da;
    console.log(`MISURA ${nome}: scheda ${r.paesaggio.ultima.toFixed(1)} ms, processore ${(r.lavoro / n).toFixed(1)} ms, ${((n / (performance.now() - ora)) * 1000).toFixed(0)} fotogrammi al secondo`);
  }
  console.log('MISURA fine');
}
