import type { Session } from './controller'
import type { Focus } from './markers'
import { callError, attentionLevel, waitSeconds } from './support'
import { lessons } from './training'
import { sameValues } from './view'
import { areas } from './world'

function instruction(c: Session) {
  const g = c.game,
    t = g.training!
  if (c.phase === 'pause') return '정지 중  ·  명령을 예약한 뒤 Space로 재개하라'
  if (t.confirm !== null) return '경질 위험  ·  취소하려면 Esc를 눌러라'
  if (t.lesson === 2 && !t.joined) {
    const s = t.support.find((a) => a && !a.returning)
    if (!s) return '2소대를 선택하고 Q로 지원 분대를 요청하라'
    if (s.depart > g.tick) return '본부 확인 중  ·  주목도 60부터 증원 출발이 늦어진다'
    return '지원 분대 이동 중  ·  먼저 도착한 대원부터 합류한다'
  }
  if (t.people.every((p) => p.state === 'gone' || p.rescueGate !== undefined))
    return '출구 통과  ·  구호소로 이동 중'
  if (t.exit !== null) {
    if (t.lesson === 1 && t.exit === 2 && g.squads[3].site !== 1 && !t.blocked)
      return '동측 우회 중  ·  4 → B로 중앙을 받쳐라'
    if (t.blocked === 1) return '중앙이 끊겼다  ·  4 → B로 후미를 확보하라'
    if (t.blocked === 0)
      return t.lesson === 0
        ? '서측 통로 끊김  ·  1 → A로 길을 열어라'
        : '서측 통로 끊김  ·  1 → A로 수복하거나 X로 우회하라'
    if (t.blocked === 2) return '동측 통로 끊김  ·  3 → C로 수복하거나 Z로 우회하라'
    if (t.exit === 0 && !g.zones[0].held) return '서측에 접근 중  ·  1 → A로 출구를 확보하라'
    return areas[t.exit].name + ' 호송 중  ·  후미가 지날 때까지 통로를 지켜라'
  }
  if (!g.zones[1].held) {
    if (g.squads[3].site === 1 || g.fronts[1].rush > g.tick)
      return '중앙 지원 중  ·  전열이 밀어낼 때까지 B를 유지하라'
    if (t.lesson === 2 && t.joined && g.tick < 225) return '지원 분대 합류  ·  중앙을 수복하라'
    if (t.lesson === 3) return '증원 시 경질  ·  4 → B로 중앙부터 수복하라'
    return '고립 대원 구조  ·  4소대를 선택해 B로 보내라'
  }
  if (t.lesson === 3 && t.evidence !== 'published') {
    if (t.evidence === 'recording') return '채증 중  ·  ' + (t.recorder! + 1) + '소대가 이동하면 기록이 중단된다'
    if (t.evidence === 'ready') return '중앙 구조 장면 확보  ·  P로 보도에 대응하라'
    return '중앙에 도착한 소대를 골라 E로 8초간 채증하라'
  }
  if (t.lesson === 0) return '중앙 확보  ·  Z로 서측 호송을 개시하라'
  return '복귀로를 선택하라  ·  Z 서측 호송   X 동측 호송'
}

function readTraining(c: Session, f: Focus) {
  const g = c.game,
    t = g.training!,
    s = t.support[f.selected],
    lesson = lessons[t.lesson]
  const next = Math.min(100, t.attention + 16)
  const waiting = s && s.depart > g.tick
  const call = s
    ? s.returning
      ? '철수 중'
      : waiting
        ? '출발 ' + Math.ceil((s.depart - g.tick) / 10) + '초 전'
        : '합류 ' + s.arrived + '/12'
    : t.confirm !== null
      ? '경질 확정'
      : next === 100
        ? '증원 시 경질'
        : '증원 요청'
  const support = t.support
    .filter((a) => !!a)
    .map((a) => {
      const text = a!.returning
        ? '철수'
        : a!.depart > g.tick
          ? Math.ceil((a!.depart - g.tick) / 10) + '초'
          : a!.arrived + '/12명'
      return a!.squad + 1 + '소대 ' + text
    })
    .join('  ·  ')
  const canEscort =
    g.zones[1].held && (t.lesson !== 2 || t.joined) && (t.lesson !== 3 || t.evidence === 'published')
  return {
    id: t.lesson,
    name: lesson.name,
    objective: lesson.objective,
    home: t.home,
    total: t.total,
    cohesion: Math.ceil(t.cohesion),
    attention: t.attention,
    level: attentionLevel(t.attention),
    confirm: t.confirm !== null,
    call,
    cost: '+16 → ' + next + (next === 100 ? ' 경질' : ' · ' + waitSeconds(next) + '초 후 출발'),
    denied: f.group ? '한 소대를 선택하라' : callError(g, f.selected),
    support,
    exit: t.exit,
    plan: c.escortPlan,
    canEscort:
      (canEscort || t.exit !== null) && t.people.some((p) => p.state !== 'gone' && p.rescueGate === undefined),
    evidence: t.evidence,
    recorded: t.recorded,
    hint: instruction(c)
  }
}

export type TrainingView = ReturnType<typeof readTraining>
export function trainingView(c: Session, f: Focus, previous?: TrainingView) {
  if (!c.game.training) return
  const view = readTraining(c, f)
  return previous && sameValues(previous, view) ? previous : view
}
