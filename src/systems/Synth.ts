export class SynthSystem {
  private static instance: SynthSystem | null = null;

  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  /** Getrennte Kanäle: Musik (inkl. Percussion) und Effekte, beide hängen am Master. */
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private volumes = { music: 1, sfx: 1 };
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private soundEnabled: boolean = false;

  private musicState = {
    isPlaying: false,
    intervalId: null as ReturnType<typeof setTimeout> | null,
    bassOsc: null as OscillatorNode | null,
    leadOsc: null as OscillatorNode | null,
    leadGain: null as GainNode | null,
    nextNoteTime: 0.0,
    noteIndex: 0,
    level: 1,
  };

  private constructor() {
    // Lazy initialization on first user interaction
  }

  public static getInstance(): SynthSystem {
    if (!SynthSystem.instance) {
      SynthSystem.instance = new SynthSystem();
    }
    return SynthSystem.instance;
  }

  public init(): void {
    if (this.audioCtx) return;

    try {
      this.audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      this.masterGain = this.audioCtx.createGain();
      // Stumm, bis der Spieler den Ton ausdrücklich einschaltet (passt zur Anzeige)
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.audioCtx.destination);
      this.musicBus = this.audioCtx.createGain();
      this.sfxBus = this.audioCtx.createGain();
      this.musicBus.connect(this.masterGain);
      this.sfxBus.connect(this.masterGain);
      this.applyVolumes();

      // Create white noise buffer
      const bufferSize = this.audioCtx.sampleRate * 1.0;
      const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.whiteNoiseBuffer = buffer;

      // Stumm oder im Hintergrund soll die Audio-Engine nicht weiterlaufen (Akku).
      document.addEventListener('visibilitychange', () => this.syncPower());
      this.syncPower();
    } catch (e) {
      console.error("Web Audio API is not supported in this browser:", e);
    }
  }

  /**
   * Audio-Engine nur laufen lassen, wenn man sie auch hört: Ton an und Tab sichtbar.
   * Sonst wird der Kontext angehalten (die Musik setzt danach an derselben Stelle fort).
   */
  private syncPower(): void {
    if (!this.audioCtx) return;
    const shouldRun = this.soundEnabled && !document.hidden;
    if (shouldRun) {
      // 'interrupted' gibt es auf iOS (Anruf, Sperrbildschirm) – auch dann wieder anwerfen
      if (this.audioCtx.state !== 'running' && this.audioCtx.state !== 'closed') this.audioCtx.resume().catch(() => {});
      if (this.musicState.isPlaying && this.musicState.intervalId === null) this.scheduler();
    } else {
      if (this.musicState.intervalId !== null) {
        clearTimeout(this.musicState.intervalId);
        this.musicState.intervalId = null;
      }
      if (this.audioCtx.state === 'running') this.audioCtx.suspend().catch(() => {});
    }
  }

  /** Lautstärke 0…1 je Kanal. Hörgerecht: Regler-Stellung wird quadratisch auf den Pegel abgebildet. */
  public setVolumes(v: { music?: number; sfx?: number }): void {
    const clamp = (x: number) => Math.min(1, Math.max(0, x));
    if (v.music !== undefined) this.volumes.music = clamp(v.music);
    if (v.sfx !== undefined) this.volumes.sfx = clamp(v.sfx);
    this.applyVolumes();
  }

  public getVolumes(): { music: number; sfx: number } {
    return { ...this.volumes };
  }

  private applyVolumes(): void {
    if (!this.audioCtx || !this.musicBus || !this.sfxBus) return;
    const now = this.audioCtx.currentTime;
    // kurze Rampe gegen Knacken beim Ziehen des Reglers
    this.musicBus.gain.setTargetAtTime(this.volumes.music ** 2, now, 0.02);
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfx ** 2, now, 0.02);
  }

  public isEnabled(): boolean {
    return this.soundEnabled && !!this.audioCtx && this.masterGain?.gain.value !== 0;
  }

  public toggleSound(shouldPlayMusic: boolean): boolean {
    this.init();
    if (!this.audioCtx || !this.masterGain) return false;

    const wasEnabled = this.masterGain.gain.value > 0;
    if (wasEnabled) {
      this.masterGain.gain.value = 0;
      this.soundEnabled = false;
      this.playMusic(false);
    } else {
      this.masterGain.gain.value = 1;
      this.soundEnabled = true;
      if (shouldPlayMusic) {
        this.playMusic(true);
      }
    }
    this.syncPower();
    return this.soundEnabled;
  }

  public playSound(type: string): void {
    this.init();
    if (!this.audioCtx || !this.masterGain || !this.soundEnabled || this.masterGain.gain.value === 0) return;

    let noteSequence: { freq: number; dur: number; ramp: number }[] = [];
    let oscillatorType: OscillatorType = 'square';
    let gainValue = 0.1;
    let useNoise: { type: BiquadFilterType; freq: number; q: number; dur: number; vol: number } | null = null;

    switch (type) {
      case 'dice':
        noteSequence = [{ freq: 440, dur: 0.15, ramp: 100 }];
        break;
      case 'laugh':
        noteSequence = [
          { freq: 110, dur: 0.2, ramp: 90 },
          { freq: 100, dur: 0.2, ramp: 80 },
          { freq: 90, dur: 0.3, ramp: 70 }
        ];
        break;
      case 'hit_player':
        noteSequence = [
          { freq: 220, dur: 0.05, ramp: 180 },
          { freq: 200, dur: 0.1, ramp: 150 }
        ];
        gainValue = 0.15;
        break;
      case 'hit_enemy':
        noteSequence = [
          { freq: 150, dur: 0.1, ramp: 120 },
          { freq: 140, dur: 0.1, ramp: 110 }
        ];
        gainValue = 0.2;
        break;
      case 'critical_hit':
        noteSequence = [
          { freq: 330, dur: 0.08, ramp: 100 },
          { freq: 100, dur: 0.2, ramp: 80 }
        ];
        gainValue = 0.25;
        break;
      case 'miss':
        useNoise = { type: 'highpass', freq: 2000, q: 10, dur: 0.15, vol: 0.1 };
        break;
      case 'use_adrenaline':
        noteSequence = [
          { freq: 440, dur: 0.1, ramp: 880 },
          { freq: 880, dur: 0.2, ramp: 660 }
        ];
        oscillatorType = 'sawtooth';
        gainValue = 0.08;
        break;
      case 'use_stun_grenade':
        useNoise = { type: 'lowpass', freq: 8000, q: 1, dur: 0.8, vol: 0.15 };
        noteSequence = [{ freq: 1000, dur: 0.8, ramp: 200 }];
        oscillatorType = 'sine';
        gainValue = 0.05;
        break;
      case 'status_bleed':
        noteSequence = [{ freq: 180, dur: 0.2, ramp: 150 }];
        gainValue = 0.05;
        break;
      case 'status_shock':
        useNoise = { type: 'bandpass', freq: 1000, q: 15, dur: 0.3, vol: 0.1 };
        break;
      case 'status_inflict':
        noteSequence = [
          { freq: 500, dur: 0.1, ramp: 300 },
          { freq: 300, dur: 0.2, ramp: 200 }
        ];
        oscillatorType = 'sawtooth';
        gainValue = 0.08;
        break;
      case 'trap':
        noteSequence = [
          { freq: 200, dur: 0.05, ramp: 100 },
          { freq: 80, dur: 0.4, ramp: 60 }
        ];
        useNoise = { type: 'bandpass', freq: 500, q: 5, dur: 0.4, vol: 0.2 };
        break;
      case 'loot':
        noteSequence = [
          { freq: 523, dur: 0.1, ramp: 523 },
          { freq: 659, dur: 0.1, ramp: 659 },
          { freq: 783, dur: 0.1, ramp: 783 },
          { freq: 1046, dur: 0.2, ramp: 1046 }
        ];
        gainValue = 0.07;
        break;
      case 'scrape':
        useNoise = { type: 'bandpass', freq: 1500, q: 5, dur: 0.2, vol: 0.08 };
        break;
      case 'whisper':
        useNoise = { type: 'lowpass', freq: 600, q: 1, dur: 1.5, vol: 0.02 };
        break;
    }

    const startTime = this.audioCtx.currentTime;

    if (useNoise && this.whiteNoiseBuffer) {
      const noiseSource = this.audioCtx.createBufferSource();
      noiseSource.buffer = this.whiteNoiseBuffer;
      noiseSource.loop = true;

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = useNoise.type;
      filter.frequency.value = useNoise.freq;
      filter.Q.value = useNoise.q;

      const noiseGain = this.audioCtx.createGain();
      noiseGain.gain.setValueAtTime(0, startTime);
      noiseGain.gain.linearRampToValueAtTime(useNoise.vol, startTime + useNoise.dur * 0.1);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, startTime + useNoise.dur);

      noiseSource.connect(filter).connect(noiseGain).connect(this.sfxBus ?? this.masterGain);
      noiseSource.start(startTime);
      noiseSource.stop(startTime + useNoise.dur);
    }

    if (noteSequence.length > 0) {
      let noteStartTime = startTime;
      noteSequence.forEach((note) => {
        if (!this.audioCtx || !this.masterGain) return;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = oscillatorType;
        osc.frequency.setValueAtTime(note.freq, noteStartTime);
        osc.frequency.exponentialRampToValueAtTime(note.ramp, noteStartTime + note.dur);
        gain.gain.setValueAtTime(gainValue, noteStartTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStartTime + note.dur);

        osc.connect(gain).connect(this.sfxBus ?? this.masterGain);
        osc.start(noteStartTime);
        osc.stop(noteStartTime + note.dur);
        if (!useNoise) {
          noteStartTime += note.dur + 0.05;
        }
      });
    }
  }

  public setMusicLevel(level: number) {
    this.musicState.level = level;
  }

  public playMusic(play: boolean) {
    this.init();
    if (!this.audioCtx || !this.masterGain) return;

    if (!play && this.musicState.isPlaying) {
      if (this.musicState.intervalId) {
        clearTimeout(this.musicState.intervalId);
      }
      if (this.musicState.bassOsc) {
        try {
          this.musicState.bassOsc.stop();
        } catch {
          // Ignore if already stopped
        }
      }
      if (this.musicState.leadOsc) {
        try {
          this.musicState.leadOsc.stop();
        } catch {
          // Ignore if already stopped
        }
      }
      this.musicState.isPlaying = false;
      this.musicState.intervalId = null;
      this.musicState.bassOsc = null;
      this.musicState.leadOsc = null;
      this.musicState.leadGain = null;
      return;
    }

    if (play && !this.musicState.isPlaying && this.soundEnabled && this.masterGain.gain.value > 0) {
      this.musicState.isPlaying = true;
      this.musicState.noteIndex = 0;
      this.musicState.nextNoteTime = this.audioCtx.currentTime;

      this.musicState.bassOsc = this.audioCtx.createOscillator();
      this.musicState.leadOsc = this.audioCtx.createOscillator();
      const bassGain = this.audioCtx.createGain();
      this.musicState.leadGain = this.audioCtx.createGain();

      this.musicState.bassOsc.type = 'sawtooth';
      this.musicState.leadOsc.type = 'square';
      bassGain.gain.value = 0.008;
      this.musicState.leadGain.gain.value = 0.006;

      this.musicState.bassOsc.connect(bassGain).connect(this.musicBus ?? this.masterGain);
      this.musicState.leadOsc.connect(this.musicState.leadGain).connect(this.musicBus ?? this.masterGain);

      this.musicState.bassOsc.start();
      this.musicState.leadOsc.start();

      this.scheduler();
    }
  }

  private scheduler() {
    if (!this.musicState.isPlaying || !this.audioCtx) return;
    if (document.hidden) {
      // Im Hintergrund ruht die Musik; syncPower() startet den Taktgeber wieder
      this.musicState.intervalId = null;
      return;
    }
    const scheduleAheadTime = 0.1;
    const noteTime = (125 - (this.musicState.level * 5)) / 1000.0;

    while (this.musicState.nextNoteTime < this.audioCtx.currentTime + scheduleAheadTime) {
      const now = this.musicState.nextNoteTime;
      const index = this.musicState.noteIndex;

      const leadNotes = [
        554, 392, 440, 494, 554, 392, 440, 494, 554, 494, 440, 392, 440, 494, 440, 392,
        554, 392, 440, 494, 554, 392, 440, 494, 554, 494, 440, 392, 370, 330, 311, 330,
        554, 392, 440, 494, 554, 392, 440, 494, 554, 494, 440, 392, 440, 494, 440, 392,
        554, 392, 440, 494, 554, 0, 494, 0, 440, 0, 494, 0, 554, 0, 0, 0
      ];
      const bassNotes = [
        69, 69, 69, 69, 49, 49, 55, 55, 69, 69, 69, 69, 49, 49, 41, 41,
        69, 69, 69, 69, 49, 49, 55, 55, 69, 69, 69, 69, 57, 57, 56, 56,
        69, 69, 69, 69, 49, 49, 55, 55, 69, 69, 69, 69, 49, 49, 41, 41,
        69, 69, 69, 69, 49, 49, 55, 55, 69, 69, 69, 69, 57, 57, 56, 56
      ];
      const percPattern = [
        1, 0, .5, 0, 1, 0, .5, 0, 1, 0, .5, 0, 1, .5, .8, .5,
        1, 0, .5, 0, 1, 0, .5, 0, 1, 0, .5, 0, 1, .5, 1, .8,
        1, 0, .5, 0, 1, 0, .5, 0, 1, 0, .5, 0, 1, .5, .8, .5,
        1, 0, .5, 0, 1, 0, .5, 0, 1, 0, .5, 0, 1, .5, 1, .8
      ];

      if (percPattern[index % percPattern.length] > 0) {
        const vol = percPattern[index % percPattern.length];
        this.playPercussion(vol * 0.04, vol === 1 ? 0.1 : 0.05, now);
      }

      if (this.musicState.bassOsc) {
        this.musicState.bassOsc.frequency.setValueAtTime(bassNotes[index % bassNotes.length], now);
      }

      const leadFreq = leadNotes[index % leadNotes.length];
      if (this.musicState.leadOsc && this.musicState.leadGain) {
        if (leadFreq > 0) {
          this.musicState.leadGain.gain.setValueAtTime(0.006, now);
          this.musicState.leadOsc.frequency.setValueAtTime(leadFreq, now);
          this.musicState.leadGain.gain.exponentialRampToValueAtTime(0.0001, now + noteTime * 0.9);
        } else {
          this.musicState.leadGain.gain.setValueAtTime(0, now);
        }
      }

      this.musicState.nextNoteTime += noteTime;
      this.musicState.noteIndex++;
    }
    this.musicState.intervalId = setTimeout(() => this.scheduler(), 25);
  }

  private playPercussion(volume: number, duration: number, time: number) {
    if (!this.audioCtx || !this.masterGain || !this.soundEnabled || this.masterGain.gain.value === 0 || !this.whiteNoiseBuffer) return;
    const t = time || this.audioCtx.currentTime;
    const noiseSource = this.audioCtx.createBufferSource();
    noiseSource.buffer = this.whiteNoiseBuffer;

    const noiseGain = this.audioCtx.createGain();
    noiseGain.gain.setValueAtTime(volume, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    noiseSource.connect(noiseGain).connect(this.musicBus ?? this.masterGain);
    noiseSource.start(t);
    noiseSource.stop(t + duration);
  }
}
