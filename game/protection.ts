import { at, col, row, sector, signal, W, areas, type Agent, type Game } from './world'
import { approach, makeSpace, distance, landed } from './passage'
import { move, free, reaction } from './routing'
import type { ExitSite } from './training'
import { escortDelayed } from './incident'
import { shelter } from './shelters'

// The outside positions are held by real platoon members. Compression
// changes only one coordinate per footstep.
const arc = [
  [-5, 0],
  [-5, -2],
  [-4, -3],
  [-2, -4],
  [0, -4],
  [2, -4],
  [4, -3],
  [5, -2],
  [5, 0],
  [5, 2],
  [4, 3],
  [2, 4],
  [0, 4],
  [-2, 4],
  [-4, 3],
  [-5, 2]
]
const narrow = arc.map(([x, y]) => [x, Math.max(-3, Math.min(3, y))])
const inside = [
  [-2, 0],
  [0, -1],
  [0, 1],
  [2, 0]
]
const seats = (n: number) => (n === 3 ? [inside[0], inside[1], inside[3]] : inside.slice(0, n))
type Party = {
  guards: Agent[]
  wards: Agent[]
  passage: Set<number>
  x: number
  y: number
}
export type AdvanceParty = Party & { side: ExitSite }
export type Guard = Party & {
  team: number
  incoming: Agent[]
  replacement: number | null
  formed: boolean
  compressed: boolean
  stalledAt: ExitSite | null
  wait: number
}
const live = (p: Agent) => p.state !== 'gone'
function layout(r: Guard) {
  const shape = r.compressed ? narrow : arc
  const n = r.guards.length || arc.length
  return n === arc.length ? shape : r.guards.map((_, i) => shape[Math.floor((i * shape.length) / n)])
}
export function posts(r: Guard) {
  return layout(r).map(([dx, dy]) => at(r.x + dx, r.y + dy))
}
export function readyToEscort(g: Game) {
  const t = g.training!
  return !!t.guard?.formed && t.guard.wards.every(p => !live(p) || t.safe.includes(p.id))
}
function remaining(g: Game) {
  const t = g.training!
  return t.people.filter(p => live(p) && !t.advance.some(group => group.wards.includes(p)))
}
function quota(g: Game) {
  return arc.length - g.training!.advance.reduce((sum, p) => sum + p.guards.length, 0)
}
export function assignGuard(g: Game, team: number) {
  const t = g.training!
  if (t.guard?.guards.length) {
    cancelReplacement(t.guard)
    t.guard.replacement = team
    const incoming = closest(g, team, t.guard).slice(0, quota(g))
    for (const a of incoming) a.duty = 'replacement'
    t.guard.incoming = incoming
    return
  }
  const wards = remaining(g)
  if (!wards.length) return
  const x = Math.round(wards.reduce((sum, p) => sum + col(p.cell), 0) / wards.length)
  const y = Math.max(42, Math.round(wards.reduce((sum, p) => sum + row(p.cell), 0) / wards.length))
  t.guard = {
    team,
    wards,
    guards: [],
    incoming: [],
    replacement: null,
    x,
    y,
    formed: false,
    compressed: false,
    stalledAt: null,
    wait: 0,
    passage: new Set()
  }
}
// Lesson 02 opens mid-escort. This is part of the initial placement only.
export function placeEscort(g: Game) {
  assignGuard(g, 1)
  const t = g.training!,
    r = t.guard!
  r.x = 37
  r.y = 42
  r.guards = closest(g, r.team, r).slice(0, arc.length)
  const group = [...r.guards, ...r.wards]
  const cells = [...posts(r), ...seats(r.wards.length).map(([x, y]) => at(r.x + x, r.y + y))]
  for (const a of group) g.occ[a.cell] = -1
  group.forEach((p, i) => {
    if (!free(g, cells[i])) throw Error('초기 동행 위치 충돌')
    p.cell = p.from = cells[i]
    g.occ[p.cell] = p.id
    if (p.team >= 0) p.duty = 'guard'
  })
  r.formed = true
  t.safe = t.people.map(p => p.id)
  outward(r)
}

export function closestTeam(g: Game, candidates?: readonly number[]) {
  const people = remaining(g)
  let best = -1,
    score = Infinity
  for (const s of g.squads) {
    if (candidates ? !candidates.includes(s.id) : s.rest) continue
    const costs = s.members
      .filter(p => !p.duty && !p.injured && p.role !== 'chief')
      .map(p => Math.min(...people.map(q => distance(p, col(q.cell), row(q.cell)))))
    costs.sort((a, b) => a - b)
    if (costs.length < arc.length) continue
    const d = costs.slice(0, arc.length).reduce((a, b) => a + b, 0)
    if (d < score) {
      score = d
      best = s.id
    }
  }
  return best
}
export function releaseGuard(g: Game, id: number) {
  const t = g.training!,
    r = t.guard
  if (!r) return
  if (r.replacement === id) cancelReplacement(r)
  if (r.team !== id) return
  // A party beyond the exit never turns back on a redeployment.
  splitPassed(g, r)
  for (const p of r.guards) p.duty = undefined
  g.squads[id].flow = null
  t.guard = null
  t.safe = t.advance.flatMap(group => group.wards.filter(live).map(p => p.id))
  if (r.replacement !== null) {
    const team = r.replacement
    cancelReplacement(r)
    assignGuard(g, team)
  }
}

function closest(g: Game, id: number, r: Guard) {
  return g.squads[id].members
    .filter(p => !p.duty && !p.injured && p.role !== 'chief')
    .sort((a, b) => distance(a, r.x, r.y) - distance(b, r.x, r.y))
}
function begin(g: Game, r: Guard) {
  const team = closest(g, r.team, r)
  const nearby = team.filter(p => distance(p, r.x, r.y) <= 14)
  if (nearby.length < 8 && g.training!.exit === null) return
  // Let the load on the front pass before withdrawing the escort.
  if (
    g.training!.exit === null &&
    g.fronts[1].counters === 0 &&
    g.people.some(p => p.state === 'north' && distance(p, r.x, 35) <= 5)
  )
    return
  if (g.squads[r.team].rally || g.squads[r.team].advance) return
  r.guards = team.slice(0, quota(g))
  for (const p of r.guards) p.duty = 'guard'
  signal(g, 'protect', r.team + 1 + '소대 · 대원들을 감쌉니다.')
}
function footprint(r: Party & { compressed?: boolean }, dx = 0, dy = 0) {
  const cells = new Set<number>()
  // Include corners inside the actual shields, also in the flattened formation.
  const half = r.compressed ? 3 : 4
  for (let y = -half; y <= half; y++) {
    const edge = Math.abs(y) === 4 ? 2 : Math.abs(y) === 3 ? 4 : 5
    for (let x = -edge; x <= edge; x++) cells.add(at(r.x + x + dx, r.y + y + dy))
  }
  return cells
}
function leaveFootprint(g: Game, r: Party, a: Agent, keep: Set<number>) {
  if (a.duty || a.injured || !landed(g, a) || a.holdUntil > g.tick) return
  const outside = new Set<number>()
  for (let y = -6; y <= 6; y++)
    for (let x = -7; x <= 7; x++) {
      const k = at(r.x + x, r.y + y)
      if (!keep.has(k) && free(g, k)) outside.add(k)
    }
  const inside = footprint(r)
  approach(g, a, outside, inside, 60, inside.has(a.cell) ? undefined : inside)
}
function join(g: Game, r: Guard) {
  const t = g.training!,
    slots = posts(r),
    pending = new Set(slots),
    shape = layout(r)
  const inner = seats(r.wards.filter(live).length).map(([x, y]) => at(r.x + x, r.y + y))
  const open = new Set(inner),
    keep = new Set([...slots, ...inner])
  if (r.guards.filter(a => slots.includes(a.cell)).length >= Math.min(r.guards.length, 10)) r.passage = footprint(r)
  for (const a of r.guards) pending.delete(a.cell)
  for (const p of r.wards) if (live(p)) open.delete(p.cell)
  const lane = areas.reduce((best, a) => (Math.abs(a.x - r.x) < Math.abs(best.x - r.x) ? a : best)).x
  for (const p of r.guards) {
    if (slots.includes(p.cell)) continue
    approach(g, p, pending, keep, lane)
    pending.delete(p.cell)
  }
  for (const p of r.wards) {
    if (!live(p) || inner.includes(p.cell)) continue
    approach(g, p, open, keep, lane)
    open.delete(p.cell)
  }
  const closed = slots.map(k => {
    const p = g.people[g.occ[k]]
    return p?.duty === 'guard' && r.guards.includes(p) && landed(g, p)
  })
  const intruders = [...footprint(r)].map(k => g.people[g.occ[k]]).filter(a => a && !a.duty && a.state !== 'rescue')
  if (intruders.length && r.passage.size) {
    const outside = new Set<number>()
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -6; dx <= 6; dx++) {
        const k = at(r.x + dx, r.y + dy)
        if (!r.passage.has(k) && !keep.has(k)) outside.add(k)
      }
    for (const a of intruders) approach(g, a, outside, keep, lane)
  }
  const safe = r.wards
    .filter(p => {
      if (!live(p) || !inner.includes(p.cell) || !landed(g, p)) return false
      if (intruders.some(a => a.state === 'north' && distance(a, col(p.cell), row(p.cell)) <= 3)) return false
      return shape.every(([x, y], i) => {
        // Each arc covers the nearest inner position, including groups of three.
        const score = (cell: number) => (x * (col(cell) - r.x)) / 2 + y * (row(cell) - r.y)
        return closed[i] || score(p.cell) < Math.max(...inner.map(score))
      })
    })
    .map(a => a.id)
  if (safe.length === 3 && t.safe.length !== 3 && r.wards.length === 4)
    signal(g, 'partial', '셋 들어왔습니다. 한 명 더 있습니다!')
  t.safe = safe
  r.formed = !intruders.length && closed.every(Boolean) && !open.size && safe.length === inner.length
  if (r.formed) signal(g, 'covered', '전원 보호 중입니다. 호송 준비됐습니다.')
}
export function cancelReplacement(r: Guard) {
  for (const a of r.incoming) a.duty = undefined
  r.incoming = []
  r.replacement = null
}
function handover(g: Game, r: Guard) {
  if (r.replacement === null) return
  const team = r.incoming
  const nearby = team.filter(p => distance(p, r.x, r.y) <= 12 && landed(g, p))
  if (nearby.length < Math.min(team.length, 12)) {
    const approachLine = new Set<number>()
    for (let i = -8; i <= 8; i++) approachLine.add(at(r.x + i, r.y - 6))
    for (const p of team) {
      if (distance(p, r.x, r.y) <= 10) continue
      const lane = areas.reduce((best, a) => (Math.abs(a.x - col(p.cell)) < Math.abs(best.x - col(p.cell)) ? a : best))
      approach(g, p, approachLine, new Set(), lane.x)
    }
    return
  }
  // A late change of command cannot pull the first party back through the exit.
  // Detach the officers who actually walked across with them.
  if (r.wards.every(p => !live(p) || p.rescueGate !== undefined)) {
    cancelReplacement(r)
    return
  }
  splitPassed(g, r)
  for (const p of r.guards) p.duty = undefined
  g.squads[r.team].flow = null
  r.team = r.replacement
  r.replacement = null
  r.guards = team.slice(0, quota(g))
  for (const p of team.slice(r.guards.length)) p.duty = undefined
  r.incoming = []
  for (const p of r.guards) p.duty = 'guard'
  r.formed = false
  g.training!.safe = []
}
function outward(r: Party) {
  for (const p of r.guards) p.face = sector(col(p.cell) - r.x, row(p.cell) - r.y)
}

// If the commander reverses direction the people who already crossed
// keep their escorts. A smaller ring closes around the remaining tail.
function splitPassed(g: Game, r: Guard) {
  const passed = r.wards.filter(a => live(a) && a.rescueGate !== undefined)
  if (!passed.length) return
  const side = passed[0].rescueGate!
  const front = side === 0 ? -1 : 1
  const guards = [...r.guards]
    .sort((a, b) => front * (col(b.cell) - col(a.cell)))
    .slice(0, passed.length === r.wards.filter(live).length ? r.guards.length : passed.length * 3)
  g.training!.advance.push({ side, wards: passed, guards, x: r.x, y: r.y, passage: new Set() })
  r.guards = r.guards.filter(p => !guards.includes(p))
  r.wards = r.wards.filter(p => !passed.includes(p))
  r.formed = false
  r.passage.clear()
}
export function startEscort(g: Game, side: ExitSite) {
  const t = g.training!
  if (!t.guard) assignGuard(g, closestTeam(g))
  if (t.guard && t.exit !== side) splitPassed(g, t.guard)
  t.exit = side
  t.blocked = null
}
function resize(g: Game, r: Guard, tight: boolean) {
  if (r.compressed === tight) return false
  const from = posts(r),
    to = posts({ ...r, compressed: tight })
  const changes = from.map((k, i) => ({ a: g.people[g.occ[k]], k: to[i] })).filter(({ a, k }) => a.cell !== k)
  if (changes.some(({ k }) => !free(g, k))) return false
  const space = footprint({ ...r, compressed: tight })
  for (const k of space) {
    const a = g.people[g.occ[k]]
    if (a && !r.guards.includes(a) && !r.wards.includes(a)) return false
  }
  for (const { a, k } of changes) move(g, a, k, 2)
  r.compressed = tight
  r.passage = space
  return true
}

function scanRoute(g: Game, ahead: number, y: number, preview = false) {
  let crowd = 0,
    support = 0,
    pushing = 0
  for (const a of g.people) {
    if (a.duty || distance(a, ahead, y - 4) > 10) continue
    if (a.team >= 0 && !g.squads[a.team].rest && landed(g, a)) support++
    if (a.state !== 'north') continue
    crowd++
    if (preview && reaction(g, a) === 'push') pushing++
  }
  return { crowded: crowd > 6 && support < Math.min(16, Math.ceil(crowd / 2)), pushing, crowd }
}

export function routeStatus(g: Game, side: ExitSite) {
  const { crowded, pushing, crowd } = scanRoute(g, areas[side].x, g.training?.guard?.y ?? 42, true)
  if (crowded) return '단절 위험'
  if (pushing >= 10) return '강행 다수'
  return crowd >= 32 ? '밀집' : '여유'
}

function pressureAhead(g: Game, r: Guard, side: ExitSite) {
  const ahead = r.x + (side === 0 ? -6 : 6)
  if (Math.abs(ahead - areas[side].x) > 12) return false
  return scanRoute(g, ahead, r.y).crowded
}

// A turn is complete only when the last pair of feet has left its old cell.
function advanceParty(g: Game, party: Party, side: ExitSite, ring?: Guard) {
  const t = g.training!,
    { x, y } = shelter(side)
  const all = [...party.guards, ...party.wards.filter(live)]
  if (all.some(a => !landed(g, a))) return
  for (const p of party.wards) {
    if (!live(p)) continue
    if (side === 0 ? col(p.cell) < 32 : col(p.cell) >= 88) p.rescueGate = side
    if (distance(p, x, y) > 2) continue
    p.state = 'gone'
    g.occ[p.cell] = -1
    t.home++
  }
  if (party.wards.every(p => !live(p))) {
    if (ring) cancelReplacement(ring)
    for (const a of party.guards) a.duty = undefined
    party.passage.clear()
    return
  }
  const dx = Math.sign(x - party.x),
    dy = dx ? 0 : Math.sign(y - party.y)
  if (ring) {
    if (ring.wards.some(p => live(p) && p.rescueGate === undefined) && pressureAhead(g, ring, side)) {
      t.blocked = side
      ring.stalledAt = side
      ring.wait++
      return
    }
    t.blocked = null
    if (ring.stalledAt !== side || ring.wards.every(p => !live(p) || p.rescueGate !== undefined)) ring.stalledAt = null
    const tight = !!dx && party.x > 11 && party.x < 109 && areas.some(a => Math.abs(party.x - a.x) <= 11)
    if (resize(g, ring, tight)) return
  }
  const delta = dx + dy * W,
    keep = ring ? footprint(ring, dx, dy) : new Set<number>()
  // Clear the neighbours first when there is no room beyond the tip.
  if (dx && (party.x === 112 || party.x === 8)) {
    const tip = at(party.x + dx * 6, party.y)
    keep.add(tip - W)
    keep.add(tip + W)
  }
  party.passage = keep
  for (const a of all) if (live(a)) keep.add(a.cell + delta)
  let open = true
  for (const k of keep) {
    const a = g.people[g.occ[k]]
    if (a && all.includes(a)) continue
    if (!makeSpace(g, k, keep)) {
      if (a) leaveFootprint(g, party, a, keep)
      open = false
    }
  }
  if (!open) {
    if (ring) ring.wait++
    return
  }
  if (ring) ring.wait = 0
  else keep.clear()
  all.sort((a, b) => dx * (col(b.cell) - col(a.cell)) + dy * (row(b.cell) - row(a.cell)))
  // A stopped escort takes short steps until the last officer clears the crowd.
  const pace = ring?.stalledAt === side ? 6 : 3
  for (const p of all) {
    if (!live(p)) continue
    if (!move(g, p, p.cell + delta, pace)) throw Error('호송 대열 중복')
    p.due = g.tick + pace
  }
  party.x += dx
  party.y += dy
}

export function protectionStep(g: Game) {
  const t = g.training!,
    r = t.guard
  for (const party of t.advance) {
    advanceParty(g, party, party.side)
    outward(party)
  }
  t.advance = t.advance.filter(group => group.wards.some(live))
  if (r && r.wards.some(live)) {
    handover(g, r)
    if (!r.guards.length) begin(g, r)
    if (r.guards.length) {
      if (r.formed && posts(r).some(k => !r.guards.includes(g.people[g.occ[k]]))) r.formed = false
      if (!r.formed) join(g, r)
      if (r.formed && t.exit !== null) {
        if (escortDelayed(t.incident) && r.wards.some(p => live(p) && p.rescueGate === undefined)) t.incident!.delayed++
        else advanceParty(g, r, t.exit, r)
      }
      outward(r)
    }
  }
  const covered = new Set(t.safe)
  for (const party of t.advance) for (const p of party.wards) covered.add(p.id)
  t.safe = t.people.filter(p => live(p) && covered.has(p.id)).map(p => p.id)
  const unsafe = t.people.filter(p => live(p) && !covered.has(p.id))
  const pressure = unsafe.some(p =>
    g.people.some(a => a.state === 'north' && distance(p, col(a.cell), row(a.cell)) <= 3)
  )
  if (pressure) {
    t.stats.exposed++
    const before = t.cohesion
    t.cohesion = Math.max(0, before - [0.3, 0.3, 0.2, 0.16][t.lesson])
    if (before >= 35 && t.cohesion < 35) signal(g, 'exposed', '결속 저하 · 고립 대원을 보호하라')
  } else if (!unsafe.length) t.cohesion = Math.min(100, t.cohesion + 0.2)
  if (t.exit === null) t.blocked = readyToEscort(g) ? null : 1
}
