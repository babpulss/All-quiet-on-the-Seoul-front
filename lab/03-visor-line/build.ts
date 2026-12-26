import { join } from 'node:path';
import { fieldVoiceDefines } from '../field-pack';

export async function build() {
  const src = (name: string) => join(import.meta.dir, name);
  const [bundle, html, css] = await Promise.all([
    Bun.build({
      entrypoints: [src('main.ts')],
      target: 'browser',
      format: 'iife',
      minify: true,
      define: await fieldVoiceDefines(),
    }),
    Bun.file(src('shell.html')).text(),
    Bun.file(src('style.css')).text(),
  ]);
  if (!bundle.success) throw new AggregateError(bundle.logs, '03-visor-line');
  const js = (await bundle.outputs[0]!.text()).replace(/<\/script/gi, '<\\/script');
  await Bun.write(src('index.html'), html
    .replace('/* style */', () => css)
    .replace('/* game */', () => js));
}

if (import.meta.main) await build();
