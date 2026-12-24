import { expect, test } from 'bun:test'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Diagnostics from 'effect/FiberDiagnostics'
import * as Fiber from 'effect/Fiber'
import * as Exit from 'effect/Exit'
import { readPicture } from '../art/units/media'
import { Lifetime } from './lifetime'

test('switching to quick play interrupts the waiting opener before its file finishes', async () => {
  const screens: string[] = []
  const initial = new Lifetime()
  const { promise, resolve } = Promise.withResolvers<void>()
  let signal!: AbortSignal
  const waiting = initial.fork(
    Effect.gen(function* () {
      yield* Effect.promise(abort => {
        signal = abort
        return promise
      })
      screens.push('opening')
    })
  )
  expect(signal.aborted).toBe(false)
  initial.close()
  const next = new Lifetime()
  next.fork(Effect.sync(() => screens.push('tactical')))
  resolve()
  const exit = await Effect.runPromise(Fiber.await(waiting))
  expect(signal.aborted).toBe(true)
  expect(Exit.isFailure(exit)).toBe(true)
  expect(screens).toEqual(['tactical'])
  next.close()
})

test('unmount stops each resource once and late work cannot start', () => {
  const life = new Lifetime()
  let cleanups = 0,
    late = false
  life.onClose(() => {
    cleanups++
  })
  life.close()
  life.close()
  life.fork(
    Effect.sync(() => {
      late = true
    })
  )
  expect(cleanups).toBe(1)
  expect(late).toBe(false)
})

test('a mounted campaign can finish async loading and register cleanup', async () => {
  const life = new Lifetime()
  const state: string[] = []
  const started = life.fork(
    Effect.gen(function* () {
      yield* Effect.promise(() => Promise.resolve())
      state.push('ready')
      life.onClose(() => state.push('stop'))
    })
  )
  await Effect.runPromise(Fiber.join(started))
  life.close()
  expect(state).toEqual(['ready', 'stop'])
})

test('closing a scene prevents another image request after a failed decode', async () => {
  const app = new Lifetime()
  const decoding = Promise.withResolvers<void>()
  let requests = 0
  const picture = {
    set src(_url: string) {
      requests++
    },
    decode: () => decoding.promise,
    removeAttribute() {}
  } as unknown as HTMLImageElement
  const load = app.fork(Effect.promise(signal => readPicture('assets/night.png', picture, signal)))
  expect(requests).toBe(1)
  app.close()
  decoding.reject(Error('dropped'))
  await Effect.runPromise(Fiber.await(load))
  await Bun.sleep(200)
  expect(requests).toBe(1)
})

test('a picture decoded after cancellation never enters the sprite cache', async () => {
  const controller = new AbortController()
  const decoding = Promise.withResolvers<void>()
  const picture = {
    decode: () => decoding.promise,
    removeAttribute() {}
  } as unknown as HTMLImageElement
  const result = readPicture('assets/idle.png', picture, controller.signal)
  controller.abort(Error('closed'))
  decoding.resolve()
  await expect(result).rejects.toThrow('closed')
})

test('callbacks remember their owner and inherit the active Effect context when present', () => {
  const name = Context.Reference<string>('test/owner', { defaultValue: () => 'empty' })
  const owner = Effect.runSync(
    Effect.provideService(
      Effect.sync(() => new Lifetime()),
      name,
      'owner'
    )
  )
  const values: string[] = []
  const receive = () =>
    owner.fork(
      Effect.map(name, value => {
        values.push(value)
      })
    )
  receive()
  Effect.runSync(Effect.provideService(Effect.sync(receive), name, 'caller'))
  owner.close()
  expect(values).toEqual(['owner', 'caller'])
})

test('browser listeners share the application scope and are removed on close', () => {
  const app = new Lifetime()
  const events = new EventTarget()
  let calls = 0
  const signal = app.runSync(Effect.abortSignal)
  events.addEventListener('open', () => calls++, { signal })
  events.dispatchEvent(new Event('open'))
  app.close()
  events.dispatchEvent(new Event('open'))
  expect(signal.aborted).toBe(true)
  expect(calls).toBe(1)
})

test('a callback outside Effect remains visible to the owner supervisor through cancellation', async () => {
  const monitor = Diagnostics.makeUnsafe()
  const owner = Effect.runSync(
    Effect.withSupervisor(
      Effect.sync(() => new Lifetime()),
      monitor
    )
  )
  const playback = owner.fork(Effect.never)
  expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(1)
  owner.close()
  expect(Exit.isFailure(await Effect.runPromise(Fiber.await(playback)))).toBe(true)
  expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(0)
  expect(Diagnostics.unjoinedDefectsUnsafe(monitor)).toEqual([])
})

test('a closed lifetime rejects synchronous work even during finalizers and still honors late cleanup', async () => {
  const life = new Lifetime()
  let started = 0,
    cleaned = 0
  const attempt = () => life.runSync(Effect.sync(() => started++))
  let during: unknown
  life.onClose(() => {
    try {
      attempt()
    } catch (error) {
      during = error
    }
  })
  life.close()
  expect(attempt).toThrow('Lifetime is closed')
  const forked = life.fork(Effect.sync(() => started++))
  life.onClose(() => cleaned++)
  life.close()
  expect(started).toBe(0)
  expect(during).toBeInstanceOf(Error)
  expect(Exit.isFailure(await Effect.runPromise(Fiber.await(forked)))).toBe(true)
  expect(cleaned).toBe(1)
})
