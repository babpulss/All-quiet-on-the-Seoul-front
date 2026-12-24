import type { Support } from './support'
import { at, newGame, rank, spawnAgent, type Agent, type Game } from './world'

export type Lesson = 0 | 1 | 2 | 3
export type ExitSite = 0 | 2

export const lessons = [
  {
    name: '끊긴 무전',
    skill: '소대 지휘 · 구조',
    objective: '고립된 4명을 서측으로 호송하라',
    count: 4,
    home: 0,
    attention: 0
  },
  {
    name: '뒤처진 세 명',
    skill: '재배치 · 우회',
    objective: '남은 3명의 복귀로를 열어라',
    count: 8,
    home: 5,
    attention: 0
  },
  {
    name: '증원 요청',
    skill: '병력 투입 · 주목도',
    objective: '지원 분대를 합류시켜 4명을 구하라',
    count: 4,
    home: 0,
    attention: 60
  },
  {
    name: '현장의 기록',
    skill: '수복 · 채증 · 보도',
    objective: '중앙의 구조 기록을 공개하고 전원 구하라',
    count: 4,
    home: 0,
    attention: 92
  }
] as const

export type Training = {
  lesson: Lesson
  total: number
  home: number
  people: Agent[]
  cohesion: number
  exit: ExitSite | null
  blocked: number | null
  attention: number
  support: (Support | null)[]
  joined: boolean
  confirm: number | null
  evidence: 'open' | 'recording' | 'ready' | 'published'
  recorder: number | null
  recorded: number
}

export function trainingGame(id: Lesson): Game {
  const g = newGame(id === 1)
  const { count, home, attention } = lessons[id]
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
    total: count,
    home,
    people,
    cohesion: 100,
    exit: id === 1 ? 0 : null,
    blocked: id === 1 ? 0 : 1,
    attention,
    support: [null, null, null, null],
    joined: false,
    confirm: null,
    evidence: 'open',
    recorder: null,
    recorded: 0
  }
  return g
}
