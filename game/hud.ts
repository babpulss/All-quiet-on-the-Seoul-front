import { incidentResult } from './assessment'
import { clock, mmss, summary, firstReport } from './outcome'
import { areas, endTick, type Game, type Squad } from './world'
import type { Session } from './controller'
import type { Focus } from './scene'
import { activeWave, incoming, driving, braced } from './clash'
import { report } from './story'
import type { RadioEvent } from './drill-radio'
import { voiceForRadio } from './sound'
import { supportStatus, trainingView, type TrainingView } from './training-view'
import { selected } from './selection'
import { sameValues } from './view'

const name = (i: number) => (i === 3 ? '기동' : '방패')
const seconds = (ticks: number) => Math.ceil(ticks / 10) + '초'

export function squadStatus(s: Squad, g: Game) {
  const sector = s.site >= 0 ? areas[s.site].id + '  ' : ''
  const guard = g.training?.guard
  if (guard?.team === s.id)
    return g.training?.exit !== null ? '동행 중' : guard.guards.length ? '원형 보호' : '구조 진입'
  if (guard?.replacement === s.id) return '인계 중'
  if (s.blocked) return '진입 막힘'
  if (g.tick === 0 && s.site === 1 && !g.zones[1].held) return sector + '지원 요청'
  if (s.rest)
    return s.members.filter(p => p.cell < 120 * 21).length < 40 ? '복귀 중' : s.org < 100 ? '재정비 중' : '재투입 가능'
  if (s.rally) return sector + '방패 결속'
  if (s.advance) return sector + '일제 반격'
  if (s.moving && s.arrived < 38 && (!s.contact || (s.site >= 0 && s.contactSite !== s.site)))
    return sector + '이동 ' + s.arrived + '/' + s.members.filter(a => !a.duty).length
  if (s.contact) {
    const site = areas[s.contactSite].id + '  '
    if (s.org < 40) return site + '교대 요청'
    return site + (activeWave(g, g.fronts[s.contactSite]) ? '압박' : '대치')
  }
  if (s.ready > g.tick) return sector + '전개 중'
  if (s.site >= 0) return sector + (g.squads.some(a => a.site === s.site && a.assigned < s.assigned) ? '지원' : '경계')
  return s.id === 3 ? '대기' : '경계'
}
function queue(c: Session, i: number) {
  const q = c.pending[i].move
  if (!q) return ''
  if (q.kind === 'protect') return '원형 보호'
  return q.kind === 'place' ? '대열 변경' : q.kind === 'rest' ? '복귀' : areas[q.area].id + ' 지원'
}
const busCaption = (c: Session) => {
  const b = c.game.bus
  if (c.busPlan >= 0) return '예약 취소'
  if (b.stopped) return '정차 완료'
  if (b.waiting) return b.used ? '진입 대기' : '대기 취소'
  if (b.used) return '진입 중'
  if (b.slot >= 0) return '취소 ' + seconds(b.launch - c.game.tick)
  return '1대 대기'
}

function squadCard(c: Session, s: Squad) {
  const id = s.id,
    pending = queue(c, id),
    org = Math.floor(s.org)
  const status = squadStatus(s, c.game)
  return {
    id,
    name: name(id),
    org,
    status,
    support: supportStatus(c.game, id),
    label: pending ? pending + ' 예약' : status,
    push: s.advance > 0,
    title: id + 1 + '소대 · ' + name(id) + ' · 조직력 ' + org + ' · ' + status
  }
}

function site(g: Game, i: number) {
  const z = g.zones[i],
    front = g.fronts[i],
    t = g.tick
  const brace = braced(g, front),
    push = driving(g, front)
  const active = activeWave(g, front),
    approaching = incoming(g, front)
  const display = brace
    ? '방패 결속'
    : push
      ? '일제 반격'
      : z.progress
        ? z.held
          ? '밀리는 중'
          : '수복 중'
        : approaching
          ? '접근 ' + seconds(front.crest - t)
          : active
            ? front.contact
              ? '충돌'
              : '집결'
            : front.regroup > t
              ? '행렬 후퇴'
              : ''
  return {
    id: i,
    held: z.held,
    progress: z.progress,
    police: z.police,
    north: z.north,
    threat: active || approaching,
    push: brace || push,
    display
  }
}

function retain<T extends object>(items: T[], previous?: T[]) {
  if (!previous || previous.length !== items.length) return items
  let changed = false
  for (const [i, item] of items.entries()) {
    if (sameValues(previous[i], item)) items[i] = previous[i]
    else changed = true
  }
  return changed ? items : previous
}

export type Team = ReturnType<typeof squadCard>
export type Site = ReturnType<typeof site>

export function hudSnapshot(c: Session, f: Focus, previous?: { teams: Team[]; sites: Site[]; drill?: TrainingView }) {
  const { game: g, phase } = c,
    plan = phase === 'plan',
    running = phase === 'run',
    t = g.tick
  const q = queue(c, f.selected)
  const team =
    selected(f)
      .map(i => i + 1)
      .join('·') + '소대'
  const s = g.squads[f.selected]
  const ready = s.rest && s.org >= 80
  const urgent = s.org < 40 && !s.rest
  const hint = f.busMode
    ? '버스 한 대  ·  정차할 통로 선택'
    : q
      ? team + '  ·  ' + q + ' 예약  ·  재개하면 이동'
      : phase === 'pause'
        ? team + '  ·  거점 선택으로 예약  ·  Space 재개'
        : urgent
          ? team + '  ·  교대 필요  ·  R 후방 복귀'
          : ready
            ? team + '  ·  재투입 가능  ·  거점 선택'
            : team + '  →  A · B · C 지원' + (plan ? '  ·  첫 명령으로 시작' : '  ·  R 복귀')
  return {
    phase,
    speed: c.speed,
    drill: trainingView(c, f, previous?.drill),
    selection: f.selected,
    group: f.group,
    flow: f.flow,
    hint,
    teams: retain(
      g.squads.map(s => squadCard(c, s)),
      previous?.teams
    ),
    sites: retain(
      g.zones.map((_, i) => site(g, i)),
      previous?.sites
    ),
    now: clock(t),
    remain: mmss(Math.ceil((endTick - t) / 10)),
    warn: endTick - t <= 100,
    risk: g.lost
      ? '작전 종료 ' + ((100 - g.lost) / 10).toFixed(1) + '초 전'
      : g.zones.filter(z => z.held).length + ' / 3곳 확보',
    losing: g.lost > 0,
    home: g.turned ? '귀가 ' + g.homes + ' / 12명' : '',
    state: plan ? '첫 명령 대기' : running ? '' : c.notice ? '자동 정지' : '일시정지',
    restActive: c.pending[f.selected].move?.kind === 'rest' || s.rest,
    canUndo:
      c.busPlan >= 0 ||
      c.escortPlan !== null ||
      selected(f).some(i => !!c.pending[i].move || c.actions.some(q => q.squad === null || q.squad === i)),
    busActive: f.busMode || c.busPlan >= 0,
    busMode: f.busMode,
    busUsed: g.bus.used,
    busCaption: busCaption(c)
  }
}

export function goals(g: Game) {
  return {
    injuries: g.injuries,
    broken: g.broken.filter(Boolean).length,
    minOrg: Math.floor(Math.min(...g.squads.map(s => s.org)))
  }
}

export function operationReport(g: Game, result = summary(g), first = firstReport(g)) {
  const { title, count, away, success, shot } = result
  const t = g.training?.operation ? g.training : undefined
  const publication = t?.evidence === 'published' ? '공개' : '미공개'
  const rescue = t ? [t.home + '/' + t.total + '명', '기록 ' + publication, '주목도 ' + t.attention].join(' · ') : ''
  return {
    title,
    count,
    away,
    capture: clock(shot.tick),
    rescue,
    incident: t?.incident ? incidentResult(t.incident) : '',
    tally: t
      ? [success ? '임무 완수' : '임무 미완', count + '곳 확보', rescue, g.turned && '귀가 ' + g.homes + '/12명']
          .filter(Boolean)
          .join('  ·  ')
      : report(g),
    outcome: success ? '임무 완수' : g.end === 'collapse' ? '작전 조기 종료' : '임무 미완',
    endedAt: clock(g.tick),
    held: g.zones.map(z => z.held),
    first,
    goals: goals(g),
    counters: g.fronts.map(f => areas[f.id].id + ' ' + f.counters + '회').join('　'),
    reason: result.reason
  }
}

export function radioText(e: RadioEvent) {
  const cue = voiceForRadio(e)
  if (!cue) return e.message
  return cue.actor + '  /  ' + cue.clip.words
}
