import { clamp } from '../world'
import { body, type Walker, type Body, type Officer } from './body'
import { distance, move, west, east, kerb } from './nav'
import { reach, type Edge } from './front'
import type { Game } from './sim'

export const contactRange = 1.49, contactTicks = 6

export function crowdAtStart(g: Game, random: () => number) {
  const n = g.seed === 1 ? 108 : 80 + Math.floor(random() * 71)
  const width = 24
  for (let i = 0; i < n; i++) {
    const col = i % width,
      row = Math.floor(i / width)
    const x = 44.78 + col * (30.44 / (width - 1)) + (random() - 0.5) * 0.18
    let y = 24
    for (const m of g.officers.slice(0, 24)) {
      if (Math.abs(x - m.x) < 1.15) y = Math.max(y, m.y + 1.21)
    }
    if (y === 24) y = 32
    y += row * (15.7 / Math.ceil((n - width) / width)) + random() * 0.21
    const role = [28, 66, 84, 119, 141].includes(i) ? 'march' : i % 4 === 0 ? 'lead' : 'candle'
    g.crowd.push({ ...body(36 + i, -1, role, { x, y }), lane: x, patience: random(), give: 0, density: 0 })
  }
}
function steer(p: Walker, holes: Edge[], tick: number) {
  if (p.leaving) {
    p.give = Math.max(0, p.give - 1)
    const back = tick < p.leaving.after
    p.vx = back ? 0 : Math.sign(p.leaving.curb - p.x) * 3.2
    p.vy = back ? 1.8 : 0
    return
  }
  let dx = 0,
    speed = 2.45 + p.patience * 0.75
  if (p.y > 36) speed *= 0.22
  let nearest = 12
  for (const { a, b } of holes) {
    const y = (a.y + b.y) / 2
    if (p.y < y - 1.45 || p.y > y + 12) continue
    const target = (a.x + b.x) / 2,
      delta = target - p.x
    const d = Math.abs(delta) + Math.max(0, p.y - y) * 0.34
    if (d >= nearest) continue
    nearest = d
    const width = Math.abs(b.x - a.x)
    dx = Math.abs(delta) < width / 2 - 1.35 ? 0 : delta
    if (p.y < y + 0.8 && Math.abs(dx) > 0.24) speed *= 0.6
  }
  if (nearest === 12) dx = (p.lane - p.x) * 0.28 + Math.sin(p.id * 1.7 + tick * 0.032) * 0.22
  if (p.contact) speed *= 0.28 + 0.12 * p.patience
  else if (p.density > 5) speed *= 0.46
  if (p.give > 0) {
    p.give--
    speed = -1.35
  } else if (p.contact && p.patience < 0.3 && (tick + 17 * p.id) % 126 === 0) p.give = 18
  const side = clamp(dx * 3.2, -3.4, 3.4)
  p.vx += 0.38 * (side - p.vx)
  p.vy += 0.32 * (-speed - p.vy)
}
export function braces(m: Officer, q: Officer) {
  if (m.duty || q.duty) return false
  const gap = m.y - q.y
  return (
    gap > 0.63 && gap <= 1.78 && Math.abs(m.x - q.x) <= 1.1 &&
    distance(m, q) <= 1.78 && Math.cos(q.angle - m.angle) >= 0.61
  )
}
function support(m: Officer, men: Officer[]) {
  if (Math.cos(m.angle) < 0.5) return 0
  let weight = 0
  for (const q of men) {
    if (!braces(m, q)) continue
    weight += Math.min(1, 1.3 - Math.abs(m.x - q.x) * 0.55) * (0.5 + q.stamina / 200)
  }
  return Math.min(1.35, weight)
}
export function engage(g: Game) {
  const holes = g.front.edges.filter((e) => e.open)
  for (const p of g.crowd) {
    if (p.inCustody) continue
    p.density = 0
    for (const q of g.crowd) {
      if (p === q || q.inCustody || Math.abs(p.x - q.x) > 2.1) continue
      if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 < 4.4) p.density++
    }
    steer(p, holes, g.tick)
  }
  for (const m of g.officers) {
    if (m.duty) {
      m.support = m.load = 0
      continue
    }
    m.support = support(m, g.officers)
    let weight = 0,
      crowded = 0
    for (const p of g.crowd) {
      if (p.inCustody || p.leaving) continue
      const dx = p.x - m.x,
        dy = p.y - m.y
      if (Math.abs(dx) > 2.2 || dy > 5 || dy < -1.6) continue
      if (dy >= 0) crowded++
      if (dx * dx + dy * dy > contactRange ** 2 || dy < -0.45) continue
      weight += 0.7 + Math.min(1, p.density / 7) * 0.38
      p.contact = m.contact = contactTicks
    }
    const onset = weight > 0
    m.load += (Math.min(2, weight * 0.5 + (onset ? crowded * 0.068 : 0)) - m.load) * 0.24
    m.stamina = clamp(m.stamina + (onset ? (-0.008 * m.load) / (1 + m.support) : 0.065), 0, 100)
    if (!onset || m.vy < 0) {
      if (m.contact && m.vy > 0) m.vy = Math.min(0.12, m.vy)
      continue
    }
    const pulse = Math.sin(g.tick * 0.036 - m.x * 0.28) * 0.19
    const strength = (0.55 + (0.45 * m.stamina) / 100) * Math.max(0.2, Math.cos(m.angle))
    const resistance = strength * (2.06 + m.support * 1.22)
    const load = m.load + pulse
    m.vy =
      load > resistance
        ? Math.max(-0.33, (resistance - load) * 0.21)
        : Math.min(m.vy, Math.max(0, resistance - load - 0.36) * 0.34)
    m.vx *= 0.53
  }
  // Neighbours trying to maintain adjacent slots share strain while their
  // shields touch. A detached officer has no spring back to the old group.
  for (const a of g.officers) {
    for (const b of g.officers) {
      if (a.duty || b.duty) continue
      const gap = b.x - a.x
      if (gap < 0.6 || gap > 1.72 || Math.abs(a.y - b.y) > 2.1 || (!a.contact && !b.contact)) continue
      if (Math.abs(a.target.y - b.target.y) > 0.65 || distance(a.target, b.target) > 1.8) continue
      const pull = clamp((b.y - a.y) * 0.59, -0.42, 0.42)
      a.vy = clamp(a.vy, -0.49, 0.28) + pull
      b.vy = clamp(b.vy, -0.49, 0.28) - pull
    }
  }
}

// A narrow opening has two valid sides. Iterated disk projections alone
// can alternate between the obstacles and eventually tunnel through the seam.
// Keep the walker on its previous side of the overlapping collision circles.
function sealSeams(shields: Body[], p: Body) {
  for (let i = 0; i < shields.length; i++) {
    const a = shields[i]
    if (Math.abs(a.x - p.x) > reach || Math.abs(a.y - p.y) > reach) continue
    const wall = a.x < west + kerb + reach ? -1 : a.x > east - kerb - reach ? 1 : 0
    if (wall && (p.x - a.x) * wall > 0) {
      const depth = Math.sqrt(Math.max(0, reach ** 2 - (p.x - a.x) ** 2))
      const side = p.oldY >= a.oldY ? 1 : -1
      if ((p.y - a.y) * side < depth) move(p, 0, a.y + side * depth - p.y)
    }
    for (let j = i + 1; j < shields.length; j++) {
      const b = shields[j]
      const dx = b.x - a.x,
        dy = b.y - a.y
      const d = Math.hypot(dx, dy)
      if (d >= reach * 2 || d < 1e-6) continue
      const along = ((p.x - a.x) * dx + (p.y - a.y) * dy) / d
      const near = Math.min(along, d - along)
      if (near < 0 || d - near >= reach) continue
      const side = (b.oldX - a.oldX) * (p.oldY - a.oldY) - (b.oldY - a.oldY) * (p.oldX - a.oldX) >= 0 ? 1 : -1
      const offset = ((p.y - a.y) * dx - (p.x - a.x) * dy) / d
      const depth = Math.sqrt(reach ** 2 - near ** 2)
      if (offset * side >= depth) continue
      const push = (side * depth - offset) / d
      move(p, -dy * push, dx * push)
    }
  }
}

// Project touching disks apart. Walkers can slide along a shield but cannot
// phase through it. Use the same radii as the passability indicators.
export function contacts(all: Body[]) {
  const pairs: number[] = []
  const nearby = new Map<Body, Body[]>()
  for (let i = 0; i < all.length; i++) {
    const a = all[i]
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j]
      if (Math.abs(a.x - b.x) >= 1.95 || Math.abs(a.y - b.y) >= 1.95) continue
      pairs.push(i, j)
      if (a.team >= 0 && b.team < 0) {
        const shields = nearby.get(b)
        if (shields) shields.push(a)
        else nearby.set(b, [a])
      }
    }
  }
  for (let pass = 0; pass < 5; pass++) {
    for (let k = 0; k < pairs.length; k += 2) {
      const a = all[pairs[k]],
        b = all[pairs[k + 1]]
      const shield = a.team >= 0 && b.team < 0
      const gap = shield ? reach : a.team >= 0 ? 1.12 : 1.03
      let dx = b.x - a.x,
        dy = b.y - a.y
      const sq = dx * dx + dy * dy
      if (sq >= gap * gap) continue
      if (sq < 1e-10) {
        dx = 0.001
        dy = 0
      }
      const d = Math.sqrt(dx * dx + dy * dy),
        f = (gap - d) / d
      let share = 0.5
      if (shield) {
        a.contact = b.contact = contactTicks
        share = dy > 0 ? 0.012 : 0.17
      } else if (a.team >= 0) {
        // A moving reserve takes a place behind the front without bulldozing it.
        if (a.contact && !b.contact) share = 0.0008
        if (!a.contact && b.contact) share = 0.9992
      }
      move(a, -dx * f * share, -dy * f * share)
      move(b, dx * f * (1 - share), dy * f * (1 - share))
    }
  }
  for (const [p, shields] of nearby) sealSeams(shields, p)
}
