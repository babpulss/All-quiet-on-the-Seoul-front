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

test('the four drills are directly reachable and do not send new players to the hold mission', () => {
  const c = client()
  const html = render(c)
  expect(html).toContain('지휘 훈련')
  expect(html).toContain('뒤처진 세 명')
  expect(html).toContain('현장의 기록')
  expect(html).not.toContain('캠페인 시작')
})
test('title to first command and escort gives a live objective in place of the handover clock', () => {
  const c = client()
  c.train(0)
  const before = render(c)
  expect(before).toContain('고립')
  expect(before).not.toContain('21시까지')
  expect(before).not.toContain('브리핑 다시 보기')
  expect(before).not.toContain('증원 요청</button>')
  c.battle.deploy(1)
  c.battle.tick(21000, performance.now())
  const action = render(c)
  expect(action).toContain('서측 호송')
  c.battle.escort(0)
  c.battle.pick(0)
  c.battle.deploy(0)
  c.battle.tick(120000, performance.now())
  expect(c.battle.session.game.end).toBe('rescued')
  c['draw'](performance.now(), null!, { battle() {} } as unknown as Scene)
  expect(render(c)).toContain('다음 훈련')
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
  c.front()
})
