import { areas, col, row, deltas, at, sector, type Agent, type Game } from './world'
import { free, move } from './routing'

function flank(g: Game, a: Agent, p: Agent, d: number) {
  const s = g.squads[a.team]
  if (!s.contact && !s.backing) s.contactSite = p.goal
  s.contact++
  a.face = d
  p.face = (d + 4) % 8
  a.braceUntil = p.braceUntil = g.tick + 4
  const since = a.engagedAt ?? g.tick
  a.engagedAt = p.engagedAt = since
  if (g.tick - since < 4 || (g.tick - since + a.offset) % 13 !== 0) return
  const behind = g.people[g.occ[a.cell - deltas[d]]]
  const strong = behind?.team === a.team && !behind.duty && behind.due <= g.tick
  const yieldGuard = !strong && s.org < 45 && !a.duty
  const who = yieldGuard ? a : p,
    dir = yieldGuard ? (d + 4) % 8 : d
  // When the next footstep is crowded, the shoulders move out of the way.
  for (const turn of [0, 1, -1, 2, -2]) {
    const direction = (dir + turn + 8) % 8
    if (yieldGuard && turn) break
    const dest = who.cell + deltas[direction]
    if (yieldGuard && row(dest) > 35) continue
    if (
      direction % 2 &&
      !free(g, who.cell + deltas[(direction + 7) % 8]) &&
      !free(g, who.cell + deltas[(direction + 1) % 8])
    )
      continue
    if (!move(g, who, dest, 3)) continue
    who.lastAdvance = g.tick
    who.holdUntil = g.tick + 8
    who.face = yieldGuard ? d : (d + 4) % 8
    return
  }
  s.org = Math.max(0, s.org - 0.05)
}

// The old full-file exchange owns vertical contact inside each crossing.
// Here handle independent oblique, side and rear contacts at street level.
export function fieldContact(g: Game) {
  for (const s of g.squads) {
    if (s.rest) continue
    for (const a of s.members) {
      if (a.duty === 'custody' || a.duty === 'replacement' || a.due > g.tick || a.holdUntil > g.tick) continue
      const x = col(a.cell),
        y = row(a.cell)
      const lane = areas.findIndex(c => Math.abs(x + 0.5 - c.x) < 9)
      if (a.frontAt === g.tick) continue
      let found = false
      for (const d of [4, 2, 6, 0, 3, 5, 1, 7]) {
        const p = g.people[g.occ[a.cell + deltas[d]]]
        if (
          !p ||
          p.duty ||
          p.state !== 'north' ||
          p.injured ||
          p.frontAt === g.tick ||
          p.due > g.tick ||
          p.holdUntil > g.tick ||
          p.braceUntil === g.tick + 4
        )
          continue
        if (d % 2 && !free(g, at(col(p.cell), y)) && !free(g, at(x, row(p.cell)))) continue
        if (!a.duty && d === 4 && lane >= 0 && y >= 21 && y <= 41) continue
        flank(g, a, p, sector(col(p.cell) - x, row(p.cell) - y))
        found = true
        break
      }
      if (!found) a.engagedAt = undefined
    }
  }
}
