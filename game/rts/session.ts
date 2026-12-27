import { clamp, type Point } from '../world'
import { box, Camera, plan } from './controls'
import { cancelDetail, detain, type Shove } from './custody'
import { distance } from './nav'
import { whole, turn, type Turn, type Plan } from './orders'
import { Radio } from './radio'
import { guard, holding } from './rear'
import { charge, chargeCost, effort, push } from './push'
import { spray } from './water'
import { create, halt, hz, order, type Game } from './sim'

const dragThreshold = 6
type Drag = {
  button: number
  from: Point
  to: Point
  turn?: Turn
  queuedTurn: boolean
  event?: Shove
  dragged?: boolean
}
export class Session {
  game: Game
  camera = new Camera()
  radio = new Radio()
  ids: number[] = []
  showFlow = false
  ready = true
  aiming = false
  private latest: 'water' | 'separation' = 'water'
  drag: Drag | null = null
  cursor: Point = { x: -500, y: -500 }
  append = false
  signal: { text: string; until: number; bad: boolean } | null = null
  flash: { at: Point; ms: number } | null = null
  constructor(seed = 1) {
    this.game = create(seed)
    this.game.paused = true
    this.ids = this.game.squads[2].members.map((m) => m.id)
  }
  notice(text: string, bad = false) {
    this.signal = { text, bad, until: performance.now() + 1750 }
  }
  clear() {
    this.aiming = false
    this.drag = null
    this.cursor = { x: -500, y: -500 }
  }
  togglePlay() {
    if (this.game.end) return
    this.radio.clear()
    this.ready = false
    this.game.paused = !this.game.paused
    this.signal = null
  }
  pause() {
    if (!this.ready) return this.togglePlay()
    this.radio.clear()
    // Space before the first order opens a planning pause.
    this.ready = false
    this.signal = null
  }
  private select(ids: number[], add: boolean, toggle = true) {
    this.aiming = false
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
    this.radio.call(this.game, this.ids, 'group')
  }
  selectPeers(id: number) {
    const member = this.game.officers[id]
    const peers = this.game.officers.filter(m => {
      if (member.duty) return !!m.duty
      if (member.block) return m.block?.actor === member.block.actor && !m.duty
      return !m.duty && !m.block && m.current === member.current
    })
    this.select(peers.map(m => m.id), false)
    this.radio.call(this.game, this.ids, 'group')
  }
  focus() {
    if (this.ids.length) this.camera.focus(this.ids.map((id) => this.game.officers[id]))
  }
  private assignedOnly() {
    const detail = this.game.rear.detail
    if (!detail || !this.ids.length || this.ids.some(id => !this.game.officers[id].duty)) return false
    this.notice(detail.phase === 'approach' && this.game.paused
      ? '분리 예약 중 · Esc로 취소'
      : '인계를 마치면 자동으로 복귀합니다')
    return true
  }
  stop() {
    if (!this.ids.length || this.game.end) return
    this.clear()
    if (this.game.rear.detail?.phase !== 'approach' && this.assignedOnly()) return
    halt(this.game, this.ids)
    this.radio.call(this.game, this.ids, 'stop')
    this.notice('현 위치 정지')
  }
  guard() {
    if (this.game.end) return
    this.clear()
    if (this.assignedOnly()) return
    const changed = guard(this.game, this.ids)
    if (!changed.length) return this.notice('후방에 대기 중인 대원을 선택하세요', true)
    if (this.ready) this.togglePlay()
    const active = this.game.officers[changed[0]].guarding
    this.radio.call(this.game, changed, 'stop')
    this.notice((active ? '후방 경계' : '경계 해제') + ' · ' + changed.length + '명')
  }
  cancelSeparation() {
    if (!this.game.paused || !cancelDetail(this.game)) return false
    this.notice(this.pending === 'water' ? '분리 취소 · 살수 예약 유지' : '분리 예약 취소')
    return true
  }
  get pending() {
    const g = this.game
    const water = g.water.shot && g.water.shot.start > g.tick
    const separation = g.paused && g.rear.detail?.phase === 'approach'
    if (water && separation) return this.latest
    if (water) return 'water'
    if (separation) return 'separation'
  }
  cancelPending() {
    if (this.aiming) return this.cancelWater()
    if (this.drag) return false
    if (this.pending === 'separation') return this.cancelSeparation()
    return this.cancelWater()
  }
  shoveMarker() {
    const { shove, detail } = this.game.rear
    if (!shove || detail || this.game.end || this.aiming) return
    const c = this.camera
    const at = c.screen(shove.actor)
    if (at.x < 0 || at.x > c.w || at.y < 0 || at.y > c.h + 25 * at.scale) return
    return {
      x: clamp(at.x + (shove.actor.x < 60 ? -55 : 55), 64, c.w - 64),
      y: clamp(at.y - 45 * at.scale - 20, 18, c.h - 18)
    }
  }
  incidentAt(p: Point) {
    const marker = this.shoveMarker()
    const event = this.game.rear.shove
    if (!marker || !event) return
    if (Math.abs(marker.x - p.x) <= 56 && Math.abs(marker.y - p.y) <= 16) return event
    const body = this.camera.screen(event.actor)
    if (Math.abs(body.x - p.x) <= Math.max(10, 10 * body.scale) &&
      p.y >= body.y - 40 * body.scale && p.y <= body.y + 6) return event
  }
  charge() {
    if (this.game.end) return
    if (!this.ids.length) return this.notice('돌진할 대원을 선택하세요', true)
    this.clear()
    if (this.assignedOnly()) return
    const g = this.game
    const runners = charge(g, this.ids)
    if (!runners.length) {
      const men = this.ids.map((id) => g.officers[id])
      if (men.every(m => m.block || m.duty)) return this.notice('경계 중인 대원은 R로 해제하세요', true)
      if (men.some((m) => m.charge)) return
      const wait = Math.min(...men.map((m) => Math.max(m.chargeReadyAt, m.pushReadyAt) - g.tick))
      if (wait > 0) return this.notice(Math.ceil(wait / hz) + '초 후 다시 돌진할 수 있습니다')
      if (men.every((m) => m.stamina < chargeCost + effort)) return this.notice('지친 대원을 교대하세요', true)
      return this.notice('앞줄에 붙었다면 F로 밀어내세요', true)
    }
    if (this.ready) this.togglePlay()
    this.radio.call(g, runners.map((m) => m.id), 'move')
    const watch = this.ids.filter(id => g.officers[id].block && !g.officers[id].duty).length
    this.notice('방패 돌진' + (g.paused ? ' 예약' : '') + ' · ' + runners.length + '명' +
      (watch ? ' · 후방 경계 ' + watch + '명' : ''))
  }
  cancelWater() {
    const w = this.game.water
    if (!this.aiming && (!w.shot || w.shot.start <= this.game.tick)) return false
    const shot = w.shot
    this.clear()
    w.shot = undefined
    this.signal = null
    if (shot) this.notice(this.pending === 'separation' ? '살수 취소 · 분리 예약 유지' : '살수 예약 취소')
    return true
  }
  aimWater() {
    if (this.game.end || this.cancelWater()) return
    const w = this.game.water
    if (!w.left) return this.notice('살수차를 모두 사용했습니다', true)
    const wait = w.readyAt - this.game.tick
    if (wait > 0) return this.notice(Math.ceil(wait / hz) + '초 후 다시 사용할 수 있습니다')
    this.signal = null
    this.drag = null
    this.aiming = true
  }
  push() {
    if (this.game.end) return
    this.aiming = false
    if (this.assignedOnly()) return
    if (!this.ids.length) return this.notice('먼저 대원을 선택하세요', true)
    const line = push(this.game, this.ids)
    if (!line.front.length) {
      if (this.ids.some((id) => this.game.officers[id].push)) return
      if (this.ids.some((id) => this.game.officers[id].charge)) return this.notice('돌진 중 · 접촉하면 자동으로 밉니다')
      if (line.wait) return this.notice(Math.ceil(line.wait / hz) + '초 후 다시 밀 수 있습니다')
      if (this.ids.some(id => this.game.officers[id].block && !holding(this.game.officers[id])))
        return this.notice('후방 접근 중 · 방패가 닿으면 F를 누르세요')
      if (this.ids.every((id) => this.game.officers[id].stamina < effort))
        return this.notice('지친 대원을 교대하세요', true)
      return this.notice('앞줄에 붙거나 Q로 돌진하세요', true)
    }
    this.clear()
    if (this.ready) this.togglePlay()
    const ranks = '앞줄 ' + line.front.length + '명' + (line.back.length ? ' · 뒷줄 ' + line.back.length + '명' : '')
    this.notice((this.game.paused ? '밀기 예약' : '밀어내기') + '　' + ranks)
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
      members = this.ids.map((id) => g.officers[id]),
      p = whole(
        members,
        append
      )
    if (!p || p.cols < 2 || members.some(m => m.duty || m.block)) return []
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
  handleAt(p: Point, handles = this.handles()) {
    let closest: (typeof handles)[number] | undefined
    let radius = 18
    for (const handle of handles) {
      const d = distance(handle.at, p)
      if (d > radius) continue
      radius = d
      closest = handle
    }
    return closest
  }
  begin(button: number, from: Point) {
    if (this.game.end) return
    if (this.aiming && button === 2) {
      this.cancelWater()
      return
    }
    const handle = button === 2 ? this.handleAt(from) : undefined
    const event = button === 2 ? this.incidentAt(from) : undefined
    this.drag = { button, from, to: from, turn: handle?.turn, queuedTurn: this.append, event }
    this.cursor = from
  }
  move(to: Point) {
    this.cursor = to
    const d = this.drag
    if (!d) return
    if (d.event && distance(d.from, to) > dragThreshold) d.dragged = true
    if (d.button === 1) this.camera.pan(to.x - d.to.x, to.y - d.to.y)
    d.to = to
  }
  selected() {
    const d = this.drag
    if (this.aiming || !d || d.button !== 0 || distance(d.from, d.to) <= dragThreshold) return this.ids
    const marked = box(this.game, this.camera, d.from, d.to, this.append)
    return this.append ? [...new Set([...this.ids, ...marked])] : marked
  }
  preview(): Plan | null {
    const d = this.drag
    if (!d || d.button !== 2 || !this.ids.some(id => !this.game.officers[id].duty)) return null
    const draw = distance(d.from, d.to) > dragThreshold
    if (!draw && d.event) return null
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
    if (this.aiming && d.button === 0) {
      if (!spray(this.game, this.camera.ground(p))) {
        this.notice('차도 안을 선택하세요', true)
        return false
      }
      this.aiming = false
      this.latest = 'water'
      if (this.ready) this.togglePlay()
      this.notice(this.game.paused ? '살수 예약 · Esc로 취소' : '살수 개시')
      return false
    }
    if (d.button === 0) {
      const boxSelect = distance(d.from, p) > dragThreshold
      if (boxSelect) this.select(box(this.game, this.camera, d.from, p, append), append, false)
      else {
        const id = this.pick(p)
        if (id >= 0) this.select([id], append)
        else if (!append) this.ids = []
        else return false
      }
      this.radio.call(this.game, this.ids, boxSelect || append ? 'group' : 'single')
      return false
    }
    if (d.button !== 2) return false
    if (d.event && distance(d.from, d.to) <= dragThreshold) {
      if (d.dragged) return false
      const error = d.event === this.game.rear.shove
        ? detain(this.game, this.ids, d.event.actor)
        : '밀침이 끝났습니다'
      if (error) {
        this.notice(error, true)
        return false
      }
      this.latest = 'separation'
      this.notice(this.game.paused ? '분리 예약 · Esc로 취소' : '분리 지시 · 2명 출동')
      return true
    }
    if (d.turn && d.queuedTurn !== append) {
      this.notice('회전 취소 · Shift를 누른 채 끝점을 잡아 예약하세요', true)
      return false
    }
    if (this.assignedOnly()) return false
    if (!preview || !order(this.game, preview, append)) {
      if (!d.turn || preview)
        this.notice(this.ids.length ? '도로 안에 대열을 그리세요' : '먼저 대원을 선택하세요', true)
      return false
    }
    if (this.ready) this.togglePlay()
    const retreat = preview.spots.reduce((n, spot) => n + this.game.officers[spot.id].y - spot.y, 0)
    const kind = distance(d.from, p) > dragThreshold ? 'line' : retreat > 2 * preview.spots.length ? 'back' : 'move'
    this.radio.call(this.game, this.ids, kind)
    this.signal = null
    this.flash = { at: preview.spots[Math.floor(preview.cols / 2)], ms: performance.now() }
    return true
  }
}
