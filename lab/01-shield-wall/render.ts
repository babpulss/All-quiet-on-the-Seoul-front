import { glow, path } from './art';
import { drawStreet, station } from './street';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BERSERK_WARNING_DURATION,
  GATE_SNATCH_RANGE,
  JUST_BRACE_WINDOW,
  MISSIONS,
  SLOT_SPACING,
  isAbsent,
  nearestCall,
  getSlotWorldPos,
} from './sim';
import type { CrowdAgent, FieldState, GameState, Officer } from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function heatColor(heat: number): string {
  if (heat < 0.35) return 'rgba(56, 189, 248, 0.16)';
  if (heat < 0.7) return 'rgba(245, 158, 11, 0.32)';
  return 'rgba(239, 68, 68, 0.48)';
}

const CROWD_JACKETS = [
  '#815643',
  '#4a7391',
  '#86705b',
  '#476773',
  '#9f7a41',
  '#836178',
  '#71686b',
  '#43507b',
  '#93744c',
  '#7a8584',
];

function label(g: CanvasRenderingContext2D, x: number, y: number, text: string, tone: string) {
  g.save();
  g.font = '800 14px "Apple SD Gothic Neo",sans-serif';
  g.textAlign = 'center';
  const w = g.measureText(text).width + 21;
  g.fillStyle = '#081720f5';
  g.strokeStyle = tone;
  g.lineWidth = 1.2;
  g.beginPath();
  g.roundRect(x - w / 2, y - 14, w, 27, 5);
  g.fill();
  g.stroke();
  g.fillStyle = tone;
  g.fillText(text, x, y + 4);
  g.restore();
}

/** Render Phase B: 60fps Close-Up Street Tactics */
export function renderFieldCanvas(
  canvas: HTMLCanvasElement,
  state: GameState,
  aimX: number,
  aimY: number,
  photo = false,
): void {
  const field = state.field;
  if (!field) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.floor(ARENA_WIDTH * dpr) || canvas.height !== Math.floor(ARENA_HEIGHT * dpr)) {
    canvas.width = Math.floor(ARENA_WIDTH * dpr);
    canvas.height = Math.floor(ARENA_HEIGHT * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const def = MISSIONS[field.missionIndex];
  const t = field.elapsed;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Screen shake on unbraced surge or berserk impact
  if (field.screenShake > 0.2) {
    const sx = Math.sin(t * 57) * field.screenShake * 0.65;
    const sy = Math.cos(t * 49) * field.screenShake * 0.65;
    ctx.translate(sx, sy);
  }

  drawStreet(ctx, field.missionIndex, t);
  renderMissionLandmarks(ctx, field, t);

  // 3. Surge Wave (파도 충격) sweeping compression visual & Just Deflect timing cue
  if (!photo && field.surgeTelegraphTimer > 0) {
    const isJustWindow = field.surgeTelegraphTimer <= JUST_BRACE_WINDOW;
    const waveY = field.surgeActiveWaveY;
    const waveGrad = ctx.createLinearGradient(0, waveY - 35, 0, waveY + 18);
    waveGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    waveGrad.addColorStop(0.7, isJustWindow ? 'rgba(34, 211, 238, 0.35)' : 'rgba(251, 191, 36, 0.25)');
    waveGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = waveGrad;
    ctx.fillRect(92, waveY - 35, ARENA_WIDTH - 184, 53);

    // Timing ring around squad center
    const ratio = clamp(field.surgeTelegraphTimer / Math.max(0.1, field.surgeTelegraphTotal), 0, 1);
    ctx.strokeStyle = isJustWindow ? '#22d3ee' : '#fbbf24';
    ctx.lineWidth = isJustWindow ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(field.fx, field.fy, 86 + ratio * 75, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  }

  // 4. Sidewalk Press Photographers (취재진)
  for (const p of field.photographers) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Viewfinder cone
    ctx.fillStyle = p.flashTimer > 0 ? `rgba(255, 255, 255, ${0.45 * p.flashTimer})` : 'rgba(250, 204, 21, 0.04)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, p.flashTimer > 0 ? 340 : 145, p.aimAngle - 0.32, p.aimAngle + 0.32);
    ctx.closePath();
    ctx.fill();

    // Photographer body
    ctx.fillStyle = '#eab308'; // Yellow PRESS vest
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Camera telephoto lens
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(p.aimAngle) * 13, Math.sin(p.aimAngle) * 13);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.font = '800 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('취재', 0, -14);
    ctx.restore();
  }

  // 5. Crowd Agents with velocity lean, compression heat halo & tangential slide trails
  for (const a of field.crowd) {
    renderCrowdAgent(ctx, a, t);
  }

  if (field.missionIndex === 0) station(ctx);

  // 6. Rescue Targets (끼인 시민 / 고립 타 분대원)
  const fwdX = Math.cos(field.facing);
  const fwdY = Math.sin(field.facing);
  const gateX = field.fx + fwdX * 18;
  const gateY = field.fy + fwdY * 18;

  const closest = nearestCall(field);
  if (!photo && closest) {
    ctx.save();
    ctx.setLineDash([4, 8]);
    ctx.lineDashOffset = t * 20;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffe395a3';
    ctx.beginPath();
    ctx.moveTo(gateX, gateY);
    ctx.lineTo(closest.x, closest.y);
    ctx.stroke();
    ctx.restore();
  }
  for (const target of field.targets) {
    if (target.state === 'rescued' || target.state === 'waiting') continue;
    if (photo) {
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.rotate(field.facing + Math.PI / 2);
      ctx.fillStyle = target.kind === 'civilian' ? '#ffac53' : '#429fa2';
      ctx.beginPath();
      ctx.roundRect(-12, -8, 24, 16, 6);
      ctx.fill();
      ctx.fillStyle = '#33232a';
      ctx.beginPath();
      ctx.arc(0, -1, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    const distToGate = Math.hypot(target.x - gateX, target.y - gateY);
    const inSnatchRange = target.state === 'trapped' && distToGate <= GATE_SNATCH_RANGE;

    ctx.save();
    ctx.translate(target.x, target.y);

    const color = inSnatchRange || target.state !== 'trapped' ? '#78ffb4' : '#ffd370';
    glow(ctx, 0, 0, 53, color + '81');
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 19 + Math.sin(target.callPhase) * 2, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#091723';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(-8, -2.5, 16, 5);
    ctx.fillRect(-2.5, -8, 5, 16);
    if (target.state === 'stabilizing') {
      const pct = 1 - target.stabilizeTimer / target.stabilizeTotal;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + pct * 2 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Squad 2×6 Phalanx & Shields!
  renderSquadPhalanx(ctx, state, field, t);

  if (!photo && closest) {
    const ready = Math.hypot(closest.x - gateX, closest.y - gateY) <= GATE_SNATCH_RANGE;
    const tone = ready ? '#8df4b9' : '#ffda7f';
    const y = closest.y + (Math.abs(closest.y - field.fy) < 54 ? -84 : -43);
    label(ctx, closest.x, y, ready ? 'Space   구조' : closest.label, tone);
    if (ready) {
      ctx.fillStyle = tone;
      ctx.fillRect(closest.x - 7, closest.y - 2.5, 14, 5);
      ctx.fillRect(closest.x - 2.5, closest.y - 7, 5, 14);
    }
  }

  // 8. Flying Projectiles (parabolic arc + shadow)
  for (const p of field.projectiles) {
    const arcHeight = Math.sin(p.progress * Math.PI) * 38;
    // Target warning ring
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.targetX, p.targetY, 13 * (1 - p.progress * 0.5), 0, Math.PI * 2);
    ctx.stroke();

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Projectile body in air
    ctx.save();
    ctx.translate(p.x, p.y - arcHeight);
    ctx.rotate(p.progress * 11);
    if (p.kind === 'bottle') {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(-3, -6, 6, 12);
    } else {
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(-7, -2.5, 14, 5);
    }
    ctx.restore();
  }

  // 9. Tactical Mouse Cursor Aim & Diagonal Angle Indicator
  if (!photo) renderTacticalReticle(ctx, field, aimX, aimY);

  // 10. Rain particles
  const rainCount = Math.floor(75 + def.rainIntensity * 105);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#b9e1ef38';
  ctx.beginPath();
  for (let i = 0; i < rainCount; i++) {
    const speed = 1 + (i % 4) * 0.25;
    const x = ((i * 569.7 + t * 120 * speed) % (ARENA_WIDTH + 50)) - 25;
    const y = ((i * i * 97.1 + t * 310 * speed) % (ARENA_HEIGHT + 50)) - 25;
    ctx.moveTo(x, y);
    ctx.lineTo(x + speed * 3, y + speed * 8);
  }
  ctx.stroke();

  // 11. Floating Tactical Callouts
  if (!photo)
    for (const c of field.callouts) {
      const alpha = clamp(c.life / c.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
      const tw = ctx.measureText(c.text).width + 14;
      ctx.beginPath();
      ctx.roundRect(c.x - tw / 2, c.y - 12, tw, 19, 4);
      ctx.fill();
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y + 1.5);
      ctx.restore();
    }

  if (!photo && field.surgeTelegraphTimer > 0) {
    const moment = field.surgeTelegraphTimer <= JUST_BRACE_WINDOW;
    const message = field.isBracing
      ? '버티는 중'
      : moment
        ? '지금  Shift'
        : '인파 쇄도  ' + field.surgeTelegraphTimer.toFixed(1) + '초';
    label(
      ctx,
      field.fx,
      field.fy < 288 ? field.fy + 108 : field.fy - 108,
      message,
      moment ? '#6ae9ff' : '#feca7b',
    );
  }

  // 12. Press camera flash screen-edge flash
  if (field.pressFlashTimer > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.32 * field.pressFlashTimer})`;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  }

  ctx.restore();
}

function renderMissionLandmarks(ctx: CanvasRenderingContext2D, field: FieldState, t: number): void {
  if (field.missionIndex === 0) return;
  const evacuation = field.missionIndex === 1;
  const ready = evacuation && field.rescuedCount === field.totalTargets;
  const zone = evacuation ? field.busZoneY : 548;
  const tone = ready ? '#8df2c1' : evacuation ? '#afc2cb' : '#f3be64';
  ctx.save();
  ctx.fillStyle = tone + '1e';
  ctx.fillRect(95, zone, 770, 620 - zone);
  ctx.strokeStyle = tone;
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(95, zone);
  ctx.lineTo(865, zone);
  ctx.stroke();
  ctx.setLineDash([]);
  const caption = evacuation
    ? ready
      ? 'S  승차선까지 뒷걸음'
      : '버스 승차선'
    : '방어선 · 교대까지 ' +
      Math.max(0, Math.ceil(MISSIONS[field.missionIndex].holdDurationSec - field.elapsed)) +
      '초';
  label(ctx, 480, zone + 18, caption, tone);
  const buses = evacuation ? [480] : [274, 686];
  const y = evacuation ? 561 : 583;
  for (const x of buses) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#061521';
    ctx.beginPath();
    ctx.roundRect(-196, -3, 392, 82, 11);
    ctx.fill();
    ctx.fillStyle = '#375264';
    ctx.beginPath();
    ctx.roundRect(-193, 0, 386, 77, 10);
    ctx.fill();
    ctx.fillStyle = '#9fb9bd';
    ctx.fillRect(-184, 2, 365, 2);
    ctx.fillStyle = '#84d4bf';
    ctx.fillRect(-190, 8, 379, 3);
    for (let j = 0; j < 8; j++) {
      const sx = -183 + j * 41;
      ctx.fillStyle = '#102031';
      ctx.fillRect(sx, 15, 38, 11);
      ctx.fillStyle = '#567880';
      ctx.fillRect(sx + 1, 16, 34, 3);
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = '#829a9b80';
        ctx.fillRect(sx + 3 + k * 4, 16, 1, 9);
      }
    }
    ctx.fillStyle = '#88a1aa';
    ctx.fillRect(-186, 29, 368, 42);
    ctx.fillStyle = '#2a4148';
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('경    찰', 0, 51);
    for (const dx of [-119, 81]) {
      ctx.fillStyle = '#364e5a';
      ctx.fillRect(dx, 35, 38, 29);
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = '#64838a';
        ctx.fillRect(dx + 3, 37 + k * 4, 32, 2);
      }
    }
    ctx.fillStyle = '#071e30';
    ctx.fillRect(151, 15, 28, 48);
    const left = Math.sin(t * 3.3) > 0 ? '#ff745b' : '#ff745b88';
    const right = Math.sin(t * 3.3) <= 0 ? '#69b2ff' : '#69b2ff88';
    for (const [dx, tint] of [
      [153, left],
      [166, right],
    ] as const) {
      ctx.fillStyle = tint;
      ctx.fillRect(dx, 18, 11, 9);
      glow(ctx, dx + 5, 23, 40, tint.length === 7 ? tint + '77' : tint.slice(0, 7) + '24');
    }
    ctx.restore();
  }
  ctx.restore();
}

function renderCrowdAgent(ctx: CanvasRenderingContext2D, a: CrowdAgent, t: number): void {
  // Compression heat halo
  if (a.heat > 0.22) {
    ctx.fillStyle = heatColor(a.heat);
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.radius + 7 + a.heat * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tangential deflection slipstream streak!
  if (a.slidingTimer > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x - a.vx * 0.16, a.y - a.vy * 0.16);
    ctx.stroke();
  }

  const step = Math.sin(9 * t + a.id) * 3;
  const jacket = CROWD_JACKETS[a.id % CROWD_JACKETS.length];
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.fillStyle = '#061018b5';
  ctx.beginPath();
  ctx.ellipse(2, 5, 11, 10, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.rotate(Math.atan2(a.vy, a.vx));
  ctx.fillStyle = '#071624';
  ctx.fillRect(-5 + step, -5, 15, 4);
  ctx.fillRect(-5 - step, 1, 15, 4);
  ctx.fillStyle = jacket;
  ctx.strokeStyle = '#091a25';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-6, -10, 13, 20, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-3, -10, 8 - step, 4);
  ctx.fillRect(-3, 6, 8 + step, 4);
  ctx.fillStyle = '#e4ae84';
  ctx.fillRect(5 - step, -9, 3, 3);
  ctx.fillRect(5 + step, 6, 3, 3);
  ctx.fillStyle = a.heat > 0.7 ? '#ffb298' : '#dba779';
  ctx.beginPath();
  ctx.arc(3, 0, 5.5, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = a.id % 5 === 0 ? '#6d5546' : '#15212c';
  ctx.beginPath();
  ctx.arc(0, 0, 5.8, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#bcdde864';
  ctx.fillRect(-3, 2, 5, 1.5);
  ctx.fillRect(-4, -10, 5, 1.5);
  if (a.id % 6 === 0) {
    ctx.fillStyle = '#dacbae';
    ctx.fillRect(7, -10, 7, 20);
    ctx.fillStyle = '#b04843';
    ctx.fillRect(8, -8, 2, 12);
    ctx.fillStyle = '#624b40';
    ctx.fillRect(11, -7, 1, 14);
  } else if (a.id % 7 === 1) {
    ctx.rotate(t * 0.09 + a.id);
    const color = a.id % 2 === 0 ? '#635067' : a.id % 3 ? '#4b5b74' : '#6c4941';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      path(ctx, i % 2 === 0 ? color : '#425366', 0, 0, 13, -5.4, 13, 5.4);
    }
    ctx.fillStyle = '#c4c8bd';
    ctx.fillRect(-1, -1, 2, 2);
  }
  ctx.restore();
}

function renderSquadPhalanx(ctx: CanvasRenderingContext2D, state: GameState, field: FieldState, t: number): void {
  const fwdX = Math.cos(field.facing);
  const fwdY = Math.sin(field.facing);
  const rightX = -Math.sin(field.facing);
  const rightY = Math.cos(field.facing);
  const gateOpen = field.gateOpenTimer > 0;

  ctx.save();
  ctx.translate(field.fx, field.fy);
  ctx.rotate(field.facing + Math.PI / 2);
  ctx.fillStyle = '#04111dbf';
  ctx.beginPath();
  ctx.roundRect(-82, -19, 164, 56, 9);
  ctx.fill();
  ctx.fillStyle = '#29836648';
  ctx.fillRect(-73, -13, 146, 37);
  ctx.restore();
  // Restrain whistle expanding command ring
  if (field.restrainRingTimer > 0) {
    const p = 1 - field.restrainRingTimer / 0.55;
    ctx.strokeStyle = `rgba(250, 204, 21, ${1 - p})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(field.fx, field.fy, 24 + p * 95, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Just Deflect cyan shockwave across shield wall!
  if (field.justDeflectFlash > 0) {
    ctx.save();
    ctx.translate(field.fx + fwdX * 22, field.fy + fwdY * 22);
    ctx.rotate(field.facing + Math.PI / 2);
    ctx.strokeStyle = `rgba(34, 211, 238, ${field.justDeflectFlash * 1.2})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-88, -10, 176, 20, 8);
    ctx.stroke();
    ctx.restore();
  }

  // Diagonal Deflection flow arrows along front of shield wall when angled 18°..65°!
  if (field.currentWallAngleDeg >= 18 && field.currentWallAngleDeg <= 68) {
    const flowX = Math.cos(field.crowdFlowAngle);
    const flowY = Math.sin(field.crowdFlowAngle);
    const slideSign = Math.sign(flowX * rightX + flowY * rightY) || 1;

    ctx.save();
    ctx.translate(field.fx + fwdX * 30, field.fy + fwdY * 30);
    ctx.rotate(field.facing + Math.PI / 2);
    ctx.strokeStyle = field.isDiagonalDeflecting ? 'rgba(34, 211, 238, 0.85)' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;

    const shift = ((t * 75) % 36) * slideSign;
    for (let k = -60; k <= 60; k += 36) {
      const ax = clamp(k + shift, -76, 76);
      ctx.beginPath();
      ctx.moveTo(ax - 9 * slideSign, 0);
      ctx.lineTo(ax + 9 * slideSign, 0);
      ctx.lineTo(ax + 4 * slideSign, -4);
      ctx.moveTo(ax + 9 * slideSign, 0);
      ctx.lineTo(ax + 4 * slideSign, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Shield Gate corridor highlight when Space opens center col 2 & 3
  if (gateOpen) {
    ctx.save();
    ctx.translate(field.fx, field.fy);
    ctx.rotate(field.facing + Math.PI / 2);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
    ctx.fillRect(-18, -36, 36, 48);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-18, -36, 36, 48);
    ctx.restore();
  }

  // Draw Rear Row (row = 1) first, then Front Row (row = 0)
  for (let r = 1 as 0 | 1; r >= 0; r = (r - 1) as 0 | 1) {
    for (let c = 0; c < 6; c++) {
      const officer = state.formation[r][c];
      if (isAbsent(officer)) continue;
      const pos = getSlotWorldPos(field, state.formation, r, c);
      renderOfficerOnField(ctx, field, officer, r, c, pos, gateOpen, t);
    }
  }
}

function renderOfficerOnField(
  ctx: CanvasRenderingContext2D,
  field: FieldState,
  officer: Officer,
  row: 0 | 1,
  col: number,
  pos: { x: number; y: number },
  gateOpen: boolean,
  t: number,
): void {
  ctx.save();
  let jitterX = 0;
  let jitterY = 0;
  if (officer.status === 'panic') {
    jitterX = Math.sin(t * 46 + col) * 2.4;
    jitterY = Math.cos(t * 42 + col) * 2.4;
  } else if (officer.berserkWarning) {
    jitterX = Math.sin(t * 55 + col) * 1.8;
  }

  ctx.translate(pos.x + jitterX, pos.y + jitterY);
  ctx.rotate(field.facing);

  // Berserk Warning 1.6s Red Telegraph Ring!
  if (officer.berserkWarning) {
    const pct = clamp(officer.berserkWarningTimer / BERSERK_WARNING_DURATION, 0, 1);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.26)';
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();
  }

  // Panic gap hazard marker in front row
  if (row === 0 && officer.status === 'panic') {
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(10, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Rear row bracing arms placed onto front officer's back
  if (row === 1 && field.isBracing && officer.status === 'ok') {
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, -6);
    ctx.lineTo(14, -4);
    ctx.moveTo(4, 6);
    ctx.lineTo(14, 4);
    ctx.stroke();
  }

  // Riot uniform shoulders (기동복)
  ctx.fillStyle =
    officer.hitFlash > 0.2
      ? '#93c5fd'
      : officer.status === 'berserk'
        ? '#991b1b'
        : row === 0
          ? '#236b71'
          : '#214956';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#79cdc9';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#a3eba8';
  ctx.fillRect(-5, -10, 4, 20);
  // Role armband / gear indicator
  if (officer.role === '구호조') {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-5, -9, 5, 5);
  } else if (officer.role === '채증조') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-5, 4, 5, 5);
  } else if (officer.rank === '수경') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(-5, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helmet & visor
  ctx.fillStyle = row === 0 ? '#0f172a' : '#1e293b';
  ctx.beginPath();
  ctx.arc(1, 0, 7.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#98d9da';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#447081';
  ctx.fillRect(-3, 2, 4, 2);
  // Visor sheen
  ctx.strokeStyle =
    officer.berserkWarning || officer.status === 'berserk'
      ? '#f87171'
      : officer.status === 'panic'
        ? '#60a5fa'
        : '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(1.5, 0, 6.8, -0.75, 0.75);
  ctx.stroke();

  // Front Row Polycarbonate Shield!
  if (row === 0 && officer.status !== 'panic' && officer.status !== 'injured') {
    const shieldTilt = gateOpen ? (col <= 2 ? -0.18 : 0.18) : 0;
    ctx.save();
    ctx.translate(9.5, 0);
    ctx.rotate(shieldTilt);

    const shW = SLOT_SPACING - 1.5;
    const isJust = field.justDeflectFlash > 0;

    // Polycarbonate translucent body
    ctx.fillStyle = isJust
      ? 'rgba(34, 211, 238, 0.85)'
      : field.isBracing
        ? 'rgba(56, 189, 248, 0.62)'
        : officer.berserkWarning
          ? 'rgba(239, 68, 68, 0.7)'
          : '#327577';
    ctx.strokeStyle = isJust
      ? '#67e8f9'
      : field.isBracing
        ? '#38bdf8'
        : officer.shieldHp < 30
          ? '#f87171'
          : '#c6ffe3';
    ctx.lineWidth = field.isBracing ? 2.4 : 1.6;

    ctx.beginPath();
    ctx.roundRect(-2.5, -shW / 2, 7.5, shW, 2);
    ctx.fill();
    ctx.stroke();

    // Spiderweb cracks when shieldHp is damaged
    if (officer.shieldHp < 65) {
      ctx.strokeStyle = officer.shieldHp < 30 ? '#fecaca' : 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(2, 2);
      ctx.lineTo(-1, 7);
      if (officer.shieldHp < 35) {
        ctx.moveTo(2, 2);
        ctx.lineTo(2.5, -8);
        ctx.moveTo(0, 0);
        ctx.lineTo(-2, -6);
      }
      ctx.stroke();
    }

    ctx.restore();
  } else if (row === 0 && officer.status === 'panic') {
    // Dropped shield lying angled beside panicked rookie
    ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
    ctx.fillRect(-4, 9, 14, 3);
  }

  if (officer.berserkWarning) {
    ctx.save();
    ctx.translate(6, 9);
    ctx.rotate(-0.85 + Math.sin(t * 13) * 0.09);
    ctx.fillStyle = '#090f18';
    ctx.fillRect(-2, -2, 17, 4);
    ctx.fillStyle = '#ffb393';
    ctx.fillRect(3, -2, 12, 1);
    ctx.fillStyle = '#32445c';
    ctx.fillRect(-2, -3, 5, 6);
    ctx.restore();
  }

  // Column number tag on rear helmets for quick 1..6 swap readability
  if (row === 1) {
    ctx.rotate(-field.facing);
    ctx.fillStyle = field.lastSwappedCol === col && field.swapAnimTimer > 0 ? '#38bdf8' : '#d5ffe5';
    ctx.font = '700 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${col + 1}`, 0, 3);
  }

  ctx.restore();

  // World-aligned urgent action prompt above endangered front officer
  if (officer.berserkWarning) {
    ctx.fillStyle = '#fecaca';
    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[E] ${officer.name} 제지!`, pos.x, pos.y - 24);
  } else if (row === 0 && officer.status === 'panic') {
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[E] 진정 / [${col + 1}] 교대`, pos.x, pos.y - 22);
  }
}

function renderTacticalReticle(
  ctx: CanvasRenderingContext2D,
  field: FieldState,
  aimX: number,
  aimY: number,
): void {
  const angle = Math.round(field.currentWallAngleDeg);
  const optimal = angle >= 20 && angle <= 55;

  // Faint aim line from formation center toward cursor
  ctx.strokeStyle = optimal ? 'rgba(34, 211, 238, 0.22)' : 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(field.fx, field.fy);
  ctx.lineTo(aimX, aimY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cursor tactical bracket
  ctx.strokeStyle = optimal ? '#22d3ee' : '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(aimX, aimY, 9, 0, Math.PI * 2);
  ctx.stroke();

  // The side readout still shows the angle when the cursor crosses a rescue prompt.
  const nearSignal = field.targets.some(
    (t) => t.state === 'trapped' && Math.abs(t.x - aimX) < 92 && aimY > t.y - 125 && aimY < t.y + 18,
  );
  if (nearSignal || aimY < 0 || aimY > ARENA_HEIGHT) return;
  const caption = optimal ? '사선 ' + angle + '°' : angle < 20 ? '정면 ' + angle + '°' : '측면 ' + angle + '°';
  const x = clamp(aimX, 45, ARENA_WIDTH - 45),
    y = aimY > ARENA_HEIGHT - 35 ? aimY - 22 : aimY + 23;
  ctx.fillStyle = '#0a1822df';
  ctx.fillRect(x - 33, y - 10, 66, 20);
  ctx.fillStyle = optimal ? '#8cf8c2' : '#d7e4e6';
  ctx.font = '700 12px "Apple SD Gothic Neo",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(caption, x, y + 4);
}
