import { expect, test } from 'bun:test'
import { Session } from './session'
import { create, tick } from './sim'
import { Radio, representative, roster } from './radio'
import { clips } from './voice-clips'
import { page } from './build'
import { mouthShape } from './sound'
import { detain } from './custody'
import { guard } from './rear'
import { dispatchCall } from '../drill-radio'

test('lip frames follow the voice signal and return to rest outside the take', () => {
  const samples = new Float32Array(4800)
  samples.fill(0.07, 1200, 2400)
  samples.fill(-0.32, 2400, 3600)
  expect(mouthShape(samples, 0)).toBe(0)
  expect(mouthShape(samples, 1200)).toBe(1)
  expect(mouthShape(samples, 2400)).toBe(3)
  expect(mouthShape(samples, 4800)).toBe(0)
})

test('an order or a pause cancels banter, without replaying it on resume', () => {
  const ui = new Session()
  for (const time of [0, 2000, 4000]) ui.radio.call(ui.game, [6], 'single', time)
  expect(ui.radio.active?.key).toBe('third3')
  ui.pause()
  expect(ui.radio.active).toBeNull()
  ui.togglePlay()
  expect(ui.radio.active).toBeNull()
  ui.radio.call(ui.game, [6], 'single', 5000)
  expect(ui.radio.active?.key).toBe('name6')
  ui.radio.call(ui.game, [6], 'move', 5100)
  expect(ui.radio.active?.key).toBe('move3')
})

test('squad leaders wear the senior rank and still speak for a mixed selection', () => {
  for (const leader of [11, 23, 35] as const) {
    expect(roster[leader].rank).toBe('수경')
    expect(clips[`name${leader}` as const][0]).toContain('수경 ' + roster[leader].name)
    expect(representative([leader - 1, leader])).toBe(leader)
  }
  expect(clips.quip1[0]).toContain('시정하겠습니다')
})

test('each playable officer has a matching spoken name and an individual fifth reply', () => {
  expect(roster).toHaveLength(create().officers.length)
  expect(new Set(roster.map((o) => o.name)).size).toBe(36)
  const g = create()
  for (const [id, officer] of roster.entries()) {
    const radio = new Radio()
    radio.call(g, [id], 'single', 0)
    expect(radio.active?.id).toBe(id)
    expect(radio.active?.text).toContain(officer.name)
    if (officer.rank === '이경' || officer.rank === '일경')
      expect(radio.active?.text.startsWith('악!')).toBeTrue()
    for (let i = 1; i <= 4; i++) radio.call(g, [id], 'single', i * 3500)
    expect<string | undefined>(radio.active?.key).toBe('quip' + id)
  }
})
test('only distinct single selections advance a joke, and quiet time resets it', () => {
  const r = new Radio(),
    g = create()
  r.call(g, [1], 'single', 0)
  const first = r.active
  r.call(g, [1], 'single', 180)
  expect(r.active).toBe(first)
  r.call(g, [1], 'single', 1650)
  r.call(g, [1], 'single', 3400)
  expect(r.active?.text).toContain('작았습니까')
  r.call(g, [1], 'single', 5600)
  expect(r.active?.key).toBe('crack')
  r.call(g, [1], 'single', 16000)
  expect(r.active?.key).toBe('name1')
  r.call(g, [], 'group', 17400)
  expect(r.active).toBeNull()
  for (let i = 1; i <= 5; i++) r.call(g, [6], 'single', 18000 + i * 3000)
  expect(r.active?.text).toContain('열아홉')
})
test('mixed selections choose one senior. Squads, same-order double click and focus do not trigger jokes', () => {
  expect(representative([5, 6, 1, 0])).toBe(6)
  expect(representative([11, 23, 35])).toBe(representative([35, 23, 11]))
  const s = new Session()
  expect(s.radio.active).toBeNull()
  s.choose(0)
  expect(s.radio.active?.key).toBe('groupA')
  const first = s.radio.active
  s.choose(0)
  s.focus()
  expect(s.radio.active).toBe(first)
  s.choose(3)
  expect(s.radio.active?.key).toBe('all')
  s.selectPeers(1)
  expect(s.radio.active?.key).toBe('groupA')
  expect(s.game.paused).toBeTrue()
})
test('only confirmed inputs speak, with separate move, retreat, formation and stop replies', () => {
  const s = new Session()
  const here = s.camera.screen(s.game.officers[1])
  s.begin(0, here)
  s.release(here, false)
  expect(s.radio.active?.key).toBe('name1')
  s.begin(2, { x: 0, y: 0 })
  expect(s.release({ x: 0, y: 0 }, false)).toBeFalse()
  expect(s.radio.active?.key).toBe('name1')
  const center = s.camera.screen({ x: 55, y: 33 })
  s.begin(2, center)
  expect(s.release(center, false)).toBeTrue()
  expect(s.radio.active?.key).toBe('move0')
  const back = s.camera.screen({ x: 53, y: 18 })
  s.begin(2, back)
  expect(s.release(back, false)).toBeTrue()
  expect(s.radio.active?.key).toBe('back0')
  s.begin(2, center)
  s.release(s.camera.screen({ x: 65, y: 33 }), false)
  expect(s.radio.active?.key).toBe('line0')
  s.stop()
  expect(s.radio.active?.key).toBe('stop0')
})
test('fatigue and actual contact preempt jokes, and distress gets one nearby answer', () => {
  const r = new Radio(),
    g = create()
  g.officers[1].stamina = 21
  r.call(g, [1], 'single', 0)
  expect(r.active?.key).toBe('tired0')
  g.officers[1].contact = 4
  g.officers[1].load = 1.65
  r.watch(g, 1500)
  expect(r.active?.key).toBe('clash0')
  r.call(g, [6], 'single', 1650)
  expect(r.active?.key).toBe('clash0')
  r.watch(g, r.active!.until + 100)
  expect(r.active?.key).toBe('rescue')
  expect(r.active?.id).toBe(6)
  r.watch(g, r.active!.until + 100)
  expect(r.active).toBeNull()
  r.watch(g, 26000)
  expect(r.active).toBeNull()
})
test('no remote rescue call when separated, no chatter on pause, retry or end', () => {
  const r = new Radio(),
    g = create()
  g.officers[1].contact = 5
  g.officers[1].load = 1.5
  g.officers[6].y = 10
  g.paused = true
  r.watch(g, 2000)
  expect(r.active).toBeNull()
  g.paused = false
  r.watch(g, 2100)
  expect(r.active?.key).toBe('clash0')
  r.watch(g, r.active!.until + 100)
  expect(r.active?.key).not.toBe('rescue')
  g.end = 'breach'
  r.call(g, [2], 'single', 9000)
  expect(r.active).toBeNull()
})
test('the default first surge can reach both officers after another squad has reported', () => {
  const g = create(1),
    r = new Radio()
  const lines: string[] = []
  for (let i = 0; i < 240; i++) {
    tick(g)
    if (i % 3) continue
    const before = r.active
    r.watch(g, i * 50)
    if (r.active && r.active !== before) lines.push(r.active.key)
  }
  expect(lines.slice(-2)).toEqual(['clash0', 'rescue'])
  expect(lines.filter((k) => k === 'rescue')).toHaveLength(1)
})
test('reserves stay professional while the front is under heavy pressure', () => {
  const g = create(),
    r = new Radio()
  g.officers[2].load = 1.6
  for (let i = 0; i < 5; i++) r.call(g, [24], 'single', i * 1900)
  expect(r.active?.key).toBe('group0')
})
test('new contact cuts a senior’s joke short even without a recruit warning', () => {
  const g = create(),
    r = new Radio()
  for (let i = 0; i < 5; i++) r.call(g, [6], 'single', i * 2000)
  expect(r.active?.key).toBe('quip6')
  g.officers[6].contact = 3
  r.watch(g, 8200)
  expect(r.active?.key).toBe('clash3')
  r.call(g, [6], 'line', 10900)
  expect(r.active?.text).not.toContain('또 여기네')
})
test('standalone game carries the complete, ordered voice bank and animated radio portrait', async () => {
  const html = await page()
  const media = JSON.parse(html.match(/id="media">([^<]+)</)![1])
  expect(media.replies).toStartWith('data:audio/mpeg;base64,')
  expect(media.dispatch).toStartWith('data:audio/mpeg;base64,')
  expect(html.includes('radio-portrait')).toBeTrue()
  let tail = 0
  for (const [text, start, end] of Object.values(clips)) {
    expect(text.length).toBeGreaterThan(1)
    expect(start).toBeGreaterThanOrEqual(tail)
    expect(end - start).toBeGreaterThan(180)
    tail = end
  }
  expect(tail).toBeGreaterThan(80000)
})

test('field dispatch reports actual separation and handover once, never a pending order or an officer identity', () => {
  const g = create()
  const radio = new Radio()
  guard(g, [29, 35])
  while (g.tick < 150 && !g.rear.shove) tick(g)
  g.paused = true
  expect(detain(g, [], g.rear.shove!.actor)).toBe('')
  radio.watch(g, 0)
  expect(radio.active).toBeNull()
  g.paused = false
  const heard: string[] = []
  for (let t = 0; t < 180; t++) {
    tick(g)
    const previous = radio.active
    radio.watch(g, 50 * t)
    const reply = radio.active
    if (!reply || previous === reply || reply.id !== -1) continue
    const code = g.rear.detail?.phase === 'escort' ? 'intervene' : 'handover'
    const recording = dispatchCall({ code, tick: g.tick, message: '' })!.clip
    expect(reply.text).toBe(recording.words)
    expect(reply.file).toBe('dispatch')
    expect(reply.start).toBeCloseTo(recording.start)
    expect(reply.length).toBeCloseTo(recording.length)
    heard.push(reply.key)
  }
  expect(heard).toEqual(['intervene', 'handover'])
})

test('double speed lets the separation clip finish before the handover report, even after return', () => {
  const g = create()
  const radio = new Radio()
  guard(g, [29, 35])
  while (!g.rear.shove && g.tick < 160) tick(g)
  expect(detain(g, [], g.rear.shove!.actor)).toBe('')
  let nextFree = 0
  const heard: string[] = []
  for (let i = 0; i < 270; i++) {
    tick(g)
    const now = i * 25
    const previous = radio.active
    radio.watch(g, now)
    const reply = radio.active
    if (!reply || reply === previous || reply.file !== 'dispatch') continue
    expect(now).toBeGreaterThanOrEqual(nextFree)
    nextFree = reply.until
    heard.push(reply.key)
  }
  expect(heard).toEqual(['intervene', 'handover'])
  expect(g.rear.handedOver).toBe(1)
})
