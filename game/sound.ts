import { voice, signals, speaker, type Voice } from './story'
import { dispatchCall, type RadioEvent } from './drill-radio'
import { areas, broadcast, clamp, endTick, turnTick, type Exchange, type Signal } from './world'
import type { Files } from '../art/units/sprites'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import * as FiberMap from 'effect/FiberMap'
import { captureOwner, Lifetime } from './lifetime'
import { AudioBank } from './audio-bank'
import { X } from './projection'

function spokenLine(e: Signal) {
  const i = e.area ?? 1
  if (e.code === 'approach') return ['westWarn', 'centerWarn', 'east'][i]
  if (e.code === 'brace') return ['hold', 'advance', 'rally', 'heave'][Math.floor(e.tick / 97) % 4]
  if (e.code === 'secure' && i === 1) return 'capture'
  if (e.code === 'loss') return ['west', 'lostB', 'east'][i]
  return signals[e.code]
}
export function voiceForRadio(e: RadioEvent) {
  if (e.drill) return dispatchCall(e)
  const line = spokenLine(e)
  if (!line) return null
  const priority = ['turn', 'minute', 'reply', 'call'].includes(e.code)
    ? 4
    : ['secure', 'loss', 'firstHome', 'brace'].includes(e.code)
      ? 3
      : ['start', 'crowded', 'approach'].includes(e.code)
        ? 2
        : 1
  return { line, priority, clip: voice[line], actor: e.code === 'fatigue' ? '현장' : speaker(line) }
}
const fieldCues = new Set([
  'protect',
  'partial',
  'covered',
  'published',
  'altercation',
  'intervene',
  'handover',
  'mediate',
  'resolved',
  'incidentPressure',
  'rescued',
  'exposed',
  'collapseRisk'
])
const effectsOnly = new Set(['counter', 'impact', 'yield', 'relief', 'music', 'wave', 'lull'])
// A subtitle and its spoken line share the same airtime. A report of
// equal priority waits for the next opening instead of cutting a word.
export class Radio {
  private until = 0
  private level = 0
  private speaking = false
  private last = new Map<string, number>()
  accept(e: RadioEvent, now: number, speed = 1) {
    if (effectsOnly.has(e.code)) return false
    const cue = voiceForRadio(e)
    const priority =
      cue?.priority ??
      (e.code === 'final'
        ? 4
        : ['loss', 'secure', 'retreat', 'injury', 'facility', 'firstHome', 'allHome'].includes(e.code)
          ? 3
          : 1)
    // A text-only status can yield to a spoken objective at either speed.
    const replacesText = e.drill && cue && !this.speaking && priority > this.level
    if (!replacesText && now < this.until && (priority < 4 || priority <= this.level)) return false
    if (cue && !e.drill && priority < 4) {
      // Leave the last bar of the song, the dialogue and handover clear.
      const end = e.tick + (cue.clip.length + 0.1) * 10 * speed
      if ((e.tick < turnTick && end >= 2100) || (e.tick < 3100 && end >= 3100) || end >= endTick) return false
    }
    if (cue && now - (this.last.get(cue.line) ?? -Infinity) < (e.code === 'brace' ? 17000 : 9500)) return false
    if (cue) this.last.set(cue.line, now)
    this.level = priority
    this.speaking = !!cue
    this.until = now + (cue ? cue.clip.length * 1000 + 40 : 1300)
    return true
  }
  clear() {
    this.until = 0
    this.level = 0
    this.speaking = false
    this.last.clear()
  }
}
export const soundscape = { music: 0.48, pan: (X(broadcast.x) - 960) / 1600, steps: 0.092 }
export function waveMix(area: number, ticksLeft: number) {
  const length = clamp(ticksLeft * 0.1, 0, 3.9)
  return { pan: (X(areas[area].x) - 960) / 1024, start: 4.24 - length, length }
}
class AudioScene extends Lifetime {
  readonly waves = this.runSync(FiberMap.make<number, void, never>())
}

type Lead = { crest: number; speed: number }
type Placement = { pan: number; delay?: number; area?: number }
export class Sound {
  private context?: AudioContext
  private bank?: AudioBank
  private readonly withOwner = captureOwner()
  private scene = new AudioScene()
  private speech?: { fiber: Fiber.Fiber<void>; priority: () => number }
  private spoken = true

  enableSpeech(enabled: boolean) {
    this.spoken = enabled
    if (!enabled) this.stopVoice()
  }

  private stopVoice() {
    if (!this.speech) return
    const { fiber } = this.speech
    this.speech = undefined
    Effect.runFork(Fiber.interrupt(fiber))
  }

  private bed?: GainNode
  private master?: GainNode
  private leads = new Map<number, Lead>()
  private hold = false
  muted = false
  private files: Files
  constructor(files: Files) {
    this.files = files
  }
  clock() {
    return this.context ? this.context.currentTime * 1000 : performance.now()
  }
  unlock() {
    if (typeof window === 'undefined' || !window.AudioContext) return
    if (!this.context) {
      const context = new AudioContext()
      this.context = context
      this.bank = this.withOwner(() => new AudioBank(this.files, context))
      this.master = this.context.createGain()
      this.master.gain.value = this.muted ? 0 : 0.85
      this.master.connect(this.context.destination)
      this.bed = this.context.createGain()
      this.bed.connect(this.master)
    }
    if (!this.hold) void this.context.resume().catch(() => {})
  }

  prepare(names: string[]): Effect.Effect<void> {
    const bank = this.bank
    if (!bank) return Effect.void
    return Effect.forEach(names, name => bank.load(name), { concurrency: 'unbounded', discard: true })
  }

  preload(names: string[]) {
    this.scene.fork(this.prepare(names))
  }

  // Cue from the end of the recording. When speed changes mid-approach,
  // trim only the lead-in, never time-stretch the crowd or a speaker.
  sync(fronts: Exchange[], tick: number, speed: number, paused = false) {
    for (const f of fronts) {
      const old = this.leads.get(f.id),
        left = paused ? 0 : (f.crest - tick) / speed
      if (old && old.crest === f.crest && old.speed === speed && left > 0) continue
      if (old) {
        this.scene.runSync(FiberMap.remove(this.scene.waves, f.id))
        this.leads.delete(f.id)
      }
      if (left < 1 || left > 39) continue
      const lead: Lead = { crest: f.crest, speed }
      this.leads.set(f.id, lead)
      const { start, length, pan } = waveMix(f.id, left)
      this.effect('wave', 0.66, start, length, false, 0, 1, { pan, area: f.id })
    }
  }
  mute(value: boolean) {
    this.muted = value
    if (this.master && this.context) this.master.gain.setTargetAtTime(value ? 0 : 0.85, this.context.currentTime, 0.016)
  }
  suspend(value: boolean) {
    this.hold = value
    if (!this.context) return
    void (value ? this.context.suspend() : this.context.resume()).catch(() => {})
  }
  reset() {
    this.scene.close()
    this.scene = this.withOwner(() => new AudioScene())
    this.speech = undefined
    this.leads.clear()
    if (this.context && this.bed) {
      this.bed.gain.cancelScheduledValues(this.context.currentTime)
      this.bed.gain.value = 1
    }
    this.suspend(false)
  }

  dispose() {
    this.scene.close()
    this.bank?.close()
    this.bank = undefined
    this.speech = undefined
    this.leads.clear()
    void this.context?.close().catch(() => {})
    this.context = undefined
    this.bed = this.master = undefined
    this.scene = this.withOwner(() => new AudioScene())
    this.hold = false
  }

  effect(key: string, volume: number, start = 0, length = 0, loop = false, call = 0, rate = 1, at?: Placement) {
    const { context: ctx, bank, master, bed } = this
    if (!ctx || !bank || !master || !bed) return
    const startBy = ctx.currentTime + 0.18
    let playing = false
    const playback = Effect.gen({ self: this }, function* () {
      const buffer = yield* bank.load(key)
      if (!buffer) return
      // Prefer the subtitle over a fragment that missed the beginning of its shot.
      if (call && ctx.currentTime > startBy) return
      const source = ctx.createBufferSource(),
        gain = ctx.createGain()
      source.buffer = buffer
      source.playbackRate.value = rate
      source.loop = loop
      if (loop) {
        source.loopStart = start
        source.loopEnd = length ? Math.min(start + length, buffer.duration) : buffer.duration
      }
      const now = ctx.currentTime + (at?.delay ?? 0)
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(volume, now + (loop ? 0.45 : 0.014))
      source.connect(gain)
      const pan = at && ctx.createStereoPanner ? ctx.createStereoPanner() : undefined
      if (pan) {
        pan.pan.value = at!.pan
        gain.connect(pan)
        pan.connect(bed)
      } else gain.connect(call ? master : bed)

      if (call) {
        bed.gain.cancelScheduledValues(now)
        bed.gain.setTargetAtTime(0.53, now, 0.045)
      }
      // A playing source owns its connections until it ends or the scene closes.
      yield* Effect.callback<void>(resume => {
        source.onended = () => resume(Effect.void)
        if (!loop && length) {
          const end = now + length / rate
          gain.gain.setValueAtTime(volume, end - 0.042)
          gain.gain.linearRampToValueAtTime(0, end)
          source.start(now, start, length)
        } else source.start(now, start)
        playing = true
        return Effect.sync(() => {
          source.onended = null
          source.stop()
        })
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            source.onended = null
            source.disconnect()
            gain.disconnect()
            pan?.disconnect()
            if (call) bed.gain.setTargetAtTime(1, ctx.currentTime, 0.2)
          })
        )
      )
    })
    if (at?.area !== undefined) {
      this.scene.runSync(FiberMap.run(this.scene.waves, at.area, playback))
      return
    }
    const fiber = this.scene.fork(playback)
    if (!call) return
    this.speech = { fiber, priority: () => (playing || ctx.currentTime <= startBy ? call : 0) }
    fiber.addObserver(() => {
      if (this.speech?.fiber === fiber) this.speech = undefined
    })
  }

  say(key: string, priority = 1, rate = 1) {
    this.speak(voice[key], priority, rate)
  }

  private speak(line: Voice, priority: number, rate = 1) {
    if (!this.spoken || !line || !this.context || (this.speech && priority < this.speech.priority())) return
    this.stopVoice()
    this.effect(line.file, 1, line.start, line.length, false, priority, rate)
  }

  radio(e: RadioEvent, announce: boolean) {
    if (e.code === 'busDrive') this.effect('bus', 0.38)
    if (e.code === 'wave') this.effect('rally', 0.21, 5, 7.7)
    if (e.code === 'music') this.effect('stage', soundscape.music, 0, 8, false, 0, 1, soundscape)
    if (e.code === 'brace' || e.code === 'impact' || e.code === 'counter') {
      const area = e.area ?? 1,
        where = waveMix(area, 0)
      const brace = e.code === 'brace'
      if (brace) this.effect('impact', 0.51, 0, 0.61, false, 0, 1, where)
      else {
        const beats = [1.59, 3.67, 5.92],
          j = area + Math.floor(e.tick / 29)
        for (const [offset, delay, level] of [
          [0, 0, 0.81],
          [-0.14, 0.092, 0.54],
          [0.13, 0.24, 0.38]
        ]) {
          const index = (j + (offset < 0 ? 1 : offset > 0 ? 2 : 0)) % 3
          this.effect('impact', level, beats[index], 0.99, false, 0, 1, { pan: where.pan + offset, delay })
        }
        if (e.code === 'impact') this.effect('wave', 0.57, 4.235, 6.5, false, 0, 1, where)
        else {
          this.effect('steps', 0.42, 1, 3.6, false, 0, 1, where)
          this.effect('wave', 0.47, 4.2, 3.2, false, 0, 1, where)
        }
      }
    }
    if (fieldCues.has(e.code)) {
      this.effect('squelch', announce ? 0.25 : 0.13, 0.5, 0.31)
      return
    }
    if (!announce) return
    const cue = voiceForRadio(e)
    if (!cue || (this.speech && cue.priority < this.speech.priority())) return
    this.effect('squelch', 0.25, 0.5, 0.47)
    this.speak(cue.clip, cue.priority)
  }
}
