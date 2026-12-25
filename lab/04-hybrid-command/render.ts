import { officer, pedestrian, subject } from './people';
import { exitTop, exitBottom, lineDirection, lineHeight, streetEdges } from './street';
import { clamp, getAverageSquadStamina, incidentSeconds } from './sim';
import {
  BUS_LABELS,
  BusPosition,
  DOCTRINE_LABELS,
  GameState,
  MicroWorld,
  SECTOR_ORDER,
  SectorId,
  SectorState,
} from './types';

export const VIRTUAL_W = 900;
export const VIRTUAL_H = 560;

export interface MacroHitTarget {
  kind: 'sector_deploy' | 'bus_slot';
  sectorId?: SectorId;
  busPos?: BusPosition;
}

const SECTOR_BOXES: Record<SectorId, { x: number; y: number; w: number; h: number }> = {
  west: { x: 42, y: 154, w: 242, h: 270 },
  center: { x: 329, y: 154, w: 242, h: 270 },
  east: { x: 616, y: 154, w: 242, h: 270 },
};

const BUS_COORDS: Record<BusPosition, { x: number; y: number }> = {
  west_center: { x: 306, y: 286 },
  center_east: { x: 594, y: 286 },
  rear_open: { x: 450, y: 492 },
};

export function hitTestMacroCanvas(
  vx: number,
  vy: number,
  state: GameState,
): MacroHitTarget | null {
  if (state.mode !== 'macro') return null;

  // Check bus slots first
  for (const pos of ['west_center', 'center_east', 'rear_open'] as BusPosition[]) {
    const c = BUS_COORDS[pos];
    if (Math.abs(vx - c.x) <= 34 && Math.abs(vy - c.y) <= 24) {
      return { kind: 'bus_slot', busPos: pos };
    }
  }

  // Include the complete sector title and lower deployment strip.
  for (const id of SECTOR_ORDER) {
    const b = SECTOR_BOXES[id];
    if (vx >= b.x && vx <= b.x + b.w && vy >= b.y && vy <= b.y + b.h) {
      return { kind: 'sector_deploy', sectorId: id };
    }
  }
  return null;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function renderGameCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  state: GameState,
): void {
  ctx.save();
  const scaleX = canvasWidth / VIRTUAL_W;
  const scaleY = canvasHeight / VIRTUAL_H;
  ctx.scale(scaleX, scaleY);
  ctx.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);

  const tp = easeInOutCubic(clamp(state.transitionProgress, 0, 1));

  if (tp <= 0.001) {
    renderMacroDesk(ctx, state);
  } else if (tp >= 0.999 && state.micro) {
    renderMicroStreet(ctx, state, state.micro);
  } else {
    // Seamless Macro-Desk <-> Street Asphalt Zoom Morph!
    const focusSector = state.activeMicroSector ?? state.lastMicroSector;
    const box = SECTOR_BOXES[focusSector];
    const cx = box.x + box.w * 0.5;
    const cy = box.y + box.h * 0.5;

    // Draw zooming macro desk underneath
    ctx.save();
    const zoom = 1 + tp * 1.9;
    ctx.translate(VIRTUAL_W * 0.5, VIRTUAL_H * 0.5);
    ctx.scale(zoom, zoom);
    ctx.translate(-(VIRTUAL_W * 0.5 * (1 - tp) + cx * tp), -(VIRTUAL_H * 0.5 * (1 - tp) + cy * tp));
    ctx.globalAlpha = 1 - tp * 0.85;
    renderMacroDesk(ctx, state);
    ctx.restore();

    // Cross-fade into live street asphalt
    if (state.micro) {
      ctx.save();
      ctx.globalAlpha = tp;
      const microScale = 0.86 + 0.14 * tp;
      ctx.translate(VIRTUAL_W * 0.5, VIRTUAL_H * 0.5);
      ctx.scale(microScale, microScale);
      ctx.translate(-VIRTUAL_W * 0.5, -VIRTUAL_H * 0.5);
      renderMicroStreet(ctx, state, state.micro);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderRainStreaks(
  ctx: CanvasRenderingContext2D,
  t: number,
  count: number,
  alpha: number,
  maxY = VIRTUAL_H,
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(186, 230, 253, ${alpha})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const seed = (i * 97.31) % 1;
    const speed = 260 + (i % 5) * 45;
    const x = ((seed * VIRTUAL_W + t * 52 + i * 37) % (VIRTUAL_W + 60)) - 30;
    const y = ((i * 73 + t * speed) % (maxY + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
  }
  ctx.stroke();
  ctx.restore();
}

const desktopFont = '"Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const chalk = '#c8e6ed';
const blue = '#86d8ff';
const green = '#72f1c3';
const amber = '#ffc260';
const coral = '#ff8376';

function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  weight = 700,
) {
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${desktopFont}`;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

function disk(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color + 'cc');
  gradient.addColorStop(0.32, color + '65');
  gradient.addColorStop(1, color + '00');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function line(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  x2: number,
  y2: number,
  color: string,
  width = 1,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function drawWindshield(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 900, 107);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, 108);
  g.addColorStop(0, '#0a1929');
  g.addColorStop(0.65, '#41667d');
  g.addColorStop(1, '#091524');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 900, 108);
  for (let i = 0; i < 22; i++) {
    const x = i * 45;
    const y = Math.round((1 + Math.sin(i * 17)) * 18 + (i % 4) * 6);
    box(ctx, x, y, 41, 90, i % 2 ? '#0c2234' : '#183146');
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        const seed = (i * 29 + col * 61 + row * 41) % 100;
        if (seed < 39) continue;
        box(ctx, x + col * 9 + 4, y + row * 10 + 4, 5, 4, seed > 86 ? '#ffcd7999' : '#7cc9f438');
      }
    }
  }
  box(ctx, 0, 71, 900, 37, '#07131f');
  // A stream of moving candlelights, with reflections in the wet street.
  for (let i = 0; i < 158; i++) {
    const x = (i * 197.2 + Math.sin(i * 0.7 + t) * 2) % 900;
    const y = 64 + ((i * 13) % 22) + Math.sin(t * 2 + i) * 1.5;
    disk(ctx, x, y + 5, 4, '#081424');
    if (i % 3 === 0) continue;
    disk(ctx, x, y, 1.65, i % 2 ? '#ffbc4d' : '#fff1b5');
    box(ctx, x, 92 + ((i * 37) % 7), (i % 2) + 1, i % 11, '#ffc06169');
  }
  for (const x of [342, 621, 849]) {
    line(ctx, x, 83, x, 22, '#091823', 4);
    line(ctx, x, 23, x + 27, 23, '#091823', 5);
    glow(ctx, x + 20, 26, 48, '#ff9d37');
    box(ctx, x + 12, 24, 15, 3, '#fff3c8');
  }
  for (const x of [288, 724]) {
    box(ctx, x - 46, 65, 98, 44, '#142e4d');
    box(ctx, x - 46, 70, 98, 16, '#081729');
    for (let j = 0; j < 6; j++)
      box(ctx, x - 43 + j * 16, 72, 13, 12, j % 3 ? '#2d5167' : '#3c6e85');
    box(ctx, x - 46, 91, 98, 7, '#a4c4ca');
    glow(ctx, x - 8, 63, 29 + 9 * Math.sin(t * 4), '#ff473e');
    glow(ctx, x + 12, 63, 36 - 9 * Math.sin(t * 4), '#0c8aff');
    box(ctx, x - 16, 61, 16, 4, '#ff9376');
    box(ctx, x + 5, 61, 16, 4, '#95f9ff');
  }
  renderRainStreaks(ctx, t, 112, 0.26, 107);
  const arm = Math.sin(t * 1.6) * 76;
  for (const x of [380, 779]) {
    line(ctx, x, 112, x + arm, 48, '#010a13c9', 4);
    line(ctx, x + arm - 19, 85, x + arm + 19, 5, '#020d18ca', 5);
  }
  const shadow = ctx.createLinearGradient(0, 0, 340, 0);
  shadow.addColorStop(0, '#07101dfc');
  shadow.addColorStop(0.58, '#07101ddf');
  shadow.addColorStop(1, '#07101d00');
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 340, 107);
  label(ctx, '세종로 작전판', 28, 45, 24, '#f3faf9');
  label(ctx, '기동 3중대   /   광화문 방면', 29, 70, 13, blue);
  ctx.restore();
}

function renderMacroDesk(ctx: CanvasRenderingContext2D, state: GameState): void {
  const t = state.elapsed;
  box(ctx, 0, 0, 900, 560, '#0c2231');
  drawWindshield(ctx, t);
  // Survey map, roads and building footprints.
  for (let i = 0; i < 33; i++) {
    const x = (i * 53) % 897;
    const y = 137 + ((i * 137) % 294);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((i % 5) - 2) * 0.12);
    box(ctx, -33, -21, 66, 42, '#152f3e');
    ctx.strokeStyle = '#214252';
    ctx.lineWidth = 1;
    ctx.strokeRect(-33, -21, 66, 42);
    ctx.restore();
  }
  box(ctx, 0, 263, 900, 85, '#1d4050');
  line(ctx, 0, 265, 900, 265, '#456476');
  line(ctx, 0, 346, 900, 346, '#456476');
  line(ctx, 0, 304, 900, 304, '#ccb37155', 2);
  line(ctx, 0, 308, 900, 308, '#ccb37155', 2);
  for (const id of SECTOR_ORDER) {
    const b = SECTOR_BOXES[id];
    const x = b.x + b.w / 2;
    const lane = id === 'center' ? 109 : 85;
    box(ctx, x - lane, 107, lane * 2, 351, '#1c3b4a');
    for (const side of [-1, 1]) {
      const sx = x + lane * side;
      line(ctx, sx, 107, sx, 263, '#486a79');
      line(ctx, sx, 348, sx, 455, '#486a79');
      ctx.setLineDash([15, 11]);
      line(ctx, x + (side * lane) / 2, 105, x + (side * lane) / 2, 452, '#a8c1ca40', 2);
      ctx.setLineDash([]);
    }
    line(ctx, x - 2, 107, x - 2, 457, '#ccb37152', 1.5);
    line(ctx, x + 2, 107, x + 2, 457, '#ccb37152', 1.5);
    if (id === 'center') {
      for (let i = 0; i < 13; i++) box(ctx, x - 97 + i * 15, 273, 9, 61, '#b3dfe82a');
    } else {
      const stairs = id === 'west' ? x - 124 : x + 96;
      box(ctx, stairs, 202, 29, 54, '#193749');
      for (let i = 0; i < 10; i++)
        line(ctx, stairs + 2, 205 + i * 5, stairs + 27, 205 + i * 5, '#6691a5', 1);
    }
  }
  for (let x = 0; x < 900; x += 25) line(ctx, x, 107, x, 465, '#9dd9e20d');
  for (let y = 110; y < 465; y += 25) line(ctx, 0, y, 900, y, '#9dd9e20d');
  box(ctx, 0, 107, 900, 34, '#091927e3');
  line(ctx, 0, 107, 900, 107, '#426175');
  line(ctx, 0, 141, 900, 141, '#375565');
  label(ctx, '구역 선택  /  4소대 출동', 24, 129, 13, chalk);
  disk(ctx, 568, 124, 4, amber);
  label(ctx, '집회 인파', 578, 129, 12, chalk);
  disk(ctx, 661, 124, 4, green);
  label(ctx, '귀가 인파', 671, 129, 12, chalk);
  box(ctx, 752, 121, 15, 6, blue);
  label(ctx, '통제선', 776, 129, 12, chalk);
  label(ctx, '↑ 북', 876, 129, 12, blue, 'right');
  const g = ctx.createLinearGradient(0, 406, 0, 462);
  g.addColorStop(0, '#08182600');
  g.addColorStop(1, '#091825');
  ctx.fillStyle = g;
  ctx.fillRect(0, 406, 900, 56);
  box(ctx, 0, 462, 900, 98, '#091825');

  for (const id of SECTOR_ORDER) {
    const sec = state.sectors[id];
    const b = SECTOR_BOXES[id];
    const cx = b.x + b.w / 2;
    const alert = sec.flashpoint;
    const risk = sec.crushPressure;
    const dangerColor = alert || risk > 78 ? coral : risk > 58 ? amber : blue;
    const doc = sec.doctrine;
    const tone = doc === 'hold' ? blue : doc === 'deflect' ? amber : green;
    const spread = id === 'center' ? 97 : 74;
    const lineY = 370 - sec.controlLine * 0.42;
    if (risk > 40) glow(ctx, cx, 285, 90 + (risk - 40) * 0.7, risk > 78 ? '#cc4732' : '#b78847');
    const n = Math.round(sec.crowdDensity * 1.45);
    for (let i = 0; i < n; i++) {
      const frac = ((i * 971) % 233) / 233;
      const isReturn = i < Math.round(sec.returnFlow * 0.4);
      const phase = (i * 0.5892 + t * (isReturn ? 0.23 : 0.105)) % 1;
      const stage = 1 - (1 - phase) ** (risk > 56 ? 1.6 : 1.2);
      const travel = doc === 'open' && isReturn ? 142 : lineY - 224;
      const x =
        cx +
        (frac * 2 - 1) * (isReturn && doc === 'open' ? 24 : spread) +
        Math.sin(i * 3 + t * 4) * 1.7;
      const y = 210 + stage * travel + Math.cos(i + t * 2) * 2;
      disk(ctx, x, y + 1.5, 3.2, '#142634');
      disk(
        ctx,
        x,
        y,
        i % 3 === 0 ? 2.4 : 2.9,
        isReturn ? green : risk > 78 ? coral : i % 4 ? amber : '#ffe3a3',
      );
    }
    const slope = doc === 'deflect' ? (id === 'east' ? -0.16 : 0.16) : 0;
    for (let i = -7; i <= 7; i++) {
      if (doc === 'open' && Math.abs(i) <= 2) continue;
      const offset = (i * spread) / 7;
      const y = lineY + slope * offset + Math.sin(i * 2 + t * 2) * 0.8;
      box(ctx, cx + offset - 4, y - 4, 9, 10, '#0a1f2e');
      box(ctx, cx + offset - 4, y - 4, 9, 5, tone);
      disk(ctx, cx + offset, y + 6, 3.2, '#07111d');
    }
    if (doc === 'open') label(ctx, '↓ ↓', cx, lineY + 9, 19, green, 'center');
    box(ctx, b.x + 10, 154, b.w - 20, 48, '#091d2eea');
    box(ctx, b.x + 10, 154, 3, 48, dangerColor);
    label(ctx, sec.name, b.x + 22, 174, 15, '#edf5fa');
    label(ctx, DOCTRINE_LABELS[doc], b.x + 22, 191, 12, tone);
    label(ctx, `${Math.round(risk)}%`, b.x + b.w - 21, 185, 23, dangerColor, 'right');
    const pressure = sec.controlLine < 55 ? coral : '#d8e9ed';
    box(ctx, cx - 65, 354, 130, 23, '#0a1a28dd');
    label(ctx, `통제선  ${Math.round(sec.controlLine)}%`, cx, 370, 13, pressure, 'center');
    if (alert) {
      const width = 192;
      ctx.strokeStyle = '#fc827575';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, 270, 36 + ((t * 27) % 30), 0, Math.PI * 2);
      ctx.stroke();
      box(ctx, cx - width / 2, 240, width, 56, '#421e26f5');
      box(ctx, cx - width / 2, 240, width, 2, coral);
      label(ctx, alert.title, cx, 263, 15, '#fff6eb', 'center');
      label(ctx, `${incidentSeconds(sec)}초 남음`, cx, 284, 14, amber, 'center');
    }
    const cooling = state.squad.deployCooldown > 0;
    box(ctx, cx - 99, 387, 198, 36, alert && !cooling ? coral : '#0d263b');
    ctx.strokeStyle = alert ? coral : '#59849a';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(cx - 99, 387, 198, 36);
    label(
      ctx,
      cooling
        ? `재정비 ${Math.ceil(state.squad.deployCooldown)}초`
        : `[ ${sec.index + 1} ]　${alert ? '긴급 출동' : '현장 출동'}　↗`,
      cx,
      410,
      14,
      alert && !cooling ? '#241115' : '#d7f0ff',
      'center',
    );
  }
  // Two bus positions in the cross street and the staging position in the south.
  for (const pos of ['west_center', 'center_east', 'rear_open'] as BusPosition[]) {
    const { x, y } = BUS_COORDS[pos];
    const selected =
      state.bus.targetPosition === pos || (!state.bus.targetPosition && state.bus.position === pos);
    box(ctx, x - 32, y - 18, 64, 36, '#091d2dd9');
    ctx.strokeStyle = selected ? amber : '#95b6c8';
    ctx.lineWidth = 1.35;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(x - 32, y - 18, 64, 36);
    ctx.setLineDash([]);
    if (!selected) label(ctx, '+', x, y + 6, 20, chalk, 'center');
    label(ctx, BUS_LABELS[pos], x, y + 36, 12, selected ? amber : chalk, 'center');
    if (pos === 'rear_open') continue;
    const side = pos === 'west_center' ? 'west' : 'east';
    if (
      state.sectors[side].doctrine === 'deflect' ||
      (state.bus.position === pos && !state.bus.targetPosition)
    ) {
      const factor = state.bus.position === pos && !state.bus.targetPosition;
      label(ctx, side === 'west' ? '→' : '←', x, 245, 28, amber, 'center');
      label(ctx, factor ? '55%' : '45%', x, 219, 13, amber, 'center');
    }
    if (
      state.sectors.center.doctrine === 'deflect' &&
      (state.bus.position !== pos || state.bus.targetPosition)
    ) {
      label(ctx, side === 'west' ? '←' : '→', x, 369, 27, amber, 'center');
    }
  }

  const bus = state.bus;
  const from = BUS_COORDS[bus.position];
  const to = BUS_COORDS[bus.targetPosition ?? bus.position];
  const ratio = easeInOutCubic(1 - bus.transitTimer / bus.transitDuration);
  const bx = from.x + (to.x - from.x) * ratio;
  const by = from.y + (to.y - from.y) * ratio;
  if (bus.targetPosition) {
    ctx.setLineDash([6, 4]);
    line(ctx, from.x, from.y, to.x, to.y, amber, 2);
    ctx.setLineDash([]);
    box(ctx, bx - 29, by - 38, 58, 21, '#192739');
    label(ctx, `${bus.transitTimer.toFixed(1)}초`, bx, by - 23, 13, amber, 'center');
  }
  drawRoundedRect(ctx, bx - 28, by - 13, 56, 26, 4);
  ctx.fillStyle = '#90cde4';
  ctx.fill();
  box(ctx, bx - 26, by - 9, 52, 18, '#144575');
  box(ctx, bx - 22, by - 10, 3, 20, '#fff6bc');
  label(ctx, '301', bx + 1, by + 5, 13, '#f4fcff', 'center');
  disk(ctx, bx + 22, by - 7, 2.8, amber);
  disk(ctx, bx + 22, by + 7, 2.8, coral);

  label(ctx, '4소대   /   기동분대 체력', 28, 479, 14, chalk);
  state.squad.roster.forEach((m, i) => {
    const x = 30 + i * 25;
    const power = Math.round(m.stamina * 0.26);
    box(ctx, x, 493, 20, 32, '#213947');
    box(ctx, x + 3, 522 - power, 14, power, m.stamina < 40 ? amber : blue);
    if (m.status === 'injured') label(ctx, '×', x + 10, 514, 17, coral, 'center');
  });
  label(ctx, '지휘차 대기 중 체력 회복', 28, 545, 12, '#9bb5c7', 'left', 500);
  label(
    ctx,
    `귀가  ${Math.round(state.stats.totalSafeReturnees)}명　　해결  ${state.stats.flashpointsResolved}건`,
    570,
    479,
    15,
    green,
  );
  label(ctx, 'F1 · F2 · F3   소대별 지시 변경', 570, 507, 14, chalk);
  label(ctx, 'B   차벽 이동        Esc   조작법 · 일시정지', 570, 533, 13, '#abc8db');
}

function renderMicroStreet(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  micro: MicroWorld,
): void {
  const t = state.elapsed;
  const sec = state.sectors[micro.sectorId];

  // 1. Wet Sejong-ro Asphalt Base
  const roadGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_H);
  roadGrad.addColorStop(0, '#0f172a');
  roadGrad.addColorStop(0.55, '#131c2e');
  roadGrad.addColorStop(1, '#0b1322');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

  // Thin patches of reflected light on wet road paint.
  for (const x of [88, 808]) {
    const warm = x < 150;
    glow(ctx, x, 140, 215, warm ? '#a25c30' : '#165790');
    glow(ctx, x, 28, 98, warm ? '#df8e44' : '#2aa4f7');
    for (let i = 0; i < 90; i++) {
      const width = 4 + ((i * 71) % 47);
      const shift = Math.sin(i * 43.74 + t * 0.24) * ((i % 50) + 14);
      box(
        ctx,
        x + shift - width / 2,
        i * 4.6,
        width,
        i % 3 === 0 ? 1.5 : 1,
        warm ? '#ffd59b34' : '#6ed7ff4d',
      );
    }
  }
  for (let i = 0; i < 230; i++) {
    box(ctx, (i * 71) % 895, (i * 137) % 557, 3 + ((i * 23) % 19), 1, '#aacfdf12');
  }
  line(ctx, 445, 0, 445, 560, '#ffce7444', 3);
  line(ctx, 455, 0, 455, 560, '#ffce7444', 3);
  for (const x of [153, 746]) {
    for (let j = 0; j < 3; j++) {
      const y = 171 + j * 15;
      line(ctx, x - 17, y - 14, x, y, '#b7d1d83b', 6);
      line(ctx, x, y, x + 17, y - 14, '#b7d1d83b', 6);
    }
  }
  // Wet pedestrian crossings catch spill from the signal and shop signs.
  for (const x of [61, 836]) {
    box(ctx, x, 0, 3, 460, '#b7ccd045');
    for (let i = 0; i < 16; i++) {
      box(ctx, x - 1, i * 29, 5, 9, '#f9deb450');
      if (i % 4 === 0) box(ctx, x - 2, i * 29, 7, 2, '#fff6cf95');
    }
  }
  if (micro.sectorId !== 'center') {
    const west = micro.sectorId === 'west';
    const start = west ? 80 : 485;
    const y = west ? 209 : 180;
    for (let i = 0; i < 10; i++) box(ctx, start + 34 * i, y, 20, 86, '#bddcee15');
    box(ctx, start, y + 95, 327, 3, '#c2d8e226');
    box(ctx, start, y - 11, 327, 3, '#c2d8e226');
  }
  for (const x of [89, 811]) {
    const warm = x === 89;
    glow(ctx, x, 8, 54, warm ? '#fb9c3e' : '#5482d4');
    box(ctx, x - 18, 0, 36, 11, '#0a121b');
    box(ctx, x - 13, 5, 26, 3, warm ? '#ffd18c' : '#b0eaff');
    for (let i = 0; i < 9; i++) {
      box(ctx, x - 15, 412 + i * 3, 29, 2, '#020811');
      box(ctx, x - 13, 412 + i * 3, 25, 0.6, '#62788c');
    }
  }
  // Lane markings / Sector-specific Architecture!
  renderSectorArchitecture(ctx, state, micro, sec);

  // 2. Rear Extraction & Aid Staging Zone (y >= micro.rearZoneY)
  ctx.fillStyle = 'rgba(14, 116, 144, 0.16)';
  ctx.fillRect(54, micro.rearZoneY, VIRTUAL_W - 108, VIRTUAL_H - micro.rearZoneY);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(54, micro.rearZoneY);
  ctx.lineTo(VIRTUAL_W - 54, micro.rearZoneY);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const x of [82, 818]) {
    box(ctx, x - 29, 486, 58, 49, '#14212b');
    box(ctx, x - 28, 484, 56, 48, '#9ec7c8');
    box(ctx, x - 26, 486, 52, 44, '#12586a');
    box(ctx, x - 26, 486, 52, 7, '#2e7f81');
    box(ctx, x - 26, 524, 52, 7, '#134354');
    for (const edge of [-25, 25]) line(ctx, x + edge, 487, x, 509, '#ccebea5b', 1.4);
    box(ctx, x - 4, 494, 8, 29, '#c8fff3');
    box(ctx, x - 14, 504, 28, 8, '#c8fff3');
    label(ctx, '구호소', x, 550, 13, green, 'center');
  }
  const rearText = micro.escortingIds.length
    ? '▼  아래 구호소로 이동  ▼'
    : '후방 구호소　/　Tab 지휘차 복귀';
  box(ctx, 306, 527, 288, 29, '#071620e6');
  label(ctx, rearText, 450, 547, 15, green, 'center');
  if (state.hq.escalation >= 70) {
    glow(ctx, 450, 15, 112, '#bf4236');
    label(
      ctx,
      '본부 압박 ' + Math.round(state.hq.escalation) + '%  ·  H 살수 보류',
      450,
      25,
      14,
      '#fff6ec',
      'center',
    );
  }
  // 3. Sector's Friendly Line Platoon across micro.lineY
  const { left, right } = streetEdges(state.bus, micro.sectorId);
  renderMicroLinePlatoon(ctx, micro, sec, lineDirection(sec, left, right));

  // Paint far to near without reordering simulation contacts.
  const crowd = micro.agents.slice().sort((a, b) => a.y - b.y);
  for (const person of crowd) pedestrian(ctx, person, t, sec.crushPressure > 80);

  renderRainStreaks(ctx, t, 120, 0.21, VIRTUAL_H);
  const near = micro.specials.filter((e) => !e.extracted && !e.escorted);
  const escort = micro.escortingIds.length > 0 && near.length === 0;
  if (near.length || escort) {
    const toX = escort ? micro.squadX : near.reduce((s, p) => s + p.x, 0) / near.length;
    const toY = escort ? micro.rearZoneY + 16 : near.reduce((s, p) => s + p.y, 0) / near.length;
    ctx.save();
    ctx.setLineDash([7, 8]);
    ctx.lineDashOffset = -t * 25;
    line(ctx, micro.squadX, micro.squadY, toX, toY, escort ? green : '#ffdf91ab', 2);
    ctx.lineDashOffset = 0;
    ctx.beginPath();
    ctx.arc(
      micro.squadX,
      micro.squadY,
      near[0]?.kind === 'raging_senior' ? 105 : 94,
      0,
      Math.PI * 2,
    );
    ctx.strokeStyle = '#b4dfff77';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  renderMicro12ManSquad(ctx, state, micro);
  for (const ent of micro.specials) {
    if (!ent.extracted) renderMicroSpecialEntity(ctx, state, ent);
  }
  if (near.length) {
    const rage = near[0].kind === 'raging_senior';
    const title = rage
      ? '고참 제지'
      : near[0].kind === 'isolated_officer'
        ? '고립 대원'
        : '시민 구조';
    const inReach = near.filter(
      (e) => Math.hypot(e.x - micro.squadX, e.y - micro.squadY) <= (rage ? 105 : 94),
    ).length;
    const color = inReach ? green : rage ? coral : amber;
    const x = clamp(near.reduce((sum, e) => sum + e.x, 0) / near.length, 98, 802);
    const y = Math.min(...near.map((e) => e.y)) - 38;
    const text = inReach
      ? rage
        ? 'E  지금 제지'
        : 'Space  ' + inReach + '명 구조'
      : title + '  ·  ' + (rage ? 'E' : 'Space');
    box(ctx, x - 80, y - 23, 160, 33, '#041322ee');
    box(ctx, x - 80, y + 10, 160, 2, color);
    label(ctx, text, x, y, 15, color, 'center');
  }
  const surge = micro.surgeActive > 0;
  box(ctx, 16, 13, 198, 34, '#071524e6');
  label(
    ctx,
    sec.platoonName + '  ·  압착 ' + Math.round(sec.crushPressure) + '%',
    28,
    36,
    16,
    sec.crushPressure >= 75 ? coral : chalk,
  );
  box(ctx, 713, 13, 170, 34, '#071524e6');
  label(
    ctx,
    surge ? '인파 쇄도  ·  결속!' : '다음 쇄도  ' + micro.surgeTimer.toFixed(1) + '초',
    798,
    36,
    15,
    surge ? coral : amber,
    'center',
  );

  const last = micro.callouts.at(-1);
  if (last) {
    ctx.save();
    ctx.globalAlpha *= clamp(last.ttl * 2, 0, 1);
    const y = state.hq.escalation >= 70 ? 68 : 36;
    box(ctx, 293, y - 23, 314, 34, '#02101ef2');
    label(ctx, last.text, 450, y, 14, last.color, 'center');
    ctx.restore();
  }
}

function renderSectorArchitecture(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  micro: MicroWorld,
  sec: SectorState,
): void {
  const { left, right } = streetEdges(state.bus, micro.sectorId);
  const leftBlockedByBus = left === 'bus';
  const rightBlockedByBus = right === 'bus';

  // Road lane dividers
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 16]);
  for (const lx of [260, 450, 640]) {
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, VIRTUAL_H);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Center Sejong-ro wide crosswalk stripes
  if (micro.sectorId === 'center') {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.11)';
    for (let cx = 110; cx < VIRTUAL_W - 120; cx += 46) {
      ctx.fillRect(cx, 235, 26, 72);
    }
    // Press camera crew box on flank
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.fillRect(80, 262, 74, 34);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.strokeRect(80, 262, 74, 34);
    ctx.fillStyle = '#fde047';
    ctx.font = '700 10.5px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.fillText('취재진 카메라', 86, 283);
  }

  // West Sector: Steel Commercial Shutters on left wall
  if (micro.sectorId === 'west') {
    ctx.fillStyle = sec.crushPressure > 75 ? '#451a1a' : '#1e293b';
    ctx.fillRect(0, 40, 56, 360);
    ctx.strokeStyle = sec.crushPressure > 75 ? '#f87171' : '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 40, 54, 360);
    for (let sy = 52; sy < 395; sy += 9) {
      ctx.beginPath();
      ctx.moveTo(4, sy);
      ctx.lineTo(52, sy);
      ctx.stroke();
    }
    ctx.save();
    box(ctx, 45, 40, 9, 360, '#070f1e');
    box(ctx, 45, 40, 2, 360, '#e4b676');
    box(ctx, 8, 97, 26, 242, '#231d1cee');
    ctx.translate(25, 220);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '700 12px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('상가 철제 셔터 (압착 위험 구간)', 0, 0);
    ctx.restore();
  }

  // East Sector: Glass Canopy Underpass on right wall
  if (micro.sectorId === 'east') {
    ctx.fillStyle = sec.crushPressure > 72 ? 'rgba(127, 29, 29, 0.55)' : 'rgba(14, 116, 144, 0.28)';
    ctx.fillRect(VIRTUAL_W - 56, 40, 56, 360);
    ctx.strokeStyle = sec.crushPressure > 72 ? '#fca5a5' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIRTUAL_W - 56, 40, 54, 360);

    // Spiderweb glass stress lines if crush is high
    if (sec.crushPressure > 70) {
      ctx.strokeStyle = 'rgba(254, 226, 226, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(VIRTUAL_W - 54, 210);
      ctx.lineTo(VIRTUAL_W - 18, 195);
      ctx.lineTo(VIRTUAL_W - 6, 225);
      ctx.moveTo(VIRTUAL_W - 18, 195);
      ctx.lineTo(VIRTUAL_W - 36, 172);
      ctx.stroke();
    }

    ctx.save();
    for (let i = 40; i < 400; i += 60) {
      box(ctx, 844, i, 56, 3, '#5ca8c7');
      line(ctx, 845, i + 30, 875, i, '#bbedf932', 5);
    }
    box(ctx, 862, 91, 26, 260, '#061620ee');
    ctx.translate(VIRTUAL_W - 26, 220);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 12px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('동측 지하보도 유리문 (압착 주의)', 0, 0);
    ctx.restore();
  }

  // Side Drainage Exit Corridors OR Parked Macro Barricade Bus 301!
  if (leftBlockedByBus) {
    renderParkedFlankBus(ctx, 10, 120, '좌측 차벽 301호 정차 중 (통로 차단)');
  } else if (left === 'exit') {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
    ctx.fillRect(0, exitTop, 54, exitBottom - exitTop);
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 11px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.fillText('← 퇴로', 8, 195);
  }

  if (rightBlockedByBus) {
    renderParkedFlankBus(ctx, VIRTUAL_W - 84, 120, '우측 차벽 301호 정차 중 (통로 차단)');
  } else if (right === 'exit') {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
    ctx.fillRect(VIRTUAL_W - 54, exitTop, 54, exitBottom - exitTop);
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 11px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.fillText('퇴로 →', VIRTUAL_W - 48, 195);
  }
}

function renderParkedFlankBus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
): void {
  drawRoundedRect(ctx, x, y, 74, 210, 8);
  ctx.fillStyle = '#254869';
  ctx.fill();
  ctx.strokeStyle = '#82b1cc';
  ctx.lineWidth = 2;
  ctx.stroke();
  box(ctx, x + 2, y + 5, 69, 200, '#50657b');
  box(ctx, x + 8, y + 5, 59, 200, '#283c55');
  for (let i = 0; i < 7; i++) {
    box(ctx, x + 1, y + 33 + i * 21, 6, 17, '#0a1724');
    box(ctx, x + 67, y + 33 + i * 21, 6, 17, '#0a1724');
  }
  for (const lamp of [x + 7, x + 57]) {
    box(ctx, lamp, y + 3, 10, 4, '#fff0be');
    box(ctx, lamp, y + 202, 10, 4, '#ff6d52');
    glow(ctx, lamp + 5, y + 205, 16, '#d74828');
  }
  box(ctx, x + 9, y + 10, 56, 16, '#091721');
  line(ctx, x + 14, y + 24, x + 30, y + 10, '#abc6de6b', 3);
  box(ctx, x + 15, y + 32, 10, 147, '#e9dcc3');
  box(ctx, x + 11, y + 186, 52, 12, '#0d1f32');

  ctx.save();
  ctx.translate(x + 46, y + 105);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fde047';
  ctx.font = '700 11px "Pretendard", "Apple SD Gothic Neo", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

function renderMicroLinePlatoon(
  ctx: CanvasRenderingContext2D,
  micro: MicroWorld,
  sec: SectorState,
  direction: number,
): void {
  const y = micro.lineY;
  const count = 35;
  const leaning = sec.doctrine === 'deflect';
  const accent = sec.platoonStability < 45 ? coral : leaning ? amber : '#7cabc9';
  for (let i = 0; i < count; i++) {
    const x = 84 + (i * (VIRTUAL_W - 168)) / (count - 1);
    if (sec.doctrine === 'open' && Math.abs(x - 450) < 95) continue;
    const y = lineHeight(micro, direction, x);
    const yaw = direction * 0.16;
    officer(
      ctx,
      x,
      y + 10,
      -Math.PI / 2 + yaw,
      accent,
      true,
      micro.surgeActive * Math.sin(i + micro.surgeActive * 10),
      micro.surgeActive > 0,
    );
  }
  if (sec.doctrine === 'open') {
    label(ctx, '↓  통로 개방  ↓', 450, y + 12, 13, green, 'center');
  }

  const order =
    micro.rallyCooldown > 0 ? `진정 대기 ${Math.ceil(micro.rallyCooldown)}초` : 'E 대열 진정';
  label(
    ctx,
    `${sec.platoonName}  ·  ${DOCTRINE_LABELS[sec.doctrine]}  ·  안정 ${Math.round(sec.platoonStability)}%  ·  ${order}`,
    micro.squadX < 430 && Math.abs(micro.squadY - y) < 120 ? 511 : 84,
    y + 40,
    13,
    '#bcd6e9',
  );
}

function renderMicroSpecialEntity(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  ent: MicroWorld['specials'][number],
): void {
  const pulse = 19 + Math.sin(state.elapsed * 5) * 3;
  const color = ent.escorted ? green : ent.kind === 'raging_senior' ? coral : amber;
  if (!ent.escorted) {
    glow(ctx, ent.x, ent.y, 44, color);
    ctx.beginPath();
    ctx.arc(ent.x, ent.y, pulse, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  subject(ctx, ent, state.elapsed);
  if (ent.escorted) {
    ctx.beginPath();
    ctx.arc(ent.x, ent.y, 9.5, 0, Math.PI * 2);
    ctx.strokeStyle = green;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else {
    disk(ctx, ent.x + 13, ent.y - 13, 7, color);
    label(ctx, '!', ent.x + 13, ent.y - 9, 11, '#071827', 'center', 900);
  }
}

function renderMicro12ManSquad(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  micro: MicroWorld,
): void {
  const nx = Math.cos(micro.facingAngle);
  const ny = Math.sin(micro.facingAngle);
  const tx = -ny;
  const ty = nx;

  // 1. Diagonal Deflection Guide Arc & Sluice Arrow in front of shield wall!
  ctx.save();
  ctx.translate(micro.squadX, micro.squadY);
  ctx.rotate(micro.facingAngle);

  // Translucent tactical shield projection zone
  ctx.fillStyle = micro.bracing ? 'rgba(56, 189, 248, 0.16)' : 'rgba(251, 191, 36, 0.09)';
  ctx.fillRect(10, -68, 28, 136);

  // Just-Deflect shockwave crescent
  if (micro.justDeflectFlash > 0) {
    ctx.strokeStyle = `rgba(125, 211, 252, ${micro.justDeflectFlash * 1.8})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(8, 0, 56 + (0.5 - micro.justDeflectFlash) * 70, -0.95, 0.95);
    ctx.stroke();
  }
  ctx.restore();

  // Compute lateral slide arrow direction for incoming (+Y) crowd hitting normal (nx, ny)
  const slideX = -ny * nx;
  const slideY = 1 - ny * ny;
  const slideLen = Math.hypot(slideX, slideY);
  if (slideLen > 0.18 && ny < -0.1) {
    const sx = micro.squadX + nx * 32;
    const sy = micro.squadY + ny * 32;
    const ex = sx + (slideX / slideLen) * 58;
    const ey = sy + (slideY / slideLen) * 34;
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.fillStyle = '#5eead4';
    ctx.font = '700 10.5px "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('사선 유도', ex, ey - 6);
    ctx.textAlign = 'left';
  }

  // 2. Render each of the 12 squad members in 2x6 formation
  for (const member of state.squad.roster) {
    if (member.status === 'injured') continue;

    const lateralSlot = (member.col - 2.5) * 21; // -52.5 .. +52.5
    const carrying = micro.escortingIds.length > 0;
    const depthSlot = member.row === 0 ? (carrying ? 15 : 11) : carrying ? -19 : -14;
    const gate =
      member.row === 0 && micro.gateOpenTimer > 0
        ? Math.min(1, micro.gateOpenTimer * 8, (0.55 - micro.gateOpenTimer) * 10)
        : 0;
    const gateShift =
      Math.sign(lateralSlot) * Math.max(0, 2.5 - Math.abs(member.col - 2.5)) * 5 * gate;
    const offset = lateralSlot + gateShift;
    const ox = micro.squadX + nx * depthSlot + tx * offset;
    const oy = micro.squadY + ny * depthSlot + ty * offset;
    const step =
      Math.sin(state.elapsed * 14 + member.id) *
      Math.min(2.7, Math.hypot(micro.squadVx, micro.squadVy) / 42);
    const stripe =
      member.status === 'exhausted'
        ? '#ff7653'
        : member.id === 1
          ? '#ffd070'
          : micro.bracing
            ? '#92fff5'
            : '#effaff';
    officer(ctx, ox, oy, micro.facingAngle, stripe, member.row === 0, step, micro.bracing);
  }

  const offsetY = Math.abs(ty) * 42 + 48;
  const y = micro.squadY + offsetY > 515 ? micro.squadY - offsetY : micro.squadY + offsetY;
  const x = clamp(micro.squadX, 99, 801);
  const status =
    micro.gateOpenTimer > 0
      ? '대열 개방'
      : micro.escortingIds.length
        ? '호송 ' + micro.escortingIds.length + '명'
        : micro.bracing
          ? '방패 결속'
          : '4소대';
  box(ctx, x - 66, y - 14, 132, 25, '#071827ec');
  label(
    ctx,
    status + '  ·  ' + Math.round(getAverageSquadStamina(state)) + '%',
    x,
    y + 3,
    13,
    micro.escortingIds.length ? green : blue,
    'center',
  );
  ctx.textAlign = 'left';
}
