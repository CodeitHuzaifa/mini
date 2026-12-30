const assert=require('node:assert/strict'),{fork}=require('node:child_process'),WS=require('ws')
const child=fork('./server.js',[],{silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0'}})
const timeout=setTimeout(()=>{child.kill();throw Error('timeout')},30000)
child.stderr.pipe(process.stderr)
child.stdout.once('data',async line=>{
 const url='ws://127.0.0.1:'+String(line).trim().split(' ').pop()+'/?room=testroom'
 const open=()=>new Promise(resolve=>{
  const s=new WS(url)
  s.on('message',data=>{const m=JSON.parse(data);if(m.id){s.id=m.id;resolve(s)}})
 })
 try{
 const a=await open(),b=await open()
 let dead=false,respawn=false
 await new Promise(resolve=>a.on('message',data=>{
  const {p}=JSON.parse(data),q=p.find(v=>v.id===b.id),me=p.find(v=>v.id===a.id)
  if(!q)return
  if(q.dead)dead=true
  if(dead&&!q.dead&&q.hp===100&&me.score>=1){respawn=true;resolve()}
  const x=q.x-me.x,y=q.y-me.y,d=Math.hypot(x,y)||1
  a.send(JSON.stringify([0,-1,x/d,y/d]))
  b.send('[0,-1,0,0]')
 }))
 assert(respawn)
 const rest=await Promise.all(Array.from({length:8},open))
 const extra=new WS(url)
 await new Promise(resolve=>extra.once('close',(n)=>{assert.equal(n,1008);resolve()}))
 assert.equal(new Set([a,b,...rest].map(s=>s.id)).size,10)
 console.log('PASS live hits, knockout, score, respawn, 10 players and full room rejection')
// A held input is refreshed by the browser. Stale input expires after 950 ms.
function hold(s,msg){
 clearInterval(s.repeat)
 s.send(msg)
 s.repeat=setInterval(()=>s.send(msg),240)
 s.once('close',()=>clearInterval(s.repeat))
}
const names=['Babadul','Maithoo','Topenaldo','Vasmool','Boroi','Rifat Gojor','Molla Pong','Daddyzifa']
const room='ws://127.0.0.1:'+String(line).trim().split(' ').pop()+'/?room=checks&hero='
const checks=await Promise.all([...names, names[0]].map((_,i)=>new Promise(resolve=>{
 const s=new WS(room+(i%8))
 s.on('message',data=>{
  const m=JSON.parse(data)
  if(m.id){s.id=m.id;resolve(s);hold(s,'[0,-1,0,0,0]')}
  else s.last=m
 })
})))
await new Promise(resolve=>setTimeout(resolve,3200))
for(const [i,s] of checks.entries()){
 const p=s.last.p.find(q=>q.id===s.id)
 assert.equal(p.hero,i%8)
 assert(p.name.startsWith(names[i%8]))
 assert(p.jet&&p.y===22)
 s.close()
}
assert.equal(new Set(checks[0].last.p.map(p=>p.name)).size,9)
console.log('PASS eight fixed characters, duplicate labels and sustained flight')
const pair=await Promise.all([0,1].map(i=>new Promise(resolve=>{
 const s=new WS(room.replace('checks','healing')+i)
 s.on('message',data=>{
  const m=JSON.parse(data)
  if(m.id){s.id=m.id;hold(s,'[0,-1,0,0,0]');resolve(s)}
  else s.last=m
 })
})))
const [attacker,target]=pair
const victim=()=>target.last?.p.find(q=>q.id===target.id)
const waitFor=async test=>{while(!test())await new Promise(resolve=>setTimeout(resolve,10))}
await waitFor(()=>victim()?.safe===0)
async function shot(hp){
 hold(attacker,'[0,-1,1,0,1]')
 await waitFor(()=>attacker.last.events.some(e=>e[0]===0&&e[3]===attacker.id))
 hold(attacker,'[0,-1,1,0,0]')
 await waitFor(()=>victim().hp===hp)
}
await shot(75)
await new Promise(resolve=>setTimeout(resolve,1200))
await shot(50)
const start=Date.now()
await waitFor(()=>victim().hp>50)
assert(Date.now()-start>4550&&Date.now()-start<5500)
console.log('PASS regeneration started after last hit in',Date.now()-start,'ms')
await waitFor(()=>victim().hp===100)
console.log('PASS full recovery')
attacker.send('throw')
await waitFor(()=>target.last.g.length===1)
attacker.send('throw')
await waitFor(()=>target.last.events.some(e=>e[0]===4))
assert.equal(target.last.g.length,0)
assert(target.last.p.find(p=>p.id===attacker.id).grenade>0)
hold(attacker,'[0,-1,-1,0,1]')
let count=0
attacker.on('message',msg=>{count+=JSON.parse(msg).events.filter(e=>e[0]===0&&e[3]===attacker.id).length})
await new Promise(resolve=>setTimeout(resolve,2600))
assert(count>=22)
console.log('PASS fuse, cooldown and continuous fire',count)

 }finally{clearTimeout(timeout);child.kill()}
})
