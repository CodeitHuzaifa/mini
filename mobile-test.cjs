const {chromium,webkit}=require('playwright-core')
const assert=require('assert/strict')
const base=process.argv[2]||'http://127.0.0.1:3061/'
;(async()=>{
 const chrome=await chromium.launch({channel:'chrome'})
 let safari
 try{
 safari=await webkit.launch()
 const pc=await chrome.newPage({viewport:{width:1200,height:720},permissions:['clipboard-read','clipboard-write']})
 const errors=[]
 pc.on('pageerror',e=>errors.push(e.message))
 await pc.goto(base,{timeout:90000})
 await pc.click('#host',{timeout:5000})
 await pc.waitForFunction(()=>playing,null,{timeout:12000})
 await pc.keyboard.down('d')
 await pc.waitForFunction(()=>state.p[0].x>500,null,{timeout:4000})
 await pc.keyboard.up('d')
 await pc.click('#invite')
 await pc.waitForFunction(()=>document.querySelector('#invite').textContent==='Copied!',null,{timeout:3500})
 const url=await pc.evaluate(()=>navigator.clipboard.readText())
 console.log('Host warmup and copy OK',url.split('?')[0])
 for(const [engine,width,height] of [[safari,375,812],[chrome,412,915],[chrome,844,390],[safari,812,375],[chrome,360,740],[safari,375,812]]){
 const p=await engine.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:3,viewport:{width,height}})
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(6000)
 await p.goto(url)

 await p.tap('#host')
 await p.waitForFunction(()=>playing&&state.p.length===2&&landIndex>=0)
 await pc.waitForFunction(()=>state.p.length===2,null,{timeout:5000})
 const [w,h,rot]=await p.evaluate(()=>[screenW,screenH,rotated])
 assert(w>h);assert.equal(rot,height>width)
 await pc.keyboard.down('w')
 await pc.mouse.move(1000,400)
 await pc.mouse.down()
 await p.waitForFunction(()=>state.p[0].jet&&state.b.some(b=>b.id===state.p[0].id))
 await pc.mouse.up();await pc.keyboard.up('w')
 if(engine===chrome){
 const client=await p.context().newCDPSession(p)
 const touch=(type,pts)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>rot?{x:h-y,y:x,id}:{x,y,id})})
 await touch('touchStart',[[85,h-80],[w-88,h-85]])
 await touch('touchMove',[[112,h-140],[w-145,h-85]])
 await pc.waitForFunction(()=>state.p[1].jet&&state.b.some(b=>b.id===state.p[1].id),null,{timeout:4000})
 await touch('touchEnd',[])
 }
 await p.tap('#grenade')
 await pc.waitForFunction(()=>state.g.some(g=>g.id===state.p[1].id),null,{timeout:4000})

 await p.setViewportSize({width:height,height:width})
 await p.waitForFunction(old=>rotated!==old&&screenW>screenH,rot)
 console.log(engine===chrome?'Chrome':'WebKit',width,height,await p.evaluate(()=>[screenW,screenH,Math.round(frameAvg),quality]),errors)
 await p.close()
 await pc.waitForFunction(()=>state.p.length===1,null,{timeout:4500})
 }
 assert.equal(errors.length,0)
 }finally{await chrome.close();await safari?.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

