import type { Session } from './controller'
import type { Focus } from './markers'
import { callError, attentionLevel, onScene, waitSeconds } from './support'
import { lessons } from './training'
import { sameValues } from './view'
import { areas, col, row, type Game } from './world'
import { interventionCost } from './incident'
import { readyToEscort } from './protection'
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
  if (t.confirm === 'incident') return cue('주목도 100 · 체포를 강행하면 경질된다', 'cancelCall')
  if (t.confirm !== null) return cue('주목도 100 · 한 번 더 요청하면 경질된다', 'cancelCall')
  if (t.people.every(p => p.state === 'gone' || p.rescueGate !== undefined))
    return cue('전원 출구 통과 · 구호소로 이동 중')
  if (t.lesson === 0 || t.exit !== null) {
    if (!t.guard && t.exit !== null) return cue('호송 중지 · 대원을 우클릭해 다시 감싸라', 'protect')
    if (!t.guard)
      return cue(f.group ? '보호를 맡을 소대 하나를 선택하라' : '4소대로 고립 대원을 우클릭해 보호하라', 'protect')
    if (t.guard.replacement !== null)
      return cue(t.guard.replacement + 1 + '소대 접근 중 · 교대까지 보호를 유지하라')
    if (!t.guard.formed)
      return cue(
        t.guard.team + 1 + '소대 · ' + (t.guard.guards.length ? '후미를 감싸는 중' : '고립 대원에게 접근 중')
      )
    if (t.exit === null) return cue('전원 보호 · 서측 구호소를 눌러 호송하라', 'escort0')
  }
  if (t.lesson === 2 && !t.joined) {
    const s = t.support.find(a => a && !a.returning)
    if (s && s.depart > g.tick)
      return cue('본부 확인 중 · 증원 출발까지 ' + Math.ceil((s.depart - g.tick) / 10) + '초')
    if (s) return cue(s.squad + 1 + '소대 증원 중 · 6명이 합류할 때까지 대열을 유지하라')
    if (f.group || f.selected !== 1) return cue('중앙의 2소대를 선택하라', 'team1')
    if (g.squads[1].rest) return cue('2소대를 중앙에 배치하라', 'area1')
    return cue('2소대에 지원 분대 12명을 요청하라', 'reinforce')
  }
  if (t.exit !== null) {
    const i = t.incident
    if (i?.phase === 'open') return cue('중앙에서 밀침 발생 · 개입 없이 호송을 계속해도 된다')
    if (i?.phase === 'approach' || i?.phase === 'escort') return cue('현장 대원 2명 분리·인계 중')
    if (i?.phase === 'returning') return cue('인계 완료 · 대원 2명 복귀 중')
    if (t.blocked === 0 || t.blocked === 2) {
      const side = t.blocked
      const reserve = t.guard?.team === side ? 3 : side
      if (t.lesson === 1 && side === 0 && g.squads[reserve].site !== side)
        return cue('서측 단절 · 동측 구호소로 우회하거나 ' + (reserve + 1) + '소대로 A를 열어라', 'escort2')
      return deploy(reserve, side, (side === 0 ? '서측' : '동측') + ' 통로가 끊겼다')
    }
    if (t.advance.length) return cue('출구를 지난 선발대는 계속 이동한다 · 후미만 우회 중')
    if (t.guard && t.guard.wait > 12) return cue('앞쪽이 밀집했다 · 길이 열릴 때까지 대열을 유지하라')
    return cue(areas[t.exit].name + ' 호송 중 · 후미가 지날 때까지 통로를 지켜라')
  }
  if (t.lesson === 3 && t.evidence === 'ready')
    return cue('구조 영상 확보 · 기록을 공개해 보도에 대응하라', 'publish')
  if (t.lesson === 3 && t.evidence !== 'published' && !g.zones[1].held) return deploy(3, 1, '중앙에 4명 고립')
  if (t.lesson === 3 && t.evidence !== 'published') {
    if (t.evidence === 'recording') return cue(t.recorder! + 1 + '소대 채증 중 · 위치를 유지하라')
    if (ready < 0) return cue('중앙 횡단보도에 소대를 배치하라', 'area1')
    if (f.group || !onScene(g, f.selected))
      return cue('현장에 도착한 ' + (ready + 1) + '소대를 선택하라', 'team' + ready)
    return cue('중앙에서 구조 현장을 8초간 채증하라', 'captureEvidence')
  }
  return cue('구호소를 눌러 보호와 호송을 지시하라', 'escort')
}

function readTraining(c: Session, f: Focus) {
  const g = c.game,
    t = g.training!,
    lesson = lessons[t.lesson]
  const next = Math.min(100, t.attention + 16)
  const ready = t.lesson === 3 && t.evidence === 'open' ? g.squads.findIndex(s => onScene(g, s.id)) : -1
  const activeCall = supportStatus(g, f.selected)
  const target = t.people.find(p => p.state !== 'gone' && p.rescueGate === undefined) ?? t.people[0]
  const event = t.incident
  const after = Math.min(100, t.attention + interventionCost)
  const canEscort =
    t.lesson === 0
      ? readyToEscort(g)
      : (t.lesson !== 2 || t.joined) && (t.lesson !== 3 || t.evidence === 'published')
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
    incident: event?.phase,
    incidentX: event ? col(event.actor.cell) + 0.5 : 0,
    incidentY: event ? row(event.actor.cell) + 0.5 : 0,
    arrest: t.confirm === 'incident' ? '체포 강행' : '분리·체포',
    risk: t.attention + ' → ' + after + (after === 100 ? ' 경질' : ''),
    call: typeof t.confirm === 'number' ? '증원 강행' : activeCall && !f.group ? '증원 진행 중' : '증원 요청',
    cost: t.attention + ' → ' + next,
    consequence: next === 100 ? '경질' : waitSeconds(next) + '초 후 출발',
    denied: f.group ? '한 소대를 선택하라' : callError(g, f.selected),
    exit: t.exit,
    plan: c.escortPlan,
    protect: t.guard ? '보호 ' + t.safe.length + '/' + (t.total - t.home) + '명' : '원형 보호',
    centerX: t.guard?.x ?? col(target.cell),
    centerY: t.guard?.y ?? row(target.cell),
    canEscort:
      (canEscort || (t.lesson !== 0 && t.exit !== null)) &&
      t.people.some(p => p.state !== 'gone' && p.rescueGate === undefined),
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
