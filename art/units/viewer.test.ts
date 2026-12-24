import {test,expect} from 'bun:test'
import {join} from 'node:path'
import {units,motions} from './catalog'
const root=join(import.meta.dir,'../..')
test('standalone guide embeds the exact 40 release sheets with no remote URLs', async()=>{
  const file=Bun.file(join(root,'Seoul-Front-Units.html'))
  expect(await file.exists()).toBe(true)
  const html=await file.text()
  const sheets=Array.from(html.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g),m=>m[1])
  const embeddedSheetCount=sheets.length
  expect(embeddedSheetCount).toBe(40)
  expect(html).not.toMatch(/(href|src)=["']https?:|url\(https?:/)
  const keys=new Set(sheets)
  await Promise.all(units.flatMap(u=>motions(u.id).map(async c=>{
    const raw=await Bun.file(join(root,'output/units/sprites',u.id+'-'+c+'.png')).arrayBuffer()
    expect(keys.has(Buffer.from(raw).toString('base64')),u.id+' '+c).toBe(true)
  })))
})
test('an end-on bus roof, a raised flag, and hands fit in the 440px preview', async()=>{
  const {previewFit}=await import('./layout')
  const {PNG}=await import('pngjs')
  const overflow:string[]=[]
  await Promise.all(units.flatMap(u=>motions(u.id).map(async c=>{
    const {scale,y}=previewFit(u)
    const raw=await Bun.file(join(root,'output/units/sprites',u.id+'-'+c+'.png')).arrayBuffer()
    const {width,height,data}=PNG.sync.read(Buffer.from(raw))
    for(let i=0;i<height;i++){
      const actual=y+(i%u.h-u.ay)*scale
      if(actual>5&&actual+scale<435)continue
      for(let k=0;k<width;k++) if(data[(i*width+k)*4+3]>0){
        overflow.push(u.id+' '+c)
        return
      }
    }
  })))
  expect(overflow).toEqual([])
},30000)

test('every motion listed in the packaged manifest also ships in the sprite zip',()=>{
  const path=join(root,'output/units/Seoul-Front-Sprites.zip')
  const listing=Bun.spawnSync(['unzip','-Z1',path]).stdout.toString().trim().split('\n')
  const manifest=JSON.parse(Bun.spawnSync(['unzip','-p',path,'manifest.json']).stdout.toString())
  expect(listing.slice().sort()).toEqual(['README.md','manifest.json',...manifest.sheets.map((s:{file:string})=>s.file)].sort())
})
