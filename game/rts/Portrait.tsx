import { useLayoutEffect, useRef } from 'react'
import type { Officer } from './body'
import { voiceRole } from './radio'
import type { Sound } from './sound'

const skin = [
  ['#693e43', '#a36255', '#da906a', '#ffbf83', '#ffdfab'],
  ['#743d46', '#af6657', '#e39977', '#ffca98', '#ffe3b7'],
  ['#593940', '#915446', '#be7656', '#eea96d', '#ffd299'],
  ['#673b40', '#985343', '#cd805e', '#efaf7f', '#ffdb9c']
]
const ink = '#090e19',
  navy = '#132039',
  steel = '#304564',
  ice = '#82add0'

function paint(
  c: CanvasRenderingContext2D,
  m: Officer,
  mouth: number,
  blink: boolean,
  strain: boolean,
  bob: number
) {
  const { id, team } = m
  const rank = voiceRole(id)
  const [shade, shadow, tan, light, glow] = skin[(id * 3 + rank + team) % skin.length]
  const rim = ['#fb9e55', '#6fc7f2', '#69dbbb'][team]
  const visor = [4, 9, 15, 20, 27, 34].includes(id)
  const jaw = rank >= 3 ? 1 : 0
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function pair(color: string, x: number, y: number, w: number, h: number) {
    rect(color, x, y, w, h)
    rect(color, 48 - x - w, y, w, h)
  }
  rect('#172638', 0, 0, 48, 48)
  for (let i = 0; i < 48; i += 4) rect('#22354b', 0, i, 48, 2)
  rect(steel, 0, 22, 6, 18)
  rect('#574042', 42, 13, 6, 28)
  rect('#f6b466', 44, 16, 4, 2)
  rect('#95c4fb', 1, 30, 4, 1)
  pair(ink, 0, 44, 24, 4)
  pair(ink, 4, 42, 20, 2)
  pair(ink, 10, 39, 14, 4)
  pair(steel, 1, 45, 11, 3)
  pair(steel, 5, 43, 6, 2)
  pair(navy, 11, 42, 5, 6)
  pair(ice, 5, 43, 4, 1)
  pair(rim, 2, 46, 7, 1)
  rect(shade, 18, 38, 12, 8)
  rect(shadow, 23, 41, 7, 4)
  rect(navy, 15, 45, 18, 3)
  rect(ink, 13, 46, 22, 2)
  rect(steel, 18, 46, 12, 1)
  c.save()
  c.translate(0, bob)
  // Jaw, chin strap and the two-tone cast of street and bus lights.
  rect(ink, 9, 16, 30, 19)
  rect(ink, 11, 32, 26, 6)
  rect(ink, 14, 36, 20, 5)
  rect(ink, 17, 40, 14, 2)
  rect(ink, 20, 42, 8, 1)
  rect(shade, 11, 16, 26, 17)
  rect(shadow, 12, 18, 24, 15)
  rect(shadow, 13, 31, 22, 5)
  rect(shade, 14 - jaw, 34, 20 + jaw * 2, 4)
  rect(shade, 16 - jaw, 37, 16 + jaw * 2, 2)
  rect(shadow, 18 - jaw, 38, 12 + jaw * 2, 2)
  rect(shadow, 20, 40, 8, 1)
  rect(tan, 14, 20, 21, 13)
  rect(tan, 16 - jaw, 30, 17 + jaw * 2, 7)
  rect(tan, 18, 36, 13, 2)
  rect(light, 24, 20, 11, 11)
  rect(light, 25, 29, 8, 6)
  rect(light, 21, 32, 10, 5)
  rect(light, 20, 37, 9, 2)
  rect(glow, 33, 20, 2, 9)
  rect(glow, 31, 29, 3, 3)
  rect(glow, 24, 37, 4, 1)
  rect(shadow, 13, 22, 10, 6)
  rect(shadow, 25, 22, 10, 4)
  rect(tan, 25, 26, 8, 2)
  rect(tan, 15, 28, 5, 1)
  rect(shadow, 22, 26, 2, 5)
  rect(shade, 21, 31, 5, 1)
  rect(shadow, 23, 32, 3, 1)
  rect(glow, 24, 28, 1, 3)
  rect(light, 24, 31, 3, 1)
  rect('#a86353', 14, 30, 4, 1)
  rect('#ef9d69', 29, 29, 4, 1)
  // The senior officers have lower lids and wider brows.
  const fierce = strain || rank === 2
  const squint = (rank >= 3 || id % 7 === 3) && !strain
  const pupil = (id % 3) - 1
  pair(shade, 14, 22, 8, 2)
  pair(ink, 14, 21, 6, rank >= 2 ? 2 : 1)
  pair(ink, 19, fierce ? 22 : 21, 3, 2)
  if (blink) pair(ink, 15, 26, 6, 1)
  else {
    pair(ink, 14, 24, 7, 2)
    pair('#ffe3b9', 15, 25, 6, squint ? 1 : 2)
    for (const x of [18, 29]) {
      rect(ink, x - 1 + pupil, 24, 3, squint ? 2 : 3)
      rect('#fff4cf', x + pupil, 24, 1, 1)
    }
    pair(shade, 16, 27, 4, 1)
    if (rank >= 3) pair(shadow, 16, 28, 3, 1)
  }
  if (visor) {
    pair(navy, 13, 23, 9, 1)
    pair(steel, 13, 24, 1, 4)
    pair(navy, 21, 24, 1, 4)
    pair(steel, 14, 28, 7, 1)
    rect(ink, 22, 25, 4, 1)
    pair('#b8dde7', 14, 24, 2, 1)
  }
  if (id % 8 === 3) rect(shade, 31, 31, 1, 1)
  if (rank === 4) {
    pair(shadow, 17, 32, 2, 3)
    for (let x = 19; x < 30; x += 2) rect(shadow, x, 38 + (x % 4 === 3 ? 1 : 0), 1, 1)
  }
  if (strain) {
    rect(ice, 14, 29, 1, 3)
    rect('#cbfbff', 14, 31, 1, 1)
  }
  const w = mouth === 1 ? 4 : mouth === 3 ? 8 : 6
  rect(shadow, 21, 36 + mouth, 6, 1)
  rect(shade, 19, 34, 10, 1)
  rect(ink, 24 - w / 2, 34, w, 1 + mouth)
  if (mouth >= 2) {
    rect('#fff0d4', 25 - w / 2, 34, w - 2, 1)
    rect('#c15f57', 22, 34 + mouth, 4, 1)
  } else if (!mouth && rank === 3) rect(shade, 28, 33, 1, 1)

  // Layered helmet, side pivots, raised visor and boom microphone.
  pair(ink, 6, 15, 6, 16)
  pair(navy, 7, 18, 4, 12)
  pair(steel, 7, 20, 3, 7)
  pair(ink, 9, 29, 3, 5)
  pair(ice, 7, 19, 1, 6)
  rect(ink, 6, 10, 36, 10)
  rect(ink, 8, 7, 32, 4)
  rect(ink, 11, 4, 26, 4)
  rect(ink, 15, 2, 18, 3)
  rect(ink, 19, 1, 10, 2)
  rect(navy, 7, 11, 34, 7)
  rect(navy, 9, 8, 30, 5)
  rect(navy, 12, 5, 24, 5)
  rect(navy, 16, 3, 16, 5)
  rect(steel, 10, 9, 24, 5)
  rect(steel, 13, 6, 19, 4)
  rect(steel, 16, 4, 14, 3)
  rect(steel, 20, 2, 8, 3)
  rect('#526e8b', 13, 7, 8, 4)
  rect('#526e8b', 16, 4, 10, 3)
  rect(ice, 14, 7, 4, 2)
  rect(ice, 17, 5, 5, 2)
  rect('#d0eff7', 18, 5, 3, 1)
  rect('#487dad', 9, 9, 3, 5)
  rect(ice, 8, 12, 1, 6)
  rect('#c97745', 33, 5, 3, 2)
  rect('#eca964', 36, 8, 2, 3)
  rect('#fbd490', 39, 11, 1, 5)
  rect(ink, 7, 16, 34, 3)
  rect(steel, 9, 15, 30, 2)
  rect(ice, 12, 15, 22, 1)
  rect(navy, 13, 17, 22, 2)
  rect('#172437', 14, 19, 20, 1)
  rect(ink, 21, 8, 6, 6)
  rect('#dca95e', 22, 9, 4, 4)
  rect('#ffe6a8', 23, 8, 2, 6)
  rect(navy, 23, 10, 2, 2)
  pair(rim, 10, 12, 6, 2)
  pair(ink, 6, 15, 6, 6)
  pair(steel, 7, 16, 4, 4)
  pair(ice, 8, 17, 2, 2)
  rect(steel, 8, 29, 2, 7)
  rect(ink, 8, 35, 9, 2)
  rect(ice, 9, 35, 6, 1)
  rect(ink, 14, 34, 5, 4)
  rect(steel, 15, 35, 3, 2)
  rect(rim, 15, 35, 2, 1)
  c.restore()
}

export function Portrait({ officer, sound, urgent }: { officer: Officer; sound: Sound; urgent: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let previous = -1
    const draw = () => {
      if (document.hidden) return
      const t = performance.now() + officer.id * 317
      const tired = officer.stamina < 35
      const mouth = reduced ? 0 : sound.mouth(officer.id) || Number(tired && t % 710 < 360)
      const blink = !reduced && t % (3200 + (officer.id % 5) * 360) < 130
      const bob = Number(!reduced && (tired ? t % 710 < 360 : mouth === 3))
      const strain = urgent || tired || officer.load > 1 || mouth === 3
      const pose = mouth + 4 * Number(blink) + 8 * bob + 16 * Number(strain)
      if (pose === previous) return
      paint(c, officer, mouth, blink, strain, bob)
      previous = pose
    }
    draw()
    const timer = window.setInterval(draw, 60)
    return () => clearInterval(timer)
  }, [officer, sound, urgent])
  return <canvas className="radio-portrait" ref={ref} width="48" height="48" aria-hidden="true" />
}
