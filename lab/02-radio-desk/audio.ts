import { voices } from './voices'
import type { RadioMessage } from './sim'

declare const BANK: string

export class Intercom {
  private ctx?: AudioContext
  private gain?: GainNode
  private buffer?: Promise<AudioBuffer>
  private current?: AudioBufferSourceNode
  private ticket = 0
  private pending?: RadioMessage
  private onAir?: RadioMessage
  private lastRing = -10
  muted = false

  constructor(private readonly subtitle: (text: string) => void) {}

  start() {
    if (!this.ctx && window.AudioContext) {
      const c = (this.ctx = new AudioContext())
      this.gain = c.createGain()
      this.gain.gain.value = this.muted ? 0 : 0.8
      this.gain.connect(c.destination)
      this.buffer = c.decodeAudioData(Uint8Array.from(atob(BANK), (v) => v.charCodeAt(0)).buffer)
      this.buffer.catch(() => this.subtitle('무전 음성 오류 · 통신 일지를 확인하세요'))
    }
    void this.ctx?.resume()
  }

  mute() {
    this.muted = !this.muted
    if (this.gain) this.gain.gain.value = this.muted ? 0 : 0.8
    return this.muted
  }
  pause(freeze: boolean) {
    if (freeze) void this.ctx?.suspend()
    else void this.ctx?.resume()
  }
  stop() {
    this.ticket++
    this.pending = this.onAir = undefined
    if (this.current) {
      this.current.onended = null
      this.current.stop()
      this.current = undefined
    }
    this.subtitle('')
    this.lastRing = -10
  }
  tone(freq = 640, duration = 0.05, delay = 0) {
    const c = this.ctx
    if (!c || !this.gain || this.muted || c.state === 'suspended') return
    const o = c.createOscillator(),
      amp = c.createGain(),
      start = c.currentTime + delay
    o.frequency.value = freq
    o.type = 'triangle'
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(0.13, start + 0.006)
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    o.connect(amp)
    amp.connect(this.gain)
    o.start(start)
    o.stop(start + duration + 0.01)
  }
  ring() {
    const t = this.ctx?.currentTime ?? 0
    if (t - this.lastRing < 1.65) return
    this.lastRing = t
    for (const f of [570, 720]) for (const d of [0, 0.24]) this.tone(f, 0.24, d)
  }
  transmit(m: RadioMessage) {
    const cue = m.cue
    if (!cue || !this.buffer || !this.ctx) return
    if (this.onAir) {
      if (m.channel !== 'HQ' && (!m.urgent || this.onAir.channel === 'HQ')) {
        if (m.cue !== this.onAir.cue && (!this.pending?.urgent || m.urgent)) this.pending = m
        return
      }
      this.stop()
    }
    this.onAir = m
    const ticket = ++this.ticket
    void this.buffer
      .then((buf) => {
        if (this.ticket !== ticket) return
        const [offset, duration, line] = voices[cue]
        const src = (this.current = this.ctx!.createBufferSource())
        src.buffer = buf
        src.connect(this.gain!)
        this.subtitle(m.speaker + '  /  ' + line)
        src.onended = () => {
          this.current = undefined
          this.onAir = undefined
          this.subtitle('')
          const next = this.pending
          this.pending = undefined
          if (next) this.transmit(next)
        }
        this.tone(1080, 0.065)
        src.start(this.ctx!.currentTime + 0.07, offset, duration)
      })
      .catch(() => {
        this.onAir = undefined
      })
  }
}
