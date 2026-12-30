const assert=require('node:assert/strict'),{fork}=require('node:child_process'),WS=require('ws')
const child=fork('./server.js',[],{silent:true,env:{...process.env,HOST:'127.0.0.1',PORT:'0'}})
const timeout=setTimeout(()=>{child.kill();throw Error('timeout')},20000)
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
  a.send(JSON.stringify([Math.max(-1,Math.min(1,x/180)),1,x/d,y/d]))
  b.send('[0,1,0,0]')
 }))
 assert(respawn)
 const rest=await Promise.all(Array.from({length:8},open))
 const extra=new WS(url)
 await new Promise(resolve=>extra.once('close',(n)=>{assert.equal(n,1008);resolve()}))
 assert.equal(new Set([a,b,...rest].map(s=>s.id)).size,10)
 console.log('PASS live hits, knockout, score, respawn, 10 players and full room rejection')
 }finally{clearTimeout(timeout);child.kill()}
})
