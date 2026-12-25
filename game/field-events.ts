import * as Effect from 'effect/Effect'
import * as PubSub from 'effect/PubSub'
import { radioText } from './hud'
import { Lifetime } from './lifetime'
import { journalEntry } from './outcome'
import { Reports } from './reports'
import { Radio, voiceForRadio, type Sound } from './sound'
import { dispatchCall, distress, type RadioEvent, type Topic } from './drill-radio'
import type { Session } from './controller'
import type { Game, Signal } from './world'

type Transmission = { event: RadioEvent; announce: boolean; now: number }

const radioOrder: Topic[] = ['danger', 'incident', 'evidence', 'escort', 'support']
// At 2× speed the longest dispatch (3.49 s) occupies just over 70 ticks.
const maxWaitTicks = 80

function stillCurrent(g: Game, e: Signal) {
  const t = g.training
  if (!t || g.end || g.tick - e.tick > maxWaitTicks) return false
  switch (e.code) {
    case 'collapseRisk': return g.lost > 0
    case 'exposed': return t.cohesion < 35 && !t.guard?.formed
    case 'protect': return !!t.guard && !t.guard.formed
    case 'partial': return !!t.guard && !t.guard.formed && t.safe.length === 3
    case 'covered': return !!t.guard?.formed
    case 'incidentPressure': return t.incident?.phase === 'open' && t.incident.denseTicks >= 30
    case 'interrupted': return t.evidence === 'open'
    default: return true
  }
}

export class FieldEvents {
  private readonly scope = new Lifetime()
  private readonly reports = new Reports()
  private readonly channel = new Radio()
  private readonly waiting = new Map<Topic, RadioEvent>()
  private readonly bus = this.scope.runSync(Effect.acquireRelease(PubSub.bounded<Transmission>(1), PubSub.shutdown))
  private readonly audio = this.scope.runSync(PubSub.subscribe(this.bus))
  private readonly captions = this.scope.runSync(PubSub.subscribe(this.bus))
  private readonly journal = this.scope.runSync(PubSub.subscribe(this.bus))
  private cursor = 0
  private checkedIn = false
  private closed = false
  private until = 0
  firstReport = ''
  line = ''

  caption(now: number) {
    if (now >= this.until) this.line = ''
    return this.line
  }

  // Drain all subscriptions in the same tick, before another event or a screen change.
  private readonly consume = Effect.gen({ self: this }, function* () {
    const entry = yield* PubSub.take(this.journal)
    this.firstReport ||= journalEntry(entry.event)
    const { event, announce, now } = yield* PubSub.take(this.captions)
    if (announce) {
      const cue = voiceForRadio(event)
      this.line = radioText(event)
      this.until = now + Math.max(2000, cue ? cue.clip.length * 1000 + 170 : 2300)
    }
    return yield* PubSub.take(this.audio)
  })

  dispatch(session: Session, sound: Sound) {
    const g = session.game
    const broadcast = (event: RadioEvent) => {
      if (this.closed) return
      const now = sound.clock()
      const announce = this.channel.accept(event, now, session.speed, !g.training || g.training.operation)
      const audio = this.scope.runSync(Effect.andThen(PubSub.publish(this.bus, { event, announce, now }), this.consume))
      sound.radio(audio.event, audio.announce)
    }
    const send = (signal: Signal) => {
      if (!g.training) return broadcast(signal)
      const call = dispatchCall(signal)
      if (g.training.operation && !call) return broadcast(signal)
      const event = { ...signal, drill: true }
      if (!call?.topic) return broadcast(event)
      this.waiting.set(call.topic, event)
    }
    if (g.training && !this.checkedIn) {
      this.checkedIn = true
      const entry = distress(g.training.lesson)
      // Decode without stalling input. The field owns the wait, so a restart
      // cancels the old report even when it shares the next scene's buffer.
      this.scope.fork(
        Effect.map(sound.prepare(['dispatch']), () => {
          if (!g.end && g.tick < 40) send(entry)
        })
      )
    }
    while (!this.closed && this.cursor < g.events.length) {
      const e = g.events[this.cursor++]
      // Give the first counter-command 26 ticks before the spotter speaks.
      if (e.code === 'approach') this.reports.post(e, send)
      else send(e)
    }
    // Acknowledgements survive busy airtime. Do not replay an earlier stage
    // of a rescue or incident, or talk over the next timed story exchange.
    if (!this.closed && this.waiting.size && !this.channel.busy(sound.clock())) {
      for (const topic of radioOrder) {
        const event = this.waiting.get(topic)
        if (!event) continue
        this.waiting.delete(topic)
        if (!stillCurrent(g, event)) continue
        broadcast({ ...event, tick: g.tick })
        if (this.closed || this.channel.busy(sound.clock())) break
      }
    }
    if (!this.closed) this.reports.advance(g.tick)
  }

  close() {
    if (this.closed) return
    this.closed = true
    this.waiting.clear()
    this.reports.close()
    this.scope.close()
  }
}
