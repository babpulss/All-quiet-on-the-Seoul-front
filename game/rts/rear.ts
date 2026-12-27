import { clamp } from '../world'
import type { Officer, Walker } from './body'
import { contactRange } from './flow'
import { reach } from './front'
import { distance, east, kerb, rear, west } from './nav'
import { spacing } from './orders'
import type { Detail, Shove } from './custody'
import type { Game } from './sim'

export type Rear = {
  intruders: Walker[]
  handedOver: number
  shove?: Shove
  detail?: Detail
}

// Sample the actual line at the walker's feet, including the curb segments.
// The gap can already have closed by the time the walker clears the last shield.
export function detect(g: Game) {
  const previous = g.rear.intruders
  g.rear.intruders = g.crowd.filter(p => {
    if (p.inCustody || p.leaving || p.y > 30) return false
    const edge = g.front.edges.find(({ a, b }) => a.x <= p.x && p.x <= b.x && b.x > a.x)
    if (!edge) return false
    const { a, b } = edge
    const depth = a.y + (b.y - a.y) * (p.x - a.x) / (b.x - a.x) - p.y
    return depth >= (previous.includes(p) ? 0.25 : reach)
  })
  // A beaten guard falls back to the post. Chasing all the way to the
  // map boundary would let an officer wedge someone there indefinitely.
  for (const m of g.officers)
    if (m.block && (m.block.actor.y <= rear || !g.rear.intruders.includes(m.block.actor))) m.block = undefined
  if (g.rear.shove && !g.rear.intruders.includes(g.rear.shove.actor)) g.rear.shove = undefined
  for (const p of previous) if (!g.rear.intruders.includes(p)) p.blocked = 0
}

export function standDown(m: Officer) {
  m.guarding = false
  m.block = undefined
}

export function canGuard(g: Game, m: Officer) {
  return !m.duty && !m.contact && !m.moving && !m.charge && !m.push && m.y < 30 &&
    !g.front.edges.some(e => e.a === m || e.b === m)
}

export function holding(m: Officer) {
  const person = m.block?.actor
  return !!person && !m.duty && person.y > m.y && distance(person, m) <= contactRange
}

export function guard(g: Game, ids: number[]) {
  if (g.end) return []
  const men = ids.map(id => g.officers[id])
  const active = men.filter(m => m.guarding && !m.duty)
  if (active.length) {
    active.forEach(standDown)
    return active.map(m => m.id)
  }
  const available = men.filter(m => canGuard(g, m))
  for (const m of available) m.guarding = true
  return available.map(m => m.id)
}

// Keep the original order as the post. Only the assigned pair leaves it.
export function intercept(g: Game) {
  if (!g.rear.intruders.length) return
  const watch = g.officers.filter(m => m.guarding && !m.duty)
  if (!watch.length) return
  for (const actor of g.rear.intruders.slice().sort((a, b) => a.y - b.y)) {
    if (actor.y <= rear || g.rear.detail?.actor === actor) continue
    const assigned = watch.filter(m => m.block?.actor === actor)
    if (assigned.length < 2) {
      const nearby = watch.filter(m => !m.block && !m.push && !m.contact && distance(m, actor) <= 18)
      nearby.sort((a, b) => distance(a, actor) - distance(b, actor))
      const y = assigned[0]?.block?.at.y ?? clamp(actor.y - 4, rear, 20)
      for (const m of nearby.slice(0, 2 - assigned.length)) {
        m.block = { actor, at: { x: actor.x, y } }
        assigned.push(m)
      }
    }
    const half = assigned.length === 2 ? spacing / 2 : 0
    const center = clamp(actor.x, west + kerb + half, east - kerb - half)
    assigned.sort((a, b) => a.x - b.x)
    for (const [i, m] of assigned.entries()) {
      const at = m.block!.at
      at.x = center + (i ? half : -half)
      at.y = Math.min(at.y, actor.y - 0.85)
    }
  }
}

export function turnBack(g: Game, p: Walker) {
  if (p.leaving || !g.rear.intruders.includes(p)) return
  // A push interrupts active resistance and buys time, but the person can
  // try again. Ordinary walkers turn away on the first successful push.
  if (g.rear.shove?.actor === p) {
    p.give = 44
    return
  }
  p.leaving = { curb: p.x < 60 ? west + kerb : east - kerb, after: g.tick + 18 }
}

export function offRoad(g: Game, p: Walker) {
  return !!p.leaving && g.tick >= p.leaving.after && Math.abs(p.x - p.leaving.curb) < 0.15
}
