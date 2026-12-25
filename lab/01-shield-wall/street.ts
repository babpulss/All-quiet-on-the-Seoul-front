import { brush, glow, path } from './art';
import { ARENA_HEIGHT as H, ARENA_WIDTH as W } from './sim';

let surface: HTMLCanvasElement | undefined;
let revision = -1;

function paintRoad(g: CanvasRenderingContext2D, stage: number) {
  const rand = brush(452 + stage);
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const road = g.createLinearGradient(0, 0, W, H);
  road.addColorStop(0, '#0e1924');
  road.addColorStop(0.35, '#263b46');
  road.addColorStop(0.72, '#142932');
  road.addColorStop(1, '#121c2c');
  g.fillStyle = road;
  g.fillRect(0, 0, W, H);
  const cy = stage === 1 ? 290 : 335;
  for (const x of [114, 841]) rect('#c4b58e74', x, 0, 4, H);
  for (const x of [474, 483]) {
    rect('#cbaa5382', x, 0, 3, cy - 30);
    rect('#cbaa5382', x, cy + 120, 3, H);
  }
  for (const x of [285, 672]) {
    for (let y = 0; y < H; y += 106) if (y < cy - 87 || y > cy + 105) rect('#d3e1dc5a', x, y, 5, 56);
    const sy = stage === 1 ? 165 : 495;
    g.save();
    g.translate(x, sy);
    if (x < 480) g.rotate(Math.PI);
    path(g, '#c5dcda48', -4, 35, -4, -12, -14, -10, 0, -36, 14, -10, 4, -12, 4, 35);
    g.restore();
  }
  rect('#c4dce544', 115, cy - 28, 364, 6);
  rect('#c4dce544', 482, cy + 114, 362, 6);
  for (let x = 122; x < 838; x += 43) rect('#cedde042', x, cy, 24, 90);
  for (let i = 0; i < 400; i++) {
    const x = 120 + rand() * 720;
    rect('#12242e92', x, cy + rand() * 90, 2 + rand() * 14, rand() * 4);
  }
  // Rain-slick patches break up the lane markings.
  for (let i = 0; i < 51; i++) {
    const x = 100 + rand() * 760,
      y = rand() * H,
      w = 15 + rand() * 77,
      h = 5 + rand() * 21;
    path(
      g,
      i % 2 ? '#0b172444' : '#1236444c',
      x - w,
      y,
      x - 2,
      y - h,
      x + w,
      y - h * 0.4,
      x + 0.3 * w,
      y + 0.5 * h,
      x - w * 0.45,
      y + h,
    );
    rect('#70cede38', x - w * 0.45, y + h, w * 0.46, 1);
  }
  for (let i = 0; i < 32000; i++) {
    rect(i % 2 ? '#9ad0de17' : '#02091138', rand() * W, rand() * H, rand() * 3, rand() * 2);
  }
  for (const [x, y, color] of [
    [159, 98, '#39f2cd'],
    [216, 565, '#fc675c'],
    [805, 173, '#ff9264'],
    [774, 506, '#5585ed'],
  ] as const) {
    glow(g, x, y, 218, color + '40');
    for (let i = 0; i < 130; i++) {
      rect(color + '24', x + (rand() - 0.5) * 126, y + (rand() - 0.5) * 228, rand() * 28, rand() * 2.4);
    }
  }
  for (let side = 0; side < 2; side++) {
    g.save();
    if (side) {
      g.translate(W, 0);
      g.scale(-1, 1);
    }
    rect('#132331', 0, 0, 94, H);
    for (let y = -20; y < H; y += 19)
      for (let x = 29; x < 100; x += 20) rect(rand() > 0.65 ? '#304353' : '#2b3c48', x, y, 19, 18);
    for (let y = 0; y < H; y += 16) {
      rect('#887551', 69, y, 12, 15);
      rect('#c9ab6a', 71, y, 2, 13);
      rect('#c9ab6a', 76, y, 2, 13);
    }
    for (let y = 0; y < H; y += 35) {
      rect('#61787e', 89, y, 7, 33);
      rect('#13222b', 96, y, 5, 35);
    }
    for (const y of [130, 493]) {
      rect('#071621', 98, y, 11, 34);
      for (let j = 0; j < 5; j++) rect('#345063', 99, y + 4 + j * 6, 10, 2);
    }
    for (const y of [15, 42, 328, 355, 578]) {
      rect('#0e1c24', 76, y, 12, 11);
      rect('#f0d78e', 78, y, 8, 4);
      rect('#72888c', 78, y + 4, 8, 5);
    }
    for (let y = 0; y < H; y += 98) {
      rect('#09161e', 0, y, 30, 96);
      rect('#283b49', 0, y + 4, 28, 89);
      rect('#182831', 0, y + 9, 24, 75);
      for (let y2 = y + 10; y2 < y + 83; y2 += 8) rect('#364851', 0, y2, 23, 2);
    }
    for (const y of [181, 411]) {
      rect('#09151d', 0, y - 6, 85, 8);
      rect('#1b323f', 4, y - 6, 83, 4);
      rect('#fff6b9', 67, y - 7, 29, 7);
      glow(g, 79, y, 100, '#ffeebb4c');
    }
    g.restore();
  }
  for (const [x, y, text, color] of [
    [27, 65, '약국', '#62f1cd'],
    [26, 500, '다방', '#ff827b'],
    [934, 144, '인쇄', '#ffb785'],
    [935, 480, '상회', '#86bfff'],
  ] as const) {
    glow(g, x, y, 112, color + '77');
    rect('#03151e', x - 19, y - 43, 38, 86);
    g.strokeStyle = color;
    g.lineWidth = 1.2;
    g.strokeRect(x - 16, y - 40, 32, 80);
    g.textAlign = 'center';
    g.fillStyle = color;
    g.font = '900 22px "Apple SD Gothic Neo",sans-serif';
    [...text].forEach((letter, i) => g.fillText(letter, x, y - 7 + i * 30));
  }
  for (let i = 0; i < 35; i++) {
    const x = i % 2 ? 110 + rand() * 165 : 850 - rand() * 130,
      y = rand() * 620;
    g.save();
    g.translate(x, y);
    g.rotate(rand() * 4);
    rect('#bfced579', 0, 0, 9, 13);
    rect('#2635419a', 2, 2, 5, 2);
    rect('#2635419a', 2, 5, 4, 1);
    g.restore();
  }
}

export function drawStreet(g: CanvasRenderingContext2D, mission: number, time: number) {
  if (!surface || mission !== revision) {
    surface = document.createElement('canvas');
    surface.width = W * 2;
    surface.height = H * 2;
    const pen = surface.getContext('2d')!;
    pen.scale(2, 2);
    paintRoad(pen, mission);
    revision = mission;
  }
  g.drawImage(surface, 0, 0, W, H);
  const pulse = Math.sin(time * 3);
  glow(g, 160, 574, 216, pulse > 0 ? '#ff695325' : '#ff695310');
  glow(g, 800, 530, 216, pulse < 0 ? '#448aff33' : '#448aff14');
}

export function station(g: CanvasRenderingContext2D) {
  g.save();
  g.fillStyle = '#081921';
  g.fillRect(313, 0, 334, 79);
  for (let y = 0; y < 70; y += 8) {
    g.fillStyle = y % 16 ? '#445c68' : '#395564';
    g.fillRect(328, y, 304, 6);
    g.fillStyle = '#99bcbd';
    g.fillRect(328, y, 304, 1);
  }
  for (const x of [315, 632]) {
    g.fillStyle = '#4b6168';
    g.fillRect(x, 0, 13, 77);
    g.fillStyle = '#8aa2a8';
    g.fillRect(x, 0, 2, 77);
  }
  g.fillStyle = '#ebc263';
  g.fillRect(328, 66, 304, 7);
  for (let x = 328; x < 620; x += 20) path(g, '#17242e', x, 73, x + 5, 66, x + 15, 66, x + 10, 73);
  glow(g, 480, 20, 146, '#1aebb042');
  g.fillStyle = '#0a1f23';
  g.fillRect(383, 8, 194, 43);
  g.fillStyle = '#196853';
  g.fillRect(386, 11, 188, 37);
  g.fillStyle = '#e4c963';
  g.fillRect(391, 16, 27, 27);
  g.fillStyle = '#11282f';
  g.font = '900 19px sans-serif';
  g.textAlign = 'center';
  g.fillText('4', 405, 37);
  g.fillStyle = '#ecfff6';
  g.font = '800 17px "Apple SD Gothic Neo",sans-serif';
  g.fillText('종로   4번 출구', 495, 36);
  g.restore();
}
