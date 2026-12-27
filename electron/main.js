// EcoSim come programma: una finestra sola, senza rete, con i file del gioco letti dal disco.
import { app, BrowserWindow, Menu, dialog, net, protocol, session, shell } from 'electron';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist-app');
const CASA = 'app://ecosim/';
const MISURA = process.argv.includes('--misura');
/** Con `--schermo` si misura al passo del monitor, per vedere gli scatti. */
const LIBERA = MISURA && !process.argv.includes('--schermo');
const opzione = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);

// Un indirizzo proprio e stabile: i salvataggi restano legati a questo, non alla cartella del programma.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
// Sui portatili con due schede video, quella veloce.
app.commandLine.appendSwitch('force_high_performance_gpu');
if (MISURA) app.commandLine.appendSwitch('force-device-scale-factor', '1');
if (LIBERA) {
  // Senza il tetto dello schermo la scheda lavora a piena frequenza, e i tempi sono veri.
  app.commandLine.appendSwitch('disable-frame-rate-limit');
  app.commandLine.appendSwitch('disable-gpu-vsync');
}
// Le prove usano una cartella a parte, così non toccano i prati veri.
const dati = opzione('dati');
if (dati) app.setPath('userData', dati);

const memo = () => join(app.getPath('userData'), 'finestra.json');
const ricorda = () => {
  try {
    return JSON.parse(readFileSync(memo(), 'utf8'));
  } catch {
    return { grande: true, intero: false };
  }
};

let finestra = null;

/** Chiede al gioco di salvare, ma non aspetta per sempre. */
const salva = async () => {
  if (!finestra || finestra.webContents.isCrashed()) return;
  const fine = new Promise((ok) => setTimeout(ok, 4000));
  await Promise.race([finestra.webContents.executeJavaScript('window.ecoSalva?.()').catch(() => {}), fine]);
};
const intero = () => finestra?.setFullScreen(!finestra.isFullScreen());

const menu = () =>
  Menu.buildFromTemplate([
    {
      label: 'Gioco',
      submenu: [
        { label: 'Esci', accelerator: 'Alt+F4', click: () => finestra?.close() },
      ],
    },
    {
      label: 'Vista',
      submenu: [
        { label: 'Schermo intero', accelerator: 'F11', click: intero },
        ...(app.isPackaged ? [] : [{ label: 'Strumenti di sviluppo', accelerator: 'F12', click: () => finestra?.webContents.toggleDevTools() }]),
      ],
    },
  ]);

function apri() {
  const m = ricorda();
  finestra = new BrowserWindow({
    width: m.w ?? 1440, height: m.h ?? 860, x: MISURA ? 0 : m.x, y: MISURA ? 0 : m.y, minWidth: 640, minHeight: 480,
    show: false, autoHideMenuBar: true, backgroundColor: '#1c1622', title: 'EcoSim', useContentSize: MISURA, frame: !MISURA,
    webPreferences: { backgroundThrottling: !MISURA, spellcheck: false },
  });
  const f = finestra;
  if (MISURA) {
    const [w, h] = (opzione('misure') ?? '1920x1080').split('x').map(Number);
    // Più grande dello schermo, se serve: conta quanti punti si dipingono.
    f.setContentSize(w, h);
    f.webContents.on('console-message', (e) => {
      if (e.message.startsWith('SCATTA ')) {
        const cartella = join(app.getPath('userData'), 'foto');
        mkdirSync(cartella, { recursive: true });
        void f.webContents.capturePage().then((i) => writeFileSync(join(cartella, `${e.message.slice(7)}.png`), i.toPNG()));
      }
      if (e.message.startsWith('MISURA ')) console.log(e.message.slice(7));
      if (e.level === 'error') console.error(e.message);
      if (e.message === 'MISURA fine') app.exit(0);
    });
    setTimeout(() => app.exit(2), 100000);
  }
  f.once('ready-to-show', () => {
    if (m.grande && !MISURA) f.maximize();
    f.show();
    if (m.intero && !MISURA) f.setFullScreen(true);
  });
  let chiudo = false;
  f.on('close', (e) => {
    if (MISURA || chiudo) return;
    e.preventDefault();
    chiudo = true;
    const b = f.getNormalBounds();
    try {
      writeFileSync(memo(), JSON.stringify({ x: b.x, y: b.y, w: b.width, h: b.height, grande: f.isMaximized(), intero: f.isFullScreen() }));
    } catch {
      // La posizione della finestra non vale un errore.
    }
    void salva().then(() => f.destroy());
  });
  f.on('closed', () => (finestra = null));
  f.webContents.on('render-process-gone', (_, d) => {
    if (d.reason === 'clean-exit') return;
    const s = dialog.showMessageBoxSync(f, { type: 'error', title: 'EcoSim', message: 'Il gioco si è fermato.', detail: 'L’ultimo salvataggio automatico è al sicuro.', buttons: ['Riapri', 'Esci'] });
    if (s === 0) f.reload();
    else f.destroy();
  });
  // Dal gioco non si esce verso il web: i collegamenti si aprono nel browser.
  const fuori = (url) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
  };
  f.webContents.setWindowOpenHandler(({ url }) => (fuori(url), { action: 'deny' }));
  f.webContents.on('will-navigate', (e) => {
    if (e.url.startsWith(CASA)) return;
    e.preventDefault();
    fuori(e.url);
  });
  void f.loadURL(CASA + (opzione('pagina') ?? 'index.html') + (MISURA ? '?misura#felce-vento-35' : ''));
}

// Due copie aperte insieme si contenderebbero gli stessi salvataggi.
if (!dati && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (finestra?.isMinimized()) finestra.restore();
    finestra?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  // Senza `await` in cima al file: Electron è pronto solo dopo averlo letto tutto.
  void app.whenReady().then(() => {
    protocol.handle('app', (r) => {
      const u = new URL(r.url);
      const file = normalize(join(RADICE, decodeURIComponent(u.pathname)));
      if (u.host !== 'ecosim' || !file.startsWith(RADICE + sep)) return new Response('', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });
    session.defaultSession.setPermissionRequestHandler((_, cosa, ok) => ok(cosa === 'clipboard-sanitized-write' || cosa === 'fullscreen'));
    Menu.setApplicationMenu(menu());
    apri();
  });
}
