import {dirname,join,resolve} from 'node:path'
import {copyFile,mkdir,mkdtemp,rename,rm,readFile,stat} from 'node:fs/promises'
import {pack} from './pack'
import {buildAll as buildLab,games} from '../lab/build'
import {build as buildRts,path as rtsPath} from './rts/build'

type Item={path:string,size:number}
const shareImage='og-image.jpg'
const labFiles=['lab/index.html',...games.map(game=>'lab/'+game+'/index.html')]
const rtsFile='rts/index.html'
const pagesFiles=['index.html','_headers','_redirects',shareImage,rtsFile,...labFiles]
export function verifyWebBuild(html:string,listing:Item[]){
  if(listing.length>1000)throw Error('Pages 직접 업로드 한도 1000개 초과')
  const names=new Set(listing.map(it=>it.path))
  for(const path of pagesFiles)if(!names.has(path))throw Error(path+' 누락')
  if(names.size!==listing.length)throw Error('중복 파일')
  const json=html.match(/<script type="application\/json" id="assets">([^<]+)<\/script>/)?.[1]
  if(!json)throw Error('게임 미디어 목록 누락')
  const manifest=JSON.parse(json) as Record<string,string>
  if(!Object.keys(manifest).length)throw Error('게임 미디어 누락')
  const allowed=new Set(pagesFiles)
  for(const [key,path] of Object.entries(manifest)){
    if(!/^assets\/[a-z]+(?:-[a-z]+)*-[0-9a-f]{16}\.(?:png|mp3)$/.test(path))throw Error('잘못된 미디어 경로 '+String(path).slice(0,65))
    if(!names.has(path))throw Error('참조 미디어 누락 '+key)
    allowed.add(path)
  }
  for(const file of listing){
    if(!allowed.has(file.path))throw Error('배포 대상 외 파일 '+file.path)
    if(file.size<=0||file.size>25*1024*1024)throw Error('빈 파일 또는 25 MiB 초과 '+file.path)
  }
  return Object.keys(manifest).length
}

const source=import.meta.dir
const root=resolve(source,'..')
const output=join(root,'output/game')
const staticZip='Seoul-Front-Cloudflare.zip'
async function run(cmd:string[],cwd=source){
  const child=Bun.spawn(cmd,{cwd,stdout:'pipe',stderr:'pipe',env:{...process.env,COPYFILE_DISABLE:'1'}})
  const [stdout,stderr,code]=await Promise.all([new Response(child.stdout).text(),new Response(child.stderr).text(),child.exited])
  if(code!==0)throw Error(cmd[0]+' ('+code+') '+stderr+stdout)
  return stdout.trim()
}
async function publishLab(folder:string){
  await buildLab()
  await Promise.all(labFiles.map(async path=>{
    const dest=join(folder,path)
    await mkdir(dirname(dest),{recursive:true})
    await copyFile(join(root,path),dest)
  }))
}
async function publishRts(folder:string){
  const dest=join(folder,rtsFile)
  await Promise.all([buildRts(),mkdir(dirname(dest),{recursive:true})])
  await copyFile(rtsPath,dest)
}
async function web(temp:string){
  const folder=join(temp,'cloudflare')
  await mkdir(folder,{recursive:true})
  const [assets]=await Promise.all([
    pack(folder),publishLab(folder),publishRts(folder),
    copyFile(join(source,'media',shareImage),join(folder,shareImage)),
    Bun.write(join(folder,'_headers'),[
      '/assets/*','  Cache-Control: public, max-age=31536000, immutable',
      '/','  Cache-Control: no-cache','/index.html','  Cache-Control: no-cache',
      '/lab/*','  Cache-Control: no-cache',
      '/rts/*','  Cache-Control: no-cache',
      '/'+shareImage,'  Cache-Control: no-cache',
      '/*','  X-Content-Type-Options: nosniff','  Referrer-Policy: no-referrer',''
    ].join('\n'))
  ])
  await Bun.write(join(folder,'_redirects'),'/assets/memory-* /'+assets.memory+' 302\n')
  const paths=await Array.fromAsync(new Bun.Glob('**/*').scan({cwd:folder,onlyFiles:true,dot:true}))
  const files=await Promise.all(paths.map(async path=>({path,size:(await stat(join(folder,path))).size})))
  verifyWebBuild(await readFile(join(folder,'index.html'),'utf8'),files)
  const zip=join(temp,staticZip)
  await run(['zip','-X','-q',zip,...pagesFiles,...paths.filter(p=>p.startsWith('assets/')).sort()],folder)
  await run(['unzip','-tq',zip])
  console.log('Cloudflare Pages',files.length,'files, largest',Math.max(...files.map(f=>f.size)),'bytes')
}
async function distribute(){
  await mkdir(output,{recursive:true})
  const temp=await mkdtemp(join(output,'.build-'))
  try{
    const builds=await Promise.allSettled([web(temp),pack()])
    for(const build of builds)if(build.status==='rejected')throw build.reason
    const publish=['cloudflare',staticZip]
    await Promise.all(publish.map(async name=>{
      const target=join(output,name)
      try{await rename(target,join(temp,'previous-'+name))}
      catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
      await rename(join(temp,name),target)
    }))
  }finally{
    await rm(temp,{force:true,recursive:true})
  }
}
if(import.meta.main)await distribute()
