import type { CrowdAgent, MicroSpecialEntity } from './types';

type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const jackets = [
  '#d17246',
  '#e5aa4b',
  '#854945',
  '#c39777',
  '#ab5048',
  '#be8052',
  '#925648',
  '#eb914b',
];
const hoods = ['#443036', '#141e29', '#273042', '#4e4143'];

function oval(c: Brush, x: number, y: number, w: number, h: number, fill: string) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function block(c: Brush, x: number, y: number, w: number, h: number, fill: string) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}

function walk(c: Brush, phase: number, width: number) {
  for (const side of [-1, 1]) {
    const step = side * phase;
    oval(c, side * width, 4 - step, 2.8, 4.3, '#06101a');
    block(c, side * width - 2, 5 - step, 4, 1.5, '#324355');
  }
}

// The contact point is the front rim. Helmets, gloves and feet move behind it.
export function officer(
  c: Brush,
  x: number,
  y: number,
  angle: number,
  stripe: string,
  shield: boolean,
  step: number,
  brace = false,
) {
  c.save();
  c.translate(x, y);
  oval(c, 1, 4, 10, 8, '#030a16bd');
  c.rotate(angle + Math.PI / 2);
  walk(c, brace ? 0 : step, 4);
  oval(c, 0, 1, 9.8, 6.9, '#08131e');
  oval(c, 0, 1, 9, 5.8, '#31536e');
  block(c, -6, 2, 12, 5, '#142c40');
  block(c, -4, 4, 8, 1.6, stripe);
  for (const side of [-1, 1]) {
    oval(c, 7.3 * side, -2, 2.5, 4.5, '#172537');
    block(c, 7.3 * side - 1.8, -3, 3.6, 1.4, stripe);
    oval(c, 6 * side, -5.8, 2.1, 2.6, '#07131e');
  }
  oval(c, 0, -1, 6.6, 6.8, '#040d18');
  oval(c, 0, -2, 6.1, 5.9, '#8299a8');
  oval(c, 0, -1.3, 5.8, 5.6, '#172e48');
  oval(c, -1, -2, 4.8, 4.6, '#264562');
  block(c, -5.7, -3, 11.4, 1.5, '#b4d2dc');
  block(c, -3, -5.7, 5, 1, '#6c8b99');
  if (shield) {
    const yRim = brace ? -11 : -10;
    block(c, -10, yRim, 20, 6, '#05131d');
    block(c, -9.5, yRim + 0.8, 19, 4.6, brace ? '#42cfea' : '#47829b');
    block(c, -9.4, yRim, 18.8, 1.6, stripe);
    block(c, -8, yRim + 2, 16, 1, '#102537');
    block(c, -7, yRim + 0.7, 3, 4, '#d4fbff85');
    block(c, 6, yRim + 0.7, 1.4, 4, '#bde5ee9e');
  }
  c.restore();
}

function umbrella(c: Brush, r: number, blue: boolean, light: boolean) {
  const fabric = blue
    ? ['#21627e', '#45aebb', '#368ca5', '#255878']
    : ['#7b403f', '#bd7754', '#9b5351', '#57384a'];
  oval(c, 0, 1, r + 1, r + 1, '#031524');
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    c.beginPath();
    c.moveTo(0, -1.8);
    c.arc(0, 0, r, a, a + tau / 8);
    c.fillStyle = fabric[i % 4];
    c.fill();
  }
  c.beginPath();
  c.arc(0, 0, r, -2.8, -0.2);
  c.strokeStyle = light ? '#7bffd1' : blue ? '#aadee9' : '#ffcc87';
  c.lineWidth = 1.1;
  c.stroke();
  oval(c, 0, -1.8, 1.25, 1.25, '#dae7db');
}

export function pedestrian(c: Brush, a: CrowdAgent, t: number, critical: boolean) {
  const moving = a.deflectedTimer > 0;
  const speed = Math.hypot(a.vx, a.vy);
  const gait = Math.sin(t * 10 + a.id) * Math.min(1, speed / 28);
  const size = a.radius / 8.2;
  c.save();
  c.translate(a.x, a.y);
  oval(c, 2, 5, a.radius + 1, a.radius * 0.88, '#030912b8');
  if (moving) {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-a.vx * 0.19, -a.vy * 0.19);
    c.strokeStyle = '#72f1c369';
    c.lineWidth = 2;
    c.stroke();
  }
  c.rotate(Math.atan2(a.vy, a.vx) - Math.PI / 2);
  c.scale(size, size);
  walk(c, 2.8 * gait, 3.7);
  c.translate(0, Math.abs(gait) * 0.9);
  if (a.kind === 'returnee' || a.id % 9 === 0) {
    umbrella(c, a.kind === 'returnee' ? 11.5 : 10, a.kind === 'returnee', moving);
    c.restore();
    return;
  }
  const coat = moving ? '#75e8b8' : critical ? '#ea685d' : jackets[a.id % 8];
  oval(c, 0, 0, 9.6, 6.5, '#111822');
  oval(c, 0, -0.4, 9, 6, coat);
  for (const side of [-1, 1]) {
    const swing = gait * side * 2.2;
    oval(c, side * 7.4, 1 + swing, 2.6, 4.4, coat);
    oval(c, side * 7.6, 4.5 + swing, 1.9, 2.2, '#e1aa83');
  }
  oval(c, 0, -2.1, 6.8, 6.6, '#241f29');
  oval(c, 0, -1, 5.1, 5.2, '#b87f60');
  oval(c, 0, -2.6, 5.8, 5.6, hoods[a.id % 4]);
  oval(c, -1.7, -4.6, 2.9, 1.7, '#ffd2a53d');
  if (a.id % 3 === 0) block(c, -5.5, -0.5, 11, 1.6, '#b24e3c');
  if (a.id % 7 === 1) {
    block(c, -8, 5, 16, 8, '#665546');
    block(c, -8, 4, 16, 7, '#eee0bd');
    block(c, -6, 6, 7, 2, '#bd4b36');
    block(c, 2, 6, 4, 2, '#3a3232');
  } else if (a.id % 4 === 0) {
    block(c, 7, 3, 2, 7, '#e7d9b4');
    oval(c, 8, 10, 4.6, 4.6, '#ffb54942');
    oval(c, 8, 10, 1.6, 2.2 + 0.55 * gait, '#fff1a1');
  }
  c.restore();
}

export function subject(c: Brush, ent: MicroSpecialEntity, t: number) {
  const { x, y } = ent;
  if (ent.kind !== 'trapped_civilian') {
    c.save();
    c.translate(x, y);
    const raised = !ent.escorted && ent.kind === 'raging_senior';
    if (raised) c.translate(0, Math.sin(t * 8) * 2);
    if (ent.escorted) c.scale(0.75, 0.75);
    officer(
      c,
      0,
      0,
      -Math.PI / 2,
      ent.kind === 'raging_senior' ? '#ff795d' : '#ffca5e',
      false,
      Math.sin(8 * t),
    );
    if (raised) {
      c.translate(7, -5);
      c.rotate(.65 + Math.sin(t * 8) * .12);
      block(c, -1.7, -16, 3.4, 18, '#090f18');
      block(c, 1, -16, 1, 13, '#efa68c');
      oval(c, 0, 0, 2.6, 2.4, '#263949');
    }
    c.restore();
    return;
  }
  c.save();
  c.translate(x, y);
  oval(c, 1, 4, 12, 7, '#05111dd6');
  c.rotate(ent.escorted ? 0 : 1.16);
  walk(c, ent.escorted ? Math.sin(t * 10) * 2 : 0, 3);
  oval(c, 0, 0, 7.7, 6.7, '#ffac32');
  block(c, -7, 1, 14, 2, '#fff4c8');
  if (!ent.escorted) {
    block(c, 4, -10, 3, 10, '#ffd252');
    oval(c, 5.5, -11 + Math.sin(t * 6), 2, 2, '#ffd8af');
  }
  oval(c, 0, -3, 5, 5, '#513637');
  oval(c, -1, -4, 4, 3.8, '#241f2b');
  c.restore();
}
