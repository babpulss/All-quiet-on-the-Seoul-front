import * as Effect from 'effect/Effect'
import type { Signal } from './world'
import { Lifetime } from './lifetime'

// The spotter waits for 26 simulation ticks. Pausing or changing speed must
// never let a real-time timer get ahead of the crowd.
export class Reports {
  private readonly scope = new Lifetime()
  private readonly due = new Map<Signal, () => void>()

  post(event: Signal, receive: (signal: Signal) => void) {
    const signal = { ...event, tick: event.tick + 26 }
    const wait = Effect.callback<Signal>(resume => {
      this.due.set(signal, () => resume(Effect.succeed(signal)))
      return Effect.sync(() => {
        this.due.delete(signal)
      })
    })
    this.scope.fork(Effect.map(wait, receive))
  }

  advance(tick: number) {
    for (const [event, send] of this.due) {
      if (event.tick > tick) continue
      this.due.delete(event)
      send()
    }
  }

  close() {
    this.scope.close()
  }
}
