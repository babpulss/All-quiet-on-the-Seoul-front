import * as Deferred from 'effect/Deferred'
import * as Effect from 'effect/Effect'
import * as Queue from 'effect/Queue'
import * as Scope from 'effect/Scope'
import * as SharedMemory from 'effect/workers/SharedMemory'
import * as Workers from 'effect/workers/Worker'
import { WorkerError, WorkerReceiveError } from 'effect/workers/WorkerError'
import { size, type Game } from '../world'
import { battlefield, check, direct, snapshot, type Request } from './fields'

const platform = Workers.makePlatform<Worker>()({
  setup: ({ worker, scope }) =>
    Scope.addFinalizer(
      scope,
      Effect.sync(() => worker.terminate())
    ).pipe(Effect.as(worker)),
  listen: ({ port, emit, deferred }) =>
    Effect.sync(() => {
      port.onmessage = event => emit(event.data)
      port.onerror = port.onmessageerror = () => {
        const reason = new WorkerReceiveError({ message: '거리 지도 Worker 오류' })
        Deferred.doneUnsafe(deferred, Effect.fail(new WorkerError({ reason })))
      }
    })
})

type Reply = Int16Array | null
const sharedMemory = crossOriginIsolated && SharedMemory.isAvailable()
const indices = [3, 0, 1, 2]
const warmups = 24
const samples = 180

// Each worker has at most one outstanding request and its own two buffers.
const open = Effect.fnUntraced(function* (id: number) {
  const worker = yield* platform.spawn<Reply, Request>(id)
  const replies = yield* Queue.bounded<Reply, WorkerError>(1)
  yield* worker
    .run(data => Queue.offer(replies, data), {
      onSpawn: Effect.asVoid(Queue.offer(replies, null))
    })
    .pipe(
      Effect.onError(cause => Queue.failCause(replies, cause)),
      Effect.forkScoped
    )
  yield* Queue.take(replies)
  const shared = sharedMemory
    ? { blocked: SharedMemory.make(Uint8Array, size), out: SharedMemory.make(Int16Array, size) }
    : undefined
  return Effect.fnUntraced(function* (g: Game, useShared: boolean) {
    const input = snapshot(g, g.squads[id], useShared ? shared : undefined)
    yield* worker.send(input, input.out ? [] : [input.blocked.buffer])
    const reply = yield* Queue.take(replies)
    if (reply) return reply
    if (!input.out) throw Error('거리 지도 응답 누락')
    return input.out
  })
})

function timings(values: number[]) {
  values.sort((a, b) => a - b)
  const at = (p: number) => Number(values[Math.ceil(p * values.length) - 1].toFixed(3))
  return { p50: at(0.5), p95: at(0.95) }
}

const benchmark = Effect.gen(function* () {
  const games = [0, 44, 125, 250].map(battlefield)
  const expected = games.map(g => indices.map(i => direct(g, g.squads[i])))
  const start = performance.now()
  const workers = yield* Effect.forEach(indices, open, { concurrency: 'unbounded' })
  const startupMs = Number((performance.now() - start).toFixed(2))
  const rows = []
  let checked = 0
  for (const count of [1, 4]) {
    const ids = indices.slice(0, count)
    const active = workers.slice(0, count)
    const cases = (sharedMemory ? ['main', 'transfer', 'shared'] : ['main', 'transfer']).map(mode => ({
      mode,
      values: [] as number[]
    }))
    // Alternate case order across rounds. Validation is outside each timed interval.
    for (let n = 0; n < warmups + samples; n++) {
      const frame = n % games.length
      const g = games[frame]
      for (let j = 0; j < cases.length; j++) {
        const { mode, values } = cases[(j + n) % cases.length]
        const t = performance.now()
        const fields =
          mode === 'main'
            ? ids.map(i => direct(g, g.squads[i]))
            : yield* Effect.forEach(active, run => run(g, mode === 'shared'), { concurrency: 'unbounded' })
        const elapsed = performance.now() - t
        if (n >= warmups) values.push(elapsed)
        for (let k = 0; k < count; k++) {
          check(expected[frame][k], fields[k])
          checked += fields[k].length
        }
      }
    }
    for (const { mode, values } of cases) rows.push({ count, mode, ...timings(values) })
  }
  return { sharedMemory, startupMs, warmups, samples, checked, rows }
}).pipe(
  Effect.provideService(Workers.Spawner, id => new Worker('/worker.js', { type: 'module', name: 'squad-' + id })),
  Effect.scoped,
  Effect.timeout(30000)
)

const result = document.getElementById('result')!
Effect.runPromise(benchmark).then(
  report => {
    result.innerText = JSON.stringify(report, null, 2)
    result.dataset.state = 'done'
  },
  error => {
    result.innerText = String(error)
    result.dataset.state = 'error'
  }
)
