import {
  getEffectiveSectorPosture,
  isBarricadeBlockingSector,
  mulberry32,
  type SectorId,
  type SimState
} from './sim'

export const locations = ['외곽', '육교 아래', '지하철 계단', '중앙 차벽', '방송차 광장', '서측 골목']
type C = CanvasRenderingContext2D

function box(c: C, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function lamp(c: C, x: number, y: number, color: string, size: number) {
  const glow = c.createRadialGradient(x, y, 1, x, y, size)
  glow.addColorStop(0, color)
  glow.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = glow
  c.fillRect(x - size, y - size, 2 * size, 2 * size)
}
function bus(c: C, x: number, y: number) {
  box(c, x - 1, y + 3, 118, 30, '#19202b')
  box(c, x, y, 116, 29, '#9fa69c')
  box(c, x + 1, y + 4, 114, 13, '#182232')
  for (let a = 0; a < 10; a++) {
    box(c, x + 3 + a * 11, y + 5, 9, 6, a % 3 ? '#415367' : '#687479')
    box(c, x + 12 + a * 11, y + 5, 1, 12, '#bbb9a8')
  }
  box(c, x, y + 19, 116, 5, '#1c476d')
  box(c, x + 19, y + 26, 11, 7, '#131f27')
  box(c, x + 88, y + 26, 11, 7, '#131f27')
  box(c, x + 42, y + 19, 24, 2, '#eec15a')
  box(c, x + 114, y + 19, 3, 3, '#ff6f43')
}

// Static city plates are drawn once, with different landmarks visible through each lens.
function street(id: SectorId) {
  const layer = document.createElement('canvas')
  layer.width = 360
  layer.height = 190
  const c = layer.getContext('2d')!
  const rand = mulberry32(908 + id)
  box(c, 0, 0, 360, 190, '#273340')
  for (let i = 0; i < 1400; i++)
    box(c, rand() * 360, rand() * 190, rand() * 18 + 1, 1, rand() > 0.5 ? '#8d958f1c' : '#00000016')
  for (let i = 0; i < 15; i++) box(c, 55 + i * 17, 91, 11, 11, '#99afb255')
  for (let a = -2; a <= 2; a++) {
    for (let i = 0; i < 7; i++)
      box(c, 178 + a * (39 + i * 4), 32 + i * 26, 2, 16, a === 0 ? '#9a8654' : '#bdc4ae5c')
  }
  for (const side of [0, 1]) {
    c.save()
    if (side) {
      c.translate(360, 0)
      c.scale(-1, 1)
    }
    c.transform(1, 0, -0.28, 1, 0, 0)
    const w = id === 5 ? 129 : id === 1 ? 87 : 65
    box(c, 0, 0, w + 12, 198, '#545a60')
    box(c, w + 9, 0, 3, 198, '#aca782')
    for (let i = 0; i < 4; i++) {
      const y = i * 48
      box(c, 0, y, w, 46, '#121e2a')
      box(c, 0, y, w - 4, 31, '#35434b')
      for (let j = 0; j < 7; j++) box(c, w - 9 - j * 10, y + 5, 7, 10, rand() > 0.5 ? '#af976b' : '#182430')
      box(c, 0, y + 22, w - 2, 2, '#627075')
      box(c, w - 43, y + 30, 39, 11, i % 2 ? '#667e7b' : '#925445')
      c.fillStyle = '#eddbc2'
      c.font = 'bold 8px sans-serif'
      c.fillText(['사진관', '인쇄소', '약  국', '서  점'][i], w - 39, y + 38)
    }
    c.restore()
  }
  if (id === 1) {
    box(c, 0, 4, 360, 29, '#394e59')
    box(c, 0, 22, 360, 9, '#809699')
    for (let i = 0; i < 42; i++) box(c, i * 9, 10, 2, 15, '#9eacb3')
    for (const x of [89, 257]) {
      box(c, x, 31, 14, 35, '#101c26')
      box(c, x, 31, 9, 33, '#68717a')
    }
    box(c, 117, 21, 66, 14, '#246059')
    c.fillStyle = '#edeedf'
    c.font = 'bold 10px sans-serif'
    c.fillText('← 광화문', 125, 31)
  }
  if (id === 2) {
    box(c, 183, 12, 92, 64, '#1a212b')
    for (let i = 0; i < 12; i++) box(c, 187, 20 + 4 * i, 84, 2, '#868c8c')
    for (const x of [181, 227, 273]) box(c, x, 20, 3, 53, '#bdc8c4')
    box(c, 175, 8, 109, 20, '#336254')
    box(c, 179, 10, 104, 14, '#517e70')
    c.fillStyle = '#f7f5ca'
    c.font = 'bold 10px sans-serif'
    c.fillText('④  지하철 입구', 193, 21)
  }
  if (id === 4) {
    box(c, 105, 4, 154, 49, '#0c1725')
    box(c, 115, 11, 132, 28, '#dbd4bf')
    box(c, 115, 12, 132, 6, '#b45743')
    c.font = 'bold 12px serif'
    c.fillStyle = '#30292d'
    c.fillText('시 민 발 언 대', 146, 33)
    for (let i = 0; i < 8; i++) lamp(c, 105 + i * 22, 48, i % 2 ? '#ffcc79cc' : '#99cbffdd', 26)
  }
  for (let i = 0; i < 14; i++) {
    const x = rand() * 360,
      y = rand() * 190
    lamp(c, x, y, '#fcc87025', 25)
    box(c, x - 2, y, 3, 2, '#ffde9d')
  }
  return layer
}

function pedestrian(
  c: C,
  x: number,
  y: number,
  scale: number,
  clothes: string,
  umbrella: boolean,
  phase: number
) {
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.scale(scale, scale)
  box(c, -4, -2, 8, 3, '#0e171e88')
  box(c, -2, -6, 2, 6 - Math.max(0, phase), '#101622')
  box(c, 1, -6, 2, 6 + Math.min(0, phase), '#101622')
  box(c, -3, -11, 6, 7, clothes)
  box(c, -4, -10, 1, 5, clothes)
  box(c, 3, -10, 1, 5, clothes)
  box(c, -3, -11, 2, 7, '#ffffff35')
  box(c, 0, -7, 3, 3, '#09131a44')
  box(c, -2, -14, 4, 4, '#b08365')
  box(c, -2, -15, 4, 3, '#191c24')
  box(c, -1, -15, 2, 1, '#6e6862')
  if (umbrella) {
    box(c, -6, -14, 12, 4, clothes)
    box(c, -4, -16, 8, 8, clothes)
    box(c, -2, -17, 4, 2, clothes)
    box(c, -4, -16, 3, 7, '#ffffff40')
    box(c, 2, -14, 3, 5, '#00000042')
  }
  c.restore()
}

const coats = ['#a3584e', '#ccd7d9', '#46576d', '#66879a', '#262b34', '#899884', '#292b32', '#8b7380']
const images = new Map<SectorId, HTMLCanvasElement>()

export function feed(c: C, g: SimState, id: SectorId, clock: number, noise: boolean, tv: boolean) {
  const rand = mulberry32(147 + id),
    rain = mulberry32(Math.floor(clock * 13) + id)
  if (noise) {
    box(c, 0, 0, 360, 190, '#192e38')
    for (let i = 0; i < 1800; i++)
      box(
        c,
        rain() * 360,
        rain() * 190,
        2 + rain() * 18,
        rain() * 3,
        rain() > 0.5 ? '#d7e7d064' : '#0e211ca1'
      )
    box(c, 0, (clock * 110) % 196, 360, 4, '#e7ffff33')
    return
  }
  if (!images.has(id)) images.set(id, street(id))
  c.drawImage(images.get(id)!, 0, 0)
  const s = g.sectors[id],
    posture = getEffectiveSectorPosture(g, id)
  const blocked = isBarricadeBlockingSector(g, id)
  const open = posture === 'OPEN' || posture === 'NONE'
  const start = blocked ? 72 : id === 2 ? 76 : 57
  const flash = Math.sin(clock * 6)
  if (blocked) {
    bus(c, 61, 34)
    bus(c, 182, 34)
    lamp(c, 175, 51, flash > 0 ? '#ff443bb0' : '#195fffad', 32)
  }
  if (posture !== 'NONE') {
    for (let n = 0; n < 24; n++) {
      if (open && n >= 8 && n <= 15) continue
      const x = 77 + n * 9,
        y = start + (posture === 'ANGLE' ? (n - 12) * 0.68 : 0)
      pedestrian(c, x, y, 1, '#223b54', false, 0)
      box(c, x - 3, y - 16, 6, 4, '#587799')
      box(c, x - 2, y - 16, 4, 1, '#caeaff')
      box(c, x - 4, y - 9, 8, 10, '#829fb8')
      box(c, x - 4, y - 5, 8, 2, '#143457')
    }
  }
  const moving = open || posture === 'ANGLE'
  const speed = (blocked ? 1 : moving ? 10 : 1.5) * (g.paused ? 0 : 1)
  const soldiers = g.platoons
  const isolated = Object.values(soldiers).find((p) => p.isolatedSector === id)
  const total = Math.round(s.density * 2.7)
  const rows = Array.from({ length: total }, () => {
    const x = rand(),
      t = (rand() * 154 + clock * speed) % 154
    const y = start + (moving && Math.abs(x - 0.5) < 0.14 && !blocked && id !== 4 ? -32 : 6) + t
    const width = (id === 5 ? 112 : 198) + (y - start) * 0.47
    return {
      x: 180 + (x - 0.5) * width + Math.sin(clock * 2 + x * 30) * 2,
      y,
      coat: rand() < s.returningRatio * 0.55 ? '#efbf4a' : coats[Math.floor(rand() * coats.length)],
      rain: rand() > 0.8
    }
  })
  rows.sort((a, b) => a.y - b.y)
  for (const p of rows) {
    if (p.y > 205) continue
    pedestrian(c, p.x, p.y, 0.9 + (p.y - 30) / 166, p.coat, p.rain, Math.sin(clock * 8 + p.x) * 2)
  }
  if (isolated) {
    for (let i = 0; i < 4; i++) {
      pedestrian(c, 116 + i * 10, 128 + (i % 2) * 8, 1.3, '#408fae', false, 0)
      if (flash > 0) lamp(c, 116 + i * 10, 112 + (i % 2) * 8, '#f4fffffe', 13)
    }
  }
  for (let i = 0; i < 210; i++) {
    box(c, rain() * 360, rain() * 190, 1, rain() * 7, '#b3e2f931')
  }
  lamp(c, 15, 124, '#ffc7776b', 90)
  lamp(c, 306, 160, '#768ff871', 112)
  if (tv) lamp(c, 193, 30, '#ffe59836', 100)
  if (s.crushPressure > 65 && Math.sin(clock * 4) > 0) box(c, 0, 0, 360, 190, '#ff6b5319')
}
