import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Sprites } from '../../art/units/sprites'
import { Field } from './field'
import { secured } from './front'
import { squadKeys } from './controls'
import { chargeLine, pushLine } from './push'
import { canGuard, holding } from './rear'
import { Session } from './session'
import { hz, tick, limit } from './sim'
import { Sound } from './sound'
import { Portrait } from './Portrait'
import { ranks, representative, roster } from './radio'

const root = createRoot(document.getElementById('root')!)
const ui = new Session(1)
const files = JSON.parse(document.getElementById('media')!.textContent!) as Record<string, string>
const sprites = new Sprites(files)
const sound = new Sound(files)
const paths = {
  flow: 'M4 18L18 4M9 4H18V13M5 10L9 6M14 18L20 12',
  play: 'M7 4L19 12 7 20Z',
  pause: 'M8 5V19M16 5V19',
  rewind: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  audio: 'M3 9H7L12 5V19L7 15H3ZM15 8Q19 12 15 16M18 5Q25 12 18 19',
  quiet: 'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9',
  fit: 'M4 10V4H10 M14 4H20V10 M20 14V20H14 M10 20H4V14 M10 12H14 M12 10V14',
  stop: 'M5 5H19V19H5Z',
  push: 'M5 5L12 12L19 5M5 12L12 19L19 12',
  charge: 'M2 6H8M1 11H6M3 16H8M11 6L16 4L21 6V12Q21 17 16 20Q11 17 11 12Z',
  guard: 'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z',
  alert: 'M12 3L22 21H2ZM12 9V13M12 17V17.1',
  radio: 'M4 7H20V21H4ZM7 7V2M8 11H16M8 15H16M8 18H12',
  water: 'M4 14Q4 10 12 2Q20 10 20 14A8 8 0 0 1 4 14ZM8 14Q8 17 11 18',
  guide: 'M8 8a4 4 0 1 1 6 3.5Q12 13 12 15M12 18v.4',
  flag: 'M4 21V4H20L16 9 20 14H4'
}
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

const portraits: string[] = []
let field: Field,
  help = false,
  confirm = false,
  speed = 1
const update = () => root.render(<HUD />)
function refresh() {
  if (help || confirm || ui.game.end || document.hidden) {
    ui.radio.clear()
    sound.silence()
  } else {
    ui.radio.watch(ui.game)
    sound.sync(ui.game, ui.radio.active)
  }
  update()
}
function action(fn: () => void) {
  fn()
  refresh()
}
function toggleSound() {
  sound.muted = !sound.muted
}
function showHelp() {
  help = !help
  confirm = false
  ui.clear()
}
function restart(fresh: boolean) {
  const seed = fresh ? Date.now() : ui.game.seed
  Object.assign(ui, new Session(seed))
  field.resize()
  speed = 1
  confirm = help = false
  sound.silence()
  update()
}
function Restarts() {
  return (
    <div className="actions">
      <button className="primary" onClick={() => restart(false)}>
        <Icon name="rewind" />
        같은 배치 재도전
      </button>
      <button onClick={() => restart(true)}>새 배치</button>
    </div>
  )
}
function RearStatus() {
  const g = ui.game
  const { detail, shove, intruders } = g.rear
  const watching = g.officers.filter(m => m.guarding && !m.duty).length
  const responding = g.officers.filter(m => m.block && !m.duty).length
  const first = shove?.actor ?? intruders[0]
  const side = first && first.x < 54 ? '좌측' : first && first.x > 66 ? '우측' : '중앙'
  const danger = intruders.length > 0
  let title = watching ? '후방 경계 ' + watching + '명' : '후방 경계'
  let caption = watching ? '돌파 감시 중' : '대기 대원 선택 · R'
  if (danger) {
    title = side + (shove ? ' 밀침 발생' : ' 돌파 ' + intruders.length + '명')
    caption = responding ? '대원 ' + responding + '명 ' + (g.officers.some(holding) ? '차단 중' : '접근 중')
      : shove ? '표식 우클릭 · 분리 체포' : '예비대 선택 · R'
  }
  if (detail) {
    title = detail.phase === 'return' ? '인계 완료' :
      detail.phase === 'escort' ? '후방 인계 중' : g.paused ? '분리 예약' : '분리 중'
    caption = detail.phase === 'return' ? '대원 2명 복귀 중' : '대원 2명 차출'
    if (danger && detail.phase !== 'approach') caption = side + ' 추가 돌파 ' + intruders.length + '명'
  }
  return (
    <div className={'rear-status' + (danger ? ' danger' : detail ? ' transfer' : watching ? ' watch' : '')} role="status">
      <Icon name={danger ? 'alert' : 'guard'} />
      <div><strong>{title}</strong><span>{caption}</span></div>
    </div>
  )
}
function HUD() {
  const g = ui.game
  const secs = Math.floor(g.tick / hz)
  const stamp = [Math.floor(secs / 60), secs % 60].map((n) => String(n).padStart(2, '0')).join(':')
  const paused = !ui.ready && g.paused
  const selected = ui.selected()
  const parts = g.squads.map((s) => s.members.filter((m) => selected.includes(m.id)).length)
  const count = selected.length
  const men = selected.map((id) => g.officers[id])
  const watching = men.some(m => m.guarding && !m.duty)
  const available = watching || men.some(m => canGuard(g, m))
  const busy = men.filter(m => m.duty).length
  const { intruders, shove, detail: duty } = g.rear
  const incident = shove && !duty
  const charging = men.some((m) => m.charge)
  const runners = chargeLine(g, selected).length
  const canRun = runners > 0
  const covering = men.filter(m => m.block && !m.duty).length
  const runWait = count ? Math.min(...men.map((m) => Math.max(m.chargeReadyAt, m.pushReadyAt))) - g.tick : 0
  const runLabel = charging
    ? paused ? '돌진 예약' : '돌진 중'
    : runWait > 0 ? '돌진 ' + Math.ceil(runWait / hz) + '초' : '방패 돌진'
  const water = g.water
  const aimed = water.shot && water.shot.start > g.tick
  const waterLabel = ui.aiming ? '지점 선택'
    : water.shot ? aimed ? '살수 예약' : '살수 중'
    : !water.left ? '사용 완료'
    : water.readyAt > g.tick ? '살수 ' + Math.ceil((water.readyAt - g.tick) / hz) + '초' : '살수차'
  const line = pushLine(g, selected)
  const pushing = selected.map((id) => g.officers[id].push).find(Boolean)
  const supported = line.back.length > 0
  const canPush = line.front.length > 0
  const recovering = !canPush && line.wait > 0
  const joined = supported && line.back.some((m) => line.selected.has(m.id))
  const held = line.front.some(m => m.block)
  const canSplit = covering > 0 && canRun && !paused && !held
  const pushLabel = pushing
    ? paused && pushing.hit > g.tick ? '밀기 예약' : '미는 중'
    : recovering
      ? '밀기 ' + Math.ceil(line.wait / hz) + '초'
      : supported ? '함께 밀기' : '밀기'
  const reply = ui.radio.active
  const speaker = reply?.id ?? representative(selected)
  const officer = g.officers[speaker]
  const person = roster[speaker]
  const summary = parts
    .map((n, i) => (n ? i + 1 + '분대 ' + n + '명' : ''))
    .filter(Boolean)
    .join(' · ')
  const unit = parts.findIndex((n) => n === count)
  const detail = count === 36 ? '소대 전체' : unit >= 0 ? unit + 1 + '분대' : summary
  const queued = selected.filter((id) => g.officers[id].queue.length).length
  const near = g.front.danger <= 22 || intruders.length > 0
  const message = ui.signal && performance.now() < ui.signal.until ? ui.signal : null
  const holes = g.front.edges.filter((e) => e.open).length
  const won = g.end === 'retaken'
  const state = g.end
    ? won
      ? '수복 완료'
      : '전선 붕괴'
    : ui.ready
      ? '출동 대기'
      : paused
        ? '전술 정지'
        : near
          ? '후방 위험'
          : holes
            ? '틈 ' + holes + '곳'
            : '교전 중'
  return (
    <>
      <header>
        <div className="brand">
          <i aria-hidden="true">
            <b />
            <b />
            <b />
          </i>
          <div>
            <small>세종로　/　01</small>
            <h1>끊어진 선</h1>
          </div>
        </div>
        <div className="meter">
          <div>
            <span>방패선 연결</span>
            <strong>{Math.min(won ? 100 : 99, Math.round((g.front.spans / 32) * 100))}%</strong>
          </div>
          <div className="slots">
            {Array.from({ length: 24 }, (_, i) => {
              const x = 44 + ((i + 0.5) * 32) / 24
              const e = g.front.edges.find((e) => x >= e.a.x && x <= e.b.x)
              const set = won || (e && secured(e))
              return <i key={i} className={set ? 'set' : e?.open ? 'gap' : ''} />
            })}
          </div>
        </div>
        <div className={'leaks ' + (near || g.passed >= 16 ? 'hot' : '')}>
          <span>후방 통과</span>
          <b>
            {g.passed}
            <em> / {limit}</em>
          </b>
        </div>
        {!g.end && <RearStatus />}
        <div className="tools">
          <time>{stamp}</time>
          <button
            title="정지·재개 (Space)"
            aria-label={ui.ready ? '작전 시작' : paused ? '작전 재개' : '전술 정지'}
            disabled={!!g.end || help || confirm}
            onClick={() => action(() => ui.togglePlay())}
          >
            <Icon name={g.paused ? 'play' : 'pause'} />
          </button>
          <button title="진행 속도" onClick={() => action(() => (speed = speed === 1 ? 2 : 1))}>
            {speed}×
          </button>
          <button
            title="인파 흐름 (V)"
            aria-label="인파 흐름"
            aria-pressed={ui.showFlow}
            onClick={() => action(() => (ui.showFlow = !ui.showFlow))}
          >
            <Icon name="flow" />
          </button>
          <button
            title="소리 전환 (M)"
            aria-label={sound.muted ? '소리 켜기' : '소리 끄기'}
            onClick={() => action(toggleSound)}
          >
            <Icon name={sound.muted ? 'quiet' : 'audio'} />
          </button>
          <button aria-label="조작법" title="조작법 (?)" onClick={() => action(showHelp)}>
            <Icon name="guide" />
          </button>
          <button
            title="다시 시작"
            aria-label="다시 시작"
            onClick={() =>
              action(() => {
                confirm = true
                help = false
                ui.clear()
              })
            }
          >
            <Icon name="rewind" />
          </button>
        </div>
      </header>
      <main>
        <canvas id="field" tabIndex={-1} aria-label="세종로 한 블록 전장" />
        <div className={'objective ' + (near ? 'warn' : '')}>
          <div>
            <span className="light" />
            {state}
          </div>
          <strong>횡단보도 양 끝을 이어라</strong>
        </div>
        {ui.camera.zoom > 1.02 && (
          <button className="fit" onClick={() => action(() => ui.camera.reset())}>
            <Icon name="fit" />
            전체 보기 <kbd>0</kbd>
          </button>
        )}
        {!g.end && !confirm && !help && (message || ui.aiming || ui.ready || paused || joined || incident || held || canSplit) && (
          <div className={'hint ' + (message?.bad ? 'warn' : '')}>
            {message ? (
              message.text
            ) : ui.aiming ? (
              <>
                <kbd>좌클릭</kbd> 살수 지점 지정 <b>·</b> <kbd>우클릭 / Esc</kbd> 취소
              </>
            ) : ui.ready ? (
              <>
                <kbd>1~3</kbd> 분대 선택 <b>·</b> <kbd>4</kbd> 전체 <b>·</b>{' '}
                <kbd>좌드래그</kbd> 묶음 선택 <b>·</b>{' '}
                <kbd>우드래그</kbd> 진형 배치
                <span className="first-order"><kbd>Q</kbd> 돌진　<kbd>R</kbd> 후방 경계</span>
              </>
            ) : paused && ui.pending ? (
              <><kbd>Esc</kbd> {ui.pending === 'water' ? '살수' : '분리'} 예약 취소 <b>·</b> <kbd>Space</kbd> 재개</>
            ) : incident ? (
              <><kbd>표식 우클릭</kbd> 분리 체포 · 두 명 차출{held && <><b>·</b><kbd>F</kbd> 잠시 밀어내기</>}</>
            ) : held && !paused ? (
              <>후방 차단 <b>·</b> <kbd>F</kbd> 밀어내기</>
            ) : canSplit ? (
              <>후방 {covering}명 유지 <b>·</b> <kbd>Q</kbd> {runners}명 돌진</>
            ) : joined && !paused ? (
              <>뒷줄 합류 <b>·</b> <kbd>F</kbd> 함께 밀기</>
            ) : (
              <>
                <kbd>Space</kbd> 작전 재개 <b>·</b> 정지 중에도 명령 가능
              </>
            )}
          </div>
        )}
        {(help || confirm) && (
          <div
            className="scrim"
            onClick={() =>
              action(() => {
                help = confirm = false
              })
            }
          >
            <section className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <button
                className="close"
                aria-label="닫기"
                onClick={() =>
                  action(() => {
                    help = confirm = false
                  })
                }
              >
                ×
              </button>
              {help ? (
                <>
                  <small>세종로　/　지휘 수첩</small>
                  <h2>끊어진 선</h2>
                  <p>
                    횡단보도 양 끝까지 방패를 연결하세요. 밀집한 행렬이 후방선까지 이어지거나 {limit}
                    명이 통과하면 작전에 실패합니다.
                  </p>
                  <div className="legend">
                    <b>━ 연결</b>
                    <b>┄ 정렬 중</b>
                    <b>↖ 통과 가능</b>
                  </div>
                  <dl>
                    {[
                      ['좌클릭 · 드래그', '대기 대원 우선 선택 · 초상화로 다시 호출'],
                      ['더블클릭', '같은 명령을 받은 대원 다시 선택'],
                      ['1 · 2 · 3 / 4', '분대 선택 / 소대 전체 · 두 번 눌러 화면 맞춤'],
                      ['Shift + 선택', '숫자로 분대 추가·해제 · 드래그로 교전 대원도 추가'],
                      ['우클릭', '선택한 대원만 이동'],
                      ['우드래그', '폭과 기울기 지정 · 양방향 모두 남쪽 정면'],
                      ['Q · 방패 돌진', '첫 접촉에 밀어냅니다. 돌파 지점으로 출동한 대원은 후방에 남습니다.'],
                      ['F · 밀기', '교전 중인 앞줄이나 붙어 있는 뒷줄로 밀기'],
                      ['E · 살수차', '좌클릭으로 지점 지정 · 우클릭으로 취소 · 2회'],
                      ['R · 후방 경계', '가까운 예비대 최대 두 명이 돌파를 막습니다. 접근 중에 Q를 누르면 나머지가 돌진합니다.'],
                      ['밀침 표식 우클릭', '대원 두 명이 분리·인계 후 복귀합니다. 정지 중에는 Esc로 예약을 취소합니다.'],
                      ['후방에서 F', '돌파한 사람을 돌려보냅니다. 밀침 중에는 잠시 물러납니다.'],
                      ['◇ 끝점 우드래그', '반대편 대원을 축으로 대열 회전'],
                      ['Shift + 우클릭', '다음 명령 예약'],
                      ['Space / S', '전술 정지·재개 / 선택 대원 정지'],
                      ['휠 / 휠 드래그 / 0', '확대 / 이동 / 전체 보기'],
                      ['V / M / Esc', '인파 흐름 / 소리 / 취소']
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <>
                  <h2>작전을 다시 시작하시겠습니까?</h2>
                  <Restarts />
                </>
              )}
            </section>
          </div>
        )}
        {g.end && !help && !confirm && (
          <section className={'result ' + (won ? '' : 'lost')} role="status">
            <small>세종로　/　작전 종료　 {stamp}</small>
            <h2>{won ? '방패선을 되찾았습니다' : '방패선이 무너졌습니다'}</h2>
            <p>
              {won
                ? '횡단보도 양 끝까지 방패를 연결했습니다.'
                : g.front.breach
                  ? '밀집한 행렬이 후방까지 이어졌습니다.'
                  : '후방 통과 인원이 한도에 도달했습니다.'}
              <br />
              후방 통과 {g.passed}명 · 인계 {g.rear.handedOver}명
            </p>
            <Restarts />
          </section>
        )}
      </main>
      <footer>
        <nav aria-label="소대 편성">
          {g.squads.map(({ members, id }) => {
            const energy = members.reduce((v, m) => v + m.stamina, 0) / 12
            const contact = members.filter((m) => m.contact).length
            const guards = members.filter(m => m.guarding).length
            const detached = members.filter(m => m.duty).length
            const blocking = members.filter(m => m.block).length
            return (
              <button
                key={id}
                className={'squad ' + (parts[id] ? 'chosen' : '')}
                aria-pressed={parts[id] === members.length ? true : parts[id] ? 'mixed' : false}
                aria-keyshortcuts={String(id + 1)}
                disabled={!!g.end}
                onClick={(e) => action(() => ui.choose(id, e.shiftKey))}
                onDoubleClick={() => action(() => ui.focus())}
                aria-label={id + 1 + '분대'}
              >
                <kbd>{id + 1}</kbd>
                {portraits[id] && <img alt="" src={portraits[id]} />}
                <div>
                  <strong>{id + 1}분대</strong>
                  <span>
                    {detached ? (duty?.phase === 'return' ? '복귀 ' : '차출 ') + detached + '명'
                      : members.some((m) => m.charge) ? '돌진' : members.some((m) => m.push) ? '밀기'
                      : blocking ? (members.some(holding) ? '차단 ' : '접근 ') + blocking + '명' : guards ? '경계 ' + guards + '명'
                      : contact ? '접촉 ' + contact + '명' : members.some((m) => m.moving) ? '이동 중' : '대기'}
                  </span>
                  <i title="체력">
                    <b
                      style={{ width: energy + '%', background: energy < 35 ? 'var(--orange)' : undefined }}
                    />
                  </i>
                </div>
              </button>
            )
          })}
          <button
            className={'whole ' + (count === 36 ? 'chosen' : '')}
            aria-pressed={count === 36}
            aria-keyshortcuts="4"
            disabled={!!g.end}
            onClick={() => action(() => ui.choose(3))}
          >
            <kbd>4</kbd>소대 전체
          </button>
        </nav>
        <div className={'selection' + (reply?.urgent ? ' urgent' : '')}>
          {reply?.file === 'dispatch' && <div className="dispatch"><Icon name="radio" /></div>}
          {person && (
            <button
              className={'radio-call' + (reply ? ' speaking' : '')}
              aria-label={person.rank + ' ' + person.name + ' 다시 호출'}
              title={('leader' in person ? '분대장 · ' : '') + '초상화를 눌러 다시 호출하세요'}
              disabled={!!g.end || help || confirm || !!reply?.urgent || !ui.ids.includes(speaker)}
              onClick={() => action(() => ui.radio.call(g, [speaker], 'single'))}
            >
              <Portrait officer={officer} sound={sound} urgent={!!reply?.urgent} />
            </button>
          )}
          <div className="identity">
            <strong>
              {person ? (
                <>
                  <i className={'rank' + ('leader' in person ? ' chief' : '')} aria-hidden="true">
                    {Array.from(
                      { length: ranks.indexOf(person.rank) + 1 },
                      (_, i) => (
                        <b key={i} />
                      )
                    )}
                  </i>
                  {person.rank} {person.name}
                </>
              ) : (
                reply?.file === 'dispatch' ? '현장 무전' : '대원 선택'
              )}
              {reply?.urgent && person && <em>긴급</em>}
            </strong>
            <div className="composition" title={summary} role="status">
              {count ? count + '명 선택' : '좌클릭 또는 드래그'}
              {busy > 0 && <em> · 차출 {busy}명</em>}
              {queued > 0 && <em> · {queued}명 예약</em>}
              {summary && <span> · {detail}</span>}
            </div>
            <div className={'caption' + (reply ? ' on' : '')} aria-live="polite">
              {reply?.text ??
                (officer &&
                  (officer.duty ? '인계 임무 중'
                    : officer.block ? (holding(officer) ? '후방 차단 중' : '후방 접근 중')
                    : officer.guarding ? '후방 경계 중'
                    : officer.stamina < 35
                    ? '교대 필요'
                    : officer.contact
                      ? '접촉 중'
                      : officer.moving
                        ? '이동 중'
                        : '대기 중'))}
            </div>
          </div>
        </div>
        <div className="orders" role="group" aria-label="전장 명령">
          <button
            className={'skill charge ' + (charging ? 'active' : canRun ? 'available' : '')}
            title="대기 대원이 전진해 첫 접촉에 밀어냅니다 (Q)"
            aria-label="방패 돌진"
            aria-keyshortcuts="Q"
            disabled={busy === count || !!g.end || help || confirm}
            onClick={() => action(() => ui.charge())}
          >
            <span><Icon name="charge" /><kbd>Q</kbd></span>
            {runLabel}
          </button>
          <button
            className={'skill push ' + (pushing || supported ? 'active' : canPush ? 'available' : '')}
            title="교전 중인 앞줄 또는 바로 뒤에서 받치는 대원으로 밀기 (F)"
            aria-label="밀기"
            aria-keyshortcuts="F"
            disabled={busy === count || !!g.end || help || confirm}
            onClick={() => action(() => ui.push())}
          >
            <span><Icon name="push" /><kbd>F</kbd></span>
            {pushLabel}
          </button>
          <button
            className={'skill water ' + (ui.aiming || water.shot ? 'active' : water.readyAt <= g.tick ? 'available' : '')}
            title="차도를 클릭해 잠시 인파를 물러나게 합니다 (E)"
            aria-label={'살수차 ' + water.left + '회'}
            aria-keyshortcuts="E"
            aria-pressed={ui.aiming}
            disabled={!!g.end || help || confirm || !water.left}
            onClick={() => action(() => ui.aimWater())}
          >
            <span><Icon name="water" /><b>×{water.left}</b><kbd>E</kbd></span>
            {waterLabel}
          </button>
          <button
            className={'skill guard ' + (watching ? 'active' : available ? 'available' : '')}
            title="선택한 예비대가 가까운 돌파 지점을 자동으로 막습니다 (R)"
            aria-label="후방 경계"
            aria-keyshortcuts="R"
            aria-pressed={watching}
            disabled={busy === count || !!g.end || help || confirm}
            onClick={() => action(() => ui.guard())}
          >
            <span><Icon name="guard" /><kbd>R</kbd></span>
            {watching ? '경계 해제' : '후방 경계'}
          </button>
          <button className="stop" disabled={!count || !!g.end || help || confirm} title="선택 대원 정지" onClick={() => action(() => ui.stop())}>
            <Icon name="stop" />
            정지 <kbd>S</kbd>
          </button>
          <button
            className="primary"
            disabled={!!g.end || help || confirm}
            onClick={() => action(() => ui.togglePlay())}
          >
            <Icon name={g.paused ? 'play' : 'pause'} />
            {ui.ready ? '지휘 시작' : paused ? '재개' : '전술 정지'}
            <kbd>{ui.ready ? 'Enter' : 'Space'}</kbd>
          </button>
        </div>
      </footer>
    </>
  )
}
function bind(canvas: HTMLCanvasElement) {
  const pos = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (ui.game.end) return
    if (help || confirm) {
      help = false
      confirm = false
      update()
      return
    }
    if (ui.drag) {
      ui.clear()
      return
    }
    e.preventDefault()
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    ui.append = e.shiftKey
    ui.begin(e.button, pos(e))
    if (!ui.drag) update()
  }
  canvas.onpointermove = (e) => ui.move(pos(e))
  canvas.onpointercancel = () => ui.clear()
  canvas.onpointerleave = () => {
    if (!ui.drag) ui.cursor = { x: -500, y: -500 }
  }
  canvas.onpointerup = (e) => {
    if (!ui.drag || ui.drag.button !== e.button) return
    action(() => {
      if (ui.release(pos(e), e.shiftKey) && !ui.game.paused) sound.play('gear', 0.13)
    })
  }
  canvas.ondblclick = (e) => {
    const id = ui.pick(pos(e))
    if (id !== -1 && !ui.game.end) action(() => ui.selectPeers(id))
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    if (!ui.drag)
      ui.camera.zoomAt(pos(e), ui.camera.zoom * Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.002))
    update()
  }
  const selectSquad = squadKeys(ui, canvas)
  const keydown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing) return
    if (ui.game.end && !help && !confirm) {
      if (e.code === 'Enter' && !e.repeat) {
        e.preventDefault()
        restart(false)
      }
      if (e.code === 'KeyM' && !e.repeat) action(toggleSound)
      return
    }
    if (e.target instanceof HTMLButtonElement && e.code === 'Enter') return
    if (e.altKey) return
    if (e.key === 'Shift') {
      ui.append = true
      return
    }
    if (e.metaKey || e.ctrlKey) {
      if (e.code === 'KeyA' && !help && !confirm) {
        e.preventDefault()
        action(() => ui.choose(3))
      }
      return
    }
    if (e.code === 'Space') e.preventDefault()
    if (e.repeat) return
    if (!help && !confirm && selectSquad(e)) return refresh()
    action(() => {
      if (e.code === 'Escape') {
        if (help || confirm) {
          help = false
          confirm = false
          return
        }
        if (ui.cancelPending()) return
        if (!ui.drag) {
          ui.ids = []
          ui.radio.clear()
        }
        ui.clear()
        return
      }
      if (e.code === 'Slash') {
        showHelp()
        return
      }
      if (e.code === 'KeyM') {
        toggleSound()
        return
      }
      if (help || confirm) return
      if (e.code === 'Space') ui.pause()
      if (e.code === 'KeyV') ui.showFlow = !ui.showFlow
      if (e.code === 'KeyQ') ui.charge()
      if (e.code === 'KeyE') ui.aimWater()
      if (e.code === 'KeyF') ui.push()
      if (e.code === 'KeyR') ui.guard()
      if (e.code === 'KeyS' || e.code === 'Backspace') ui.stop()
      if (e.code === 'Digit0' || e.code === 'Home') ui.camera.reset()
      if (e.code === 'Enter' && ui.ready) ui.togglePlay()
      if (e.code === 'ArrowLeft') ui.camera.pan(90, 0)
      if (e.code === 'ArrowRight') ui.camera.pan(-90, 0)
      if (e.code === 'ArrowUp') ui.camera.pan(0, 90)
      if (e.code === 'ArrowDown') ui.camera.pan(0, -90)
    })
  }
  window.addEventListener('keydown', keydown, { capture: true })
  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key === 'Shift') ui.append = false
    },
    { capture: true }
  )
  window.onblur = () => {
    ui.clear()
    ui.append = false
  }
  document.onvisibilitychange = () => {
    if (document.hidden && !ui.ready) ui.game.paused = true
    refresh()
  }
}

async function start() {
  await sprites.load(Object.keys(files).filter((k) => k.includes('-')))
  sprites.makeWardrobe()
  flushSync(update)
  const canvas = document.querySelector<HTMLCanvasElement>('#field')!
  field = new Field(canvas, ui, sprites)
  portraits.push(...ui.game.squads.map((s) => field.portrait(s.id)))
  bind(canvas)
  new ResizeObserver(() => field.resize()).observe(canvas)
  update()
  let last = performance.now(),
    acc = 0,
    hud = 0,
    seconds = 0
  function frame(now: number) {
    const delta = Math.min(150, Math.max(0, now - last))
    last = now
    const running = !ui.game.end && !ui.game.paused && !help && !confirm
    if (running) {
      acc += delta * speed

      while (acc >= 1000 / hz) {
        tick(ui.game)
        if (ui.game.officers.some((m) => m.charge === ui.game.tick)) sound.play('gear', 0.22)
        if (ui.game.officers.some((m) => m.push?.hit === ui.game.tick)) sound.impact(0.44)
        if (ui.game.rear.shove?.start === ui.game.tick) sound.impact(0.38)
        acc -= 1000 / hz
      }
      if (ui.game.end) {
        ui.clear()
        ui.camera.reset()
        refresh()
      }
    }
    if (running || ui.ready) seconds += delta * 0.001 * speed
    if (now - hud >= 145) {
      refresh()
      hud = now
    }
    field.draw(now, seconds, running && !ui.game.end ? (acc * hz) / 1000 : 1)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
void start().catch(() => {
  root.render(<p>현장 자료를 불러올 수 없습니다. 페이지를 새로고침하세요.</p>)
})
