// Native browser audio; no external preview SDK required.
const tracks = new Set<HTMLAudioElement>();
const Howler: {ctx?:AudioContext;mute:(muted:boolean)=>void} = {mute(muted){for(const a of tracks)a.muted=muted;}};
class Howl {
  private audio: HTMLAudioElement;
  private baseVolume:number;
  volume(scale:number):void{this.audio.volume=this.baseVolume*scale;}
  constructor(options:{src:string[];loop?:boolean;volume:number}){this.audio=new Audio();this.audio.preload=options.loop?'none':'auto';this.audio.src='/'+options.src[0];this.audio.loop=!!options.loop;this.baseVolume=options.volume;this.audio.volume=options.volume;tracks.add(this.audio);}
  play(){if(!this.audio.loop)this.audio.currentTime=0;void this.audio.play().catch(()=>{});}
  stop(){this.audio.pause();this.audio.currentTime=0;}
}

type BgmTrack = 'town' | 'training' | 'none';
type SfxName = 'key_ok' | 'key_miss' | 'word_clear' | 'combo_up' | 'btn_click' | 'level_up';

class SoundManager {
  private bgm: Record<'town' | 'training', Howl> | null = null;
  private sfx: Record<SfxName, Howl> | null = null;
  private currentTrack: BgmTrack = 'none';
  private muted = false;
  private unlocked = false;
  private lastKeySfx=0;
  private bgmVolume=1;private sfxVolume=1;
  public setVolumes(bgm:number,sfx:number):void{this.bgmVolume=Math.max(0,Math.min(1,bgm));this.sfxVolume=Math.max(0,Math.min(1,sfx));for(const a of Object.values(this.bgm??{}))a.volume(this.bgmVolume);for(const a of Object.values(this.sfx??{}))a.volume(this.sfxVolume);if(this.synthMaster&&this.synthCtx)this.synthMaster.gain.setValueAtTime(this.muted?0:.72*this.sfxVolume,this.synthCtx.currentTime);}

  // Web Audio API 16-bit Chiptune Synthesizer for enhanced Battle SFX
  private synthCtx: AudioContext | null = null;
  private synthMaster: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureInit(): void {
    if (this.bgm && this.sfx) return;

    this.bgm = {
      town: new Howl({
        src: ['assets/audio/town_bgm.wav'],
        loop: true,
        volume: 0.28,
      }),
      training: new Howl({
        src: ['assets/audio/training_bgm.wav'],
        loop: true,
        volume: 0.26,
      }),
    };

    this.sfx = {
      key_ok: new Howl({ src: ['assets/audio/key_ok.wav'], volume: 0.42 }),
      key_miss: new Howl({ src: ['assets/audio/key_miss.wav'], volume: 0.45 }),
      word_clear: new Howl({ src: ['assets/audio/word_clear.wav'], volume: 0.55 }),
      combo_up: new Howl({ src: ['assets/audio/combo_up.wav'], volume: 0.55 }),
      btn_click: new Howl({ src: ['assets/audio/btn_click.wav'], volume: 0.4 }),
      level_up: new Howl({ src: ['assets/audio/level_up.wav'], volume: 0.65 }),
    };this.setVolumes(this.bgmVolume,this.sfxVolume);
  }

  private ensureSynth(): { ctx: AudioContext; master: GainNode } | null {
    if (this.muted || !this.unlocked) return null;

    if (!this.synthCtx) {
      const sharedCtx = Howler.ctx as AudioContext | undefined;
      if (sharedCtx) {
        this.synthCtx = sharedCtx;
      } else {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.synthCtx = new AudioCtx();
      }
    }

    if (this.synthCtx.state === 'suspended') {
      this.synthCtx.resume().catch(() => {});
    }

    if (!this.synthMaster) {
      this.synthMaster = this.synthCtx.createGain();
      this.synthMaster.gain.value = this.muted ? 0 : 0.72*this.sfxVolume;
      this.synthMaster.connect(this.synthCtx.destination);
    }

    if (!this.noiseBuffer) {
      const sampleRate = this.synthCtx.sampleRate || 44100;
      const length = Math.floor(sampleRate * 0.65);
      const buf = this.synthCtx.createBuffer(1, length, sampleRate);
      const data = buf.getChannelData(0);
      // 16-bit style stepped LFSR-ish crunchy noise
      let hold = 0;
      for (let i = 0; i < length; i++) {
        if (i % 2 === 0) {
          hold = Math.random() * 2 - 1;
        }
        data[i] = hold;
      }
      this.noiseBuffer = buf;
    }

    return { ctx: this.synthCtx, master: this.synthMaster };
  }

  private scheduleTone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    attack = 0.005,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  private scheduleNoise(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    peakGain: number,
    filterType: BiquadFilterType,
    startCutoff: number,
    endCutoff: number,
    q = 1.2,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(Math.max(40, startCutoff), startTime);
    if (endCutoff !== startCutoff) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endCutoff), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    this.ensureInit();Howler.mute(this.muted);
    if (Howler.ctx && Howler.ctx.state === 'suspended') {
      Howler.ctx.resume().catch(() => {});
    }
    if (this.synthCtx && this.synthCtx.state === 'suspended') {
      this.synthCtx.resume().catch(() => {});
    }
    if (this.currentTrack !== 'none' && !this.muted) {
      this.playBgm(this.currentTrack);
    }
  }

  public playBgm(track: BgmTrack): void {
    this.currentTrack = track;
    if (!this.unlocked) return;
    this.ensureInit();
    if (!this.bgm) return;

    this.bgm.town.stop();
    this.bgm.training.stop();

    if (track !== 'none' && !this.muted) {
      this.bgm[track].play();
    }
  }

  public playSfx(name: SfxName): void {
    if (this.muted || !this.unlocked) return;
    if(name==='key_ok'||name==='key_miss'){const now=performance.now();if(now-this.lastKeySfx<65)return;this.lastKeySfx=now;}
    this.ensureInit();
    this.sfx?.[name]?.play();
  }

  /**
   * 16-bit Battle Normal Attack Hit SE (scales brightness & crunch with combo).
   */
  public playBattleAttackHit(combo = 0): void {
    const synth = this.ensureSynth();
    if (!synth) return;
    const { ctx, master } = synth;
    const t = ctx.currentTime;
    const pitchBoost = 1 + Math.min(combo, 40) * 0.008;
    const isCrit = combo >= 15;

    // 1. Crisp metallic slash noise sweep
    this.scheduleNoise(ctx, master, t, 0.11, isCrit ? 0.34 : 0.26, 'bandpass', 3200 * pitchBoost, 850, 1.4);

    // 2. Punchy square-wave impact thump
    this.scheduleTone(ctx, master, 'square', 280 * pitchBoost, 72, t, 0.12, 0.28, 0.003);
    this.scheduleTone(ctx, master, 'triangle', 170, 48, t, 0.14, 0.32, 0.003);

    // 3. Bright 16-bit confirmation chime
    this.scheduleTone(ctx, master, 'square', 660 * pitchBoost, 990 * pitchBoost, t + 0.025, 0.11, 0.16, 0.004);

    // 4. Extra critical sparkle ping for high combos
    if (isCrit) {
      this.scheduleTone(ctx, master, 'square', 1318 * pitchBoost, 1760 * pitchBoost, t + 0.045, 0.14, 0.15, 0.003);
      this.scheduleTone(ctx, master, 'triangle', 1046 * pitchBoost, 1568 * pitchBoost, t + 0.055, 0.16, 0.14, 0.004);
    }
  }

  /**
   * 16-bit Battle Heavy Attack / Magic Spell Cast SE (shimmering arcane arpeggio).
   */
  public playBattleMagicCast(): void {
    const synth = this.ensureSynth();
    if (!synth) return;
    const { ctx, master } = synth;
    const t = ctx.currentTime;

    // Rising arcane crystal arpeggio (D5 -> F#5 -> A5 -> D6 -> F#6 -> A6)
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
    notes.forEach((freq, idx) => {
      const nt = t + idx * 0.028;
      this.scheduleTone(ctx, master, 'square', freq, freq * 1.03, nt, 0.09, 0.14, 0.003);
      this.scheduleTone(ctx, master, 'triangle', freq * 0.5, freq * 0.52, nt, 0.11, 0.13, 0.004);
    });

    // Ethereal high-pass wind/mana whoosh
    this.scheduleNoise(ctx, master, t, 0.22, 0.18, 'highpass', 1400, 4800, 1.8);
  }

  /**
   * 16-bit Battle Heavy Attack / Magic Impact Explosion SE.
   */
  public playBattleMagicImpact(combo = 0): void {
    const synth = this.ensureSynth();
    if (!synth) return;
    const { ctx, master } = synth;
    const t = ctx.currentTime;
    const boost = 1 + Math.min(combo, 40) * 0.005;

    // 1. Deep sub-bass explosion drop
    this.scheduleTone(ctx, master, 'triangle', 190, 34, t, 0.36, 0.48, 0.003);
    this.scheduleTone(ctx, master, 'sawtooth', 140, 38, t, 0.26, 0.24, 0.003);

    // 2. Layered crunchy low-pass explosion blast
    this.scheduleNoise(ctx, master, t, 0.38, 0.42, 'lowpass', 2600, 180, 1.0);
    this.scheduleNoise(ctx, master, t + 0.03, 0.22, 0.22, 'bandpass', 1800, 420, 2.0);

    // 3. Dramatic 16-bit critical power-chord shatter
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((freq, idx) => {
      const nt = t + 0.02 + idx * 0.024;
      this.scheduleTone(ctx, master, 'square', freq * boost, freq * boost * 1.01, nt, 0.18, 0.13, 0.003);
    });
  }

  /**
   * 16-bit Celebratory Combo Milestone Fanfare (10, 20, 30... combo).
   */
  public playBattleComboFanfare(combo: number): void {
    const synth = this.ensureSynth();
    if (!synth) return;
    const { ctx, master } = synth;
    const t = ctx.currentTime;

    // Pitch up slightly per combo tier (10, 20, 30, 40+)
    const tier = Math.min(3, Math.max(0, Math.floor(combo / 10) - 1));
    const transpose = Math.pow(2, (tier * 2) / 12); // whole-step up per tier

    const melody = [
      { f: 523.25, at: 0.0, dur: 0.085 }, // C5
      { f: 659.25, at: 0.065, dur: 0.085 }, // E5
      { f: 783.99, at: 0.13, dur: 0.095 }, // G5
      { f: 1046.5, at: 0.20, dur: 0.24 }, // C6 (bright hold)
    ];

    for (const note of melody) {
      const freq = note.f * transpose;
      const nt = t + note.at;
      this.scheduleTone(ctx, master, 'square', freq, freq, nt, note.dur, 0.16, 0.004);
      // Slight detuned second voice for rich 16-bit chorus feel
      this.scheduleTone(ctx, master, 'triangle', freq * 1.004, freq * 1.004, nt, note.dur * 1.1, 0.15, 0.005);
    }
  }

  /**
   * 16-bit Crystal Shield Guard Block SE.
   */
  public playBattleGuard(): void {
    const synth = this.ensureSynth();
    if (!synth) return;
    const { ctx, master } = synth;
    const t = ctx.currentTime;

    this.scheduleTone(ctx, master, 'square', 880, 1320, t, 0.12, 0.2, 0.002);
    this.scheduleTone(ctx, master, 'triangle', 1320, 1760, t + 0.03, 0.18, 0.22, 0.003);
    this.scheduleNoise(ctx, master, t, 0.07, 0.2, 'highpass', 2400, 5200, 1.5);
  }

  /**
   * 16-bit Hero Hurt SE.
   */
  public playBattleHeroHurt(): void {
    const synth = this.ensureSynth();
    if (!synth) return;
    const { ctx, master } = synth;
    const t = ctx.currentTime;

    this.scheduleTone(ctx, master, 'sawtooth', 165, 52, t, 0.2, 0.28, 0.003);
    this.scheduleTone(ctx, master, 'square', 110, 42, t + 0.02, 0.18, 0.22, 0.003);
    this.scheduleNoise(ctx, master, t, 0.18, 0.28, 'lowpass', 900, 180, 1.0);
  }

  /**
   * 16-bit Battle Monster Defeated Mini Victory Fanfare.
   */
  public playBattleVictory(): void {
    const synth = this.ensureSynth();
    if (!synth) return;
    const { ctx, master } = synth;
    const t = ctx.currentTime;

    const notes = [
      { f: 523.25, at: 0.0, dur: 0.09 },
      { f: 659.25, at: 0.08, dur: 0.09 },
      { f: 783.99, at: 0.16, dur: 0.09 },
      { f: 1046.5, at: 0.25, dur: 0.11 },
      { f: 783.99, at: 0.35, dur: 0.09 },
      { f: 1046.5, at: 0.44, dur: 0.34 },
    ];
    for (const n of notes) {
      this.scheduleTone(ctx, master, 'square', n.f, n.f, t + n.at, n.dur, 0.16, 0.004);
      this.scheduleTone(ctx, master, 'triangle', n.f * 0.5, n.f * 0.5, t + n.at, n.dur, 0.14, 0.005);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(value:boolean):void {if(this.muted!==value)this.toggleMute();}
  public toggleMute(): boolean {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    if (this.synthMaster && this.synthCtx) {
      this.synthMaster.gain.setValueAtTime(this.muted ? 0 : 0.72*this.sfxVolume, this.synthCtx.currentTime);
    }
    if (!this.muted && this.unlocked && this.currentTrack !== 'none') {
      this.playBgm(this.currentTrack);
    }
    return this.muted;
  }
}

export const soundManager = new SoundManager();
