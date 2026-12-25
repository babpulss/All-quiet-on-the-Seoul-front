import { captionAt, atTime, brief, prologue, cut, lengths, speaker, type Reel } from './story'
import { ViewStore } from './view'
import { operationReport } from './hud'
import { summary } from './outcome'
import { clamp, type Game } from './world'
import type { Scene, Pictures } from './scene'
import type { Sound } from './sound'
import { fill } from './ground'

const filmNames = { opening: '기록과 기억', brief: '상황 브리핑', end: '교대' }
const captions = { opening: '브리핑으로', brief: '현장으로', end: '작전일지로' }
const archive = ['cups', 'avenue', 'water', 'crane']

type ClosingLines = Pick<ReturnType<typeof summary>, 'radio' | 'recall'> & { headline?: string }

export function filmView(reel: Reel, time: number, paused: boolean, ending?: ClosingLines) {
  const cue = reel === 'end' ? undefined : atTime(reel === 'opening' ? prologue : brief, time)
  const part = reel === 'end' ? cut(time) : ''
  const line = cue?.voice ?? (part === 'freeze' ? ending?.radio : part === 'recall' ? ending?.recall : '') ?? ''
  return {
    part,
    paused,
    line,
    art: cue?.art ?? '',
    at: cue?.at ?? 0,
    name: part === 'freeze' ? '현장 무전' : part === 'recall' ? '가상 회고' : part ? '' : filmNames[reel],
    skip: captions[reel],
    date: cue?.date ?? '',
    title: cue?.title ?? '',
    credit: cue?.art === 'tv' ? '이후의 인물과 작전은 가상입니다.' : (cue?.credit ?? ''),
    speaker: speaker(line),
    words: part === 'freeze' && !line ? (ending?.headline ?? '') : captionAt(line, cue ? time - cue.at : 0)
  }
}

export class Film {
  reel: Reel = 'opening'
  paused = false
  reduced = false
  readonly view = new ViewStore(filmView('opening', 0, false))
  sheet?: { report: ReturnType<typeof operationReport>; image: HTMLCanvasElement }
  progress: HTMLElement | null = null
  private time = 0
  private music = false
  private current = ''
  private painted = ''
  private ending?: ClosingLines
  private ctx: CanvasRenderingContext2D

  constructor(
    private scene: Scene,
    private sound: Sound,
    private pictures: Pictures,
    private canvas: HTMLCanvasElement
  ) {
    this.ctx = canvas.getContext('2d')!
  }

  start(reel: Reel, g: Game, first?: string) {
    this.reel = reel
    this.time = 0
    this.music = this.paused = false
    this.current = this.painted = ''
    this.ending = this.sheet = undefined
    if (reel === 'end') {
      const result = summary(g)
      this.ending = { radio: result.radio, recall: result.recall, headline: result.title }
      const image = this.scene.photo(result.shot, g.training?.operation ? g : undefined)
      this.sheet = { report: operationReport(g, result, first), image }
      const still =
        result.shot.tick === g.tick ? image : this.scene.photo(g.shots.end!, g.training?.operation ? g : undefined)
      this.ctx.drawImage(still, 0, 0)
      void this.sound.effect('gear', 0.68, 11.05, 1.55)
    } else if (reel === 'opening') {
      void this.sound.effect('gear', 0.6, 0, 1.1)
    } else {
      void this.sound.effect('gear', 0.55, 4.2, 1.6)
      void this.sound.effect('evening', 0.25, 1.6, 28.8, true)
    }
    this.tick(0)
  }

  toggle() {
    this.paused = !this.paused
    this.sound.suspend(this.paused)
    this.view.publish({ ...this.view.snapshot(), paused: this.paused })
  }

  resize() {
    this.painted = ''
  }
  private image(art: string, opacity: number) {
    // Keep the broadcast frame intact even in a narrow browser window.
    const c = this.ctx,
      screen = this.canvas
    const tag = art + opacity
    if (tag === this.painted || !screen.clientWidth) return
    this.painted = tag
    fill(c, 0, 0, 1920, 960, '#05090d')
    if (art === 'title') return
    const idx = archive.indexOf(art),
      source = this.pictures[idx < 0 ? art : 'history']
    const w = source.width / (idx < 0 ? 1 : 2),
      h = source.height / (idx < 0 ? 1 : 2)
    const x = idx < 0 ? 0 : (idx % 2) * w,
      y = idx < 0 ? 0 : Math.floor(idx / 2) * h
    const ratio = screen.clientWidth / Math.max(1, screen.clientHeight)
    const scale = w / h / ratio
    const dw = 1920 * Math.min(1, scale),
      dh = 960 * Math.min(1, 1 / scale)
    c.save()
    c.globalAlpha = opacity
    c.imageSmoothingEnabled = true
    c.drawImage(source, x, y, w, h, (1920 - dw) * 0.5, (960 - dh) * 0.5, dw, dh)
    if (art === 'tv') {
      for (let y = 0; y < 960; y += 4) fill(c, (1920 - dw) / 2, y, dw, 1, '#100b2044')
    }
    c.restore()
  }

  tick(ms: number) {
    if (this.paused) return false
    this.time += ms / 1000
    const t = this.time,
      reel = this.reel
    if (this.progress) this.progress.style.transform = 'scaleX(' + Math.min(1, t / lengths[reel]) + ')'
    if (t >= lengths[reel]) return true
    const view = filmView(reel, t, false, this.ending)
    // A listener can start another scene. Finish this frame before notifying it.
    this.present(view, reel, t)
    this.view.publish(view)
    return false
  }

  private present(view: ReturnType<typeof filmView>, reel: Reel, t: number) {
    const { art, part, line } = view
    if (reel === 'end') {
      if (part === this.current) return
      this.current = part
      if (part === 'paper') {
        void this.sound.effect('gear', 0.53, 4.2, 1.6)
        void this.sound.effect('evening', 0.27, 3, 19.5)
      }
      if (line) this.sound.say(line)
      return
    }
    if (art === 'map') this.scene.briefing(t, this.reduced)
    else this.image(art, this.reduced || art === 'tv' ? 1 : clamp((t - view.at) * (t < 5.5 ? 2 : 5), 0, 1))
    if (reel === 'opening' && t >= 35 && t < 42 && !this.music) {
      this.music = true
      void this.sound.effect('stage', 0.38, 0, 6.9)
    }
    if (line === this.current) return
    this.current = line
    this.sound.say(line)
    if (art === 'tv' || art === 'title' || line === 'lostB') void this.sound.effect('squelch', 0.29, 0.5, 0.47)
    if (art === 'cups') void this.sound.effect('plaza', 0.31, 0, 17.8)
    if (art === 'avenue') void this.sound.effect('steps', 0.26, 1, 4)
    if (art === 'water') void this.sound.effect('rally', 0.31, 1.5, 7)
    if (art === 'crane') void this.sound.effect('bus', 0.25, 1, 4.3)
  }
}
