// A solo round advances on the animation clock using the exact server simulation.
// Keep the same input format without a network hop, JSON snapshots or a second timer.
let simulation,predicted=null
function offlineMatch(hero,arena,duration){
 const room={seq:0,p:[],inputs:new Map(),activity:new Map(),arena:arena-1,duration}
 simulation.reset(room)
 const self=simulation.player(room,hero)
 for(const i of [1,3,6])simulation.player(room,(hero+i)%8,true)
 let last=null,acc=0,dirty=true
 const local={
  local:true,readyState:1,bufferedAmount:0,room,
  send(data){
   if(data==='again'){
    if(room.end){simulation.reset(room);dirty=true;last=null}
    return
   }
   if(room.end)return
   if(data==='throw'){if(!self.dead)self.throwing={power:1};return}
   const a=JSON.parse(data)
   if(a.type==='lob'&&!self.dead)self.throwing=a
   else if(Array.isArray(a))room.inputs.set(self.id,a)
  },
  advance(t){
   if(last===null){last=t;acc=0;local.onmessage({local:{id:self.id,arenas:simulation.arenas,maps:simulation.maps}})}
   acc+=Math.max(0,Math.min(100,t-last))*60/1000
   last=t
   while(acc>=1){
    acc--
    if(!room.end){simulation.step(room);dirty=true}
   }
   if(dirty){
    dirty=false
    const {p,b,g,time,arena,end,final,tick}=room
    local.onmessage({local:{p:p.map(q=>({...q})),b,g,time,arena,end,final,tick,duration,events:room.events.splice(0)}})
   }
   state.ahead=room.end?0:acc/60
  }
 }
 return local
}

// Use the server's 60 Hz timeline instead of treating packet arrival time as
// simulation time. Keep a small reserve for bursts and never rewind the clock.
const historyFrames=[]
let cursor=0,drawAt=0,jitter=0,receivedAt=0
function bufferUpdate(m){
 const now=performance.now(),prev=historyFrames.at(-1)
 if(!prev||prev.arena!==m.arena||prev.tick>m.tick||now-receivedAt>1000||prev.end&&!m.end){
  historyFrames.length=0;cursor=m.tick;drawAt=now;predicted=null;jitter=0
 }else if(m.tick===prev.tick)return
 else{
  const diff=now-receivedAt-(m.tick-prev.tick)*1000/60
  jitter+=.12*(Math.min(160,Math.abs(diff))-jitter)
 }
 receivedAt=now
 historyFrames.push(m)
 if(historyFrames.length>14)historyFrames.shift()
}
function sampleScene(t){
 if(!state||ws.local||state.end||historyFrames.length<2)return state
 const frames=historyFrames,latest=frames.at(-1)
 const elapsed=Math.max(0,Math.min(100,t-drawAt))
 drawAt=t
 const reserve=Math.min(8,2.2+jitter*.085)
 const speed=1+Math.max(-.18,Math.min(.24,(latest.tick-cursor-reserve)*.045))
 cursor=Math.max(frames[0].tick,latest.tick-15,Math.min(latest.tick+5,cursor+elapsed*.06*speed))
 let i=1
 while(i<frames.length&&frames[i].tick<cursor)i++
 if(i===frames.length)return {...latest,ahead:(cursor-latest.tick)/60}
 const a=frames[i-1],b=frames[i],u=(cursor-a.tick)/(b.tick-a.tick)
 function between(p,q){
  if(!q||p.dead||q.dead||Math.abs(q.x-p.x)+Math.abs(q.y-p.y)>180)return p
  return {...p,x:p.x+(q.x-p.x)*u,y:p.y+(q.y-p.y)*u}
 }
 return {
  p:a.p.filter(p=>p.id!==me).map(p=>between(p,b.p.find(q=>q.id===p.id))).concat(state.p.filter(p=>p.id===me)),
  b:a.b.map(p=>between(p,b.b.find(q=>q.id===p.id&&q.serial===p.serial))),
  g:a.g.map(p=>between(p,b.g.find(q=>q.id===p.id)))
 }
}

// Simulate the local pilot immediately, including terrain collisions. Reconcile
// smoothly against a recent server position projected by measured travel time.
function localPilot(p,t){
 if(!p||p.dead||!playing){predicted=null;return p}
 if(ws.local)return {...p,x:p.x+p.vx*state.ahead,y:p.y+p.vy*state.ahead}
 if(!predicted||t-predicted.t>300||predicted.deaths!==p.deaths){
  predicted={...p,t}
 }
 const q=predicted,dt=Math.min(.067,Math.max(0,(t-q.t)/1000))
 q.t=t
 const len=Math.max(1,Math.hypot(localX,localY))
 const x=localX/len,y=localY/len
 const age=Math.max(0,(t-stamp)/1000)
 const lag=Math.min(.20,rtt/2000+age)
 const dx=p.x+p.vx*lag-q.x,dy=p.y+p.vy*lag-q.y
 const error=Math.hypot(dx,dy)
 if(error>250&&age<.1)Object.assign(q,p)
 else if(age<.25&&error>1){
  const pull=1-Math.exp(-dt*(error>70?8:3))
  if(!simulation.overlaps(state,q.x+dx*pull,q.y))q.x+=dx*pull
  if(!simulation.overlaps(state,q.x,q.y+dy*pull))q.y+=dy*pull
 }
 const steps=Math.max(1,Math.ceil(dt*60-.01))
 for(let i=0;i<steps;i++)simulation.move(state,q,x,y,dt/steps)
 return {...p,x:q.x,y:q.y,vx:q.vx,vy:q.vy,grounded:q.grounded,jet:q.jet}
}
