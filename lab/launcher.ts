import { renderBusCanvas } from './01-shield-wall/art'
import { createSim as desk } from './02-radio-desk/sim'
import { feed } from './02-radio-desk/monitor'
import { VisorRenderer } from './03-visor-line/view'
import { createSim as visor } from './03-visor-line/sim'
import { coverScene } from './04-hybrid-command/cover'

const items = [
  [
    '분대장 · 3회 출동',
    '닭장차와',
    '방패벽',
    '열두 명이 같은 버스에 올랐습니다.',
    '다음 출동에도 모두 자리를 지킬 수 있을까요?',
    '#98f2cb'
  ],
  [
    '지휘관 · 무전과 사각지대',
    '지휘차',
    '04호',
    '무전은 이상 무. 화면 속 인파는 멈춰 있습니다.',
    '본청에서 전화가 왔습니다. 무엇을 보고하시겠습니까?',
    '#ffcf79'
  ],
  [
    '방패수 · 1인칭',
    '1열',
    '3번',
    '숨을 쉴 때마다 시야가 흐려집니다.',
    '왼쪽에는 고참, 오른쪽에는 첫 출동에 나선 신병이 있습니다.',
    '#ffbd66'
  ],
  [
    '현장 지휘관 · 상황판과 출동',
    '지휘차와',
    '아스팔트',
    '세 곳 중 한 곳에만 직접 출동할 수 있습니다.',
    '차에서 내린 뒤에도 나머지 두 곳의 상황은 계속 바뀝니다.',
    '#8bdcff'
  ]
]
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const links = [...document.querySelectorAll<HTMLAnchorElement>('.games a')]
const frames = [...document.querySelectorAll<HTMLElement>('.frames > *')]
const play = $<HTMLAnchorElement>('#play')
const modal = $<HTMLDialogElement>('dialog')
const wall = $<HTMLCanvasElement>('#wall'),
  screen = $<HTMLCanvasElement>('#radio')
const glass = $<HTMLCanvasElement>('#visor')
const eyes = new VisorRenderer(glass)
const soldier = visor(),
  radio = desk()
const tv = document.createElement('canvas')
tv.width = 360
tv.height = 190
const ctx = tv.getContext('2d')!,
  d = screen.getContext('2d')!
const cover = coverScene()
$('#hybrid').innerHTML = cover
$('#proto4').insertAdjacentHTML(
  'afterbegin',
  cover.replace(/id="([^"]+)"/g, 'id="mini-$1"').replace(/url\(#/g, 'url(#mini-')
)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let current = 0,
  prevTime = -200

function radioArt(t: number) {
  d.fillStyle = '#0a131a'
  d.fillRect(0, 0, 1440, 640)
  d.save()
  d.translate(470, 50)
  d.transform(1, -0.04, 0.02, 0.98, 0, 0)
  for (let i = 0; i < 4; i++) {
    const x = 10 + (i % 2) * 445,
      y = 16 + Math.floor(i / 2) * 257
    d.fillStyle = '#3e504d'
    d.fillRect(x, y, 436, 245)
    d.fillStyle = '#121c21'
    d.fillRect(x + 5, y + 3, 427, 239)
    feed(ctx, radio, ([3, 2, 4, 1] as const)[i], t, false, i === 3)
    d.filter = i === 3 ? 'saturate(1.25)' : 'grayscale(1) sepia(.7) hue-rotate(97deg)'
    d.drawImage(tv, x + 12, y + 12, 412, 213)
    d.filter = 'none'
    d.fillStyle = '#0c21235e'
    for (let j = 0; j < 211; j += 4) d.fillRect(x + 12, y + 12 + j, 412, 1)
    d.fillStyle = '#071317cd'
    d.fillRect(x + 24, y + 26, 113, 32)
    d.fillStyle = i === 3 ? '#ffc670' : '#c3fbd4'
    d.font = 'bold 20px monospace'
    d.fillText(['CAM  03', 'CAM  02', 'CAM  04', 'TV   01'][i], x + 36, y + 49)
    d.fillRect(x + 402, y + 230, 12, 4)
  }
  d.restore()
}
function frame(t: number) {
  const seconds = t / 1000
  if (current === 0) renderBusCanvas(wall, seconds)
  if (current === 1) radioArt(seconds)
  if (current === 2) eyes.render(soldier, 0.066)
}
function tiles() {
  eyes.resize()
  ;[wall, screen, glass].forEach((src, i) => {
    if (i === 0) renderBusCanvas(wall, 0)
    if (i === 1) radioArt(0)
    if (i === 2) eyes.render(soldier, 0)
    const thumb = links[i].querySelector('canvas')!
    thumb.width = 690
    thumb.height = 360
    const w = Math.min(src.width, (src.height * thumb.width) / thumb.height),
      h = Math.min(src.height, (src.width * thumb.height) / thumb.width)
    thumb
      .getContext('2d')!
      .drawImage(src, (src.width - w) * 0.9, (src.height - h) * 0.5, w, h, 0, 0, thumb.width, thumb.height)
  })
}
function show(i: number) {
  current = (i + 4) % 4
  const [type, first, second, line1, line2, accent] = items[current]
  document.documentElement.style.setProperty('--a', accent)
  $('#number').textContent = '0' + (current + 1) + ' / 04'
  $('#genre').textContent = type
  $('h1').innerHTML = first + ' <span>' + second + '</span>'
  $('p').innerHTML = line1 + '<br>' + line2
  play.href = links[current].href
  play.setAttribute('aria-label', first + ' ' + second + ' 시작하기')
  frames.forEach((f, n) => f.classList.toggle('on', n === current))
  links.forEach((a, n) => {
    a.classList.toggle('chosen', n === current)
    a.setAttribute('aria-current', String(n === current))
  })
  frame(performance.now())
}
const key = 'sejongro-lab:last'
const home = $('#home')
home.hidden = !/^https?:$/.test(location.protocol) || !location.pathname.startsWith('/lab/')
links.forEach((a, i) => {
  a.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') show(i)
  })
  a.onfocus = () => show(i)
  a.onclick = () => {
    try {
      sessionStorage.setItem(key, String(i))
    } catch {}
  }
})
play.onclick = () => {
  try {
    sessionStorage.setItem(key, String(current))
  } catch {}
}
$('#help').onclick = () => modal.showModal()
$('#close').onclick = () => modal.close()
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || modal.open) return
  if (e.key === '?') return modal.showModal()
  if (/^(Digit|Numpad)[1-4]$/.test(e.code)) return links[Number(e.code.slice(-1)) - 1].click()
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault()
    show(current + (e.code === 'ArrowRight' ? 1 : -1))
    links[current].focus({ preventScroll: true })
  } else if (e.code === 'Enter' && e.target !== home && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault()
    play.click()
  }
})
function paint(t: number) {
  if (!reduced.matches && !document.hidden && !modal.open && t - prevTime > 65) {
    prevTime = t
    frame(t)
  }
  requestAnimationFrame(paint)
}
window.addEventListener('resize', tiles)
tiles()
let initial = 0
try {
  initial = Number(sessionStorage.getItem(key))
} catch {}
show(items[initial] ? initial : 0)
requestAnimationFrame(paint)
