import {expect,test} from 'bun:test'
import {join} from 'node:path'
import {readFile,readdir,stat} from 'node:fs/promises'
import {verifyWebBuild} from './distribute'

const output=join(import.meta.dir,'../output/game')
const index='<script type="application/json" id="assets">{"cover":"assets/cover-abcd1234abcd1234.png"}</script>'
const labPages=['','01-shield-wall/','02-radio-desk/','03-visor-line/','04-hybrid-command/']
  .map(path=>'lab/'+path+'index.html')
const sample=[
  {path:'index.html',size:index.length},{path:'_headers',size:100},{path:'_redirects',size:100},
  {path:'rts/index.html',size:500},
  ...labPages.map(path=>({path,size:500})),
  {path:'og-image.jpg',size:200},{path:'assets/cover-abcd1234abcd1234.png',size:100}
]

test('web builds reject missing, private, oversized and extra files before upload',()=>{
  expect(verifyWebBuild(index,sample)).toBe(1)
  expect(()=>verifyWebBuild(index,sample.slice(1))).toThrow('index.html')
  expect(()=>verifyWebBuild(index,sample.filter(f=>f.path!=='_redirects'))).toThrow('_redirects')
  expect(()=>verifyWebBuild(index,sample.slice(0,-1))).toThrow('cover')
  expect(()=>verifyWebBuild(index,sample.filter(f=>f.path!=='og-image.jpg'))).toThrow('og-image.jpg')
  expect(()=>verifyWebBuild(index,sample.filter(f=>f.path!=='rts/index.html'))).toThrow('rts/index.html')
  expect(()=>verifyWebBuild(index,[...sample,{path:'rts/main.tsx',size:500}])).toThrow('rts/main.tsx')
  expect(()=>verifyWebBuild(index,[...sample,{path:'source.wav',size:5}])).toThrow('source.wav')
  expect(()=>verifyWebBuild(index,sample.filter(f=>f.path!==labPages[2]))).toThrow(labPages[2])
  expect(()=>verifyWebBuild(index,[...sample,{path:'lab/02-radio-desk/radio.mp3',size:500}])).toThrow('radio.mp3')
  expect(()=>verifyWebBuild(index,sample.map(f=>({...f,size:25*1024*1024+1})))).toThrow('25 MiB')
  expect(()=>verifyWebBuild(index,Array(1001).fill(sample[0]))).toThrow('1000')
  expect(()=>verifyWebBuild(index.replace('assets/','https://remote/'),sample)).toThrow('https:')
  expect(()=>verifyWebBuild(index.replace('assets/','../'),sample)).toThrow('..')
})
test('outdated briefing paths redirect to the current image without looping',async()=>{
  const zip=join(output,'Seoul-Front-Cloudflare.zip')
  const [redirects,html]=await Promise.all([
    Bun.$`unzip -p ${zip} _redirects`.quiet().text(),
    readFile(join(output,'cloudflare/index.html'),'utf8')
  ])
  const {memory}=JSON.parse(html.split('id="assets">')[1].split('</script>')[0])
  expect(memory).toMatch(/^assets\/vigil-[a-f0-9]{16}\.png$/)
  expect(redirects.trim()).toBe('/assets/memory-* /'+memory+' 302')
})
test('the Pages ZIP includes the standalone RTS and its entry on the main screen',async()=>{
  const zip=join(output,'Seoul-Front-Cloudflare.zip')
  const [root,game,local,headers]=await Promise.all([
    readFile(join(output,'cloudflare/index.html'),'utf8'),
    Bun.$`unzip -p ${zip} rts/index.html`.quiet().text(),
    readFile(join(import.meta.dir,'rts/index.html'),'utf8'),
    readFile(join(output,'cloudflare/_headers'),'utf8')
  ])
  expect(root.includes('./rts/')).toBeTrue()
  expect(game===local).toBeTrue()
  expect(game.slice(0,300)).toContain('끊어진 선')
  expect(headers).toContain('/rts/*\n  Cache-Control: no-cache')
})
test('Pages ZIP includes only the five playable lab pages, identical to the fresh build',async()=>{
  const zip=join(output,'Seoul-Front-Cloudflare.zip')
  const paths=Bun.spawnSync(['unzip','-Z1',zip]).stdout.toString().trim().split('\n')
  expect(paths.filter(p=>p.startsWith('lab/')).sort()).toEqual([...labPages].sort())
  await Promise.all(labPages.map(async path=>{
    const child=Bun.spawn(['unzip','-p',zip,path],{stdout:'pipe'})
    const [bytes,local,code]=await Promise.all([
      new Response(child.stdout).arrayBuffer(),readFile(join(import.meta.dir,'..',path)),child.exited
    ])
    expect(code).toBe(0)
    expect(Buffer.from(bytes).equals(local)).toBeTrue()
  }))
})
test('the static share card points to the JPEG shipped in the Pages ZIP',async()=>{
  const zip=join(output,'Seoul-Front-Cloudflare.zip')
  const html=Bun.spawnSync(['unzip','-p',zip,'index.html']).stdout.toString()
  const tags=new Map<string,string>()
  new HTMLRewriter().on('head meta',{element(el){
    const key=el.getAttribute('property')??el.getAttribute('name')
    if(key)tags.set(key,el.getAttribute('content')??'')
  }}).transform(html)
  const site='https://all-quiet-on-the-seoul-front.pages.dev/'
  expect(tags.get('og:url')).toBe(site)
  expect(tags.get('og:image')).toBe(site+'og-image.jpg')
  expect(tags.get('og:image:type')).toBe('image/jpeg')
  expect(tags.get('og:image:width')).toBe('1200')
  expect(tags.get('og:image:height')).toBe('630')
  expect(tags.get('og:image:alt')).toBeTruthy()
  expect(tags.get('twitter:card')).toBe('summary_large_image')
  const image=Bun.spawnSync(['unzip','-p',zip,'og-image.jpg'])
  expect(image.exitCode).toBe(0)
  expect(image.stdout.equals(await readFile(join(import.meta.dir,'media/og-image.jpg')))).toBe(true)
})
test('Cloudflare ZIP contains one root page and the exact offline game media',async()=>{
  const zip=join(output,'Seoul-Front-Cloudflare.zip')
  const entries=Bun.spawnSync(['unzip','-Z1',zip])
  expect(entries.exitCode).toBe(0)
  const extract=Bun.spawnSync(['unzip','-p',zip,'index.html'])
  const index=extract.stdout.toString()
  const paths=entries.stdout.toString().trim().split('\n').filter(p=>!p.endsWith('/'))
  expect(paths.includes('index.html')).toBe(true)
  expect(paths.includes('_headers')).toBe(true)
  expect(new Set(paths).size).toBe(paths.length)
  const root=join(output,'cloudflare')
  expect(index).toBe(await readFile(join(root,'index.html'),'utf8'))
  const listing=await Promise.all(paths.map(async path=>({path,size:(await stat(join(root,path))).size})))
  expect(verifyWebBuild(index,listing)).toBe(59)
  const manifest=(html:string)=>JSON.parse(html.split('id="assets">')[1].split('</script>')[0]) as Record<string,string>
  const offline=await readFile(join(import.meta.dir,'../Seoul-Front-Pilot.html'),'utf8')
  const inline=manifest(offline),web=manifest(index)
  expect(web.dispatch).toMatch(/^assets\/dispatch-[0-9a-f]+\.mp3$/)
  expect(Object.keys(web).sort()).toEqual(Object.keys(inline).sort())
  await Promise.all(Object.entries(web).map(async ([key,path])=>{
    const bytes=await readFile(join(root,path))
    expect(bytes.toString('base64')===inline[key].split(',')[1]).toBe(true)
    expect(path).toContain(Bun.hash(bytes).toString(16).padStart(16,'0'))
  }))
})
test('only the browser build ships and both versions share the same page and game code',async()=>{
  const [names,online,offline]=await Promise.all([
    readdir(output),
    readFile(join(output,'cloudflare/index.html'),'utf8'),
    readFile(join(import.meta.dir,'../Seoul-Front-Pilot.html'),'utf8')
  ])
  expect(names.filter(name=>name.startsWith('Seoul-Front'))).toEqual(['Seoul-Front-Cloudflare.zip'])
  const page=(html:string)=>html.replace(/(<script type="application\/json" id="assets">)[^<]+/, '$1')
  expect(page(online)===page(offline)).toBe(true)
})
