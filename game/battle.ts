import { requestSupport, startRecord, publishRecord } from './support'
import type { Lesson, ExitSite } from './training'
import { Sound, soundscape } from './sound'
import { areas, type Point, type Line } from './world'
import { createSession, clearPlan, issue, issueGroup, update, pause, play } from './controller'
import type { Command, Move } from './sim'
import { groupLine, selected } from './selection'
import type { Focus } from './scene'
import { intervene,interventionCost } from './incident'
import { hudSnapshot, radioText } from './hud'
import { ViewStore } from './view'
import { captureOwner } from './lifetime'
import { FieldEvents } from './field-events'
import { distress } from './drill-radio'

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
  drag: { start: Point; id: number; field: HTMLCanvasElement; box: boolean; shift: boolean } | null = null
  dirty = true

  constructor(private sound: Sound) {}

  reset(auto: boolean, lesson?: Lesson) {
    this.session = createSession(auto, lesson)
    this.active = true
    this.ordered = false
    this.focus.selected = lesson === 2 ? 1 : 3
    this.focus.group = undefined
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
    if (this.session.game.training?.confirm != null) {
      this.session.game.training.confirm = null
      this.toast = ''
    }
    this.drag = null
    if (drag?.field.hasPointerCapture(drag.id)) drag.field.releasePointerCapture(drag.id)
    focus.preview = null
    focus.box = undefined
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
      const effects = ['steps', 'rally', 'bus', 'impact', 'wave']
      if (!session.game.training) effects.push('stage', 'orders')
      sound.preload(effects)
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
    if (g.training && session.phase === 'plan') this.field.dispatch(session, sound)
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

  reinforce() {
    this.trainingAction('call')
  }
  record() {
    this.trainingAction('record')
  }
  publish() {
    this.trainingAction('publish')
  }

  private trainingAction(action: 'call' | 'record' | 'publish') {
    this.submit(() => {
      const { game: g, phase } = this.session
      if (!g.training || phase === 'finished') return
      if (phase === 'pause') return this.toastFor('작전을 재개하라')
      if (action !== 'publish' && this.focus.group) return this.toastFor('한 소대를 선택하라')
      if (action !== 'call'||g.training.confirm==='incident') g.training.confirm = null
      const error =
        action === 'call'
          ? requestSupport(g, this.focus.selected)
          : action === 'record'
            ? startRecord(g, this.focus.selected)
            : publishRecord(g)
      if (error) return this.toastFor(error)
      this.resetPointer()
      if (g.end) this.session.phase = 'finished'
      else if (phase === 'plan') this.resume()
      this.toastFor(
        action === 'call'
          ? '증원 요청  ·  주목도 +16'
          : action === 'record'
            ? '중앙 채증 개시'
            : '기록 공개  ·  주목도 −25'
      )
    })
  }

  intervene() {
    this.submit(()=>{
      const {game,phase}=this.session
      if(phase!=='run')return
      const error=intervene(game)
      if(error)return this.toastFor(error)
      this.resetPointer()
      if(game.end)this.session.phase='finished'
      else this.toastFor('분리·체포 · 주목도 +'+interventionCost)
    })
  }

  protect() {
    if(this.focus.group)return this.toastFor('한 소대를 선택하라')
    this.send({kind:'protect',squad:this.focus.selected})
  }

  escort(area: ExitSite) {
    this.send({ kind: 'escort', area })
  }

  deploy(area: number) {
    if (this.focus.busMode) return this.toastFor('점선 안이나 정차 위치를 눌러')
    this.groupOrder(selected(this.focus).map(squad => ({ kind: 'support', squad, area })))
  }

  place(line: Line) {
    this.groupOrder(selected(this.focus).map((squad, i) => ({ kind: 'place', squad, line: groupLine(line, i) })))
  }

  rest() {
    this.groupOrder(selected(this.focus).map(squad => ({ kind: 'rest', squad })))
  }

  private groupOrder(moves: Move[]) {
    if (moves.length === 1) return this.send(moves[0])
    this.submit(() => {
      const error = issueGroup(this.session, moves)
      if (error) return this.toastFor(error)
      this.resetPointer()
      if (this.session.phase === 'plan') this.resume()
      this.ordered = true
      const first = moves[0]
      const action =
        first.kind === 'support' ? areas[first.area].name + ' 지원' : first.kind === 'place' ? '대열 변경' : '후방 복귀'
      this.toastFor(
        moves.map(m => m.squad + 1).join('·') + '소대  ·  ' + action + (this.session.phase === 'pause' ? ' 예약' : '')
      )
    })
  }

  send(command: Command) {
    this.submit(() => this.apply(command))
  }

  private apply(command: Command) {
    if (this.session.game.training) this.session.game.training.confirm = null
    const error = issue(this.session, command)
    if (error) {
      this.toastFor(error)
      return
    }
    this.resetPointer()
    if (this.session.phase === 'plan') this.resume()
    if(command.kind==='protect'){
      this.ordered=true
      return this.toastFor(command.squad+1+'소대 · 원형 보호'+(this.session.phase==='pause'?' 예약':''))
    }
    if (command.kind === 'escort') {
      this.toastFor(
        (command.area === 0 ? '서측' : '동측') + (this.session.phase === 'pause' ? ' 호송 예약' : ' 호송 개시')
      )
      return
    }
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
    this.resetPointer()
    this.toast = ''
    this.focus.busMode = true
    this.focus.preview = null
    this.refresh()
  }
  pick(i: number, toggle = false) {
    this.select([i], toggle)
  }
  select(ids: number[], toggle = false) {
    this.resetPointer()
    const next = new Set(toggle ? selected(this.focus) : [])
    for (const id of ids) {
      if (!this.session.game.squads[id]) continue
      if (toggle && next.has(id)) next.delete(id)
      else next.add(id)
    }
    if (next.size) {
      this.focus.selected = [...next].at(-1)!
      this.focus.group = next.size > 1 ? [...next] : undefined
    }
    this.toast = ''
    this.refresh()
  }
  clearOrders() {
    const squads = selected(this.focus)
    this.submit(() => {
      this.session.escortPlan = null
      for (const squad of squads) clearPlan(this.session, squad)
      this.resetPointer()
      this.toastFor(squads.map(i => i + 1).join('·') + '소대 예약 취소', 1300)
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
    if (g.training) note = ''
    if (now >= this.toastUntil) this.toast = ''
    if (this.toast) note = this.toast
    else if (this.focus.busMode) note = ''
    const radio =
      this.focus.busMode && !g.training
        ? ''
        : g.training && this.session.phase === 'plan'
          ? radioText(distress(g.training.lesson))
          : this.field.caption(this.sound.clock())
    const last = this.messages.snapshot()
    if (last.notice !== note || last.radio !== radio) this.messages.publish({ notice: note, radio })
  }
}
