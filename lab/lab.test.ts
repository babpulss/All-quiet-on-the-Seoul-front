import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { games } from './build'
import { serve } from './serve'
import { voices } from './02-radio-desk/voices'

const request = (path: string, method = 'GET') =>
  serve(new Request('http://127.0.0.1:5190' + path, { method }))
const pages = ['', ...games.map((game) => game + '/')]

test('offline launcher and games are standalone scripts with working relative links', async () => {
  const html = await Promise.all(
    pages.map((path) => Bun.file(join(import.meta.dir, path, 'index.html')).text())
  )
  const titles = new Set()
  for (const [index, page] of html.entries()) {
    const title = page.match(/<title>(.+?)<\/title>/)?.[1]
    expect(title).toBeTruthy()
    titles.add(title)
    expect(page).toMatch(/<style>[\s\S]*?<\/style>/)
    // The bus ending creates photo tags at runtime from canvas data URLs.
    const inline = /<script>([\s\S]*?)<\/script>/g
    const scripts = Array.from(page.matchAll(inline))
    const markup = page.replace(inline, '')
    expect(markup.match(/<(?:script|link|audio|img)\b[^>]*(?:src|href)=["'](?!data:)/i)).toBeNull()
    expect(markup.match(/url\(\s*["']?(?:https?:|\.\.?\/)/i)).toBeNull()
    expect(scripts.length).toBe(1)
    expect(scripts[0][1].length).toBeGreaterThan(1000)
    expect(() => new Function(scripts[0][1])).not.toThrow()
    if (index === 0) continue
    expect(html[0]).toContain('href="./' + pages[index] + 'index.html"')
    expect(page).toContain('../index.html')
  }
  expect(titles.size).toBe(pages.length)
})

test('served pages match the standalone files and keep directory-relative links', async () => {
  await Promise.all(
    pages.map(async (path) => {
      const [entry, relative, file] = await Promise.all([
        request('/' + path + '?from=menu').text(),
        request('/' + path + 'index.html').text(),
        Bun.file(join(import.meta.dir, path, 'index.html')).text()
      ])
      expect(entry === file && relative === file).toBe(true)
      expect(request('/' + path, 'HEAD').headers.get('content-type')).toBe('text/html; charset=utf-8')
      if (!path) return
      const redirect = request('/' + path.slice(0, -1))
      expect(redirect.status).toBe(308)
      expect(redirect.headers.get('Location')).toEndWith('/' + path)
    })
  )
})

test('development server exposes only the launcher and four playable pages', () => {
  for (const path of [
    '/README.md',
    '/build.ts',
    '/02-radio-desk/radio.mp3',
    '/%2E%2E/game/index.html',
    '/01-shield-wall/main.ts',
    '/robots.txt'
  ])
    expect(request(path).status).toBe(404)
  expect(request('/', 'POST').status).toBe(405)
})

test('radio cues have distinct, ordered clips and the current MP3 is embedded offline', async () => {
  const [mp3, page] = await Promise.all([
    Bun.file(join(import.meta.dir, '02-radio-desk', 'radio.mp3')).arrayBuffer(),
    Bun.file(join(import.meta.dir, '02-radio-desk', 'index.html')).text()
  ])
  expect(page.includes(Buffer.from(mp3).toString('base64'))).toBe(true)
  expect(Object.keys(voices)).toHaveLength(25)
  let end = 0
  for (const [start, duration, text] of Object.values(voices)) {
    expect(start).toBeGreaterThanOrEqual(end)
    expect(duration).toBeGreaterThan(0)
    expect(text).toMatch(/[가-힣]/)
    end = start + duration
  }
})
