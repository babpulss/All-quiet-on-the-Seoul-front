import type { Session } from './controller'
import type { Focus } from './markers'
import { callError, attentionLevel, onScene, waitSeconds } from './support'
import { lessons } from './training'
import { sameValues } from './view'
import { areas, type Game } from './world'
import { mmss } from './outcome'

export function supportStatus(g: Game, id: number) {
  const s = g.training?.support[id]
  if (!s) return ''
  if (s.returning) return '증원 철수 중'
  if (s.depart > g.tick) return '출발 ' + Math.ceil((s.depart - g.tick) / 10) + '초 전'
  return '합류 ' + s.arrived + '/12'
}

function instruction(c: Session, f: Focus, ready: number) {
  const g = c.game,
    t = g.training!
  const cue = (hint: string, target = '') => ({ hint, target })
  const selected = (id: number) => (f.group ? f.group.includes(id) : f.selected === id)
  const deploy = (id: number, site: number, action: string) => {
    if (g.squads[id].site === site) return cue(areas[site].name + ' 지원 중 · 전열을 유지하라')
    if (!selected(id)) return cue(action + ' · ' + (id + 1) + '소대를 선택하라', 'team' + id)
    return cue(
      action + ' · ' + (id + 1) + '소대를 ' + areas[site].name + '(' + areas[site].id + ')에 투입하라',
      'area' + site
    )
  }

  if (f.busMode) return cue('버스를 세울 지점을 선택하라')
  if (c.phase === 'pause') {
    if (c.escortPlan !== null)
      return cue((c.escortPlan === 0 ? '서측' : '동측') + ' 호송 예약 · 재개하면 출발한다', 'play')
    return cue('명령을 예약한 뒤 작전을 재개하라', 'play')
  }
  if (t.confirm !== null) return cue('주목도 100 · 한 번 더 요청하면 경질된다', 'cancelCall')
  if (t.lesson === 2 && !t.joined) {
    const s = t.support.find(a => a && !a.returning)
    if (s && s.depart > g.tick) return cue('본부 확인 중 · 증원 출발까지 ' + Math.ceil((s.depart - g.tick) / 10) + '초')
    if (s) return cue(s.squad + 1 + '소대 증원 중 · 6명이 합류할 때까지 대열을 유지하라')
    if (f.group || f.selected !== 1) return cue('중앙의 2소대를 선택하라', 'team1')
    if (g.squads[1].rest) return cue('2소대를 중앙에 배치하라', 'area1')
    return cue('2소대에 지원 분대 12명을 요청하라', 'reinforce')
  }
  if (t.people.every(p => p.state === 'gone' || p.rescueGate !== undefined))
    return cue('전원 출구 통과 · 구호소로 이동 중')
  if (t.exit !== null) {
    if (t.blocked === 1) return deploy(3, 1, '중앙의 후미를 구하라')
    if (t.blocked === 0) {
      if (t.lesson === 1 && g.squads[0].site !== 0)
        return cue('서측 단절 · 동측 구호소로 우회하거나 1소대로 A를 열어라', 'escort2')
      return deploy(0, 0, '서측 통로가 끊겼다')
    }
    if (t.blocked === 2) return deploy(2, 2, '동측 통로가 끊겼다')
    if (t.lesson === 1 && t.exit === 2 && g.squads[3].site !== 1) return deploy(3, 1, '우회 중인 후미를 보호하라')
    if (!g.zones[t.exit].held) return deploy(t.exit, t.exit, '호송로를 확보하라')
    return cue(areas[t.exit].name + ' 호송 중 · 후미가 지날 때까지 통로를 지켜라')
  }
  if (t.lesson === 3 && t.evidence === 'ready') return cue('구조 영상 확보 · 기록을 공개해 보도에 대응하라', 'publish')
  if (!g.zones[1].held) return deploy(3, 1, '중앙에 4명 고립')
  if (t.lesson === 3 && t.evidence !== 'published') {
    if (t.evidence === 'recording') return cue(t.recorder! + 1 + '소대 채증 중 · 위치를 유지하라')
    if (ready < 0) return cue('중앙 횡단보도에 소대를 배치하라', 'area1')
    if (f.group || !onScene(g, f.selected))
      return cue('현장에 도착한 ' + (ready + 1) + '소대를 선택하라', 'team' + ready)
    return cue('중앙에서 구조 현장을 8초간 채증하라', 'captureEvidence')
  }
  if (t.lesson === 0) return cue('중앙 확보 · 서측 구호소를 눌러 호송하라', 'escort0')
  return cue('중앙 확보 · 호송할 구호소를 선택하라', 'escort')
}

function readTraining(c: Session, f: Focus) {
  const g = c.game,
    t = g.training!,
    lesson = lessons[t.lesson]
  const next = Math.min(100, t.attention + 16)
  const ready = t.lesson === 3 && t.evidence === 'open' ? g.squads.findIndex(s => onScene(g, s.id)) : -1
  const activeCall = supportStatus(g, f.selected)
  const canEscort = g.zones[1].held && (t.lesson !== 2 || t.joined) && (t.lesson !== 3 || t.evidence === 'published')
  return {
    id: t.lesson,
    name: lesson.name,
    objective: lesson.objective,
    time: mmss(Math.floor(g.tick / 10)),
    home: t.home,
    total: t.total,
    cohesion: Math.ceil(t.cohesion),
    attention: t.attention,
    level: attentionLevel(t.attention),
    confirm: t.confirm !== null,
    call: t.confirm !== null ? '증원 강행' : activeCall && !f.group ? '증원 진행 중' : '증원 요청',
    cost: t.attention + ' → ' + next,
    consequence: next === 100 ? '경질' : waitSeconds(next) + '초 후 출발',
    denied: f.group ? '한 소대를 선택하라' : callError(g, f.selected),
    exit: t.exit,
    plan: c.escortPlan,
    canEscort: (canEscort || t.exit !== null) && t.people.some(p => p.state !== 'gone' && p.rescueGate === undefined),
    blocked: t.blocked,
    canRecord: ready >= 0 && !f.group && onScene(g, f.selected),
    evidence: t.evidence,
    recorder: t.recorder,
    recorded: t.recorded,
    ...instruction(c, f, ready)
  }
}

export type TrainingView = ReturnType<typeof readTraining>
export function trainingView(c: Session, f: Focus, previous?: TrainingView) {
  if (!c.game.training) return
  const view = readTraining(c, f)
  return previous && sameValues(previous, view) ? previous : view
}
