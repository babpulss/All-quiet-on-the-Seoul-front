import type { Game } from './sim'
import type { Reply } from './radio'

// Read a short window from the decoded mono recording, not from the ambient mix.
export function mouthShape(samples: Float32Array, offset: number) {
  let sum = 0
  const end = Math.min(offset + 720, samples.length)
  if (offset < 0 || offset >= end) return 0
  for (let i = offset; i < end; i += 3) sum += Math.abs(samples[i])
  const volume = (3 * sum) / (end - offset)
  return volume < 0.015 ? 0 : volume < 0.084 ? 1 : volume < 0.16 ? 2 : 3
}

export class Sound {
  muted = false
  private tracks = new Map<string, HTMLAudioElement>()
  private lastHit = 0
  private context?: AudioContext
  private banks: Partial<Record<Reply['file'], Promise<AudioBuffer>>> = {}
  private source?: AudioBufferSourceNode
  private jet?: AudioBufferSourceNode
  private reply: Reply | null = null
  private origin = 0
  constructor(private media: Record<string, string>) {}
  private track(name: string) {
    const current = this.tracks.get(name)
    if (current) return current
    const sound = new Audio(this.media[name])
    this.tracks.set(name, sound)
    return sound
  }
  play(name: string, gain: number, loop = false) {
    if (this.muted) return
    const sound = this.track(name)
    sound.loop = loop
    sound.volume = gain
    if (loop && !sound.paused) return
    if (!loop) sound.currentTime = 0
    void sound.play().catch(() => {})
  }
  private stopEffects() {
    this.spray(false)
    for (const sound of this.tracks.values()) sound.pause()
  }
  private spray(on: boolean) {
    if (!on) {
      this.jet?.stop()
      this.jet = undefined
      return
    }
    if (this.jet) return
    // Short filtered noise loop, independent of the radio's voice buffer.
    const ctx = (this.context ??= new AudioContext({ sampleRate: 24000 }))
    if (ctx.state === 'suspended') void ctx.resume()
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let low = 0
    for (let i = 0; i < data.length; i++) {
      const noise = Math.random() * 2 - 1
      low += (noise - low) * 0.12
      data[i] = 0.12 * low + 0.021 * noise
    }
    const jet = ctx.createBufferSource()
    jet.buffer = buffer
    jet.loop = true
    jet.connect(ctx.destination)
    jet.start()
    this.jet = jet
  }
  impact(gain: number) {
    if (performance.now() - this.lastHit < 120) return
    this.play('impact', gain)
    this.lastHit = performance.now()
  }
  silence() {
    this.stopEffects()
    this.source?.stop()
    this.source = undefined
    this.reply = null
  }
  private async speak(reply: Reply) {
    const ctx = (this.context ??= new AudioContext({ sampleRate: 24000 }))
    const ready = ctx.state === 'running' ? undefined : ctx.resume()
    const { file, start, length } = reply
    const bank = this.banks[file] ??= fetch(this.media[file])
      .then((r) => r.arrayBuffer())
      .then((bytes) => ctx.decodeAudioData(bytes))
    const [buffer] = await Promise.all([bank, ready])
    // A newer command may already have superseded the first click during decode.
    if (reply !== this.reply || this.muted || document.hidden || performance.now() > reply.until) return
    const gain = ctx.createGain()
    gain.gain.value = reply.urgent ? 0.86 : 0.71
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(gain).connect(ctx.destination)
    this.origin = ctx.currentTime - start
    this.source = source
    source.start(0, start, length)
    reply.until = performance.now() + length * 1000
  }
  mouth(id: number) {
    const buffer = this.source?.buffer
    if (!buffer || this.reply?.id !== id || !this.context) return 0
    const at = this.context.currentTime - this.origin
    if (at >= this.reply.start + this.reply.length) return 0
    return mouthShape(buffer.getChannelData(0), Math.floor(at * buffer.sampleRate))
  }
  sync(game: Game, reply: Reply | null) {
    if (game.end || this.muted || document.hidden) {
      this.silence()
      this.reply = reply
      return
    }
    if (reply !== this.reply) {
      this.source?.stop()
      this.source = undefined
      this.reply = reply
      if (reply)
        void this.speak(reply).catch(() => {
          this.banks[reply.file] = undefined
        })
    }
    // The map is paused at startup and during planning, but deliberate clicks still answer.
    if (game.paused) return this.stopEffects()
    this.spray(!!game.water.shot && game.water.shot.start <= game.tick)
    this.play('plaza', 0.24, true)
    const stress = Math.min(1, Math.max(...game.officers.map((m) => m.load / 2)))
    this.play('wave', stress * 0.24, true)
    this.play('steps', game.officers.some((m) => m.pace > 0.45) ? 0.16 : 0, true)
    const now = performance.now()
    if (now - this.lastHit > 1750 && game.officers.filter((m) => m.contact > 2).length >= 2)
      this.impact(0.12)
  }
}
