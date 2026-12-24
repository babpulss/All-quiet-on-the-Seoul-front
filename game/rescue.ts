import { W, at, col, row, snapshot, type Game, type Agent, type Zone } from './world'
import { distanceField, seek } from './routing'
import type { ExitSite } from './training'

export const shelters = [
  { x: 7, y: 42 },
  { x: 113, y: 51 }
]
export function shelter(site: ExitSite) {
  return shelters[site === 0 ? 0 : 1]
}

export function routeBlock(zones: Zone[], p: Agent, side: ExitSite | null) {
  const x = col(p.cell)
  const crossesCentre = side === null || (side === 0 ? x >= 50 : x < 70)
  if (crossesCentre && !zones[1].held) return 1
  if (side === 0 && x >= 32 && x <= 36 && !zones[0].held) return 0
  if (side === 2 && x < 88 && x >= 83 && !zones[2].held) return 2
  return null
}

function exposure(g: Game, p: Agent) {
  let crowd = 0
  const x = col(p.cell),
    y = row(p.cell)
  for (let j = y - 7; j <= y + 7; j++)
    for (let i = x - 7; i <= x + 7; i++) {
      const a = g.people[g.occ[at(i, j)]]
      if (!a) continue
      if (a.team >= 0 && !g.squads[a.team].rest && a.due <= g.tick) return -1
      if (a.state === 'north' && Math.abs(i - x) + Math.abs(j - y) <= 6) crowd++
    }
  return crowd >= 2 ? 1 : 0
}

function walk(g: Game, p: Agent, side: ExitSite) {
  if (p.due > g.tick) return
  const { x, y } = shelter(side)
  if (Math.abs(col(p.cell) - x) <= 2 && Math.abs(row(p.cell) - y) <= 2) {
    g.occ[p.cell] = -1
    p.state = 'gone'
    g.training!.home++
    return
  }
  // Replan on actual vacancies. An officer cannot walk through an occupied
  // rank or count as rescued until the last stride has finished.
  const targets = []
  for (let j = y - 2; j <= y + 2; j++)
    for (let i = x - 2; i <= x + 2; i++) {
      const k = at(i, j)
      if (g.occ[k] === -1) targets.push(k)
    }
  // Stay on the south side of the crossing. Cutting behind the advancing
  // shield line leaves a trailing officer sealed between two ranks.
  const road = g.blocked.slice()
  road.fill(1, 0, 35 * W)
  const f = distanceField(road, targets, undefined, { occ: g.occ, people: g.people, avoid: (a) => a !== p })
  // A confirmed exit lets the team run. With no clearance they approach cautiously.
  const pace = g.zones[side].held ? 2.65 : 4.6
  if (!seek(g, p, f, pace + p.rank * 0.09, x, y)) p.wait++
}

export function rescueStep(g: Game) {
  const t = g.training!
  let danger = false,
    protectedAll = true
  t.blocked = null
  for (const p of t.people) {
    if (p.state === 'gone') continue
    const side = p.rescueGate ?? t.exit
    const block = p.rescueGate === undefined ? routeBlock(g.zones, p, side) : null
    if (block !== null) t.blocked = block
    else if (side !== null) {
      walk(g, p, side)
      // Those past a gate finish the last stretch independently of the tail.
      if (side === 0 ? col(p.cell) < 32 : col(p.cell) >= 88) p.rescueGate = side
    }
    if (g.occ[p.cell] !== p.id) continue
    const nearby = exposure(g, p)
    danger ||= nearby === 1
    protectedAll &&= nearby === -1
  }
  if (danger) t.cohesion = Math.max(0, t.cohesion - 0.25)
  else if (protectedAll) t.cohesion = Math.min(100, t.cohesion + 0.3)
  if (t.home === t.total) g.end = 'rescued'
  else if (!t.cohesion) g.end = 'isolated'
  if (g.end) snapshot(g, 'end')
}
