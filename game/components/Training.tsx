import type { Campaign } from '../campaign'
import type { Battle } from '../battle'
import { lessons, type Lesson } from '../training'
import { mmss } from '../outcome'
import { useView } from './useView'

export function Courses({ client, ready }: { client: Campaign; ready: boolean }) {
  return (
    <nav className="courses" aria-label="지휘 훈련">
      <div className="courseLabel">
        지휘 훈련 <i /> <span>세종로 사거리</span>
      </div>
      {lessons.map((lesson, i) => (
        <button id={'course' + i} key={lesson.name} disabled={!ready} onClick={() => client.train(i as Lesson)}>
          <b>0{i + 1}</b>
          <strong>{lesson.name}</strong>
          <span>{lesson.skill}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h15m-6-6 6 6-6 6" />
          </svg>
        </button>
      ))}
      <div className="courseShortcut">
        <kbd>Enter</kbd> 첫 훈련 바로 지휘
      </div>
    </nav>
  )
}

export function TrainingOrders({ battle }: { battle: Battle }) {
  const h = useView(battle.hud)
  const t = h.drill
  if (!t) return null
  const paused = h.phase === 'pause'
  return (
    <>
      {t.id === 3 && (
        <aside className="coverage hud" aria-label="가상 보도">
          <b>
            현장 속보 <span>가상 보도</span>
          </b>
          <strong>
            {t.evidence === 'published' ? '세종로 중앙, 구조대 진입 확인' : '중앙 고립 대원, 구조 여부 미확인'}
          </strong>
          <span>
            {t.evidence === 'published'
              ? '현장 기록 공개  ·  주목도 −25'
              : t.evidence === 'ready'
                ? '구조 영상 확보  ·  P 공개'
                : t.evidence === 'recording'
                  ? '현장 채증 중  ·  ' + (t.recorded / 10).toFixed(1) + '초'
                  : '필요한 자료  ·  중앙 구조 영상'}
          </span>
          {t.evidence === 'recording' && <i style={{ width: (t.recorded / 80) * 100 + '%' }} />}
        </aside>
      )}
      <section id="orders" className="hud" aria-label="훈련 명령">
        <div className="instruction" role="status">
          {t.hint}
        </div>
        <div className="actions">
          {t.canEscort &&
            ([0, 2] as const).map((site) =>
              t.id === 0 && site === 2 ? null : (
                <button
                  key={site}
                  id={'escort' + site}
                  aria-pressed={(t.plan ?? t.exit) === site}
                  onClick={() => battle.escort(site)}
                >
                  <kbd>{site === 0 ? 'Z' : 'X'}</kbd>
                  {site === 0 ? '서측 호송' : '동측 호송'}
                  {t.plan === site ? ' 예약' : ''}
                </button>
              )
            )}
          {t.id >= 2 && (
            <button
              id="reinforce"
              className={t.attention >= 84 ? 'risky' : ''}
              onClick={() => battle.reinforce()}
              title={t.denied || t.cost}
              disabled={paused || !!t.denied}
            >
              <kbd>Q</kbd>
              {t.call}
              {!t.denied && !t.confirm && <small>{t.cost}</small>}
            </button>
          )}
          {t.id === 3 &&
            t.evidence !== 'published' &&
            (t.evidence === 'ready' ? (
              <button id="publish" disabled={paused} onClick={() => battle.publish()}>
                <kbd>P</kbd>기록 공개 <small>주목도 −25</small>
              </button>
            ) : (
              <button
                id="captureEvidence"
                disabled={paused || t.evidence === 'recording'}
                onClick={() => battle.record()}
              >
                <kbd>E</kbd>
                {t.evidence === 'recording' ? '채증 ' + (t.recorded / 10).toFixed(1) + ' / 8초' : '중앙 채증'}
              </button>
            ))}
        </div>
      </section>
    </>
  )
}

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
      ? '합류 전에 지원 분대가 모두 철수했다. 다시 훈련할 때는 증원 병력이 도착할 때까지 소대를 유지하라.'
      : success
        ? [
            '고립된 대원 네 명이 서측 구호소에 도착했습니다.',
            '후미 세 명까지 모두 복귀했습니다.',
            '지원 분대가 합류해 복귀로를 확보했습니다.',
            '중앙 구조 기록이 공개됐습니다. 전원 복귀했습니다.'
          ][t.lesson]
        : dismissed
          ? t.lesson === 3 && t.evidence !== 'published'
            ? '주목도 100에 도달했다. 중앙에서 채증한 기록을 공개한 뒤 증원하라.'
            : '주목도 100에 도달했다. 다음 증원 비용을 확인하고 예비 소대를 먼저 활용하라.'
          : '고립 분대의 결속이 무너졌다. 끊긴 길목에 소대를 먼저 투입하라.'
  return (
    <section className="debrief" aria-labelledby="drillResult">
      <article>
        <div className="date">
          <i />
          훈련 0{t.lesson + 1} <em />
          {lessons[t.lesson].name}
        </div>
        <h2 id="drillResult" className={success ? '' : 'lost'}>
          {title}
        </h2>
        <p>{note}</p>
        <div className="stats">
          <span>
            복귀{' '}
            <b>
              {t.home} / {t.total}명
            </b>
          </span>
          <span>
            소요 <b>{mmss(Math.floor(g.tick / 10))}</b>
          </span>
          {t.lesson >= 2 && (
            <span>
              주목도 <b>{t.attention}</b>
            </span>
          )}
        </div>
        <footer>
          {success && next && (
            <button className="primary" autoFocus onClick={() => client.train((t.lesson + 1) as Lesson)}>
              다음 훈련 · {next.name} →
            </button>
          )}
          <button className={success ? '' : 'primary'} autoFocus={!success} onClick={() => client.retry()}>
            다시 훈련
          </button>
          <button className={success && !next ? 'primary' : ''} onClick={() => client.front()}>
            훈련 목록
          </button>
        </footer>
      </article>
    </section>
  )
}
