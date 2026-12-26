import { FieldVoices } from '../field-voices';
import type { FieldCue } from '../field-lines';
import type { SoundEvent } from './types';

export class ProceduralAudio {
  private voices?: FieldVoices;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private windowFilter?: BiquadFilterNode;
  private rainFilter: BiquadFilterNode | null = null;
  private busEngineOsc: OscillatorNode | null = null;
  private busEngineGain: GainNode | null = null;
  private crowdOsc: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;

  public muted = false;
  private initialized = false;

  public init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.voices = new FieldVoices(this.ctx, this.masterGain);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.45;
      this.ambientGain.connect(this.masterGain);

      this.setupAmbience();
      this.initialized = true;
    } catch {
      // Ignore AudioContext restriction errors until user gesture
    }
  }

  public pause(): void {
    if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.silenceVoices();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  private createNoiseBuffer(seconds = 2.0): AudioBuffer | null {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish rain noise blend
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = lastOut * 2.1 + white * 0.22;
    }
    return buffer;
  }

  private setupAmbience(): void {
    if (!this.ctx || !this.ambientGain) return;
    const noiseBuffer = this.createNoiseBuffer(3.0);
    if (!noiseBuffer) return;

    // Continuous rain loop
    this.windowFilter = this.ctx.createBiquadFilter();
    this.windowFilter.type = 'lowpass';
    this.windowFilter.frequency.value = 380;
    this.windowFilter.connect(this.ambientGain);
    const rainSource = this.ctx.createBufferSource();
    rainSource.buffer = noiseBuffer;
    rainSource.loop = true;

    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 750;
    this.rainFilter.Q.value = 0.7;

    const rainGain = this.ctx.createGain();
    rainGain.gain.value = 0.28;

    rainSource.connect(this.rainFilter);
    this.rainFilter.connect(rainGain);
    rainGain.connect(this.windowFilter);
    rainSource.start();

    // Crowd swell layer (filtered noise)
    const crowdSource = this.ctx.createBufferSource();
    crowdSource.buffer = noiseBuffer;
    crowdSource.loop = true;

    this.crowdOsc = this.ctx.createBiquadFilter();
    this.crowdOsc.type = 'bandpass';
    this.crowdOsc.frequency.value = 320;
    this.crowdOsc.Q.value = 1.6;

    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.04;

    crowdSource.connect(this.crowdOsc);
    this.crowdOsc.connect(this.crowdGain);
    this.crowdGain.connect(this.windowFilter);
    crowdSource.start();

    // Bus diesel engine low idle rumble (~46Hz + 92Hz harmonic)
    this.busEngineOsc = this.ctx.createOscillator();
    this.busEngineOsc.type = 'sawtooth';
    this.busEngineOsc.frequency.value = 47;

    const dieselFilter = this.ctx.createBiquadFilter();
    dieselFilter.type = 'lowpass';
    dieselFilter.frequency.value = 115;

    this.busEngineGain = this.ctx.createGain();
    this.busEngineGain.gain.value = 0.16;

    // Subtle LFO chug on bus idle
    const chugOsc = this.ctx.createOscillator();
    chugOsc.frequency.value = 7.5;
    const chugGain = this.ctx.createGain();
    chugGain.gain.value = 0.04;
    chugOsc.connect(chugGain);
    chugGain.connect(this.busEngineGain.gain);
    chugOsc.start();

    this.busEngineOsc.connect(dieselFilter);
    dieselFilter.connect(this.busEngineGain);
    this.busEngineGain.connect(this.ambientGain);
    this.busEngineOsc.start();
  }

  public setAmbience(mode: 'bus' | 'field', crushPressure = 0, frenzy = false, rainIntensity = 0.6): void {
    if (!this.ctx || !this.initialized) return;
    const now = this.ctx.currentTime;

    this.ambientGain?.gain.setTargetAtTime(0.45, now, 0.12);
    this.windowFilter?.frequency.setTargetAtTime(mode === 'bus' ? 380 : 13000, now, 0.12);
    if (mode === 'bus') {
      // Inside iron-mesh bus: muffled rain, audible diesel engine, distant muffled crowd
      this.rainFilter?.frequency.setTargetAtTime(480, now, 0.25);
      this.busEngineGain?.gain.setTargetAtTime(0.18, now, 0.25);
      this.crowdGain?.gain.setTargetAtTime(0.045, now, 0.25);
      this.crowdOsc?.frequency.setTargetAtTime(240, now, 0.25);
    } else {
      // Out on wet asphalt: bright rain spray, minimal bus idle, dynamic crowd roar
      const rainFreq = 1100 + rainIntensity * 750;
      this.rainFilter?.frequency.setTargetAtTime(rainFreq, now, 0.25);
      this.busEngineGain?.gain.setTargetAtTime(0.02, now, 0.3);

      const pressureNorm = Math.max(0, Math.min(1, crushPressure / 100));
      const crowdVol = 0.07 + pressureNorm * 0.2 + (frenzy ? 0.14 : 0);
      const crowdFreq = 290 + pressureNorm * 230 + (frenzy ? 140 : 0);
      this.crowdGain?.gain.setTargetAtTime(crowdVol, now, 0.15);
      this.crowdOsc?.frequency.setTargetAtTime(crowdFreq, now, 0.15);
    }
  }

  public speak(cue: FieldCue) {
    if (cue === 'home' && this.ctx) this.ambientGain?.gain.setTargetAtTime(0.03, this.ctx.currentTime, 0.5);
    if (!this.muted) void this.voices?.play(cue);
  }

  public silenceVoices() {
    this.voices?.stop();
  }

  public consumeEvents(events: SoundEvent[]): void {
    if (events.length === 0) return;
    if (!this.initialized || !this.ctx || this.muted) {
      events.length = 0;
      return;
    }
    // Cap per-frame sound bursts to prevent audio clipping
    let shieldHitsPlayed = 0;
    for (const ev of events) {
      if (ev.type === 'shield_hit') {
        if (shieldHitsPlayed >= 2) continue;
        shieldHitsPlayed++;
      }
      this.playEvent(ev);
      if (ev.voice) this.speak(ev.voice);
    }
    events.length = 0;
  }

  public playUiClick(pitch = 520): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, now + 0.055);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playSupply(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  private playEvent(ev: SoundEvent): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const intensity = ev.intensity ?? 0.7;

    switch (ev.type) {
      case 'shield_hit': {
        // Polycarbonate hollow thud
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const base = 115 + Math.random() * 35;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(46, now + 0.11);
        gain.gain.setValueAtTime(0.22 * intensity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }

      case 'just_deflect': {
        // Crisp metallic/polycarbonate ring + low dispersal punch
        const freqs = [880, 1320, 1760];
        freqs.forEach((f, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now);
          osc.frequency.exponentialRampToValueAtTime(f * 1.03, now + 0.34);
          g.gain.setValueAtTime(0.18 / (idx + 1), now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.38);
        });
        // Sub thump
        const sub = this.ctx.createOscillator();
        const subG = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(140, now);
        sub.frequency.exponentialRampToValueAtTime(48, now + 0.18);
        subG.gain.setValueAtTime(0.32, now);
        subG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        sub.connect(subG);
        subG.connect(this.masterGain);
        sub.start(now);
        sub.stop(now + 0.21);
        break;
      }

      case 'shield_crack': {
        // Sharp polycarbonate snap/crack noise burst
        const buf = this.createNoiseBuffer(0.16);
        if (!buf) break;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 2400;
        hp.Q.value = 2.4;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.38, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.15);
        break;
      }

      case 'whistle': {
        // Classic twin-tone Korean police pea whistle (2850Hz + 3120Hz with trill)
        const f1 = this.ctx.createOscillator();
        const f2 = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const g = this.ctx.createGain();

        f1.type = 'sine';
        f2.type = 'sine';
        f1.frequency.setValueAtTime(2820, now);
        f2.frequency.setValueAtTime(3090, now);

        lfo.frequency.setValueAtTime(32, now); // pea rattle
        lfoGain.gain.setValueAtTime(95, now);
        lfo.connect(lfoGain);
        lfoGain.connect(f1.frequency);
        lfoGain.connect(f2.frequency);

        g.gain.setValueAtTime(0.01, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.03);
        g.gain.setValueAtTime(0.2, now + 0.24);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

        f1.connect(g);
        f2.connect(g);
        g.connect(this.masterGain);
        lfo.start(now);
        f1.start(now);
        f2.start(now);
        lfo.stop(now + 0.38);
        f1.stop(now + 0.38);
        f2.stop(now + 0.38);
        break;
      }

      case 'surge_warn': {
        // Deep crowd drum/horn swell warning before surge wave impact
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.linearRampToValueAtTime(245, now + 0.45);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 520;
        g.gain.setValueAtTime(0.01, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.15);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.52);
        break;
      }

      case 'camera_flash': {
        // DSLR mechanical double-click shutter + high-pitched flash capacitor whine
        const buf = this.createNoiseBuffer(0.09);
        if (buf) {
          const click1 = this.ctx.createBufferSource();
          click1.buffer = buf;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'highpass';
          bp.frequency.value = 1800;
          const cg = this.ctx.createGain();
          cg.gain.setValueAtTime(0.35, now);
          cg.gain.exponentialRampToValueAtTime(0.01, now + 0.035);
          cg.gain.setValueAtTime(0.28, now + 0.045);
          cg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
          click1.connect(bp);
          bp.connect(cg);
          cg.connect(this.masterGain);
          click1.start(now);
          click1.stop(now + 0.09);
        }
        const whine = this.ctx.createOscillator();
        const wg = this.ctx.createGain();
        whine.type = 'sine';
        whine.frequency.setValueAtTime(2200, now + 0.05);
        whine.frequency.exponentialRampToValueAtTime(5200, now + 0.55);
        wg.gain.setValueAtTime(0.06, now + 0.05);
        wg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        whine.connect(wg);
        wg.connect(this.masterGain);
        whine.start(now + 0.05);
        whine.stop(now + 0.6);
        break;
      }

      case 'gate_open': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.12);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }

      case 'rescue_snatch':
      case 'rescue_done': {
        const base = ev.type === 'rescue_done' ? 523.25 : 392;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.setValueAtTime(base * 1.25, now + 0.08);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.25);
        break;
      }

      case 'berserk_warn': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(310, now);
        osc.frequency.setValueAtTime(440, now + 0.1);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.25);
        break;
      }

      case 'berserk_lunge': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(58, now + 0.28);
        g.gain.setValueAtTime(0.32, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.31);
        break;
      }

      case 'swap': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(410, now + 0.09);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }
    }
  }
}
