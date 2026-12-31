/** Paesaggio sonoro sintetizzato: vento, pioggia, ronzio, grilli e qualche uccello. Nessun file audio. */
export class Ambience {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private wind!: GainNode;
  private rain!: GainNode;
  private buzz!: GainNode;
  private crickets!: GainNode;
  private nextCuckoo = 0;
  private nextBird = 0;
  private nextCroak = 0;
  private nextHoot = 0;
  private nextHowl = 0;
  private nextCaw = 0;
  private nextDrum = 0;
  private nextRinghio = 0;
  private nextGrugnito = 0;
  private nextSorso = 0;
  on = false;

  toggle(): boolean {
    this.on = !this.on;
    if (this.on && !this.ctx) this.build();
    if (this.ctx) {
      void this.ctx.resume();
      this.master.gain.setTargetAtTime(this.on ? 0.5 : 0, this.ctx.currentTime, 0.4);
    }
    return this.on;
  }

  private build(): void {
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(c.destination);
    const buf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type: BiquadFilterType, freq: number, q: number): GainNode => {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master);
      src.start();
      return g;
    };
    this.wind = noise('lowpass', 420, 0.6);
    this.rain = noise('highpass', 2600, 0.3);

    this.buzz = c.createGain();
    this.buzz.gain.value = 0;
    const soft = c.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 700;
    for (const f of [198, 231, 247]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.3 + f / 700;
      const depth = c.createGain();
      depth.gain.value = 9;
      lfo.connect(depth).connect(o.frequency);
      lfo.start();
      o.connect(soft);
      o.start();
    }
    soft.connect(this.buzz).connect(this.master);

    this.crickets = c.createGain();
    this.crickets.gain.value = 0;
    for (const [f, rate] of [[4300, 14], [4720, 17]]) {
      const o = c.createOscillator();
      o.frequency.value = f;
      const am = c.createGain();
      am.gain.value = 0;
      const lfo = c.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = rate;
      const depth = c.createGain();
      depth.gain.value = 0.5;
      lfo.connect(depth).connect(am.gain);
      o.connect(am).connect(this.crickets);
      o.start();
      lfo.start();
    }
    this.crickets.connect(this.master);
  }

  /** Una voce roca: un dente di sega che trema, chiuso in un filtro. */
  private rauco(t: number, da: number, cala: number, dura: number, filtro: number, forte: number, trema: number): void {
    const c = this.ctx!;
    const o = c.createOscillator();
    const lfo = c.createOscillator();
    const am = c.createGain();
    const fondo = c.createGain();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(da, t);
    o.frequency.linearRampToValueAtTime(da * 1.12, t + dura * 0.3);
    o.frequency.linearRampToValueAtTime(da * cala, t + dura);
    lfo.frequency.value = trema;
    fondo.gain.value = 0.45;
    am.gain.value = 0.55;
    lfo.connect(fondo).connect(am.gain);
    f.type = 'bandpass';
    f.frequency.value = filtro;
    f.Q.value = 0.9;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(forte, t + dura * 0.2);
    g.gain.linearRampToValueAtTime(forte * 0.7, t + dura * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dura);
    o.connect(am).connect(f).connect(g).connect(this.master);
    o.start(t);
    lfo.start(t);
    o.stop(t + dura + 0.05);
    lfo.stop(t + dura + 0.05);
  }

  update(s: { light: number; act: number; rain: boolean; bees: number; frogs: number; owls: number; wolves: number; crows: number; peckers: number; cuckoos: number; ringhi: number; grugniti: number; sorsi: number; time: number }): void {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    const set = (g: GainNode, v: number): void => void g.gain.setTargetAtTime(v, t, 0.8);
    set(this.wind, 0.12 + 0.07 * Math.sin(s.time * 0.4));
    set(this.rain, s.rain && s.act > 0.15 ? 0.09 : 0);
    set(this.buzz, Math.min(0.022, s.bees * 0.005));
    set(this.crickets, (1 - s.light) * s.act * (s.rain ? 0 : 0.014));
    if (s.frogs > 0 && t > this.nextCroak) {
      // Il maschio di rana verde: una raffica di impulsi bassi e nasali.
      this.nextCroak = t + (1.5 + Math.random() * 4) / Math.sqrt(s.frogs);
      const o = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 95 + Math.random() * 25;
      f.type = 'bandpass';
      f.frequency.value = 900 + Math.random() * 300;
      f.Q.value = 2.5;
      g.gain.setValueAtTime(0, t);
      const n = 7 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) {
        g.gain.linearRampToValueAtTime(0.05, t + i * 0.055 + 0.015);
        g.gain.linearRampToValueAtTime(0.004, t + i * 0.055 + 0.05);
      }
      g.gain.linearRampToValueAtTime(0, t + n * 0.055 + 0.03);
      o.connect(f).connect(g).connect(this.master);
      o.start(t);
      o.stop(t + n * 0.055 + 0.1);
    }
    if (s.owls > 0 && t > this.nextHoot) {
      // L'allocco: una nota lunga, una pausa, poi il tremolo.
      this.nextHoot = t + 9 + Math.random() * 14;
      const far = 0.012 + Math.random() * 0.02;
      for (const [at, len, shake] of [[0, 0.7, 0], [1.5, 0.15, 0], [1.9, 1.5, 1]]) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const from = t + at;
        o.frequency.setValueAtTime(690, from);
        o.frequency.linearRampToValueAtTime(760, from + len * 0.3);
        o.frequency.linearRampToValueAtTime(670, from + len);
        g.gain.setValueAtTime(0, from);
        const n = shake ? 14 : 1;
        for (let i = 0; i < n; i++) {
          g.gain.linearRampToValueAtTime(far, from + ((i + 0.45) / n) * len);
          if (shake) g.gain.linearRampToValueAtTime(far * 0.3, from + ((i + 0.95) / n) * len);
        }
        g.gain.linearRampToValueAtTime(0, from + len + 0.08);
        o.connect(g).connect(this.master);
        o.start(from);
        o.stop(from + len + 0.15);
      }
    }
    if (s.wolves > 0 && t > this.nextHowl) {
      // Un ululato che sale e scende, e gli altri che si accodano su note vicine.
      this.nextHowl = t + 8 + Math.random() * 12;
      for (let i = 0; i < Math.min(3, s.wolves + 1); i++) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const at = t + i * (0.7 + Math.random() * 0.6);
        const f = 330 + Math.random() * 120;
        const len = 2.4 + Math.random() * 1.6;
        o.type = 'triangle';
        o.frequency.setValueAtTime(f * 0.62, at);
        o.frequency.linearRampToValueAtTime(f, at + 0.6);
        o.frequency.linearRampToValueAtTime(f * 1.04, at + len * 0.6);
        o.frequency.linearRampToValueAtTime(f * 0.7, at + len);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.02 / (1 + i * 0.5), at + 0.5);
        g.gain.linearRampToValueAtTime(0.016 / (1 + i * 0.5), at + len * 0.7);
        g.gain.linearRampToValueAtTime(0, at + len);
        o.connect(g).connect(this.master);
        o.start(at);
        o.stop(at + len + 0.1);
      }
    }
    if (s.crows > 0 && t > this.nextCaw) {
      this.nextCaw = t + 5 + Math.random() * 10;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1150;
      f.Q.value = 1.6;
      f.connect(this.master);
      for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const at = t + i * 0.42;
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(260, at);
        o.frequency.linearRampToValueAtTime(205, at + 0.26);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.045, at + 0.03);
        g.gain.linearRampToValueAtTime(0, at + 0.28);
        o.connect(g).connect(f);
        o.start(at);
        o.stop(at + 0.3);
      }
    }
    if (s.peckers > 0 && t > this.nextDrum) {
      // Il tamburo del picchio: una quindicina di colpi in mezzo secondo.
      this.nextDrum = t + 5 + Math.random() * 11;
      for (let i = 0; i < 14; i++) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const at = t + i * 0.042 + i * i * 0.0006;
        o.type = 'triangle';
        o.frequency.value = 480;
        g.gain.setValueAtTime(0.06 * (1 - i / 22), at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
        o.connect(g).connect(this.master);
        o.start(at);
        o.stop(at + 0.04);
      }
    }
    // Quanto sono vicini a chi guarda, 0..1: un ringhio basso e raspante, e il cinghiale che sbuffa e strilla.
    if (s.ringhi > 0.05 && t > this.nextRinghio) {
      this.nextRinghio = t + 0.7 + Math.random() * 1.6;
      this.rauco(t, 62 + Math.random() * 26, 0.92, 0.7 + Math.random() * 0.7, 520, 0.05 * s.ringhi, 23 + Math.random() * 8);
    }
    if (s.grugniti > 0.05 && t > this.nextGrugnito) {
      this.nextGrugnito = t + 0.5 + Math.random() * 1.3;
      const strillo = Math.random() < 0.3;
      this.rauco(t, strillo ? 540 + Math.random() * 160 : 105 + Math.random() * 40, strillo ? 0.7 : 0.8, strillo ? 0.45 : 0.17, strillo ? 1700 : 640, (strillo ? 0.022 : 0.06) * s.grugniti, strillo ? 31 : 40);
    }
    if (s.sorsi > 0.05 && t > this.nextSorso) {
      // La lingua nell'acqua: gocce brevi che scendono di tono, tre o quattro al secondo.
      for (const at of [t, t + 0.27 + Math.random() * 0.04]) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const f = 520 + Math.random() * 260;
        o.frequency.setValueAtTime(f, at);
        o.frequency.exponentialRampToValueAtTime(f * 1.9, at + 0.05);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.07 * s.sorsi, at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
        o.connect(g).connect(this.master);
        o.start(at);
        o.stop(at + 0.1);
      }
      this.nextSorso = t + 0.54;
    }
    if (s.cuckoos > 0 && t > this.nextCuckoo) {
      // Due note, una terza minore: la seconda è la più bassa.
      this.nextCuckoo = t + 6 + Math.random() * 12;
      const times = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < times; i++) {
        for (const [f, dt, len] of [[660, 0, 0.16], [545, 0.3, 0.26]]) {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          const at = t + i * 1.15 + dt;
          o.type = 'triangle';
          o.frequency.setValueAtTime(f * 1.02, at);
          o.frequency.linearRampToValueAtTime(f, at + len);
          g.gain.setValueAtTime(0, at);
          g.gain.linearRampToValueAtTime(0.03, at + 0.03);
          g.gain.linearRampToValueAtTime(0, at + len + 0.05);
          o.connect(g).connect(this.master);
          o.start(at);
          o.stop(at + len + 0.1);
        }
      }
    }
    if (s.light > 0.5 && !s.rain && t > this.nextBird) {
      this.nextBird = t + 4 + Math.random() * 9;
      const f = 2900 + Math.random() * 1300;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const at = t + i * 0.2;
        o.frequency.setValueAtTime(i % 2 ? f * 0.8 : f, at);
        o.frequency.linearRampToValueAtTime(i % 2 ? f * 0.86 : f * 0.92, at + 0.12);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.03 * (0.4 + s.act * 0.6), at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
        o.connect(g).connect(this.master);
        o.start(at);
        o.stop(at + 0.2);
      }
    }
  }
}
