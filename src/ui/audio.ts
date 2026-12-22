/** Paesaggio sonoro sintetizzato: vento, pioggia, ronzio, grilli e qualche uccello. Nessun file audio. */
export class Ambience {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private wind!: GainNode;
  private rain!: GainNode;
  private buzz!: GainNode;
  private crickets!: GainNode;
  private nextBird = 0;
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

  update(s: { light: number; act: number; rain: boolean; bees: number; time: number }): void {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    const set = (g: GainNode, v: number): void => void g.gain.setTargetAtTime(v, t, 0.8);
    set(this.wind, 0.12 + 0.07 * Math.sin(s.time * 0.4));
    set(this.rain, s.rain && s.act > 0.15 ? 0.09 : 0);
    set(this.buzz, Math.min(0.022, s.bees * 0.005));
    set(this.crickets, (1 - s.light) * s.act * (s.rain ? 0 : 0.014));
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
