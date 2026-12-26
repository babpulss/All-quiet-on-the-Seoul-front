import { approach, makeSpace } from './passage'
import { move, free } from './routing'
import { col, row, signal, snapshot, sector, W, type Agent, type Game } from './world'

export const interventionCost = 18
export type Incident = {
  actor: Agent
  other: Agent
  officers: Agent[]
  start: number
  origin: number
  passage: Set<number>
  density: number
  denseTicks: number
  delayed: number
  mediatingUntil?: number
  phase: 'mediating' | 'resolved' | 'open' | 'approach' | 'escort' | 'returning' | 'done' | 'ended'
  handedOver?: number
}
const distance = (a: Agent, b: Agent) =>
  Math.max(Math.abs(col(a.cell) - col(b.cell)), Math.abs(row(a.cell) - row(b.cell)))
const active = (p: Agent) => p.state === 'north' && !p.injured && !p.duty
function nearby(g: Game, p: Agent) {
  const group: Agent[] = []
  for (let j = -2; j <= 2; j++)
    for (let i = -2; i <= 2; i++) {
      const a = g.people[g.occ[p.cell + j * W + i]]
      if (a && a !== p && active(a)) group.push(a)
    }
  return group
}
// An incident starts with a visible shove in a crowded group. Appearance,
// chants and the number of people previously detained play no role.
function encounter(g: Game): Incident | null {
  const t = g.training!,
    r = t.guard
  if (!r?.formed || Math.abs(r.x - 59) < 3) return null
  for (const actor of g.people) {
    if (!active(actor) || actor.due > g.tick || actor.holdUntil > g.tick) continue
    const x = col(actor.cell),
      y = row(actor.cell)
    // Never pin a bystander or an officer inside a moving ring.
    const behind = (r.x - x) * (t.exit === 2 ? 1 : -1)
    if (y < 36 || y > (t.operation ? 48 : 44) || Math.abs(x - 60) > 6 || behind < 8 || behind > (t.operation ? 26 : 19))
      continue
    const group = nearby(g, actor)
    if (group.length < 4) continue
    const other = group.find(a => a.due <= g.tick && a.holdUntil <= g.tick && distance(a, actor) === 1)
    if (!other) continue
    actor.face = sector(col(other.cell) - x, row(other.cell) - y)
    other.face = (actor.face + 4) % 8
    actor.holdUntil = other.holdUntil = g.tick + 120
    actor.braceUntil = other.braceUntil = g.tick + 8
    signal(g, 'altercation', '중앙에서 한 명이 옆 사람을 밀치고 있습니다.')
    return {
      actor,
      other,
      officers: [],
      passage: new Set(),
      origin: actor.cell,
      phase: 'open',
      start: g.tick,
      density: group.length,
      denseTicks: 0,
      delayed: 0
    }
  }
  return null
}
function release(g: Game, i: Incident) {
  i.actor.holdUntil = i.other.holdUntil = g.tick
  if (g.training!.confirm === 'incident') g.training!.confirm = null
}
function ongoing(g: Game, i: Incident) {
  return (
    g.tick < i.start + 120 &&
    i.actor.cell === i.origin &&
    active(i.actor) &&
    active(i.other) &&
    distance(i.actor, i.other) <= 1 &&
    nearby(g, i.actor).length >= 2
  )
}
export const denseLimit = 9
export function escortDelayed(i: Incident | null) {
  return i?.phase === 'mediating' || (i?.phase === 'open' && i.denseTicks >= 30)
}

function available(g: Game, i: Incident) {
  return g.people
    .filter(
      a =>
        a.team >= 0 &&
        !a.duty &&
        !a.injured &&
        !g.squads[a.team].rest &&
        a.role !== 'chief' &&
        distance(a, i.actor) <= 20
    )
    .sort((a, b) => distance(a, i.actor) - distance(b, i.actor))
}

export function mediate(g: Game) {
  const t = g.training,
    i = t?.incident
  if (g.end || !t || !i || i.phase !== 'open' || !ongoing(g, i)) return '진행 중인 위험 행동이 없습니다'
  const officer = available(g, i)[0]
  if (!officer) return '현장에 가용 대원 1명이 필요합니다'
  t.confirm = null
  i.officers = [officer]
  officer.duty = 'mediator'
  i.phase = 'mediating'
  i.mediatingUntil = g.tick + 40
  i.actor.holdUntil = i.other.holdUntil = i.mediatingUntil
  signal(g, 'mediate', '현장 대화 중. 후미에서 잠시 대기합니다.')
  return ''
}

export function intervene(g: Game) {
  const t = g.training,
    i = t?.incident
  if (g.end || !t || !i || i.phase !== 'open' || !ongoing(g, i)) return '진행 중인 위험 행동이 없습니다'
  const officers = available(g, i).slice(0, 2)
  if (officers.length < 2) return '중앙에 가용 대원 2명이 필요합니다'
  const next = Math.min(100, t.attention + interventionCost)
  if (next === 100 && t.confirm !== 'incident') {
    t.confirm = 'incident'
    return '주목도 100 · 다시 누르면 경질'
  }
  t.confirm = null
  t.attention = next
  if (next === 100) {
    g.end = 'dismissed'
    snapshot(g, 'end')
    return ''
  }
  release(g, i)
  i.phase = 'approach'
  i.officers = officers
  for (const p of [...officers, i.actor]) p.duty = 'custody'
  signal(g, 'intervene', '현장 대원 두 명, 분리 중입니다.')
  return ''
}
function escort(g: Game, i: Incident) {
  const group = [i.actor, ...i.officers]
  if (group.some(a => a.due > g.tick)) return
  if (row(i.actor.cell) <= 28) {
    g.occ[i.actor.cell] = -1
    i.actor.state = 'gone'
    i.actor.duty = undefined
    i.handedOver = g.tick
    i.phase = 'returning'
    signal(g, 'handover', '인계 완료. 두 명 복귀합니다.')
    return
  }
  const next = i.passage
  for (const p of group) next.add(p.cell - W)
  let ready = true
  for (const k of next) if (!makeSpace(g, k, next, 8)) ready = false
  if (!ready) return
  next.clear()
  for (const p of group) move(g, p, p.cell - W, 3)
}
function rejoin(g: Game, i: Incident) {
  for (const p of i.officers) {
    if (!p.duty || p.due > g.tick) continue
    const s = g.squads[p.team]
    if (s.members.some(a => !a.duty && distance(a, p) <= 2) || g.tick - i.handedOver! >= 70) {
      p.duty = undefined
      s.flow = null
      continue
    }
    const posts = new Set(s.post.filter(k => free(g, k)))
    approach(g, p, posts, new Set(), 60)
  }
  if (i.officers.every(a => !a.duty)) i.phase = 'done'
}
export function incidentStep(g: Game) {
  const t = g.training!
  if (t.lesson !== 3) return
  const i = t.incident
  if (!i) {
    if ((!t.operation && t.evidence !== 'published') || t.exit === null) return
    t.incident = encounter(g)
    return
  }
  if (i.phase === 'mediating') {
    if (g.tick <= i.mediatingUntil!) return
    release(g, i)
    const officer = i.officers[0]
    officer.duty = undefined
    g.squads[officer.team].flow = null
    i.phase = 'resolved'
    signal(g, 'resolved', '대화로 해소됐습니다. 호송 재개합니다.')
    return
  }
  if (i.phase === 'open') {
    if (!ongoing(g, i)) {
      release(g, i)
      i.phase = 'ended'
      signal(g, 'dispersed', '몸싸움이 멎었습니다.')
      return
    }
    i.density = nearby(g, i.actor).length
    i.denseTicks = i.density >= denseLimit ? i.denseTicks + 1 : 0
    if (i.denseTicks === 30) signal(g, 'incidentPressure', '밀침 지점 과밀 · 후미 호송 중지')
    return
  }
  if (i.phase === 'approach') {
    const posts = [i.actor.cell - 1, i.actor.cell + 1],
      targets = new Set(posts)
    for (const p of i.officers) targets.delete(p.cell)
    for (const p of i.officers) {
      if (!posts.includes(p.cell)) approach(g, p, targets, new Set(posts), 60)
      targets.delete(p.cell)
    }
    if (!targets.size) i.phase = 'escort'
    return
  }
  if (i.phase === 'escort') escort(g, i)
  else if (i.phase === 'returning') rejoin(g, i)
}
