import type { Session } from './controller'
import type { Focus } from './markers'
import { fieldSquad, forecast } from './field-plan'
import { attentionLevel, onScene, waitSeconds } from './support'
import { lessons, targets } from './training'
import { sameValues } from './view'
import { areas, endTick, type Game } from './world'
import { denseLimit, escortDelayed, interventionCost } from './incident'
import { readyToEscort, routeStatus } from './protection'
import { mmss } from './outcome'

export function supportStatus(g: Game, id: number) {
  const s = g.training?.support[id]
  if (!s) return ''
  if (s.returning) return '증원 철수 중'
  if (s.depart > g.tick) return '출발 ' + Math.ceil((s.depart - g.tick) / 10) + '초 전'
  return '합류 ' + s.arrived + '/12'
}

function instruction(c: Session, f: Focus, ready: number, guard: number, call: number, record: number) {
  const g = c.game,
    t = g.training!
  const cue = (hint: string, target = '') => ({ hint, target })
  const selected = (id: number) => (f.group ? f.group.includes(id) : f.selected === id)
  const deploy = (id: number, site: number, action: string) => {
    if (g.squads[id].site === site) return cue(areas[site].name + ' 지원 중 · 전열을 유지하세요')
    if (!selected(id)) return cue(action + ' · ' + (id + 1) + '소대를 선택하세요', 'team' + id)
    return cue(
      action + ' · ' + (id + 1) + '소대를 ' + areas[site].name + '(' + areas[site].id + ')에 투입하세요',
      'area' + site
    )
  }

  if (t.confirm === 'incident') return cue('주목도 100 · 체포를 강행하면 경질됩니다', 'cancelCall')
  if (t.confirm !== null) return cue('주목도 100 · 한 번 더 요청하면 경질됩니다', 'cancelCall')
  if (f.busMode) return cue('버스가 우회로를 막으면 귀가 행렬도 통과할 수 없습니다')
  if (g.lost) return cue('전 거점 상실 · 작전 종료까지 ' + Math.ceil((100 - g.lost) / 10) + '초')
  if (c.phase === 'pause') {
    if (c.escortPlan !== null)
      return cue((c.escortPlan === 0 ? '서측' : '동측') + ' 호송 예약 · 재개하면 출발합니다', 'play')
    if (c.actions.length) return cue('현장 명령 ' + c.actions.length + '건 예약 · 재개 시 실행', 'play')
    return cue(c.guidance && !t.operation ? '명령을 예약한 뒤 작전을 재개하세요' : '', 'play')
  }
  if (t.incident?.phase === 'mediating')
    return cue('대화 중 · 호송 재개까지 ' + Math.max(1, Math.ceil((t.incident.mediatingUntil! - g.tick) / 10)) + '초')
  if (t.incident?.phase === 'open') return cue(escortDelayed(t.incident) ? '밀침 지점 과밀 · 후미 호송 정지' : '')
  if (!c.guidance || t.operation) {
    if (t.cohesion < 35 && !t.guard?.formed && t.home < t.total) return cue('결속 저하 · 보호 필요')
    if (t.blocked !== null && t.exit !== null) return cue((t.blocked === 0 ? '서측' : '동측') + ' 호송로 단절')
    if (t.operation && g.turned && t.home < t.total) return cue('노란 옷 일행 귀가 · ' + g.homes + '/12명 통과')
    return cue('')
  }
  if (t.people.every(p => p.state === 'gone' || p.rescueGate !== undefined))
    return cue('전원 출구 통과 · 구호소로 이동 중')
  if (t.lesson === 0 || t.exit !== null) {
    if (!t.guard && t.exit !== null) return cue('호송 중지 · 대원을 우클릭해 다시 보호하세요', 'protect')
    if (!t.guard)
      return guard < 0
        ? cue('보호할 수 있는 다른 소대를 선택하세요')
        : cue(guard + 1 + '소대 · 고립 대원을 우클릭해 보호하세요', 'protect')
    if (t.guard.replacement !== null) return cue(t.guard.replacement + 1 + '소대 접근 중 · 교대까지 보호를 유지하세요')
    if (!t.guard.formed)
      return cue(t.guard.team + 1 + '소대 · ' + (t.guard.guards.length ? '후미를 감싸는 중' : '고립 대원에게 접근 중'))
    if (t.exit === null) return cue('전원 보호 · 서측 구호소를 눌러 호송하세요', 'escort0')
  }
  if (t.lesson === 2 && !t.joined) {
    const s = t.support.find(a => a && !a.returning)
    if (s && s.depart > g.tick) return cue('본부 확인 중 · 증원 출발까지 ' + Math.ceil((s.depart - g.tick) / 10) + '초')
    if (s) return cue(s.squad + 1 + '소대 증원 중 · 6명이 합류할 때까지 대열을 유지하세요')
    if (!f.group && call !== 1) return cue('중앙의 2소대를 선택하세요', 'team1')
    if (g.squads[call].rest) return cue(call + 1 + '소대를 중앙에 배치하세요', 'area1')
    return cue(call + 1 + '소대에 지원 분대 12명을 요청하세요', 'reinforce')
  }
  if (t.exit !== null) {
    const i = t.incident
    if (i?.phase === 'approach' || i?.phase === 'escort') return cue('현장 대원 2명 분리·인계 중')
    if (i?.phase === 'returning') return cue('인계 완료 · 대원 2명 복귀 중')
    if (t.blocked === 0 || t.blocked === 2) {
      const side = t.blocked
      const reserve = t.guard?.team === side ? 3 : side
      if (t.lesson === 1 && side === 0 && g.squads[reserve].site !== side)
        return cue('서측 단절 · 동측 구호소로 우회하거나 ' + (reserve + 1) + '소대로 A를 여세요', 'escort2')
      return deploy(reserve, side, (side === 0 ? '서측' : '동측') + ' 통로가 끊겼습니다')
    }
    if (t.advance.length) return cue('출구를 지난 선발대는 계속 이동합니다 · 후미만 우회 중')
    if (t.guard && t.guard.wait > 12) return cue('전방 밀집 · 길이 열릴 때까지 대열을 유지하세요')
    return cue(areas[t.exit].name + ' 호송 중 · 후미가 지날 때까지 통로를 지키세요')
  }
  if (t.lesson === 3 && t.evidence === 'ready') return cue('구조 영상 확보 · 기록을 공개해 보도에 대응하세요', 'publish')
  if (t.lesson === 3 && t.evidence !== 'published' && !g.zones[1].held) return deploy(3, 1, '중앙에 4명 고립')
  if (t.lesson === 3 && t.evidence !== 'published') {
    if (t.evidence === 'recording') return cue(t.recorder! + 1 + '소대 채증 중 · 위치를 유지하세요')
    if (ready < 0) return cue('중앙 횡단보도에 소대를 배치하세요', 'area1')
    if (!onScene(g, record))
      return cue('현장에 도착한 ' + (ready + 1) + '소대를 선택하세요', 'team' + ready)
    return cue('중앙에서 구조 현장을 8초간 채증하세요', 'captureEvidence')
  }
  return cue('구호소를 눌러 보호와 호송을 지시하세요', 'escort')
}

function readTraining(c: Session, f: Focus) {
  const g = c.game,
    t = g.training!,
    lesson = lessons[t.lesson]
  const guard = fieldSquad(c, f, 'protect')
  const call = fieldSquad(c, f, 'call')
  const record = fieldSquad(c, f, 'record')
  const plan = forecast(c, call)
  const next = Math.min(100, plan.attention + 16)
  const ready = t.lesson === 3 && t.evidence === 'open' ? g.squads.findIndex(s => onScene(g, s.id)) : -1
  const activeCall = supportStatus(g, call)
  const event = t.incident
  const after = Math.min(100, plan.attention + interventionCost)
  const canEscort =
    t.lesson === 0
      ? readyToEscort(g)
      : (t.lesson !== 2 || t.joined) && (t.operation || t.lesson !== 3 || t.evidence === 'published' || plan.published)
  const hasWards = t.people.some(p => p.state !== 'gone' && p.rescueGate === undefined)
  const showRoute = f.flow && hasWards && canEscort
  return {
    id: t.lesson,
    operation: t.operation,
    guided: c.guidance && !t.operation,
    name: t.operation ? '교대 전야' : lesson.name,
    objective: t.operation
      ? [
          t.home === t.total ? '전원 복귀' : '4명 구조',
          t.evidence === 'published' ? '공개 완료' : '중앙 기록 공개',
          '거점 ' + g.zones.filter(z => z.held).length + '곳 확보 (목표 2)'
        ].join(' · ')
      : lesson.objective,
    time: t.operation ? mmss(Math.ceil((endTick - g.tick) / 10)) : mmss(Math.floor(g.tick / 10)),
    targetTime: mmss(targets[t.lesson]),
    late: g.tick > targets[t.lesson] * 10,
    home: t.home,
    injuries: g.injuries,
    broken: g.broken.filter(Boolean).length,
    total: t.total,
    cohesion: Math.ceil(t.cohesion),
    attention: t.attention,
    level: attentionLevel(t.attention),
    confirm: t.confirm !== null,
    incident: event?.phase,
    incidentSeconds: event?.phase === 'open' ? Math.ceil((event.start + 120 - g.tick) / 10) : 0,
    incidentRisk: !!event && event.density >= denseLimit,
    arrest: t.confirm === 'incident' ? '체포 강행' : '분리·체포',
    response: plan.response,
    risk: plan.attention + ' → ' + after + (after === 100 ? ' 경질' : ''),
    guardSquad: guard,
    callSquad: call,
    recordSquad: record,
    call:
      plan.called
        ? '증원 예약'
        : typeof t.confirm === 'number'
          ? '증원 강행'
          : activeCall
            ? '증원 진행 중'
            : '증원 요청',
    fatalCall: next === 100,
    cost: plan.attention + ' → ' + next,
    consequence: next === 100 ? '경질' : waitSeconds(next) ? waitSeconds(next) + '초 후 출발' : '즉시 출발',
    denied: plan.denied,
    callQueued: plan.called,
    exit: t.exit,
    plan: c.escortPlan,
    protect: !t.guard
      ? '원형 보호'
      : t.guard.team !== guard
        ? '보호 인계'
        : t.guard.replacement !== null
          ? '인계 취소'
          : '보호 ' + t.safe.length + '/' + (t.total - t.home) + '명',
    hasWards,
    west: showRoute ? routeStatus(g, 0) : '',
    east: showRoute && t.lesson !== 0 ? routeStatus(g, 2) : '',
    canEscort: (canEscort || (t.lesson !== 0 && t.exit !== null)) && hasWards,
    blocked: t.blocked,
    recordPlan: plan.recording,
    publishPlan: plan.published,
    canRecord: plan.recording < 0 && ready >= 0 && onScene(g, record),
    evidence: t.evidence,
    recorder: t.recorder,
    recorded: t.recorded,
    ...instruction(c, f, ready, guard, call, record)
  }
}

export type TrainingView = ReturnType<typeof readTraining>
export function trainingView(c: Session, f: Focus, previous?: TrainingView) {
  if (!c.game.training) return
  const view = readTraining(c, f)
  return previous && sameValues(previous, view) ? previous : view
}
