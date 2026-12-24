import { test, expect } from 'bun:test'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import * as Diagnostics from 'effect/FiberDiagnostics'
import * as Exit from 'effect/Exit'
import { TestClock } from 'effect/testing'
import { Sound } from './sound'
import { newGame } from './world'
import { voice } from './story'
import { AudioBank } from './audio-bank'
import { Lifetime } from './lifetime'

// Web Audio is supplied by the browser. Use the real fetch, retry and fiber path in Bun.
const clip = { duration: 2 } as AudioBuffer
const decoder = {
  async decodeAudioData() {
    return clip
  }
}

test('two scenes share an in-flight download when one stops waiting', async () => {
  let reads = 0
  const response = Promise.withResolvers<void>()
  const started = Promise.withResolvers<void>()
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch() {
      reads++
      started.resolve()
      return response.promise.then(() => new Response('local'))
    }
  })
  const audio = new AudioBank({ memo: server.url.href }, decoder)
  const scene = new Lifetime()
  try {
    const waiting = scene.fork(audio.load('memo'))
    const following = Effect.runPromise(audio.load('memo'))
    await started.promise
    scene.close()
    response.resolve()
    expect(Exit.isFailure(await Effect.runPromise(Fiber.await(waiting)))).toBe(true)
    expect(await following).toBe(clip)
    expect(await Effect.runPromise(audio.load('memo'))).toBe(clip)
    expect(reads).toBe(1)
  } finally {
    audio.close()
    await server.stop(true)
  }
})

test('a failed clip retries once and a later line can request the same URL again', async () => {
  let reads = 0
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch() {
      return ++reads <= 2 ? new Response('missing', { status: 503 }) : new Response('live')
    }
  })
  const audio = new AudioBank({ line: server.url.href }, decoder)
  try {
    expect(await Effect.runPromise(audio.load('line'))).toBeNull()
    expect(reads).toBe(2)
    expect(await Effect.runPromise(audio.load('line'))).toBe(clip)
    expect(reads).toBe(3)
  } finally {
    audio.close()
    await server.stop(true)
  }
})

test('closing the app aborts its fetch, even when playback is waiting for decoded bytes', async () => {
  const started = Promise.withResolvers<AbortSignal>()
  const disconnected = Promise.withResolvers<void>()
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(req) {
      const { signal } = req
      signal.addEventListener('abort', () => disconnected.resolve(), { once: true })
      started.resolve(signal)
      await disconnected.promise
      return new Response('aborted')
    }
  })
  const audio = new AudioBank({ line: server.url.href }, decoder)
  try {
    const ending = Effect.runPromiseExit(audio.load('line'))
    const signal = await started.promise
    audio.close()
    expect(Exit.isFailure(await ending)).toBe(true)
    await disconnected.promise
    expect(signal.aborted).toBe(true)
  } finally {
    disconnected.resolve()
    audio.close()
    await server.stop(true)
  }
})

test('a corrupt inline recording is not downloaded or decoded twice', async () => {
  let decodes = 0
  const audio = new AudioBank(
    { bad: 'data:application/octet-stream,invalid' },
    {
      async decodeAudioData() {
        decodes++
        throw Error('unreadable')
      }
    }
  )
  expect(await Effect.runPromise(audio.load('bad'))).toBeNull()
  expect(await Effect.runPromise(audio.load('missing'))).toBeNull()
  expect(decodes).toBe(1)
  audio.close()
})

test('a stalled decoder releases campaign start at 5000 ms and ignores its late result', async () => {
  const check = Effect.gen(function* () {
    const stalled = Promise.withResolvers<AudioBuffer>()
    const started = Promise.withResolvers<void>()
    let decodes = 0
    const bank = new AudioBank(
      { memo: 'data:audio/mpeg,first' },
      {
        decodeAudioData() {
          decodes++
          started.resolve()
          return decodes === 1 ? stalled.promise : Promise.resolve(clip)
        }
      }
    )
    try {
      const job = yield* Effect.forkChild(bank.load('memo'), { startImmediately: true })
      yield* Effect.promise(() => started.promise)
      yield* TestClock.adjust(4999)
      expect(job.pollUnsafe()).toBeUndefined()
      yield* TestClock.adjust(1)
      yield* Effect.yieldNow
      expect(job.pollUnsafe()).toBeDefined()
      expect(yield* Fiber.join(job)).toBeNull()
      stalled.resolve(clip)
      expect(yield* bank.load('memo')).toBe(clip)
      expect(decodes).toBe(2)
    } finally {
      stalled.resolve(clip)
      bank.close()
    }
  })
  await Effect.runPromise(Effect.provide(check, TestClock.layer()))
})

test('an external clip retries at 150 ms, never at 149 ms', async () => {
  const first = Promise.withResolvers<void>()
  let attempts = 0
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response('live') })
  const check = Effect.gen(function* () {
    const bank = new AudioBank(
      { memo: server.url.href },
      {
        async decodeAudioData() {
          if (++attempts === 1) {
            first.resolve()
            throw Error('interrupted')
          }
          return clip
        }
      }
    )
    try {
      const job = yield* Effect.forkChild(bank.load('memo'), { startImmediately: true })
      yield* Effect.promise(() => first.promise)
      yield* Effect.yieldNow
      yield* TestClock.adjust(149)
      expect(attempts).toBe(1)
      expect(job.pollUnsafe()).toBeUndefined()
      yield* TestClock.adjust(1)
      expect(yield* Fiber.join(job)).toBe(clip)
      expect(attempts).toBe(2)
    } finally {
      bank.close()
    }
  })
  try {
    await Effect.runPromise(Effect.provide(check, TestClock.layer()))
  } finally {
    await server.stop(true)
  }
})

function playback(bank: AudioBank) {
  const lengths: number[] = []
  let stopped = 0
  const played: number[] = []
  const gain = {
    connect() {},
    disconnect() {},
    gain: { setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }
  }
  const context = {
    currentTime: 0,
    createGain: () => gain,
    createBufferSource: () => ({
      playbackRate: {},
      connect() {},
      disconnect() {},
      stop() {
        stopped++
      },
      start(_: number, offset: number, length: number) {
        lengths.push(length)
        played.push(offset)
      }
    }),
    async resume() {},
    async close() {}
  }
  const sound = new Sound({})
  Object.assign(sound, { context, bank, master: gain, bed: gain })

  return { context, sound, played, lengths, stopped: () => stopped }
}

test('automatic pause keeps the radio live but restarts a crowd approach on the correct beat', async () => {
  const g = newGame()
  const { sound, lengths, stopped } = playback(new AudioBank({ wave: 'data:audio/mpeg,wave' }, decoder))
  try {
    await Effect.runPromise(sound.prepare(['wave']))
    g.fronts[2].crest = 2270
    sound.sync(g.fronts, 2192, 2)
    sound.sync(g.fronts, 2199, 2)
    expect(lengths).toEqual([3.9])
    sound.sync(g.fronts, 2200, 2, true)
    expect(stopped()).toBe(1)
    sound.sync(g.fronts, 2200, 2)
    expect(lengths).toEqual([3.9, 3.5])
    expect(sound.muted).toBe(false)
  } finally {
    sound.dispose()
  }
})

test('a late high-priority line cannot silence a ready report, while an audible one can', async () => {
  const waiting = Promise.withResolvers<AudioBuffer>()
  const decoder = {
    decodeAudioData: (data: ArrayBuffer) =>
      new TextDecoder().decode(data) === 'late' ? waiting.promise : Promise.resolve(clip)
  }
  const bank = new AudioBank({ command: 'data:audio/mpeg,late', one: 'data:audio/mpeg,ready' }, decoder)
  const { context, sound, played } = playback(bank)
  try {
    await Effect.runPromise(sound.prepare(['one']))
    sound.say('minute', 4)
    context.currentTime = 0.1
    sound.say('tired', 1)
    expect(played).toEqual([])
    context.currentTime = 3
    sound.radio({ code: 'fatigue', message: '', tick: 3130 }, true)
    expect(played).toEqual([voice.tired.start])
    waiting.resolve(clip)
    await Effect.runPromise(sound.prepare(['command']))
    expect(played).toEqual([voice.tired.start])
    sound.say('minute', 4)
    context.currentTime = 4
    sound.say('tired', 1)
    expect(played).toEqual([voice.tired.start, voice.minute.start])
  } finally {
    waiting.resolve(clip)
    sound.dispose()
  }
})

test('a new scene shares a download even if every old listener has gone', async () => {
  const pending = Promise.withResolvers<AudioBuffer>()
  const started = Promise.withResolvers<void>()
  let decodes = 0
  const bank = new AudioBank(
    { memo: 'data:audio/mpeg,first' },
    {
      decodeAudioData() {
        decodes++
        started.resolve()
        return pending.promise
      }
    }
  )
  const old = new Lifetime()
  const previous = old.fork(bank.load('memo'))
  try {
    await started.promise
    old.close()
    await Effect.runPromise(Fiber.await(previous))
    const next = Effect.runPromise(bank.load('memo'))
    pending.resolve(clip)
    expect(await next).toBe(clip)
    expect(decodes).toBe(1)
  } finally {
    pending.resolve(clip)
    bank.close()
  }
})

test('replacing one approach cancels its pending playback immediately and leaves its neighbour alive', () => {
  const sound = new Sound({})
  const { fronts } = newGame()
  fronts[0].crest = 133
  fronts[2].crest = 137
  let next = 0
  const stopped: number[] = []
  const bank = {
    load() {
      const id = ++next
      return Effect.never.pipe(
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            stopped.push(id)
          })
        )
      )
    },
    close() {}
  }
  Object.assign(sound, {
    context: { currentTime: 0, async resume() {}, async close() {} },
    bank,
    master: {},
    bed: {}
  })
  try {
    sound.sync(fronts, 100, 1)
    expect(next).toBe(2)
    fronts[0].crest = 138
    sound.sync(fronts, 101, 1)
    expect(stopped).toEqual([1])
    expect(next).toBe(3)
    sound.sync(fronts, 102, 1, true)
    expect(stopped.sort()).toEqual([1, 2, 3])
  } finally {
    sound.dispose()
  }
})

test('scene resets outside an effect keep audio jobs observable until disposed', () => {
  const monitor = Diagnostics.makeUnsafe()
  const sound = Effect.runSync(
    Effect.withSupervisor(
      Effect.sync(() => new Sound({})),
      monitor
    )
  )
  sound.prepare = () => Effect.never
  try {
    sound.reset()
    sound.preload(['wave'])
    expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(1)
  } finally {
    sound.dispose()
  }
  expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(0)
})

test('repeatedly cancelling the same pending clip leaves only its original download running', async () => {
  const monitor = Diagnostics.makeUnsafe()
  const started = Promise.withResolvers<void>(),
    bytes = Promise.withResolvers<AudioBuffer>()
  const bank = new AudioBank(
    { wave: 'data:audio/mpeg,slow' },
    {
      decodeAudioData() {
        started.resolve()
        return bytes.promise
      }
    }
  )
  const run = Effect.gen(function* () {
    const listen = () => {
      const scene = new Lifetime()
      scene.fork(bank.load('wave'))
      return scene
    }
    const first = listen()
    yield* Effect.promise(() => started.promise)
    first.close()
    yield* Effect.yieldNow
    const pending = Diagnostics.snapshotUnsafe(monitor).length
    for (let i = 0; i < 30; i++) listen().close()
    yield* Effect.yieldNow
    expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(pending)
    bytes.resolve(clip)
    expect(yield* bank.load('wave')).toBe(clip)
  })
  try {
    await Effect.runPromise(Effect.withSupervisor(run, monitor))
  } finally {
    bytes.resolve(clip)
    bank.close()
  }
  expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(0)
})

test('closing an audio bank interrupts every listener before a shared decoder returns', async () => {
  const started = Promise.withResolvers<void>()
  const bytes = Promise.withResolvers<AudioBuffer>()
  const monitor = Diagnostics.makeUnsafe()
  const check = Effect.gen(function* () {
    const bank = new AudioBank(
      { memo: 'data:audio/mpeg,pending' },
      {
        decodeAudioData() {
          started.resolve()
          return bytes.promise
        }
      }
    )
    const baseline = Diagnostics.snapshotUnsafe(monitor).length
    const listen = () => Effect.forkChild(bank.load('memo'), { startImmediately: true })
    const first = yield* listen()
    yield* Effect.promise(() => started.promise)
    const second = yield* listen()
    try {
      bank.close()
      yield* Effect.yieldNow
      expect(first.pollUnsafe()?._tag).toBe('Failure')
      expect(second.pollUnsafe()?._tag).toBe('Failure')
      expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(baseline)
      bytes.resolve(clip)
      yield* Effect.yieldNow
      expect(Exit.isFailure(yield* Fiber.await(second))).toBe(true)
      expect(Exit.isFailure(yield* Effect.exit(bank.load('memo')))).toBe(true)
    } finally {
      bytes.resolve(clip)
      bank.close()
    }
  })
  await Effect.runPromise(Effect.withSupervisor(check, monitor))
  expect(Diagnostics.unjoinedDefectsUnsafe(monitor)).toEqual([])
})

test('a slow first decode plays only the current distress call, with no stale briefing after a restart', async () => {
  const { Battle } = await import('./battle')
  const waiting = Promise.withResolvers<AudioBuffer>()
  const bank = new AudioBank({ dispatch: 'data:audio/mpeg,dispatch' }, { decodeAudioData: () => waiting.promise })
  const { sound, context, played } = playback(bank)
  const b = new Battle(sound)
  try {
    b.reset(false, 0)
    b.tick(0, 0)
    b.reset(false, 1)
    b.tick(0, 0)
    expect(b.messages.snapshot().radio).toContain('세 명')
    expect(played).toHaveLength(0)
    context.currentTime = 0.3
    waiting.resolve(clip)
    await Effect.runPromise(sound.prepare(['dispatch']))
    b.tick(0, 300)
    expect(played).toEqual([0])
  } finally {
    waiting.resolve(clip)
    b.leave()
    sound.dispose()
  }
})
