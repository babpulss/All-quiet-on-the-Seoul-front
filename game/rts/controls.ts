import { groundAt, project } from '../projection'
import { clamp, type Point } from '../world'
import { deploy } from './orders'
import type { Game } from './sim'

export class Camera {
  w = 1280
  h = 720
  factor = 1
  zoom = 1
  x = 0
  y = 0
  get scale() {
    return this.factor * this.zoom
  }
  constructor() {
    this.reset()
  }
  resize(w: number, h: number) {
    this.w = w
    this.h = h
    this.reset()
  }
  reset() {
    this.factor = Math.min(this.w / 790, this.h / 520)
    this.zoom = 1
    const at = project(60, 28)
    this.x = this.w / 2 - at.x * this.scale
    this.y = this.h / 2 - at.y * this.scale
  }
  pan(dx: number, dy: number) {
    const anchor = project(60, 28)
    const maxX = this.w * 0.15 + 370 * (this.scale - this.factor),
      maxY = this.h * 0.12 + 260 * (this.scale - this.factor)
    const x = this.w / 2 - anchor.x * this.scale,
      y = this.h / 2 - anchor.y * this.scale
    this.x = clamp(this.x + dx, x - maxX, x + maxX)
    this.y = clamp(this.y + dy, y - maxY, y + maxY)
  }
  zoomAt(cursor: Point, zoom: number) {
    const ratio = clamp(zoom, 1, 3) / this.zoom
    this.zoom *= ratio
    this.pan((1 - ratio) * (cursor.x - this.x), (1 - ratio) * (cursor.y - this.y))
  }
  focus(points: Point[]) {
    this.reset()
    const screen = points.map((p) => this.screen(p))
    const xs = screen.map((p) => p.x),
      ys = screen.map((p) => p.y)
    const w = Math.max(...xs) - Math.min(...xs),
      h = Math.max(...ys) - Math.min(...ys)
    const p = { x: Math.min(...xs) + w / 2, y: Math.min(...ys) + h / 2 }
    this.zoomAt(p, Math.min(2, this.w / (w + 100), this.h / (h + 120)))
    this.pan(this.w / 2 - p.x, this.h / 2 - p.y)
  }
  screen(p: Point) {
    const q = project(p.x, p.y)
    return { x: q.x * this.scale + this.x, y: q.y * this.scale + this.y, scale: q.scale * this.scale }
  }
  ground(p: Point) {
    return groundAt({ x: (p.x - this.x) / this.scale, y: (p.y - this.y) / this.scale })
  }
}
export function box(g: Game, c: Camera, a: Point, b: Point) {
  const hit = g.officers
    .filter((m) => {
      const p = c.screen(m),
        y = p.y - 15 * p.scale
      return (p.x - a.x) * (p.x - b.x) <= 0 && (y - a.y) * (y - b.y) <= 0
    })
    .map((m) => m.id)
  if (hit.length) return hit
  // A shallow box on visible helmets can miss every torso in the projection.
  return g.officers
    .filter((m) => {
      const p = c.screen(m)
      return (
        (p.x - a.x) * (p.x - b.x) <= 0 &&
        p.y - 46 * p.scale <= Math.max(a.y, b.y) &&
        p.y >= Math.min(a.y, b.y)
      )
    })
    .map((m) => m.id)
}
export function plan(g: Game, ids: number[], a: Point, b?: Point, append = false) {
  return deploy(
    ids.map((id) => g.officers[id]),
    a,
    b,
    append
  )
}
