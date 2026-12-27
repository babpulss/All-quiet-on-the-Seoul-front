import type { Point } from '../world'
import { distance, open } from './nav'
import type { Game } from './sim'

export const sprayRadius = 5, travelTicks = 6, sprayTicks = 40
const recharge = 160
export type Water = {
  left: number
  readyAt: number
  shot?: { at: Point; start: number }
}

export function spray(g: Game, at: Point) {
  const w = g.water
  if (g.end || w.shot || !w.left || w.readyAt > g.tick || !open(at.x, at.y)) return false
  w.shot = { at: { ...at }, start: g.tick + 1 }
  return true
}

export function updateWater(g: Game) {
  const w = g.water
  if (!w.shot) return
  const { at, start } = w.shot
  const age = g.tick - start
  if (!age) {
    w.left--
    w.readyAt = g.tick + recharge
  }
  if (age < travelTicks) return
  if (age >= travelTicks + sprayTicks) {
    w.shot = undefined
    return
  }
  // Apply a temporary flow, not a position change. People can slide
  // around the edges and still collide with both rows of shields.
  for (const p of g.crowd) {
    if (p.inCustody) continue
    const d = distance(p, at)
    if (d >= sprayRadius) continue
    p.give = Math.max(6, p.give)
    p.vy = Math.max(p.vy, 1.4 + 2.5 * (1 - d / sprayRadius))
    p.vx = p.vx * 0.6 + (p.x - at.x) * 0.18
  }
}
