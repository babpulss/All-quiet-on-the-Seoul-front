import { expect, test } from 'bun:test'
import { Battle } from './battle'
import { Radio, Sound, voiceForRadio } from './sound'
import { radioText } from './hud'
import { signal } from './world'

const updates = [
  'protect', 'partial', 'covered', 'published', 'interrupted', 'altercation', 'intervene', 'handover',
  'dispersed', 'mediate', 'resolved', 'incidentPressure', 'rescued', 'exposed', 'collapseRisk'
] as const

test('each field update plays its own dispatch clip with matching actor and caption', () => {
  const sound = new Sound({})
  const played: [string, number, number][] = []
  Object.assign(sound, {
    context: { currentTime: 0, close: async () => {} },
    effect: (file: string, _volume: number, from: number, length: number) => played.push([file, from, length])
  })
  let previous = voiceForRadio({ code: 'recorded', tick: 0, drill: true, message: '' })!.clip
  for (const code of updates) {
    const event = { code, tick: 1, drill: true, message: '' }
    const cue = voiceForRadio(event)!
    expect(cue.line).toBe(code)
    expect(cue.actor).toBe(['exposed', 'collapseRisk'].includes(code) ? '지휘관' : '현장')
    expect(radioText(event)).toContain(cue.clip.words)
    expect(cue.clip.start).toBeGreaterThan(previous.start + previous.length)
    expect(cue.clip.length).toBeGreaterThan(0.65)
    previous = cue.clip
    sound.radio(event, true)
    expect(played.at(-1)).toEqual(['dispatch', cue.clip.start, cue.clip.length])
  }
  sound.enableSpeech(false)
  sound.radio({ code: 'covered', tick: 2, drill: true, message: '' }, true)
  expect(played.at(-1)?.[0]).toBe('squelch')
  expect(played.filter(([file]) => file === 'dispatch')).toHaveLength(updates.length)
  sound.dispose()
})

test('an operation leaves time for the commander, even if the previous line uses the drill recording', () => {
  for (const speed of [1, 2]) {
    const channel = new Radio()
    const e = { code: 'published', tick: 2085, message: '', drill: true }
    expect(channel.accept(e, 0, speed, true)).toBe(false)
    expect(channel.accept({ code: 'call', tick: 2100, message: '' }, 1500 / speed, speed)).toBe(true)
    expect(new Radio().accept(e, 0, speed, false)).toBe(true)
  }
})

test('when the channel is busy only the latest incident and evidence reports play, in either mission', () => {
  for (const mission of [3, 'operation'] as const) {
    const sound = new Sound({})
    const battle = new Battle(sound)
    let now = 0
    const heard: string[] = []
    sound.clock = () => now
    sound.radio = (event, announce) => {
      if (announce) heard.push(event.code)
    }
    battle.reset(false, mission)
    battle.tick(0, now)
    battle.deploy(1)
    const g = battle.session.game
    signal(g, 'recorded', '')
    signal(g, 'published', '')
    signal(g, 'altercation', '')
    signal(g, 'mediate', '')
    signal(g, 'resolved', '')
    battle.tick(100, (now += 100))
    expect(heard).toEqual(['isolated'])
    battle.tick(100, (now += 2500))
    battle.tick(100, (now += 3000))
    expect(heard).toEqual(['isolated', 'resolved', 'published'])
    battle.leave()
  }
})

test('a restart discards an incident still waiting for airtime', () => {
  const sound = new Sound({})
  let now = 0
  sound.clock = () => now
  const battle = new Battle(sound)
  battle.reset(false, 3)
  battle.tick(0, now)
  battle.deploy(1)
  signal(battle.session.game, 'handover', '')
  battle.tick(100, (now += 100))
  battle.reset(false, 1)
  battle.tick(0, (now += 5000))
  expect(battle.messages.snapshot().radio).toContain('세 명')
  battle.deploy(0)
  battle.tick(100, (now += 3200))
  expect(battle.messages.snapshot().radio).not.toContain('인계 마쳤습니다')
  battle.leave()
})

test('the first drill reports actual shield progress without overlapping at double speed', () => {
  const sound = new Sound({})
  const battle = new Battle(sound)
  let now = 0
  let freeAt = 0
  const reports: string[] = []
  sound.clock = () => now
  sound.radio = (event, announce) => {
    const cue = announce && voiceForRadio(event)
    if (!cue) return
    expect(now).toBeGreaterThanOrEqual(freeAt)
    freeAt = now + cue.clip.length * 1000
    if (['protect', 'partial', 'covered'].includes(event.code)) reports.push(event.code)
  }
  battle.reset(false, 0)
  battle.speed()
  battle.tick(0, now)
  battle.protect()
  for (let i = 0; i < 280; i++) battle.tick(50, (now += 50))
  expect(reports).toEqual(['protect', 'partial', 'covered'])
  expect(battle.session.game.training?.safe).toHaveLength(4)
  battle.leave()
})

test('each training broadcast has matching captions, sector and clip from the new field recording', () => {
  const clips = new Set<number>()
  for (const area of [0, 1, 2])
    for (const code of ['approach', 'loss', 'secure']) {
      const report = { area, code, drill: true, tick: 100, message: '' }
      const cue = voiceForRadio(report)!
      expect(cue.clip.file).toBe('dispatch')
      expect(radioText(report)).toContain(cue.clip.words)
      expect(radioText(report)).toContain(area + 1 + '소대')
      clips.add(cue.clip.start)
    }
  expect(clips.size).toBe(9)
  const command = { code: 'brace', drill: true, tick: 100, message: '방패 결속' }
  expect(voiceForRadio(command)).toBeNull()
  expect(radioText(command)).toBe('방패 결속')
})

test('entry plays the current distress call just once, and speech can be muted independently', () => {
  const sound = new Sound({})
  const battle = new Battle(sound)
  const calls: number[] = []
  Object.assign(sound, {
    context: { currentTime: 0 },
    effect: (file: string, _volume: number, start: number) => {
      if (file === 'dispatch') calls.push(start)
    }
  })
  for (const id of [0, 1, 2, 3] as const) {
    sound.enableSpeech(id !== 2)
    battle.reset(false, id)
    battle.tick(0, 0)
    battle.tick(0, 0)
    expect(battle.messages.snapshot().radio).toContain(id === 1 ? '세 명' : '네 명')
  }
  expect(calls).toHaveLength(3)
  expect(calls[0]).not.toBe(calls[1])
  expect(calls[0]).toBe(calls[2])
  battle.leave()
})

test("at double speed the visual shield cue doesn't consume the recording confirmation", () => {
  const sound = new Sound({})
  const battle = new Battle(sound)
  let ms = 0
  sound.clock = () => ms
  battle.reset(false, 3)
  battle.speed()
  battle.tick(0, 0)
  battle.deploy(1)
  const step = () => battle.tick(50, (ms += 50))
  for (let n = 0; n < 174; n++) step()
  battle.record()
  for (let n = 0; n < 80; n++) step()
  expect(battle.session.game.training?.evidence).toBe('ready')
  expect(battle.messages.snapshot().radio).toContain('영상 확보했습니다')
  battle.leave()
})

test('bus placement keeps the support arrival subtitle visible even without speech', () => {
  const sound = new Sound({})
  const battle = new Battle(sound)
  let ms = 0
  sound.clock = () => ms
  sound.enableSpeech(false)
  battle.reset(false, 2)
  battle.tick(0, 0)
  battle.reinforce()
  battle.chooseBus()
  for (let n = 0; n < 70; n++) battle.tick(100, (ms += 100))
  expect(battle.focus.busMode).toBe(true)
  expect(battle.session.game.training?.joined).toBe(true)
  expect(battle.messages.snapshot().radio).toContain('지원 분대 도착')
  battle.leave()
})
