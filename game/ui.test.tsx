import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import * as Effect from 'effect/Effect'
import { Sound } from './sound'
import { Campaign } from './campaign'
import { App } from './App'
import { CommandBar } from './components/CommandBar'
import { Sites } from './components/Battlefield'
import { createSession, issue, play, update } from './controller'
import { operationReport } from './hud'
import { Results } from './components/Results'
import * as Diagnostics from 'effect/FiberDiagnostics'
import type { Pictures, Scene } from './scene'
import { filmView, Film } from './film'

function render(c: Campaign) {
  return renderToStaticMarkup(<App client={c} />)
}

test('player-facing explanations use polite Korean while the mission order stays in command form', () => {
  const c = new Campaign({})
  expect(render(c)).toContain('무전이 끊겼습니다.')
  expect(render(c)).toContain('고립된 4명을 서측으로 호송하라.')
  c.open('sources')
  const sources = render(c).split('id="sources"')[1].split('</section>')[0]
  expect(sources).toContain('재구성했습니다.')
  expect(sources).not.toMatch(/(?:이야|했어)\./)
  c.open('guide')
  const guide = render(c).split('id="guide"')[1].split('</section>')[0]
  expect(guide).toContain('호송하세요.')
  expect(guide).not.toMatch(/(?:하라|눌러라|한다|있다|없다)\./)
})

test('the title and settings render without opening media, a canvas context or a new game loop', () => {
  const c = new Campaign({})
  expect(render(c)).toContain('바로 지휘')
  c.open('settings')
  c.configure('speech', false)
  const settings = render(c)
  expect(settings).toContain('내레이션과 무전')
  expect(settings).not.toMatch(/id="speech"[^>]*checked/)
  expect(settings).toMatch(/id="sound"[^>]*checked/)
  c.close()
  expect(render(c)).not.toContain('내레이션과 무전')
})
test('campaign captions, the pause toggle and the closing record agree with the film clock', () => {
  const intro = filmView('opening', 5.6, false)
  expect(intro.words).toContain('청계광장')
  expect(intro.date).toContain('05. 02')
  expect(filmView('brief', 25, true).words).toContain('중앙이 뚫렸습니다')
  expect(filmView('brief', 25, true).paused).toBe(true)
  expect(filmView('end', 5, false).part).toBe('paper')
  expect(filmView('end', 23, false).part).toBe('record')
})
test('the paper and after-action report retain the first incident and omit departure counts before the turn', () => {
  const c = createSession(false)
  for (let squad = 0; squad < 4; squad++) issue(c, { kind: 'rest', squad })
  play(c)
  update(c, 60000)
  const report = operationReport(c.game)
  const html = renderToStaticMarkup(<Results report={report} client={new Campaign({})} />)
  expect(html).toContain('세종로 세 구역 통제 중단')
  expect(html).toContain('작전 조기 종료')
  expect(html).toContain('첫 보고')
  expect(html).toContain('20:54:04')
  expect(html).not.toContain('귀가 완료')
  expect(html).toContain('재도전')
})

test('a queued order, the selected squad and its destinations agree in the tactical UI', () => {
  const client = new Campaign({})
  const { battle } = client
  battle.deploy(1)
  battle.toggle()
  battle.pick(0)
  battle.deploy(2)
  const html = renderToStaticMarkup(<CommandBar client={client} />)
  expect(html).toMatch(/id="team0"[^>]*aria-pressed="true"/)
  expect(html).toContain('C 지원 예약')
  expect(html).toContain('재개')
  expect(html).not.toMatch(/id="undo"[^>]*disabled/)
  const sites = renderToStaticMarkup(<Sites battle={battle} />)
  expect(sites).toContain('1소대 → 동측 출구 지원')
  expect(sites).toContain('1소대 → 중앙 횡단보도 지원')
})

test('switching between menus resumes a running battle only, and retains preferences after closing', () => {
  const c = new Campaign({})
  c.shell.publish({ ...c.shell.snapshot(), status: 'ready', screen: 'tactical' })
  c.battle.deploy(1)
  c.open('menu')
  expect(c.battle.hud.snapshot().phase).toBe('pause')
  c.open('settings')
  c.configure('auto', false)
  c.configure('flow', false)
  c.close()
  expect(c.battle.hud.snapshot().phase).toBe('run')
  expect(c.battle.session.auto).toBe(false)
  expect(c.battle.hud.snapshot().flow).toBe(false)
  c.toggle()
  c.open('roster')
  expect(render(c)).toContain('소대당 54명')
  c.close()
  expect(c.battle.hud.snapshot().phase).toBe('pause')
})

test('opening a menu during an auto-stop does not advance time or discard orders', () => {
  const c = new Campaign({})
  c.shell.publish({ ...c.shell.snapshot(), status: 'ready', screen: 'tactical' })
  c.battle.deploy(1)
  c.battle.tick(32000, performance.now() + 32000)
  c.battle.deploy(0)
  const stopped = c.battle.hud.snapshot()
  c.open('guide')
  c.close()
  c.battle.tick(1000, performance.now() + 33000)
  expect(c.battle.hud.snapshot()).toBe(stopped)
  expect(stopped.state).toBe('자동 정지')
  expect(stopped.canUndo).toBe(true)
})

test('a new launch requested during reset supersedes the pending opening scene', () => {
  const c = new Campaign({})
  c.film = { start() {} } as unknown as Film
  c.shell.publish({ ...c.shell.snapshot(), status: 'ready' })
  c.configure('speech', false)
  c.battle.pick(0)
  const stop = c.battle.hud.subscribe(() => {
    stop()
    c.start(false)
  })
  const shown: string[] = []
  c.shell.subscribe(() => shown.push(c.shell.snapshot().screen))
  c.start(true)
  expect(shown).toEqual(['tactical'])
})

test('quick play interrupts a waiting opener even if a second start is already loading', () => {
  const c = new Campaign({})
  const sound = new Sound({})
  let cancelled = 0
  sound.prepare = names =>
    names.includes('archive')
      ? Effect.never.pipe(
          Effect.onInterrupt(() =>
            Effect.sync(() => {
              cancelled++
            })
          )
        )
      : Effect.void
  Object.assign(c, { sound })
  c.film = { start() {} } as unknown as Film
  c.shell.publish({ ...c.shell.snapshot(), status: 'ready' })
  c.start(true)
  expect(c.shell.snapshot().status).toBe('voice')
  c.start(true)
  expect(cancelled).toBe(1)
  c.start(false)
  expect(cancelled).toBe(2)
  expect(c.shell.snapshot()).toMatchObject({ screen: 'tactical', status: 'ready' })
  c.front()
})

test('a film view callback can enter tactical play without a stale opening or late sound', () => {
  const campaign = new Campaign({})
  const sound = new Sound({})
  Object.assign(campaign, { sound })
  const film = new Film(
    { briefing() {} } as unknown as Scene,
    sound,
    {} as Pictures,
    { getContext: () => ({}), clientWidth: 0 } as unknown as HTMLCanvasElement
  )
  campaign.film = film
  film.start('brief', campaign.battle.session.game)
  campaign.shell.publish({ ...campaign.shell.snapshot(), status: 'ready' })
  campaign.configure('speech', false)
  const log: string[] = []
  sound.say = key => log.push('say ' + key)
  sound.effect = key => log.push(key)
  const off = film.view.subscribe(() => {
    off()
    campaign.start(false)
    log.push('entered')
  })
  campaign.start(true)
  expect(campaign.shell.snapshot().screen).toBe('tactical')
  expect(log.at(-1)).toBe('entered')
  campaign.front()
})

test('a start requested from a browser callback stays under the campaign supervisor', async () => {
  const monitor = Diagnostics.makeUnsafe()
  const campaign = Effect.runSync(
    Effect.withSupervisor(
      Effect.sync(() => new Campaign({})),
      monitor
    )
  )
  const sound = new Sound({})
  sound.prepare = names => (names.includes('archive') ? Effect.never : Effect.void)
  Object.assign(campaign, { sound })
  campaign.film = { start() {} } as unknown as Film
  campaign.shell.publish({ ...campaign.shell.snapshot(), status: 'ready' })
  try {
    campaign.start(true)
    expect(Diagnostics.snapshotUnsafe(monitor).length).toBeGreaterThan(0)
  } finally {
    campaign.front()
  }
  await Effect.runPromise(Effect.yieldNow)
  expect(Diagnostics.snapshotUnsafe(monitor)).toHaveLength(0)
})

test('starting from a HUD update cancels the briefing before it can play', () => {
  const c = new Campaign({})
  let briefings = 0
  c.film = {
    start() {
      briefings++
    }
  } as unknown as Film
  c.shell.publish({ ...c.shell.snapshot(), status: 'ready' })
  c.start(false)
  c.battle.chooseBus()
  const off = c.battle.hud.subscribe(() => {
    off()
    c.start(false)
  })
  c.repeat()
  expect(c.shell.snapshot().screen).toBe('tactical')
  expect(briefings).toBe(0)
  c.front()
})
