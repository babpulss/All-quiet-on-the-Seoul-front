type Paint = CanvasRenderingContext2D;

function panel(c: Paint, path: string, fill: string | CanvasGradient, edge?: string) {
  const shape = new Path2D(path);
  c.fillStyle = fill;
  c.fill(shape);
  if (!edge) return;
  c.strokeStyle = edge;
  c.lineWidth = 1.6;
  c.stroke(shape);
}

function plate(c: Paint, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

export function rivet(c: Paint, x: number, y: number) {
  c.fillStyle = '#020712';
  c.beginPath();
  c.arc(x, y, 5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#506373';
  c.beginPath();
  c.arc(x, y - 1, 3.6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#acdbdc';
  c.fillRect(x - 2, y - 3, 3.5, .9);
}

// Local coordinates look from the back of the left shoulder toward the street.
// Mirror both body and helmet to draw the right-hand officer.
export function officer(c: Paint, left: boolean, active: boolean) {
  const rim = left ? '#92c7db' : '#ffd69b';
  const plateLight = c.createLinearGradient(0, -35, 0, 112);
  plateLight.addColorStop(0, '#405366');
  plateLight.addColorStop(.36, '#142539');
  plateLight.addColorStop(1, '#091421');
  const shell = c.createRadialGradient(54, -105, 5, 27, -54, 87);
  shell.addColorStop(0, '#4f6b7b');
  shell.addColorStop(.36, '#1b3243');
  shell.addColorStop(.76, '#091521');
  shell.addColorStop(1, '#020913');

  c.save();
  if (!left) c.scale(-1, 1);
  if (left && active) {
    // Far forearm rises behind the shoulder. The grip stays clear of the visor.
    panel(c, 'M78 95 L106 -5 L143 -14 L134 101 Q130 132 102 123Z', plateLight, '#566d81');
    c.save();
    c.translate(124, -20);
    c.rotate(.23);
    plate(c, -8, -141, 16, 173, 7, '#090f18');
    plate(c, -6, -138, 3, 109, 1, '#547082');
    plate(c, 5, -136, 2, 108, 1, '#c98068');
    plate(c, -13, -28, 26, 6, 2, '#263744');
    panel(c, 'M-19 -18 L11 -20 Q23 -17 22 -2 L17 18 L-13 20 L-24 3Z', '#0a1827', '#5e7381');
    for (let i = 0; i < 4; i++) {
      plate(c, -11, -18 + 8 * i, 28, 7, 3, '#263949');
      plate(c, -10, -18 + 8 * i, 20, 1.6, 1, '#587183');
    }
    panel(c, 'M-21 -4 Q-18 -22 0 -15 L7 -9 L-6 -1 L-11 11Z', '#172636', '#476377');
    c.restore();
  }
  panel(c, 'M-126 46 Q-89 3 -63 -3 L-45 -29 L66 -17 L73 8 Q113 25 118 78 L127 271 H-128Z', plateLight, '#435366');
  panel(c, 'M-112 32 L46 49 L32 240 H-120Z', '#090f1a');
  panel(c, 'M-110 58 L39 71 L38 80 L-110 67Z', '#d3e6c9');
  panel(c, 'M-113 74 L38 86 L38 89 L-113 77Z', '#7a9ba0');
  panel(c, 'M47 19 Q97 16 120 66 L116 125 L60 105 L40 47Z', plateLight, '#5c7683');
  panel(c, 'M52 109 L117 129 L123 161 L58 147Z', plateLight, '#334451');
  panel(c, 'M60 151 L123 165 L125 200 L65 186Z', plateLight, '#334451');
  panel(c, 'M72 44 L106 54 L99 94 L71 83Z', '#142538', '#9ebcbe');
  panel(c, 'M77 52 L100 59 L90 77 L80 73Z', '#728b93');
  panel(c, 'M13 8 L42 15 L60 209 L33 206Z', active ? '#f87844' : '#233748', '#030c17');
  panel(c, 'M15 32 L49 35 L52 72 L18 68Z', '#283b48', '#718591');
  panel(c, 'M20 38 L45 40 L47 50 L22 48Z M22 55 L48 57 L48 64 L23 62Z', '#040c16');
  rivet(c, 84, 27);
  rivet(c, 100, 111);
  // Shatter-resistant visor, shell, wet seal, ear flap and the numbered band.
  panel(c, 'M53 -91 L91 -75 Q101 -40 82 -14 L62 -11Z', '#40768799', rim);
  panel(c, 'M60 -84 L85 -77 L91 -70 L55 -73Z M85 -68 L94 -58 L90 -40Z', '#c9f5ff9c');
  panel(c, 'M-72 -47 C-75 -143 59 -150 77 -76 L87 -63 L70 -58 Q75 0 47 4 L-33 -4 L-60 9Z', shell, rim);
  panel(c, 'M-61 -84 Q-22 -137 34 -107 Q-16 -113 -61 -84Z M10 -104 L44 -96 L56 -86Z', '#91d3db72');
  panel(c, 'M-69 -48 L47 -42 L46 -33 L-69 -38Z', '#c8dbca');
  panel(c, 'M-68 -33 L51 -27 L50 -20 L-68 -27Z', '#18314a');
  panel(c, 'M-69 -10 Q-10 -18 65 -5 L58 11 Q13 3 -64 11Z', '#07111c', '#3c586b');
  panel(c, 'M54 -66 L79 -64 L69 -25 L50 -23 L49 -51Z', '#182c3d', '#436779');
  rivet(c, 62, -51);
  rivet(c, -47, -22);
  c.translate(-13, -67);
  c.rotate(.073);
  plate(c, -27, -12, 54, 24, 2, '#dfecdb');
  if (!left) c.scale(-1, 1);
  c.fillStyle = '#0c192a';
  c.textAlign = 'center';
  c.font = '900 21px sans-serif';
  c.fillText(left ? '02' : '04', 0, 8);
  c.restore();
}

// A glove wraps each vertical handle. Move the forearm to the shoulder strap
// instead while grabbing a teammate.
export function grip(c: Paint, x: number, y: number, scale: number, left: boolean, reaching: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(left ? scale : -scale, scale);
  if (reaching) c.rotate(-.83);
  const leather = c.createLinearGradient(-38, -30, 22, 38);
  leather.addColorStop(0, '#415768');
  leather.addColorStop(.3, '#1c3042');
  leather.addColorStop(1, '#040b14');
  panel(c, 'M-48 7 L15 53 L-165 523 L-448 523Z', leather, '#344858');
  panel(c, 'M-99 72 L-7 113 L-14 137 L-124 94Z M-132 107 L-21 154 L-32 184 L-163 145Z', '#101e2d', '#304553');
  panel(c, 'M-60 16 L18 50 L-1 99 L-93 59Z', '#061322', '#6e8893');
  panel(c, 'M-64 24 L12 56 L9 65 L-71 32Z', '#344e5f');
  panel(c, 'M-53 33 C-68 -21 -28 -43 5 -50 L29 -14 L5 50 L-19 56Z', leather, '#647885');
  panel(c, 'M-41 0 L-19 -27 L2 12 L-9 36 L-39 25Z', '#111d2c', '#3d5664');
  panel(c, 'M-31 -16 C-47 -38 -2 -59 16 -51 L31 -36 L7 -23Z', leather, '#657d89');
  for (let i = 0; i < 4; i++) {
    const top = -34 + i * 18;
    const start = -14 - 4 * Math.sin(i);
    plate(c, start - 2, top - 2, 51 - 2 * i, 21, 8, '#020913');
    plate(c, start, top, 47 - 2 * i, 16, 7, '#21394a');
    plate(c, start + 3, top + 2, 35 - 2 * i, 1.7, 1, '#6d818a');
    plate(c, start + 3, top + 6, 35 - 2 * i, 8, 3, '#112433');
    plate(c, start + 26, top + 3, 2, 12, 1, '#06101c');
  }
  c.restore();
}

export function raincoat(c: Paint, variant: number, stride: number) {
  const ochre = variant % 4 === 0;
  const fabric = c.createLinearGradient(-25, -95, 24, -83);
  fabric.addColorStop(0, ochre ? '#c08422' : '#34566d');
  fabric.addColorStop(.44, ochre ? '#815420' : '#0f2332');
  fabric.addColorStop(1, ochre ? '#533821' : '#061323');
  const edge = ochre ? '#ffc564' : '#77a9c4';
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 8, -47);
    c.rotate(.19 * stride * side);
    panel(c, 'M-10 -7 L9 -7 L6 41 L11 45 L11 49 L-8 49 L-6 30Z', '#081321', '#283949');
    c.restore();
  }
  panel(c, 'M-23 -38 L-18 -72 L-24 -91 Q-20 -99 -7 -101 L10 -101 Q23 -98 24 -86 L18 -65 L24 -37 L14 -31 L-1 -36 L-13 -32Z', fabric, edge);
  panel(c, 'M-17 -57 L-6 -69 L-14 -46Z M17 -71 L7 -59 L14 -63Z M-10 -93 L5 -87 L2 -76Z', '#7badc244');
  panel(c, 'M-17 -100 Q-14 -127 4 -123 Q18 -119 16 -99 L10 -90 L-10 -94Z', fabric, edge);
  panel(c, 'M-11 -109 Q3 -122 12 -106 L7 -95 L-4 -94Z', '#091520');
  panel(c, 'M-9 -104 L8 -105 L6 -97 L-4 -96Z', '#977664');
  panel(c, 'M-8 -98 L3 -95 L0 -85 L-15 -93Z', fabric);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(18, -87);
    c.rotate(stride * side * .17);
    panel(c, 'M-5 -5 Q3 -10 7 1 L10 17 L-3 26 L-16 12 L-12 5 L-1 9Z', fabric, edge);
    panel(c, 'M-17 12 L-22 4 L-19 -3 L-16 2 L-12 -1 L-10 4 L-12 10Z', '#b89177');
    c.restore();
  }
}

export function fallenCoat(c: Paint, coat: string, edge: string, officer: boolean) {
  panel(c, 'M-10 -14 L54 -30 L112 -19 L128 -24 L136 -13 L124 -3 L61 -7 L39 9 L88 14 L97 22 L91 28 L28 22 L0 18Z', '#102132', '#344a61');
  panel(c, 'M-49 -12 Q-15 -36 45 -23 L53 -2 L38 18 L-18 24 L-43 15Z', coat, edge);
  panel(c, 'M9 -23 L16 -7 L1 10 L36 4 L40 11 L10 14 L-15 11Z', '#1f344452');
  panel(c, 'M-39 -24 Q-67 -38 -75 -9 Q-79 20 -48 22 Q-22 19 -26 -8Z', coat, edge);
  if (officer) {
    panel(c, 'M-75 -5 L-28 -15 L-26 -8 L-73 1Z', '#b5d6de');
  }
  panel(c, 'M-66 3 Q-58 -10 -37 -4 L-31 6 L-40 15 L-57 14Z', '#1a202c');
  panel(c, 'M-58 7 L-44 1 L-34 7 L-44 13 L-54 12Z', '#bf9985');
  panel(c, 'M-20 7 L-1 10 L8 25 L-9 34 L-26 19Z', coat, edge);
  if (!officer) {
    c.strokeStyle = '#e1eff7cc';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(-91, 23, 6, 0, Math.PI * 2);
    c.arc(-76, 26, 6, 0, Math.PI * 2);
    c.lineTo(-66, 30);
    c.stroke();
  }
}
