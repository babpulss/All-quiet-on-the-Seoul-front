import { join } from 'node:path'

const page = `<!doctype html><html lang="ko"><meta charset="utf-8">
<title>서울 전선 · 거리 지도 계산</title>
<style>body{margin:2rem;background:#121a20;color:#eee;font-family:system-ui}pre{line-height:1.35}a{color:#b2ddfa}</style>
<h1>거리 지도 왕복 시간 (ms)</h1>
<a href="/">공유 메모리 허용</a> · <a href="/plain">일반 환경</a>
<pre id="result" data-state="running">거리 지도 대조 중</pre>
<script type="module" src="/client.js"></script></html>`

if (import.meta.main) {
  const build = await Bun.build({
    entrypoints: ['client', 'worker'].map(name => join(import.meta.dir, name + '.ts')),
    target: 'browser',
    minify: true
  })
  if (!build.success) throw new AggregateError(build.logs)
  const scripts = new Map(build.outputs.map(file => ['/' + file.path.split('/').pop(), file]))
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(req) {
      const path = new URL(req.url).pathname
      const headers = new Headers({ 'Cache-Control': 'no-store' })
      if (path !== '/plain') {
        headers.set('Cross-Origin-Opener-Policy', 'same-origin')
        headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
      }
      if (path === '/' || path === '/plain') {
        headers.set('Content-Type', 'text/html; charset=utf-8')
        return new Response(page, { headers })
      }
      const script = scripts.get(path)
      if (!script) return new Response('Missing', { status: 404 })
      headers.set('Content-Type', 'text/javascript')
      return new Response(script, { headers })
    }
  })
  console.log(server.url.href)
}
