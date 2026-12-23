const result = await Bun.build({
  entrypoints: ['./main.js'],
  minify: true,
  format: 'iife',
  target: 'browser',
})
if (!result.success) throw new AggregateError(result.logs, 'Build failed')
const [html, css, js, license] = await Promise.all(
  [
    Bun.file('./index.html'),
    Bun.file('./style.css'),
    result.outputs[0],
    Bun.file('./node_modules/three/LICENSE'),
  ].map((file) => file.text()),
)
const bundle = '/*! ' + license + ' */\n' + js
const standalone = html
  .replace(/<link rel="stylesheet" href="style.css"\s*\/?>/, () => '<style>' + css + '</style>')
  .replace(
    '<script src="game.js"></script>',
    () => '<script>' + bundle.replaceAll('</script', '<\\/script') + '</script>',
  )
await Promise.all([Bun.write('game.js', bundle), Bun.write('../Seoul-Front.html', standalone)])
