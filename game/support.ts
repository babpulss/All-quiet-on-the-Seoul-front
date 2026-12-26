import { areas, at, col, row, signal, snapshot, spawnAgent, type Agent, type Game } from './world'
import { distances, free, seek } from './routing'

export type Support = {
  squad: number
  depart: number
  people: Agent[]
  arrived: number
  returning: boolean
}

export const attentionLevel = (n: number) =>
  n >= 100 ? '경질' : n >= 80 ? '상부 승인' : n >= 60 ? '본부 확인' : n >= 30 ? '현장 취재' : '평시'
export const waitSeconds = (n: number) => (n >= 100 ? 0 : n >= 80 ? 10 : n >= 60 ? 4 : 0)

export function callError(g: Game, id: number, attention = g.training?.attention ?? 0, waiting = false) {
  const t = g.training
  if (!t || t.lesson < 2 || !g.squads[id] || g.end) return '증원 불가'
  if (t.support[id]) return '이미 지원 중인 소대입니다'
  if (g.squads[id].rest) return '먼저 소대를 배치하세요'
  if (attention + 16 >= 80 && (waiting || t.support.some((s) => s && !s.returning && s.depart > g.tick)))
    return '이전 지원 분대가 출발할 때까지 기다리세요'
  return ''
}

export function requestSupport(g: Game, id: number) {
  const t = g.training!
  const error = callError(g, id)
  if (error) return error
  const next = Math.min(t.attention + 16, 100)
  if (next === 100 && t.confirm !== id) {
    t.confirm = id
    return '주목도 100 · 다시 누르면 경질'
  }
  t.confirm = null
  t.attention = next
  if (next === 100) {
    g.end = 'dismissed'
    snapshot(g, 'end')
    return ''
  }
  t.support[id] = { squad: id, depart: g.tick + waitSeconds(next) * 10, people: [], arrived: 0, returning: false }
  return ''
}

function launch(g: Game, s: Support) {
  const cells: number[] = []
  const start = [18, 55, 90, 36][s.squad]
  for (let i = 0; i < 120 && cells.length < 12; i++) {
    const k = at(1 + ((start + i) % 118), 9)
    if (free(g, k)) cells.push(k)
  }
  if (cells.length < 12) return
  s.people = cells.map((k, i) => spawnAgent(g, k, 'mobile', 'relief', -1, s.squad, i))
}

function follow(g: Game, s: Support) {
  const t = g.training!,
    platoon = g.squads[s.squad]
  if (platoon.rest) s.returning = true
  if (!s.people.length) {
    if (s.returning) {
      t.support[s.squad] = null
      return
    }
    if (g.tick < s.depart) return
    launch(g, s)
  }
  if (!s.people.length) return
  const x = platoon.site < 0 ? platoon.line.x : areas[platoon.site].x
  const y = s.returning ? 9 : platoon.site < 0 ? platoon.line.y - 4 : 25
  const goals: number[] = []
  for (let j = -9; j < 9; j++) {
    const cell = at(x + j, y)
    if (cell >= 0 && !g.blocked[cell]) goals.push(cell)
  }
  let path: Int16Array | undefined
  s.arrived = 0
  for (const p of s.people) {
    if (p.state === 'gone' || p.due > g.tick) continue
    if (s.returning && row(p.cell) <= 10) {
      p.state = 'gone'
      g.occ[p.cell] = -1
      continue
    }
    if (
      !s.returning &&
      Math.abs(col(p.cell) - x) <= 11 &&
      Math.abs(row(p.cell) - y) <= 7 &&
      platoon.members.some(
        (a) =>
          !a.duty && a.due <= g.tick && Math.abs(row(a.cell) - row(p.cell)) + Math.abs(col(a.cell) - col(p.cell)) <= 4
      )
    ) {
      p.face = 4
      s.arrived++
      continue
    }
    path ??= distances(g, goals, (a) => a.state !== 'relief')
    if (!seek(g, p, path, 2.5, x, y)) p.wait++
  }
  if (s.arrived >= 6 && !t.joined) {
    t.joined = true
    signal(g, 'joined', s.squad + 1 + '소대, 지원 분대 합류했습니다.')
  }
  if (s.returning && s.people.every((p) => p.state === 'gone')) t.support[s.squad] = null
}

// Contact drains the host platoon's organisation in stamina().
export const strength = (org: number) => 0.28 + 0.0072 * org

export function fieldSupport(g: Game, site: number) {
  if (!g.training) return 0
  let n = 0
  for (const s of g.training.support) {
    if (!s || s.returning || g.training.recorder === s.squad) continue
    const platoon = g.squads[s.squad]
    if (platoon.rest || platoon.site !== site) continue
    n += s.arrived * strength(platoon.org)
  }
  return n / 54
}

export function onScene(g: Game, id: number) {
  const s = g.squads[id]
  return (
    g.zones[1].held &&
    s.site === 1 &&
    !s.rest &&
    s.members.some(
      (a) => !a.duty && a.due <= g.tick && Math.abs(col(a.cell) - 60) <= 9 && row(a.cell) >= 21 && row(a.cell) <= 44
    )
  )
}

export function recordError(g: Game, id: number) {
  const t = g.training
  if (!t || t.lesson !== 3 || g.end) return '채증 대상 없음'
  if (t.evidence !== 'open') return '이미 처리 중인 보도입니다'
  if (!onScene(g, id)) return '중앙을 수복한 뒤 현장 소대를 선택하세요'
  return ''
}

export function startRecord(g: Game, id: number) {
  const error = recordError(g, id)
  if (error) return error
  const t = g.training!
  t.evidence = 'recording'
  t.recorder = id
  t.recorded = 0
  return ''
}

export function cancelRecord(g: Game, id: number) {
  const t = g.training
  if (t?.recorder !== id) return
  t.evidence = 'open'
  t.recorder = null
  t.recorded = 0
  signal(g, 'interrupted', '중앙 채증이 중단됐습니다.')
}

export function publishRecord(g: Game) {
  const t = g.training
  if (!t || g.end || t.evidence !== 'ready') return '중앙 현장 기록이 필요합니다'
  t.evidence = 'published'
  t.attention = Math.max(0, t.attention - 25)
  signal(g, 'published', '중앙 구조 확인 · 주목도 −25')
  return ''
}

export function supportStep(g: Game) {
  const t = g.training!
  for (const s of t.support) if (s) follow(g, s)
  if (t.lesson === 2 && !t.joined && t.attention + 16 >= 100 && !t.support.some((s) => s && !s.returning)) {
    g.end = 'withdrawn'
    snapshot(g, 'end')
    return
  }
  if (t.recorder === null) return
  if (!onScene(g, t.recorder)) return cancelRecord(g, t.recorder)
  if (++t.recorded < 80) return
  t.recorder = null
  t.evidence = 'ready'
  signal(g, 'recorded', '중앙 구조 현장, 기록 확보했습니다.')
}
