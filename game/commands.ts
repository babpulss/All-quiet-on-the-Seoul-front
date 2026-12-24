import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Queue from 'effect/Queue'

export type CommandCommit = () => void

// Inputs and completed tactical plans share one synchronous writer per world.
// Publish a whole batch before running it, including when a UI listener sends more orders.
export class CommandQueue {
  readonly #pending = Effect.runSync(Queue.unbounded<CommandCommit>())
  #consuming = false

  submit(...commands: CommandCommit[]) {
    for (const command of commands) Queue.offerUnsafe(this.#pending, command)
    if (this.#consuming) return
    this.#consuming = true
    try {
      let next
      while ((next = Queue.takeUnsafe(this.#pending))) {
        if (Exit.isSuccess(next)) next.value()
      }
    } catch (error) {
      while (Queue.takeUnsafe(this.#pending)) {
        /* discard the incomplete batch */
      }
      throw error
    } finally {
      this.#consuming = false
    }
  }
}
