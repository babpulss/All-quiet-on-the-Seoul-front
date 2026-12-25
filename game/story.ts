export type Voice={file:string,start:number,length:number,words:string}
const take=(file:string,start:number,end:number,words:string):Voice=>({file,start,length:end-start,words})
// The first 24 seconds of command.mp3 follow the briefing clock. The map
// and the captions use the same marks, even when speech is disabled.
export const briefTime={
  statue:2.1,sites:5.8,center:7.48,east:9.14,
  reserve:11.4,fourth:13.38,support:15.3,objective:18.7,report:24
}
export const voice:Record<string,Voice>={
  open:take('memo',0,5.23,'그날이요? 참 이상하죠. 그렇게 사람이 많았는데 딱 한 명이 생각나요.'),
  all:take('memo',5.75,11.56,'노란 잠바 입은 사람 있잖아요. 그 사람도 결국 저쪽으로 건너갔어요.'),
  part:take('memo',12.19,17.62,'노란 잠바요. 교대하러 갈 때도 거기 몇 명이 남아 있었거든요.'),
  none:take('memo',18.06,23.22,'노란 잠바 입은 사람이요. 뒤돌아서는 것까진 봤는데요.'),
  watch:take('memo',23.93,27.86,'글쎄요, 그땐 자꾸 시계만 봤던 것 같아요.'),
  may2:take('archive',0,9.72,'5월 2일 밤, 청계광장에 촛불이 켜졌습니다. 광우병이 걱정된다며 미국산 쇠고기 수입에 반대하러 나온 시민은 만여 명이었습니다.'),
  may29:take('archive',9.98,17.63,'한 달도 안 돼서 집회는 서울광장까지 번졌고, 밤이 되자 사람들은 차도로 걸어 나왔습니다.'),
  june1:take('archive',17.92,25.43,'6월 첫날 새벽, 행진을 막아선 경찰과 시위대가 부딪쳤습니다. 물대포도 등장했습니다.'),
  june10:take('archive',25.86,35.68,'그리고 아흐레 뒤, 서울 한복판에 컨테이너로 쌓은 벽이 생겼습니다. 그날 저녁, 그 벽 앞에 모인 사람들은 노래를 불렀습니다.'),
  map:take('command',0,5.56,'지도에 주목하라. 이순신 장군 동상 아래, 여기.'),
  sites:take('command',briefTime.sites,11.25,'서쪽은 계단, 중앙은 횡단보도, 동쪽은 지하철 입구다.'),
  reserve:take('command',briefTime.reserve,briefTime.objective,'한 소대씩 배치하라. 4소대는 대기하라. 지원이 필요한 곳은 현장에서 판단하라.'),
  objective:take('command',briefTime.objective,23.55,'교대는 밤 아홉 시. 그때까지 두 곳을 확보하라.'),
  call:take('command',24,25.66,'3소대, 들리나?'),
  minute:take('command',26.1,28.54,'교대까지 1분 남았다!'),
  rally:take('orders',0.34,1.79,'방패 붙여!'),
  advance:take('orders',2.12,3.72,'지금이야! 밀어!'),
  drive:take('orders',4.1,5.71,'버스 들어와!'),
  hold:take('orders',6.22,7.77,'버텨!'),
  heave:take('orders',8.05,9.78,'하나, 둘! 밀어!'),
  form:take('orders',10.2,11.86,'대열 잡아!'),
  one:take('one',0,1.72,'예, 1소대 잘 들립니다.'),
  start:take('one',2.08,4.49,'중앙으로 몰립니다. 저기 보세요!'),
  west:take('one',4.99,8.14,'왼쪽이 밀립니다! 한 줄만 더 붙여 주세요!'),
  tired:take('one',8.39,11.28,'본부, 우리 애들 좀 바꿔 주십시오.'),
  westWarn:take('one',11.55,13.78,'다시 옵니다! 왼쪽입니다!'),
  two:take('two',0,1.58,'2소대 듣고 있습니다.'),
  lostB:take('two',2.03,6.74,'본부, 중앙이 뚫렸습니다! 지금 횡단보도까지 올라왔습니다!'),
  capture:take('two',7.1,9.34,'됐습니다! 중앙 다시 잡았습니다!'),
  dense:take('two',9.69,12.98,'잠깐만요. 여기 사람들 끼었어요!'),
  centerWarn:take('two',13.28,15.56,'중앙으로 또 올라옵니다!'),
  reply:take('three',0,2.42,'예, 들립니다. 잠깐만요.'),
  out:take('three',3.06,6.21,'아뇨, 저 사람들 지금 집에 가려는 거예요.'),
  first:take('three',6.56,8.68,'한 분 빠져나갔습니다!'),
  clear:take('three',9,12.17,'본부, 여기는 3소대. 이상 없습니다.'),
  handover:take('three',12.54,15.37,'3소대, 교대 인원 도착했습니다.'),
  collapsed:take('three',15.78,18.99,'본부! 세 군데 다 뚫렸습니다!'),
  east:take('three',19.23,22.41,'오른쪽입니다! 여기 지원 좀 보내 주세요!')
}
// Break at the actor's breaths, relative to each recorded line. Keep the
// text itself in one place so radio and film captions cannot diverge.
const beats:Record<string,[number,string][]>={
  open:[[2.45,'그렇게']],
  may2:[[3.57,'광우병이'],[7.12,'나온 시민은']],
  may29:[[4,'밤이 되자']],
  june1:[[1.52,'행진을'],[5,'물대포도']],
  june10:[[1.5,'서울 한복판에'],[5.52,'그날 저녁,']],
  map:[[briefTime.statue,'이순신']],
  sites:[[briefTime.center-briefTime.sites,'중앙은'],[briefTime.east-briefTime.sites,'동쪽은']],
  reserve:[[briefTime.fourth-briefTime.reserve,'4소대는'],[briefTime.support-briefTime.reserve,'지원이']],
  objective:[[2.08,'그때까지']],
  lostB:[[2.27,'지금 횡단보도']]
}
export function captionAt(key:string,t:number){
  const line=voice[key]
  if(!line||t<0||t>=line.length)return ''
  const words=line.words
  let start=0
  for(const [at,phrase] of beats[key]??[]){
    const cut=words.indexOf(phrase,start)
    if(cut<0)continue
    if(t<at)return words.slice(start,cut).trim()
    start=cut
  }
  return words.slice(start)
}
export const signals:Record<string,string>={
  start:'start',turn:'out',minute:'minute',call:'call',reply:'reply',firstHome:'first',crowded:'dense',
  fatigue:'tired',busDrive:'drive'
}
export type Cue={at:number,to:number,art:string,voice:string,date:string,title:string,credit:string}
const cue=(at:number,to:number,art:string,voice:string,date:string,title:string,credit:string):Cue=>({at,to,art,voice,date,title,credit})
export const prologue=[
  cue(0,5.5,'memory','open','','','가상 회고  ·  화면 재구성'),
  cue(5.5,15.5,'cups','may2','2008. 05. 02.','청계광장에 켜진 첫 촛불','MBC 뉴스투데이 5.3  ·  화면 재구성'),
  cue(15.5,23.5,'avenue','may29','2008. 05. 29.','광장에서 거리로','MBC 뉴스데스크 5.29  ·  화면 재구성'),
  cue(23.5,31.5,'water','june1','2008. 06. 01.','새벽까지 이어진 대치','MBC 뉴스데스크 6.1  ·  화면 재구성'),
  cue(31.5,42,'crane','june10','2008. 06. 10.','세종로에 세워진 벽','MBC 뉴스데스크 6.10  ·  화면 재구성'),
  cue(42,43.9,'tv','one','','','가상 작전'),
  cue(43.9,45.6,'tv','two','','','가상 작전'),
  cue(45.6,47.5,'tv','call','','','가상 작전'),
  cue(47.5,52,'title','reply','','','')
]
export const brief=[
  cue(0,briefTime.sites,'map','map','18:30','세종로 사거리','가상 작전'),
  cue(briefTime.sites,briefTime.reserve,'map','sites','18:30','소대별 담당 구역','가상 작전'),
  cue(briefTime.reserve,briefTime.objective,'map','reserve','18:30','4소대는 예비대','가상 작전'),
  cue(briefTime.objective,briefTime.report,'map','objective','18:30','21시까지 두 곳 확보','가상 작전'),
  cue(briefTime.report,29,'map','lostB','20:53:50','중앙 횡단보도 상실','현장 인계')
]
export function atTime(cues:Cue[],seconds:number){return cues.find(c=>seconds>=c.at&&seconds<c.to)}
export const sources=[
  ['05.03','MBC 뉴스투데이','1만여 명 촛불집회','nwtoday/article/2160998_30615'],
  ['05.29','MBC 뉴스데스크','촛불시위 현장 중계','nwdesk/article/2171362_30609'],
  ['06.01','MBC 뉴스데스크','반정부 구호 확산','nwdesk/article/2172180_30609'],
  ['06.10','MBC 뉴스데스크','꽉 막힌 도심','nwdesk/article/2175612_30609'],
  ['06.10','MBC 뉴스데스크','이 시각 촛불집회','nwdesk/article/2175626_30609'],
  ['06.11','MBC 뉴스데스크','6.10 촛불집회, 비폭력으로 끝났다','nwdesk/article/2176084_30609'],
  ['2015','주간경향','세종로 네거리 자료사진','https://weekly.khan.co.kr/article/201510281016571'],
  ['06.10','오마이뉴스','촛불대행진 현장 중계','https://www.ohmynews.com/NWS_Web/Mobile/at_pg.aspx?CNTN_CD=A0000923829']
].map(([date,outlet,title,url])=>({date,outlet,title,url:url.startsWith('https:')?url:'https://imnews.imbc.com/replay/2008/'+url+'.html'}))

import type {Game} from './world'
export type Reel='opening'|'brief'|'end'
export const lengths:Record<Reel,number>={opening:52,brief:29,end:30}
export const cut=(t:number)=>t<5?'freeze':t<16?'paper':t<23?'recall':t<30?'record':'log'
export const chapter=(reel:Reel)=>reel==='opening'?'brief':reel==='brief'?'plan':'log'
export function report(g:Game){
  const count=g.zones.filter(z=>z.held).length
  const result=g.end==='collapse'?'조기 종료':count>=2?'교대 완료':'임무 미완'
  return [result,count+'곳 확보',g.turned?'귀가 '+g.homes+' / 12명':'',
    g.injuries?'시민 구호 '+g.injuries+'건':'',g.broken.some(Boolean)?'시설 파손 '+g.broken.filter(Boolean).length+'곳':''].filter(Boolean).join('  ·  ')
}
export function speaker(line:string){
  const file=voice[line]?.file
  return file==='memo'?'회고 대원':file==='archive'?'기록자':file==='command'||file==='orders'?'지휘관':
    file==='one'?'1소대':file==='two'?'2소대':file==='three'?'3소대':''
}
