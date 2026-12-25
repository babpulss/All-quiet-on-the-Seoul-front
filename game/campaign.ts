import * as Effect from 'effect/Effect'
import * as Cause from 'effect/Cause'
import * as FiberHandle from 'effect/FiberHandle'
import { captureOwner, Lifetime } from './lifetime'
import { Sprites, type Files } from '../art/units/sprites'
import { readPicture } from '../art/units/media'
import { Sound } from './sound'
import { Film } from './film'
import { TitleLights } from './night'
import { chapter, type Reel } from './story'
import { clamp } from './world'
import { Scene, type Pictures } from './scene'
import { DrillRecords, type Attempt } from './assessment'
import { lessons, type Lesson, type Mission } from './training'
import { squadKey } from './selection'
import { Battle } from './battle'
import { ViewStore } from './view'

export type Panel = 'guide' | 'settings' | 'roster' | 'sources' | 'menu'
export type Mode = 'drills' | 'operation' | 'archive'
export type Settings = {
  guidance: boolean
  speech: boolean
  sound: boolean
  auto: boolean
  flow: boolean
  reduced: boolean
}
type Screen = 'debrief' | 'front' | 'tactical' | 'log' | Reel
export type Shell = {
  screen: Screen
  lesson: Lesson
  mode: Mode
  panel: Panel | null
  settings: Settings
  status: 'loading' | 'ready' | 'voice' | 'error'
}
export const isFilm = (screen: Screen): screen is Reel => screen === 'opening' || screen === 'brief' || screen === 'end'

class Launches extends Lifetime {
  readonly active = this.runSync(FiberHandle.make<void, never>())
}

export class Campaign {
  readonly shell: ViewStore<Shell>
  readonly battle: Battle
  private readonly records = new DrillRecords()
  previous?: Attempt
  private readonly sound: Sound
  private resumeOnClose = false
  private lastTime = 0
  private readonly withOwner = captureOwner()
  private launches?: Launches
  private requestId = 0
  sprites!: Sprites
  film!: Film

  constructor(
    private files: Files,
    reduced = false
  ) {
    this.sound = new Sound(files)
    this.battle = new Battle(this.sound)
    this.shell = new ViewStore<Shell>({
      screen: 'front',
      lesson: 0,
      mode: 'drills',
      panel: null,
      status: 'loading',
      settings: { guidance: true, speech: true, sound: true, auto: true, flow: true, reduced }
    })
  }

  private change(values: Partial<Shell>) {
    this.shell.publish({ ...this.shell.snapshot(), ...values })
  }

  configure(key: keyof Settings, value: boolean) {
    if (key === 'speech') this.sound.enableSpeech(value)
    if (key === 'sound') this.sound.mute(!value)
    if (key === 'guidance') this.battle.guidance(value)
    if (key === 'flow') this.battle.flow(value)
    if (key === 'auto') this.battle.session.auto = value
    if (key === 'reduced') {
      if (this.film) this.film.reduced = value
      this.battle.dirty = true
    }
    this.change({ settings: { ...this.shell.snapshot().settings, [key]: value } })
  }

  private show(screen: Screen) {
    const request = this.requestId
    const { settings } = this.shell.snapshot()
    this.resumeOnClose = false
    if (screen === 'front' || screen === 'end' || screen === 'debrief') this.battle.leave()
    this.sound.reset()
    if (screen === 'brief') this.battle.cancelPointer()
    if (request !== this.requestId) return
    if (screen === 'tactical') this.battle.dirty = true
    this.lastTime = performance.now()
    if (isFilm(screen)) {
      this.film.reduced = settings.reduced
      this.film.start(screen, this.battle.session.game, this.battle.firstReport)
      if (request !== this.requestId) return
    }
    if (screen === 'tactical') this.sound.effect('plaza', 0.23, 1.2, 34, true)
    if (screen === 'front') this.sound.effect('evening', 0.3, 1.6, 28.8, true)
    this.change({ screen, panel: null, status: 'ready' })
  }

  private cancelStart() {
    this.requestId++
    this.launches?.close()
    this.launches = undefined
  }

  front() {
    this.cancelStart()
    this.film.sheet = undefined
    this.show('front')
  }

  selectMode(mode: Mode) {
    this.change({ mode })
  }

  launch(opening = false) {
    const { mode, lesson } = this.shell.snapshot()
    if (mode === 'drills') return this.train(lesson)
    this.start(opening, mode === 'operation' ? 'operation' : undefined)
  }

  selectLesson(lesson: Lesson) {
    this.change({ lesson, mode: 'drills' })
  }

  briefingImage(lesson: Lesson) {
    return this.files[lessons[lesson].photo]
  }

  train(id: Lesson) {
    this.start(false, id)
  }

  retry() {
    const t = this.battle.session.game.training
    this.start(false, t?.operation ? 'operation' : t?.lesson)
  }

  start(opening = false, lesson?: Mission) {
    const { settings, status } = this.shell.snapshot()
    if (status === 'loading' || status === 'error') return
    const request = ++this.requestId
    const group = (this.launches ??= this.withOwner(() => new Launches()))
    const { sound } = this
    sound.unlock()
    const wait = opening && settings.speech && settings.sound
    if (wait) {
      this.change({ status: 'voice' })
      if (request !== this.requestId) return
    }
    const files = ['plaza', 'squelch', 'gear', 'evening', 'wave', 'impact', 'steps']
    const timed = lesson === undefined || lesson === 'operation'
    if (timed) files.push('command', 'one', 'two', 'three', 'orders')
    if (opening) files.push('rally', 'bus', 'stage')
    const ready = !timed ? Effect.void : sound.prepare(opening ? ['memo', 'archive'] : ['memo'])
    const start = wait
      ? ready.pipe(
          // Install the handle before a cached opening can re-enter the UI synchronously.
          Effect.andThen(Effect.yieldNow),
          Effect.map(() => {
            if (request !== this.requestId) return
            if (this.shell.snapshot().panel) return this.change({ status: 'ready' })
            this.enter(true, request, lesson)
          })
        )
      : ready
    const load = Effect.all([start, sound.prepare(files)], { concurrency: 'unbounded', discard: true })
    group.runSync(FiberHandle.run(group.active, load))
    if (!wait) this.enter(opening, request, lesson)
  }

  private enter(opening: boolean, request: number, lesson?: Mission) {
    if (request !== this.requestId) return
    this.film.sheet = undefined
    this.battle.reset(this.shell.snapshot().settings.auto, lesson)
    if (request !== this.requestId) return
    if (typeof lesson === 'number') this.selectLesson(lesson)
    if (request !== this.requestId) return
    this.show(opening ? 'opening' : 'tactical')
    if (request === this.requestId && globalThis.document?.hidden) this.lostFocus()
  }

  repeat() {
    this.show('brief')
  }

  next() {
    const { screen } = this.shell.snapshot()
    if (!isFilm(screen)) return
    const step = chapter(screen)
    this.show(step === 'plan' ? 'tactical' : step)
  }

  toggle() {
    const { screen } = this.shell.snapshot()
    if (isFilm(screen)) this.film.toggle()
    if (screen === 'tactical') this.battle.toggle()
    this.lastTime = performance.now()
  }

  open(panel: Panel) {
    const state = this.shell.snapshot()
    if (!state.panel) {
      this.battle.cancelPointer()
      this.resumeOnClose = isFilm(state.screen)
        ? !this.film.paused
        : state.screen === 'tactical' && this.battle.session.phase === 'run'
      if (this.resumeOnClose) this.toggle()
    }
    this.change({ panel })
  }

  close() {
    this.change({ panel: null })
    if (this.resumeOnClose) this.toggle()
    this.resumeOnClose = false
  }

  private lostFocus = () => {
    const { screen } = this.shell.snapshot()
    this.resumeOnClose = false
    if (isFilm(screen) && !this.film.paused) this.film.toggle()
    if (screen === 'tactical') {
      this.battle.cancelPointer()
      this.battle.halt()
    }
    this.sound.suspend(true)
    this.lastTime = performance.now()
  }

  private keyboard = (e: KeyboardEvent) => {
    const { screen, panel, status, settings, lesson, mode } = this.shell.snapshot()
    const { battle } = this
    const film = isFilm(screen)
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || panel || e.isComposing) return
    if (e.code === 'KeyM') {
      this.configure('sound', !settings.sound)
      return
    }
    if (e.code === 'Escape') {
      e.preventDefault()
      if (screen === 'debrief') return this.front()
      if (battle.drag || battle.focus.busMode || battle.session.game.training?.confirm != null) {
        battle.cancelPointer()
        return
      }
      if (screen === 'tactical' || film) this.open('menu')
      return
    }
    if (e.code === 'Space' && (film || screen === 'tactical')) {
      e.preventDefault()
      this.toggle()
      return
    }
    if (screen === 'front' && status === 'ready') {
      const direction = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0
      const focused = (e.target as Element | null)?.closest('button,a')
      if (direction && mode === 'drills') {
        e.preventDefault()
        const index = ((lesson + direction + lessons.length) % lessons.length) as Lesson
        this.selectLesson(index)
        focused?.ownerDocument.getElementById('course' + index)?.focus()
      } else if (
        e.code === 'Enter' &&
        (!focused || focused.id === 'course' + lesson || focused.id === 'mode-' + mode)
      ) {
        e.preventDefault()
        this.launch()
      }
      return
    }
    if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      if (film) this.next()
      else if (screen === 'tactical' && battle.session.phase !== 'run') this.toggle()
      return
    }
    if (screen !== 'tactical') return
    const squad = squadKey(e.code)
    if (squad !== undefined) {
      e.preventDefault()
      battle.pick(squad, e.shiftKey)
      return
    }
    const site = ['KeyA', 'KeyB', 'KeyC'].indexOf(e.code)
    if (site >= 0) {
      battle.deploy(site)
      return
    }
    if (battle.session.game.training) {
      if (e.code === 'KeyG') return battle.protect()
      if (e.code === 'KeyQ') return battle.reinforce()
      if (e.code === 'KeyE') return battle.record()
      if (e.code === 'KeyP') return battle.publish()
      if (e.code === 'KeyZ') return battle.escort(0)
      if (e.code === 'KeyX') return battle.escort(2)
    }
    if (e.code === 'KeyF') {
      battle.chooseBus()
      return
    }
    if (e.code === 'Backspace') {
      e.preventDefault()
      battle.clearOrders()
      return
    }
    if (e.code === 'KeyR') battle.rest()
  }

  private draw(now: number, city: TitleLights, scene: Scene) {
    const dt = clamp(now - this.lastTime, 0, 200)
    this.lastTime = now
    const { screen, settings, panel, lesson } = this.shell.snapshot()
    if (screen === 'front') {
      if (this.shell.snapshot().mode !== 'drills' || lessons[lesson].photo === 'cover') city.draw(now, settings.reduced)
      return
    }
    if (isFilm(screen)) {
      if (this.film.tick(dt)) this.next()
      return
    }
    if (screen !== 'tactical') return
    const b = this.battle
    if (b.tick(dt, now)) {
      if (!b.session.game.training || b.session.game.training.operation) return this.show('end')
      this.previous = this.records.finish(b.session.game)
      scene.battle(b.session, b.focus, now, settings.reduced)
      return this.show('debrief')
    }
    if (!b.dirty && (panel || b.session.phase !== 'plan')) return
    scene.battle(b.session, b.focus, now, settings.reduced)
    b.dirty = false
  }

  attach(field: HTMLCanvasElement, cityCanvas: HTMLCanvasElement, panorama: HTMLImageElement) {
    const lifetime = this.withOwner(() => new Lifetime())
    const signal = lifetime.runSync(Effect.abortSignal)
    const { sound, files } = this
    const unlock = () => sound.unlock()
    document.addEventListener('pointerdown', unlock, { capture: true, signal })
    document.addEventListener('keydown', unlock, { capture: true, signal })
    window.addEventListener('keydown', this.keyboard, { signal })
    window.addEventListener('blur', this.lostFocus, { signal })
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.lostFocus()
      },
      { signal }
    )
    window.addEventListener(
      'focus',
      () => {
        const { screen } = this.shell.snapshot()
        if (screen === 'front' || screen === 'log' || (screen === 'tactical' && this.battle.session.phase === 'plan'))
          sound.suspend(false)
      },
      { signal }
    )
    window.addEventListener('resize', () => this.film?.resize(), { signal })

    let frame = 0
    const sprites = new Sprites(
      Object.fromEntries(Object.entries(files).filter(([key]) => /-(idle|move|act|brace)$/.test(key)))
    )
    const art: Pictures = {}
    lifetime.onClose(() => {
      this.cancelStart()
      cancelAnimationFrame(frame)
      this.battle.leave()
      sound.dispose()
    })
    const images = ['cover', 'night', 'tv', 'history', 'memory'].map(id =>
      Effect.promise(abort => readPicture(files[id], id === 'cover' ? panorama : undefined, abort)).pipe(
        Effect.map(image => {
          art[id] = image
        })
      )
    )
    const setup = Effect.gen({ self: this }, function* () {
      yield* Effect.all([Effect.promise(abort => sprites.load(undefined, abort)), ...images], {
        concurrency: 'unbounded',
        discard: true
      })
      sprites.makeWardrobe()
      this.sprites = sprites
      const city = new TitleLights(cityCanvas)
      const scene = new Scene(field, art, sprites)
      this.film = new Film(scene, sound, art, field)
      this.change({ status: 'ready' })
      const animate = (now: number) => {
        this.draw(now, city, scene)
        if (!signal.aborted) frame = requestAnimationFrame(animate)
      }
      if (!signal.aborted) frame = requestAnimationFrame(animate)
    })
    lifetime.fork(
      setup.pipe(
        Effect.catchCause(cause =>
          Effect.sync(() => {
            if (Cause.hasInterruptsOnly(cause)) return
            console.error(Cause.squash(cause))
            this.change({ status: 'error' })
          })
        )
      )
    )
    return () => lifetime.close()
  }
}
