import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './ui/style.css';
import { Operatore } from './render/operatore.ts';
import { SIZE, Renderer } from './render/renderer.ts';
import { inCantiere } from './sim/casa.ts';
import { CASA } from './paesaggio/tane.ts';
import { isBeast } from './sim/fauna.ts';
import { ANIMALS, VERT, type Beast } from './sim/species.ts';
import { BUSHES } from './sim/frutti.ts';
import { H, W, World, YEAR, hidden, measure, type Animal, type Nest, type Plant, type Tree } from './sim/world.ts';
import { SAVE, restore } from './sim/memoria.ts';
import type { Storia } from './sim/cronaca.ts';
import { Ponte } from './sim/ponte.ts';
import { Archivio, Turno, fromFile, type Meta } from './ui/archivio.ts';
import { season } from './ui/raccolta.ts';
import { Ambience } from './ui/audio.ts';
import { KILLERS, daCasa, descrivi, place } from './ui/parole.ts';
import { Hud, stageOf } from './ui/hud.ts';
import { Nuvole } from './ui/ricordi.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#prato')!;
const root = document.querySelector<HTMLElement>('#hud')!;
const MAX_ZOOM = 72;
const MAMMIFERI = new Set<Beast>(['topo', 'lepre', 'riccio', 'volpe', 'capriolo', 'lupo', 'orso', 'pipistrello', 'camoscio', 'marmotta', 'scoiattolo', 'cinghiale']);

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

/** Quanto avvicinarsi per vedere bene un vertebrato: un topo da vicino, un orso da più lontano. */
const ritratto = (a: Animal & { kind: Beast }): number => Math.min(38, Math.max(15, 270 / SIZE[a.kind]));

/** Dentro il nido sono una folla: si guarda il nido, non il singolo. */
const COLONY = new Set(['ape', 'fuco', 'regina', 'formica']);

function farewell(a: Animal): string {
  if (a.state === 'incoronata') return `${a.name} ora è regina: non lascerà più l’alveare`;
  if (a.state === 'partito' && isBeast(a)) return `${a.name} è cresciut${a.female ? 'a' : 'o'}: qui è affollato, e parte in cerca di un territorio`;
  if (a.state === 'partito') return `${a.name} è un ranocchio, e parte in cerca di un altro stagno`;
  const o = a.female ? 'a' : 'o';
  const who = a.kind === 'uovo' ? `Le uova di ${a.mother}` : a.name;
  if (a.state === 'predato') return a.kind === 'uovo' ? `${who} sono state mangiate ${KILLERS[a.killer!] ?? ''}` : `${who} è stat${o} catturat${o} ${KILLERS[a.killer!] ?? ''}`;
  const why: Record<string, string> = {
    vecchiaia: 'ha vissuto fino in fondo',
    ferite: 'le ferite della lotta erano troppo profonde',
    sete: 'è morto di sete',
    fame: 'non ha trovato cibo',
    gelo: 'il freddo è stato troppo',
    freddo: 'il freddo è stato troppo',
    veleno: 'il pesticida non perdona',
    accoppiamento: 'i fuchi muoiono accoppiandosi con la regina',
    rivale: 'nell’alveare c’è già una regina',
    debole: 'i genitori erano parenti stretti, ed era troppo debole',
    caduto: a.age < (VERT[a.kind as Beast]?.wean ?? 0) ? 'il suo nido è caduto' : 'il suo albero è caduto',
    smarrito: 'era in bocca alla madre quando lei è morta',
    secca: 'l’acqua si è ritirata troppo in fretta',
    malattia: 'la malattia è stata più forte',
    varroa: 'nata con le ali accartocciate dalla varroa',
    parassitoidi: 'le larve di una vespina lo hanno mangiato da dentro',
    'spinto fuori dal nido': 'il piccolo di cuculo non divide il nido con nessuno',
    scoperto: 'la padrona del nido ha riconosciuto l’uovo del cuculo',
  };
  return `${who} non c’è più: ${why[a.state] ?? 'addio'}`;
}

async function start(): Promise<void> {
  const renderer = new Renderer(canvas);
  const cam = renderer.cam;
  const sound = new Ambience();
  /** La copia da disegnare: il prato vero vive su un altro core, e qui ne arrivano le notizie. */
  let world!: World;
  const ponte = new Ponte((why) => {
    console.error(why);
    hud?.toast('Il prato si è fermato per un errore: riaprilo per ripartire dall’ultimo salvataggio');
  });
  let speed = 1;
  let lastSpeed = 1;
  let clock = 0;
  const operatore = new Operatore();
  let animal: Animal | undefined;
  let plant: Plant | undefined;
  let nest: Nest | undefined;
  /** Dove la telecamera sta andando. */
  const goal = { x: W / 2, y: H / 2, zoom: 8, giro: 0, alza: 0, z: 0 };

  /** Si guarda con gli occhi dell'animale scelto. */
  let dentro = false;
  const occhio = (v: boolean): void => {
    if (v && (!animal || animal.kind === 'uovo')) return hud.toast('Prima scegli un animale: poi si guarda con i suoi occhi');
    dentro = v;
    if (v) hud.invito.chiudi();
    renderer.occhio = v ? animal!.id : 0;
    renderer.testa.giro = renderer.testa.alza = 0;
    // Ai mammiferi mancano i coni del rosso: per loro il papavero è scuro quanto l'erba.
    canvas.style.filter = v && isBeast(animal!) && MAMMIFERI.has(animal!.kind) ? 'url(#due-coni)' : '';
    hud.setOcchio(v);
    guardato = 0;
  };
  let guardato = 0;
  /** Il buio attorno al foro, per chi guarda fuori da un cavo nel legno. */
  const buco = document.createElement('div');
  buco.className = 'buco';
  buco.hidden = true;
  canvas.after(buco);
  /** Dice chi ha davanti chi presta gli occhi: lo stesso conto con cui la simulazione decide cacce e fughe. */
  const guarda = (): void => {
    const a = animal!;
    const titolo = `Con gli occhi di ${a.name}`;
    if (hidden(a)) {
      const testo = daCasa(world, a);
      if (testo || !renderer.paesaggio.occhi) return hud.racconta(titolo, testo || 'È al riparo, e da lì non si vede niente. Quando esce, si guarda con lui.');
    }
    const visti = world.vista.intorno(a, hidden);
    // Quasi tutti vedono anche di lato, dove lo schermo non arriva.
    const dove = (b: Animal): string => {
      const g = Math.atan2(b.y - a.y, b.x - a.x) - a.dir;
      const l = Math.atan2(Math.sin(g), Math.cos(g));
      return Math.abs(l) < 0.6 ? '' : Math.abs(l) > 2.4 ? ' alle spalle' : l < 0 ? ' a sinistra' : ' a destra';
    };
    const nomi = visti.slice(0, 3).map((b) => `${VERT[b.kind as Beast].article} a ${Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 6.5)} metri${dove(b)}`);
    const altri = visti.length - nomi.length;
    if (isBeast(a) && inCantiere(a)) return hud.racconta(titolo, `${a.state.replace(/^./, (c) => c.toUpperCase())}.${visti.length ? ` Intorno ha ${VERT[visti[0].kind as Beast].article}.` : ''}`);
    if (a.state.startsWith('beve') && isBeast(a)) return hud.racconta(titolo, 'Beve, con la testa china sull’acqua.' + (visti.length ? ` Intorno ha ${VERT[visti[0].kind as Beast].article}.` : ''));
    const aria = world.nebbia > 0.25 ? ' C’è nebbia.' : world.light < 0.3 ? ' È buio.' : '';
    hud.racconta(titolo, !isBeast(a) ? 'Trascina per girare la testa.' : (visti.length ? `Vede ${nomi.join(', ')}${altri ? ` e ${altri === 1 ? 'un altro' : `altri ${altri}`}` : ''}.` : 'Non vede nessuno.') + aria);
  };

  const select = (a?: Animal, p?: Plant, n?: Nest): void => {
    const resta = dentro && !!a && a.kind !== 'uovo';
    animal = a;
    plant = p;
    nest = n;
    renderer.selected = a?.id ?? 0;
    ponte.segui(renderer.selected);
    if (dentro) occhio(resta);
  };
  const visit = (x: number, y: number, zoom = 30): void => {
    goal.x = x;
    goal.y = y;
    goal.zoom = Math.max(goal.zoom, zoom);
  };

  /** La regia: la telecamera sceglie da sola cosa guardare. */
  let regia = false;
  let shot = { key: '', from: 0 };
  let giro = 0;
  const direct = (v: boolean): void => {
    regia = v;
    shot = { key: '', from: -99 };
    hud.setDirector(v);
  };
  const cut = (now: number): void => {
    const scenes = world.scenes.filter((s) => world.time - s.t < 3);
    const current = scenes.find((s) => s.key === shot.key);
    const age = now - shot.from;
    // Una scena si guarda per intero, ma dopo un po' si cambia; una più importante la interrompe.
    // Ciò che capita a chi è in una storia vale di più: è lui che si vuole rivedere.
    const storie = world.cronaca.storie.filter((s) => s.fine < 0);
    const di = (id: number): Storia | undefined => storie.find((s) => s.chi.includes(id));
    const peso = (s: { id: number; weight: number }): number => s.weight + (di(s.id) ? 3 : 0);
    const best = scenes.filter((s) => s.key !== shot.key).sort((a, b) => peso(b) - peso(a))[0];
    if (age < 5 || (current && age < 22 && !(best && peso(best) > peso(current) + 2)) || (!current && age < 9) || (!best && age < 14)) return;
    // Quando non succede niente si torna dai protagonisti, a turno; se dormono tutti, da chi è in giro.
    const svegli = best ? [] : storie.filter((s) => {
      const e = world.animal(s.eroe);
      return e && !hidden(e) && e.id !== animal?.id;
    });
    const storia = svegli[giro++ % (svegli.length || 1)];
    const extra = best || storia ? [] : world.animals.filter((a) => isBeast(a) && !hidden(a) && a.moving);
    const a = best ? world.animal(best.id) : storia ? world.animal(storia.eroe) : extra[Math.floor(Math.random() * extra.length)];
    if (!a) return;
    shot = { key: best?.key ?? '', from: now };
    select(a);
    goal.zoom = a && isBeast(a) ? ritratto(a) * 0.8 : 26;
    if (best) hud.voce.dice({ text: best.text, capo: di(best.id)?.titolo, peso: 1 });
    else if (storia) hud.voce.dice({ text: storia.capitoli[storia.capitoli.length - 1].text, capo: storia.titolo, peso: 1 });
  };

  /** Dov'è arrivato chi legge: l'ultima riga di ogni storia, i nessi e gli anni già raccontati. */
  let letto = { storie: new Map<number, string>(), nessi: 0, anno: 0 };
  let daPresentare = false;
  let appenaNato = false;
  const segna = (): void => {
    const { storie, nessi, annate } = world.cronaca;
    letto = { storie: new Map(storie.map((s) => [s.id, s.capitoli[s.capitoli.length - 1]?.text ?? ''])), nessi: nessi[nessi.length - 1]?.t ?? -1, anno: annate[annate.length - 1]?.anno ?? 0 };
  };
  const racconta = (ora: number): void => {
    const { storie, nessi, annate } = world.cronaca;
    if (daPresentare) {
      const s = world.cronaca.principale;
      const e = s && world.animal(s.eroe);
      if (s && e) {
        daPresentare = false;
        segna();
        const ultima = annate[annate.length - 1];
        const nuovo = appenaNato;
        hud.invito.mostra({
          kind: e.kind, nome: e.name, titolo: nuovo ? `Questa è la storia di ${e.name}` : `Bentornato da ${e.name}`,
          testo: nuovo ? `${s.capitoli[0].text} Nessuno sa come andrà a finire.` : `${s.capitoli[s.capitoli.length - 1].text}${ultima ? ` L’ultimo anno raccontato è stato «${ultima.titolo}».` : ''}`,
          segui: () => vaiA(s),
        });
      }
    }
    for (const s of storie) {
      const c = s.capitoli[s.capitoli.length - 1];
      if (!c || letto.storie.get(s.id) === c.text) continue;
      const nuova = !letto.storie.has(s.id);
      letto.storie.set(s.id, c.text);
      // Il resoconto di stagione si legge nelle storie: a voce si dicono solo i fatti.
      if (c.tone === 'stagione' && !/partit/.test(c.text)) continue;
      hud.voce.dice({ capo: nuova ? `Comincia una storia: ${s.titolo}` : s.titolo, text: c.text, peso: c.tone === 'nascita' || c.tone === 'morte' ? 4 : 3, vai: () => (s.fine < 0 && world.animal(s.eroe) ? vaiA(s) : visit(c.x, c.y, 13)) });
    }
    for (const n of nessi) {
      if (n.t <= letto.nessi) continue;
      letto.nessi = n.t;
      hud.voce.dice({ capo: 'Una cosa tira l’altra', text: n.text, peso: 5, vai: () => hud.cronache.mostra('Anni') });
    }
    for (const a of annate) {
      if (a.anno <= letto.anno) continue;
      letto.anno = a.anno;
      hud.voce.dice({ capo: `Si è chiuso l’anno ${a.anno}`, text: `${a.titolo}. ${a.righe[0]?.text ?? ''}`, peso: 6, vai: () => hud.cronache.mostra('Anni') });
    }
    if (!hud.invito.aperto) hud.voce.passa(ora);
  };
  /** Dal protagonista di una storia, o dove è finita. */
  const vaiA = (s: Storia): void => {
    const a = world.animal(s.eroe);
    const c = s.capitoli[s.capitoli.length - 1];
    direct(false);
    if (!a) return visit(c.x, c.y, 13);
    select(a);
    visit(a.x, a.y, isBeast(a) ? ritratto(a) : 28);
  };

  let hud!: Hud;
  const show = (w: World, nuovo: boolean, view?: Meta['view']): void => {
    world = w;
    ponte.apri(w, nuovo);
    measure(w.scale);
    renderer.setWorld(world);
    select();
    renderer.resize();
    renderer.xray = false;
    hud.setXray(false);
    hud.meadows.setWorld(world);
    segna();
    daPresentare = true;
    appenaNato = nuovo;
    hud.voce.tace();
    hud.invito.chiudi();
    // Si apre su tutto il prato, poi ci si avvicina: all'alveare, o a dove si era rimasti.
    cam.x = W / 2;
    cam.y = H / 2;
    cam.zoom = renderer.minZoom;
    cam.giro = cam.alza = cam.z = goal.giro = goal.alza = goal.z = 0;
    const hive = world.nests[0] ?? cam;
    goal.x = view?.x ?? hive.x + (W / 2 - hive.x) * 0.3;
    goal.y = view?.y ?? hive.y + 4;
    goal.zoom = view?.zoom ?? Math.max(renderer.minZoom * 1.9, 9);
    if (codeFromUrl() !== w.code) history.replaceState(null, '', `#${encodeURIComponent(w.code)}`);
  };

  // ---------------------------------------------------------- salvataggio

  const store = await Archivio.open().catch(() => null);
  const turn = new Turno();
  /** Perché questo prato non si può salvare; vuoto se va tutto bene. */
  let blocked = '';
  let savedTick = -1;
  let warned = false;
  let opening = 0;

  const save = async (): Promise<boolean> => {
    // Un prato appena aperto e subito abbandonato non merita un posto nell'elenco.
    if (!store || blocked || !world || world.tick < 100) return false;
    if (world.tick === savedTick) return true;
    savedTick = world.tick;
    const meta: Meta = {
      code: world.code, saved: Date.now(), time: world.time, plants: world.plants.length, animals: world.animals.length,
      map: hud.thumbnail(), view: { x: goal.x, y: goal.y, zoom: goal.zoom },
    };
    try {
      await ponte.salva(meta);
      return true;
    } catch (err) {
      console.error(err);
      savedTick = -1;
      if (!warned) hud.toast('Il prato non si salva: forse lo spazio è finito');
      warned = true;
      return false;
    }
  };

  /** Apre un prato: da dove era rimasto se è salvato, altrimenti dal primo giorno. */
  const open = async (code: string): Promise<void> => {
    const mine = ++opening;
    if (world && world.code !== code) await save();
    let why = store ? '' : 'Su questo computer il prato non si può salvare: usa un file';
    if (!(await turn.take(code))) why = 'Questo prato è già aperto in un’altra finestra: qui non si salva';
    let w: World | undefined;
    let past = false;
    let view: Meta['view'] | undefined;
    try {
      const old = await store?.get(code);
      if (old) {
        past = old.saved.ecosim < SAVE;
        w = restore(old.saved);
        view = old.meta.view;
      }
    } catch (err) {
      // Non si riesce a leggere, ma non lo si sovrascrive: potrebbe tornare utile.
      console.error(err);
      w = undefined;
      why = past ? 'Salvato con una versione precedente del territorio: qui riparte da capo e non si salva. In «Prati» puoi ricominciarlo' : 'Il salvataggio non si legge: questo prato è ripartito da capo e non si salva';
    }
    if (mine !== opening) return;
    blocked = why;
    savedTick = w?.tick ?? -1;
    show(w ?? new World(code), !w, view);
    if (why) hud.toast(why);
    else if (w) hud.toast(`${w.code} riprende da dove l’avevi lasciato: ${season(w.time).toLowerCase()}`);
  };

  /** Sostituisce il prato con uno pronto, che prende il posto dell'eventuale salvataggio. */
  const adopt = async (w: World, nuovo = false): Promise<void> => {
    const mine = ++opening;
    if (world.code !== w.code) await save();
    const free = await turn.take(w.code);
    if (mine !== opening) return;
    blocked = !store ? 'Su questo computer il prato non si può salvare: usa un file' : free ? '' : 'Questo prato è già aperto in un’altra finestra: qui non si salva';
    savedTick = -1;
    show(w, nuovo);
    await save();
  };

  const importFile = async (file: File): Promise<void> => {
    try {
      const data = await fromFile(file);
      // Prima si prova su una copia: un file strano non deve rovinare il prato aperto.
      const trial = restore(structuredClone(data));
      for (let i = 0; i < 50; i++) trial.step();
      const w = restore(data);
      measure(world.scale);
      const go = (): void => void adopt(w).then(() => hud.toast(`${w.code}: ${season(w.time).toLowerCase()}`));
      const old = w.code === world.code ? world.time : (await store?.list())?.find((m) => m.code === w.code)?.time;
      if (old === undefined) {
        hud.meadows.toggle(false);
        go();
      } else hud.meadows.ask(`Hai già ${w.code} (${season(old).toLowerCase()}). Quello nel file è fermo a: ${season(w.time).toLowerCase()}.`, 'Sostituisci con il file', go);
    } catch (err) {
      // La prova può aver cambiato le misure: si torna a quelle del prato aperto.
      measure(world.scale);
      console.error(err);
      hud.toast(err instanceof Error && /file|salvataggio/i.test(err.message) ? err.message : 'Questo file non si riesce ad aprire');
    }
  };

  const exportFile = async (): Promise<void> => {
    const name = `${world.code.replace(/[^\p{L}\p{N}-]+/gu, '-') || 'prato'}-anno-${world.year}.ecosim`;
    try {
      const url = URL.createObjectURL(await ponte.esporta());
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      hud.toast(`Salvato: ${name}`);
    } catch (err) {
      console.error(err);
      hud.toast('Il file non si è potuto creare');
    }
  };

  const setSpeed = (v: number): void => {
    if (v > 0) lastSpeed = v;
    speed = v;
    hud.setSpeed(v);
  };
  const xray = (): boolean => {
    renderer.xray = !renderer.xray;
    hud.setXray(renderer.xray);
    return renderer.xray;
  };
  hud = new Hud(root, renderer.atlas, {
    speed: setSpeed,
    sound: () => sound.toggle(),
    meadows: {
      save,
      list: async () => (await store?.list()) ?? [],
      status: () => blocked,
      open: (code) => void open(code),
      remove: async (code) => store?.remove(code),
      fresh: (climate, land) => {
        const code = (land || freshCode()) + (climate && `@${climate}`);
        if (code === world.code) hud.toast('È il prato che hai già aperto: scegli un altro clima o una terra nuova');
        else if (code.length > 40) hud.toast('Il nome di questo prato è troppo lungo per cambiargli clima');
        else void open(code);
      },
      restart: () => {
        const code = world.code;
        void (async () => {
          await store?.remove(code);
          await adopt(new World(code), true);
        })();
      },
      share: async () => {
        try {
          // Dal programma si condivide l'indirizzo del sito, che si apre ovunque.
          await navigator.clipboard.writeText(location.protocol === 'app:' ? `https://mbertoncini.github.io/EcoSim/${location.hash}` : location.href);
          return true;
        } catch {
          return false;
        }
      },
      exportFile,
      importFile: (f) => void importFile(f),
    },
    release: () => select(),
    follow: (id) => {
      const a = world.animal(id);
      if (!a) return hud.toast('Non c’è più');
      select(a);
      visit(a.x, a.y, isBeast(a) ? ritratto(a) : 30);
    },
    xray,
    occhio: () => occhio(!dentro),
    storia: (s) => vaiA(s),
    layer: (l) => {
      renderer.layer = l;
    },
    director: () => direct(!regia),
    see: (at) => {
      direct(false);
      const a = at.id ? world.animal(at.id) : undefined;
      if (a && !a.dead) {
        select(a);
        return visit(a.x, a.y, isBeast(a) ? ritratto(a) : 28);
      }
      select();
      visit(at.x, at.y, 13);
    },
    go: (x, y) => {
      direct(false);
      select();
      goal.x = x;
      goal.y = y;
    },
    species: (key) => {
      direct(false);
      if (key.startsWith('malati_')) {
        const of = key.slice(7);
        const list = world.animals.filter((a) => a.ill?.of === of && a.id !== animal?.id);
        const a = list[Math.floor(Math.random() * list.length)];
        if (!a) return hud.toast(animal?.ill?.of === of ? 'Non ci sono altri malati' : 'Nessuno ne soffre, adesso');
        select(a);
        return visit(a.x, a.y, isBeast(a) ? ritratto(a) : 30);
      }
      if (key === 'covata' || key === 'covata_formica') {
        const list = world.nests.filter((n) => n.type === (key === 'covata' ? 'alveare' : 'formicaio'));
        const n = list[(list.findIndex((o) => o.id === nest?.id) + 1) % list.length];
        if (!n) return hud.toast('Non c’è nessun nido');
        select(undefined, undefined, n);
        visit(n.x, n.y - 2, 26);
        return;
      }
      if (key !== 'fiori' && key !== 'afidi') {
        const list = world.animals.filter((a) => stageOf(a) === key && a.id !== animal?.id && !(hidden(a) && COLONY.has(a.kind)));
        const a = list[Math.floor(Math.random() * list.length)];
        if (!a) return hud.toast(animal && stageOf(animal) === key ? 'Non se ne vedono altri' : 'Ora non se ne vedono');
        select(a);
        visit(a.x, a.y, isBeast(a) ? ritratto(a) : a.home ? 16 : 30);
        return;
      }
      const list = key === 'afidi' ? [...world.plants].sort((a, b) => b.aphids - a.aphids).slice(0, 5) : world.plants.filter((p) => p.bloom > 0.5);
      const p = list[Math.floor(Math.random() * list.length)] ?? world.plants[0];
      if (!p) return;
      select(undefined, p);
      visit(p.x, p.y - world.plantTop(p), key === 'afidi' ? 44 : 30);
    },
  });
  const clouds = new Nuvole((c, kind, hue) => kind !== 'uovo' && hud.figure(c, kind, hue));
  root.before(clouds.canvas);
  hud.vero = (p) => renderer.ritratto(p);
  renderer.suRitratto = () => hud.asciutti();
  hud.asciutti();
  setSpeed(1);
  await open(codeFromUrl() || (await store?.list().catch(() => []))?.[0]?.code || freshCode());
  window.addEventListener('hashchange', () => {
    const c = codeFromUrl();
    if (c && c !== world.code) void open(c);
  });
  // Salvare non ferma più il disegno: si può fare spesso.
  setInterval(() => void save(), 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void save();
  });
  window.addEventListener('pagehide', () => void save());
  // Il programma per Windows aspetta questo salvataggio prima di chiudersi.
  Object.assign(window, { ecoSalva: save });

  // ------------------------------------------------------------- comandi

  const clampGoal = (): void => {
    goal.zoom = Math.min(MAX_ZOOM, Math.max(renderer.minZoom, goal.zoom));
    // Da lontano il prato resta al centro; da vicino ci si può affacciare fino al margine.
    const f = 1 - 0.75 * Math.min(1, Math.log(goal.zoom / renderer.minZoom) / Math.log(5));
    const hx = Math.min(W / 2, (renderer.width / 2 / goal.zoom) * f);
    const hy = Math.min(H / 2, (renderer.height / 1.7 / goal.zoom) * f);
    goal.x = Math.min(W - hx, Math.max(hx, goal.x));
    goal.y = Math.min(H - hy, Math.max(hy, goal.y));
  };
  const zoomAt = (sx: number, sy: number, f: number): void => {
    if (dentro) return;
    const old = goal.zoom;
    goal.zoom = Math.min(MAX_ZOOM, Math.max(renderer.minZoom, goal.zoom * f));
    if (animal) return;
    // Il punto sotto il puntatore resta dov'è; verso l'orizzonte non si corre troppo.
    const [x, y] = renderer.toWorld(sx, sy);
    const l = Math.hypot(x - goal.x, y - goal.y);
    const k = (1 - old / goal.zoom) * Math.min(1, renderer.width / old / 1.6 / (l || 1));
    goal.x += (x - goal.x) * k;
    goal.y += (y - goal.y) * k;
  };

  /** Sposta lo sguardo di tanti pixel, nella direzione in cui si guarda. */
  const slide = (dx: number, dy: number, both = false): void => {
    const [c, s] = [Math.cos(cam.giro), Math.sin(cam.giro)];
    const [a, b] = [dx / cam.zoom, dy / cam.zoom / Math.max(0.42, Math.sin(renderer.paesaggio.alto))];
    for (const o of both ? [goal, cam] : [goal]) {
      o.x += a * c - b * s;
      o.y += a * s + b * c;
    }
  };
  /** Gira attorno al punto che si guarda, e alza o abbassa lo sguardo. */
  const ruota = (giro: number, alza: number): void => {
    if (dentro) {
      const { testa } = renderer;
      testa.giro = Math.min(2.6, Math.max(-2.6, testa.giro + giro));
      testa.alza = Math.min(0.9, Math.max(-0.9, testa.alza + alza));
      guardato = clock;
      return;
    }
    operatore.tocca(clock);
    goal.giro += giro;
    goal.alza = Math.min(1.1, Math.max(-0.55, goal.alza + alza));
  };

  /** Alberi e carcasse non si seguono, ma raccontano qualcosa. */
  const describe = (sx: number, sy: number): void => {
    const [x, y] = renderer.toWorld(sx, sy);
    const fungus = cam.zoom > 5 && world.frutti.funghi.find((o) => Math.hypot(o.x - x, o.y - y) < 14 / cam.zoom + 0.6);
    if (fungus) return hud.toast(['Porcino: sotto terra è legato alle radici della quercia', 'Amanita muscaria: sotto terra è legata alle radici di betulle e abeti', 'Funghi a mensola: smontano il legno morto', 'Prataioli: crescono in cerchio, da un solo fungo sotto terra'][fungus.sp]);
    const bush = world.frutti.bushes.filter((b) => {
      const [bx, by] = renderer.toScreen(b.x, b.y);
      const s = BUSHES[b.sp].size * b.s * renderer.scala(b.x, b.y);
      return Math.abs(bx - sx) < Math.max(9, s * 0.45) && sy < by + 6 && sy > by - Math.max(16, s * 0.9);
    }).sort((a, b) => b.y - a.y)[0];
    if (bush) {
      const f = BUSHES[bush.sp];
      const now = bush.fruit > 0.05 ? (bush.ripe > 0.8 ? `pieno di ${f.berry} mature` : `${f.berry} ancora acerbe`).replace('pieno', bush.fruit > 0.5 ? 'pieno' : 'con qualche').replace(/con qualche di (.*) mature/, 'poche $1 mature') : bush.bloom > 0.3 ? 'in fiore' : bush.s < 0.3 ? 'appena nato' : '';
      return hud.toast(`${f.name}${now ? `, ${now}` : ''}${bush.by ? `. Il seme l’ha portato ${bush.by}` : ''}`);
    }
    const c = world.corpses.find((o) => o.full && Math.hypot(o.x - x, o.y - y) < 6);
    if (c) return hud.toast(c.meat > 0 ? `Carcassa di ${ANIMALS[c.kind].name.toLowerCase()}: ne resta ${c.meat > c.full * 0.66 ? 'quasi tutta' : c.meat > c.full * 0.33 ? 'circa metà' : 'poco'}` : `Ossa di ${ANIMALS[c.kind].name.toLowerCase()}: la terra sta riprendendo il resto`);
    let tree: Tree | undefined;
    for (const t of world.trees) {
      const [tx, ty] = renderer.toScreen(t.x, t.y);
      const wide = t.state === 'tronco' ? 14 * t.s : 1.5 + 2.5 * t.s;
      if (Math.abs(tx - sx) < Math.max(10, wide * renderer.scala(t.x, t.y)) && sy < ty + 8 && sy > ty - Math.max(20, (t.state === 'tronco' ? 6 : 40 * t.s) * renderer.scala(t.x, t.y)) && (!tree || renderer.scala(t.x, t.y) > renderer.scala(tree.x, tree.y))) tree = t;
    }
    // Una casa a terra: di chi è, e a che punto è.
    const casa = !tree && world.fauna.dens.find((d) => d.z < 1 && d.fatto > 0 && CASA[d.kind] && Math.hypot(d.x - x, d.y - y) < Math.max(2.5, SIZE[d.kind] * 0.5));
    if (casa) return hud.toast(descrivi(casa));
    if (!tree) {
      if (world.inside(x, y, 6)) hud.toast(place(world, x, y));
      return;
    }
    const name = ['Quercia', 'Betulla', 'Abete', 'Ginepro'][tree.sp];
    const o = tree.sp >= 2 ? 'o' : 'a';
    const years = Math.floor(tree.age / YEAR);
    const homes = [...new Set(world.fauna.dens.filter((d) => d.tree === tree!.id && !d.vuota).map((d) => ANIMALS[d.kind].name.toLowerCase()))];
    const age = years < 1 ? 'nat' + o + ' da meno di un anno' : `${years} ${years === 1 ? 'anno' : 'anni'}`;
    hud.toast((tree.state === 'tronco' ? `Tronco caduto di ${name.toLowerCase()}: funghi e insetti lo stanno smontando` : tree.state === 'secco' ? `${name} mort${o}, ancora in piedi` : `${name}, ${age}`) + (homes.length ? `. Ci abita: ${homes.join(', ')}` : ''));
  };

  const pick = (sx: number, sy: number): void => {
    if (dentro) return;
    direct(false);
    for (const l of [...renderer.lenses].reverse()) {
      if (Math.hypot(l.x - sx, l.y - sy) > l.r) continue;
      const n = world.nest(l.nest);
      if (n) return select(undefined, undefined, n);
      // Più clic sulla stessa tana passano da un abitante all'altro.
      return select(world.animal(l.ids[(l.ids.indexOf(animal?.id ?? 0) + 1) % l.ids.length]));
    }
    // I segnalini di chi è troppo lontano per vedersi: un clic e ci si avvicina.
    const segno = clouds.segni.find((s) => Math.hypot(s.x - sx, s.y - sy) < s.r + 3);
    const lontano = segno && world.animal(segno.id);
    if (lontano) {
      select(lontano);
      goal.zoom = isBeast(lontano) ? ritratto(lontano) : 22;
      return;
    }
    let best: Animal | undefined;
    let bd = 26;
    for (const a of world.animals) {
      if (hidden(a)) continue;
      const big = isBeast(a) ? SIZE[a.kind] * 0.29 : 0;
      const [x, y] = renderer.toScreen(a.x, a.y, a.z + big);
      const d = Math.max(0, Math.hypot(x - sx, y - sy) - big * renderer.scala(a.x, a.y) * 0.8);
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    if (best) {
      select(best);
      const zoom = isBeast(best) ? ritratto(best) : 22;
      if (goal.zoom < zoom) goal.zoom = zoom;
      return;
    }
    for (const n of world.nests) {
      const [x, y] = renderer.toScreen(n.x, n.y, n.type === 'alveare' ? 3 : 1.6);
      if (Math.hypot(x - sx, y - sy) < Math.max(16, renderer.scala(n.x, n.y) * (n.type === 'alveare' ? 2.8 : 1.8))) return select(undefined, undefined, n);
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
    if (!flower) describe(sx, sy);
    select(undefined, flower);
  };

  const pointers = new Map<number, { x: number; y: number }>();
  let travel = 0;
  let pinch = 0;
  let gira = false;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    gira = e.button === 2 || e.button === 1 || e.shiftKey;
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
      // Girando si può continuare a seguire un animale; spostandosi no.
      if (gira || dentro) return ruota(-dx * 0.0045, dy * 0.0035);
      if (regia) direct(false);
      if (animal) select();
      slide(-dx, -dy, true);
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
    if (e.type === 'pointerup' && travel <= 5 && pointers.size === 0 && !gira) pick(e.clientX, e.clientY);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointerdown', () => hud.invito.chiudi());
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
    if ((e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) && e.key !== 'Escape') return;
    const keys: Record<string, () => void> = {
      ' ': () => setSpeed(speed ? 0 : lastSpeed),
      '1': () => setSpeed(1),
      '2': () => setSpeed(4),
      '3': () => setSpeed(16),
      h: () => hud.toggle(),
      r: () => void xray(),
      o: () => occhio(!dentro),
      d: () => direct(!regia),
      m: () => hud.nextLayer(),
      e: () => void hud.book.toggle(),
      p: () => hud.meadows.toggle(),
      c: () => hud.cronache.toggle(),
      f: () => (daScattare = { testo: animal ? `${animal.name}, ${ANIMALS[animal.kind].name.toLowerCase()}: ${animal.state}` : `Il prato, ${season(world.time).toLowerCase()}`, who: animal?.id ?? 0, mio: true }),
      Escape: () => (dentro ? occhio(false) : hud.invito.aperto ? hud.invito.chiudi() : hud.meadows.open ? hud.meadows.toggle(false) : hud.book.open ? void hud.book.toggle(false) : hud.cronache.open ? hud.cronache.toggle(false) : select()),
      ArrowLeft: () => slide(-90, 0),
      ArrowRight: () => slide(90, 0),
      ArrowUp: () => slide(0, -90),
      ArrowDown: () => slide(0, 90),
      q: () => ruota(-Math.PI / 8, 0),
      w: () => ruota(Math.PI / 8, 0),
      n: () => {
        operatore.tocca(clock);
        // Al nord per la via più corta.
        goal.giro = Math.round(goal.giro / (2 * Math.PI)) * 2 * Math.PI;
        goal.alza = 0;
      },
      '+': () => zoomAt(renderer.width / 2, renderer.height / 2, 1.25),
      '-': () => zoomAt(renderer.width / 2, renderer.height / 2, 0.8),
    };
    const fn = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!fn) return;
    if (dentro && e.key.startsWith('Arrow')) {
      e.preventDefault();
      return ruota(e.key === 'ArrowLeft' ? -0.2 : e.key === 'ArrowRight' ? 0.2 : 0, e.key === 'ArrowUp' ? 0.12 : e.key === 'ArrowDown' ? -0.12 : 0);
    }
    if (e.key.startsWith('Arrow') && animal) select();
    e.preventDefault();
    fn();
  });

  // --------------------------------------------------------------- ciclo

  let last = performance.now();
  let uiTimer = 0;
  let vedere = 0;
  let daScattare: { testo: string; who: number; mio: boolean } | null = null;
  const frame = (t: number): void => {
    requestAnimationFrame(frame);
    // Dopo un avvio lento il primo fotogramma può portare un orario precedente a `last`.
    const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    clock += dt;
    const k = ponte.avanza(dt, speed);
    renderer.span = ponte.span;
    if (regia) cut(clock);

    if (animal?.gone) {
      hud.toast(`${animal.name} è partit${animal.female ? 'a' : 'o'} per l’Africa: se tutto va bene tornerà in primavera`);
      select();
    } else if (animal?.dead) {
      const gone = animal;
      // Alla schiusa si continua a seguire uno dei piccoli.
      const kid = gone.state === 'schiuso' ? world.animals.find((a) => a.motherId === gone.motherId && a.kind !== 'uovo' && a.age < 3) : undefined;
      if (gone.state === 'schiuso') hud.toast(kid ? `Le uova si sono schiuse: ecco ${kid.name}` : 'Le uova si sono schiuse, ma nessun piccolo è sopravvissuto');
      else hud.toast(farewell(gone));
      select(kid);
    }
    if (plant?.dead) select();
    if (nest && !world.nests.includes(nest)) select();
    goal.z = animal ? animal.z * 0.8 : 0;
    if (animal) {
      goal.x = animal.px + (animal.x - animal.px) * k;
      goal.y = animal.py + (animal.y - animal.py) * k;
      // Sui telefoni il cartellino occupa il basso: l'insetto sta più in alto.
      if (renderer.width <= 760) goal.y += (renderer.height * 0.14) / goal.zoom / 0.6;
    }
    operatore.segui(animal && isBeast(animal) && goal.zoom > 7 ? animal : undefined, goal, clock, dt);
    clampGoal();
    const e = 1 - Math.exp(-dt * (animal ? 4.5 : 3.6));
    cam.zoom *= Math.pow(goal.zoom / cam.zoom, e);
    cam.x += (goal.x - cam.x) * e;
    cam.y += (goal.y - cam.y) * e;
    cam.z += (goal.z - cam.z) * e;
    const g = 1 - Math.exp(-dt * 9);
    cam.giro += (goal.giro - cam.giro) * g;
    cam.alza += (goal.alza - cam.alza) * g;
    renderer.senzaCerchio = !!daScattare || dentro;
    // Lasciata stare, la testa torna a guardare avanti.
    if (dentro && clock - guardato > 4 && !pointers.size) for (const c of ['giro', 'alza'] as const) renderer.testa[c] *= Math.exp(-dt * 1.2);
    renderer.draw(world, k, clock);
    const foro = dentro ? renderer.buco : null;
    buco.hidden = !foro;
    if (foro) {
      // Il foro resta al suo posto mentre la testa gira.
      const largo = Math.tan((foro.campo * Math.PI) / 360);
      const [mezzo, alto] = [renderer.width / 2, renderer.height / 2];
      const punto = Math.max(mezzo, alto) / largo;
      const { style } = buco;
      style.setProperty('--x', `${(mezzo - Math.tan(foro.giro) * punto).toFixed(1)}px`);
      style.setProperty('--y', `${(alto + Math.tan(foro.alza) * punto).toFixed(1)}px`);
      style.setProperty('--w', `${(foro.w * punto).toFixed(1)}px`);
      style.setProperty('--h', `${(foro.h * punto).toFixed(1)}px`);
    }
    clouds.canvas.style.visibility = dentro ? 'hidden' : '';
    clouds.draw(world, renderer, k, clock, hud.pensa);
    hud.batti(clock);
    if (daScattare) {
      // Subito dopo il disegno: più tardi il quadro non è più sulla tela.
      hud.album.scatta(world, canvas, daScattare.testo, daScattare.who, daScattare.mio);
      if (daScattare.mio) hud.toast('Istantanea conservata nelle Cronache');
      daScattare = null;
    }

    uiTimer -= dt;
    if (uiTimer <= 0) {
      uiTimer = 0.2;
      const { width: vw, height: vh } = renderer;
      hud.update(world, animal, plant, nest, [[0, 0], [vw, 0], [vw, vh], [0, vh]].map(([x, y]) => renderer.toWorld(x, y)));
      if (dentro && animal) guarda();
      racconta(clock);
      vedere -= 0.2;
      if (vedere <= 0) {
        vedere = 0.6;
        for (const { kind, gesto } of hud.album.osserva(world, renderer)) if (!gesto) hud.toast(`Nuovo nell’album: ${ANIMALS[kind].name.toLowerCase()}. Ne hai visti ${hud.album.quanti} su ${hud.album.specie.length}`);
        const m = hud.album.momento(world, renderer, clock);
        if (m) daScattare = { ...m, mio: false };
      }
      let bees = 0;
      if (sound.on) for (const a of world.animals) if (a.kind === 'ape' && a.moving && Math.hypot(a.x - cam.x, a.y - cam.y) < 700 / cam.zoom) bees++;
      const owls = sound.on && world.light < 0.4 ? world.animals.filter((a) => a.kind === 'allocco' && !hidden(a)).length : 0;
      const frogs = sound.on ? world.animals.filter((a) => a.state === 'gracida').length : 0;
      const heard = (state: string): number => (sound.on ? world.animals.filter((a) => a.state === state).length : 0);
      // La lotta si sente solo da vicino.
      let [ringhi, grugniti] = [0, 0];
      if (sound.on && cam.zoom > 3) for (const a of world.animals) {
        const lupo = a.kind === 'lupo' && (a.state === 'azzanna la preda' || a.state === 'accerchia la preda');
        if (!lupo && !/^si (difende|divincola)/.test(a.state)) continue;
        const forte = Math.min(1, cam.zoom / 14) * Math.max(0, 1 - Math.hypot(a.x - cam.x, a.y - cam.y) / 90);
        if (lupo) ringhi = Math.max(ringhi, forte);
        else if (a.kind === 'cinghiale') grugniti = Math.max(grugniti, forte);
      }
      // Chi beve si sente da vicino, e più di tutto se si è nella sua testa.
      const sorsi = animal?.state === 'beve' && !hidden(animal) ? (dentro ? 1 : cam.zoom > 14 ? 0.35 : 0) : 0;
      sound.update({ ringhi, grugniti, sorsi, frogs, owls, wolves: heard('ulula'), crows: heard('gracchia'), peckers: heard('tambura sul tronco'), cuckoos: heard('canta: cu-cù'), light: world.light, act: world.act, rain: world.rain > 0, bees, time: clock });
    }
  };
  requestAnimationFrame(frame);

  // Per le prove e le misure, anche nel programma.
  if (import.meta.env.DEV || location.protocol === 'app:') {
    const eco = { world: () => world, renderer, goal, select, setSpeed, skip: (s: number) => ponte.salta(s), ponte, frame: () => (renderer.draw(world, 0, clock), clouds.draw(world, renderer, 0, clock, hud.pensa)), clouds };
    Object.assign(window, { eco });
    if (location.search === '?misura') void import('./paesaggio/misura.ts').then((m) => m.misura(eco));
  }
}

start().catch((err: unknown) => {
  console.error(err);
  const msg = document.createElement('div');
  msg.className = 'avviso';
  msg.textContent = 'Il prato ha bisogno di WebGL 2, che qui non si trova. Prova ad aggiornare i driver della scheda grafica.';
  document.body.append(msg);
});
