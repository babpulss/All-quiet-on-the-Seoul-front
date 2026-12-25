import { build, path } from './build'
if (import.meta.main) {
  await build()
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: Number(process.env.PORT ?? 5191),
    fetch(request) {
      const url = new URL(request.url)
      if (url.pathname !== '/' && url.pathname !== '/index.html') return new Response(null, { status: 404 })
      return new Response(Bun.file(path), { headers: { 'Cache-Control': 'no-store' } })
    }
  })
  console.log(server.url.href)
}
