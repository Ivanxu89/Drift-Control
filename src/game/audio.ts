class SoundSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastScreech = 0;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Audio unavailable
    }
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    freqEnd?: number
  ) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // Ignore Web Audio errors
    }
  }

  click() {
    this.tone(540, 0.045, 'triangle', 0.05, 720);
  }

  buy() {
    this.tone(587, 0.08, 'triangle', 0.08);
    setTimeout(() => this.tone(880, 0.14, 'triangle', 0.08), 65);
  }

  coin() {
    this.tone(920, 0.07, 'square', 0.045);
    setTimeout(() => this.tone(1380, 0.1, 'square', 0.045), 55);
  }

  countdown(finalGo: boolean) {
    if (finalGo) {
      this.tone(880, 0.24, 'triangle', 0.11, 1046);
    } else {
      this.tone(440, 0.14, 'triangle', 0.08);
    }
  }

  driftTick(intensity: number) {
    const now = performance.now();
    if (now - this.lastScreech < 95) return;
    this.lastScreech = now;
    const base = 210 + Math.min(1, intensity) * 95 + Math.random() * 35;
    this.tone(base, 0.075, 'sawtooth', 0.018, base * 0.72);
  }

  driftBank(big: boolean) {
    if (big) {
      this.tone(523, 0.09, 'triangle', 0.08);
      setTimeout(() => this.tone(659, 0.09, 'triangle', 0.08), 60);
      setTimeout(() => this.tone(988, 0.18, 'triangle', 0.09), 120);
    } else {
      this.tone(740, 0.11, 'triangle', 0.07, 920);
    }
  }

  turbo() {
    this.tone(180, 0.22, 'sawtooth', 0.065, 520);
  }

  checkpoint() {
    this.tone(660, 0.09, 'triangle', 0.07, 880);
  }

  lap() {
    [523, 659, 784].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.14, 'triangle', 0.085), idx * 75);
    });
  }

  crash() {
    this.tone(150, 0.3, 'sawtooth', 0.12, 42);
  }

  sirenChirp() {
    this.tone(680, 0.16, 'triangle', 0.032, 920);
    setTimeout(() => this.tone(920, 0.16, 'triangle', 0.028, 660), 160);
  }

  busted() {
    [420, 340, 240].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.22, 'sawtooth', 0.085), idx * 120);
    });
  }

  win() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.2, 'triangle', 0.095), idx * 85);
    });
  }
}

export const soundFX = new SoundSynth();

export type MusicTrack = 'menu' | 'race';

/**
 * Japanese-house soundtrack (generated with Magnific). Two looping tracks with
 * a short crossfade; ducked while paused. Starts only after a user gesture.
 */
class MusicPlayer {
  private tracks: Partial<Record<MusicTrack, HTMLAudioElement>> = {};
  private current: MusicTrack | null = null;
  private wanted: MusicTrack | null = null;
  private muted = false;
  private ducked = false;
  private unlocked = false;
  private fadeTimer = 0;
  readonly baseVolume: Record<MusicTrack, number> = { menu: 0.55, race: 0.42 };

  private get(track: MusicTrack): HTMLAudioElement {
    let el = this.tracks[track];
    if (!el) {
      el = new Audio(`${import.meta.env.BASE_URL}assets/music/${track}.mp3`);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.tracks[track] = el;
    }
    return el;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      Object.values(this.tracks).forEach((el) => el?.pause());
      this.current = null;
    } else if (this.wanted) {
      this.play(this.wanted);
    }
  }

  /** Call from a user gesture (click / key) so browsers allow playback. */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.wanted) this.play(this.wanted);
  }

  setDucked(ducked: boolean) {
    this.ducked = ducked;
    if (this.current) this.fadeTo(this.current);
  }

  play(track: MusicTrack) {
    this.wanted = track;
    if (this.muted || !this.unlocked) return;
    if (this.current === track && !this.get(track).paused) {
      this.fadeTo(track);
      return;
    }
    const el = this.get(track);
    if (this.current !== track) el.currentTime = 0;
    void el.play().catch(() => {
      this.unlocked = false; // wait for the next gesture
    });
    this.current = track;
    this.fadeTo(track);
  }

  private fadeTo(active: MusicTrack) {
    window.clearInterval(this.fadeTimer);
    const target = this.baseVolume[active] * (this.ducked ? 0.35 : 1);
    this.fadeTimer = window.setInterval(() => {
      let done = true;
      (Object.keys(this.tracks) as MusicTrack[]).forEach((key) => {
        const el = this.tracks[key]!;
        const goal = key === active ? target : 0;
        const next = el.volume + Math.sign(goal - el.volume) * 0.04;
        if (Math.abs(goal - el.volume) <= 0.04) {
          el.volume = goal;
          if (goal === 0 && !el.paused) el.pause();
        } else {
          el.volume = Math.min(1, Math.max(0, next));
          done = false;
        }
      });
      if (done) window.clearInterval(this.fadeTimer);
    }, 40);
  }
}

export const music = new MusicPlayer();
