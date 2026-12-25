import { brush, fill, glow, label, line, surface, type Paint } from './ground'
import { crossing, project } from './projection'
import { areas, type Point } from './world'

// Static geometry is projected once. The low walls, street lamps, vehicles
// and people drawn each frame share the same ground plane and vanishing point.
export function face(c: Paint, color: string, ...points: Point[]) {
  c.beginPath()
  c.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y)
  c.closePath()
  c.fillStyle = color
  c.fill()
}

export function floor(c: Paint, x: number, y: number, w: number, d: number, color: string, z = 0) {
  face(c, color, project(x, y, z), project(x + w, y, z), project(x + w, y + d, z), project(x, y + d, z))
}

function facade(c: Paint, x: number, y: number, w: number, z: number, h: number, color: string) {
  face(c, color, project(x, y, z), project(x + w, y, z), project(x + w, y, z + h), project(x, y, z + h))
}

function block(
  c: Paint,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  h: number,
  roof: string,
  front: string,
  left: string
) {
  const a = project(x, y, z),
    b = project(x, y + d, z),
    u = project(x, y, z + h),
    v = project(x, y + d, z + h)
  face(c, left, a, b, v, u)
  facade(c, x, y + d, w, z, h, front)
  floor(c, x, y, w, d, roof, z + h)
}

function sign(c: Paint, text: string, x: number, y: number, z: number, w: number, h: number, ink: string, bg: string) {
  const a = project(x, y, z + h),
    b = project(x + w, y, z + h),
    d = project(x, y, z)
  const width = Math.hypot(b.x - a.x, b.y - a.y),
    height = d.y - a.y
  c.save()
  c.setTransform((b.x - a.x) / width, (b.y - a.y) / width, (d.x - a.x) / height, 1, a.x, a.y)
  fill(c, 0, 0, width, height, bg)
  fill(c, 0, 0, width, 1, '#ffe7b999')
  fill(c, 0, height - 2, width, 2, '#030a186b')
  label(c, text, width * 0.5, height * 0.53, Math.min(height * 0.72, width / (text.length + 0.3)), ink)
  c.restore()
}

function building(c: Paint, x: number, y: number, w: number, h: number, shop: string, r: () => number) {
  const d = 18
  floor(c, x - 2, y - d, w + 2, d + 3, '#080d1e80')
  block(c, x, y - d, w, d, 0, h, '#414652', '#353847', '#19202e')
  block(c, x + 0.35, y - d + 0.35, w - 0.7, d - 0.7, h, 0.25, '#292f3e', '#61616a', '#646574')
  // A lip, recessed window bays and a lit or empty office behind each pane.
  const n = Math.floor((w - 1) / 2.1),
    dx = (w - 1) / n
  for (let j = 6.7; j < h - 3; j += 4) {
    facade(c, x, y, w, j - 0.5, 0.42, '#161e2f')
    facade(c, x, y, w, j - 0.1, 0.12, '#666574')
    for (let k = 0; k < n; k++) {
      const sx = x + 0.6 + k * dx
      facade(c, sx - 0.12, y, dx - 0.12, j, 3, '#090e18')
      const light = r()
      const color =
        light > 0.88
          ? '#f8c57a'
          : light > 0.78
            ? '#b18a57'
            : light > 0.64
              ? '#426382'
              : light > 0.24
                ? '#202d3b'
                : '#101a2b'
      facade(c, sx, y, dx - 0.42, j + 0.2, 2.45, color)
      facade(c, sx, y, dx - 0.42, j + 2, 0.1, '#192335bf')
      if (r() > 0.45) facade(c, sx, y, dx - 0.42, j + 0.23, r() * 1.5, '#0710267a')
    }
  }
  for (let i = 0; i < 4; i++) {
    const px = x + 1 + r() * (w - 5),
      py = y - d + 1 + i * 3
    block(c, px, py, 3, 2.1, h + 0.26, 1, '#666673', '#353a4f', '#24283a')
    floor(c, px + 0.28, py + 0.28, 2.45, 1.6, '#181f31', h + 1.29)
  }
  for (let k = 0; k < n; k++) {
    const sx = x + 0.4 + k * dx
    facade(c, sx, y, dx - 0.08, 0.1, 4.6, '#131e32')
    facade(c, sx + 0.1, y, dx - 0.25, 0.5, 3.6, r() > 0.45 ? '#c48950' : '#e4b275')
    facade(c, sx + 0.1, y, dx - 0.25, 0.5, 1 + r() * 1.8, '#291522af')
    facade(c, sx + 0.1, y, dx - 0.25, 3, 0.15, '#112133')
  }
  for (const j of [0, w * 0.6]) {
    const bw = j ? w * 0.4 : w * 0.6
    block(c, x + j, y, bw, 0.65, 4, 2.1, '#51525f', '#282638', '#202532')
    sign(
      c,
      j ? '약  국' : shop,
      x + j + 0.3,
      y + 0.67,
      4.16,
      bw - 0.6,
      1.8,
      j ? '#bd3d31' : '#fff3c7',
      j ? '#f2d9aa' : '#27485c'
    )
    const p = project(x + j + bw * 0.5, y)
    glow(c, p.x, p.y, bw * 12, 86, '#ff922d6e')
  }
  for (const sx of [x + 0.2, x + w - 0.8]) block(c, sx, y, 0.7, 0.7, 0, h, '#878488', '#555361', '#292d40')
}

function tree(c: Paint, x: number, y: number, z: number, random: () => number) {
  const p = project(x, y, z),
    s = p.scale,
    w = (28 + random() * 16) * s
  glow(c, p.x - 13, p.y + 6, w * 1.55, w * 0.93, '#07090fdd')
  const cy = p.y - 74 * s
  line(c, p.x, p.y, p.x - 3, cy, '#131725', 8 * s)
  line(c, p.x + 2, p.y - 2, p.x, cy, '#755849', 2 * s)
  for (const d of [-1, 1]) line(c, p.x, p.y - 22 * s, p.x + d * w * 0.68, cy, '#1d1721', 4 * s)
  for (let i = 0; i < 18; i++) {
    const a = random() * 6.28,
      dr = random() * 0.76 * w
    const cx = p.x + Math.sin(a) * dr,
      yy = cy + Math.cos(a) * dr * 0.74
    c.fillStyle = i < 9 ? '#0b1420' : '#13222a'
    c.beginPath()
    c.arc(cx, yy, w * 0.57, 0, 7)
    c.fill()
    for (let j = 0; j < 53; j++) {
      const theta = random() * 6.28,
        d = Math.sqrt(random()) * w * 0.58
      const xx = cx + Math.sin(theta) * d,
        b = yy + Math.cos(theta) * d
      const strength = (xx - p.x + cy - b) / w + random() * 0.83
      fill(
        c,
        Math.round(xx),
        Math.round(b),
        3 + Math.floor(random() * 4),
        3 + Math.floor(random() * 4),
        strength > 1.68
          ? '#aa8237'
          : strength > 1.27
            ? '#5b6334'
            : strength > 0.66
              ? '#354536'
              : strength > 0
                ? '#1d3431'
                : '#0d1e29'
      )
    }
  }
}

function avenue(c: Paint, r: () => number, single = false) {
  fill(c, 0, 0, 1920, 960, '#222b3b')
  // Cross street, along the camera's right axis. The narrow gaps are the
  // two real bus slots in the collision grid.
  for (const y of [12, 21, 26, 40, 46, 52, 58]) {
    for (let x = -15; x < 142; x += 7.3) floor(c, x, y, 3.6, 0.24, '#e7e9d876')
  }
  for (const y of [28.8, 29.3, 36.8, 37.3, 61, 61.5]) floor(c, -22, y, 180, 0.17, '#f6ad439e')
  for (let x = -4; x < 128; x += 8) {
    for (let y = 65; y < 115; y += 8) floor(c, x, y, 0.22, 3.8, '#dbdace77')
    for (let y = -63; y < 8; y += 8) floor(c, x, y, 0.22, 4, '#dedac783')
    for (const y of [18, 49, 68]) {
      if (y < 60 && x % 24 !== 4) continue
      const m = x + 3
      if (y === 68) {
        floor(c, m - 0.15, y, 0.3, 2.8, '#d3d1be77')
        face(c, '#d3d1be77', project(m - 1, y + 0.38), project(m + 1, y + 0.38), project(m, y - 1.5))
      } else {
        const dir = y === 18 ? -1 : 1
        floor(c, m, y, 3, 0.32, '#dad9ca89')
        const tip = dir === 1 ? m + 3 : m
        face(c, '#dedbcf89', project(tip, y - 0.92), project(tip, y + 1.24), project(tip + 1.65 * dir, y + 0.18))
      }
    }
  }
  for (const { x } of single ? [{ x: 60 }] : areas) {
    const { start, end } = crossing
    const half = single ? 16 : crossing.half
    for (let k = 0; k < (single ? 18 : 10); k++)
      floor(c, x - half + 0.35 + k * 1.8, start + 1, 1.15, end - start - 1.6, '#e8e3d473')
    for (const y of [start, end - 0.42]) floor(c, x - half, y, half * 2, 0.42, '#fff0cf8c')
  }
  for (let i = 0; i < 3800; i++) {
    const p = project(-20 + r() * 165, -20 + r() * 129)
    fill(c, p.x, p.y, r() * 68, 1 + r() * 9, i % 2 ? '#080d1e12' : '#ddddea06')
  }
  for (const [x, y] of [
    [24, 55],
    [46, 62],
    [94, 44],
    [100, 65],
    [71, 22],
    [35, 20]
  ]) {
    const p = project(x, y)
    c.beginPath()
    c.ellipse(p.x, p.y, 16 * p.scale, 9 * p.scale, -0.23, 0, 7)
    c.fillStyle = '#0d1426'
    c.fill()
    for (let j = -2; j <= 2; j++) floor(c, x - 0.68, y + j * 0.32, 1.36, 0.13, '#807971')
    for (let i = 0; i < 9; i++) {
      c.beginPath()
      c.ellipse(p.x - 90, p.y + 90, 300 + i * 4, 143 + i * 2, -0.27, 3.6, 5.9)
      c.strokeStyle = '#090d1c24'
      c.lineWidth = 2
      c.stroke()
    }
  }
  // Pools of reflected street and shop lights on patched asphalt.
  for (const [x, y] of [
    [1, 26],
    [34, 35],
    [53, 16],
    [71, 41],
    [81, 30],
    [115, 35],
    [108, 67],
    [69, 74],
    [34, 59]
  ]) {
    const p = project(x, y)
    glow(c, p.x, p.y, 191, 218, '#fa9d3d4c')
    for (let j = 0; j < 300; j++) {
      const n = r() - 0.5
      fill(c, p.x + (r() - 0.5) * 90 - 15, p.y + n * 323, 1 + Math.floor(r() ** 2 * 44), 1 + r() * 2, '#f6aa5022')
    }
  }
  for (let i = 0; i < 128000; i++) {
    const x = Math.floor(r() * 960) * 2,
      y = Math.floor(r() * 480) * 2
    fill(c, x, y, 2 + Math.floor(r() * 3) * 2, 2, i % 2 ? '#06081920' : '#dedac90d')
  }
  for (let j = 0; j < 260; j++) {
    const x = r() * 124,
      y = 13 + r() * 74
    floor(c, x, y, 0.6, 0.56, '#0b101cac')
    floor(c, x, y - 0.09, 0.55, 0.5, j % 5 ? '#f5dfae93' : '#e44b3088')
    floor(c, x + 0.04, y + 0.17, 0.36, 0.1, '#15223497')
  }
}

function statue(c: Paint) {
  for (let j = 0; j < 5; j++)
    block(c, 53 + j * 0.65, -14 + j * 0.6, 14 - j * 1.3, 12 - j * 1.2, j * 0.42, 0.42, '#807872', '#afa389', '#423f41')
  block(c, 57, -12, 6, 7, 2.1, 6.3, '#aea38f', '#a29881', '#494955')
  for (let j = 1; j < 6; j++) facade(c, 57, -5, 6, 2.1 + j, 0.065, '#534950')
  block(c, 56.5, -12.5, 7, 8, 8.4, 0.5, '#9e9179', '#756d65', '#5a5350')
  const p = project(60, -8, 8.9)
  c.save()
  c.translate(p.x, p.y)
  c.scale(1.12, 1.12)
  const metal = '#15272d'
  for (const side of [-1, 1]) {
    fill(c, side * 7 - 5, -18, 10, 20, metal)
    line(c, side * 8, -42, side * 14, -18, metal, 9)
  }
  face(c, metal, { x: -9, y: -41 }, { x: 10, y: -41 }, { x: 15, y: -10 }, { x: -15, y: -8 })
  fill(c, -9, -54, 19, 16, metal)
  fill(c, -12, -56, 24, 5, '#253638')
  fill(c, -6, -61, 14, 7, metal)
  fill(c, -13, -34, 26, 3, '#526759')
  for (let i = -10; i < 12; i += 4) line(c, i * 0.66, -30, i, -11, '#3b4841', 1)
  line(c, 11, -35, 22, 0, '#202b28', 4)
  line(c, 13, -43, 14, -23, '#72836a', 2)
  c.restore()
}

export function streetLamp(c: Paint, x: number, y: number, dir: number) {
  const p = project(x, y),
    q = project(x, y, 9),
    tip = project(x + dir * 2.3, y, 9.6)
  line(c, p.x, p.y, q.x, q.y, '#0e1726', 6 * p.scale)
  line(c, p.x + 2, p.y, q.x + 2, q.y, '#967754', 1.5 * p.scale)
  line(c, q.x, q.y, tip.x, tip.y, '#252533', 6)
  line(c, q.x, q.y - 2, tip.x, tip.y - 2, '#b18b5a', 1)
  fill(c, tip.x - 11, tip.y - 1, 22, 8, '#111729')
  glow(c, tip.x, tip.y + 8, 84, 68, '#ff9d29ae')
  glow(c, tip.x, tip.y + 8, 39, 35, '#ff9819de')
  fill(c, tip.x - 9, tip.y + 6, 18, 4, '#fff4bd')
}

function divider(c: Paint, x: number, w: number, r: () => number) {
  floor(c, x - 0.28, 30, w + 0.25, 6.85, '#0a1424d7')
  block(c, x, 30, w, 6, 0, 0.55, '#726964', '#383643', '#333242')
  floor(c, x + 0.28, 30.25, w - 0.56, 5.5, '#4c4852', 0.56)
  for (let i = 0; i < w; i += 1) floor(c, x + i, 30, 0.08, 6, '#1b233a9a', 0.57)
  for (let i = 0; i < w; i++) facade(c, x + i, 36, 0.88, 0, 0.42, i % 2 ? '#c68a38' : '#191d29')
  block(c, x + 0.6, 31.55, w - 1.2, 2.6, 0.55, 0.93, '#222c34', '#625042', '#313446')
  for (let j = 0; j < 80 * w; j++) {
    const p = project(x + 0.6 + r() * (w - 1.4), 31.55 + r() * 2.6, 1.2 + r())
    fill(c, p.x, p.y, 5, 4, ['#2d4537', '#2c3a32', '#13282a', '#435032', '#736336'][j % 5])
  }
}

// A bus is a solid object, including its roof, window reveals and light bar.
// The same model is used along the barricade and by the active vehicle.
export function coach(c: Paint, x: number, y: number, horizontal: boolean, lit: boolean) {
  const w = horizontal ? 10 : 4,
    d = horizontal ? 4 : 10
  x -= w / 2
  y -= d / 2
  floor(c, x - 0.9, y + 0.55, w + 0.9, d + 0.6, '#060b1bc9')
  block(c, x, y, w, d, 0.18, 3.64, '#d1cebb', '#cac9b3', '#888e90')
  block(c, x, y, w, d, 0.35, 1, '#224572', '#284866', '#102645')
  block(c, x, y, w, d, 1.55, 1.6, '#19252e', '#121e2f', '#091222')
  for (let i = 0.15; i < w - 0.3; i += 1.45) {
    facade(c, x + i, y + d, Math.min(w - i - 0.1, 1.3), 1.72, 1.25, '#384953')
    facade(c, x + i, y + d, Math.min(w - i - 0.1, 1.3), 2.81, 0.13, '#927e6b')
  }
  for (let i = 0.22; i < d - 0.2; i += 1.55) {
    const b = y + i
    face(c, '#263745', project(x, b, 1.64), project(x, b + 1.26, 1.64), project(x, b + 1.26, 2.97), project(x, b, 2.97))
  }
  for (const t of [0.17, 0.82]) {
    const p = project(x + (horizontal ? w * t : 0), y + (horizontal ? d : d * t), 0.44)
    c.beginPath()
    c.arc(p.x, p.y, 6, 0, 7)
    c.fillStyle = '#111722'
    c.fill()
    fill(c, p.x - 2, p.y - 2, 4, 4, '#828787')
  }
  floor(c, x + 0.25, y + 0.25, w - 0.5, d - 0.5, '#b1b1a9', 3.84)
  for (const j of [0.35, 0.7]) {
    const sx = x + w * (horizontal ? j : 0.5) - 0.85,
      sy = y + d * (horizontal ? 0.5 : j) - 0.65
    block(c, sx, sy, 1.7, 1.3, 3.84, 0.14, '#888a8b', '#555969', '#63616c')
    for (let i = 0; i < 5; i++) floor(c, sx + 0.18, sy + 0.2 + i * 0.18, 1.26, 0.08, '#444756', 4)
  }
  if (horizontal) sign(c, '경  찰', x + 3, y + d, 0.55, 3.8, 0.92, '#dae4e8', '#1a3c60')
  for (const s of [-1, 1]) {
    const bx = x + w / 2 + 0.48 * s,
      by = y + d - 0.86
    floor(c, bx - 0.42, by, 0.84, 0.45, s > 0 ? '#c53025' : '#1965af', 3.91)
    const p = project(x + w / 2 + 1.45 * s, y + d, 0.98)
    fill(c, p.x - 3, p.y - 2, 7, 4, lit ? '#fffbd4' : '#ee7146')
    if (lit) glow(c, p.x, p.y, 44, 44, '#ffb536ba')
  }
}

export function nightStreet(single = false) {
  const tile = surface(),
    c = tile.getContext('2d')!,
    r = brush(20080610)
  avenue(c, r, single)
  for (const x of [-20, 69]) {
    floor(c, x, -56, 70, 54, '#454454')
    for (let j = 0; j < 30; j++) floor(c, x, -35 + j * 1.1, 70, 0.06, '#151e33bd')
  }
  for (const x of [111, 88, 2, 23, -20]) {
    building(c, x, -14, 20, 24 + (x === 23 ? 5 : 0), x === 23 ? '세 종 서 적' : '서 울 은 행', r)
  }
  statue(c)
  for (const x of [101, 86, 70, 46, 29, 15]) coach(c, x, -2, true, false)
  for (const x of [0, 9, 18, 28, 40, 51, 71, 87, 96, 104, 114]) tree(c, x, -6, 0, r)
  for (const x of [44, 77, 14, 99]) streetLamp(c, x, 1, -1)
  // Container wall, seams and corrugated steel across the northern lanes.
  for (let i = 8; i >= 0; i--) {
    const x = 10 + i * 11.2
    floor(c, x - 1.3, 6, 12.6, 4.1, '#060a16c2')
    block(c, x, 4, 11.1, 4.5, 0, 4.5, i % 3 ? '#955543' : '#906859', i % 3 ? '#743931' : '#71504c', '#372633')
    for (let j = 0; j < 26; j++) {
      facade(c, x + j * 0.43, 8.5, 0.19, 0.22, 4.05, '#28192b8c')
      facade(c, x + j * 0.43 + 0.16, 8.5, 0.055, 0.22, 4.05, '#ffd9a14f')
      floor(c, x + j * 0.43, 4, 0.14, 4.5, '#321e3244', 4.53)
    }
    for (const z of [0.25, 4.28]) facade(c, x, 8.5, 11, 0.12 + z, 0.11, '#eca06b87')
    for (const j of [1.3, 1.7, 2.1]) facade(c, x + 9, 8.5, 1.5, j, 0.16, '#e5d49c8a')
    if (i === 1 || i === 6) sign(c, '서 울', x + 2, 8.5, 1, 5, 2.5, '#dbb895', '#663934')
  }
  if (single) {
    blockStreet(c, r)
    return tile
  }
  for (const [x, w] of [
    [0, 14],
    [32, 7],
    [43, 8],
    [69, 8],
    [81, 7],
    [106, 14]
  ])
    divider(c, x, w, r)
  for (let j = 0; j < 10; j++) floor(c, 2, 30 + j * 0.55, 9, 0.32, '#aaa18d', 0.68)
  for (const x of [107, 116]) block(c, x, 30, 0.4, 5, 0.7, 2, '#8b846f', '#2c2930', '#1d2031')
  sign(c, '⑤  광화문', 107, 35, 2.35, 9.38, 1.9, '#f7f0ca', '#135052')
  for (const x of [7, 113]) {
    const y = x === 7 ? 42 : 51
    floor(c, x - 3, y - 2.8, 6, 5.6, '#70f6cd24')
    for (const dx of [-3, 2.8]) floor(c, x + dx, y - 2.8, 0.2, 5.6, '#80f6d0bd')
    for (const dy of [-2.8, 2.6]) floor(c, x - 3, y + dy, 6, 0.2, '#80f6d0bd')
  }
  // Side streets and near rooftops frame the open square.
  for (const x of [-24, 120]) {
    floor(c, x, 10, 24, 90, '#3d3d4a')
    for (let y = 10; y < 100; y += 2) floor(c, x, y, 24, 0.07, '#1a2736')
    for (let j = 0; j < 4; j++) building(c, x + (x < 0 ? 1 : 4), 24 + j * 22, 22, 12 + j * 2, '다 방', r)
    for (let i = 0; i < 9; i++) tree(c, x < 0 ? x + 22 : x + 1, 12 + i * 9, 0, r)
  }
  floor(c, 0, 79.25, 120, 25, '#333440')
  for (let y = 79.5; y < 104; y += 1) floor(c, 0, y, 120, 0.05, '#151927')
  for (let x = 0; x < 120; x += 1.5) floor(c, x, 79.5, 0.08, 25, '#171927')
  for (const x of [113, 86, 63, 37, 11]) {
    tree(c, x, 91, 0, r)
  }
  for (const x of [14, 35, 74, 84, 108]) streetLamp(c, x, 33, x < 60 ? 1 : -1)
  const fade = c.createLinearGradient(0, 0, 0, 900)
  fade.addColorStop(0, '#16233b44')
  fade.addColorStop(0.5, '#14315408')
  fade.addColorStop(1, '#120e1926')
  c.fillStyle = fade
  c.fillRect(0, 0, 1920, 960)
  return tile
}

// Sidewalks and scenery for the 32-place street between the two vehicles.
function blockStreet(c: Paint, r: () => number) {
  for (const x of [-12, 76]) {
    floor(c, x, 9, 56, 70, '#323644')
    for (let j = 0; j < 70; j++) floor(c, x, 9 + j, 56, 0.06, '#161e2faf')
    for (let j = 0; j < 55; j += 2) floor(c, x + j, 9, 0.06, 70, '#1116288f')
  }
  for (const x of [43.6, 76]) {
    block(c, x, 10, 0.4, 43, 0, 0.14, '#a29775', '#433f44', '#524847')
    for (let j = 10; j < 50; j++) floor(c, x, j, 0.4, 0.58, '#302d35', 0.15)
  }
  for (const x of [44.35, 75.46]) floor(c, x, 10, 0.15, 40, '#f9c98e99')
  for (const x of [10, 86]) {
    building(c, x, 25, 22, 15, '서울서점', r)
    building(c, x, 49, 22, 10, '종로사진관', r)
    building(c, x, 74, 22, 13, '한빛빌딩', r)
  }
  for (const x of [37, 80]) {
    for (const y of [14, 23, 44, 54]) tree(c, x, y, 0, r)
    for (const y of [19, 41]) streetLamp(c, x, y, x < 60 ? 1 : -1)
  }
  for (const x of [34, 83]) divider(c, x, 4, r)
  for (const x of [42, 78]) coach(c, x, 33, false, true)
  for (const x of [38.5, 81.5]) {
    for (const y of [24, 39, 50]) {
      block(c, x, y, 1.5, 2.5, 0, 1.2, '#63707a', '#222930', '#2a3340')
      floor(c, x + 0.15, y + 0.16, 1.2, 2.2, '#273145', 1.21)
    }
  }
  for (let j = 0; j < 170; j++) {
    const x = 44 + r() * 32,
      y = 10 + r() * 45
    floor(c, x, y, 0.08 + r() * 0.35, 0.26, j % 5 ? '#ece2c76c' : '#ef6c4368')
  }
  for (const x of [39, 78]) {
    const p = project(x, 29)
    glow(c, p.x, p.y, 190, 165, x < 60 ? '#355fff54' : '#fe4f2c41')
  }
}
