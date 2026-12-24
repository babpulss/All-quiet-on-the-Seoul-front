import { Sound, soundscape } from './sound'
import { areas, type Point } from './world'
import { createSession, clearPlan, issue, update, pause, play } from './controller'
import type { Command } from './sim'
import type { Focus } from './scene'
import { hudSnapshot } from './hud'
import { ViewStore } from './view'
import { captureOwner } from './lifetime'
import { FieldEvents } from './field-events'

export class Battle {
  session = createSession()
  readonly focus: Focus = { selected: 3, preview: null, busMode: false, hoverGap: -1, hoverArea: -1, flow: true }
  readonly hud = new ViewStore(hudSnapshot(this.session, this.focus))
  readonly messages = new ViewStore({ notice: '', radio: '' })
  private readonly withOwner = captureOwner()
  private field = new FieldEvents()
  private active = true
  private ordered = false
  private toast = ''
  private toastUntil = 0
  drag: { start: Point; id: number; field: HTMLCanvasElement } | null = null
  dirty = true

  constructor(private sound: Sound) {}

  reset(auto: boolean) {
    this.session = createSession(auto)
    this.active = true
    this.ordered = false
    this.focus.selected = 3
    this.field.close()
    this.field = this.withOwner(() => new FieldEvents())
    this.toast = ''
    this.toastUntil = 0
    this.cancelPointer()
  }

  private refresh() {
    this.dirty = true
    this.hud.publish(hudSnapshot(this.session, this.focus, this.hud.snapshot()))
    this.notify(performance.now())
  }

  private resetPointer() {
    const { focus, drag } = this
    if (focus.busMode) this.toast = ''
    this.drag = null
    if (drag?.field.hasPointerCapture(drag.id)) drag.field.releasePointerCapture(drag.id)
    focus.preview = null
    focus.busMode = false
    focus.hoverGap = focus.hoverArea = -1
  }

  cancelPointer() {
    this.resetPointer()
    this.refresh()
  }

  flow(value: boolean) {
    this.focus.flow = value
    this.refresh()
  }

  speed() {
    this.session.speed = this.session.speed === 1 ? 2 : 1
    this.refresh()
  }

  private submit(command: () => void) {
    const { session } = this
    session.game.commands.submit(() => {
      if (this.active && this.session === session) command()
    })
  }

  halt() {
    this.submit(() => this.pauseNow())
  }

  private pauseNow() {
    if (this.session.phase !== 'run') return
    pause(this.session)
    this.sound.suspend(true)
    this.refresh()
  }

  toggle() {
    this.submit(() => {
      if (this.session.phase === 'run') return this.pauseNow()
      this.resume()
      this.refresh()
    })
  }

  private resume() {
    const { session, sound } = this
    this.resetPointer()
    if (session.phase === 'plan') {
      sound.preload(['steps', 'stage', 'rally', 'bus', 'orders', 'impact', 'wave'])
      sound.effect('rally', 0.18, 1.15, 11.5, true)
      sound.effect('steps', soundscape.steps, 0, 6.9, true)
      this.ordered = session.pending.some(q => !!q.move)
    }
    this.toast = ''
    sound.suspend(false)
    play(session)
    sound.sync(session.game.fronts, session.game.tick, session.speed)
  }

  tick(dt: number, now: number) {
    if (!this.active) return false
    const { session, sound } = this
    const g = session.game,
      prior = g.tick
    if (session.phase === 'run') {
      update(session, dt)
      if (g.tick !== prior) {
        sound.sync(g.fronts, g.tick, session.speed, this.session.phase === 'pause')
        this.hud.publish(hudSnapshot(session, this.focus, this.hud.snapshot()))
        if (!this.active || session !== this.session) return false
      }
      this.field.dispatch(session, sound)
      if (!this.active || session !== this.session) return false
      this.dirty = true
    }
    if (g.tick !== prior || this.toast || this.field.line) this.notify(now)
    return this.active && session === this.session && session.phase === 'finished'
  }

  toastFor(message: string, ms = 2200) {
    this.toast = message
    this.toastUntil = performance.now() + ms
    this.refresh()
  }

  deploy(area: number) {
    if (this.focus.busMode) return this.toastFor('점선 안이나 정차 위치를 눌러')
    this.send({ kind: 'support', squad: this.focus.selected, area })
  }

  send(command: Command) {
    this.submit(() => this.apply(command))
  }

  private apply(command: Command) {
    const error = issue(this.session, command)
    if (error) {
      this.toastFor(error)
      return
    }
    this.resetPointer()
    if (this.session.phase === 'plan') this.resume()
    if (command.kind === 'place' || command.kind === 'rest' || command.kind === 'support') {
      const s = this.session.game.squads[command.squad]
      this.ordered = true
      const action =
        command.kind === 'place'
          ? '대열 변경'
          : command.kind === 'support'
            ? areas[command.area].id + ' 지원'
            : '후방 복귀'
      if (
        this.session.phase === 'run' &&
        command.kind === 'support' &&
        s.started < this.session.game.tick &&
        s.site === command.area
      ) {
        this.toastFor(s.id + 1 + '소대  ·  이미 ' + areas[command.area].id + ' 담당', 1150)
        return
      }
      this.toastFor(command.squad + 1 + '소대  ·  ' + action + (this.session.phase === 'run' ? '' : ' 예약'), 1300)
    } else {
      this.toastFor(
        command.kind === 'bus'
          ? this.session.phase === 'run'
            ? '지원 버스  ·  2초 뒤 출발'
            : '지원 버스 예약'
          : '지원 버스 취소'
      )
    }
  }
  chooseBus() {
    if (this.session.game.bus.used) {
      this.toastFor('지원 버스가 이미 출발했어')
      return
    }
    if (this.session.busPlan >= 0 || this.session.game.bus.slot >= 0) {
      this.send({ kind: 'cancelBus' })
      return
    }
    if (this.focus.busMode) {
      this.cancelPointer()
      return
    }
    this.toast = ''
    this.focus.busMode = true
    this.focus.preview = null
    this.refresh()
  }
  pick(i: number) {
    this.resetPointer()
    this.focus.selected = i
    this.toast = ''
    this.refresh()
  }
  clearOrders() {
    const squad = this.focus.selected
    this.submit(() => {
      clearPlan(this.session, squad)
      this.resetPointer()
      this.toastFor(squad + 1 + '소대 예약 취소', 1300)
    })
  }
  leave() {
    this.active = false
    this.field.close()
    this.resetPointer()
  }

  get firstReport() {
    return this.field.firstReport
  }

  private notify(now: number) {
    const g = this.session.game
    let note = ''
    if (this.session.phase === 'plan' && this.focus.selected === 3) note = '중앙 돌파  ·  B를 눌러 4소대 투입'
    if (this.session.phase === 'run' && g.tick >= 80 && g.tick < 180 && !this.ordered)
      note = '4소대 선택 후 B를 눌러 중앙 지원'
    if (this.session.notice === 'turn') note = '노란 옷 일행 귀가  ·  양옆 출구로 가는 길 확인'
    if (this.session.notice === 'loss') {
      const e = g.events.find(e => e.code === 'loss')!
      note = e.message + '  ·  소대와 지원 거점 선택 후 재개'
    }
    if (now >= this.toastUntil) this.toast = ''
    if (this.toast) note = this.toast
    else if (this.focus.busMode) note = ''
    const radio = this.focus.busMode ? '' : this.field.caption(this.sound.clock())
    const last = this.messages.snapshot()
    if (last.notice !== note || last.radio !== radio) this.messages.publish({ notice: note, radio })
  }
}
