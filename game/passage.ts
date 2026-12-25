import { areas, col, row, W, type Agent, type Game } from './world'
import { free, move, reaction } from './routing'
export const distance = (a: Agent, x: number, y: number) =>
  Math.max(Math.abs(col(a.cell) - x), Math.abs(row(a.cell) - y))
export const landed = (g: Game, p: Agent) => p.due <= g.tick

// One voluntary step into free space, in the same grid as everyone else.
// A stationary file makes room in sequence, starting with the empty end.
export function makeSpace(g: Game, k: number, keep: Set<number>, limit = 4) {
  if (free(g, k)) return true
  if (k < 0 || g.blocked[k]) return false
  const queue = [k],
    parent = new Map<number, number>([[k, -1]])
  const start = g.people[g.occ[k]]
  if (!start) return false
  const guard = g.training?.guard
  if (
    guard?.formed &&
    start.state === 'north' &&
    !start.duty &&
    !start.injured &&
    landed(g, start) &&
    start.holdUntil <= g.tick &&
    (start.reactionUntil ?? 0) <= g.tick &&
    distance(start, guard.x, guard.y) <= 8 &&
    reaction(g, start) === 'push'
  ) {
    start.reaction = 'push'
    start.reactionUntil = g.tick + 20
    start.holdUntil = start.braceUntil = g.tick + 3
    return false
  }
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i],
      p = g.people[g.occ[cell]]
    if (
      !p ||
      p.duty ||
      p.due > g.tick ||
      p.injured ||
      p.holdUntil > g.tick ||
      p.state === 'rescue' ||
      p.state === 'choir' ||
      p.state === 'watch'
    )
      continue
    const ring = g.training?.guard
    const dir = ring && col(cell) < ring.x ? -1 : 1
    const vertical = ring && row(cell) < ring.y ? -W : W
    const detour = ring?.formed && p.state === 'north' && reaction(g, p) === 'detour'
    for (const d of detour ? [dir, vertical, -vertical, -dir] : [vertical, dir, -dir, -vertical]) {
      const next = cell + d
      if (parent.has(next) || g.blocked[next] !== 0) continue
      if (free(g, next)) {
        if (keep.has(next)) continue
        let to = next
        for (let j = cell; j >= 0; j = parent.get(j)!) {
          const q = g.people[g.occ[j]]
          move(g, q, to, 3, true)
          q.holdUntil = g.tick + 5
          if (ring?.formed && q.state === 'north') {
            q.reaction = reaction(g, q)
            q.reactionUntil = g.tick + (q.reaction === 'push' ? 20 : 9)
            q.holdUntil = g.tick + (q.reaction === 'yield' ? 9 : 3)
          }
          if (q.team >= 0) g.squads[q.team].flow = null
          to = j
        }
        return true
      }
      if (Math.abs(col(next) - col(k)) + Math.abs(row(next) - row(k)) >= limit) continue
      parent.set(next, cell)
      queue.push(next)
    }
  }
  return false
}

// Short local routes for a detached detail. Seek any open slot, then let
// the neighbour there step clear if the footprint is still occupied.
export function approach(g: Game, a: Agent, goals: Set<number>, keep: Set<number>, lane: number, avoid?: Set<number>) {
  if (!landed(g, a) || a.holdUntil > g.tick || !goals.size) return
  // A detail already inside a crossing must leave it by that crossing.
  if (row(a.cell) >= 30 && row(a.cell) < 36) lane = areas.find(c => Math.abs(col(a.cell) + 0.5 - c.x) < 9)?.x ?? lane
  const parent = new Map<number, number>([[a.cell, -1]])
  const queue = [a.cell]
  for (let i = 0; i < queue.length && i < 2400; i++) {
    const cell = queue[i]
    if (goals.has(cell)) {
      let next = cell
      while (parent.get(next)! >= 0 && parent.get(next)! !== a.cell) next = parent.get(next)!
      if (next === a.cell || !makeSpace(g, next, keep)) return
      move(g, a, next, 2, true)
      return
    }
    for (const d of [W, -1, 1, -W]) {
      const k = cell + d
      if (g.blocked[k] !== 0 || parent.has(k) || avoid?.has(k)) continue
      if (row(k) >= 30 && row(k) < 36 && Math.abs(col(k) + 0.5 - lane) > 9) continue
      const other = g.people[g.occ[k]]
      if (
        other &&
        (other.duty || other.state === 'rescue' || other.injured || other.state === 'choir' || other.state === 'watch')
      )
        continue
      if (cell === a.cell && other && (other.due > g.tick || other.holdUntil > g.tick)) continue
      parent.set(k, cell)
      queue.push(k)
    }
  }
  // Blocked in the parent squad. Wait for a gap to actually open.
  const target = [...goals].sort((u, v) => distance(a, col(u), row(u)) - distance(a, col(v), row(v)))[0]
  const dx = Math.sign(col(target) - col(a.cell)),
    dy = Math.sign(row(target) - row(a.cell))
  for (const d of [dy * W, dx, -dx, -dy * W]) {
    const n = a.cell + d
    if (!d || g.blocked[n] || keep.has(n) || avoid?.has(n)) continue
    if (row(n) >= 30 && row(n) < 36 && Math.abs(col(n) + 0.5 - lane) > 9) continue
    if (!makeSpace(g, n, keep)) continue
    if (move(g, a, n, 2, true)) return
  }
}
