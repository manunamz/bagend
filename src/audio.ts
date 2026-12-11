// The sounds of the hole and the garden, all made on the spot with the Web Audio api: a fire that
// crackles, wind in the grass, birds by day and crickets by night, a page turning, a door.
// Nothing plays until the first tap or key, and M mutes.

type Place = 'den' | 'garden' | 'none';

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private fire: GainNode | null = null;
  private wind: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private birdsOn = false;
  private cricketsOn = false;
  private place: Place = 'none';
  private night = false;
  private timers: number[] = [];
  muted = false;
  private music: GainNode | null = null;
  private musicTimer = 0;

  /** Starts the engine; call from a user gesture. */
  start(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(ctx.destination);

    // brown-ish noise is the base of fire and wind
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.start();

    const fireFilter = ctx.createBiquadFilter();
    fireFilter.type = 'bandpass';
    fireFilter.frequency.value = 900;
    fireFilter.Q.value = 0.6;
    this.fire = ctx.createGain();
    this.fire.gain.value = 0;
    noise.connect(fireFilter).connect(this.fire).connect(this.master);

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 400;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    noise.connect(this.windFilter).connect(this.wind).connect(this.master);

    this.schedule();
    this.setPlace(this.place, this.night);
    this.startMusic();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  /** Fades the ambience to a room. */
  setPlace(place: Place, night: boolean): void {
    this.place = place;
    this.night = night;
    if (!this.ctx || !this.fire || !this.wind) return;
    const t = this.ctx.currentTime;
    this.fire.gain.setTargetAtTime(place === 'den' ? 0.16 : 0, t, 0.8);
    this.wind.gain.setTargetAtTime(place === 'garden' ? 0.12 : place === 'den' ? 0.02 : 0, t, 1.2);
    this.birdsOn = place === 'garden' && !night;
    this.cricketsOn = place === 'garden' && night;
  }

  private schedule(): void {
    const ctx = this.ctx!;
    // the fire spits now and then; the wind gusts; a bird or a cricket every so often
    const crackle = () => {
      if (this.place === 'den' && !this.muted) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.value = 1800 + Math.random() * 2500;
        g.gain.setValueAtTime(0.006 + Math.random() * 0.01, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.02 + Math.random() * 0.04);
        o.connect(g).connect(this.master!);
        o.start();
        o.stop(ctx.currentTime + 0.08);
      }
      this.timers.push(window.setTimeout(crackle, 120 + Math.random() * 700));
    };
    const gust = () => {
      if (this.windFilter) {
        const f = this.place === 'garden' ? 250 + Math.random() * 500 : 300;
        this.windFilter.frequency.setTargetAtTime(f, ctx.currentTime, 1.5);
      }
      this.timers.push(window.setTimeout(gust, 2000 + Math.random() * 4000));
    };
    const bird = () => {
      if (this.birdsOn && !this.muted) this.chirp();
      this.timers.push(window.setTimeout(bird, 1500 + Math.random() * 5000));
    };
    const cricket = () => {
      if (this.cricketsOn && !this.muted) this.cricket();
      this.timers.push(window.setTimeout(cricket, 400 + Math.random() * 900));
    };
    crackle(); gust(); bird(); cricket();
  }

  private chirp(): void {
    const ctx = this.ctx!;
    const notes = 2 + Math.floor(Math.random() * 4);
    const base = 2200 + Math.random() * 1800;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 2 - 1;
    pan.connect(this.master!);
    for (let i = 0; i < notes; i++) {
      const t = ctx.currentTime + i * (0.09 + Math.random() * 0.06);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(base * (1 + Math.random() * 0.2), t);
      o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), t + 0.05);
      o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.1);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.025, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g).connect(pan);
      o.start(t);
      o.stop(t + 0.12);
    }
  }

  private cricket(): void {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 2 - 1;
    pan.connect(this.master!);
    for (let i = 0; i < 4; i++) {
      const t = t0 + i * 0.045;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 4200 + Math.random() * 300;
      g.gain.setValueAtTime(0.012, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      o.connect(g).connect(pan);
      o.start(t);
      o.stop(t + 0.035);
    }
  }

  /** The dragon coming over the field: a low growl that rises as it comes and breaks as it goes. */
  roar(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.05;
    const len = 2.8;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      d[i] = Math.max(-1, Math.min(1, last * 12));
    }
    const breath = ctx.createBufferSource();
    breath.buffer = buf;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 2.2;
    band.frequency.setValueAtTime(90, t);
    band.frequency.exponentialRampToValueAtTime(300, t + 1.5);
    band.frequency.exponentialRampToValueAtTime(70, t + 2.7);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(0.5, t + 0.45);
    bg.gain.setValueAtTime(0.5, t + 1.7);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    breath.connect(band).connect(bg).connect(this.master!);
    breath.start(t);
    // the growl under the breath: two saws a hair apart through a low filter
    [46, 47.3].forEach((hz) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(hz, t);
      o.frequency.linearRampToValueAtTime(hz * 1.7, t + 1.5);
      o.frequency.linearRampToValueAtTime(hz * 0.8, t + 2.7);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 240;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      o.connect(lp).connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + 2.9);
    });
  }

  /** A firework going off: a thump, then a fizz of sparks. */
  boom(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.05;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.75);
    const len = 1.2;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 4) * (Math.random() < 0.02 ? 1 : 0.25);
    const sparks = ctx.createBufferSource();
    sparks.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2500;
    const sg = ctx.createGain();
    sg.gain.value = 0.08;
    sparks.connect(f).connect(sg).connect(this.master!);
    sparks.start(t + 0.05);
  }

  /**
   * A tune of our own for the Shire: a lilting air in D over a soft drone, played on two
   * detuned triangles with a little vibrato, as a wooden flute might. It comes round every so
   * often with a rest between, so it is company and not a loop.
   */
  private startMusic(): void {
    const ctx = this.ctx!;
    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.music.connect(this.master!);
    this.music.gain.setTargetAtTime(0.07, ctx.currentTime + 1, 4);
    // The Ash Grove, the Welsh air (Llwyn Onn, in print since 1802 and long out of copyright),
    // set in G in three-four for a wooden flute over a drone, with a harp picking the chord under
    // each bar. [midi note, length in eighths]; 0 is a rest. The first bar of each strain is the
    // pickup: a rest and the one note that leads in.
    const eighth = 0.3;
    const A1: [number, number][] = [[0, 4], [62, 2], [67, 2], [71, 2], [74, 2], [74, 2], [72, 2], [71, 2], [69, 2], [71, 2], [72, 2], [71, 4], [62, 2]];
    const A2: [number, number][] = [[67, 2], [71, 2], [74, 2], [76, 2], [74, 2], [72, 2], [71, 2], [72, 2], [69, 2], [67, 6]];
    const B: [number, number][] = [[0, 4], [74, 2], [79, 2], [78, 2], [76, 2], [74, 4], [71, 2], [72, 2], [71, 2], [69, 2], [71, 4], [62, 2]];
    const G = [43, 50], D = [50, 57], C = [48, 55], Em = [52, 59];
    const chordsA1 = [G, G, G, D, G];
    const chordsA2 = [G, C, D, G];
    const chordsB = [G, Em, D, C, D];
    const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
    const note = (m: number, t0: number, len: number, gain = 0.5) => {
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1600;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.06);
      g.gain.setValueAtTime(gain, t0 + len - 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 5.2;
      lfoGain.gain.setValueAtTime(0, t0);
      lfoGain.gain.linearRampToValueAtTime(2.5, t0 + 0.35);
      lfo.connect(lfoGain);
      [-4, 4].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = hz(m) * Math.pow(2, cents / 1200);
        lfoGain.connect(o.detune);
        o.connect(f);
        o.start(t0);
        o.stop(t0 + len + 0.05);
      });
      lfo.start(t0);
      lfo.stop(t0 + len + 0.05);
      f.connect(g).connect(this.music!);
    };
    const drone = (m: number, t0: number, len: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = hz(m);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.8);
      g.gain.setValueAtTime(0.14, t0 + len - 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      o.connect(g).connect(this.music!);
      o.start(t0);
      o.stop(t0 + len + 0.05);
    };
    // a plucked string: a sine with a touch of its octave, struck and let ring
    const pluck = (m: number, t0: number, gain = 0.22) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      [[1, 1], [2, 0.3]].forEach(([mul, amp]) => {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = hz(m) * mul;
        og.gain.value = amp;
        o.connect(og).connect(g);
        o.start(t0);
        o.stop(t0 + 1);
      });
      g.connect(this.music!);
    };
    const phrase = (notes: [number, number][], t0: number, bars: number[][]): number => {
      let t = t0;
      let bar = 0, inBar = 0;
      for (const [m, len] of notes) {
        if (inBar === 0) {
          const c = bars[bar] ?? bars[bars.length - 1];
          c.forEach((d) => drone(d, t, eighth * 6 + 0.2));
          // the harp lilts root, fifth, octave on the three beats, but not under the pickup bar
          if (notes[0][0] !== 0 || bar > 0) [c[0] + 12, c[1] + 12, c[0] + 24].forEach((pm, i) => pluck(pm, t + i * eighth * 2, i === 0 ? 0.26 : 0.18));
        }
        if (m) note(m, t, len * eighth);
        t += len * eighth;
        inBar += len;
        if (inBar >= 6) { inBar = 0; bar++; }
      }
      return t;
    };
    const round = () => {
      if (!this.ctx) return;
      let t = ctx.currentTime + 0.1;
      // the air as it is sung: the first strain twice, the rise, and the first strain's close
      t = phrase(A1, t, chordsA1);
      t = phrase(A2, t, chordsA2);
      t = phrase(A1, t, chordsA1);
      t = phrase(A2, t, chordsA2);
      t = phrase(B, t, chordsB);
      t = phrase(A2, t, chordsA2);
      const wait = (t - ctx.currentTime + 14 + Math.random() * 10) * 1000;
      this.musicTimer = window.setTimeout(round, wait);
    };
    this.musicTimer = window.setTimeout(round, 2500);
  }

  /** A page turning: a brush of filtered noise. */
  page(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const len = 0.25;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const k = i / d.length;
      d[i] = (Math.random() * 2 - 1) * Math.sin(k * Math.PI) ** 2 * (0.4 + 0.6 * k);
    }
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1200;
    const g = ctx.createGain();
    g.gain.value = 0.18;
    s.connect(f).connect(g).connect(this.master!);
    s.start();
  }

  /** The round door: a creak, then a soft thump. */
  door(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t);
    o.frequency.linearRampToValueAtTime(260, t + 0.5);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(f).connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.65);
    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.frequency.setValueAtTime(90, t + 0.7);
    thump.frequency.exponentialRampToValueAtTime(40, t + 0.9);
    tg.gain.setValueAtTime(0.12, t + 0.7);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    thump.connect(tg).connect(this.master!);
    thump.start(t + 0.7);
    thump.stop(t + 1);
  }

  /** A soft puff for a smoke ring. */
  puff(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const len = 0.3;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 6);
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.value = 0.25;
    s.connect(f).connect(g).connect(this.master!);
    s.start();
  }

  /** Three warm notes when the hole opens, like a tune half remembered. */
  chord(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.05;
    [293.66, 440, 587.33, 739.99].forEach((hz, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = hz;
      const t = t0 + i * 0.22;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + 2.3);
    });
  }
}
