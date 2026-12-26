import { join } from 'node:path';
import { fieldVoiceDefines } from '../field-pack';

export async function build() {
  const file = (name: string) => join(import.meta.dir, name);
  const [bundle, css] = await Promise.all([
    Bun.build({
      entrypoints: [file('main.ts')],
      format: 'iife',
      target: 'browser',
      minify: true,
      define: await fieldVoiceDefines(),
    }),
    Bun.file(file('style.css')).text(),
  ]);
  if (!bundle.success) throw new AggregateError(bundle.logs, '방패벽 번들 빌드 실패');
  const script = (await bundle.outputs[0].text()).replace(/<\/script/gi, '<\\/script');
  await Bun.write(
    file('index.html'),
    `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#09171c">
<title>닭장차와 방패벽 · 기동 3중대 2분대</title>
<style>${css}</style>
</head>
<body><div id="app"></div><script>${script}</script></body>
</html>`,
  );
}

if (import.meta.main) await build();
