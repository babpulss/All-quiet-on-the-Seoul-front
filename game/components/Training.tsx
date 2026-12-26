import type { Campaign } from '../campaign'
import { compareAttempt, incidentResult, secondsText } from '../assessment'
import { lessons, targets, type Lesson } from '../training'
import { mmss } from '../outcome'

export function Debrief({ client }: { client: Campaign }) {
  const g = client.battle.session.game,
    t = g.training!,
    success = g.end === 'rescued',
    dismissed = g.end === 'dismissed'
  const next = lessons[t.lesson + 1]
  const title =
    g.end === 'withdrawn' ? '증원 훈련 중단' : success ? '전원 복귀' : dismissed ? '지휘관 경질' : '구조 실패'
  const note =
    g.end === 'withdrawn'
      ? '지원 분대가 합류 전에 모두 철수했습니다. 증원이 도착할 때까지 소대를 현장에 두세요.'
      : success
        ? [
            '고립된 대원 네 명이 서측 구호소에 도착했습니다.',
            '후미 세 명까지 모두 복귀했습니다.',
            '지원 분대가 합류해 복귀로를 확보했습니다.',
            '중앙 구조 기록이 공개됐습니다. 전원 복귀했습니다.'
          ][t.lesson]
        : dismissed
          ? t.lesson === 3 && t.evidence !== 'published'
            ? '주목도가 100에 도달했습니다. 중앙에서 채증한 기록을 공개한 뒤 증원을 요청하세요.'
            : '주목도가 100에 도달했습니다. 다음 증원 비용을 확인하고 예비 소대를 먼저 활용하세요.'
          : '고립 분대의 결속이 무너졌습니다. 끊긴 길목에 소대를 먼저 투입하세요.'
  const event = t.incident
  const target = targets[t.lesson]
  const inTime = success && g.tick <= target * 10
  const previous = lessons[t.lesson].home
  const arrivals = t.people.filter(p => p.state === 'gone')
  const west = arrivals.filter(p => p.rescueGate === 0).length
  const east = arrivals.filter(p => p.rescueGate === 2).length
  const route = [previous && '선발 ' + previous + '명', west && '서측 ' + west + '명', east && '동측 ' + east + '명']
    .filter(Boolean)
    .join('  ·  ')

  return (
    <section className="debrief" aria-labelledby="drillResult">
      <article>
        <header>
          <b>구조 보고</b> 훈련 0{t.lesson + 1} <i /> {lessons[t.lesson].name}
        </header>
        <h2 id="drillResult" className={success ? '' : 'lost'}>
          {title}
        </h2>
        <p>{note}</p>
        <dl className="stats">
          <div>
            <dt>복귀 인원</dt>
            <dd>
              {t.home} / {t.total}명
            </dd>
          </div>
          <div>
            <dt>소요 시간</dt>
            <dd>{mmss(Math.floor(g.tick / 10))}</dd>
          </div>
          {t.lesson >= 2 && (
            <div>
              <dt>주목도</dt>
              <dd>{t.attention}</dd>
            </div>
          )}
        </dl>
        <div className="arrivals">
          <span>목표 {mmss(target)}</span>
          <b>{!success ? '미완료' : inTime ? '시간 내 복귀' : secondsText(g.tick - target * 10) + ' 초과'}</b>
        </div>
        {client.previous && (
          <div className="arrivals">
            <span>{success && client.previous.rescued ? '직전 대비' : '직전 기록'}</span>
            <b>{compareAttempt(g, client.previous)}</b>
          </div>
        )}
        <div className="arrivals">
          <span>대원 상태</span>
          <b>
            최저 조직력 {Math.floor(t.stats.minOrg)} · 보호 밖 노출 {secondsText(t.stats.exposed)}
          </b>
        </div>
        <div className="arrivals">
          <span>복귀 경로</span>
          <b>{route || '복귀 인원 없음'}</b>
        </div>
        {event && (
          <div className="arrivals">
            <span>{mmss(Math.floor(event.start / 10))} 중앙 밀침</span>
            <b>
              {incidentResult(event)} · 호송 지연 {secondsText(event.delayed)}
            </b>
          </div>
        )}
        <div className="arrivals">
          <span>현장 피해</span>
          <b>
            과밀 {secondsText(t.stats.crowded)} · 시민 부상 {g.injuries}명
          </b>
        </div>
        <footer>
          {success && next && (
            <button
              className="primary"
              autoFocus
              onClick={() => {
                client.selectLesson((t.lesson + 1) as Lesson)
                client.front()
              }}
            >
              다음 훈련 · {next.name} →
            </button>
          )}
          {success && !next && (
            <button
              className="primary"
              autoFocus
              onClick={() => {
                client.selectMode('operation')
                client.front()
              }}
            >
              통합 작전 · 교대 전야 →
            </button>
          )}
          <button className={success ? '' : 'primary'} autoFocus={!success} onClick={() => client.retry()}>
            다시 훈련
          </button>
          <button onClick={() => client.front()}>훈련 목록</button>
        </footer>
      </article>
    </section>
  )
}
