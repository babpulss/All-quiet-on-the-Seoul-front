import { officer, grip, rivet, raincoat, fallenCoat } from './gear';
import { streetBackdrop } from "./street";
import type { IncomingThreat, SimEvent, SimState } from './types';

interface RainDrop {
  x: number; // 0..1
  y: number; // 0..1
  vy: number;
  size: number;
  wobble: number;
}

interface StreetRain {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface ImpactRipple {
  x: number; // -1..1 shield coords
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export class VisorRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private street!: HTMLCanvasElement;
  private elapsed = 0;
  private fogCanvas: HTMLCanvasElement;
  private fogCtx: CanvasRenderingContext2D;

  private visorDrops: RainDrop[] = [];
  private streetRain: StreetRain[] = [];
  private ripples: ImpactRipple[] = [];
  private width = 1280;
  private height = 720;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;

    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = 320;
    this.fogCanvas.height = 180;
    const fctx = this.fogCanvas.getContext('2d');
    if (!fctx) throw new Error('Fog 2D context unavailable');
    this.fogCtx = fctx;

    for (let i = 0; i < 42; i++) {
      this.visorDrops.push({
        x: Math.random(),
        y: Math.random(),
        vy: 0.04 + Math.random() * 0.14,
        size: 1.6 + Math.random() * 3.0,
        wobble: Math.random() * Math.PI * 2,
      });
    }

    for (let i = 0; i < 110; i++) {
      this.streetRain.push({
        x: Math.random(),
        y: Math.random(),
        len: 0.025 + Math.random() * 0.045,
        speed: 1.1 + Math.random() * 0.9,
      });
    }

    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.street = streetBackdrop(this.width, this.height, this.dpr);
  }

  public pushEvents(events: SimEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'impact') {
        const color =
          ev.result === 'just_brace'
            ? 'rgba(250, 204, 21, 0.85)'
            : ev.result === 'deflected' || ev.result === 'blocked_high'
              ? 'rgba(103, 232, 249, 0.75)'
              : 'rgba(248, 113, 113, 0.75)';
        this.ripples.push({
          x: ev.x * 0.55,
          y: ev.y * 0.55,
          radius: 0.05,
          life: 0.42,
          maxLife: 0.42,
          color,
        });
      }
    }
  }

  public render(state: SimState, dt: number): void {
    this.elapsed += dt;
    this.updateParticles(state, dt);

    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Camera head bob, impact jolt, wipe/reach crouch
    const breathAmp = 1.6 + (state.respiration / 100) * 4.5;
    const bobX = Math.cos(state.breathPhase) * breathAmp * 0.55;
    const bobY = Math.sin(state.breathPhase) * breathAmp;
    const shakeMag = state.impactShake * (1 - state.helmetOffProgress) * 16;
    const shakeX = (Math.random() - 0.5) * shakeMag + state.impactPushX * 26;
    const shakeY = (Math.random() - 0.5) * shakeMag + state.impactPushY * 22;
    const crouchY = state.isReaching ? h * 0.045 : state.wipeTimer > 0 ? h * 0.018 : 0;
    const stepShiftY = state.stepBackAnim * -10;

    ctx.save();
    ctx.translate(bobX + shakeX, bobY + shakeY - crouchY + stepShiftY);

    const horizonY = h * 0.41;

    this.drawNightStreet(ctx, state, w, h, horizonY);
    this.drawDistantCrowdAndCandles(ctx, state, w, h, horizonY);
    this.drawStreetRain(ctx, w, h);
    this.drawIncomingThreats(ctx, state, w, h, horizonY);
    this.drawFallenAtBoots(ctx, state, w, h);
    this.drawComrades(ctx, state, w, h);
    this.drawRiotShield(ctx, state, w, h);

    ctx.restore(); // end world camera transform

    // Retinal flashbang glare & floating afterimages (attached to eyes)
    this.drawRetinalEffects(ctx, state, w, h);

    // Helmet Visor Layer (lifts upward off screen when helmet comes off in epilogue!)
    if (state.helmetOffProgress < 0.99) {
      ctx.save();
      const liftY = -Math.pow(state.helmetOffProgress, 1.45) * h * 1.15;
      ctx.translate(0, liftY);
      this.drawVisorLayer(ctx, state, w, h);
      ctx.restore();
    }

    // Diegetic in-canvas tactical cues (whistle rhythm ring & threat compass)
    if (state.phase === 'playing') {
      this.drawDiegeticCues(ctx, state, w, h);
    }

    ctx.restore();
  }

  private updateParticles(state: SimState, dt: number): void {
    const wipeActive = state.wipeTimer > 0;
    const wipeProgress = wipeActive ? 1 - state.wipeTimer / state.wipeDuration : -1;

    for (const d of this.visorDrops) {
      d.y += d.vy * dt;
      d.x += Math.sin(state.time * 2.5 + d.wobble) * 0.004 * dt;
      // Gloved hand sweeps droplets off too!
      if (wipeActive && Math.abs(d.x - wipeProgress) < 0.14) {
        d.y = -Math.random() * 0.35;
        d.x = Math.random();
      }
      if (d.y > 1.05) {
        d.y = -0.04;
        d.x = Math.random();
      }
    }

    for (const r of this.streetRain) {
      r.y += r.speed * dt;
      r.x -= 0.14 * r.speed * dt;
      if (r.y > 1.05) {
        r.y = -0.06;
        r.x = Math.random() * 1.15;
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i]!;
      rp.life -= dt;
      rp.radius += dt * 1.15;
      if (rp.life <= 0) this.ripples.splice(i, 1);
    }
  }

  private drawNightStreet(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    horizonY: number,
  ): void {
    ctx.drawImage(this.street, -40, -40, w + 80, h + 80);

    // Warm yellow bus interior / hazard reflection creeping in from behind during Beat 4 retreat!
    if (state.beat === 4 || state.whistle.stepsCompleted > 0) {
      const busProximity = Math.min(1, (state.whistle.stepsCompleted + (state.beat === 4 ? 1 : 0)) / 6);
      const busGlow = ctx.createRadialGradient(w * 0.5, h * 1.05, 20, w * 0.5, h * 1.05, w * 0.55);
      busGlow.addColorStop(0, `rgba(255, 190, 75, ${0.18 * busProximity})`);
      busGlow.addColorStop(1, 'rgba(255, 190, 75, 0)');
      ctx.fillStyle = busGlow;
      ctx.fillRect(0, horizonY, w, h - horizonY);
    }

    // Perspective Sejong-ro Crosswalk Stripes (shift away as squad steps backward toward bus!)
    const retreatOffset = state.whistle.stepsCompleted * 0.08 + state.stepBackAnim * 0.06;
    const crossZ = 0.28 + retreatOffset;
    const yNear = horizonY + (h - horizonY) * Math.min(0.85, 0.34 / (crossZ + 0.3));
    const yFar = horizonY + (h - horizonY) * Math.min(0.75, 0.25 / (crossZ + 0.3));
    ctx.fillStyle = 'rgba(215, 226, 240, 0.14)';
    for (let i = -4; i <= 4; i++) {
      const xTop = w * 0.5 + i * (w * 0.055);
      const xBot = w * 0.5 + i * (w * 0.082);
      const wTop = w * 0.026;
      const wBot = w * 0.04;
      ctx.beginPath();
      ctx.moveTo(xTop - wTop * 0.5, yFar);
      ctx.lineTo(xTop + wTop * 0.5, yFar);
      ctx.lineTo(xBot + wBot * 0.5, yNear);
      ctx.lineTo(xBot - wBot * 0.5, yNear);
      ctx.closePath();
      ctx.fill();
    }

    // Puddle ripple rings on wet asphalt
    ctx.strokeStyle = 'rgba(170, 210, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const phase = (state.time * 0.85 + i * 0.37) % 1;
      const px = w * (0.15 + ((i * 0.117) % 0.7));
      const py = horizonY + (h - horizonY) * (0.35 + ((i * 0.19) % 0.55));
      const rx = 6 + phase * 26;
      const ry = rx * 0.26;
      ctx.globalAlpha = 1 - phase;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawDistantCrowdAndCandles(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    horizonY: number,
  ): void {
    const scale = Math.min(w / 1120, h / 700);
    for (const [x, message, color] of [[.27, "평화", "#f7bd56"], [.47, "함께", "#e5deca"], [.67, "평화", "#f2d7a6"]] as const) {
      if (state.phase === 'title' && x < .35) continue;
      ctx.save();
      ctx.translate(x * w, horizonY);
      ctx.rotate(Math.cos(this.elapsed * 1.4 + x * 25) * .11);
      ctx.scale(scale, scale);
      ctx.fillStyle = "#121b23";
      ctx.fillRect(-2, -94, 4, 100);
      ctx.fillStyle = color;
      ctx.fillRect(-36, -94, 72, 37);
      ctx.fillStyle = "#2e2820";
      ctx.font = "800 22px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(message, 0, -68);
      ctx.restore();
    }

    // Sea of warm flickering candles & wet street reflections
    for (let i = 0; i < 36; i++) {
      const u = (i + 0.5) / 36;
      const cx = w * (0.1 + u * 0.8) + Math.sin(i * 4.1 + this.elapsed * 1.7) * 4;
      const cy = horizonY + 3 + Math.cos(i * 2.3) * 6;
      const flicker = 0.65 + 0.35 * Math.sin(this.elapsed * 9 + i * 3.1);

      const cg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 9 * flicker);
      cg.addColorStop(0, `rgba(255, 240, 185, ${0.9 * flicker})`);
      cg.addColorStop(0.45, `rgba(255, 165, 55, ${0.42 * flicker})`);
      cg.addColorStop(1, 'rgba(255, 140, 30, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, 9 * flicker, 0, Math.PI * 2);
      ctx.fill();

      // Tiny vertical candle reflection on wet tar
      ctx.fillStyle = `rgba(255, 175, 70, ${0.14 * flicker})`;
      ctx.fillRect(cx - 1, horizonY + 12, 2, 20 + (i % 4) * 7);
    }
  }

  private drawStreetRain(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.strokeStyle = 'rgba(185, 215, 245, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const r of this.streetRain) {
      const x = r.x * w;
      const y = r.y * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x - r.len * w * 0.14, y + r.len * h);
    }
    ctx.stroke();
  }

  private drawIncomingThreats(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
    horizonY: number,
  ): void {
    const sorted = [...state.threats].sort((a, b) => b.z - a.z);
    for (const th of sorted) {
      if (th.kind === 'surge') {
        this.drawSurgeWave(ctx, state, th, w, h, horizonY);
      } else if (th.kind === 'bottle') {
        this.drawFlyingBottle(ctx, state, th, w, h, horizonY);
      } else {
        this.drawPhotographerFlash(ctx, state, th, w, h, horizonY);
      }
    }
  }

  private drawSurgeWave(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    th: IncomingThreat,
    w: number,
    h: number,
    horizonY: number,
  ): void {
    const proximity = Math.max(0, Math.min(1, 1 - th.z));
    // Perspective curve so proximity grows rapidly as z -> 0
    const persp = Math.pow(proximity, 1.55);
    const footY = horizonY + 18 + (h * 0.96 - (horizonY + 18)) * persp;
    const centerX = w * 0.5 + th.laneX * (w * 0.16 + persp * w * 0.24);
    const scale = (.24 + persp * 1.4) * Math.min(w / 1024, h / 690);

    // Diegetic pressure wake on wet asphalt showing surge direction!
    const dirLean = th.direction === 'left' ? -1 : th.direction === 'right' ? 1 : 0;
    const wakeColor =
      th.direction === 'left'
        ? 'rgba(56, 189, 248, '
        : th.direction === 'right'
          ? 'rgba(251, 191, 36, '
          : 'rgba(248, 113, 113, ';
    ctx.strokeStyle = `${wakeColor}${0.18 + persp * 0.45})`;
    ctx.lineWidth = 2 + persp * 4;
    ctx.beginPath();
    ctx.ellipse(centerX, footY - 4, 95 * scale, 20 * scale, dirLean * 0.12, 0, Math.PI);
    ctx.stroke();

    // Outer figures arrive slightly behind the centre pair.
    for (const lane of [-2, 2, -1, 1, 0]) {
      const stride = Math.sin(state.time * 11 + lane + th.id);
      const fx = centerX + lane * 42 * scale + stride * 3 * scale;
      const fy = footY - Math.abs(lane) * 8 * scale;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(scale, scale * (1 + (lane % 2) * .08));
      ctx.fillStyle = 'rgba(3, 6, 12, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 23, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(-dirLean * .1 + .03 * stride);
      raincoat(ctx, lane + th.id, stride);
      ctx.restore();
    }
  }

  private drawFlyingBottle(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    th: IncomingThreat,
    w: number,
    h: number,
    horizonY: number,
  ): void {
    const p = Math.max(0, Math.min(1, 1 - th.z));
    // Parabolic high arc toward upper shield/visor
    const arcLift = Math.sin(p * Math.PI) * h * 0.24;
    const bx = w * 0.5 + th.laneX * w * (0.18 + p * 0.16);
    const by = horizonY - 12 - arcLift + p * (h * 0.31 - (horizonY - 12));
    const scale = 0.35 + p * 1.35;
    const spin = state.time * 13 + th.id * 2;

    // Subtle trajectory warning ring when close
    if (p > 0.35) {
      ctx.strokeStyle = `rgba(125, 211, 252, ${(p - 0.35) * 0.75})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bx, by, 26 * (1.2 - p * 0.5), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(spin);

    // Translucent 500ml water bottle body
    ctx.fillStyle = 'rgba(186, 230, 253, 0.52)';
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 1.5;
    const bw = 13 * scale;
    const bh = 34 * scale;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4 * scale);
    ctx.fill();
    ctx.stroke();

    // Blue bottle cap
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-bw * 0.28, -bh * 0.5 - 5 * scale, bw * 0.56, 5 * scale);
    ctx.restore();
  }

  private drawPhotographerFlash(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    th: IncomingThreat,
    w: number,
    h: number,
    horizonY: number,
  ): void {
    void state;
    const p = Math.max(0, Math.min(1, 1 - th.z));
    const px = w * 0.5 + th.laneX * w * 0.28;
    const py = horizonY + 14 + p * h * 0.14;
    const scale = 0.5 + p * 0.7;

    // Photographer silhouette with raised camera
    ctx.fillStyle = '#0c121d';
    ctx.beginPath();
    ctx.arc(px, py - 24 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px - 18 * scale, py - 14 * scale, 36 * scale, 34 * scale);

    // Telephoto lens barrel & hotshoe strobe charging glint!
    const glintRadius = (10 + p * 34) * scale;
    const g = ctx.createRadialGradient(px, py - 24 * scale, 1, px, py - 24 * scale, glintRadius);
    g.addColorStop(0, `rgba(255, 255, 255, ${0.5 + p * 0.5})`);
    g.addColorStop(0.3, `rgba(253, 224, 71, ${0.35 + p * 0.45})`);
    g.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py - 24 * scale, glintRadius, 0, Math.PI * 2);
    ctx.fill();

    // Closing shutter telegraph ring
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.35 + p * 0.6})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py - 24 * scale, Math.max(6, (1 - p) * 38 + 6), 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawFallenAtBoots(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
  ): void {
    const fallen = state.fallen;
    if (!fallen) return;

    const pull = fallen.rescueProgress;
    const fx = w * 0.5 + Math.sin(state.time * 14) * (1 - pull) * 2.5;
    const fy = h * (0.765 + pull * 0.15);
    const urgency = 1 - Math.max(0, fallen.crushTimer / fallen.maxCrushTimer);

    // Dark puddle beneath fallen person
    ctx.fillStyle = 'rgba(4, 8, 15, 0.72)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 10, 115, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso / Coat color by FallenKind
    const coatFill =
      fallen.kind === 'yellow_raincoat'
        ? '#d99b07'
        : fallen.kind === 'officer'
          ? '#17253b'
          : '#334155';
    const coatHighlight =
      fallen.kind === 'yellow_raincoat'
        ? '#fde047'
        : fallen.kind === 'officer'
          ? '#60a5fa'
          : '#94a3b8';

    ctx.save();
    ctx.translate(fx, fy);

    fallenCoat(ctx, coatFill, coatHighlight, fallen.kind === 'officer');

    // Outstretched hand reaching toward your boots!
    const reachBob = Math.sin(state.time * 8) * 3;
    ctx.strokeStyle = coatFill;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, 24);
    ctx.lineTo(48, 22 + reachBob);
    ctx.stroke();

    // Pale wet hand fingers
    ctx.fillStyle = fallen.kind === 'officer' ? '#1e293b' : '#e2c6b3';
    ctx.beginPath();
    ctx.arc(52, 24 + reachBob, 9, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) ctx.fillRect(55, 19 + i * 4 + reachBob, 9 - i, 3);

    // Player's gloved rescue hand clasping their wrist when holding E!
    if (state.isReaching || pull > 0.05) {
      grip(ctx, 52, 26 + reachBob, .38, false, false);
    }

    // Diegetic Rescue / Crush Progress Ring right over outstretched hand
    const ringX = 52;
    const ringY = -18;
    const pulse = 0.65 + 0.35 * Math.sin(state.time * (6 + urgency * 10));
    ctx.fillStyle = 'rgba(7, 11, 20, 0.82)';
    ctx.beginPath();
    ctx.arc(ringX, ringY, 24, 0, Math.PI * 2);
    ctx.fill();

    // Outer crush danger ring (red)
    ctx.strokeStyle = `rgba(248, 113, 113, ${0.45 + 0.45 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      ringX,
      ringY,
      23,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * Math.max(0, fallen.crushTimer / fallen.maxCrushTimer),
    );
    ctx.stroke();

    // Inner E-rescue progress ring (emerald/cyan)
    if (pull > 0) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(ringX, ringY, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pull);
      ctx.stroke();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('E', ringX, ringY + 4);

    ctx.restore();
  }

  private drawComrades(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
  ): void {
    // 1. LEFT SHOULDER: 상경 박태준 (Slot #2)
    if (state.taejun.state !== 'separated') {
      const winding = state.taejun.state === 'winding_up';
      const lunged = state.taejun.state === 'lunged';
      const jitter = winding ? Math.sin(state.time * 34) * 4 : 0;
      const lungeShiftX = lunged ? w * 0.05 : winding ? -w * 0.018 : 0;
      const lungeShiftY = lunged ? -h * 0.08 : winding ? -h * 0.015 : 0;

      const tx = w * 0.06 + lungeShiftX + jitter - state.gripLeftAnim * 10;
      const ty = h * 0.62 + lungeShiftY;

      // Red rage aura when Taejun winds up to strike!
      if (winding) {
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 12);
        const rg = ctx.createRadialGradient(tx + 40, ty, 10, tx + 40, ty, w * 0.24);
        rg.addColorStop(0, `rgba(239, 68, 68, ${0.42 + pulse * 0.25})`);
        rg.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, h * 0.2, w * 0.35, h * 0.8);
      }

      ctx.save();
      ctx.translate(tx, ty);

      // Taejun's polycarbonate shield on your left
      ctx.save();
      ctx.rotate(winding ? -0.18 : lunged ? 0.22 : 0.04);
      ctx.fillStyle = 'rgba(148, 195, 230, 0.17)';
      ctx.strokeStyle = winding ? 'rgba(248, 113, 113, 0.7)' : 'rgba(186, 220, 245, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-30, -h * 0.22, w * 0.15, h * 0.48, 10);
      ctx.fill();
      ctx.stroke();

      // Top stencil header on Taejun's shield
      ctx.fillStyle = '#111c2e';
      ctx.fillRect(-28, -h * 0.2, w * 0.145, 26);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.75)';
      ctx.font = '700 12px sans-serif';
      ctx.fillText('기동 3-2', 6, -h * 0.2 + 17);
      ctx.restore();

      const k = Math.min(w / 1240, h / 740);
      ctx.scale(k, k);
      officer(ctx, true, winding);
      ctx.restore();
      if (state.gripLeftAnim > .04) {
        grip(ctx, tx + k * 45 + (1 - state.gripLeftAnim) * 146, ty + 50, k, true, true);
      }
    }

    // 2. RIGHT SHOULDER: 이경 김민수 (Slot #4)
    if (state.minsu.state !== 'separated') {
      const buckling = state.minsu.state === 'buckling';
      const shiverX = buckling
        ? Math.sin(state.time * 42) * 5.5
        : Math.sin(state.time * 9) * 1.1;
      const dragX = buckling ? w * 0.025 : 0;
      const dragY = buckling ? h * 0.035 : 0;

      const mx = w * 0.94 + dragX + shiverX - state.gripRightAnim * 12;
      const my = h * 0.65 + dragY;

      // Amber/cyan panic glow when Minsu is buckling!
      if (buckling) {
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 13);
        const bg = ctx.createRadialGradient(mx - 40, my, 10, mx - 40, my, w * 0.24);
        bg.addColorStop(0, `rgba(251, 191, 36, ${0.38 + pulse * 0.25})`);
        bg.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(w * 0.65, h * 0.2, w * 0.35, h * 0.8);
      }

      ctx.save();
      ctx.translate(mx, my);

      // Minsu's trembling polycarbonate shield
      ctx.save();
      ctx.rotate(buckling ? 0.24 : -0.05);
      ctx.fillStyle = 'rgba(148, 195, 230, 0.16)';
      ctx.strokeStyle = buckling ? 'rgba(251, 191, 36, 0.75)' : 'rgba(186, 220, 245, 0.38)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-w * 0.15 + 30, -h * 0.2, w * 0.15, h * 0.46, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#111c2e';
      ctx.fillRect(-w * 0.15 + 32, -h * 0.18, w * 0.145, 24);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.font = '700 11px sans-serif';
      ctx.fillText('기동 3-2', -w * 0.11, -h * 0.18 + 16);
      ctx.restore();

      const k = Math.min(w / 1240, h / 740);
      ctx.scale(k, k);
      officer(ctx, false, buckling);
      ctx.restore();
      if (state.gripRightAnim > .04) {
        grip(ctx, mx - k * 45 - (1 - state.gripRightAnim) * 146, my + 50, k, false, true);
      }
    }
  }

  private drawRiotShield(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
  ): void {
    const atRest = state.phase === "title";
    const sx = atRest ? .76 : state.shieldX;
    const sy = atRest ? -1.48 : state.shieldY;
    const braceScale = state.isBracing ? 1.045 : 1.0;

    const cx = w * 0.5 + sx * w * 0.14;
    const cy = h * 0.57 - sy * h * 0.19 + (state.isBracing ? h * 0.015 : 0);
    const halfW = w * 0.255 * braceScale;
    const halfH = h * 0.37 * braceScale;

    // Perspective trapezoid distortion when tilting shield left/right/up/down!
    const leftScale = 1 - sx * 0.14;
    const rightScale = 1 + sx * 0.14;
    const topPinch = 1 - sy * 0.07;

    const tl = { x: cx - halfW * topPinch, y: cy - halfH * leftScale };
    const tr = { x: cx + halfW * topPinch, y: cy - halfH * rightScale };
    const br = { x: cx + halfW, y: cy + halfH * rightScale };
    const bl = { x: cx - halfW, y: cy + halfH * leftScale };

    ctx.save();

    // Define polycarbonate shield path
    const shield = new Path2D();
    shield.moveTo(tl.x, tl.y);
    shield.quadraticCurveTo(cx, Math.min(tl.y, tr.y) - 16, tr.x, tr.y);
    shield.lineTo(br.x, br.y);
    shield.quadraticCurveTo(cx, Math.max(bl.y, br.y) + 12, bl.x, bl.y);
    shield.closePath();

    // Translucent polycarbonate fill
    const polyGrad = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
    polyGrad.addColorStop(0, 'rgba(186, 225, 252, 0.16)');
    polyGrad.addColorStop(0.45, 'rgba(125, 175, 215, 0.035)');
    polyGrad.addColorStop(1, 'rgba(165, 210, 240, 0.18)');
    ctx.fillStyle = polyGrad;
    ctx.fill(shield);

    // Clip interior details (specular glare, stencil band, scratches, ripples) to shield quad
    ctx.save();
    ctx.clip(shield);

    // Dynamic diagonal streetlamp reflection shifting as you angle the shield!
    const glareX = cx - sx * w * 0.24;
    const glareGrad = ctx.createLinearGradient(
      glareX - 95,
      cy - halfH,
      glareX + 95,
      cy + halfH,
    );
    glareGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    glareGrad.addColorStop(0.45, 'rgba(224, 242, 254, 0.045)');
    glareGrad.addColorStop(0.52, 'rgba(255, 235, 195, 0.07)');
    glareGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glareGrad;
    ctx.fillRect(cx - halfW * 1.4, cy - halfH * 1.4, halfW * 2.8, halfH * 2.8);

    // Top metal reinforcement band & Korean stencil "기동 3-2"
    const bandH = 34;
    ctx.fillStyle = 'rgba(13, 22, 38, 0.92)';
    ctx.beginPath();
    ctx.moveTo(tl.x - 10, tl.y - 20);
    ctx.lineTo(tr.x + 10, tr.y - 20);
    ctx.lineTo(tr.x + 10, tr.y + bandH);
    ctx.lineTo(tl.x - 10, tl.y + bandH);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 197, 253, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tl.x - 10, tl.y + bandH);
    ctx.lineTo(tr.x + 10, tr.y + bandH);
    ctx.stroke();

    // Stenciled "기동 3-2"
    ctx.save();
    const headerAngle = Math.atan2(tr.y - tl.y, tr.x - tl.x);
    ctx.translate((tl.x + tr.x) * 0.5, (tl.y + tr.y) * 0.5 + 19);
    ctx.rotate(headerAngle);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.font = '800 20px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('기동  3 - 2', 0, 0);
    for (const side of [-1, 1]) {
      rivet(ctx, side * halfW * topPinch * .92, -5);
      rivet(ctx, side * halfW * topPinch * .7, -9);
      ctx.fillStyle = '#365164';
      ctx.fillRect(side * halfW * .43 - halfW * .12, -10, halfW * .24, 1.3);
    }
    ctx.restore();

    // Inner forearm shock-pad bar & gloved hands gripping handles
    const barY = cy + halfH * (atRest ? -.14 : .36);
    const size = Math.min(w / 1230, h / 740);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * halfW * .63, barY);
      ctx.scale(size, size);
      ctx.rotate(headerAngle);
      ctx.fillStyle = '#091720d9';
      ctx.beginPath();
      ctx.roundRect(-31, -81, 62, 162, 8);
      ctx.fill();
      for (const edge of [-1, 1]) {
        rivet(ctx, 15, edge * 67);
        rivet(ctx, -15, edge * 67);
      }
      ctx.fillStyle = '#132f3e';
      ctx.fillRect(-12, -60, 24, 120);
      ctx.fillStyle = '#284150';
      ctx.fillRect(-10, -60, 3, 120);
      ctx.restore();
    }

    // Persistent scratches & stress cracks accumulated from impacts!
    for (const sc of state.scratches) {
      const px = cx + sc.x * halfW * 0.85;
      const py = cy + sc.y * halfH * 0.82;
      const len = sc.length * halfW * 0.55;
      const dx = Math.cos(sc.angle) * len * 0.5;
      const dy = Math.sin(sc.angle) * len * 0.5;

      ctx.strokeStyle = `rgba(226, 240, 255, ${0.22 + sc.severity * 0.38})`;
      ctx.lineWidth = 1 + sc.severity * 1.4;
      ctx.beginPath();
      ctx.moveTo(px - dx, py - dy);
      ctx.lineTo(px + dx, py + dy);
      if (sc.severity > 0.7) {
        // Branching polycarbonate stress crack
        ctx.moveTo(px, py);
        ctx.lineTo(px + dy * 0.45, py - dx * 0.45);
      }
      ctx.stroke();
    }

    // Impact shockwave ripples
    for (const rp of this.ripples) {
      const rx = cx + rp.x * halfW;
      const ry = cy + rp.y * halfH;
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, rp.life / rp.maxLife);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(rx, ry, rp.radius * halfW, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // end shield clip

    // Refractive acrylic outer bevel border (glows cyan/gold when bracing!)
    ctx.strokeStyle =
      state.isBracing && state.braceJustTimer > 0
        ? 'rgba(250, 204, 21, 0.92)'
        : state.isBracing
          ? 'rgba(103, 232, 249, 0.78)'
          : 'rgba(195, 230, 255, 0.46)';
    ctx.lineWidth = state.isBracing ? 4 : 2.8;
    ctx.stroke(shield);
    ctx.restore();
    if (state.gripLeftAnim < .04 || state.taejun.state === 'separated') {
      grip(ctx, cx - halfW * .63, barY, size, true, false);
    }
    if (state.wipeTimer <= 0 && !state.isReaching && (state.gripRightAnim < .04 || state.minsu.state === 'separated')) {
      grip(ctx, cx + halfW * .63, barY, size, false, false);
    }
  }

  private drawRetinalEffects(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
  ): void {
    // Persistent floating retinal afterimages from unshielded press flashes
    for (const spot of state.afterimages) {
      const alpha = Math.max(0, (spot.life / spot.maxLife) * 0.58);
      const sx = w * 0.5 + spot.x * w * 0.42 + Math.sin(state.time * 1.9) * 14;
      const sy = h * 0.5 + spot.y * h * 0.36 + Math.cos(state.time * 1.5) * 10;
      const r = spot.radius * Math.min(w, h);

      const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
      g.addColorStop(0, `rgba(215, 255, 230, ${alpha})`);
      g.addColorStop(0.45, `rgba(168, 85, 247, ${alpha * 0.65})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Immediate white camera flash glare burst
    if (state.flashGlare > 0.01) {
      ctx.fillStyle = `rgba(255, 252, 240, ${Math.min(0.92, state.flashGlare * 0.9)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawVisorLayer(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
  ): void {
    // 1. Dynamic Condensation Fog ("김 서림") rendered on offscreen low-res buffer
    this.renderCondensationMask(state);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = .045 + .94 * (state.fog / 100);
    ctx.drawImage(this.fogCanvas, 0, 0, w, h);
    ctx.restore();

    // 2. Rain streaks & refractive droplets trickling down visor plastic
    for (const d of this.visorDrops) {
      const dx = d.x * w;
      const dy = d.y * h;

      // Subtle vertical wet trail above droplet
      const trail = ctx.createLinearGradient(dx, dy - d.size * 9, dx, dy);
      trail.addColorStop(0, 'rgba(186, 225, 255, 0)');
      trail.addColorStop(1, 'rgba(186, 225, 255, 0.22)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = d.size * 0.65;
      ctx.beginPath();
      ctx.moveTo(dx, dy - d.size * 9);
      ctx.lineTo(dx, dy);
      ctx.stroke();

      // Refractive bead
      ctx.beginPath();
      ctx.ellipse(dx, dy, d.size * .85, d.size * 1.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(1,23,36,.48)';
      ctx.fill();
      ctx.strokeStyle = '#b9e9fa7a';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(dx - d.size * .2, dy - d.size * .55, d.size * .36, d.size * .27, -.4, 0, Math.PI * 2);
      ctx.fillStyle = '#cfedffb0';
      ctx.fill();
    }

    // 3. Fine hairline scratches across the helmet visor
    ctx.strokeStyle = 'rgba(255, 235, 200, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.22);
    ctx.lineTo(w * 0.31, h * 0.29);
    ctx.moveTo(w * 0.72, h * 0.19);
    ctx.lineTo(w * 0.83, h * 0.26);
    ctx.moveTo(w * 0.61, h * 0.68);
    ctx.lineTo(w * 0.69, h * 0.72);
    ctx.stroke();

    // 4. Gloved Right Hand Wipe Animation (F)
    if (state.wipeTimer > 0) {
      const progress = 1 - state.wipeTimer / state.wipeDuration; // 0 -> 1
      const sweepAngle = -0.75 + progress * 1.55;
      const pivotX = w * 0.56;
      const pivotY = h * 1.24;
      const armLen = h * 0.88;
      const handX = pivotX + Math.sin(sweepAngle) * armLen;
      const handY = pivotY - Math.cos(sweepAngle) * armLen;

      ctx.save();
      // Wet smear highlight trailing behind glove
      ctx.strokeStyle = 'rgba(200, 235, 255, 0.18)';
      ctx.lineWidth = h * 0.38;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, armLen * 0.92, -Math.PI / 2 - 0.75, -Math.PI / 2 + sweepAngle);
      ctx.stroke();

      // Tactical gloved forearm & palm sweeping across the visor
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = w * 0.085;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pivotX + w * 0.12, h * 1.12);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      // Knuckle pad highlight on wet tactical glove
      ctx.save();
      ctx.translate(handX, handY);
      ctx.rotate(sweepAngle);
      ctx.save();
      ctx.rotate(-.89);
      ctx.fillStyle = '#152438';
      ctx.strokeStyle = '#536576';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-w * .035, -h * .143, w * .029, h * .14, 15);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      for (let finger = 0; finger < 4; finger++) {
        ctx.save();
        ctx.rotate((finger - 1.6) * .16);
        const length = h * (.18 - Math.abs(finger - 1.4) * .027);
        ctx.fillStyle = '#111f31';
        ctx.strokeStyle = '#536576';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(w * .019 * (finger - 2), -length, w * .02, length, 12);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      ctx.fillStyle = '#162032';
      ctx.strokeStyle = 'rgba(148, 180, 215, 0.35)';
      ctx.lineWidth = 2;
      ctx.translate(handX, handY);
      ctx.rotate(sweepAngle);
      ctx.beginPath();
      ctx.roundRect(-w * .047, -h * .087, w * .094, h * .168, h * .04);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0b1425';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.roundRect((i - 2) * w * .021, -h * .072, w * .019, h * .043, 7);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillRect(-w * .047, h * .046, w * .094, h * .025);
      ctx.restore();
    }

    // 5. Low-posture peripheral crimson strain vignette
    if (state.posture < 38) {
      const danger = (1 - state.posture / 38) * (0.55 + 0.25 * Math.sin(state.time * 9));
      const dg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.65);
      dg.addColorStop(0, 'rgba(220, 38, 38, 0)');
      dg.addColorStop(1, `rgba(185, 28, 28, ${danger})`);
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, w, h);
    }

    // 6. Claustrophobic Helmet Foam Brow, Side Seals & Chin Rim
    const rimGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.42,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72,
    );
    rimGrad.addColorStop(0, 'rgba(4, 7, 12, 0)');
    rimGrad.addColorStop(0.75, 'rgba(4, 7, 12, 0.38)');
    rimGrad.addColorStop(1, 'rgba(2, 4, 8, 0.94)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 0, w, h);

    // Top curved helmet visor brow shell
    ctx.fillStyle = '#05080f';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.085);
    ctx.quadraticCurveTo(w * 0.5, h * 0.025, 0, h * 0.085);
    ctx.closePath();
    ctx.fill();

    // Bottom chin-guard & visor seal
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w, h);
    ctx.lineTo(w, h * 0.92);
    ctx.quadraticCurveTo(w * 0.5, h * 0.975, 0, h * 0.92);
    ctx.closePath();
    ctx.fill();
  }

  private renderCondensationMask(state: SimState): void {
    const fctx = this.fogCtx;
    const fw = this.fogCanvas.width;
    const fh = this.fogCanvas.height;
    fctx.clearRect(0, 0, fw, fh);

    const exhaleBoost = Math.max(0, Math.sin(state.breathPhase)) * (3 + (state.respiration / 100) * 9);
    const effectiveFog = Math.min(100, state.fog + (state.wipeTimer > 0 ? 0 : exhaleBoost));
    if (effectiveFog <= 1) return;

    const fNorm = effectiveFog / 100; // 0..1

    fctx.save();
    fctx.globalCompositeOperation = 'source-over';

    // Overall milky condensation wash at high fog levels
    if (fNorm > 0.25) {
      fctx.fillStyle = `rgba(212, 224, 236, ${Math.pow((fNorm - 0.25) / 0.75, 1.25) * 0.78})`;
      fctx.fillRect(0, 0, fw, fh);
    }

    // Bottom chin breath plume expanding upward and inward with each breath!
    const plumes = [
      { x: 0.5, y: 1.04, r: 0.34 + fNorm * 0.68, a: 0.35 + fNorm * 0.58 },
      { x: 0.12, y: 0.85, r: 0.28 + fNorm * 0.58, a: 0.28 + fNorm * 0.55 },
      { x: 0.88, y: 0.85, r: 0.28 + fNorm * 0.58, a: 0.28 + fNorm * 0.55 },
      { x: 0.06, y: 0.32, r: 0.22 + fNorm * 0.52, a: 0.2 + fNorm * 0.5 },
      { x: 0.94, y: 0.32, r: 0.22 + fNorm * 0.52, a: 0.2 + fNorm * 0.5 },
      { x: 0.5, y: -0.04, r: 0.2 + fNorm * 0.46, a: 0.18 + fNorm * 0.45 },
    ];

    for (const p of plumes) {
      const px = p.x * fw;
      const py = p.y * fh;
      const pr = p.r * fw * 0.72;
      const g = fctx.createRadialGradient(px, py, pr * 0.08, px, py, pr);
      g.addColorStop(0, `rgba(226, 235, 244, ${Math.min(0.94, p.a)})`);
      g.addColorStop(0.55, `rgba(205, 218, 232, ${Math.min(0.85, p.a * 0.72)})`);
      g.addColorStop(1, 'rgba(205, 218, 232, 0)');
      fctx.fillStyle = g;
      fctx.fillRect(0, 0, fw, fh);
    }

    // Keep a tiny blurred central peephole until fog is near 95%+
    if (fNorm < 0.95) {
      fctx.globalCompositeOperation = 'destination-out';
      const holeR = fw * Math.max(0.07, 0.42 * (1 - fNorm * 0.92));
      const hg = fctx.createRadialGradient(fw * 0.5, fh * 0.46, holeR * 0.15, fw * 0.5, fh * 0.46, holeR);
      hg.addColorStop(0, `rgba(0, 0, 0, ${1 - fNorm * 0.72})`);
      hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      fctx.fillStyle = hg;
      fctx.beginPath();
      fctx.arc(fw * 0.5, fh * 0.46, holeR, 0, Math.PI * 2);
      fctx.fill();
    }

    // Carve clean wiper arc in real time when right hand sweeps across visor (F)!
    if (state.wipeTimer > 0) {
      const progress = 1 - state.wipeTimer / state.wipeDuration;
      const sweepAngle = -0.8 + progress * 1.65;
      fctx.globalCompositeOperation = 'destination-out';
      fctx.strokeStyle = 'rgba(0, 0, 0, 0.98)';
      fctx.lineWidth = fh * 0.68;
      fctx.lineCap = 'round';
      fctx.beginPath();
      fctx.arc(fw * 0.56, fh * 1.24, fh * 0.85, -Math.PI / 2 - 0.85, -Math.PI / 2 + sweepAngle);
      fctx.stroke();
    }

    fctx.restore();
  }

  private drawDiegeticCues(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    w: number,
    h: number,
  ): void {
    // The strip drains toward the impact. Teal means the shield is in position.
    const compact = w < 740 || h < 570;
    const near = state.threats.slice().sort((a, b) => a.z / a.speed - b.z / b.speed);
    for (const th of near) {
      const high = th.kind !== 'surge';
      const left = th.direction === 'left';
      const right = th.direction === 'right';
      const side = left || right;
      const canBlock = !state.isReaching && state.wipeTimer <= 0;
      const aimed = high ? state.shieldY >= .35
        : state.shieldY <= .68 && (left ? state.shieldX <= -.35
          : right ? state.shieldX >= .35 : Math.abs(state.shieldX) >= .42);
      const ready = canBlock && (aimed || (!high && state.isBracing));
      const eta = th.z / th.speed;
      const label = high ? th.kind === 'flash' ? '↑  플래시' : '↑  생수병'
        : left ? '←  왼쪽' : right ? '오른쪽  →' : '정면  Space';
      const tint = ready ? '#90f5ec' : eta <= .32 ? '#ff896d' : '#ffca72';
      const width = compact ? 132 : 164;
      const x = side ? Math.max(width / 2 + 4, w * .253) : w * .5;
      const y = high ? h * (compact ? .21 : .17) : h * .415;
      ctx.save();
      ctx.translate(right ? w - x : x, y);
      ctx.globalAlpha = Math.max(.22, 1 - Math.pow(state.fog / 100, 2.6) * .78);
      ctx.fillStyle = '#030c16ee';
      ctx.beginPath();
      ctx.roundRect(-width / 2, -19, width, 38, 4);
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.font = compact ? '700 13px sans-serif' : '800 17px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, -width / 2 + 12, 5);
      ctx.textAlign = 'right';
      ctx.font = compact ? '700 12px monospace' : '700 15px monospace';
      ctx.fillText(eta.toFixed(1) + '초', width / 2 - 10, 5);
      ctx.fillRect(-width / 2 + 1, 15, (width - 2) * th.z, 3);
      ctx.restore();
    }

    // Squad Leader Whistle Rhythm Indicator (Top-Center)
    if (state.whistle.phase !== 'idle') {
      const wx = w * 0.5;
      const wy = h * .295;
      const isWindow = state.whistle.phase === 'window';

      ctx.save();
      ctx.fillStyle = 'rgba(8, 13, 24, 0.94)';
      ctx.strokeStyle = isWindow ? '#22d3ee' : '#fbbf24';
      ctx.lineWidth = isWindow ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(wx - 155, wy - 28, 310, 56, 28);
      ctx.fill();
      ctx.stroke();

      // Shrinking rhythm ring on left side of badge
      const ringX = wx - 115;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ringX, wy, 14, 0, Math.PI * 2);
      ctx.stroke();

      if (!isWindow) {
        const p = state.whistle.timer / state.whistle.maxTimer; // 1 -> 0
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ringX, wy, 14 + p * 14, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(ringX, wy, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isWindow ? '#67e8f9' : '#fde68a';
      ctx.font = '800 15px "Pretendard", "Apple SD Gothic Neo", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        isWindow ? '지금 S · 한 걸음 뒤로' : '두 번째 호루라기를 기다리세요',
        wx - 88,
        wy + 5,
      );
      ctx.restore();
    }
  }
}
