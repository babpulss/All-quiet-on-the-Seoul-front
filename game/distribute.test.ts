import {expect,test} from 'bun:test'
import {join} from 'node:path'
import {readFile,stat} from 'node:fs/promises'
import {verifyWebBuild} from './distribute'

const output=join(import.meta.dir,'../output/game')
const index='<script type="application/json" id="assets">{"cover":"assets/cover-abcd1234abcd1234.png"}</script>'
const sample=[{path:'index.html',size:index.length},{path:'assets/cover-abcd1234abcd1234.png',size:100}]

test('web builds reject missing, private, oversized and extra files before upload',()=>{
  expect(verifyWebBuild(index,sample)).toBe(1)
  expect(()=>verifyWebBuild(index,sample.slice(1))).toThrow('index.html')
  expect(()=>verifyWebBuild(index,sample.slice(0,1))).toThrow('cover')
  expect(()=>verifyWebBuild(index,[...sample,{path:'source.wav',size:5}])).toThrow('source.wav')
  expect(()=>verifyWebBuild(index,[sample[0],{...sample[1],size:25*1024*1024+1}])).toThrow('25 MiB')
  expect(()=>verifyWebBuild(index,Array(1001).fill(sample[0]))).toThrow('1000')
  expect(()=>verifyWebBuild(index.replace('assets/','https://remote/'),sample)).toThrow('https:')
  expect(()=>verifyWebBuild(index.replace('assets/','../'),sample)).toThrow('..')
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
  expect(verifyWebBuild(index,listing)).toBe(52)
  const manifest=(html:string)=>JSON.parse(html.split('id="assets">')[1].split('</script>')[0]) as Record<string,string>
  const offline=await readFile(join(import.meta.dir,'../Seoul-Front-Pilot.html'),'utf8')
  const inline=manifest(offline),web=manifest(index)
  expect(Object.keys(web).sort()).toEqual(Object.keys(inline).sort())
  await Promise.all(Object.entries(web).map(async ([key,path])=>{
    const bytes=await readFile(join(root,path))
    expect(bytes.toString('base64')===inline[key].split(',')[1]).toBe(true)
    expect(path).toContain(Bun.hash(bytes).toString(16).padStart(16,'0'))
  }))
})
test.skipIf(process.platform!=='darwin')('Mac bundle embeds the same browser build and its signature verifies',async()=>{
  const app=join(output,'Seoul-Front.app')
  const [embedded,game]=await Promise.all([readFile(join(app,'Contents/Resources/index.html')),readFile(join(import.meta.dir,'../Seoul-Front-Pilot.html'))])
  expect(embedded.equals(game)).toBe(true)
  expect(Bun.spawnSync(['codesign','--verify','--deep','--strict',app]).exitCode).toBe(0)
})
