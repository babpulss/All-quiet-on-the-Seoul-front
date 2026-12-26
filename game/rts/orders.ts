import { clamp, type Point } from '../world'
import { open, distance, mean } from './nav'
import type { Officer } from './body'

export const spacing = 1.32
export type Spot = Point & { id: number; arc?: Point[] }
export type Plan = { spots: Spot[]; cols: number; angle: number; valid: boolean }
export const facing = (angle: number) => ({ x: -Math.sin(angle), y: Math.cos(angle) })
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const latest = (m: Officer, append: boolean) => (append ? (m.queue.at(-1) ?? m.current) : m.current)
export function whole(members: Officer[], append: boolean) {
  if (!members.length) return
  const p = latest(members[0], append)
  if (p.spots.length === members.length && members.every((m) => latest(m, append) === p)) return p
}
export function line(ids: number[], mid: Point, cols: number, angle = 0): Plan {
  const f = facing(angle)
  const spots = ids.map((id, i) => {
    const row = Math.floor(i / cols)
    const across = ((i % cols) - (Math.min(cols, ids.length - row * cols) - 1) / 2) * spacing
    return {
      id,
      x: mid.x + f.y * across - f.x * row * spacing,
      y: mid.y - f.x * across - f.y * row * spacing
    }
  })
  return { spots, cols, angle, valid: spots.length > 0 && spots.every((s) => open(s.x, s.y)) }
}
// Minimum-cost matching for up to 36 places. Squared travel avoids sending
// the final person across the entire rank when a drag is reversed.
function match(people: Spot[], targets: Spot[]) {
  const n = people.length
  const u = new Float64Array(n + 1),
    v = u.slice(),
    p = new Int32Array(n + 1),
    way = p.slice()
  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j = 0
    const min = new Float64Array(n + 1).fill(Infinity),
      seen = new Uint8Array(n + 1)
    do {
      seen[j] = 1
      const k = p[j],
        a = people[k - 1]
      let next = 0,
        delta = Infinity
      for (let b = 1; b <= n; b++) {
        if (seen[b]) continue
        const t = targets[b - 1]
        const cost = (t.x - a.x) ** 2 + (t.y - a.y) ** 2 - u[k] - v[b]
        if (cost < min[b]) {
          min[b] = cost
          way[b] = j
        }
        if (min[b] < delta) {
          delta = min[b]
          next = b
        }
      }
      for (let b = 0; b <= n; b++) {
        if (seen[b]) {
          u[p[b]] += delta
          v[b] -= delta
        } else min[b] -= delta
      }
      j = next
    } while (p[j])
    do {
      const prev = way[j]
      p[j] = p[prev]
      j = prev
    } while (j)
  }
  for (let j = 1; j <= n; j++) targets[j - 1].id = people[p[j] - 1].id
}
// Dragging either way draws the same front. Only an explicit pivot can turn its back to the crowd.
function lineAngle(a: Point, b: Point) {
  if (a.x === b.x) return a.y === b.y ? 0 : Math.PI / 2
  return a.x < b.x ? Math.atan2(b.y - a.y, b.x - a.x) : Math.atan2(a.y - b.y, a.x - b.x)
}

export function deploy(members: Officer[], a: Point, b?: Point, append = false): Plan {
  const old = whole(members, append)
  if (!b && old) {
    const mid = mean(old.spots)
    const spots = old.spots.map((s) => ({ id: s.id, x: a.x + s.x - mid.x, y: a.y + s.y - mid.y }))
    return { ...old, spots, valid: spots.every((s) => open(s.x, s.y)) }
  }
  const n = members.length
  const cols = b ? clamp(Math.round(distance(a, b) / spacing), 1, n) : Math.min(6, n)
  const angle = b ? lineAngle(a, b) : 0
  const mid = b ? mean([a, b]) : { x: a.x, y: a.y + ((Math.ceil(n / cols) - 1) * spacing) / 2 }
  const result = line(
    members.map((m) => m.id),
    mid,
    cols,
    angle
  )
  if (result.valid)
    match(
      members.map((m) => (append ? latest(m, true).spots.find((s) => s.id === m.id)! : m)),
      result.spots
    )
  return result
}
export type Turn = { points: Spot[]; cols: number; angle: number; fixed: number }
export function turn(base: Turn, to: Point): Plan {
  const { points, cols, angle, fixed } = base
  const pivot = points[fixed],
    end = points[fixed === 0 ? cols - 1 : 0]
  const bearing = (p: Point) => Math.atan2(p.y - pivot.y, p.x - pivot.x)
  const delta = wrap(bearing(to) - bearing(end))
  let valid = distance(pivot, to) > 0.1
  const spots = points.map((p) => {
    const dx = p.x - pivot.x,
      dy = p.y - pivot.y
    const steps = Math.max(1, Math.ceil((Math.abs(delta) * Math.hypot(dx, dy)) / 0.36))
    const arc = Array.from({ length: steps }, (_, i) => {
      const a = (delta * (i + 1)) / steps
      const x = pivot.x + dx * Math.cos(a) - dy * Math.sin(a),
        y = pivot.y + dx * Math.sin(a) + dy * Math.cos(a)
      if (!open(x, y)) valid = false
      return { x, y }
    })
    return { id: p.id, ...arc[steps - 1], arc }
  })
  return { angle: wrap(angle + delta), cols, spots, valid }
}
