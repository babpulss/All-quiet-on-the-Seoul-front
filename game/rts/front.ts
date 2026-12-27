import type { Point } from '../world'
import type { Game } from './sim'
import { distance, east, west, kerb, rear } from './nav'
import type { Officer, Walker } from './body'

export const reach = 1.2
export type Edge = { a: Point; b: Point; open: boolean; linked: boolean }
export type Front = { edges: Edge[]; closed: boolean; danger: number; breach: boolean; spans: number }
const raised = (m: Officer) => Math.cos(m.angle) >= 0.5 && (m.pace < 0.6 || (m.contact > 0 && m.pace < 1.4))

function touching(a: Point, b: Point, people: Point[], limit: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d2 = dx * dx + dy * dy
  return people.some((p) => {
    if (Math.abs(p.x - a.x) > 3.5 || Math.abs(p.y - a.y) > 3.5) return false
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / d2
    return t > 0 && t < 1 && (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2 < limit * limit
  })
}

// Trace the strongest continuous chain across the road, including shields
// behind a protruding officer. Both the overlay and steering use this path.
function trace(men: Officer[], people: Walker[]) {
  const end = men.length + 1
  const cost = new Float64Array(end + 1).fill(Infinity)
  const done = new Uint8Array(end + 1)
  const prev = new Int32Array(end + 1)
  const steps: Edge[] = []
  cost[0] = 0
  for (;;) {
    let i = -1
    for (let j = 0; j <= end; j++) if (!done[j] && (i < 0 || cost[j] < cost[i])) i = j
    if (i === end) break
    done[i] = 1
    const left = men[i - 1]
    for (let j = 1; j <= end; j++) {
      if (done[j] || cost[i] >= cost[j]) continue
      const right = men[j - 1]
      const a = left ?? { x: west, y: right?.y ?? 33 }
      const b = right ?? { x: east, y: a.y }
      const d = distance(a, b)
      const open = d >= (!left || !right ? kerb + reach : 2 * reach)
      const linked =
        !open &&
        d <= 1.9 + 1e-7 &&
        (!left || raised(left)) &&
        (!right || raised(right)) &&
        !touching(a, b, people, 0.8)
      const edge = { a, b, open, linked }
      // A real opening costs more than any chain of merely unaligned
      // shields. A connected chain on the crossing takes precedence.
      const rank = end + 1
      const penalty = open ? rank * rank * d * d : !linked ? rank : !secured(edge) ? 1 : 0
      const score = cost[i] + penalty + d / (rank * 3)
      if (score >= cost[j]) continue
      cost[j] = score
      prev[j] = i
      steps[j] = edge
    }
  }
  const edges: Edge[] = []
  for (let j = end; j > 0; j = prev[j]) edges.push(steps[j])
  return edges.reverse()
}
export const secured = (e: Edge) => e.linked && e.a.y >= 30 && e.a.y <= 36 && e.b.y >= 30 && e.b.y <= 36

// Only a connected, dense body from the south lip counts. A few walkers
// behind the line, or a mass split by returning shields, are safe.
function incursion(people: Walker[], men: Officer[]) {
  if (!people.some((p) => p.y <= 30)) return 36
  const dense = people.filter((p) => {
    if (p.y > 38.2) return false
    let neighbors = 0
    for (const q of people) {
      if (p === q || Math.abs(p.x - q.x) > 3 || Math.abs(p.y - q.y) > 3) continue
      if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 <= 9 && ++neighbors === 3) return true
    }
    return false
  })
  let north = 36
  const seen = new Set(dense.filter((p) => p.y >= 36))
  for (const p of seen) {
    north = Math.min(north, p.y)
    for (const q of dense) {
      if (seen.has(q) || Math.abs(p.x - q.x) > 2.2 || Math.abs(p.y - q.y) > 2.2) continue
      if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 > 2.2 ** 2) continue
      if (!touching(p, q, men, reach - 0.015)) seen.add(q)
    }
  }
  return north
}

export function inspect(g: Game): Front {
  const men = g.rear.detail ? g.officers.filter(m => !m.duty) : g.officers,
    people = g.rear.detail ? g.crowd.filter(p => !p.inCustody) : g.crowd
  const edges = trace(men, people)
  const danger = incursion(people, men)
  const closed = edges.every(secured)
  // Count covered x intervals once even when the line folds back on itself.
  let spans = 0,
    right = west
  for (const e of edges.filter(secured).sort((a, b) => a.a.x - b.a.x)) {
    spans += Math.max(0, e.b.x - Math.max(right, e.a.x))
    right = Math.max(right, e.b.x)
  }
  return { edges, danger, breach: danger <= rear, closed, spans }
}
