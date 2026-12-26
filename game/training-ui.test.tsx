import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { App } from './App'
import { Campaign } from './campaign'
import type { Film } from './film'
import type { Scene } from './scene'

function client() {
  const c = new Campaign({})
  c.film = { start() {} } as unknown as Film
  c.shell.publish({ ...c.shell.snapshot(), status: 'ready' })
  return c
}
function render(c: Campaign) {
  return renderToStaticMarkup(<App client={c} />)
}

test('the operation and the archive can both open via briefing or direct play, with retry preserving the mode', () => {
  const c = client()
  c.configure('speech', false)
  for (const mode of ['operation', 'archive'] as const) {
    c.selectMode(mode)
    expect(render(c)).toContain('도입·브리핑부터')
    c.launch(true)
    expect(c.shell.snapshot().screen).toBe('opening')
    c.next()
    expect(c.shell.snapshot().screen).toBe('brief')
    c.next()
    expect(c.shell.snapshot().screen).toBe('tactical')
    expect(!!c.battle.session.game.training?.operation).toBe(mode === 'operation')
    c.retry()
    expect(!!c.battle.session.game.training?.operation).toBe(mode === 'operation')
    c.front()
    c.launch()
    expect(c.shell.snapshot().screen).toBe('tactical')
    expect(render(c)).toContain('06:10')
    c.front()
  }
})
test('guidance survives restarts, with protection always discoverable and dismissal still visible', () => {
  const c = client()
  c.configure('guidance', false)
  for (const id of [0, 1, 2, 3] as const) {
    c.train(id)
    const view = render(c)
    expect(view).toContain('id="protect"')
    expect(view).not.toContain('class="guidance"')
    if (id === 1) expect(view).toContain('서측 호송로 단절')
    expect(view).not.toContain('data-prompt="true"')
    expect(c.battle.hud.snapshot().drill?.target).toBe('')
    if (id === 3) {
      c.battle.reinforce()
      expect(c.battle.hud.snapshot().drill?.hint).toContain('경질')
    }
    c.front()
  }
})
test('the four drills are directly reachable and do not send new players to the hold mission', () => {
  const c = client()
  const html = render(c)
  expect(html).toContain('지휘 훈련')
  expect(html).toContain('뒤처진 세 명')
  expect(html).toContain('현장의 기록')
  expect(html).not.toContain('캠페인 시작')
})
test('the simulated photograph in the first briefing is visibly credited as AI', () => {
  const c = client()
  c.selectLesson(0)
  expect(render(c)).toContain('AI 재구성')
  c.selectLesson(2)
  expect(render(c)).toContain('화면 재구성')
})
test('title to first command and escort gives a live objective in place of the handover clock', () => {
  const c = client()
  c.train(0)
  const before = render(c)
  expect(before).toContain('고립')
  expect(before).not.toContain('21시까지')
  expect(before).not.toContain('브리핑 다시 보기')
  expect(before).not.toContain('증원 요청</button>')
  c['keyboard']({ code: 'KeyG', preventDefault() {} } as KeyboardEvent)
  c.battle.tick(40000, performance.now())
  const action = render(c)
  expect(action).toContain('서측 호송')
  c.battle.escort(0)
  c.battle.pick(0)
  c.battle.deploy(0)
  c.battle.tick(120000, performance.now())
  expect(c.battle.session.game.end).toBe('rescued')
  c['draw'](performance.now(), null!, { battle() {} } as unknown as Scene)
  expect(render(c)).toContain('다음 훈련')
  const first = c.battle.session.game.training!
  expect(first.stats.exposed).toBeGreaterThan(0)
  expect(first.stats.minOrg).toBeLessThan(60)
  c.retry()
  c.battle.protect()
  c.battle.tick(40000, performance.now())
  c.battle.escort(0)
  c.battle.pick(0)
  c.battle.deploy(0)
  c.battle.tick(120000, performance.now())
  c['draw'](performance.now(), null!, { battle() {} } as unknown as Scene)
  expect(render(c)).toContain('직전 대비')
  expect(render(c)).toContain('최저 조직력')
  expect(render(c)).toContain('노출 0.0초')
  c.front()
})
test('restart and lesson change discard old orders, confirmation, selection and evidence', () => {
  const c = client()
  c.train(3)
  const fourth = render(c)
  expect(fourth).not.toContain('id="record"')
  expect(fourth).toContain('구조 여부 미확인')
  c.battle.reinforce()
  expect(render(c)).toContain('경질')
  c.battle.reinforce()
  c['draw'](performance.now(), null!, { battle() {} } as unknown as Scene)
  expect(render(c)).toContain('지휘관 경질')
  c.retry()
  expect(c.battle.session.game.training?.confirm).toBeNull()
  expect(c.battle.session.phase).toBe('plan')
  c.train(2)
  c.battle.reinforce()
  c.battle.halt()
  c.battle.pick(0, true)
  c.battle.deploy(2)
  c.train(0)
  expect(c.battle.session.queue.size).toBe(0)
  expect(c.battle.focus.group).toBeUndefined()
  expect(c.battle.session.game.training?.attention).toBe(0)
  expect(c.battle.messages.snapshot().radio).not.toContain('증원')
  c.front()
})
test('only the reporting drill asks for evidence after dismissal', () => {
  const c = client()
  c.train(2)
  c.battle.reinforce()
  c.battle.tick(5000, performance.now())
  c.battle.pick(2)
  c.battle.reinforce()
  c.battle.tick(11000, performance.now())
  c.battle.pick(3)
  c.battle.reinforce()
  c.battle.reinforce()
  c['draw'](performance.now(), null!, { battle() {} } as unknown as Scene)
  const text = render(c).split('id="drillResult"')[1]
  expect(text).toContain('지휘관 경질')
  expect(text).not.toContain('채증')
  c.front()
})
test('the field and squad cards agree on who will receive a group order', () => {
  const c = client()
  c.train(0)
  c.battle.pick(0, true)
  expect(render(c)).toContain('4·1소대 → 서측 계단 지원')
  expect(button(render(c), 'protect')).not.toContain('disabled')
  c.front()
})

function button(markup: string, id: string) {
  const element = markup.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>'))?.[0]
  expect(element).toBeDefined()
  return element!
}

test('an already selected reserve gets one direct instruction and no duplicate defense controls', () => {
  const c = client()
  c.train(0)
  const { battle } = c
  const hint = () => battle.hud.snapshot().drill!.hint
  expect(hint()).toContain('우클릭')
  expect(hint()).not.toContain('선택')
  const field = render(c).split('id="theatre"')[1]
  expect(field).not.toContain('id="desk"')
  expect(field).not.toContain('id="orders"')
  expect(field).not.toContain('id="reinforce"')
  expect(field).not.toContain('id="escort2"')
  expect(button(field, 'escort0')).toContain('disabled')
  battle.pick(0)
  expect(hint()).toContain('1소대')
  battle.pick(3)
  battle.deploy(1)
  battle.tick(21000, performance.now())
  expect(button(render(c), 'escort0')).toContain('disabled')
  battle.protect()
  battle.tick(17000, performance.now())
  expect(render(c)).toContain('보호 4/4')
  expect(button(render(c), 'escort0')).not.toContain('disabled')
  expect(hint()).toContain('서측')
  c.front()
})

test('both map shelters follow the scheduled detour, cancellation and actual release', () => {
  const c = client()
  c.train(1)
  const { battle } = c
  expect(button(render(c), 'escort0')).toContain('aria-pressed="true"')
  battle.toggle()
  battle.halt()
  battle.escort(2)
  expect(battle.session.game.training?.exit).toBe(0)
  expect(button(render(c), 'escort2')).toContain('aria-pressed="true"')
  expect(button(render(c), 'undo')).not.toContain('disabled')
  expect(battle.hud.snapshot().drill?.hint).toContain('동측')
  battle.clearOrders()
  expect(button(render(c), 'escort0')).toContain('aria-pressed="true"')
  battle.escort(2)
  battle.toggle()
  expect(battle.session.game.training?.exit).toBe(2)
  c.front()
})

test('the detour hint does not remove the platoon currently protecting the tail', () => {
  const c = client()
  c.train(1)
  const b = c.battle,
    t = b.session.game.training!
  b.pick(0)
  b.protect()
  b.tick(26000, performance.now())
  expect(t.guard?.team).toBe(0)
  expect(t.blocked).toBe(0)
  expect(b.hud.snapshot().drill!.hint).not.toContain('1소대로 A')
  c.front()
})
test('the selected squad gets the reinforcement cost and a live count after departure', () => {
  const c = client()
  c.train(2)
  const { battle } = c
  expect(battle.hud.snapshot().drill?.hint).not.toContain('선택')
  expect(render(c)).toContain('60 → 76')
  battle.pick(0, true)
  expect(button(render(c), 'reinforce')).not.toContain('disabled')
  expect(button(render(c), 'reinforce')).toContain('1소대에 12명 증원')
  battle.reinforce()
  expect(battle.focus.selected).toBe(0)
  expect(battle.focus.group).toBeUndefined()
  battle.tick(3000, performance.now())
  expect(button(render(c), 'reinforce')).toContain('disabled')
  expect(render(c)).toContain('출발 1초 전')
  battle.tick(6000, performance.now())
  expect(render(c)).toMatch(/합류 \d+\/12/)
  c.front()
})

test('only one squad at the cleared crossing can record, and publication needs eight full seconds', () => {
  const c = client()
  c.train(3)
  const { battle } = c
  expect(render(c)).toContain('92 → 100')
  battle.reinforce()
  expect(button(render(c), 'cancelCall')).toBeDefined()
  battle.cancelPointer()
  expect(render(c)).not.toContain('id="cancelCall"')
  expect(button(render(c), 'captureEvidence')).toContain('disabled')
  battle.deploy(1)
  battle.tick(21000, performance.now())
  expect(button(render(c), 'captureEvidence')).not.toContain('disabled')
  battle.pick(0, true)
  expect(button(render(c), 'captureEvidence')).not.toContain('disabled')
  battle.pick(0)
  expect(button(render(c), 'captureEvidence')).toContain('disabled')
  battle.select([3, 0])
  battle.record()
  expect(battle.focus.group).toBeUndefined()
  expect(battle.focus.selected).toBe(3)
  expect(battle.session.game.training!.recorder).toBe(3)
  battle.tick(7900, performance.now())
  expect(button(render(c), 'captureEvidence')).toContain('disabled')
  expect(render(c)).not.toContain('id="publish"')
  battle.tick(100, performance.now())
  battle.halt()
  expect(button(render(c), 'publish')).not.toContain('disabled')
  battle.publish()
  expect(button(render(c), 'publish')).toContain('disabled')
  expect(battle.session.game.training?.attention).toBe(92)
  battle.toggle()
  expect(render(c)).toContain('67 → 83')
  expect(render(c)).not.toContain('id="publish"')
  c.front()
})

test('the briefing previews the selected drill without deploying and Enter launches that drill', () => {
  const c = client()
  const key = (code: string) => c['keyboard']({ code, preventDefault() {} } as KeyboardEvent)
  expect(render(c)).toContain('고립된 4명을 서측으로 호송하라')
  key('ArrowRight')
  expect(render(c)).toContain('남은 3명의 복귀로를 열어라')
  key('ArrowRight')
  expect(c.shell.snapshot().screen).toBe('front')
  expect(render(c)).toContain('지원 분대를 합류시켜 4명을 구하라')
  key('Enter')
  expect(c.battle.session.game.training?.lesson).toBe(2)
  expect(c.battle.session.phase).toBe('plan')
  c.front()
  expect(button(render(c), 'course2')).toContain('aria-pressed="true"')
  c.train(3)
  c.front()
  expect(button(render(c), 'course3')).toContain('aria-pressed="true"')
})

test('the report counts arrivals by actual gate and keeps earlier evacuees separate', () => {
  const c = client()
  c.train(1)
  const b = c.battle,
    g = b.session.game
  b.escort(2)
  b.deploy(1)
  while (g.tick < 1200 && !g.end && !g.training!.people.every(p => p.rescueGate === 2)) b.tick(100, performance.now())
  expect(g.training!.people.every(p => p.rescueGate === 2)).toBe(true)
  expect(g.training?.home).toBe(5)
  expect(g.end).toBeNull()
  expect(render(c)).not.toContain('id="drillResult"')
  b.tick(40000, performance.now())
  expect(g.training?.home).toBe(8)
  c['draw'](performance.now(), null!, { battle() {} } as unknown as Scene)
  const report = render(c).split('id="drillResult"')[1]
  expect(report).toContain('선발 5명')
  expect(report).toContain('동측 3명')
  expect(report).not.toContain('동측 8명')
  c.front()
})

test('04 flags a specific action, previews the cost and reports it apart from the video', () => {
  const c = client()
  c.train(3)
  const b = c.battle,
    g = b.session.game
  b.deploy(1)
  b.tick(21500, performance.now())
  b.record()
  b.tick(8000, performance.now())
  b.publish()
  expect(render(c)).not.toContain('id="intervene"')
  b.escort(0)
  while (g.tick < 620 && !g.end && !g.training?.incident) b.tick(100, performance.now())
  const field = render(c)
  expect(field).toContain('id="intervene"')
  expect(field).toContain('67 → 85')
  b.intervene()
  expect(render(c)).not.toContain('id="intervene"')
  b.tick(120000, performance.now())
  c['draw'](performance.now(), null!, { battle() {} } as unknown as Scene)
  const report = render(c).split('id="drillResult"')[1]
  expect(report).toContain('밀침')
  expect(report).toContain('인계 완료')
  expect(report).toContain('시민 부상')
  c.front()
})

test('dismissal has just one warning in the radio and keeps the cancellation visible', () => {
  const c = client()
  c.train(3)
  c.battle.reinforce()
  const message = render(c).split('aria-label="현장 무전"')[1].split('</aside>')[0]
  expect(message.match(/경질/g)?.length).toBe(1)
  expect(message).toContain('100')
  c.battle.cancelPointer()
  expect(render(c)).not.toContain('id="cancelCall"')
  c.front()
})

test('an arrow key moves focus from the volume button to the new briefing before Enter', () => {
  const c = client()
  let focus = 'mute'
  const ownerDocument = {
    getElementById: (id: string) => ({
      focus: () => {
        focus = id
      }
    })
  }
  const key = (code: string) =>
    c['keyboard']({
      code,
      preventDefault() {},
      target: { closest: () => ({ id: focus, ownerDocument }), ownerDocument }
    } as unknown as KeyboardEvent)
  key('ArrowRight')
  expect(focus).toBe('course1')
  key('Enter')
  expect(c.battle.session.game.training?.lesson).toBe(1)
  c.front()
})
