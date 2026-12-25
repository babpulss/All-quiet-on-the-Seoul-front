import { expect, test } from 'bun:test'
import { Battle } from './battle'
import { Sound, voiceForRadio } from './sound'
import { radioText } from './hud'

test('field-only events signal with the existing short radio effect and no unrelated voice', () => {
  const sound = new Sound({})
  const files: string[] = []
  Object.assign(sound, { effect: (file: string) => files.push(file) })
  for (const code of ['protect', 'partial', 'covered', 'published', 'altercation', 'mediate', 'handover']) {
    sound.radio({ code, tick: 1, drill: true, message: '' }, true)
  }
  expect(files).toEqual(Array(7).fill('squelch'))
  sound.dispose()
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
