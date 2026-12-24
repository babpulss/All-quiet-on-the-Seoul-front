import type { Campaign } from '../campaign'
import { SquadPanel } from './SquadPanel'
import { Mute } from './Mute'
import { useView } from './useView'

export function Header({ client }: { client: Campaign }) {
  const { battle } = client
  const h = useView(battle.hud)
  return (
    <header id="top" className="hud">
      <button
        className="icon"
        data-panel="menu"
        onClick={() => client.open('menu')}
        title="메뉴 (Esc)"
        aria-label="메뉴"
      >
        <svg viewBox="0 0 24 24">
          <path d="M3 5h18M3 12h18M3 19h18" />
        </svg>
      </button>
      <div className="watch">
        <time id="now">{h.now}</time>
        <b>세종로 사거리</b>
      </div>
      <div id="objective">
        <b id="remain" className={h.warn ? 'warn' : ''}>
          {h.remain}
        </b>
        <div>
          <strong id="objectiveTitle">21시까지 두 곳 확보</strong>
          <span id="risk" className={h.losing ? 'warn' : ''}>
            {h.risk}
          </span>
        </div>
      </div>
      <div id="pace">
        <button id="speed" title="배속 변경" aria-pressed={h.speed === 2} onClick={() => battle.speed()}>
          {h.speed}×
        </button>
      </div>
      <Mute client={client} />
      <button data-panel="guide" onClick={() => client.open('guide')} className="icon guide" aria-label="조작법">
        ?
      </button>
    </header>
  )
}

export function CommandBar({ client }: { client: Campaign }) {
  const { battle } = client
  const h = useView(battle.hud)
  const plan = h.phase === 'plan',
    running = h.phase === 'run'
  return (
    <footer id="desk" className="hud">
      <div className="strip">
        <span id="tip">{h.hint}</span>
        <button id="repeat" hidden={!plan} onClick={() => client.repeat()}>
          브리핑 다시 보기
        </button>
        <button data-panel="roster" onClick={() => client.open('roster')}>
          부대 현황
        </button>
        <button id="undo" hidden={h.phase !== 'pause'} disabled={!h.canUndo} onClick={() => battle.clearOrders()}>
          예약 취소
        </button>
        <button id="lines" aria-pressed={h.flow} onClick={() => client.configure('flow', !h.flow)}>
          행렬 표시
        </button>
      </div>
      <div className="board">
        <SquadPanel client={client} teams={h.teams} selection={h.selection} />
        <nav id="commands" aria-label="명령">
          <button
            id="rest"
            aria-pressed={h.restActive}
            onClick={() => battle.send({ kind: 'rest', squad: h.selection })}
            title="후방으로 복귀해 조직력 회복 (R)"
          >
            <svg viewBox="0 0 32 32">
              <path d="M5 14 16 4l11 10M5 23 16 13l11 10M5 30 16 21l11 9" />
            </svg>
            <b>
              복귀 <kbd>R</kbd>
            </b>
            <small>조직력 회복</small>
          </button>
          <button
            id="bus"
            aria-pressed={h.busActive}
            disabled={h.busUsed}
            onClick={() => battle.chooseBus()}
            title="공용 지원 버스 1대 (F)"
          >
            <svg viewBox="0 0 32 32">
              <path d="M4 26V7q0-4 5-4h14q5 0 5 4v19ZM4 16h24M4 8h24M8 26v3M24 26v3M8 21h3m10 0h3" />
            </svg>
            <b>
              버스 <kbd>F</kbd>
            </b>
            <small>{h.busCaption}</small>
          </button>
        </nav>
        <button id="play" className={running ? 'primary running' : 'primary'} onClick={() => client.toggle()}>
          <span>{plan ? '작전 개시' : running ? '일시정지' : '재개'}</span>
          <kbd>SPACE</kbd>
        </button>
      </div>
    </footer>
  )
}
