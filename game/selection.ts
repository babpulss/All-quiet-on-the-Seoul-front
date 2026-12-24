import type { Focus } from './markers'
import { type Game, type Line, type Point, position, rank } from './world'
import type { Move } from './sim'
import { camera } from './projection'

export function squadKey(code: string) {
  if (/^(Digit|Numpad)[1-4]$/.test(code)) return Number(code.at(-1)) - 1
}

export function selected(f: Focus) {
  return f.group ?? [f.selected]
}

export function groupLine(front: Line, index: number): Line {
  if (!index) return front
  const depth = index * (Math.ceil(54 / front.width) + 1)
  return { ...front, x: front.x + Math.sin(front.angle) * depth, y: front.y - Math.cos(front.angle) * depth }
}

export function overlapping(moves: Move[]) {
  const occupied = new Set<number>()
  for (const m of moves) {
    if (m.kind !== 'place') continue
    for (const k of rank(m.line)) {
      if (occupied.has(k)) return true
      occupied.add(k)
    }
  }
  return false
}

export function boxTeams(g: Game, start: Point, end: Point, elapsed = 0) {
  const project = camera(g)
  const x = Math.min(start.x, end.x),
    y = Math.min(start.y, end.y)
  const right = Math.max(start.x, end.x),
    bottom = Math.max(start.y, end.y)
  return g.squads
    .filter(s =>
      s.members.some(a => {
        const point = position(a, g.tick + elapsed)
        const { x: px, y: foot, scale } = project(point.x, point.y)
        const py = foot - 13.5 * scale
        return px >= x && px <= right && py >= y && py <= bottom
      })
    )
    .map(s => s.id)
}
