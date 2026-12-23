/**
 * Scarica il clima vero dei luoghi e lo riassume mese per mese in src/sim/clima-dati.ts: node scripts/clima.mjs
 * Serve solo per aggiornare i dati o aggiungere un luogo: il prato non usa mai la rete.
 * Fonte: Open-Meteo (CC BY 4.0), rianalisi ERA5 ed ERA5-Land di Copernicus/ECMWF. È la stessa per tutto il periodo, così gli anni si possono confrontare.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FROM = 1960;
/** L'ultimo anno intero: gli anni del prato vanno da marzo a febbraio. */
const TO = 2025;
const PLACES = {
  dolomiti: { lat: 46.02, lon: 11.9, quota: 325 },
  carso: { lat: 45.73, lon: 13.75, quota: 280 },
  maremma: { lat: 42.67, lon: 11.1, quota: 15 },
};
const VARS = ['temperature_2m_mean', 'precipitation_sum', 'et0_fao_evapotranspiration'];
/** Anni per richiesta: quelle lunghe si bloccano. */
const CHUNK = 5;
/** I blocchi già arrivati restano qui: se il servizio si ferma, si riparte da dove si era. */
const CACHE = join(tmpdir(), 'ecosim-clima');
mkdirSync(CACHE, { recursive: true });

async function days({ lat, lon, quota }, from) {
  const end = Math.min(TO, from + CHUNK - 1) + 1;
  const file = join(CACHE, `${lat}_${lon}_${quota}_${from}_${end}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&elevation=${quota}&start_date=${from}-03-01&end_date=${end}-02-${end % 4 ? 28 : 29}&daily=${VARS}&timezone=GMT&models=era5_seamless`;
  for (let tries = 5; ; tries--) {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) }).catch((e) => ({ ok: false, status: e.name, text: () => '' }));
    if (res.ok) {
      const { daily } = await res.json();
      writeFileSync(file, JSON.stringify(daily));
      return daily;
    }
    if (!tries) throw new Error(`${res.status} ${await res.text()}`);
    // Il servizio è gratuito e chiede di andare piano.
    await new Promise((ok) => setTimeout(ok, 8000));
  }
}

// Una richiesta per volta: quelle contemporanee vengono rifiutate.
const got = [];
for (const p of Object.values(PLACES)) {
  const daily = { time: [] };
  for (let y = FROM; y <= TO; y += CHUNK) for (const [k, v] of Object.entries(await days(p, y))) daily[k] = (daily[k] ?? []).concat(v);
  got.push(daily);
}

let out = `// Generato da scripts/clima.mjs: non modificare a mano.\n// Dati: Open-Meteo.com (CC BY 4.0), da ERA5 ed ERA5-Land, Copernicus Climate Change Service / ECMWF.\n\n/** Primo anno: ogni anno ha dodici mesi, da marzo a febbraio. */\nexport const FROM = ${FROM};\n\n/** Per ogni mese: temperatura media in decimi di grado, pioggia in mm, acqua che l’aria potrebbe far evaporare in mm. */\nexport const DATI = {\n`;
Object.keys(PLACES).forEach((name, at) => {
  const months = Array.from({ length: (TO - FROM + 1) * 12 }, () => ({ n: 0, t: 0, p: 0, e: 0 }));
  const daily = got[at];
  daily.time.forEach((d, i) => {
    const v = VARS.map((k) => daily[k][i]);
    if (v.some((x) => typeof x !== 'number')) throw new Error(`${name}: manca il ${d}`);
    const m = months[(Number(d.slice(0, 4)) - FROM) * 12 + Number(d.slice(5, 7)) - 3];
    m.n++;
    m.t += v[0];
    m.p += v[1];
    m.e += v[2];
  });
  if (months.some((m) => m.n < 28 || m.n > 31)) throw new Error(`${name}: mesi incompleti`);
  out += `  ${name}: {\n    t: [${months.map((m) => Math.round((m.t / m.n) * 10))}],\n    p: [${months.map((m) => Math.round(m.p))}],\n    e: [${months.map((m) => Math.round(m.e))}],\n  },\n`;
  console.log(`${name}: ${months.length} mesi`);
});
writeFileSync(new URL('../src/sim/clima-dati.ts', import.meta.url), `${out}};\n`);
