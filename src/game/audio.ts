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

interface Song {
  file: string;
  title: string;
}

/** Japanese-house soundtrack generated with Magnific. Each playlist rotates instead of looping one song. */
const PLAYLISTS: Record<MusicTrack, Song[]> = {
  menu: [
    { file: 'menu', title: 'Tokyo Night House' },
    { file: 'menu2', title: 'Midnight Lo-Fi' },
  ],
  race: [
    { file: 'race', title: 'Neon Drift' },
    { file: 'race2', title: 'City Pop Drive' },
    { file: 'race3', title: 'Shibuya Deep' },
    { file: 'race4', title: 'Taiko Rush' },
  ],
};

/**
 * Plays the menu or race playlist with a short crossfade; every new race starts the
 * next song and a finished song moves on to the following one. Ducked while paused.
 * Starts only after a user gesture.
 */
class MusicPlayer {
  private els: Record<string, HTMLAudioElement> = {};
  private currentFile: string | null = null;
  private currentCat: MusicTrack | null = null;
  private wanted: MusicTrack | null = null;
  private muted = false;
  private ducked = false;
  private unlocked = false;
  private fadeTimer = 0;
  private idx: Record<MusicTrack, number> = {
    menu: 0,
    race: Math.floor(Math.random() * PLAYLISTS.race.length),
  };
  private listeners = new Set<(title: string) => void>();
  readonly baseVolume: Record<MusicTrack, number> = { menu: 0.55, race: 0.42 };

  private get(file: string): HTMLAudioElement {
    let el = this.els[file];
    if (!el) {
      el = new Audio(`${import.meta.env.BASE_URL}assets/music/${file}.mp3`);
      el.loop = false;
      el.preload = 'auto';
      el.volume = 0;
      el.addEventListener('ended', () => {
        if (this.currentFile !== file || !this.currentCat) return;
        const cat = this.currentCat;
        this.idx[cat] = (this.idx[cat] + 1) % PLAYLISTS[cat].length;
        this.start(cat);
      });
      this.els[file] = el;
    }
    return el;
  }

  /** Title of the song for the given playlist (what plays now, or next). */
  title(cat: MusicTrack = this.currentCat ?? this.wanted ?? 'menu'): string {
    return PLAYLISTS[cat][this.idx[cat]].title;
  }

  onChange(cb: (title: string) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      Object.values(this.els).forEach((el) => el.pause());
      this.currentFile = null;
      this.currentCat = null;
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
    if (this.currentFile && this.currentCat) this.fadeTo(this.currentFile, this.currentCat);
  }

  play(cat: MusicTrack) {
    const changed = this.wanted !== cat;
    this.wanted = cat;
    if (this.muted || !this.unlocked) return;
    if (this.currentCat === cat && this.currentFile && !this.get(this.currentFile).paused) {
      this.fadeTo(this.currentFile, cat);
      return;
    }
    // Every new race (or return to the menu) moves on to the next song
    if (changed && this.currentCat !== null) this.idx[cat] = (this.idx[cat] + 1) % PLAYLISTS[cat].length;
    this.start(cat);
  }

  private start(cat: MusicTrack) {
    const song = PLAYLISTS[cat][this.idx[cat]];
    const el = this.get(song.file);
    el.currentTime = 0;
    void el.play().catch(() => {
      this.unlocked = false; // wait for the next gesture
    });
    this.currentFile = song.file;
    this.currentCat = cat;
    this.fadeTo(song.file, cat);
    this.listeners.forEach((cb) => cb(song.title));
  }

  private fadeTo(activeFile: string, cat: MusicTrack) {
    window.clearInterval(this.fadeTimer);
    const target = this.baseVolume[cat] * (this.ducked ? 0.35 : 1);
    this.fadeTimer = window.setInterval(() => {
      let done = true;
      Object.entries(this.els).forEach(([file, el]) => {
        const goal = file === activeFile ? target : 0;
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
