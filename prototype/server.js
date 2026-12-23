const files = new Set(['/index.html', '/style.css', '/game.js'])
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 4178,
  fetch(req) {
    const path = new URL(req.url).pathname
    const name = path === '/' ? '/index.html' : path
    if (!files.has(name)) return new Response(null, { status: 404 })
    return new Response(Bun.file(import.meta.dir + name), { headers: { 'cache-control': 'no-store' } })
  },
})
console.log(server.url.href)
