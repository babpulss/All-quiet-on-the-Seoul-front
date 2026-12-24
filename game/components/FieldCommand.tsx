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
        <span>훈련 0{t.id + 1}</span>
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
        <time>{t.time}</time>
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
        {t.id >= 2 && (
          <>
            <button
              id="reinforce"
              disabled={paused || !!t.denied}
              data-prompt={t.target === 'reinforce' || undefined}
              title={t.denied || active + '에 12명 증원 · 주목도 +16'}
              className={t.attention >= 84 ? 'danger' : ''}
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
              {t.denied && (h.group || !h.teams[h.selection].support) && <small>{t.denied}</small>}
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
          title="공용 버스"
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
          {h.phase === 'pause' ? '전술 정지' : h.phase === 'plan' ? '명령 대기' : '작전 중'}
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
        <div className="guidance" role="status">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m4 5 7 7-7 7m9-14 7 7-7 7" />
          </svg>
          {t.hint}
        </div>
      </aside>
      {h.busMode && (
        <div className="busStops">
          <button onClick={() => battle.send({ kind: 'bus', slot: 0 })}>A – B 사이</button>
          <button onClick={() => battle.send({ kind: 'bus', slot: 1 })}>B – C 사이</button>
          <button onClick={() => battle.cancelPointer()}>취소</button>
        </div>
      )}
      {t.id === 3 && (
        <aside className="newswire" aria-label="가상 보도">
          <div>
            <b>현장 속보</b>가상 보도
          </div>
          <strong>
            {t.evidence === 'published' ? '세종로 중앙, 구조대 진입 확인' : '중앙 고립 대원, 구조 여부 미확인'}
          </strong>
          {t.evidence === 'ready' ? (
            <button id="publish" disabled={h.phase === 'pause'} onClick={() => battle.publish()}>
              <kbd>P</kbd>기록 공개 <small>주목도 −25</small>
            </button>
          ) : (
            <span>{t.evidence === 'published' ? '기록 공개 완료 · 주목도 −25' : '필요한 자료 · 중앙 구조 영상'}</span>
          )}
        </aside>
      )}
    </>
  )
}
