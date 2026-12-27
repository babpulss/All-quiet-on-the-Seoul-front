import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Sprites } from '../../art/units/sprites'
import { Field } from './field'
import { secured } from './front'
import { squadKeys } from './controls'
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
function HUD() {
  const g = ui.game
  const secs = Math.floor(g.tick / hz)
  const stamp = [Math.floor(secs / 60), secs % 60].map((n) => String(n).padStart(2, '0')).join(':')
  const paused = !ui.ready && g.paused
  const selected = ui.selected()
  const parts = g.squads.map((s) => s.members.filter((m) => selected.includes(m.id)).length)
  const count = selected.length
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
  const near = g.front.danger <= 22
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
          <span>후방 돌파</span>
          <b>
            {g.passed}
            <em> / {limit}</em>
          </b>
        </div>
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
        {!g.end && !confirm && !help && (message || ui.ready || paused) && (
          <div className={'hint ' + (message?.bad ? 'warn' : '')}>
            {message ? (
              message.text
            ) : ui.ready ? (
              <>
                <kbd>1~3</kbd> 분대 선택 <b>·</b> <kbd>4</kbd> 전체 <b>·</b>{' '}
                <kbd>좌드래그</kbd> 묶음 선택 <b>·</b>{' '}
                <kbd>우드래그</kbd> 진형 배치
                <span className="first-order">첫 명령으로 시작</span>
              </>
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
                ? '양 끝까지 연결 완료 · 후방 돌파 ' + g.passed + '명'
                : g.front.breach
                  ? '밀집한 행렬이 후방까지 이어졌습니다.'
                  : g.passed + '명이 후방을 통과했습니다.'}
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
                    {contact ? '접촉 ' + contact + '명' : members.some((m) => m.moving) ? '이동 중' : '대기'}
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
                '대원 선택'
              )}
              {reply?.urgent && <em>긴급</em>}
            </strong>
            <div className="composition" title={summary} role="status">
              {count ? count + '명 선택' : '좌클릭 또는 드래그'}
              {queued > 0 && <em> · {queued}명 예약</em>}
              {summary && <span> · {detail}</span>}
            </div>
            <div className={'caption' + (reply ? ' on' : '')} aria-live="polite">
              {reply?.text ??
                (officer &&
                  (officer.stamina < 35
                    ? '교대 필요'
                    : officer.contact
                      ? '접촉 중'
                      : officer.moving
                        ? '이동 중'
                        : '대기 중'))}
            </div>
          </div>
        </div>
        <div className="orders">
          <button disabled={!count || !!g.end} title="선택 대원 정지" onClick={() => action(() => ui.stop())}>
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
  }
  canvas.onpointermove = (e) => ui.move(pos(e))
  canvas.onpointercancel = () => ui.clear()
  canvas.onpointerleave = () => {
    if (!ui.drag) ui.clear()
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
