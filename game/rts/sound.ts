import type { Game } from './sim'
export class Sound {
  muted = false
  private tracks = new Map<string, HTMLAudioElement>()
  private lastHit = 0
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
  silence() {
    for (const sound of this.tracks.values()) sound.pause()
  }
  sync(game: Game) {
    if (game.paused || game.end || this.muted || document.hidden) {
      this.silence()
      return
    }
    this.play('plaza', 0.24, true)
    const stress = Math.min(1, Math.max(...game.officers.map((m) => m.load / 2)))
    this.play('wave', stress * 0.24, true)
    this.play('steps', game.officers.some((m) => m.pace > 0.45) ? 0.16 : 0, true)
    const now = performance.now()
    if (now - this.lastHit > 1750 && game.officers.filter((m) => m.contact > 2).length >= 2) {
      this.play('impact', 0.12)
      this.lastHit = now
    }
  }
}
