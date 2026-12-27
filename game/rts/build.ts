import { join } from 'node:path'
const dir = import.meta.dir
const roles = ['candle', 'lead', 'shield']
const audio = ['gear', 'impact', 'plaza', 'steps', 'wave', 'dispatch']
async function asset(key: string) {
  const path =
    key === 'replies'
      ? 'replies.mp3'
      : audio.includes(key)
        ? '../media/audio/' + key + '.mp3'
        : '../../output/units/sprites/' + key + '.png'
  const file = Bun.file(join(dir, path))
  return [key, 'data:' + file.type + ';base64,' + Buffer.from(await file.arrayBuffer()).toString('base64')]
}
export async function page() {
  const sheets = roles.flatMap((role) => ['idle', 'move', 'brace'].map((clip) => role + '-' + clip))
  sheets.push('march-idle', 'march-move', 'water-act')
  const [app, css, media] = await Promise.all([
    Bun.build({
      entrypoints: [join(dir, 'main.tsx')],
      format: 'iife',
      target: 'browser',
      minify: true,
      define: { 'process.env.NODE_ENV': '"production"' }
    }),
    Bun.file(join(dir, 'style.css')).text(),
    Promise.all([...sheets, ...audio, 'replies'].map(asset))
  ])
  if (!app.success) throw Error(app.logs.join('\n'))
  const js = (await app.outputs[0].text()).replace(/<\/script/gi, '<\\/script')
  return (
    '<!doctype html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>세종로 · 끊어진 선 | 서울 전선 이상 없다</title><style>' +
    css +
    '</style></head><body><main id="root">세종로 준비 중…</main><script type="application/json" id="media">' +
    JSON.stringify(Object.fromEntries(media)) +
    '</script><script>' +
    js +
    '</script></body></html>'
  )
}
export const path = join(dir, 'index.html')
export async function build() {
  console.log(path, await Bun.write(path, await page()), 'bytes')
}
if (import.meta.main) await build()
