import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Fiber from 'effect/Fiber'
import * as Scope from 'effect/Scope'

// Replacement scenes can be created from a DOM callback long after the
// original Effect returned. Prefer an active caller when there is one.
export function captureOwner() {
  const owner = Fiber.getCurrent()?.context
  return <A>(create: () => A): A => {
    if (!owner || Fiber.getCurrent()) return create()
    return Effect.runSyncWith(owner)(Effect.sync(create))
  }
}

export class Lifetime {
  private readonly scope = Scope.makeUnsafe()
  private readonly owner = Fiber.getCurrent()?.context ?? Context.empty()

  // DOM and audio callbacks can re-enter after the original fiber has finished.
  private evaluate<A>(job: Effect.Effect<A, never, Scope.Scope>): A {
    const context = Fiber.getCurrent()?.context ?? this.owner
    return Effect.runSyncWith(context)(Scope.provide(job, this.scope))
  }

  runSync<A>(job: Effect.Effect<A, never, Scope.Scope>): A {
    if (this.scope.state._tag === 'Closed') throw Error('Lifetime is closed')
    return this.evaluate(job)
  }

  // These two Scope operations have defined late behavior. A late child is
  // interrupted without running its body and a late finalizer runs immediately.
  fork<A>(job: Effect.Effect<A>): Fiber.Fiber<A> {
    return this.evaluate(Effect.forkIn(job, this.scope, { startImmediately: true }))
  }

  onClose(stop: () => void) {
    this.evaluate(Scope.addFinalizer(this.scope, Effect.sync(stop)))
  }

  close() {
    Effect.runForkWith(this.owner)(Scope.close(this.scope, Exit.void))
  }
}
