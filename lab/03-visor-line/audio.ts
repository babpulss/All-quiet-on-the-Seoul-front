import { FieldVoices } from '../field-voices';
import type { FieldCue } from '../field-lines';
import type { ImpactResultKind, SimEvent, SimState, ThreatDirection } from './types';

export class VisorAudio {
  private voices?: FieldVoices;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  private breathFilter: BiquadFilterNode | null = null;
  private breathGain: GainNode | null = null;

  private crowdFilter: BiquadFilterNode | null = null;
  private crowdGain: GainNode | null = null;

  private muted = false;
  private initialized = false;
  private heartbeatTimer = 0;
  private dropTickTimer = 0.25;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.stopVoices();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public speak(cue: FieldCue) {
    if (!this.muted) void this.voices?.play(cue);
  }

  public stopVoices() {
    this.voices?.stop();
  }

  public suspend(): void {
    if (this.ctx?.state === "running") void this.ctx.suspend();
  }

  private setupGraph(): void {
    if (!this.ctx || this.initialized) return;
    const ctx = this.ctx;
    this.initialized = true;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.85;
    this.masterGain.connect(ctx.destination);
    this.voices = new FieldVoices(ctx, this.masterGain);

    // Build 3-second pink-ish noise buffer
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
    this.noiseBuffer = buffer;

    // 1. Continuous Rain on Helmet Shell
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 760;
    this.rainFilter.Q.value = 0.8;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.16;
    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // 2. Claustrophobic Helmet Breathing Loop
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = buffer;
    breathSrc.loop = true;
    this.breathFilter = ctx.createBiquadFilter();
    this.breathFilter.type = 'bandpass';
    this.breathFilter.frequency.value = 560;
    this.breathFilter.Q.value = 2.5;

    const cavityFilter = ctx.createBiquadFilter();
    cavityFilter.type = 'lowpass';
    cavityFilter.frequency.value = 1150;

    this.breathGain = ctx.createGain();
    this.breathGain.gain.value = 0.0;
    breathSrc.connect(this.breathFilter);
    this.breathFilter.connect(cavityFilter);
    cavityFilter.connect(this.breathGain);
    this.breathGain.connect(this.masterGain);
    breathSrc.start();

    // 3. Distant Muffled Crowd Roar
    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = buffer;
    crowdSrc.loop = true;
    this.crowdFilter = ctx.createBiquadFilter();
    this.crowdFilter.type = 'bandpass';
    this.crowdFilter.frequency.value = 260;
    this.crowdFilter.Q.value = 1.4;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.06;
    crowdSrc.connect(this.crowdFilter);
    this.crowdFilter.connect(this.crowdGain);
    this.crowdGain.connect(this.masterGain);
    crowdSrc.start();
  }

  public update(state: SimState, dt: number): void {
    if (!this.ctx || !this.initialized || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // The returning squad hears the street through the closed bus windows.
    const aboard = state.ending?.outcome === 'survived_bus';
    if (this.rainFilter && this.rainGain) {
      const openFreq = aboard ? 310 : 740 + state.helmetOffProgress * 4600;
      this.rainFilter.frequency.setTargetAtTime(openFreq, now, 0.08);
      const rainVol = aboard ? 0.025 : state.phase === 'title' ? 0.12 : 0.17 + state.helmetOffProgress * 0.07;
      this.rainGain.gain.setTargetAtTime(rainVol, now, 0.08);
    }

    // Breathing modulation synced to state.breathPhase & state.respiration
    if (this.breathFilter && this.breathGain) {
      const sinP = Math.sin(state.breathPhase);
      const isExhale = sinP >= 0;
      const cycleAmp = Math.pow(Math.abs(sinP), 0.75);
      const respNorm = state.respiration / 100;
      const helmetFactor = aboard ? 0 : 1 - state.helmetOffProgress * 0.8;
      const targetVol =
        state.phase === 'title'
          ? cycleAmp * 0.04
          : cycleAmp * (0.045 + respNorm * 0.22) * helmetFactor;
      const targetFreq = isExhale ? 610 + respNorm * 190 : 440 + respNorm * 110;
      this.breathFilter.frequency.setTargetAtTime(targetFreq, now, 0.04);
      this.breathGain.gain.setTargetAtTime(targetVol, now, 0.035);
    }

    // Crowd swell based on nearest incoming surge
    if (this.crowdGain && this.crowdFilter) {
      const filterType = aboard ? 'lowpass' : 'bandpass';
      if (this.crowdFilter.type !== filterType) this.crowdFilter.type = filterType;
      let nearestSurgeZ = 1.0;
      for (const th of state.threats) {
        if (th.kind === 'surge' && th.z < nearestSurgeZ) {
          nearestSurgeZ = th.z;
        }
      }
      const proximity = 1 - nearestSurgeZ;
      const crowdVol =
        state.phase === 'playing' ? 0.07 + proximity * proximity * 0.24 : 0.03;
      this.crowdGain.gain.setTargetAtTime(aboard ? 0.008 : crowdVol, now, 0.06);
      this.crowdFilter.frequency.setTargetAtTime(aboard ? 115 : 230 + proximity * 190, now, 0.06);
    }

    // Occasional plastic raindrop ticks on visor
    this.dropTickTimer -= dt;
    if (this.dropTickTimer <= 0) {
      this.dropTickTimer = 0.14 + Math.random() * 0.36;
      if (!this.muted && !aboard && state.helmetOffProgress < 0.7) {
        this.playRainTick();
      }
    }

    // Low-posture muffled heartbeat
    if (state.phase === 'playing' && state.posture < 35) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        const urgency = 1 - state.posture / 35;
        this.heartbeatTimer = 0.78 - urgency * 0.28;
        this.playHeartbeat(0.18 + urgency * 0.22);
      }
    }
  }

  public handleEvents(events: SimEvent[]): void {
    if (!this.ctx || !this.initialized || this.muted) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'impact':
          this.playImpact(ev.result, ev.direction);
          if (ev.result === 'just_brace') this.speak('brace');
          break;
        case 'wipe_start':
          this.playVisorWipe();
          break;
        case 'whistle_prep':
          this.playWhistle(false);
          break;
        case 'whistle_blast':
          this.playWhistle(true);
          break;
        case 'backpedal_success':
          this.playBootStep(ev.perfect);
          break;
        case 'backpedal_missed':
        case 'backpedal_mistimed':
          this.playStumble();
          break;
        case 'taejun_windup':
          this.playComradeAlert(-0.72, 185);
          break;
        case 'minsu_buckle':
          this.playComradeAlert(0.72, 260);
          break;
        case 'taejun_saved':
          this.playGearGrab(-0.6);
          break;
        case 'minsu_saved':
          this.playGearGrab(0.6);
          break;
        case 'taejun_strike':
          this.playCameraShutter(true);
          this.playImpact('flat_hit', 'left');
          break;
        case 'minsu_separated':
          this.playStumble();
          break;
        case 'fallen_spawn':
          this.playMedicChirp();
          this.speak('gate');
          break;
        case 'fallen_rescued':
          this.playRescueComplete();
          break;
        case 'fallen_crushed':
          this.playStumble();
          break;
      }
    }
  }

  private panNode(pan: number): AudioNode {
    if (!this.ctx || !this.masterGain) throw new Error('Audio not ready');
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(this.masterGain);
      return p;
    }
    return this.masterGain;
  }

  private playRainTick(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const offset = Math.random() * 2.5;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 1600;
    bp.Q.value = 4.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.035 + Math.random() * 0.03, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);

    const dest = this.panNode((Math.random() - 0.5) * 1.4);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, offset, 0.04);
  }

  private playHeartbeat(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    for (let beat = 0; beat < 2; beat++) {
      const t = now + beat * 0.16;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(beat === 0 ? 58 : 49, t);
      osc.frequency.exponentialRampToValueAtTime(32, t + 0.13);

      const g = ctx.createGain();
      g.gain.setValueAtTime(volume * (beat === 0 ? 1 : 0.72), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  private playImpact(result: ImpactResultKind, direction: ThreatDirection): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = direction === 'left' ? -0.55 : direction === 'right' ? 0.55 : 0;
    const dest = this.panNode(pan);

    if (result === 'shaded_flash' || result === 'blinded_flash') {
      this.playCameraShutter(result === 'blinded_flash');
      return;
    }

    if (result === 'blocked_high' || result === 'bottle_hit') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const startF = result === 'blocked_high' ? 510 : 720;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(165, now + 0.11);

      const g = ctx.createGain();
      g.gain.setValueAtTime(result === 'blocked_high' ? 0.28 : 0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    // Polycarbonate sub-bass thud
    const heavy =
      result === 'flat_hit' || result === 'exposed_hit' || result === 'vulnerable_hit';
    const sub = ctx.createOscillator();
    sub.type = heavy ? 'sawtooth' : 'sine';
    sub.frequency.setValueAtTime(heavy ? 118 : result === 'deflected' ? 145 : 98, now);
    sub.frequency.exponentialRampToValueAtTime(heavy ? 32 : 44, now + (heavy ? 0.28 : 0.18));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = heavy ? 280 : 220;

    const subG = ctx.createGain();
    subG.gain.setValueAtTime(heavy ? 0.55 : result === 'deflected' ? 0.28 : 0.42, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.3 : 0.2));

    sub.connect(lp);
    lp.connect(subG);
    subG.connect(dest);
    sub.start(now);
    sub.stop(now + 0.32);

    // Hollow polycarbonate resonance
    const plastic = ctx.createOscillator();
    plastic.type = 'triangle';
    plastic.frequency.setValueAtTime(result === 'deflected' ? 310 : 225, now);
    plastic.frequency.exponentialRampToValueAtTime(135, now + 0.14);

    const pG = ctx.createGain();
    pG.gain.setValueAtTime(0.22, now);
    pG.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    plastic.connect(pG);
    pG.connect(dest);
    plastic.start(now);
    plastic.stop(now + 0.16);

    // Sliding friction noise on angled deflection or rattle on heavy hit
    if (this.noiseBuffer) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(result === 'deflected' ? 780 : 1100, now);
      bp.frequency.exponentialRampToValueAtTime(380, now + 0.18);
      bp.Q.value = result === 'deflected' ? 3.2 : 1.5;

      const nG = ctx.createGain();
      nG.gain.setValueAtTime(result === 'deflected' ? 0.26 : heavy ? 0.34 : 0.16, now);
      nG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      nSrc.connect(bp);
      bp.connect(nG);
      nG.connect(dest);
      nSrc.start(now, Math.random() * 2, 0.22);
    }

    // Crisp harmonic lock chime on Just-Brace!
    if (result === 'just_brace') {
      const chime = ctx.createOscillator();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(330, now);
      chime.frequency.setValueAtTime(495, now + 0.045);
      const cG = ctx.createGain();
      cG.gain.setValueAtTime(0.22, now);
      cG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      chime.connect(cG);
      cG.connect(this.masterGain);
      chime.start(now);
      chime.stop(now + 0.24);
    }
  }

  private playVisorWipe(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Rubber glove squeak on wet polycarbonate
    const sq = ctx.createOscillator();
    sq.type = 'sine';
    sq.frequency.setValueAtTime(860, now + 0.05);
    sq.frequency.linearRampToValueAtTime(1420, now + 0.24);
    sq.frequency.linearRampToValueAtTime(980, now + 0.42);
    sq.frequency.linearRampToValueAtTime(1520, now + 0.62);

    const sqG = ctx.createGain();
    sqG.gain.setValueAtTime(0.001, now);
    sqG.gain.linearRampToValueAtTime(0.065, now + 0.12);
    sqG.gain.linearRampToValueAtTime(0.05, now + 0.5);
    sqG.gain.exponentialRampToValueAtTime(0.0008, now + 0.7);

    sq.connect(sqG);
    sqG.connect(this.masterGain);
    sq.start(now);
    sq.stop(now + 0.72);

    // Cloth / glove swipe friction
    if (this.noiseBuffer) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.linearRampToValueAtTime(2200, now + 0.45);
      bp.Q.value = 2.4;

      const nG = ctx.createGain();
      nG.gain.setValueAtTime(0.001, now);
      nG.gain.linearRampToValueAtTime(0.2, now + 0.15);
      nG.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

      nSrc.connect(bp);
      bp.connect(nG);
      nG.connect(this.masterGain);
      nSrc.start(now, 0.2, 0.72);
    }
  }

  private playWhistle(isCommandBlast: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = isCommandBlast ? 0.42 : 0.26;

    // Dual-tone police pea whistle with 40Hz cork-pea FM/AM trill
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(isCommandBlast ? 2920 : 2780, now);
    osc2.frequency.setValueAtTime(isCommandBlast ? 3130 : 2960, now);

    const peaLfo = ctx.createOscillator();
    peaLfo.frequency.value = 41;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 85;
    peaLfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    const g = ctx.createGain();
    const peak = isCommandBlast ? 0.24 : 0.15;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.025);
    g.gain.setValueAtTime(peak * 0.9, now + dur - 0.06);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);

    peaLfo.start(now);
    osc1.start(now);
    osc2.start(now);
    peaLfo.stop(now + dur + 0.02);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  private playCameraShutter(blinded: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(blinded ? 0.35 : 0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now, 0.5, 0.09);
    }

    if (blinded) {
      // Subtle flash capacitor pop & brief faint ring
      const ring = ctx.createOscillator();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(4650, now);
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.03, now);
      rg.gain.exponentialRampToValueAtTime(0.0005, now + 0.85);
      ring.connect(rg);
      rg.connect(this.masterGain);
      ring.start(now);
      ring.stop(now + 0.88);
    }
  }

  private playBootStep(perfect: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(perfect ? 105 : 88, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.15);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);

    // Puddle splash
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1550;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.16, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      n.start(now + 0.02, 1.1, 0.18);
    }
  }

  private playStumble(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.22);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 210;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private playComradeAlert(pan: number, baseFreq: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dest = this.panNode(pan);

    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, t + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  private playGearGrab(pan: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dest = this.panNode(pan);

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950;
      bp.Q.value = 2.0;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.22, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
      n.start(now, 0.8, 0.15);
    }

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now + 0.03);
    osc.frequency.setValueAtTime(350, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(dest);
    osc.start(now + 0.03);
    osc.stop(now + 0.19);
  }

  private playMedicChirp(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1950, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  private playRescueComplete(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const destination = this.masterGain;
    const freqs = [293.66, 440];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + 0.44);
    });
  }
}
