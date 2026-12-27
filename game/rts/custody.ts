import type { Officer, Walker } from './body'
import { contactRange } from './flow'
import { distance, exit, rear } from './nav'
import type { Game } from './sim'

export type Shove = { actor: Walker; victim: Officer; start: number }
export type Detail = {
  phase: 'approach' | 'escort' | 'return'
  actor: Walker
  pair: Officer[]
  side: number
  since: number
}
const shoveTicks = 120

function encounter(g: Game): Shove | undefined {
  for (const actor of g.rear.intruders) {
    // The same drive that governs walking speed governs whether someone
    // continues pressing. A crossing, appearance or old contact isn't an act.
    const victim = !actor.give && actor.patience >= 0.35 && g.officers.find(m =>
      !m.duty && !m.push && !m.charge && actor.y > m.y && distance(m, actor) <= contactRange
    )
    if (!victim) {
      actor.blocked = 0
      continue
    }
    actor.blocked = (actor.blocked ?? 0) + 1
    if (actor.blocked >= 22) return { actor, victim, start: g.tick }
  }
}

export function shove(g: Game) {
  if (g.rear.detail && !g.rear.shove) return
  const event = g.rear.shove ??= encounter(g)
  if (!event) return
  const { actor, victim, start } = event
  const age = g.tick - start
  // A click on the last visible frame is valid. Let the pair finish
  // approaching while contact lasts, without generating an extra shove.
  const expired = age >= shoveTicks && g.rear.detail?.actor !== actor
  if (expired || actor.give || !g.rear.intruders.includes(actor) || distance(victim, actor) > 2.4) {
    actor.blocked = 0
    g.rear.shove = undefined
    return
  }
  if (age >= shoveTicks || age % 40 >= 8 || victim.push || distance(victim, actor) > contactRange) return
  actor.vy = -2.8
  victim.vy = -3
  if (victim.block) victim.block.at.y = Math.min(victim.block.at.y, victim.y)
}

export function detain(g: Game, ids: number[], actor: Walker): string {
  if (g.end || !g.rear.shove || g.rear.shove.actor !== actor || actor.give || !g.rear.intruders.includes(actor))
    return '진행 중인 밀침이 없습니다'
  if (g.rear.detail) return '이미 두 명이 출동했습니다'
  const pair = g.officers
    .filter(m => (m.guarding || ids.includes(m.id)) && (!m.block || m.block.actor === actor) &&
      !m.push && !m.charge && !m.duty && !m.moving && distance(m, actor) <= 7)
    .sort((a, b) => distance(a, actor) - distance(b, actor))
    .slice(0, 2)
  if (pair.length < 2) return '가까운 대원 두 명을 선택하거나 R로 경계를 지정하세요'
  // One place toward the rear, the other toward the open road, even at a curb.
  const side = actor.x < 60 ? 1 : -1
  const lead = { x: actor.x, y: actor.y - 1.25 }
  if (distance(pair[0], lead) > distance(pair[1], lead)) pair.reverse()
  g.rear.detail = { phase: 'approach', actor, pair, side, since: g.tick }
  for (const m of pair) m.duty = { x: m.x, y: m.y }
  return ''
}

function release(g: Game, d: Detail) {
  for (const m of d.pair) m.duty = undefined
  g.rear.detail = undefined
}

export function cancelDetail(g: Game) {
  const d = g.rear.detail
  if (!d || d.phase !== 'approach' || g.end) return false
  release(g, d)
  return true
}

// Override steering, never coordinates. Contacts can stall all three bodies.
export function guideDetail(g: Game) {
  const d = g.rear.detail
  if (!d || d.phase === 'return') return
  const { actor, pair, side } = d
  if (d.phase === 'escort') {
    actor.vx = 0
    actor.vy = pair.every(m => distance(m, actor) <= 1.9) ? -2.6 : 0
  }
  // Aim a little ahead of the moving group. Aiming at the current feet
  // made the lead shield slow down and block the person behind every step.
  const y = actor.y + (d.phase === 'escort' ? actor.vy * 0.1 : 0)
  pair[0].duty = { x: actor.x, y: y - 1.28 }
  pair[1].duty = { x: actor.x + side * 1.24, y: y - 0.52 }
}

export function checkDetail(g: Game) {
  const d = g.rear.detail
  if (!d) return
  const { actor, pair, phase } = d
  const age = g.tick - d.since
  if (phase === 'return') {
    if (pair.every(m => distance(m, m.target) < 0.45) || age >= 120) release(g, d)
    return
  }
  const together = pair.every(m => distance(m, actor) <= 1.85)
  if (phase === 'approach') {
    if (g.rear.shove?.actor !== actor || actor.y <= exit || age >= 60) return release(g, d)
    if (!together || !pair.some(m => distance(m, actor) <= contactRange)) return
    g.rear.shove = undefined
    d.phase = 'escort'
    d.since = g.tick
    actor.inCustody = true
    actor.vx = actor.vy = 0
    return
  }
  if (together && actor.y <= rear - 1.2) {
    g.crowd = g.crowd.filter(p => p !== actor)
    g.rear.handedOver++
    d.phase = 'return'
    d.since = g.tick
    for (const m of pair) m.duty = m.target
    return
  }
  if (actor.y <= exit || age >= 240 || pair.some(m => distance(m, actor) > 3)) {
    actor.inCustody = false
    release(g, d)
  }
}
