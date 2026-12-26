import { FieldVoices } from '../field-voices';
import type { FieldCue } from '../field-lines';

export class HybridAudioEngine {
  private voices?: FieldVoices;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private crtHumGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private initialized = false;
  private paused = true;
  public muted = false;
  private currentMode: 'macro' | 'micro' = 'macro';

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.paused || this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.masterGain = master;
      this.voices = new FieldVoices(ctx, master);

      // Generate 2.5s brown/pinkish noise buffer for rain, crowd roar & radio static
      const len = Math.floor(ctx.sampleRate * 2.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.045 * white) / 1.045;
        data[i] = lastOut * 2.6 + white * 0.14;
      }
      this.noiseBuffer = buf;

      // Exterior ambience chain (muffled at 360Hz inside Command Bus, opens to 3600Hz on Street Asphalt!)
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 360;
      ambFilter.Q.value = 0.7;
      ambFilter.connect(master);
      this.ambientFilter = ambFilter;

      // Rain hiss layer
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainBand = ctx.createBiquadFilter();
      rainBand.type = 'bandpass';
      rainBand.frequency.value = 1350;
      rainBand.Q.value = 0.55;
      const rainG = ctx.createGain();
      rainG.gain.value = 0.16;
      rainSrc.connect(rainBand);
      rainBand.connect(rainG);
      rainG.connect(ambFilter);
      rainSrc.start();
      this.rainGain = rainG;

      // Crowd roar layer
      const crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      crowdSrc.playbackRate.value = 0.62;
      const crowdFormant = ctx.createBiquadFilter();
      crowdFormant.type = 'bandpass';
      crowdFormant.frequency.value = 480;
      crowdFormant.Q.value = 1.1;
      const crowdG = ctx.createGain();
      crowdG.gain.value = 0.22;
      crowdSrc.connect(crowdFormant);
      crowdFormant.connect(crowdG);
      crowdG.connect(ambFilter);
      crowdSrc.start();
      this.crowdGain = crowdG;

      // Command Bus interior CRT tactical desk hum (60Hz + 120Hz subtle warm drone)
      const humOsc = ctx.createOscillator();
      humOsc.type = 'sine';
      humOsc.frequency.value = 60;
      const humOsc2 = ctx.createOscillator();
      humOsc2.type = 'triangle';
      humOsc2.frequency.value = 120;
      const humG = ctx.createGain();
      humG.gain.value = 0.035;
      humOsc.connect(humG);
      humOsc2.connect(humG);
      humG.connect(master);
      humOsc.start();
      humOsc2.start();
      this.crtHumGain = humG;

      this.initialized = true;
    } catch {
      // Ignore audio init failures in restricted environments
    }
  }

  public speak(cue: FieldCue) {
    if (!this.muted && !this.paused) void this.voices?.play(cue);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.setPaused(this.paused);
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused || this.muted) this.voices?.stop();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.paused || this.muted ? 0 : 0.42,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public updateAmbience(mode: 'macro' | 'micro', crushIntensity01: number, hqWarning: boolean): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.ambientFilter ||
      !this.crowdGain ||
      !this.crtHumGain ||
      !this.rainGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;

    if (mode !== this.currentMode) {
      this.currentMode = mode;
      // Distinct acoustic space shift: muffled bus interior vs visceral open-air wet street!
      const targetCutoff = mode === 'micro' ? 3500 : 350;
      this.ambientFilter.frequency.setTargetAtTime(targetCutoff, now, 0.16);
      this.crtHumGain.gain.setTargetAtTime(mode === 'macro' ? 0.038 : 0.003, now, 0.15);
      this.rainGain.gain.setTargetAtTime(mode === 'micro' ? 0.24 : 0.15, now, 0.15);
    }

    const targetCrowd =
      mode === 'micro'
        ? 0.26 + crushIntensity01 * 0.44
        : 0.14 + crushIntensity01 * 0.18 + (hqWarning ? 0.06 : 0);
    this.crowdGain.gain.setTargetAtTime(targetCrowd, now, 0.2);
  }

  public playMapClick(accent = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 740 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 980 : 310, now + 0.055);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playRadioSquelch(urgent = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Static burst through narrow walkie-talkie bandpass (950-2400Hz)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1650;
    bp.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.005, now + 0.11);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, 0.12);

    // Motorola-style MDC two-tone chirp
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(urgent ? 1560 : 1180, now + 0.02);
    if (urgent) {
      osc.frequency.setValueAtTime(1920, now + 0.075);
    }
    og.gain.setValueAtTime(0.075, now + 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now + 0.02);
    osc.stop(now + 0.15);
  }

  public playHotlineRing(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const start = now + k * 0.16;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, start);
      osc.frequency.setValueAtTime(660, start + 0.06);
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.135);
    }
  }

  public playShieldClash(justDeflect = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Polycarbonate hollow thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(justDeflect ? 210 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    g.gain.setValueAtTime(justDeflect ? 0.32 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    if (justDeflect) {
      // Crisp resonant deflect chime
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(620, now);
      chime.frequency.exponentialRampToValueAtTime(1040, now + 0.16);
      cg.gain.setValueAtTime(0.16, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      chime.connect(cg);
      cg.connect(this.masterGain);
      chime.start(now);
      chime.stop(now + 0.19);
    }
  }

  public playWhistle(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modG = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2820, now);
    osc.frequency.linearRampToValueAtTime(2960, now + 0.18);

    // Pea whistle trill modulation
    mod.frequency.value = 46;
    modG.gain.value = 95;
    mod.connect(modG);
    modG.connect(osc.frequency);

    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);

    mod.start(now);
    osc.start(now);
    mod.stop(now + 0.25);
    osc.stop(now + 0.25);
  }

  public playShieldGate(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(470, now + 0.11);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }
}
