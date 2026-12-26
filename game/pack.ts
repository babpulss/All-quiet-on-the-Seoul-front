import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {motions,units} from '../art/units/catalog'

const here=import.meta.dir
const paths:Record<string,string>={
  cover:'../docs/superpowers/specs/frames/crossing.png',night:'../art/sejongno/sejongno-night.png',
  tv:'../docs/superpowers/specs/frames/crossing-tv-reconstruction.png',
  memory:'../docs/superpowers/specs/frames/yellow-jacket-newsprint-reconstruction.png',
  history:'media/history.png',dispatch:'media/audio/dispatch.mp3',
}
for(const id of ['memory','archive','command','orders','one','two','three','evening','plaza','rally','gear','squelch','bus','steps','stage','wave','impact']){
  paths[id==='memory'?'memo':id]='media/audio/'+id+'.mp3'
}
for(const u of units){
  if(u.id==='water')continue
  for(const clip of motions(u.id)){
    if(u.id==='broadcast'&&clip==='move')continue
    const name=u.id+'-'+clip
    paths[name]='../output/units/sprites/'+name+'.png'
  }
}
export async function pack(folder?:string){
  if(folder)await mkdir(join(folder,'assets'),{recursive:true})
  const [bundle,html,css,media]=await Promise.all([
    Bun.build({
      entrypoints:[join(here,'main.tsx')],target:'browser',format:'iife',minify:true,
      define:{'process.env.NODE_ENV':JSON.stringify('production')}
    }),
    Bun.file(join(here,'index.html')).text(),
    Promise.all(['game.css','training.css'].map(name=>Bun.file(join(here,name)).text())).then(parts=>parts.join('\n')),
    Promise.all(Object.entries(paths).map(async ([name,path])=>{
      const file=Bun.file(join(here,path))
      const bytes=Buffer.from(await file.arrayBuffer())
      if(folder){
        // Previous /assets/memory-* URLs redirect to the current, anonymized illustration.
        const stem=name==='memory'?'vigil':name
        const url='assets/'+stem+'-'+Bun.hash(bytes).toString(16).padStart(16,'0')+'.'+path.split('.').pop()
        await Bun.write(join(folder,url),bytes)
        return [name,url]
      }
      return [name,'data:'+(path.endsWith('.mp3')?'audio/mpeg':'image/png')+';base64,'+bytes.toString('base64')]
    }))
  ])
  if(!bundle.success)throw Error(bundle.logs.join('\n'))
  const script=(await bundle.outputs[0].text()).replace(/<\/script/gi,'<\\/script')
  const manifest=Object.fromEntries(media)
  const page=html.replace('__CSS__',()=>css).replace('__JS__',()=>script).replace('__MEDIA__',()=>JSON.stringify(manifest))
  const path=folder?join(folder,'index.html'):join(here,'../Seoul-Front-Pilot.html')
  const size=await Bun.write(path,page)
  console.log(path,media.length+' assets',size+' bytes')
  return manifest
}
if(import.meta.main)await pack()
