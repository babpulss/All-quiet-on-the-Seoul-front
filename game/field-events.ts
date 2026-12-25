import * as Effect from 'effect/Effect'
import * as PubSub from 'effect/PubSub'
import { radioText } from './hud'
import { Lifetime } from './lifetime'
import { journalEntry } from './outcome'
import { Reports } from './reports'
import { Radio, voiceForRadio, type Sound } from './sound'
import { dispatchCall, distress, type RadioEvent } from './drill-radio'
import type { Session } from './controller'
import type { Signal } from './world'

type Transmission = { event: RadioEvent; announce: boolean; now: number }

export class FieldEvents {
  private readonly scope = new Lifetime()
  private readonly reports = new Reports()
  private readonly channel = new Radio()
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
    const send = (signal: Signal) => {
      if (this.closed) return
      const drill = g.training && (!g.training.operation || !!dispatchCall(signal))
      const event = drill ? { ...signal, drill: true } : signal
      const now = sound.clock()
      const announce = this.channel.accept(event, now, session.speed)
      const audio = this.scope.runSync(Effect.andThen(PubSub.publish(this.bus, { event, announce, now }), this.consume))
      sound.radio(audio.event, audio.announce)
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
    if (!this.closed) this.reports.advance(g.tick)
  }

  close() {
    if (this.closed) return
    this.closed = true
    this.reports.close()
    this.scope.close()
  }
}
