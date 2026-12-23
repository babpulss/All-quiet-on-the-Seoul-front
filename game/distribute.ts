import {join,resolve} from 'node:path'
import {copyFile,mkdir,mkdtemp,rename,rm,readFile,stat} from 'node:fs/promises'
import {pack} from './pack'

type Item={path:string,size:number}
export function verifyWebBuild(html:string,listing:Item[]){
  if(listing.length>1000)throw Error('Pages 직접 업로드 한도 1000개 초과')
  const names=new Set(listing.map(it=>it.path))
  if(!names.has('index.html'))throw Error('루트 index.html 누락')
  if(names.size!==listing.length)throw Error('중복 파일')
  const json=html.match(/<script type="application\/json" id="assets">([^<]+)<\/script>/)?.[1]
  if(!json)throw Error('게임 미디어 목록 누락')
  const manifest=JSON.parse(json) as Record<string,string>
  if(!Object.keys(manifest).length)throw Error('게임 미디어 누락')
  const allowed=new Set(['index.html','_headers'])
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
const appName='Seoul-Front.app',macZip='Seoul-Front-Mac.zip'
const staticZip='Seoul-Front-Cloudflare.zip'
async function run(cmd:string[],cwd=source){
  const child=Bun.spawn(cmd,{cwd,stdout:'pipe',stderr:'pipe',env:{...process.env,COPYFILE_DISABLE:'1'}})
  const [stdout,stderr,code]=await Promise.all([new Response(child.stdout).text(),new Response(child.stderr).text(),child.exited])
  if(code!==0)throw Error(cmd[0]+' ('+code+') '+stderr+stdout)
  return stdout.trim()
}
async function web(temp:string){
  const folder=join(temp,'cloudflare')
  await pack(folder)
  await Bun.write(join(folder,'_headers'),[
    '/assets/*','  Cache-Control: public, max-age=31536000, immutable',
    '/','  Cache-Control: no-cache','/index.html','  Cache-Control: no-cache',
    '/*','  X-Content-Type-Options: nosniff','  Referrer-Policy: no-referrer',''
  ].join('\n'))
  const paths=await Array.fromAsync(new Bun.Glob('**/*').scan({cwd:folder,onlyFiles:true,dot:true}))
  const files=await Promise.all(paths.map(async path=>({path,size:(await stat(join(folder,path))).size})))
  verifyWebBuild(await readFile(join(folder,'index.html'),'utf8'),files)
  const zip=join(temp,staticZip)
  await run(['zip','-X','-q',zip,'index.html','_headers',...paths.filter(p=>p.startsWith('assets/')).sort()],folder)
  await run(['unzip','-tq',zip])
  console.log('Cloudflare Pages',files.length,'files, largest',Math.max(...files.map(f=>f.size)),'bytes')
}
async function mac(temp:string){
  const app=join(temp,appName),contents=join(app,'Contents')
  const bin=join(contents,'MacOS'),res=join(contents,'Resources')
  const iconset=join(temp,'Front.iconset')
  await Promise.all([bin,res,iconset].map(path=>mkdir(path,{recursive:true})))
  const binaries=['arm64','x86_64'].map(arch=>({arch,path:join(temp,arch)}))
  await Promise.all([
    copyFile(join(source,'mac/Info.plist'),join(contents,'Info.plist')),
    copyFile(join(root,'Seoul-Front-Pilot.html'),join(res,'index.html')),
    run(['xcrun','swift','mac/Icon.swift',iconset]).then(()=>run(['iconutil','-c','icns','-o',join(res,'Front.icns'),iconset])),
    ...binaries.map(({arch,path})=>run(['xcrun','swiftc','-parse-as-library','-target',arch+'-apple-macosx13.0','-O','mac/SeoulFront.swift','-o',path]))
  ])
  const exe=join(bin,'SeoulFront')
  await run(['xcrun','lipo','-create',...binaries.map(b=>b.path),'-output',exe])
  await run(['codesign','--force','--sign','-',app])
  const [archs]=await Promise.all([
    run(['xcrun','lipo','-archs',exe]),
    run(['codesign','--verify','--deep','--strict',app]),
    run(['plutil','-lint',join(contents,'Info.plist')])
  ])
  if(archs.split(/\s+/).sort().join(' ')!=='arm64 x86_64')throw Error('Mac 아키텍처 누락 '+archs)
  const archive=join(temp,macZip)
  await run(['ditto','-c','-k','--keepParent','--norsrc',app,archive])
  await run(['unzip','-tq',archive])
  console.log('macOS arm64 + x86_64 · signature OK')
}
async function distribute(includeMac:boolean){
  await mkdir(output,{recursive:true})
  const temp=await mkdtemp(join(output,'.build-'))
  try{
    // Both bundles are derived independently from the same TypeScript entry.
    const builds=await Promise.allSettled([web(temp),pack().then(()=>includeMac?mac(temp):undefined)])
    for(const build of builds)if(build.status==='rejected')throw build.reason
    const publish=['cloudflare',staticZip,...(includeMac?[appName,macZip]:[])]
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
if(import.meta.main)await distribute(process.platform==='darwin'&&!process.argv.includes('--web'))
