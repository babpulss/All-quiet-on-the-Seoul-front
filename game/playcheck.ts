// Optional long-run balance and timing audit. No game code depends on this file.
// From the project root: bun game/playcheck.ts [--full]
import {areas,endTick,newGame,validLine,type Game} from './world'
import {order,step,type Command,type Move} from './sim'
import {summary} from './outcome'
import {checkClocks,checkMovement} from './fieldcheck'

export type Send=[second:number,squad:number,site:number]
export const wings:Send[]=[[0,3,0],[0,1,2]]
export const coverWings:Send[]=[...wings,[125,0,-1],[148,2,-1],[152,0,0],[177,2,2],
  [232,1,-1],[244,3,-1],[258,1,2],[275,3,0]]
export const middle:Send[]=[[0,3,1],[12,0,2],[70,1,-1],[100,1,1],[122,2,-1],[145,2,2],
  [196,0,-1],[224,0,2],[250,3,-1],[275,3,1]]

function command(g:Game,cmd:Command){
  const error=order(g,cmd)
  if(error)throw Error(error+' '+JSON.stringify(cmd))
}
function replay(orders:Send[],slot=-1){
  const g=newGame()
  if(slot>=0)command(g,{kind:'bus',slot})
  let n=0
  const times=orders.map(([t])=>Math.round(t*10))
  while(!g.end){
    while(times[n]===g.tick){
      const [,squad,area]=orders[n++]
      command(g,area<0?{kind:'rest',squad}:{kind:'support',squad,area})
    }
    step(g)
  }
  return summary(g)
}
// Two squads per sector. Mix freehand front/rear ranks and automatic support.
// Try both immediate opening orders and a full redeployment after one second.
function* openings(full:boolean){
  const pairs=[[0,2,2,0],[0,0,2,2],[2,2,0,0],[0,1,1,0],[1,1,2,2],[1,2,2,1]]
  const widths=[[18,14],[18,18],[18,12],[16,16],[14,14],[12,16]]
  const depths=full?[32,33,34,35,36,37,39,41]:[33,34]
  for(const pair of pairs)for(const mode of ['both','delayed','front','rear']){
    for(const y of depths)for(const [i,[width,rear]] of widths.entries()){
      if(!full&&i>=2)continue
      const moves:Move[]=[]
      for(const squad of [0,2,1,3]){
        const back=squad===1||squad===3,area=pair[squad]
        if(mode===(back?'front':'rear')){
          moves.push({kind:'support',squad,area})
          continue
        }
        const gap=mode==='delayed'?1:0
        const front=mode==='front'?[18,17,15,16,14,12][i]:width
        const line={angle:0,x:areas[area].x,y:back?y-Math.ceil(54/width)-gap:y,width:back?rear:front}
        moves.push({kind:'place',squad,line})
      }
      yield {delay:mode==='delayed'?10:0,moves}
    }
  }
}
// Play from the same visible cues as a new player: the centre's first
// counter or capture, red fatigue bars and the ready-to-return indicator.
// Vary the response delay and how often the player checks the unit cards.
function bySight(side:number,afterCapture:boolean,delay:number,interval:number){
  const g=newGame()
  const send=(squad:number,area:number)=>{
    command(g,area<0?{kind:'rest',squad}:{kind:'support',squad,area})
  }
  send(3,1)
  let secondOrder=-1
  while(!g.end){
    if(secondOrder<0&&(afterCapture?g.zones[1].held:g.fronts[1].counters))secondOrder=g.tick+delay
    if(g.tick===secondOrder)send(side===0?2:0,side)
    if(secondOrder>=0&&g.tick>=secondOrder&&g.tick%interval===0)for(const s of g.squads){
      const area=s.id===1||s.id===3?1:side
      if(s.rest&&s.org===100)send(s.id,area)
      else if(g.tick<endTick-450&&!s.rest&&s.org<40&&g.squads.some(a=>a.site===area&&a!==s))send(s.id,-1)
    }
    step(g)
  }
  return summary(g).success
}
function initialOrders(k:number){
  const choices:Send[]=[]
  for(let i=0;i<4;i++){
    const area=(k>>(2*i))&3
    if(area!==i)choices.push([0,i,area===3?-1:area])
  }
  return choices
}
// Include the two possible bus stops with every preset. A second pass
// samples off-centre and diagonal freehand placements with the same bus.
function checkBus(index:number,unexpected:string[]){
  let seed=76543+index*343,count=0
  const rnd=(n:number)=>{seed=seed*16807%2147483647;return Math.floor(seed*n/2147483647)}
  for(let k=index;k<1024;k+=workers){
    const slot=k%2
    count++
    if(k<512){
      if(replay(initialOrders(k>>1),slot).success)unexpected.push('fixed with bus '+k)
      continue
    }
    const g=newGame()
    command(g,{kind:'bus',slot})
    const [a,b]=[[0,2],[0,2],[0,1],[1,2]][rnd(4)]
    const opening=rnd(17)
    while(g.tick<opening)step(g)
    for(const [squad,area,base] of [[0,a,32],[2,b,32],[1,b,28],[3,a,28]]){
      const x=areas[area].x,angle=(rnd(3)-1)*Math.PI/24
      let line={width:16,angle:0,x,y:base+2}
      for(let n=0;n<16;n++){
        const trial={width:12+rnd(7),angle,x:x-2+rnd(5),y:base+rnd(7)}
        if(validLine(g,trial)){line=trial;break}
      }
      command(g,rnd(3)===0?{kind:'support',squad,area}:{kind:'place',squad,line})
    }
    while(!g.end)step(g)
    if(summary(g).success)unexpected.push('freehand with bus '+k)
  }
  return count
}
const workers=6
function partition(index:number,full:boolean){
  const unexpected:string[]=[],fixed=256,variable=96
  let seed=47+index*11737
  const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
  for(let k=index;k<fixed;k+=workers){
    const choices=initialOrders(k)
    if(replay(choices).success)unexpected.push('fixed '+JSON.stringify(choices))
  }
  for(let k=index;k<variable;k+=workers){
    const plan=k%2?coverWings:middle
    const spread=k<48?14:40
    const commands=plan.map(([t,i,area]):Send=>[
      t+Math.floor(t===0?random()*20:(random()*2-1)*spread)/10,i,area
    ]).sort((a,b)=>a[0]-b[0])
    if(!replay(commands).success)unexpected.push('rotation '+JSON.stringify(commands))
  }
  let n=0,manual=0
  for(const {delay,moves} of openings(full)){
    if(n++%workers!==index)continue
    const g=newGame()
    while(g.tick<delay)step(g)
    for(const cmd of moves)command(g,cmd)
    while(!g.end)step(g)
    manual++
    if(summary(g).success)unexpected.push('manual '+JSON.stringify({delay,moves}))
  }
  let attempts=0,won=0
  if(full)for(const side of [0,2])for(const afterCapture of [false,true]){
    for(let delay=0;delay<=56;delay+=8){
      attempts++
      if(bySight(side,afterCapture,delay,10*(index+1)))won++
    }
  }
  const bus=full?checkBus(index,unexpected):0
  let ticks=0,checks=0
  if(full){
    const routes:Send[][]=[coverWings,middle,[[0,3,1]],[],[[0,1,0]],[[0,3,-1],[0,0,-1],[0,1,-1],[0,2,-1]]]
    checkClocks(routes[index])
    for(let seed=index;seed<48;seed+=workers){
      const trace=checkMovement(seed,seed<4?routes[seed]:undefined)
      ticks+=trace.ticks;checks+=trace.checks
    }
  }
  return {unexpected,manual,bus,won,attempts,ticks,checks}
}
async function audit(full:boolean){
  const partitions=await Promise.all(Array.from({length:workers},async (_,n)=>{
    const child=Bun.spawn([process.execPath,import.meta.path,'--part',String(n),...(full?['--full']:[])],{stdout:'pipe',stderr:'inherit'})
    const [data,status]=await Promise.all([new Response(child.stdout).text(),child.exited])
    if(status)throw Error('balance simulation failed in worker '+n)
    return JSON.parse(data) as ReturnType<typeof partition>
  }))
  const exceptions=partitions.flatMap(p=>p.unexpected)
  const manual=partitions.reduce((n,p)=>n+p.manual,0)
  if(exceptions.length)throw Error(exceptions.join('\n'))
  console.log('Fixed deployments 0/256 won. Freehand 0/'+manual+' won. Rotations 96/96 won with up to four seconds of timing variation.')
  if(full){
    const bus=partitions.reduce((n,p)=>n+p.bus,0)
    console.log('Static deployments with a bus: 0/'+bus+' won.')
    const won=partitions.reduce((n,p)=>n+p.won,0)
    const attempts=partitions.reduce((n,p)=>n+p.attempts,0)
    const ticks=partitions.reduce((n,p)=>n+p.ticks,0)
    const checks=partitions.reduce((n,p)=>n+p.checks,0)
    console.log('Matched 6 replays at three speeds. Checked 48 runs, '+ticks+' ticks and '+checks+' positions.')
    console.log('Reacting to the first counter or capture and fatigue indicators: '+won+'/'+attempts+' won.')
  }
}
if(import.meta.main){
  const full=Bun.argv.includes('--full')
  if(Bun.argv[2]==='--part')console.log(JSON.stringify(partition(Number(Bun.argv[3]),full)))
  else await audit(full)
}
