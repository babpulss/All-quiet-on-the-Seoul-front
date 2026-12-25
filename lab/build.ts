import { join } from 'node:path'

export const games = ['01-shield-wall', '02-radio-desk', '03-visor-line', '04-hybrid-command'] as const
const file = (name: string) => join(import.meta.dir, name)

async function launcher() {
  const [bundle, html, css] = await Promise.all([
    Bun.build({ entrypoints: [file('launcher.ts')], target: 'browser', format: 'iife', minify: true }),
    Bun.file(file('launcher.html')).text(),
    Bun.file(file('launcher.css')).text()
  ])
  if (!bundle.success) throw new AggregateError(bundle.logs, 'Launcher')
  const js = (await bundle.outputs[0].text()).replace(/<\/script/gi, '<\\/script')
  await Bun.write(
    file('index.html'),
    html.replace('/* style */', () => css).replace('/* game */', () => js)
  )
}

export async function buildAll() {
  await Promise.all([
    launcher(),
    ...games.map(async (name) => {
      const mod = await import(file(name + '/build.ts'))
      await mod.build()
      const html = Bun.file(file(name + '/index.html'))
      if (!(await html.exists()) || html.size < 1024)
        throw new Error(name + '/index.html missing or too small')
    })
  ])
}

if (import.meta.main) {
  await buildAll()
  console.log('Built lab/index.html and 4 standalone games')
}
