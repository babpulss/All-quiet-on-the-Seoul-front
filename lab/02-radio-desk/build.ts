import { join } from 'node:path'

export async function build() {
  const path = (name: string) => join(import.meta.dir, name)
  const [radio, html, css] = await Promise.all([
    Bun.file(path('radio.mp3')).arrayBuffer(),
    Bun.file(path('desk.html')).text(),
    Bun.file(path('desk.css')).text()
  ])
  const result = await Bun.build({
    entrypoints: [path('main.ts')],
    target: 'browser',
    format: 'iife',
    minify: true,
    define: { BANK: JSON.stringify(Buffer.from(radio).toString('base64')) }
  })
  if (!result.success) throw new AggregateError(result.logs, '02-radio-desk')
  const script = (await result.outputs[0].text()).replace(/<\/script/gi, '<\\/script')
  await Bun.write(
    path('index.html'),
    html.replace('/* style */', () => css).replace('/* game */', () => script)
  )
}
if (import.meta.main) await build()
