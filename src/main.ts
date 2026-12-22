import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './ui/style.css';
import { PERSP } from './render/shaders.ts';
import { Renderer } from './render/renderer.ts';
import { DT, H, W, World, type Animal, type Plant } from './sim/world.ts';
import { Ambience } from './ui/audio.ts';
import { Hud, isAnimal, type Tool } from './ui/hud.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#prato')!;
const root = document.querySelector<HTMLElement>('#hud')!;
const MAX_ZOOM = 72;

const WORDS_A = ['timo', 'salvia', 'malva', 'ortica', 'menta', 'felce', 'ginestra', 'erica', 'viola', 'cardo', 'lino', 'avena'];
const WORDS_B = ['rugiada', 'brezza', 'aurora', 'nebbia', 'ombra', 'miele', 'luna', 'pioggia', 'sole', 'vento', 'brina', 'fonte'];
const freshCode = (): string => {
  const pick = (l: string[]): string => l[Math.floor(Math.random() * l.length)];
  return `${pick(WORDS_A)}-${pick(WORDS_B)}-${Math.floor(Math.random() * 90 + 10)}`;
};
const codeFromUrl = (): string => {
  try {
    return decodeURIComponent(location.hash.slice(1)).trim().slice(0, 40);
  } catch {
    return '';
  }
};

function start(): void {
  const renderer = new Renderer(canvas);
  const cam = renderer.cam;
  const sound = new Ambience();
  let world!: World;
  let speed = 1;
  let lastSpeed = 1;
  let tool: Tool = 'osserva';
  let animal: Animal | undefined;
  let plant: Plant | undefined;
  /** Dove la telecamera sta andando. */
  const goal = { x: W / 2, y: H / 2, zoom: 8 };

  const select = (a?: Animal, p?: Plant): void => {
    animal = a;
    plant = p;
    renderer.selected = a?.id ?? 0;
  };
  const visit = (x: number, y: number, zoom = 30): void => {
    goal.x = x;
    goal.y = y;
    goal.zoom = Math.max(goal.zoom, zoom);
  };

  const load = (code: string): void => {
    world = new World(code);
    renderer.setWorld(world);
    select();
    renderer.resize();
    // Si apre su tutto il prato, poi ci si avvicina all'alveare.
    cam.x = W / 2;
    cam.y = H / 2;
    cam.zoom = renderer.minZoom;
    const hive = world.nests[0];
    goal.x = hive.x + (W / 2 - hive.x) * 0.3;
    goal.y = hive.y + 4;
    goal.zoom = Math.max(renderer.minZoom * 1.9, 13);
    if (codeFromUrl() !== code) history.replaceState(null, '', `#${encodeURIComponent(code)}`);
  };

  const setSpeed = (v: number): void => {
    if (v > 0) lastSpeed = v;
    speed = v;
    hud.setSpeed(v);
  };
  const setTool = (t: Tool): void => {
    tool = t;
    canvas.classList.toggle('arma', t !== 'osserva');
    hud.setTool(t);
  };

  const hud = new Hud(root, renderer.atlas, {
    tool: setTool,
    rain: () => world.makeRain(),
    drought: () => world.makeDrought(),
    speed: setSpeed,
    sound: () => sound.toggle(),
    share: async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        return true;
      } catch {
        return false;
      }
    },
    fresh: () => load(freshCode()),
    release: () => select(),
    species: (key) => {
      if (isAnimal(key)) {
        const list = world.animals.filter((a) => a.kind === key && a.id !== animal?.id && a.state !== 'nell’alveare' && a.state !== 'nel formicaio');
        const a = list[Math.floor(Math.random() * list.length)];
        if (!a) return hud.toast('Ora non se ne vede nessuno');
        select(a);
        visit(a.x, a.y);
        return;
      }
      const list = key === 'afidi' ? [...world.plants].sort((a, b) => b.aphids - a.aphids).slice(0, 5) : world.plants.filter((p) => p.bloom > 0.5);
      const p = list[Math.floor(Math.random() * list.length)] ?? world.plants[0];
      if (!p) return;
      select(undefined, p);
      visit(p.x, p.y - world.plantTop(p), key === 'afidi' ? 44 : 30);
    },
  });
  setSpeed(1);
  setTool('osserva');
  load(codeFromUrl() || freshCode());
  window.addEventListener('hashchange', () => {
    const c = codeFromUrl();
    if (c && c !== world.code) load(c);
  });

  // ------------------------------------------------------------- comandi

  const clampGoal = (): void => {
    goal.zoom = Math.min(MAX_ZOOM, Math.max(renderer.minZoom, goal.zoom));
    const hx = Math.min(W / 2, renderer.width / 2 / goal.zoom);
    const hy = Math.min(H / 2, renderer.height / 2 / goal.zoom / PERSP);
    goal.x = Math.min(W - hx, Math.max(hx, goal.x));
    goal.y = Math.min(H - hy, Math.max(hy, goal.y));
  };
  const zoomAt = (sx: number, sy: number, f: number): void => {
    const old = goal.zoom;
    goal.zoom = Math.min(MAX_ZOOM, Math.max(renderer.minZoom, goal.zoom * f));
    if (animal) return;
    const k = 1 / old - 1 / goal.zoom;
    goal.x += (sx - renderer.width / 2) * k;
    goal.y += ((sy - renderer.height / 2) * k) / PERSP;
  };

  const pick = (sx: number, sy: number): void => {
    let best: Animal | undefined;
    let bd = 26;
    for (const a of world.animals) {
      if (a.state === 'nell’alveare' || a.state === 'nel formicaio') continue;
      const [x, y] = renderer.toScreen(a.x, a.y, a.z);
      const d = Math.hypot(x - sx, y - sy);
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    if (best) {
      select(best);
      if (goal.zoom < 22) goal.zoom = 22;
      return;
    }
    let flower: Plant | undefined;
    bd = Math.max(18, cam.zoom * 1.2);
    for (const p of world.plants) {
      const [x, y] = renderer.toScreen(p.x, p.y, world.plantTop(p));
      const d = Math.hypot(x - sx, y - sy);
      if (d < bd) {
        bd = d;
        flower = p;
      }
    }
    select(undefined, flower);
  };

  const act = (sx: number, sy: number): void => {
    const [x, y] = renderer.toWorld(sx, sy);
    if (tool === 'osserva') return pick(sx, sy);
    if (!world.inside(x, y, 6)) return hud.toast('Qui finisce il prato: scegli un punto più interno');
    if (tool === 'semina') {
      if (!world.sow(x, y)) hud.toast('Qui non attecchisce nulla: troppo fitto o troppa acqua');
    } else if (tool === 'pesticida') {
      world.spray(x, y);
      setTool('osserva');
    } else {
      world.release(tool, x, y);
      setTool('osserva');
    }
  };

  const pointers = new Map<number, { x: number; y: number }>();
  let travel = 0;
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) travel = 0;
    pinch = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    travel += Math.hypot(dx, dy);
    if (pointers.size === 1 && travel > 5) {
      canvas.classList.add('trascina');
      if (animal) select();
      goal.x -= dx / cam.zoom;
      goal.y -= dy / cam.zoom / PERSP;
      cam.x -= dx / cam.zoom;
      cam.y -= dy / cam.zoom / PERSP;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch);
      pinch = d;
      travel = 99;
    }
  });
  const up = (e: PointerEvent): void => {
    if (!pointers.delete(e.pointerId)) return;
    canvas.classList.remove('trascina');
    if (e.type === 'pointerup' && travel <= 5 && pointers.size === 0) act(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const step = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-120, Math.min(120, step)) * 0.0022));
    },
    { passive: false },
  );
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' && e.target instanceof HTMLButtonElement) return;
    const pan = 90 / cam.zoom;
    const keys: Record<string, () => void> = {
      ' ': () => setSpeed(speed ? 0 : lastSpeed),
      '1': () => setSpeed(1),
      '2': () => setSpeed(4),
      '3': () => setSpeed(16),
      h: () => hud.toggle(),
      Escape: () => (tool !== 'osserva' ? setTool('osserva') : select()),
      ArrowLeft: () => void (goal.x -= pan),
      ArrowRight: () => void (goal.x += pan),
      ArrowUp: () => void (goal.y -= pan / PERSP),
      ArrowDown: () => void (goal.y += pan / PERSP),
      '+': () => zoomAt(renderer.width / 2, renderer.height / 2, 1.25),
      '-': () => zoomAt(renderer.width / 2, renderer.height / 2, 0.8),
    };
    const fn = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!fn) return;
    if (e.key.startsWith('Arrow') && animal) select();
    e.preventDefault();
    fn();
  });

  // --------------------------------------------------------------- ciclo

  let last = performance.now();
  let debt = 0;
  let clock = 0;
  let uiTimer = 0;
  const frame = (t: number): void => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    clock += dt;
    debt += dt * speed;
    const limit = performance.now() + 11;
    while (debt >= DT) {
      world.step();
      debt -= DT;
      if (performance.now() > limit) debt = Math.min(debt, DT);
    }
    const k = debt / DT;

    if (animal?.dead) {
      hud.toast(`${animal.name} non c’è più: ${{ predato: 'è finito nella catena alimentare', vecchiaia: 'ha vissuto fino in fondo', fame: 'non ha trovato cibo', gelo: 'non ha retto il freddo', freddo: 'non ha retto il freddo', veleno: 'il pesticida non l’ha risparmiato' }[animal.state] ?? 'addio'}`);
      select();
    }
    if (plant?.dead) select();
    if (animal) {
      goal.x = animal.px + (animal.x - animal.px) * k;
      goal.y = animal.py + (animal.y - animal.py) * k - (animal.z * 0.8) / PERSP;
      // Sui telefoni il cartellino occupa il basso: l'insetto sta più in alto.
      if (renderer.width <= 760) goal.y += (renderer.height * 0.14) / goal.zoom / PERSP;
    }
    clampGoal();
    const e = 1 - Math.exp(-dt * (animal ? 4.5 : 3.6));
    cam.zoom *= Math.pow(goal.zoom / cam.zoom, e);
    cam.x += (goal.x - cam.x) * e;
    cam.y += (goal.y - cam.y) * e;
    renderer.draw(world, k, clock);

    uiTimer -= dt;
    if (uiTimer <= 0) {
      uiTimer = 0.2;
      hud.update(world, animal, plant);
      let bees = 0;
      if (sound.on) for (const a of world.animals) if (a.kind === 'ape' && a.moving && Math.hypot(a.x - cam.x, a.y - cam.y) < 700 / cam.zoom) bees++;
      sound.update({ light: world.light, act: world.act, rain: world.rain > 0, bees, time: clock });
    }
  };
  requestAnimationFrame(frame);

  if (import.meta.env.DEV) {
    Object.assign(window, {
      eco: { world: () => world, renderer, goal, select, setSpeed, skip: (s: number) => { for (let i = 0; i < s / DT; i++) world.step(); }, frame: () => renderer.draw(world, 0, clock) },
    });
  }
}

try {
  start();
} catch (err) {
  console.error(err);
  const msg = document.createElement('div');
  msg.className = 'avviso';
  msg.textContent = 'Il prato ha bisogno di WebGL 2, che questo browser non offre. Prova ad aggiornarlo o ad attivare l’accelerazione grafica.';
  document.body.append(msg);
}
