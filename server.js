const http=require('node:http'), fs=require('node:fs'), {WebSocketServer}=require('ws')
const files={'/match.js':['match.js','text/javascript'],'/match.css':['match.css','text/css'],'/hq.css':['hq.css','text/css'],'/vista.js':['vista.js','text/javascript'],'/light.js':['light.js','text/javascript'],'/':['index.html','text/html; charset=utf-8'],'/game.wasm':['game.wasm','application/wasm']}
for(const id of ['babadul','topenaldo','vasmool','boroi','gojor'])files['/'+id+'.jpg']=[id+'.jpg','image/jpeg']
for(const name of ['sand','vault','pass'])files['/'+name+'.png']=[name+'.png','image/png']
const server=http.createServer((req,res)=>{
 const file=Object.hasOwn(files,req.url.split('?')[0])&&files[req.url.split('?')[0]]
 if(!file)return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':file[1],'Cache-Control':'no-store'})
 fs.createReadStream(__dirname+'/public/'+file[0]).pipe(res)
})
const w=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(__dirname+'/public/game.wasm'))).exports
const names=['Babadul','Maithoo','Topenaldo','Vasmool','Boroi','Rifat Gojor','Molla Pong','Daddyzifa']
const rooms=new Map(),dt=1/60
// Each rock has an upper and lower contour spaced 40 world units apart.
const canyon=[
 [0,[268,242,260,305,327,345,360,393,409],[600,592,550,546,518,503,521,498,444]],
 [408,[374,342,311,261,253,273,309,321,285,302],[444,488,512,468,430,401,416,407,382,352]],
 [860,[0,0,0,0,0],[281,353,406,336,228]],
 [1080,[353,326,317,275,235,242,267,307,325],[409,474,462,432,394,408,463,449,396]],
 [1510,[397,366,335,344,300,268,247,262,293,305],[457,521,551,527,507,523,567,548,557,559]],
 [222,[727,708,684,671,639,590,616,668,703,717,691],[788,824,859,868,852,818,836,849,831,794,756]],
 [709,[598,562,549,573,614,630,618,582,556,528,558,607],[666,730,779,785,751,783,806,762,733,748,711,667]],
 [1260,[700,668,643,601,585,614,668,657,690,722],[756,798,815,857,837,813,822,838,792,767]],
 [0,Array.from({length:47},(_,i)=>Math.round(925-48*Math.cos(i*.65)-95*Math.cos(i*.26)**10)),Array(47).fill(1120)]
]
function bake(rocks){
 const strips=[]
 for(const [left,top,base] of rocks)for(let i=0;i<top.length-1;i++)for(let j=0;j<5;j++){
  const at=a=>a[i]+(a[i+1]-a[i])*(j+.5)/5
  strips.push([left+i*40+j*8,at(top),8,at(base)-at(top)])
 }
 return strips
}
// Outer caverns, opposing stepped walls, open cross and a suspended center block.
function slab(x,y,width,height){
 const n=width/40+1
 return [x,Array(n).fill(y),Array(n).fill(y+height)]
}
const walls=[
 slab(320,216,440,48),slab(712,264,40,84),slab(752,300,80,48),
 slab(792,348,40,84),slab(472,384,240,48),slab(472,432,40,126),
 slab(312,558,200,48),slab(312,606,40,132),
 slab(472,690,280,48),slab(712,606,40,84),slab(752,606,80,48),
 slab(792,546,40,60),slab(312,806,520,48)
]
const mirror=([x,a,b])=>[1840-x-40*(a.length-1),a.slice().reverse(),b.slice().reverse()]
const temple=[
 ...walls,...walls.map(mirror),slab(880,465,80,40),
 [0,[245,220,235,280,311,315,300],[390,385,357,350,364,374,353]],
 [0,[595,610,644,639,611,579,567],[755,745,722,714,690,702,685]],
 [1600,[320,295,310,334,295,261,235],[386,410,399,411,398,406,366]],
 [1600,[590,569,550,593,625,615,582],[702,716,737,736,726,719,713]],
 slab(0,990,1840,130)
]
const dunes=[
 [0,[280,252,238,256,297,349,385,413,430],[565,542,521,504,492,491,478,494,478]],
 [440,[339,292,265,249,276,319,363,405,459,499],[417,399,382,389,400,436,482,521,556,563]],
 [856,[0,0,0,0,0,0,0,0],[148,210,266,310,357,392,423,401]],
 [936,[504,517,548,574,600,624,641,637,611,589,544,513,501],[604,635,642,668,698,712,734,753,739,709,669,631,573]],
 [1240,[261,256,291,356,404,418,394,348,298,269,268,309,372,403,422,409],[345,371,410,443,469,506,511,498,460,431,409,428,462,505,504,483]],
 [0,[739,715,705,697,690,653,626,586,562,577,601,623,636,652,690,727,758,770,744,686],[838,820,802,785,774,747,719,695,674,686,717,735,756,775,803,823,842,858,839,790]],
 [1540,[718,653,616,590,619,658,675,657,651],[811,779,746,718,724,766,794,803,786]],
 slab(0,990,1840,130)
]
const arenas=[dunes,temple,canyon]
const maps=arenas.map(bake)
// Bin the strips once instead of scanning the entire map for every projectile substep.
const bins=maps.map(map=>Array.from({length:58},(_,i)=>map.filter(([x,y,l])=>x+l>=i*32-16&&x<=(i+1)*32+16)))
const nearby=(r,x)=>bins[r.arena][Math.max(0,Math.min(57,Math.floor(x/32)))]
const blocked=(r,x,y)=>nearby(r,x).some(([l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h)
function hurt(r,p,id,amount){
 for(let i=0;i<amount;i++)p.hp=w.damage(p.hp)
 p.healDelay=300
 r.events.push([p.hp?2:3,p.x,p.y,id,p.id])
 if(!p.hp){
  p.dead=120;p.deaths=(p.deaths||0)+1
  const owner=r.p.find(q=>q.id===id)
  if(owner&&owner!==p)owner.score++
 }
}
function explosives(r){
 const solid=(x,y)=>x<6||x>1834||y<6||blocked(r,x,y)
 r.g=r.g.filter(g=>{
  g.vy=w.fall(g.vy,dt)
  for(let i=0;i<2;i++){
   const x=g.x+g.vx*dt/2,y=g.y+g.vy*dt/2
   if(solid(x,g.y))g.vx=w.rebound(g.vx,0)
   else g.x=x
   if(solid(g.x,y)){g.vy=w.rebound(g.vy,1);g.vx*=.76}
   else g.y=y
  }
  if(--g.fuse)return true
  r.events.push([4,g.x,g.y,g.id])
  for(const p of r.p){
   const dx=p.x-g.x,dy=p.y-g.y,d=Math.hypot(dx,dy)
   if(d>146||p.dead||p.safe)continue
   let clear=true
   for(let k=4;k<d;k+=4)if(solid(g.x+dx*k/d,g.y+dy*k/d)){clear=false;break}
   if(clear)hurt(r,p,g.id,w.blast(d))
  }
  return false
 })
}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function spawn(p){
 Object.assign(p,{x:[450,720,1120,1410,180,600,1250,800,80,1500][((p.slot||0)+(p.deaths||0)*3)%10],y:115,healDelay:0,grenade:0,throwing:false,jet:false,vx:0,vy:0,hp:100,dead:0,safe:60,cool:0,ax:1,ay:0})
 if(p.x>835&&p.x<1150)p.x=1170
}
function reset(r){
 r.arena=((r.arena??-1)+1)%arenas.length;r.map=maps[r.arena];r.g=[]
 r.events=[];r.b=[];r.inputs.clear();r.final=null;r.time=r.duration*60;r.end='';r.tick=0
 for(const p of r.p){p.deaths=0;spawn(p);p.score=0}
}
function player(r,hero,bot=false){
 const name=names[hero]
 let suffix=1,slot=0
 while(r.p.some(p=>p.name===(suffix===1?name:name+' #'+suffix)))suffix++
 while(r.p.some(p=>p.slot===slot))slot++
 const p={id:++r.seq,slot,hero,name:suffix===1?name:name+' #'+suffix,bot,score:0,deaths:0}
 spawn(p);r.p.push(p);return p
}
function step(r){
 if(r.end)return
 r.tick++
 for(const p of r.p){
  if(r.activity.has(p.id)&&performance.now()-r.activity.get(p.id)>950)r.inputs.delete(p.id)
  if(p.dead){if(!--p.dead)spawn(p);continue}
  let [mx,my,ax,ay,fire=1]=r.inputs.get(p.id)||[0,0,0,0]
  if(p.bot){
   const dist=q=>Math.hypot(q.x-p.x,q.y-p.y)
   const q=r.p.filter(q=>!q.dead&&q!==p).sort((a,b)=>dist(a)-dist(b))[0]
   if(q){
    mx=clamp((q.x-p.x)/250,-1,1)*Math.sign(dist(q)-200)
    my=clamp((q.y-p.y-90+80*Math.sin(r.tick/38+p.id))/200,-1,0)
    if(dist(q)<580){ax=q.x-p.x;ay=q.y-p.y+48*Math.sin(r.tick/20+p.id)}
   }
  }
  const norm=Math.max(1,Math.hypot(mx,my))
  mx/=norm;my/=norm
  const d=Math.hypot(ax,ay)
  if(d>.15){p.ax=ax/d;p.ay=ay/d}
  if(p.throwing){
   const launch=p.throwing;p.throwing=false
   if(!p.grenade){
    p.grenade=210;p.safe=0
    r.g.push({id:p.id,x:p.x,y:p.y,vx:w.launch(launch.x??p.ax,p.vx,launch.power),vy:w.launch(launch.y??p.ay,p.vy,launch.power)-22,fuse:78})
    r.events.push([5,p.x,p.y,p.id])
   }
  }
  p.safe=Math.max(0,p.safe-1)
  if(p.bot&&Math.abs(p.vx)<8&&Math.abs(mx)>.2)p.lift=40
  if(p.bot&&p.lift>0){my=-1;p.lift--}
  if(p.bot&&p.y>800&&r.tick%180<80)my=-1
  p.jet=my<-.14||(!p.grounded&&Math.abs(mx)>.45&&my<.36)
  if(p.healDelay>0)p.healDelay--
  else if(p.hp<100&&r.tick%3===0)p.hp++
  p.vx=w.flight(p.vx,mx,0,+p.jet,dt)
  p.vy=w.flight(p.vy,my,1,+p.jet,dt);p.grounded=false
  p.x=clamp(w.advance(p.x,p.vx,dt),14,1826)
  for(const [x,y,l,h] of nearby(r,p.x))if(p.y+24>y&&p.y-22<y+h&&p.x+14>x&&p.x-14<x+l){
   if(p.y+24-y<=12&&p.vy>=0){p.y=y-24;continue}
   p.x=p.vx>0?x-14:x+l+14;p.vx=0
  }
  p.y=clamp(w.advance(p.y,p.vy,dt),22,966)
  for(const [x,y,l,h] of nearby(r,p.x))if(p.x+14>x&&p.x-14<x+l&&p.y+24>y&&p.y-22<y+h){
   p.grounded=p.vy>0;p.y=p.grounded?y-24:y+h+22;p.vy=0
  }
  if(p.y===22||p.y===966)p.vy=0
  if(p.grenade)p.grenade--
  p.cool--
  if(d>.15){
   if(fire&&p.cool<=0){
    r.events.push([0,p.x,p.y,p.id])
    p.cool=p.bot?14:7;p.safe=0
    const spread=(p.shots||0)%6;p.shots=(p.shots||0)+1
    const drift=[0,-.012,.018,-.021,.008,.014][spread]
    r.b.push({id:p.id,x:p.x,y:p.y,vx:w.shot(p.ax,-p.ay,drift),vy:w.shot(p.ay,p.ax,drift),life:45,travel:0})
   }
  }
 }
 explosives(r)
 r.b=r.b.filter(b=>{
  // Sweep the barrel on launch so a shot cannot skip nearby cover.
  const steps=b.travel===0?8:3
  for(let i=0;i<steps;i++){
  b.x=w.advance(b.x,b.vx,dt/3);b.y=w.advance(b.y,b.vy,dt/3);b.travel+=1280*dt/3
  if(blocked(r,b.x,b.y)){
   r.events.push([1,b.x,b.y,b.id]);return false
  }
  for(const p of r.p){
   if(p.id===b.id||p.dead||p.safe||!w.hit(p.x-b.x,p.y-b.y))continue
   hurt(r,p,b.id,1)
   return false
  }
  }
  return --b.life&&b.x>0&&b.x<1840&&b.y>0&&b.y<990
 })
 if(r.p.length<2)return
 const best=Math.max(...r.p.map(p=>p.score))
 if(!--r.time||(r.duration===90&&best>=8)){
  r.final=r.p.map(({id,name,hero,bot,score,deaths})=>({id,name,hero,bot,score,deaths}))
  const top=r.p.filter(p=>p.score===best)
  r.end=top.length===1?top[0].name+' wins':'Draw'
 }
}
const sockets=new WebSocketServer({server,maxPayload:512})
sockets.on('connection',(s,req)=>{
 s.on('pong',()=>{s.awaitingPong=false})
 const url=new URL('http://localhost'+req.url),code=url.searchParams.get('room')||''
 if(!/^[a-z0-9]{6,16}$/.test(code||''))return s.close(1008,'Invalid room')
 if(!rooms.has(code)&&rooms.size>=32)return s.close(1013,'Server busy')
 if(!rooms.has(code)){
  const seconds=Number(url.searchParams.get("duration"))
  const r={duration:[300,600].includes(seconds)?seconds:90,seq:0,p:[],clients:new Map(),inputs:new Map(),activity:new Map()}
  r.arena=clamp(Number.parseInt(url.searchParams.get('map'),10)||0,0,arenas.length-1)-1;reset(r);rooms.set(code,r)
 }
 const r=rooms.get(code)
 if(r.clients.size>=10)return s.close(1008,'Room full')
 const pick=url.searchParams.get('hero')
 const p=player(r,/^[0-7]$/.test(pick||'')?Number(pick):r.clients.size%8)
 r.clients.set(s,p)
 if(r.clients.size===1&&url.searchParams.has('solo'))for(const i of [1,3,6])player(r,(p.hero+i)%8,true)
 if(r.clients.size===2&&!r.end){r.p=r.p.filter(q=>!q.bot);r.arena--;reset(r)}
 s.send(JSON.stringify({id:p.id,arenas,maps}))
 s.on('error',()=>s.terminate())
 let windowStart=performance.now(),messages=0
 s.on('message',data=>{
  if(performance.now()-windowStart>=1000){windowStart=performance.now();messages=0}
  if(++messages>180)return s.close(1008,'Too many inputs')
  if(data.toString()==='throw'&&!p.dead&&!r.end){p.throwing={power:1};return}
  if(data.toString()==='again'&&r.end){reset(r);return}
  try{
   const a=JSON.parse(data)
   if(a?.type==='ping'&&Number.isFinite(a.at)){s.send(JSON.stringify({pong:a.at}));return}
   if(a?.type==='lob'&&!p.dead&&!r.end&&[a.x,a.y,a.power].every(Number.isFinite)){
    const n=Math.hypot(a.x,a.y)
    if(n>.01)p.throwing={x:a.x/n,y:a.y/n,power:clamp(a.power,0,1)}
    return
   }
   if(Array.isArray(a)&&(a.length===4||a.length===5)&&a.every(Number.isFinite)){r.inputs.set(p.id,a.map(v=>clamp(v,-1,1)));r.activity.set(p.id,performance.now())}
  }catch{}
 })
 s.on('close',()=>{
  r.clients.delete(s);r.inputs.delete(p.id);r.activity.delete(p.id);r.p=r.p.filter(q=>q!==p)
  if(!r.clients.size)rooms.delete(code)
 })
})
const heartbeat=setInterval(()=>{
 for(const s of sockets.clients){
  if(s.awaitingPong){s.terminate();continue}
  s.awaitingPong=true;s.ping()
 }
},25000)
heartbeat.unref()
let tick=0,last=performance.now(),lag=0
setInterval(()=>{
 const now=performance.now()
 lag+=Math.min(now-last,250)
 last=now
 while(lag>=1000/60){
 lag-=1000/60
 tick++
 for(const r of rooms.values()){
  step(r)
  if(tick%3===0){

   const msg=JSON.stringify({events:r.events.splice(0),arena:r.arena,g:r.g,p:r.p,b:r.b,time:r.time,duration:r.duration,final:r.final,end:r.end,tick:r.tick},(_,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*1000)/1000:v)
   for(const s of r.clients.keys())if(s.readyState===1&&s.bufferedAmount<8192)s.send(msg)
  }
 }
 }
},8)
server.listen(process.env.PORT||3061,process.env.HOST||'127.0.0.1',()=>console.log('Mini Kollan Somiti listening',server.address().port))


