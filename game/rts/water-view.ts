import type { Sprites } from '../../art/units/sprites'
import { brush, fill, glow, line, type Paint } from '../ground'
import { project } from '../projection'
import { clamp, type Point } from '../world'
import { open } from './nav'
import { sprayRadius, sprayTicks, travelTicks } from './water'

const parked = project(49, 11.1)
const size = parked.scale * 0.8
const heading = Math.PI / 4
const blue = '#99eaff'

// The truck stays behind the rear line. Follow the nozzle in the
// original 12-frame turret sheet rather than emitting from the cab.
export function truck(c: Paint, sprites: Sprites, target?: Point) {
  const aim = target && project(target.x, target.y)
  const angle = aim ? Math.atan2(aim.x - parked.x, 2 * (aim.y - parked.y)) - heading : 0
  const frame = (Math.round(Math.asin(clamp(angle / 0.93, -1, 1)) * 11 / (2 * Math.PI)) + 11) % 11
  const turn = heading + Math.sin(2 * Math.PI * frame / 11) * 0.93
  sprites.draw(c, 'water', 'act', 3, 0, parked.x, parked.y, size, { frame })
  return {
    x: parked.x + (25 * Math.sin(turn) - 4.4) * size,
    y: parked.y + (12.5 * Math.cos(turn) - 55) * size
  }
}

export function sprayMark(c: Paint, at: Point, aiming: boolean) {
  const p = project(at.x, at.y)
  const valid = open(at.x, at.y)
  const color = valid ? blue : '#ff695b'
  c.save()
  c.beginPath()
  for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32
    const rim = project(at.x + sprayRadius * Math.cos(a), at.y + sprayRadius * Math.sin(a))
    c.lineTo(rim.x, rim.y)
  }
  c.closePath()
  c.fillStyle = color + (aiming ? '32' : '12')
  c.fill()
  c.lineWidth = 3
  c.strokeStyle = '#07111caa'
  c.stroke()
  c.setLineDash(aiming ? [7, 4] : [3, 6])
  c.lineWidth = 1.6
  c.strokeStyle = color
  c.stroke()
  c.setLineDash([])
  if (aiming) {
    for (const sign of [-1, 1]) {
      line(c, p.x + 4 * sign, p.y, p.x + 13 * sign, p.y, color)
      line(c, p.x, p.y + 4 * sign, p.x, p.y + 13 * sign, color)
    }
  }
  c.restore()
}

export function sprayJet(c: Paint, from: Point, at: Point, age: number) {
  if (age < 0) return
  const end = project(at.x, at.y)
  const start = Math.max(0, (age - sprayTicks) / travelTicks)
  const stop = Math.min(1, age / travelTicks)
  // Each drop follows the same arc, with a wider spray near the ground.
  const rnd = brush(147)
  const point = (u: number) => ({
    x: from.x + (end.x - from.x) * u,
    y: from.y + (end.y - from.y) * u - 232 * u * (1 - u)
  })
  c.save()
  if (start < stop) {
    const a = point(start), b = point(stop)
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 116 * (stop - start) ** 2, b.x, b.y)
    c.strokeStyle = '#6dbbffaa'
    c.lineWidth = 5
    c.stroke()
    c.strokeStyle = '#d3faff'
    c.lineWidth = 1.8
    c.stroke()
  }
  for (let i = 0; i < 240; i++) {
    const u = (age / travelTicks + rnd()) % 1
    const dx = rnd() - 0.5, dy = rnd() - 0.5
    if (u < start || u > stop) continue
    const q = point(u), spread = 4 + 25 * u ** 3
    fill(c, Math.round(q.x + dx * spread), Math.round(q.y + dy * spread), 2, 2, '#c7f6ffbf')
  }
  if (age >= travelTicks) {
    glow(c, end.x, end.y - 6, 74, 41, '#9be5ff99')
    for (let i = 0; i < 170; i++) {
      const t = (age / 11 + rnd()) % 1
      const a = rnd() * Math.PI * 2, r = t * sprayRadius
      const p = project(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, (4 + 10 * rnd()) * t * (1 - t))
      c.globalAlpha = 1 - t * 0.8
      fill(c, Math.round(p.x), Math.round(p.y), 2, 3, i % 3 ? '#e0fbff' : '#68c3fe')
    }
  }
  c.restore()
}
