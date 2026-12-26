import type { Campaign } from '../campaign'
import type { Battle } from '../battle'
import { Mute } from './Mute'
import { SquadPanel } from './SquadPanel'
import { useView } from './useView'

export function FieldHeader({ client }: { client: Campaign }) {
  const { battle } = client
  const h = useView(battle.hud),
    t = h.drill
  if (!t) return null
  const playing = h.phase === 'run'
  const toggle = playing ? '일시정지' : h.phase === 'plan' ? '작전 개시' : '재개'
  return (
    <header className="missionHead">
      <button className="icon" onClick={() => client.open('menu')} title="작전 메뉴 (Esc)" aria-label="메뉴">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 5h18M3 12h18M3 19h18" />
        </svg>
      </button>
      <div className="missionName">
        <span>{t.operation ? '통합 작전' : '훈련 0' + (t.id + 1)}</span>
        <b>{t.name}</b>
      </div>
      <div className="evacuees" aria-label={'복귀 ' + t.home + '/' + t.total + '명'}>
        <span>복귀</span>
        <b>
          {t.home}
          <small> / {t.total}</small>
        </b>
        <div aria-hidden="true">
          {Array.from({ length: t.total }, (_, id) => (
            <svg key={id} viewBox="0 0 15 24" className={id < t.home ? 'safe' : ''}>
              <path d="M5 1h5v1h1v5h-1v1H5V7H4V2h1zM3 9h9v1h2v4h1v4H1v-8h2zM3 19h9v4H3z" />
            </svg>
          ))}
        </div>
      </div>
      <div className={'meter cohesion' + (t.cohesion < 35 ? ' critical' : '')}>
        <span>결속</span>
        <b>{t.cohesion}</b>
        <div>
          <i style={{ width: t.cohesion + '%' }} />
        </div>
      </div>
      {t.id >= 2 && (
        <div title={t.level} className={'meter attention' + (t.attention >= 80 ? ' critical' : '')}>
          <span>주목도</span>
          <b>{t.attention}</b>
          <div>
            <i style={{ width: t.attention + '%' }} />
          </div>
        </div>
      )}
      <div className="playback">
        <time className={t.operation ? (h.warn ? 'late' : '') : t.late ? 'late' : ''}>
          {t.time}
          <small>{t.operation ? '교대까지' : '목표 ' + t.targetTime}</small>
        </time>
        <button id="play" title={toggle + ' (Space)'} aria-label={toggle} onClick={() => client.toggle()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" stroke="none" d={playing ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3l14 9-14 9z'} />
          </svg>
          <span>{playing ? '정지' : h.phase === 'plan' ? '개시' : '재개'}</span>
        </button>
        <button id="speed" title="배속 변경" aria-pressed={h.speed === 2} onClick={() => battle.speed()}>
          {h.speed}×
        </button>
      </div>
      <Mute client={client} />
      <button onClick={() => client.open('guide')} className="icon guide" aria-label="조작법">
        ?
      </button>
    </header>
  )
}

export function Platoons({ client }: { client: Campaign }) {
  const { battle } = client
  const h = useView(battle.hud),
    t = h.drill
  if (!t) return null
  const paused = h.phase === 'pause'
  const active = (h.group ?? [h.selection]).map(i => i + 1).join('·') + '소대'
  return (
    <aside className="platoons" aria-label="소대 지휘">
      <button className="rosterLink" onClick={() => client.open('roster')} title="부대 현황">
        부대 현황{' '}
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
      <SquadPanel client={client} teams={h.teams} selection={h.selection} group={h.group} target={t.target} />
      <div className="unitActions">
        <strong>{active}</strong>
        {t.hasWards && (
          <button
            id="protect"
            disabled={t.guardSquad < 0}
            data-prompt={t.target === 'protect' || undefined}
            title={t.guardSquad < 0 ? '보호 가능한 소대를 선택하세요' : t.guardSquad + 1 + '소대 · 원형 보호 · 인계'}
            onClick={() => battle.protect()}
            onContextMenu={e => {
              e.preventDefault()
              battle.protect()
            }}
          >
            <kbd>G</kbd>
            {t.protect}
          </button>
        )}
        {t.id >= 2 && (
          <>
            <button
              id="reinforce"
              disabled={!!t.denied}
              data-prompt={t.target === 'reinforce' || undefined}
              title={t.denied || t.callSquad + 1 + '소대에 12명 증원 · 주목도 +16'}
              className={t.fatalCall ? 'danger' : ''}
              onClick={() => battle.reinforce()}
            >
              <span>
                <kbd>Q</kbd>
                {t.call}
              </span>
              {!t.denied && (
                <small>
                  {t.cost} · {t.consequence}
                </small>
              )}
              {t.denied && !t.callQueued && (h.group || !h.teams[h.selection].support) && <small>{t.denied}</small>}
            </button>
            {t.confirm && (
              <button id="cancelCall" onClick={() => battle.cancelPointer()}>
                <kbd>Esc</kbd>취소
              </button>
            )}
          </>
        )}
        <button id="rest" aria-pressed={h.restActive} onClick={() => battle.rest()} title="후방 복귀 · 조직력 회복">
          <kbd>R</kbd>후방 복귀
        </button>
        <button
          id="bus"
          aria-pressed={h.busActive}
          disabled={h.busUsed}
          onClick={() => battle.chooseBus()}
          title="우회로 차단 · 귀가 행렬도 통과 불가"
        >
          <kbd>F</kbd>
          {h.busMode ? '정차 취소' : h.busCaption === '1대 대기' ? '버스 배치' : h.busCaption}
        </button>
        {paused && h.canUndo && (
          <button id="undo" title="예약 취소 (Backspace)" onClick={() => battle.clearOrders()}>
            예약 취소
          </button>
        )}
      </div>
      <button id="lines" aria-pressed={h.flow} onClick={() => client.configure('flow', !h.flow)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m4 17 8-6 8 6m-16-6 8-6 8 6" />
        </svg>
        행렬 표시
      </button>
    </aside>
  )
}

export function Radio({ battle }: { battle: Battle }) {
  const h = useView(battle.hud),
    t = h.drill
  const { notice, radio } = useView(battle.messages)
  if (!t) return null
  return (
    <>
      <div className="fieldTask">
        <span>
          <i />
          {h.phase === 'pause'
            ? h.state === '자동 정지'
              ? h.state
              : '전술 정지'
            : h.phase === 'plan'
              ? '명령 대기'
              : '작전 중'}
        </span>
        <strong>{t.objective}</strong>
      </div>
      <aside className="fieldRadio" aria-label="현장 무전">
        {radio && (
          <div className="dispatch" role="status">
            <svg viewBox="0 0 28 24" aria-hidden="true">
              <path d="M2 10v4m4-8v12m4-15v18m4-13v8m4-12v16m4-14v12m4-8v4" />
            </svg>
            {radio}
          </div>
        )}
        {notice && !t.confirm && (
          <div className="ack" role="status">
            {notice}
          </div>
        )}
        {t.hint && (
          <div className={t.guided ? 'guidance' : 'fieldAlert'} role="status">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m4 5 7 7-7 7m9-14 7 7-7 7" />
            </svg>
            {t.hint}
          </div>
        )}
      </aside>
      {h.busMode && (
        <div className="busStops">
          <button onClick={() => battle.send({ kind: 'bus', slot: 0 })}>A – B 사이</button>
          <button onClick={() => battle.send({ kind: 'bus', slot: 1 })}>B – C 사이</button>
          <button onClick={() => battle.cancelPointer()}>취소</button>
        </div>
      )}
      {t.incident === 'open' ? (
        <aside className="newswire decision" aria-label="밀침 대응">
          <div>
            <b>중앙 밀침</b>
            {'남은 시간 ' + t.incidentSeconds + '초'}
          </div>
          <strong>{t.incidentRisk ? '과밀 3초 지속 시 호송 정지' : '혼잡 낮음 · 관망 시 호송 계속'}</strong>
          <button id="mediate" disabled={!!t.response} onClick={() => battle.mediate()}>
            {t.response === 'mediate' ? '대화 예약' : '대화'} <span>1명 · 4초 대기</span>
          </button>
          <button
            id="intervene"
            disabled={!!t.response}
            data-danger={t.confirm || undefined}
            onClick={() => battle.intervene()}
          >
            {t.response === 'intervene' ? '체포 예약' : t.arrest}{' '}
            <span>{t.response === 'intervene' ? '2명 · 주목도 +18' : '2명 · 주목도 ' + t.risk}</span>
          </button>
        </aside>
      ) : t.operation && t.home === t.total && t.evidence === 'published' ? (
        <aside className="newswire" aria-label="교대 상황">
          <div>
            <b>현장 보고</b>21:00 교대
          </div>
          <strong>{h.home ? '노란 옷 일행 ' + h.home : '20:57:30 귀가 시작'}</strong>
          <span>
            시민 부상 {t.injuries}명 · 시설 파손 {t.broken}곳
          </span>
        </aside>
      ) : (
        t.id === 3 && (
          <aside className="newswire" aria-label="가상 보도">
            <div>
              <b>현장 속보</b>가상 보도
            </div>
            <strong>
              {t.evidence === 'published'
                ? t.home === t.total
                  ? '고립 대원 네 명 전원 복귀'
                  : '세종로 중앙, 구조대 진입 확인'
                : '중앙 고립 대원, 구조 여부 미확인'}
            </strong>
            {(t.evidence === 'open' || t.evidence === 'recording') && (
              <button
                id="captureEvidence"
                data-prompt={t.target === 'captureEvidence' || undefined}
                disabled={!t.canRecord}
                onClick={() => battle.record()}
                title={t.canRecord ? t.recordSquad + 1 + '소대 · 8초간 채증' : '중앙 확보 후 현장 소대 선택 · 8초간 전열에서 빠짐'}
              >
                <kbd>E</kbd>
                {t.recordPlan >= 0
                  ? t.recordPlan + 1 + '소대 채증 예약'
                  : t.evidence === 'recording'
                    ? t.recorder! + 1 + '소대 채증 ' + (t.recorded / 10).toFixed(1) + ' / 8초'
                    : '중앙 채증'}
                {t.evidence === 'recording' && <i style={{ width: (t.recorded / 80) * 100 + '%' }} />}
              </button>
            )}
            {t.evidence === 'ready' ? (
              <button id="publish" disabled={t.publishPlan} onClick={() => battle.publish()}>
                <kbd>P</kbd>
                {t.publishPlan ? '공개 예약' : '기록 공개'} <small>주목도 −25</small>
              </button>
            ) : (
              <span>
                {t.evidence === 'published' ? '기록 공개 완료 · 주목도 −25' : '중앙 확보 · 현장 소대 8초 필요'}
              </span>
            )}
          </aside>
        )
      )}
    </>
  )
}
