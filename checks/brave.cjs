const {chromium}=require('playwright-core')
;(async()=>{
const b=await chromium.launch({executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'})
try{
const p=await b.newPage({viewport:{width:1280,height:580},deviceScaleFactor:1.5})
p.on('pageerror',e=>console.log(e.message))
p.on('requestfailed',r=>console.log('failed',r.url()))
if(process.argv.includes('jitter'))await p.addInitScript(()=>{
 class Delayed extends WebSocket{
  set onmessage(fn){
   let count=0,due=0
   this.addEventListener('message',e=>{
    const now=performance.now()
    due=Math.max(due+3,now+100+(++count%9===0?160:0))
    setTimeout(()=>fn(e),due-now)
   })
  }
 }
 window.WebSocket=Delayed
})
await p.goto(process.argv[2]||'https://driftbell-arena.onrender.com/',{waitUntil:'domcontentloaded'})
await p.click(process.argv[3]==='online'?'#host':'#solo')
await p.waitForFunction(()=>playing)
await p.keyboard.down('d');await p.mouse.move(1000,140);await p.mouse.down()
console.log(await p.evaluate(async()=>{
let last=0,net=0,frames=[],intervals=[],maxJump=0,prev=null,jump=null,start=performance.now()
let lastTick=-1
await new Promise(resolve=>requestAnimationFrame(function f(t){
 if(last)frames.push(t-last);last=t
 if(!ws.local&&state.tick!==lastTick){if(net)intervals.push(t-net);net=t;lastTick=state.tick}
 if(predicted&&prev){const d=Math.hypot(predicted.x-prev.x,predicted.y-prev.y);if(d>maxJump){maxJump=d;jump=[prev.x,prev.y,predicted.x,predicted.y,state.p[0].x,state.p[0].y,t-start]}}
 prev=predicted&&{...predicted}
 if(t-start>8000)resolve();else requestAnimationFrame(f)
}))
function stats(a){if(!a.length)return [];a.sort((x,y)=>x-y);return [a.length,...[.5,.95,.99,1].map(q=>Math.round(a[Math.floor((a.length-1)*q)]))]}
return {maxJump,jump,real:performance.now()-start,rate:document.getElementById('rate').textContent,drawAge:performance.now()-lastFrame,world:gpuCanvas.width,ready:renderer.ready,frames:stats(frames),packets:stats(intervals),rtt,mode,shaderOn,scale,panorama:panorama.map(x=>x.naturalWidth)}
}))
}finally{await b.close()}
})()


