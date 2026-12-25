import type { Officer } from './types';
import { isAbsent } from './sim';

type Pen = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const W = 880,
  H = 320;
const dark = '#071119';

// A separate seed keeps cosmetic rain and grit out of the simulation.
export function brush(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

export function path(g: Pen, color: Ink, ...points: number[]) {
  g.beginPath();
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

export function glow(g: Pen, x: number, y: number, radius: number, color: string) {
  const fade = g.createRadialGradient(x, y, 0, x, y, radius);
  fade.addColorStop(0, color);
  fade.addColorStop(1, color.slice(0, 7) + '00');
  g.fillStyle = fade;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function stroke(g: Pen, color: string, w: number, ...points: number[]) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.stroke();
}

function metal(g: Pen, y0: number, y1: number, ...colors: string[]) {
  const grad = g.createLinearGradient(0, y0, 0, y1);
  colors.forEach((color, i) => grad.addColorStop(i / (colors.length - 1), color));
  return grad;
}

function oval(g: Pen, x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  g.fill();
}

function print(g: Pen, text: string, x: number, y: number, size: number, color: string) {
  g.font = '900 ' + size + 'px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  g.fillStyle = color;
  g.textAlign = 'center';
  g.fillText(text, x, y);
}

function street(g: Pen, dawn: boolean) {
  const rand = brush(17);
  const sky = dawn ? ['#527486', '#e7ba8c', '#e7a474'] : ['#082034', '#33687b', '#9ae1cf'];
  g.fillStyle = metal(g, 0, 210, ...sky);
  g.fillRect(0, 0, W, 222);
  glow(g, 411, 133, 165, dawn ? '#fffacfde' : '#6ad7f096');
  for (let level = 0; level < 2; level++) {
    for (let x = -60; x < W;) {
      const w = 28 + Math.floor(rand() * (level ? 53 : 29));
      const h = 63 + rand() * (level ? 100 : 153);
      const y = 205 - h;
      g.fillStyle = level ? '#0a1c2b' : dawn ? '#65565477' : '#17384dc9';
      g.fillRect(x, y, w, h);
      g.fillRect(x + 13, y - 8, w / 3, 8);
      g.fillRect(x + 9, y - 25, 1, 25);
      for (let c = 4; c < w - 5; c += 9)
        for (let wy = y + 6; wy < 200; wy += 12) {
          g.fillStyle = rand() > 0.71 ? (rand() > 0.5 ? '#b6ece991' : '#ffce837f') : '#132b3866';
          g.fillRect(x + c, wy, 6, 6);
        }
      x += w + 3;
    }
  }
  // Street signs and the tangled overhead service wires.
  for (const [x, y, name, tint] of [
    [211, 37, '다방', '#fb706d'],
    [261, 81, '약국', '#6dffbb'],
    [326, 44, '금은방', '#ffba6f'],
    [838, 20, '인쇄', '#f57679'],
  ] as const) {
    glow(g, x, y + 18, 52, tint + '68');
    g.fillStyle = dark;
    g.fillRect(x - 14, y - 5, 28, name.length * 21 + 8);
    g.strokeStyle = tint + 'a2';
    g.lineWidth = 1;
    g.strokeRect(x - 12, y - 4, 24, name.length * 21 + 6);
    [...name].forEach((letter, i) => print(g, letter, x, y + 15 + i * 21, 17, tint));
  }
  g.fillStyle = dark;
  g.fillRect(380, 0, 6, 202);
  g.fillRect(357, 25, 52, 5);
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = '#06101eca';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(75, i * 9 - 16);
    g.quadraticCurveTo(221, 40 + i * 11, 381, i * 7 + 13);
    g.quadraticCurveTo(592, 62 + i * 12, 840, i * 15 - 27);
    g.stroke();
  }
  g.fillStyle = metal(g, 190, H, '#101928', '#263d4b', '#0c1b23');
  g.fillRect(0, 190, W, H - 190);
  for (const [x, color] of [
    [116, '#8acce4'],
    [223, '#fa604a'],
    [280, '#86fad4'],
    [329, '#ffa565'],
    [821, '#b0eddc'],
  ] as const) {
    for (let j = 0; j < 110; j++) {
      g.fillStyle = color + '3f';
      const d = rand();
      g.fillRect(x + (rand() - 0.5) * 85 * d, 192 + d * 115, rand() * 26, rand() * 2);
    }
  }
  path(g, '#b090608f', 0, 258, 307, 226, 312, 229, 0, 266);
  path(g, '#ead6a086', 0, 269, 307, 230, 309, 233, 0, 274);
  for (let i = 0; i < 430; i++) {
    g.fillStyle = i % 4 === 0 ? '#9fcbcf52' : '#07111960';
    g.fillRect(rand() * W, 191 + rand() * 133, rand() * 25 + 0.8, rand() * 1.9);
  }
  for (let i = 0; i < 9; i++) {
    const x = 160 + rand() * 142,
      y = 187 + rand() * 19;
    oval(g, x, y - 12, 4, 5, dark);
    g.fillStyle = dark;
    g.fillRect(x - 6, y - 8, 12, 14);
    g.fillRect(x - 4, y + 5, 3, 11);
    g.fillRect(x + 2, y + 5, 3, 11);
  }
}

function bus(g: Pen) {
  const rand = brush(85);
  oval(g, 536, 238, 274, 26, '#060f1aea');
  // Curved roof and the cream/green longitudinal bodywork.
  path(g, '#081929', 268, 93, 278, 81, 623, 36, 643, 35, 798, 51, 808, 64, 834, 179, 833, 237, 646, 262, 265, 222);
  path(
    g,
    metal(g, 38, 91, '#a4ccda', '#6796a9', '#3d6883'),
    270,
    93,
    278,
    82,
    626,
    37,
    645,
    37,
    796,
    52,
    805,
    66,
    640,
    55,
    640,
    48,
  );
  path(
    g,
    metal(g, 68, 250, '#7195ae', '#90c3cc', '#436889', '#254669', '#101f36'),
    269,
    96,
    640,
    49,
    645,
    252,
    268,
    219,
  );
  path(g, '#071b2c', 271, 99, 638, 56, 641, 167, 270, 160);
  stroke(g, '#7cf0ed', 2, 270, 95, 625, 50);
  // Warm compartment windows, silhouettes, vertical dividers, wire mesh.
  for (let j = 0; j < 8; j++) {
    const x = 275 + j * 45,
      y = 103 - j * 5.45,
      w = 41,
      h = 54 + j * 6;
    g.save();
    path(g, metal(g, y, 156, '#5b938d', '#253e51', '#0b162b'), x, y, x + w, y - 5, x + w, 158, x, 156);
    g.clip();
    path(g, '#ffd3969e', x + 1, y + 1, x + w, y - 4, x + w, y + 4, x + 1, y + 9);
    path(g, '#fcf8c4', x + 8, y + 3, x + w - 6, y - 1, x + w - 6, y + 2, x + 8, y + 5);
    const cy = y + h * 0.62;
    oval(g, x + 18, cy, 8, 10, dark);
    oval(g, x + 19, cy - 4, 10, 6, '#172538');
    oval(g, x + 18, cy + 20, 16, 15, '#121931');
    for (let i = -h; i < w + h; i += 8) {
      stroke(g, '#061627ac', 1, x + i, y - 4, x + i + h + 8, y + h + 4);
      stroke(g, '#061627ac', 1, x + i + h + 8, y - 4, x + i, y + h + 4);
    }
    stroke(g, '#2b4562', 2, x, 126 - j * 2.7, x + w, 123 - j * 2.7);
    path(g, '#ddffff33', x + 11, y - 4, x + 17, y - 4, x + 5, 163, x, 163);
    g.restore();
    stroke(g, '#aecfe594', 1.3, x - 1, 157, x + w, 158);
  }
  path(g, '#0e3d58', 269, 163, 638, 169, 641, 201, 269, 182);
  path(g, '#57c5ae', 269, 162, 638, 169, 638, 174, 269, 165);
  path(g, '#92cab5', 269, 182, 638, 201, 638, 204, 269, 184);
  g.save();
  g.translate(453, 189);
  g.transform(1, 0.04, 0, 1, 0, 0);
  print(g, '경    찰', 0, 0, 20, '#d5e1ce');
  print(g, '3 – 2', 113, 4, 13, '#a4dfd9');
  g.restore();
  for (let j = 0; j < 7; j++) stroke(g, '#07173380', 1, 287 + j * 54, 187 + j * 2.6, 287 + j * 54, 214 + j * 4.5);
  for (let j = 0; j < 6; j++) stroke(g, '#091c30', 1.5, 293, 191 + j * 3, 319, 193 + j * 3);
  path(g, '#08101e', 267, 213, 646, 244, 646, 260, 268, 221);
  for (const [x, y, scale] of [
    [332, 221, 0.74],
    [561, 239, 1],
  ] as const) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    oval(g, 0, -2, 30, 30, '#061024');
    oval(g, 4, 3, 25, 31, '#050d15');
    oval(g, -2, 0, 19, 25, '#142338');
    oval(g, -2, 0, 14, 20, '#42627a');
    oval(g, -2, 0, 12, 18, '#142533');
    oval(g, -2, 0, 7, 10, '#304759');
    stroke(g, '#687981', 1, -11, -14, -5, -18, 1, -18);
    for (let k = 0; k < 6; k++)
      oval(g, Math.cos(k * 1.047) * 9 - 2, Math.sin(k * 1.047) * 14, 1.2, 1.4, '#6d8d96');
    g.restore();
  }
  // Front grille, windshield and wipers.
  path(
    g,
    metal(g, 42, 258, '#e1eeea', '#5f9ab1', '#b8cccc', '#558196', '#33465b'),
    640,
    39,
    795,
    54,
    804,
    64,
    830,
    179,
    831,
    235,
    647,
    253,
  );
  path(g, '#071724', 644, 51, 798, 65, 823, 168, 646, 171);
  path(g, metal(g, 56, 167, '#244a65', '#335b6d', '#122734', '#071726'), 650, 58, 793, 70, 817, 162, 651, 165);
  path(g, '#a6e2ef21', 650, 58, 708, 64, 674, 164, 651, 165);
  path(g, '#d2e8e524', 734, 66, 761, 69, 711, 163, 699, 163);
  path(g, '#85e4f422', 774, 80, 791, 70, 821, 166, 758, 166);
  oval(g, 767, 126, 12, 15, dark);
  oval(g, 766, 155, 25, 18, dark);
  for (let x = 657; x < 790; x += 10)
    stroke(g, '#071523ac', 1.2, x, 59 + (x - 651) * 0.085, x + 4 + (x - 651) * 0.125, 164);
  for (let i = 0; i < 9; i++) stroke(g, '#071523bc', 1.2, 650, 68 + i * 11, 794 + i * 2.4, 79 + i * 10);
  stroke(g, dark, 3, 725, 64, 737, 164);
  for (const x of [663, 744]) {
    stroke(g, dark, 3, x, 164, x + 44, 138, x + 31, 118);
    stroke(g, dark, 3, x + 52, 156, x + 21, 95);
    stroke(g, '#9bc3cd', 1, x + 53, 156, x + 22, 95);
  }
  for (const [x, k] of [
    [641, -1],
    [812, 1],
  ] as const) {
    stroke(g, dark, 4, x, 82, x + 26 * k, 87, x + 26 * k, 100);
    g.fillStyle = dark;
    g.fillRect(x + 26 * k - 7, 94, 14, 33);
    g.fillStyle = '#638895';
    g.fillRect(x + 26 * k - 4, 97, 8, 25);
  }
  path(g, '#104566', 645, 179, 829, 173, 830, 201, 645, 211);
  path(g, '#61beae', 645, 174, 829, 170, 829, 174, 645, 180);
  print(g, '경   찰', 740, 198, 18, '#ecede2');
  path(g, '#0a192a', 645, 213, 831, 202, 832, 234, 646, 248);
  for (let y = 216; y < 235; y += 4) stroke(g, '#40586a', 1.6, 703, y, 780, y - 5);
  path(g, '#4c9076', 722, 231, 762, 228, 762, 242, 722, 245);
  print(g, '03  02', 741, 240, 9, '#eaf2e0');
  stroke(g, '#90b6b4', 2, 649, 247, 830, 233);
  for (const [x, y] of [
    [677, 226],
    [805, 216],
  ] as const) {
    path(g, '#fff6bf25', x - 10, y, x + 11, y, x + 84, 320, x - 34, 320);
    for (let i = 0; i < 62; i++) {
      g.fillStyle = '#ffeead' + (i % 2 ? '58' : '22');
      const d = rand();
      g.fillRect(x + 12 + (rand() - 0.5) * 87 * d, 257 + (x > 750 ? -10 : 0) + d * 70, rand() * 31, rand() * 3);
    }
    glow(g, x, y, 48, '#ffd683aa');
    g.fillStyle = '#fff3c2';
    g.fillRect(x - 16, y - 5, 32, 10);
    g.fillStyle = '#fff';
    g.fillRect(x - 11, y - 4, 19, 7);
  }
  for (const [x, y] of [
    [273, 166],
    [273, 182],
    [382, 205],
    [627, 224],
    [643, 48],
    [793, 60],
  ] as const) {
    g.fillStyle = '#ff9b62';
    g.fillRect(x - 3, y - 2, 7, 4);
    glow(g, x, y, 15, '#ff852680');
  }
  path(g, dark, 638, 38, 642, 23, 747, 32, 751, 46);
  path(g, '#fe473b', 641, 36, 644, 25, 681, 28, 681, 39);
  path(g, '#e8ecfa', 683, 39, 683, 28, 708, 30, 709, 41);
  path(g, '#35aeff', 711, 41, 710, 30, 745, 33, 748, 44);
  stroke(g, '#ffffe8', 2, 648, 29, 739, 36);
}

let backing: HTMLCanvasElement | undefined;
let lastDawn = false;
export function renderBusCanvas(canvas: HTMLCanvasElement, t: number, dawn = false) {
  const g = canvas.getContext('2d');
  if (!g) return;
  if (!backing || dawn !== lastDawn) {
    backing = document.createElement('canvas');
    backing.width = W * 2;
    backing.height = H * 2;
    lastDawn = dawn;
    const b = backing.getContext('2d')!;
    b.scale(2, 2);
    street(b, dawn);
    bus(b);
    const rand = brush(91);
    for (let i = 0; i < 15800; i++) {
      b.fillStyle = i % 2 ? '#0d1c312a' : '#c8dfec1a';
      b.fillRect(rand() * W, rand() * H, rand() * 1.7, 1);
    }
    const shade = b.createLinearGradient(0, 0, 490, 0);
    shade.addColorStop(0, '#030e16fc');
    shade.addColorStop(0.43, '#071620ce');
    shade.addColorStop(1, '#07162000');
    b.fillStyle = shade;
    b.fillRect(0, 0, W, H);
  }
  if (canvas.width !== W * 2 || canvas.height !== H * 2) {
    canvas.width = W * 2;
    canvas.height = H * 2;
  }
  g.drawImage(backing, 0, 0);
  g.save();
  g.scale(2, 2);
  if (!dawn) {
    g.globalCompositeOperation = 'screen';
    const pulse = Math.sin(t * 3.2);
    glow(g, 664, 31, 98, pulse > 0 ? '#ff412faa' : '#ff383350');
    glow(g, 737, 38, 104, pulse > 0 ? '#3291ff42' : '#279bffbd');
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 222; i++) {
      const x = ((i * 379 + ((i % 4) + 1) * t * 37) % 963) - 36,
        y = ((i * 277 + ((i % 4) + 1) * t * 120) % 390) - 40;
      const n = (i % 4) + 1;
      stroke(g, i % 2 ? '#b6e4f52c' : '#8fc7e533', 0.45 + 0.17 * n, x, y, x + n * 1.3, y + n * 4.5);
    }
  } else {
    glow(g, 515, 86, 420, '#f9ba5e69');
  }
  g.restore();
}

// Hand-pixelled busts: distinct brows, hairline, frames, complexion and uniform patches.
export function portrait(canvas: HTMLCanvasElement, officer: Officer, dawn = false) {
  canvas.width = 36;
  canvas.height = 36;
  const g = canvas.getContext('2d')!;
  const id = Number(officer.id.slice(1));
  const vest = officer.role === '구호병' ? '#68d9a5' : officer.rank === '수경' ? '#f6c96c' : '#7cbabc';
  const tone = ['#d78b66', '#e6a17b', '#bd7755', '#efac81'][id % 4];
  const shade = ['#945345', '#b87759', '#91513f', '#c48062'][id % 4];
  const skin = ['#ffc899', '#f7bf93', '#e69d75', '#ffce9a'][id % 4];
  const r = (color: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  if (isAbsent(officer)) {
    r('#283a40', 5, 6, 26, 25);
    r('#1f2c31', 7, 9, 22, 19);
    r('#394b4b', 3, 29, 30, 5);
    r('#273c3e', 9, 5, 18, 8);
    r('#1b2c2d', 9, 11, 18, 2);
    return;
  }
  const suit = dawn ? '#465a5b' : '#294958';
  r(dark, 6, 29, 24, 8);
  r(dark, 2, 32, 32, 4);
  r(suit, 6, 30, 24, 6);
  r(suit, 3, 33, 30, 4);
  r('#50808b', 4, 32, 5, 2);
  r(vest, 6, 32, 3, 1);
  r('#142536', 10, 28, 16, 5);
  r(dark, 14, 30, 8, 6);
  r(shade, 15, 25, 6, 6);
  r(tone, 17, 25, 4, 6);
  r(vest, 24, 34, 5, 1);
  r(dark, 7, 11, 22, 13);
  r(dark, 10, 14, 16, 13);
  r(dark, 13, 26, 10, 3);
  r(shade, 7, 17, 22, 5);
  r(shade, 10, 10, 16, 15);
  r(shade, 12, 24, 12, 3);
  r(shade, 14, 26, 8, 2);
  r(tone, 12, 11, 13, 13);
  r(tone, 14, 23, 10, 3);
  r(tone, 15, 26, 6, 1);
  r(skin, 16, 12, 9, 6);
  r(skin, 20, 17, 5, 6);
  r(skin, 12, 20, 4, 2);
  r('#ac6051', 17, 21, 2, 2);
  r(skin, 19, 19, 1, 3);
  const eye = id % 3 === 1 ? 18 : 19;
  for (const x of [12, 20]) {
    r('#351f2a', x, eye - 2, 4 + (id % 2), 1);
    r('#2b2125', x + 2, eye, 2, id % 3 === 1 ? 1 : 2);
    r(skin, x + 1, eye, 1, 1);
    r(shade, x + 1, eye + 2, 3, 1);
    if (id === 5 || id === 9 || id === 7) {
      for (const dx of [-1, 5]) r('#263340', x + dx, eye - 1, 1, 4);
      r('#263340', x, eye + 3, 5, 1);
      r('#263340', 16, eye, 4, 1);
    }
  }
  r('#743d37', 16, 24, 4, 1);
  r(shade, 20, 24 - (id % 2), 1, 1);
  if (dawn) {
    r('#111621', 8, 8, 20, 5);
    r('#18202a', 10, 6, 16, 3);
    r('#2a2a2a', 13, 5, 10, 3);
    r('#111621', 8, 11, 3, 8);
    r('#111621', 25, 11, 3, 7);
    r('#111621', 11, 10, (id % 4) + 2, 4);
    for (let i = 0; i < 7; i++) r('#111621', 9 + 2 * i, 11, 2, 1 + ((i * id) % 4));
    return;
  }
  r('#13212a', 9, 14, 2, 9);
  r('#13212a', 25, 14, 2, 9);
  r('#18232c', 10, 22, 2, 3);
  r('#18232c', 24, 22, 2, 3);
  r(dark, 6, 7, 24, 9);
  r(dark, 9, 4, 18, 12);
  r(dark, 12, 2, 12, 3);
  r('#345266', 7, 7, 22, 7);
  r('#456577', 10, 5, 16, 8);
  r('#628693', 13, 3, 10, 4);
  r('#87b7bd', 10, 5, 7, 2);
  r('#80afb7', 8, 7, 5, 3);
  r('#b5d7c9', 12, 5, 3, 1);
  r('#1c3647', 20, 5, 5, 8);
  r('#283f51', 24, 8, 4, 5);
  r('#192d3a', 7, 11, 22, 4);
  r('#061722', 5, 12, 26, 4);
  r('#6d9aa3', 6, 12, 24, 1);
  r('#7cb5c1', 6, 13, 6, 1);
  r(vest, 16, 7, 4, 4);
  r('#fdf3c9', 15, 7, 6, 1);
  if (officer.role === '구호병') {
    r('#e4faee', 17, 6, 2, 5);
    r('#e4faee', 15, 8, 6, 1);
  }
}
