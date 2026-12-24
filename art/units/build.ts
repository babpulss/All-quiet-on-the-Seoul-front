import {join} from 'node:path'
import {units,motions} from './catalog'
const root=join(import.meta.dir,'../..'),out=join(root,'output/units'),folder=join(out,'sprites')
const names=units.flatMap(u=>motions(u.id).map(c=>u.id+'-'+c))
const [result,html,css,entries]=await Promise.all([
  Bun.build({entrypoints:[join(import.meta.dir,'viewer.ts')],target:'browser',format:'iife',minify:true}),
  Bun.file(join(import.meta.dir,'viewer.html')).text(),Bun.file(join(import.meta.dir,'viewer.css')).text(),
  Promise.all(names.map(async k=>[k,'data:image/png;base64,'+Buffer.from(await Bun.file(join(folder,k+'.png')).arrayBuffer()).toString('base64')]))
])
if(!result.success)throw Error(result.logs.join('\n'))
const script=await result.outputs[0].text()
const page=html.replace('__CSS__',()=>css).replace('__JS__',()=>script).replace('__SHEETS__',()=>JSON.stringify(Object.fromEntries(entries)))
await Promise.all([Bun.write(join(root,'Seoul-Front-Units.html'),page),Bun.write(join(folder,'README.md'),Bun.file(join(import.meta.dir,'README.md')))])
const z=Bun.spawnSync(['zip','-q','-X',join(out,'Seoul-Front-Sprites.zip'),'manifest.json','README.md',...names.map(a=>a+'.png')],{cwd:folder})
if(z.exitCode!==0)throw Error(z.stderr.toString())
