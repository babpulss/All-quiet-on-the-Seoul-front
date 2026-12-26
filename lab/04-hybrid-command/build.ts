import { join } from 'node:path';
import { fieldVoiceDefines } from '../field-pack';

import { coverScene } from './cover';

export async function build(): Promise<string> {
  const dir = import.meta.dir;
  const entrypoint = join(dir, 'main.ts');
  const outHtml = join(dir, 'index.html');

  const result = await Bun.build({
    entrypoints: [entrypoint],
    target: 'browser',
    format: 'iife',
    minify: true,
    define: await fieldVoiceDefines(),
  });

  if (!result.success || result.outputs.length === 0) {
    const messages = result.logs.map((l) => l.message).join('\n');
    throw new Error(`Bun.build failed for 04-hybrid-command:\n${messages}`);
  }

  const [rawJs, styles] = await Promise.all([
    result.outputs[0].text(),
    Bun.file(join(dir, 'style.css')).text(),
  ]);
  const safeJs = rawJs.replace(/<\/script>/gi, '<\\/script>');

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>지휘차와 아스팔트 · 세종로 야간 작전</title>
  <style>${styles}</style>
</head>
<body>
  <div id="cover-scene">${coverScene()}</div>
  <div id="app"></div>
  <script>${safeJs}</script>
</body>
</html>
`;

  await Bun.write(outHtml, html);
  return outHtml;
}

if (import.meta.main) {
  const out = await build();
  console.log(`Built self-contained prototype -> ${out}`);
}
