const http=require('node:http'), fs=require('node:fs'), {WebSocketServer}=require('ws')
const files={'/arena.js':['arena.js','text/javascript'],'/motion.js':['motion.js','text/javascript'],'/match.js':['match.js','text/javascript'],'/match.css':['match.css','text/css'],'/hq.css':['hq.css','text/css'],'/vista.js':['vista.js','text/javascript'],'/light.js':['light.js','text/javascript'],'/':['index.html','text/html; charset=utf-8'],'/game.wasm':['game.wasm','application/wasm']}
for(const id of ['babadul','topenaldo','vasmool','boroi','gojor'])files['/'+id+'.jpg']=[id+'.jpg','image/jpeg']
for(const name of ['sand','vault','pass'])files['/'+name+'.png']=[name+'.png','image/png']
const server=http.createServer((req,res)=>{
 const file=Object.hasOwn(files,req.url.split('?')[0])&&files[req.url.split('?')[0]]
 if(!file)return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':file[1],'Cache-Control':file[1].startsWith('image/')?'public, max-age=86400':'no-store'})
 fs.createReadStream(__dirname+'/public/'+file[0]).pipe(res)
})
const w=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(__dirname+'/public/game.wasm'))).exports
const rooms=new Map()
const {arenas,maps,step,reset,player,clamp}=require(__dirname+'/public/arena.js')(w)
const sockets=new WebSocketServer({server,maxPayload:512})
sockets.on('connection',(s,req)=>{
 req.socket.setNoDelay(true)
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


