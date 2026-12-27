import { sector, type Point } from '../world'
import type { Plan } from './orders'
export type Body = Point & {
  id: number
  team: number
  role: string
  dir: number
  vx: number
  vy: number
  oldX: number
  oldY: number
  pace: number
  steps: number
  contact: number
}
export type Officer = Body & {
  current: Plan
  queue: Plan[]
  path: Point[]
  target: Point
  moving: boolean
  angle: number
  stamina: number
  support: number
  load: number
  push?: { hit: number; front: boolean; ordered: boolean; speed: number; charged: boolean }
  pushReadyAt: number
  charge?: number
  chargeReadyAt: number
  guarding?: boolean
  block?: { actor: Walker; at: Point }
  duty?: Point
}
export type Walker = Body & {
  patience: number
  lane: number
  give: number
  density: number
  blocked?: number
  inCustody?: boolean
  leaving?: { curb: number; after: number }
}
export function body(id: number, team: number, role: string, p: Point): Body {
  return {
    id,
    team,
    role,
    x: p.x,
    y: p.y,
    dir: team < 0 ? 0 : 4,
    vx: 0,
    vy: 0,
    oldX: p.x,
    oldY: p.y,
    pace: 0,
    steps: 0,
    contact: 0
  }
}
export function stride(m: Body) {
  const dx = m.x - m.oldX,
    dy = m.y - m.oldY,
    d = Math.hypot(dx, dy)
  m.steps += d
  m.pace = m.pace * 0.72 + d * 5.6
  if (d > 0.018) m.dir = sector(dx, dy)
  m.contact = Math.max(0, m.contact - 1)
}
