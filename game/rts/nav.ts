import { clamp, type Point } from '../world'

// This block is convex. The same curbs constrain orders, arcs, footsteps and the painting.
export const west = 44,
  east = 76,
  rear = 14,
  exit = 11,
  north = 10,
  south = 50,
  kerb = 0.54
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const open = (x: number, y: number) =>
  x >= west + kerb && x <= east - kerb && y >= north + kerb && y <= south - kerb
export function move(m: Point, dx: number, dy: number) {
  m.x = clamp(m.x + dx, west + kerb, east - kerb)
  m.y = clamp(m.y + dy, north + kerb, south - kerb)
}
export function mean(points: Point[]) {
  let x = 0,
    y = 0
  for (const p of points) {
    x += p.x
    y += p.y
  }
  return { x: x / points.length, y: y / points.length }
}
