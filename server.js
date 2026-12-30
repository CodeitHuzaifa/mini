const http=require('node:http'), fs=require('node:fs'), {WebSocketServer}=require('ws')
const files={'/':['index.html','text/html; charset=utf-8'],'/game.wasm':['game.wasm','application/wasm']}
const server=http.createServer((req,res)=>{
 const file=Object.hasOwn(files,req.url.split('?')[0])&&files[req.url.split('?')[0]]
 if(!file)return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':file[1],'Cache-Control':'no-store'})
 fs.createReadStream(__dirname+'/public/'+file[0]).pipe(res)
})
const w=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(__dirname+'/public/game.wasm'))).exports
const rooms=new Map(),dt=1/60, platforms=[[70,410,230],[900,410,230],[400,520,400],[460,270,280],[130,170,180],[890,170,180]]
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function spawn(p){
 Object.assign(p,{x:80+Math.random()*1040,y:70+Math.random()*170,vx:0,vy:0,hp:100,dead:0,safe:60,cool:0,ax:1,ay:0})
}
function reset(r){
 r.map=r.map===platforms?[[15,300,270],[915,300,270],[275,465,240],[685,465,240],[445,170,310],[495,590,210]]:platforms
 r.b=[];r.time=5400;r.end='';r.tick=0
 for(const p of r.p){spawn(p);p.score=0}
}
function player(r,name,bot=false){
 const p={id:++r.seq,name,bot,score:0}
 spawn(p);r.p.push(p);return p
}
function step(r){
 if(r.end)return
 r.tick++
 for(const p of r.p){
  if(p.dead){if(!--p.dead)spawn(p);continue}
  let [mx,my,ax,ay]=r.inputs.get(p.id)||[0,0,0,0]
  if(p.bot){
   const dist=q=>Math.hypot(q.x-p.x,q.y-p.y)
   const q=r.p.filter(q=>!q.dead&&q!==p).sort((a,b)=>dist(a)-dist(b))[0]
   if(q){
    mx=clamp((q.x-p.x)/250,-1,1)*Math.sign(dist(q)-200)
    my=clamp((q.y-p.y-90+80*Math.sin(r.tick/38+p.id))/200,-1,0)
    if(dist(q)<580){ax=q.x-p.x;ay=q.y-p.y+48*Math.sin(r.tick/20+p.id)}
   }
  }
  p.safe=Math.max(0,p.safe-1);p.jet=my<-.45
  p.vx=w.velocity(p.vx,mx,0,dt);p.vy=w.velocity(p.vy,my,600,dt)
  p.x=clamp(w.advance(p.x,p.vx,dt),18,1182)
  const old=p.y
  p.y=clamp(w.advance(p.y,p.vy,dt),22,658)
  if(my<.5)for(const [x,y,len] of r.map)
   if(p.x>x&&p.x<x+len&&old<=y-17&&p.y>=y-17){p.y=y-17;p.vy=0}
  if(p.y===22||p.y===658)p.vy=0
  const d=Math.hypot(ax,ay)
  p.cool--
  if(d>.15){
   p.ax=ax/d;p.ay=ay/d
   if(p.cool<=0){
    p.cool=p.bot?24:11;p.safe=0
    r.b.push({id:p.id,x:p.x,y:p.y,vx:p.ax*780,vy:p.ay*780,life:65})
   }
  }
 }
 r.b=r.b.filter(b=>{
  b.x=w.advance(b.x,b.vx,dt);b.y=w.advance(b.y,b.vy,dt)
  for(const p of r.p){
   if(p.id===b.id||p.dead||p.safe||!w.hit(p.x-b.x,p.y-b.y))continue
   p.hp=w.damage(p.hp)
   if(!p.hp){
    p.dead=120
    const owner=r.p.find(q=>q.id===b.id)
    if(owner)owner.score++
   }
   return false
  }
  return --b.life&&b.x>0&&b.x<1200&&b.y>0&&b.y<680
 })
 const best=Math.max(...r.p.map(p=>p.score))
 if(!--r.time||best>=8){
  const top=r.p.filter(p=>p.score===best)
  r.end=top.length===1?top[0].name+' wins':'Draw'
 }
}
const sockets=new WebSocketServer({server,maxPayload:512})
sockets.on('connection',(s,req)=>{
 const url=new URL('http://localhost'+req.url),code=url.searchParams.get('room')||''
 if(!/^[a-z0-9]{6,16}$/.test(code||''))return s.close(1008,'Invalid room')
 if(!rooms.has(code)){
  const r={seq:0,p:[],clients:new Map(),inputs:new Map()}
  reset(r);rooms.set(code,r)
 }
 const r=rooms.get(code)
 if(r.clients.size>=10)return s.close(1008,'Room full')
 const p=player(r,(url.searchParams.get('name')||'').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,12)||'Pilot '+(r.seq+1))
 r.clients.set(s,p)
 if(r.clients.size===1&&url.searchParams.has('solo'))for(const n of ['Kite','Pip','Moss'])player(r,n,true)
 if(r.clients.size===2){r.p=r.p.filter(q=>!q.bot);reset(r)}
 s.send(JSON.stringify({id:p.id,platforms}))
 s.on('error',()=>s.terminate())
 s.on('message',data=>{
  if(data.toString()==='again'&&r.end){reset(r);return}
  try{
   const a=JSON.parse(data)
   if(Array.isArray(a)&&a.length===4&&a.every(Number.isFinite))r.inputs.set(p.id,a.map(v=>clamp(v,-1,1)))
  }catch{}
 })
 s.on('close',()=>{
  r.clients.delete(s);r.inputs.delete(p.id);r.p=r.p.filter(q=>q!==p)
  if(!r.clients.size)rooms.delete(code)
 })
})
let tick=0
setInterval(()=>{
 tick++
 for(const r of rooms.values()){
  if(r.p.length>1)step(r)
  if(tick%3===0){
   const msg=JSON.stringify({platforms:r.map,p:r.p,b:r.b,time:r.time,end:r.end})
   for(const s of r.clients.keys())if(s.readyState===1&&s.bufferedAmount<65536)s.send(msg)
  }
 }
},1000/60)
server.listen(process.env.PORT||3048,process.env.HOST||'127.0.0.1',()=>console.log('Driftbell listening',server.address().port))
