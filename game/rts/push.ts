import type { Officer, Walker } from './body'
import { braces, contactRange, contactTicks } from './flow'
import { facing, spacing } from './orders'
import { distance, open } from './nav'
import { standDown, turnBack } from './rear'
import type { Game } from './sim'

// At 20 Hz: plant for a quarter second, take one step, recover between efforts.
export const plantTicks = 5, stepTicks = 12
const recovery = 90, resetTicks = 32
export const effort = 10
export const chargeCost = 8, chargeTicks = 20
const chargeRecovery = 160
const chargeSpeed = 9.5

function against(m: Officer, p: Walker) {
  const dx = p.x - m.x, dy = p.y - m.y
  return (
    !p.inCustody && !p.leaving && dy > 0 && dx * dx + dy * dy <= contactRange ** 2 &&
    dy * Math.cos(m.angle) - dx * Math.sin(m.angle) > 0.25
  )
}

// The selected row can be either side of a pair. Never propagate through
// another row of reserves, across a gap, or from a stale contact timer.
export function pushLine(g: Game, ids: number[], charged = false) {
  const selected = new Set(ids)
  const front: Officer[] = []
  const back = new Set<Officer>()
  let wait = Infinity
  const ready = g.officers.filter((m) => {
    if (m.duty) return false
    if (m.push || m.pushReadyAt > g.tick || (m.charge && !charged)) {
      if (selected.has(m.id) && m.pushReadyAt > g.tick) wait = Math.min(wait, m.pushReadyAt - g.tick)
      return false
    }
    return (
      m.stamina >= effort && Math.cos(m.angle) >= 0.5 &&
      !m.path.length && (!m.moving || m.target.y >= m.y - 0.42)
    )
  })
  const touching = ready.filter((m) => g.crowd.some((p) => against(m, p)))
  const reserves = ready.filter((m) => !touching.includes(m))
  for (const m of touching) {
    const behind = reserves.filter((r) => braces(m, r))
    if (!selected.has(m.id) && !behind.some((r) => selected.has(r.id))) continue
    front.push(m)
    for (const r of behind) back.add(r)
  }
  return { front, back: [...back], selected, wait: Number.isFinite(wait) ? wait : 0 }
}

export function push(g: Game, ids: number[], charged = false) {
  const line = pushLine(g, ids, charged)
  if (g.end) return line
  for (const m of [...line.front, ...line.back]) {
    const front = line.front.includes(m)
    if (!front && m.charge) follow(g, m, line.front.find((q) => braces(q, m)))
    m.charge = undefined
    m.push = {
      hit: g.tick + (charged ? 2 : plantTicks),
      front,
      ordered: line.selected.has(m.id),
      charged,
      speed: 0
    }
  }
  return line
}

export function chargeLine(g: Game, ids: number[]) {
  const runners = new Set<Officer>()
  // Front to back: a second row can run with its leader but cannot
  // pass through a stationary teammate or charge from point-blank range.
  const men = ids.map((id) => g.officers[id]).sort((a, b) => b.y - a.y)
  for (const m of men) {
    if (m.duty || m.block) continue
    if (m.charge || m.push || m.contact || m.chargeReadyAt > g.tick || m.pushReadyAt > g.tick) continue
    if (m.stamina < chargeCost + effort || Math.cos(m.angle) < 0.5) continue
    const n = facing(m.angle)
    if (!open(m.x + n.x * 2, m.y + n.y * 2)) continue
    if (g.crowd.some((p) => p.y >= m.y && distance(p, m) < 2)) continue
    if (g.officers.some((q) => braces(q, m) && !runners.has(q) && !q.charge)) continue
    runners.add(m)
  }
  return [...runners]
}

// A charge replaces the current move, like a new right-click. Its first
// simulation tick spends the cost, so a planned order can be cancelled freely.
export function charge(g: Game, ids: number[]) {
  if (g.end) return []
  const runners = chargeLine(g, ids)
  for (const m of runners) {
    standDown(m)
    m.charge = g.tick + 1
    m.moving = false
    m.queue = []
    m.path = []
    m.target = { x: m.x, y: m.y }
  }
  return runners
}

export function driveCharge(m: Officer) {
  const forward = facing(m.angle)
  m.vx = forward.x * chargeSpeed
  m.vy = forward.y * chargeSpeed
}

// The rear row closes up behind the shield it reached, within its
// remaining charge distance. It does not add a third layer of force.
function follow(g: Game, m: Officer, leader?: Officer) {
  if (!m.charge || !leader) return
  const left = chargeSpeed * (1 - (g.tick - m.charge) / chargeTicks)
  m.target.y = Math.max(m.y, Math.min(m.y + left, leader.target.y - spacing))
}

function meetLine(g: Game) {
  const runners = g.officers.filter((m) => m.charge)
  for (const m of runners) {
    if (m.charge === g.tick) {
      m.stamina -= chargeCost
      m.chargeReadyAt = g.tick + chargeRecovery
    }
  }
  // Only the runners in physical contact hand off their momentum. The
  // rest of the formation may still be closing a longer gap.
  push(g, runners.map((m) => m.id), true)
  for (const m of runners) {
    if (!m.charge) continue
    const leader = g.officers.find((q) => q.push && braces(q, m))
    if (leader) follow(g, m, leader)
    if (g.tick - m.charge < chargeTicks && !m.contact && !leader) continue
    m.charge = undefined
    m.vx = m.vy = 0
  }
}

function strike(g: Game) {
  const group = g.officers.flatMap((m) => m.push?.hit === g.tick ? [{ m, action: m.push }] : [])
  const back = group.filter(({ action }) => !action.front)
  for (const { m, action } of group) {
    if (!action.front || Math.cos(m.angle) < 0.5) continue
    const helpers = back.filter((r) => braces(m, r.m))
    if (!action.ordered && !helpers.some((r) => r.action.ordered)) continue
    const contact = g.crowd.filter((p) => against(m, p))
    if (!contact.length) continue
    const force = (0.6 + m.stamina / 250) * Math.cos(m.angle) / (1 + 0.12 * m.load)
    action.speed = force * (helpers.length ? 3.6 : 1.95) * (action.charged ? 1.2 : 1)
    for (const r of helpers) r.action.speed = Math.max(r.action.speed, action.speed)
    for (const p of contact) {
      p.give = Math.max(p.give, stepTicks + 4)
      turnBack(g, p)
    }
  }
  for (const { m, action } of group) {
    if (!action.speed) {
      m.push = undefined
      continue
    }
    m.stamina = Math.max(0, m.stamina - effort)
    m.pushReadyAt = g.tick + recovery
  }
}

// Apply after the ordinary bracing limit, before movement and disk collisions.
// Orders never write a new position or award crossing progress directly.
export function drivePush(g: Game) {
  if (g.officers.some((m) => m.charge)) meetLine(g)
  if (g.officers.some((m) => m.push?.hit === g.tick)) strike(g)
  for (const m of g.officers) {
    if (m.duty) continue
    if (m.push && g.tick >= m.push.hit + stepTicks) m.push = undefined
    if (!m.push) {
      // A dense returning crowd can take the step back while shields reset.
      // Only fresh contact counts. A second rank arriving now can still catch it.
      if (m.pushReadyAt <= g.tick || m.contact !== contactTicks || m.load <= 1) continue
      const elapsed = g.tick - (m.pushReadyAt - recovery + stepTicks)
      if (elapsed >= 0 && elapsed < resetTicks)
        m.vy -= (m.load - 1) * Math.max(0, 1 - m.support) * (1 - elapsed / resetTicks) * 1.8
      continue
    }
    const age = g.tick - m.push.hit
    m.vx = 0
    m.vy = m.push.speed * (1.5 - (age + 0.5) / stepTicks)
  }
}
