// Paint the skyline, street furniture, back rows and wet reflections just once.
// The live people, lights, rain and visor move on top of this layer.
type Paint = CanvasRenderingContext2D;
const tau = Math.PI * 2;

function glow(c: Paint, x: number, y: number, size: number, color: string, strength = 1) {
  const light = c.createRadialGradient(x, y, 0, x, y, size);
  light.addColorStop(0, 'rgba(' + color + ',' + strength + ')');
  light.addColorStop(.22, 'rgba(' + color + ',' + strength * .52 + ')');
  light.addColorStop(1, 'rgba(' + color + ',0)');
  c.fillStyle = light;
  c.fillRect(x - size, y - size, 2 * size, 2 * size);
}

function line(c: Paint, stroke: string, width: number, x: number, y: number, endX: number, endY: number) {
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(endX, endY);
  c.stroke();
}

function lamp(c: Paint, x: number, y: number, arm: number, size: number, warm: boolean) {
  const bulbX = x + arm;
  const light = warm ? '255,156,57' : '96,226,255';
  line(c, '#0b1720', 5 * size, x, 295, x, y + 21);
  line(c, '#a7c7c9a0', size, x + 2, 295, x + 2, y + 21);
  c.beginPath();
  c.moveTo(x, y + 31);
  c.quadraticCurveTo(x, y - 3, bulbX, y);
  c.lineWidth = 4 * size;
  c.strokeStyle = '#08171d';
  c.stroke();
  c.fillStyle = '#0d1a23';
  c.beginPath();
  c.ellipse(bulbX, y, 19 * size, 6 * size, 0, 0, tau);
  c.fill();
  glow(c, bulbX, y + 2, 160 * size, light, .47);
  glow(c, bulbX, y + 4, 45 * size, light, .94);
  glow(c, bulbX, y + 4, 22 * size, '255,248,206');
  c.fillStyle = '#ffffef';
  c.beginPath();
  c.ellipse(bulbX, y + 3, 14 * size, 2.6 * size, -.015, 0, tau);
  c.fill();
  line(c, '#fff5c485', .8, bulbX - 66 * size, y + 3, bulbX + 66 * size, y + 3);
}

function umbrella(c: Paint, x: number, y: number, scale: number, warm: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.rotate(.17 * Math.cos(x));
  line(c, '#100f15', 2, 0, 44, 0, -5);
  c.beginPath();
  c.moveTo(-39, 21);
  c.bezierCurveTo(-32, -6, 26, -8, 39, 21);
  for (let i = 0; i < 4; i++) c.quadraticCurveTo(30 - i * 19.5, 16, 19.5 - i * 19.5, 21);
  const cloth = c.createLinearGradient(0, 0, 0, 23);
  cloth.addColorStop(0, warm ? '#cf713c' : '#64848e');
  cloth.addColorStop(.33, warm ? '#763824' : '#254258');
  cloth.addColorStop(1, warm ? '#2b151d' : '#071925');
  c.fillStyle = cloth;
  c.fill();
  c.strokeStyle = warm ? '#ffae67' : '#95cdd4';
  c.lineWidth = .85;
  c.stroke();
  for (const dx of [-19, 0, 19]) {
    c.beginPath();
    c.moveTo(0, 1);
    c.quadraticCurveTo(dx * .75, 5, dx, 20);
    c.strokeStyle = '#ebf8ff52';
    c.stroke();
  }
  c.restore();
}

export function streetBackdrop(width: number, height: number, dpr: number) {
  const surface = document.createElement('canvas');
  surface.width = Math.ceil((width + 80) * dpr);
  surface.height = Math.ceil((height + 80) * dpr);
  const c = surface.getContext('2d')!;
  c.scale(dpr, dpr);
  c.translate(40, 40);
  c.scale(width / 1280, height / 720);
  let seed = 317;
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223;
    return (seed >>> 0) / 4294967296;
  }
  const sky = c.createLinearGradient(0, 0, 0, 310);
  sky.addColorStop(0, '#071927');
  sky.addColorStop(.53, '#184159');
  sky.addColorStop(.86, '#75aaa9');
  sky.addColorStop(1, '#ffc58d');
  c.fillStyle = sky;
  c.fillRect(-200, -150, 1680, 530);

  // Distant rooftops are seen through the humid air.
  for (let i = 0; i < 39; i++) {
    const x = i * 35;
    const roof = 182 + random() * 74;
    c.fillStyle = i % 2 ? '#274559a0' : '#31566c95';
    c.fillRect(x, roof, 42 + random() * 40, 130);
    for (let j = 0; j < 11; j++) {
      c.fillStyle = j % 3 === 0 ? '#ffcb7077' : '#bfebea66';
      c.fillRect(x + random() * 36, roof + 4 + Math.floor(random() * 9) * 8, 5, 2);
    }
  }

  // Office towers with receding glass façades and warm pockets of light.
  for (const [x, y, w, slope] of [
    [465, 148, 95, 20], [334, 93, 145, 42], [212, 12, 170, 48],
    [42, 39, 202, 66], [-155, -37, 282, 58],
    [723, 129, 96, -16], [827, 65, 138, -32], [945, 108, 102, -32],
    [1069, 17, 152, -38], [1206, -25, 234, -62],
  ]) {
    c.save();
    c.translate(x, y);
    c.transform(1, slope / w, 0, 1, 0, 0);
    const wall = c.createLinearGradient(0, 0, w, 0);
    wall.addColorStop(0, '#0b2233');
    wall.addColorStop(.65, '#102638');
    wall.addColorStop(1, '#07131e');
    c.fillStyle = wall;
    c.fillRect(0, 0, w, 360);
    c.fillStyle = '#061621';
    c.fillRect(12, -7, w * .52, 10);
    c.fillRect(36, -27, 1.2, 27);
    c.fillRect(44, -16, 2, 18);
    glow(c, 36, -27, 8, '255,45,30', .92);
    line(c, '#4d97af', 1.4, 0, 0, w, 0);
    const spacing = w < 120 ? 10 : 16;
    for (let col = 3; col < w - 4; col += spacing) {
      c.fillStyle = '#38728730';
      c.fillRect(col - 2, 1, 1, 340);
      for (let row = 8; row < 322 - y; row += spacing * .91) {
        const lit = random();
        c.fillStyle = lit < .72 ? '#06131d88' : lit < .84 ? '#3b808eab' :
          lit < .95 ? '#b2edffd6' : '#ffbe69';
        c.fillRect(col, row, spacing * .69, spacing * .44);
        if (lit > .84) {
          c.fillStyle = '#fff6bbae';
          c.fillRect(col, row, spacing * .69, .8);
        }
      }
    }
    c.restore();
  }

  const mist = c.createLinearGradient(0, 72, 0, 310);
  mist.addColorStop(0, '#23557300');
  mist.addColorStop(.6, '#529ab24b');
  mist.addColorStop(1, '#ffc06bcb');
  c.fillStyle = mist;
  c.fillRect(-200, 72, 1680, 238);

  c.strokeStyle = '#081723aa';
  c.lineWidth = 1.5;
  for (const y of [-12, 0, 19]) {
    c.beginPath();
    c.moveTo(-10, y + 42);
    c.quadraticCurveTo(710, 290 + y, 1420, y - 34);
    c.stroke();
  }

  // Overhead signal and green street marker.
  line(c, '#0b1f2c', 8, 1020, 296, 1020, 91);
  line(c, '#0f2330', 5, 1017, 104, 599, 130);
  line(c, '#0f2330', 2, 1017, 93, 727, 122);
  c.save();
  c.translate(750, 121);
  c.rotate(-.06);
  c.fillStyle = '#10443a';
  c.fillRect(0, 0, 116, 38);
  c.strokeStyle = '#8bdcb9';
  c.lineWidth = 1.5;
  c.strokeRect(2, 2, 112, 34);
  c.fillStyle = '#faffea';
  c.textAlign = 'center';
  c.font = '700 19px "Apple SD Gothic Neo", sans-serif';
  c.fillText('세 종 로', 69, 26);
  line(c, '#dcfff1', 2, 20, 28, 20, 9);
  line(c, '#dcfff1', 2, 20, 9, 14, 16);
  line(c, '#dcfff1', 2, 20, 9, 26, 16);
  for (const dx of [-131, 156]) {
    c.fillStyle = '#02111a';
    c.beginPath();
    c.roundRect(dx, 3, 78, 27, 4);
    c.fill();
    for (let i = 0; i < 3; i++) {
      c.fillStyle = i === 0 ? '#ff4b37' : '#1a3843';
      c.beginPath();
      c.arc(dx + 14 + i * 25, 16, 8.2, 0, tau);
      c.fill();
    }
    glow(c, dx + 14, 16, 52, '255,41,11', .72);
    glow(c, dx + 14, 16, 8, '255,228,142');
  }
  c.restore();

  for (const sign of [[1150, 75, '사진관'], [259, 83, '세종약국']] as const) {
    const [x, y, name] = sign;
    c.fillStyle = '#391d2e';
    c.fillRect(x, y, 34, 24 * name.length + 16);
    c.font = '800 20px "Apple SD Gothic Neo", sans-serif';
    c.textAlign = 'center';
    for (let i = 0; i < name.length; i++) {
      glow(c, x + 17, y + 22 + 24 * i, 36, '255,69,13', .77);
      c.fillStyle = '#ffdeb0';
      c.fillText(name[i]!, x + 17, y + 26 + 24 * i);
    }
  }

  lamp(c, 337, 101, 81, 1.25, true);
  lamp(c, 525, 198, 51, .8, false);
  lamp(c, 886, 222, -34, .56, false);
  lamp(c, 1101, 169, -97, 1.44, true);
  lamp(c, 1198, 103, 49, .86, false);
  glow(c, 739, 280, 191, '255,170,65', .64);
  glow(c, 911, 279, 162, '255,106,26', .69);

  // Rain-streaked asphalt and the long, broken highlights cast by the lamps.
  const road = c.createLinearGradient(0, 290, 0, 735);
  road.addColorStop(0, '#386272');
  road.addColorStop(.3, '#103041');
  road.addColorStop(1, '#06121a');
  c.fillStyle = road;
  c.fillRect(-200, 290, 1680, 600);
  for (const x of [70, 269, 408, 575, 636, 743, 859, 937, 1004, 1212]) {
    const tint = x === 575 || x === 859 || x === 70 ? '115,225,255' :
      x === 636 || x === 937 ? '255,66,25' : '255,176,69';
    for (let i = 0; i < 350; i++) {
      const depth = random() ** 1.6;
      const center = x + (x - 640) * depth * .17;
      const spread = (45 + depth * 150) * (random() + random() - 1);
      c.fillStyle = 'rgba(' + tint + ',' + ((1 - depth) * random() * .77) + ')';
      c.fillRect(center + spread, 297 + depth * 263, random() * (16 + depth * 27), .5 + random() * 2);
    }
  }

  // Back rows, umbrellas and candles. Leave the foreground free for moving people.
  for (let row = 0; row < 3; row++) {
    const size = .56 + row * .37;
    for (let x = -128; x < 1408; x += random() * 9 + 9 * size) {
      const y = 290 + row * 7 - (12 + random() * 24) * size;
      const amber = random() < .13;
      c.fillStyle = amber ? '#684525' : row === 0 ? '#273540' : row === 1 ? '#142536' : '#09131d';
      c.strokeStyle = amber ? '#ffc268' : random() < .55 ? '#548695' : '#f89650';
      c.lineWidth = .85;
      c.beginPath();
      c.ellipse(x, y, 6 * size, 8 * size, 0, 0, tau);
      c.fill();
      c.beginPath();
      c.ellipse(x, y, 6 * size, 8 * size, 0, 3.3, 5.95);
      c.stroke();
      c.beginPath();
      c.moveTo(x - size * 12, 302 + row * 9);
      c.lineTo(x - size * 11, y + size * 12);
      c.quadraticCurveTo(x, y - size * 3, x + size * 11, y + size * 12);
      c.lineTo(x + size * 12, 302 + row * 9);
      c.fill();
      if (random() < .51) {
        const height = y - 8 - random() * 22;
        line(c, '#12212b', size * 3, x + 9, y + 18, x + 16, height);
        glow(c, x + 16, height, 15 * size, '255,124,32', .92);
        c.fillStyle = '#fff4be';
        c.fillRect(x + 15, height - 3, 2 * size, 4 * size);
      }
    }
  }
  for (const x of [37, 179, 370, 506, 673, 762, 942, 1056, 1178, 1255]) {
    umbrella(c, x, 214 + random() * 45, .74 + random() * .7, x === 942 || x === 506);
  }
  return surface;
}
