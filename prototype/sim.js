export const lanes = ['서측로', '세종로', '동측로']
export const xs = [-36, 0, 36]
export const duration = 150
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const actions = [
  { name: '재정렬', key: 'Q', cool: 26, desc: '확성기로 조직력 35 회복' },
  { name: '전진', key: 'E', cool: 24, desc: '조직력 20 소모 · 6초간 수복' },
  { name: '차벽', key: 'F', cool: 42, desc: '선택 구역에 12초간 버스 지원' },
]
export function game(seed = 1) {
  let random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let waves = [1, 2, 0]
  while (waves.length < 12) waves.push((waves.at(-1) + 1 + Math.floor(random() * 2)) % 3)
  return {
    time: 0,
    waves,
    random,
    over: '',
    bus: -1,
    busCD: 0,
    loss: 0,
    fronts: [8, -5, 8].map((z) => ({ z, pressure: 0 })),
    units: [0, 1, 2, -1].map((lane, i) => ({
      lane,
      x: lane < 0 ? 0 : xs[lane],
      z: lane < 0 ? -24 : [6, -7, 6][i],
      org: i === 1 ? 60 : 100,
      moving: false,
      q: 0,
      e: 0,
    })),
  }
}
export function order(g, id, lane) {
  let u = g.units[id]
  if (g.over || u.lane === lane) return false
  u.lane = lane
  u.moving = true
  return true
}
export function reason(g, id, a) {
  const u = g.units[id]
  if (u.moving) return '이동 중'
  if (a !== 0 && u.lane < 0) return '먼저 거점을 선택해'
  if (a === 1 && u.org < 20) return '조직력 부족'
  if (a === 0 && u.org >= 100) return '조직력 최대'
  return ''
}
export function cd(g, id, a) {
  return [g.units[id].q, g.units[id].e, g.busCD][a]
}
export function use(g, id, a) {
  if (g.over || cd(g, id, a) > 0 || reason(g, id, a)) return false
  const u = g.units[id]
  if (a === 0) {
    u.q = actions[a].cool
    u.org = Math.min(100, u.org + 35)
  }
  if (a === 1) {
    u.e = actions[a].cool
    u.org -= 20
  }
  if (a === 2) {
    g.bus = u.lane
    g.busCD = actions[a].cool
  }
  return true
}
export function wave(g) {
  return g.waves[Math.min(9, Math.floor(g.time / 15))]
}
export function count(g) {
  return g.fronts.filter((f) => f.z >= 0).length
}
const reduceTimer = (t, dt) => (t <= dt + 0.00001 ? 0 : t - dt)
export function step(g, dt) {
  if (g.over) return
  const prior = Math.floor(g.time / 15)
  g.time = Math.min(duration, Math.round((g.time + dt) * 1e9) / 1e9)
  if (duration - g.time < 0.00001) g.time = duration
  const period = Math.floor((g.time + 0.00001) / 15)
  if (period > prior && period >= 1 && period < 10) {
    g.time = Math.max(g.time, period * 15)
    // Announce the next surge a full interval ahead. An under-defended road is more likely.
    const options = [0, 1, 2].filter((i) => i !== wave(g))
    const strength = (i) =>
      g.units.filter((u) => u.lane === i).reduce((sum, u) => sum + 40 + u.org, 0) +
      (g.bus === i ? 100 : 0)
    const [a, b] = options
    if (period >= 2)
      g.waves[period + 1] = g.random() < (strength(b) + 30) / (strength(a) + strength(b) + 60) ? a : b
  }
  g.busCD = reduceTimer(g.busCD, dt)
  if (g.busCD <= 30.00001) g.bus = -1
  for (const u of g.units) {
    u.q = reduceTimer(u.q, dt)
    u.e = reduceTimer(u.e, dt)
    const home = u.lane < 0
    const group = g.units.filter((v) => v.lane === u.lane)
    const x = home ? (group.indexOf(u) - (group.length - 1) / 2) * 13 : xs[u.lane]
    const z = home ? -24 : g.fronts[u.lane].z - 2 - group.indexOf(u) * 3
    // Cross between blocks only on the transverse avenue.
    let dx = x - u.x,
      dz = z - u.z
    if (Math.abs(dx) > 1 && (!home || Math.abs(u.x) > 15)) {
      if (Math.abs(u.z + 18) > 0.15) {
        dx = 0
        dz = -18 - u.z
      } else dz = 0
    }
    const d = Math.hypot(dx, dz)
    const k = Math.min(1, (dt * 15) / (d || 1))
    u.x += dx * k
    u.z += dz * k
    u.moving = Math.hypot(u.x - x, u.z - z) > 0.4
    if (home && !u.moving) u.org = Math.min(100, u.org + dt * 5)
  }
  for (let [i, f] of g.fronts.entries()) {
    const active = g.units.filter((u) => u.lane === i && !u.moving)
    const surge = wave(g) === i
    f.pressure = (surge ? 1.88 : 0.79) + g.time * 0.0015 + (f.z > 10 ? 0.22 : 0)
    let force = g.bus === i ? 1.25 : 0
    for (let u of active) {
      force += 0.45 + 0.008 * u.org + (u.e > 18 ? 2.3 : 0)
      u.org = clamp(u.org + dt * (surge ? -1.23 : active.length > 1 ? 0.8 : -0.2), 0, 100)
    }
    const old = f.z
    f.z = clamp(f.z + dt * (force - f.pressure), -14, 15)
    f.delta = (f.delta || 0) * 0.85 + (0.15 * (f.z - old)) / dt
  }
  g.loss = count(g) === 0 ? g.loss + dt : 0
  if (g.loss >= 10 - 0.00001) g.over = '저지선 붕괴'
  else if (g.time >= duration) g.over = count(g) >= 2 ? '방어 성공' : '방어 실패'
}
