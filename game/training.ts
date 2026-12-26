import { placeEscort, type AdvanceParty, type Guard } from './protection'
import type { Incident } from './incident'
import type { Support } from './support'
import { at, newGame, rank, spawnAgent, type Agent, type Game } from './world'

export type Lesson = 0 | 1 | 2 | 3
export type Mission = Lesson | 'operation'
export const targets = [70, 65, 75, 90] as const
export type ExitSite = 0 | 2

export const lessons = [
  {
    name: '끊긴 무전',
    photo: 'memory',
    situation: '중앙 횡단보도에서 마지막 무전이 끊겼습니다.',
    skill: '소대 지휘 · 구조',
    objective: '고립된 4명을 서측으로 호송하라',
    count: 4,
    home: 0,
    attention: 0
  },
  {
    name: '뒤처진 세 명',
    photo: 'history',
    situation: '다섯 명은 복귀했습니다. 후미는 서측 계단에 막혀 있습니다.',
    skill: '재배치 · 우회',
    objective: '남은 3명의 복귀로를 열어라',
    count: 8,
    home: 5,
    attention: 0
  },
  {
    name: '증원 요청',
    photo: 'cover',
    situation: '중앙이 밀리고 있습니다. 증원을 요청하면 언론의 주목도가 오릅니다.',
    skill: '병력 투입 · 주목도',
    objective: '지원 분대를 합류시켜 4명을 구하라',
    count: 4,
    home: 0,
    attention: 60
  },
  {
    name: '현장의 기록',
    photo: 'tv',
    situation: '언론이 구조 여부를 묻고 있습니다. 지금 증원을 요청하면 경질됩니다.',
    skill: '수복 · 채증 · 보도',
    objective: '중앙의 구조 기록을 공개하고 전원 구하라',
    count: 4,
    home: 0,
    attention: 92
  }
] as const

export type Training = {
  lesson: Lesson
  operation: boolean
  stats: { minOrg: number; exposed: number; crowded: number }
  total: number
  home: number
  people: Agent[]
  guard: Guard | null
  advance: AdvanceParty[]
  safe: number[]
  cohesion: number
  exit: ExitSite | null
  blocked: number | null
  attention: number
  support: (Support | null)[]
  joined: boolean
  incident: Incident | null
  confirm: number | 'incident' | null
  evidence: 'open' | 'recording' | 'ready' | 'published'
  recorder: number | null
  recorded: number
}

export function trainingGame(mission: Mission): Game {
  const operation = mission === 'operation'
  const id = operation ? 3 : mission
  const g = newGame(id === 1)
  const { count, home, attention } = lessons[id]
  // Keep the stable starting IDs and random seed of the shared street.
  // The old singing group only has a story in the timed operation.
  let spectator = 0
  for (const p of g.people) if (p.state === 'watch') g.occ[p.cell] = -1
  for (const person of g.people) {
    if (!operation && person.state === 'choir') {
      g.occ[person.cell] = -1
      person.state = 'gone'
    }
    if (person.state !== 'watch') continue
    const n = spectator++,
      d = Math.floor(n / 2)
    const cell = at(n % 2 ? 115 + ((d * 7) % 4) : 1 + ((d * 7) % 4), 10 + ((d * 5) % 17))
    if (g.occ[cell] !== -1 || g.blocked[cell]) throw Error('관망 위치 충돌')
    person.cell = person.from = cell
    g.occ[cell] = person.id
  }
  if (id < 2) {
    // Keep the west squad in reserve. The player chooses when to commit it.
    const first = g.squads[0]
    first.site = -1
    first.line = { x: 21, y: 19, width: 18, angle: 0 }
    first.post = rank(first.line)
    first.target = new Set(first.post)
    for (const p of first.members) {
      g.occ[p.cell] = -1
      const cell = first.post[p.rank]
      if (g.occ[cell] !== -1 || g.blocked[cell]) throw Error('서측 예비 위치 충돌')
      g.occ[cell] = p.id
      p.from = p.cell = cell
    }
    g.zones[0] = { held: false, police: 0, north: 0, progress: 0 }
  }
  if (id === 2) g.squads[1].org = 100
  const people: Agent[] = []
  for (let i = home; i < count; i++) {
    const slot = i - home
    const x = id === 1 ? 36 - slot * 2 : 56 + slot * 2
    let y = id === 1 ? 39 + slot * 2 : 35
    while (g.occ[at(x, y)] !== -1 || g.blocked[at(x, y)]) {
      if (++y > 48) throw Error('고립 분대 위치 충돌')
    }
    const cell = at(x, y)
    people.push(spawnAgent(g, cell, 'mobile', 'rescue', -1, 1, i - home))
  }
  g.training = {
    lesson: id,
    operation,
    stats: { minOrg: Math.min(...g.squads.map(s => s.org)), exposed: 0, crowded: 0 },
    total: count,
    home,
    people,
    guard: null,
    advance: [],
    safe: [],
    cohesion: 100,
    exit: id === 1 ? 0 : null,
    blocked: id === 1 ? 0 : 1,
    attention: operation ? 60 : attention,
    support: [null, null, null, null],
    joined: false,
    incident: null,
    confirm: null,
    evidence: 'open',
    recorder: null,
    recorded: 0
  }
  if (id === 1) placeEscort(g)
  return g
}
