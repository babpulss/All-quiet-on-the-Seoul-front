import type { Point } from '../world'
import { box, Camera, plan } from './controls'
import { distance } from './nav'
import { whole, turn, type Turn, type Plan } from './orders'
import { create, halt, order, type Game } from './sim'

type Drag = { button: number; from: Point; to: Point; turn?: Turn; queuedTurn: boolean }
export class Session {
  game: Game
  camera = new Camera()
  ids: number[] = []
  showFlow = false
  ready = true
  drag: Drag | null = null
  cursor: Point = { x: -500, y: -500 }
  append = false
  signal: { text: string; until: number; bad: boolean } | null = null
  flash: { at: Point; ms: number } | null = null
  constructor(seed = 1) {
    this.game = create(seed)
    this.game.paused = true
    this.choose(2)
  }
  notice(text: string, bad = false) {
    this.signal = { text, bad, until: performance.now() + 1750 }
  }
  clear() {
    this.drag = null
    this.cursor = { x: -500, y: -500 }
  }
  togglePlay() {
    if (this.game.end) return
    this.ready = false
    this.game.paused = !this.game.paused
    this.signal = null
  }
  pause() {
    if (!this.ready) return this.togglePlay()
    // Space before the first order opens a planning pause.
    this.ready = false
    this.signal = null
  }
  private select(ids: number[], add: boolean, toggle = true) {
    const before = this.ids
    if (!add) this.ids = ids
    else if (toggle && ids.every((id) => before.includes(id)))
      this.ids = before.filter((id) => !ids.includes(id))
    else this.ids = [...new Set([...before, ...ids])].sort((a, b) => a - b)
    this.drag = null
    this.signal = null
  }
  choose(team: number, add = false) {
    const men = team === 3 ? this.game.officers : this.game.squads[team].members
    this.select(
      men.map((m) => m.id),
      team !== 3 && add
    )
  }
  selectPeers(id: number) {
    const plan = this.game.officers[id].current
    this.select(
      this.game.officers.filter((m) => m.current === plan).map((m) => m.id),
      false
    )
  }
  focus() {
    if (this.ids.length) this.camera.focus(this.ids.map((id) => this.game.officers[id]))
  }
  stop() {
    if (!this.ids.length || this.game.end) return
    this.clear()
    halt(this.game, this.ids)
    this.notice('현 위치 정지')
  }
  pick(p: Point) {
    let best = Infinity,
      id = -1
    for (const m of this.game.officers) {
      const a = this.camera.screen(m)
      const dx = p.x - a.x,
        dy = p.y - a.y
      const foot = Math.hypot(dx, dy * 2)
      const d = foot < 8 * a.scale ? foot - 8 * a.scale : Math.hypot(dx, (dy + 22 * a.scale) * 0.43)
      if (d < Math.max(10, 12 * a.scale) && d < best) {
        best = d
        id = m.id
      }
    }
    return id
  }
  handles(append = this.append) {
    const g = this.game,
      p = whole(
        this.ids.map((id) => g.officers[id]),
        append
      )
    if (!p || p.cols < 2) return []
    const points = p.spots.map((s) => {
      const m = append ? s : g.officers[s.id]
      return { id: s.id, x: m.x, y: m.y }
    })
    return [0, p.cols - 1].map((i) => ({
      at: this.camera.screen(points[i]),
      turn: {
        points,
        angle: append ? p.angle : g.officers[p.spots[0].id].angle,
        cols: p.cols,
        fixed: i ? 0 : p.cols - 1
      }
    }))
  }
  begin(button: number, from: Point) {
    if (this.game.end) return
    const handle = button === 2 ? this.handles().find((h) => distance(h.at, from) < 12) : undefined
    this.drag = { button, from, to: from, turn: handle?.turn, queuedTurn: this.append }
    this.cursor = from
  }
  move(to: Point) {
    this.cursor = to
    const d = this.drag
    if (!d) return
    if (d.button === 1) this.camera.pan(to.x - d.to.x, to.y - d.to.y)
    d.to = to
  }
  selected() {
    const d = this.drag
    if (!d || d.button !== 0 || distance(d.from, d.to) <= 6) return this.ids
    const marked = box(this.game, this.camera, d.from, d.to)
    return this.append ? [...new Set([...this.ids, ...marked])] : marked
  }
  preview(): Plan | null {
    const d = this.drag
    if (!d || d.button !== 2 || !this.ids.length) return null
    const draw = distance(d.from, d.to) > 6
    const b = this.camera.ground(d.to)
    if (d.turn) return draw && d.queuedTurn === this.append ? turn(d.turn, b) : null
    return plan(this.game, this.ids, this.camera.ground(d.from), draw ? b : undefined, this.append)
  }
  release(p: Point, append: boolean) {
    const d = this.drag
    if (!d || this.game.end) return false
    this.move(p)
    this.append = append
    const preview = this.preview()
    this.drag = null
    if (d.button === 0) {
      if (distance(d.from, p) > 6) this.select(box(this.game, this.camera, d.from, p), append, false)
      else {
        const id = this.pick(p)
        if (id >= 0) this.select([id], append)
        else if (!append) this.ids = []
      }
      return false
    }
    if (d.button !== 2) return false
    if (d.turn && d.queuedTurn !== append) {
      this.notice('회전 취소 · Shift를 누른 채 끝점을 잡아 예약해', true)
      return false
    }
    if (!preview || !order(this.game, preview, append)) {
      if (!d.turn || preview)
        this.notice(this.ids.length ? '도로 안에 대열을 그려' : '먼저 대원을 선택해', true)
      return false
    }
    if (this.ready) this.togglePlay()
    this.signal = null
    this.flash = { at: preview.spots[Math.floor(preview.cols / 2)], ms: performance.now() }
    return true
  }
}
