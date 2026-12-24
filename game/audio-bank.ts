import * as Cache from 'effect/Cache'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Fiber from 'effect/Fiber'
import * as FiberMap from 'effect/FiberMap'
import * as Option from 'effect/Option'
import * as Schedule from 'effect/Schedule'
import type { Files } from '../art/units/sprites'
import { Lifetime } from './lifetime'

export class AudioBank {
  private readonly downloads = new Lifetime()
  private readonly pending: FiberMap.FiberMap<string, AudioBuffer | null, never>
  private readonly buffers: Cache.Cache<string, AudioBuffer | null, never>

  constructor(
    private files: Files,
    private context: Pick<BaseAudioContext, 'decodeAudioData'>
  ) {
    this.buffers = this.downloads.runSync(
      Effect.acquireRelease(
        Cache.makeWith((key: string) => this.read(files[key]), {
          capacity: Math.max(1, Object.keys(files).length),
          timeToLive: result => (Exit.isSuccess(result) && result.value ? Duration.infinity : Duration.zero)
        }),
        cache => Cache.invalidateAll(cache)
      )
    )
    this.pending = this.downloads.runSync(FiberMap.make<string, AudioBuffer | null, never>())
  }

  private read(url: string) {
    const decode = Effect.tryPromise(async signal => {
      const response = await fetch(url, { signal })
      if (!response.ok) throw Error('audio ' + response.status)
      return response.arrayBuffer()
    }).pipe(
      Effect.flatMap(bytes => Effect.tryPromise(() => this.context.decodeAudioData(bytes))),
      Effect.timeout(5000)
    )
    const attempt = url.startsWith('data:')
      ? decode
      : decode.pipe(Effect.retry({ times: 1, schedule: Schedule.spaced(150) }))
    return attempt.pipe(Effect.catch(() => Effect.succeed(null)))
  }

  load(key: string): Effect.Effect<AudioBuffer | null> {
    return Effect.suspend(() => {
      if (!this.files[key]) return Effect.succeed(null)
      // One context-owned fiber per pending clip. No caller owns the lookup,
      // so cancelling a scene never stops a different scene or leaves a waiter.
      const current = FiberMap.getUnsafe(this.pending, key)
      if (Option.isSome(current)) return Fiber.join(current.value)
      return Effect.flatMap(FiberMap.run(this.pending, key, Cache.get(this.buffers, key)), Fiber.join)
    })
  }

  close() {
    this.downloads.close()
  }
}
