import { join } from 'node:path'
import { buildAll, games } from './build'

const publicPaths = new Set(['/index.html', ...games.map((name) => '/' + name + '/index.html')])

export function serve(req: Request) {
  const url = new URL(req.url)
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Only GET and HEAD', { status: 405 })
  if (games.some((game) => url.pathname === '/' + game))
    return Response.redirect(new URL(url.pathname + '/', url), 308)
  const path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname
  if (!publicPaths.has(path)) return new Response('Not Found', { status: 404 })
  return new Response(Bun.file(join(import.meta.dir, path)), {
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8' }
  })
}

if (import.meta.main) {
  if (!process.argv.includes('--no-build')) await buildAll()
  const server = Bun.serve({ hostname: '127.0.0.1', port: Number(process.env.PORT ?? 5190), fetch: serve })
  console.log('세종로 실험실 ' + server.url.href)
}
