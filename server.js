const http=require('node:http'), fs=require('node:fs'), {WebSocketServer}=require('ws')
const files={'/':['index.html','text/html; charset=utf-8'],'/game.wasm':['game.wasm','application/wasm']}
for(const id of ['babadul','topenaldo','vasmool','boroi','gojor'])files['/'+id+'.jpg']=[id+'.jpg','image/jpeg']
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
const arenas=[canyon,canyon.map(([x,a,b])=>[1840-x-40*(a.length-1),a.slice().reverse(),b.slice().reverse()])]
const maps=arenas.map(bake)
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
 const solid=(x,y)=>x<6||x>1834||y<6||r.map.some(([l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h)
 r.g=r.g.filter(g=>{
  g.vy+=780*dt
  for(let i=0;i<2;i++){
   const x=g.x+g.vx*dt/2,y=g.y+g.vy*dt/2
   if(solid(x,g.y))g.vx*=-.54
   else g.x=x
   if(solid(g.x,y)){g.vy*=-.46;g.vx*=.75}
   else g.y=y
  }
  if(--g.fuse)return true
  r.events.push([4,g.x,g.y,g.id])
  for(const p of r.p){
   const dx=p.x-g.x,dy=p.y-g.y,d=Math.hypot(dx,dy)
   if(d>146||p.dead||p.safe)continue
   let clear=true
   for(let k=4;k<d;k+=4)if(solid(g.x+dx*k/d,g.y+dy*k/d)){clear=false;break}
   if(clear)hurt(r,p,g.id,d<57?4:d<104?3:1)
  }
  return false
 })
}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function spawn(p){
 Object.assign(p,{x:[450,720,1120,1410,180,600,1250,820,80,1500][((p.slot||0)+(p.deaths||0)*3)%10],y:115,healDelay:0,grenade:0,throwing:false,jet:false,vx:0,vy:0,hp:100,dead:0,safe:60,cool:0,ax:1,ay:0})
 if(p.x>850&&p.x<1010)p.x=1050
}
function reset(r){
 r.arena=r.arena===0?1:0;r.map=maps[r.arena];r.g=[]
 r.events=[];r.b=[];r.time=5400;r.end='';r.tick=0
 for(const p of r.p){spawn(p);p.score=0}
}
function player(r,hero,bot=false){
 const name=names[hero]
 let suffix=1,slot=0
 while(r.p.some(p=>p.name===(suffix===1?name:name+' #'+suffix)))suffix++
 while(r.p.some(p=>p.slot===slot))slot++
 const p={id:++r.seq,slot,hero,name:suffix===1?name:name+' #'+suffix,bot,score:0}
 spawn(p);r.p.push(p);return p
}
function step(r){
 if(r.end)return
 r.tick++
 for(const p of r.p){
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
  if(p.throwing){
   p.throwing=false
   if(!p.grenade){
    p.grenade=240;p.safe=0
    r.g.push({id:p.id,x:p.x,y:p.y,vx:p.ax*470,vy:p.ay*470-180,fuse:84})
    r.events.push([5,p.x,p.y,p.id])
   }
  }
  p.safe=Math.max(0,p.safe-1)
  if(p.bot&&Math.abs(p.vx)<8&&Math.abs(mx)>.2)p.lift=40
  if(p.bot&&p.lift>0){my=-1;p.lift--}
  if(p.bot&&p.y>800&&r.tick%180<80)my=-1
  p.jet=my<-.16
  if(p.healDelay>0)p.healDelay--
  else if(p.hp<100&&r.tick%3===0)p.hp++
  p.vx=w.velocity(p.vx,mx,0,dt)
  p.vy=w.velocity(p.vy,p.jet?my*1.52:Math.max(my,0),910,dt)
  p.x=clamp(w.advance(p.x,p.vx,dt),14,1826)
  for(const [x,y,l,h] of r.map)if(p.y+24>y&&p.y-22<y+h&&p.x+14>x&&p.x-14<x+l){
   if(p.y+24-y<=12&&p.vy>=0){p.y=y-24;continue}
   p.x=p.vx>0?x-14:x+l+14;p.vx=0
  }
  p.y=clamp(w.advance(p.y,p.vy,dt),22,966)
  for(const [x,y,l,h] of r.map)if(p.x+14>x&&p.x-14<x+l&&p.y+24>y&&p.y-22<y+h){
   p.y=p.vy>0?y-24:y+h+22;p.vy=0
  }
  if(p.y===22||p.y===966)p.vy=0
  if(p.grenade)p.grenade--
  const d=Math.hypot(ax,ay)
  p.cool--
  if(d>.15){
   p.ax=ax/d;p.ay=ay/d
   if(fire&&p.cool<=0){
    r.events.push([0,p.x,p.y,p.id])
    p.cool=p.bot?14:6;p.safe=0
    r.b.push({id:p.id,x:p.x,y:p.y,vx:p.ax*1350,vy:p.ay*1350,life:45,travel:0})
   }
  }
 }
 explosives(r)
 r.b=r.b.filter(b=>{
  // Sweep the barrel on launch so a shot cannot skip nearby cover.
  const steps=b.travel===0?8:3
  for(let i=0;i<steps;i++){
  b.x=w.advance(b.x,b.vx,dt/3);b.y=w.advance(b.y,b.vy,dt/3);b.travel+=7.5
  if(r.map.some(([x,y,l,h])=>b.x>=x&&b.x<=x+l&&b.y>=y&&b.y<=y+h)){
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
 const best=Math.max(...r.p.map(p=>p.score))
 if(!--r.time||best>=8){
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
  const r={seq:0,p:[],clients:new Map(),inputs:new Map()}
  reset(r);rooms.set(code,r)
 }
 const r=rooms.get(code)
 if(r.clients.size>=10)return s.close(1008,'Room full')
 const pick=url.searchParams.get('hero')
 const p=player(r,/^[0-7]$/.test(pick||'')?Number(pick):r.clients.size%8)
 r.clients.set(s,p)
 if(r.clients.size===1&&url.searchParams.has('solo'))for(const i of [1,3,6])player(r,(p.hero+i)%8,true)
 if(r.clients.size===2){r.p=r.p.filter(q=>!q.bot);reset(r)}
 s.send(JSON.stringify({id:p.id,arenas,maps}))
 s.on('error',()=>s.terminate())
 let windowStart=performance.now(),messages=0
 s.on('message',data=>{
  if(performance.now()-windowStart>=1000){windowStart=performance.now();messages=0}
  if(++messages>180)return s.close(1008,'Too many inputs')
  if(data.toString()==='throw'&&!p.dead&&!r.end&&r.p.length>1){p.throwing=true;return}
  if(data.toString()==='again'&&r.end){reset(r);return}
  try{
   const a=JSON.parse(data)
   if(Array.isArray(a)&&(a.length===4||a.length===5)&&a.every(Number.isFinite))r.inputs.set(p.id,a.map(v=>clamp(v,-1,1)))
  }catch{}
 })
 s.on('close',()=>{
  r.clients.delete(s);r.inputs.delete(p.id);r.p=r.p.filter(q=>q!==p)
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
  if(r.p.length>1)step(r)
  if(tick%3===0){

   const msg=JSON.stringify({events:r.events.splice(0),arena:r.arena,g:r.g,p:r.p,b:r.b,time:r.time,end:r.end})
   for(const s of r.clients.keys())if(s.readyState===1&&s.bufferedAmount<65536)s.send(msg)
  }
 }
 }
},8)
server.listen(process.env.PORT||3055,process.env.HOST||'127.0.0.1',()=>console.log('Driftbell listening',server.address().port))
