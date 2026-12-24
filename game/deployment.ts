import { areas, col, row, rank, validLine, W, type Agent, type Game, type Line } from './world'

// A vehicle opening is walkable terrain but cannot carry a platoon.
// Keep it open to the bus and pedestrians. Deployment only uses the crossings.
export function platoonRoad(g: Game, x: number, formation: Agent[]) {
  if (!g.training) return g.blocked
  const road = g.blocked.slice()
  // Keep a way out through the departure crossing even when the new
  // formation is on the other side of town. Vehicle gaps stay closed.
  const lanes = areas.filter(
    a => Math.abs(a.x - x) <= 9 || formation.some(p => row(p.cell) >= 30 && Math.abs(col(p.cell) + 0.5 - a.x) <= 9)
  )
  for (let y = 30; y < 36; y++) {
    const start = y * W
    road.fill(1, start, start + W)
    for (const a of lanes) {
      const left = start + a.x - 9
      road.set(g.blocked.subarray(left, left + 18), left)
    }
  }
  return road
}

// Work from the requested angle and width back towards the near pavement.
// Do not turn an impossible order at the map edge into a different order.
export function resolveLine(g: Game, line: Line, squad: number): Line | null {
  if (!g.training || line.y < 21) return validLine(g, line) ? line : null
  if (
    !Number.isFinite(line.x + line.y + line.width + line.angle) ||
    line.y >= 79 ||
    line.width < 12 ||
    line.width > 24 ||
    line.x < 1 ||
    line.x >= 119
  )
    return null
  const top = new Int16Array(W).fill(29)
  for (const a of areas) top.fill(35, a.x - 9, a.x + 9)
  for (const p of g.people) {
    const friendly = p.team >= 0 && p.team !== squad && !p.duty && g.squads[p.team].site >= 0 && row(p.cell) >= 21
    if (!friendly && p.state !== 'north') continue
    const x = col(p.cell)
    top[x] = Math.min(top[x], row(p.cell) - 1)
  }
  for (let y = Math.min(35, line.y); y >= 10; y--) {
    const candidate = { ...line, y }
    const cells = rank(candidate)
    if (cells.length !== 54 || cells.some(k => k < 0 || g.blocked[k] || row(k) > top[col(k)])) continue
    return candidate
  }
  return null
}
