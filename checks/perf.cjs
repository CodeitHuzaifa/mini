const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:3061/')
 p.setDefaultTimeout(4500)
 await p.selectOption('#map','1')
 await p.click('#solo')
 await p.waitForFunction(()=>playing&&landIndex===1)
 await p.mouse.move(890,260);await p.mouse.down()
 for(const mode of ['Auto','Ultra','Lite']){
  await p.evaluate(value=>setGraphics(value),mode)
  const metrics=await p.evaluate(async()=>{
    const samples=[],start=performance.now()
    let last=start
    await new Promise(done=>{function loop(t){
      if(t-start>750)samples.push(t-last)
      last=t
      if(t-start>4750)done();else requestAnimationFrame(loop)
    }requestAnimationFrame(loop)})
    samples.sort((a,b)=>a-b)
    return {mode,shaderOn,scale,fps:Math.round(samples.length/4),p95:Math.round(samples[Math.floor(.95*samples.length)]),landIndex}
  })
  console.log(metrics)
  if(mode==='Ultra')assert.equal(metrics.shaderOn,true)
  if(mode==='Lite')assert.equal(metrics.shaderOn,false)
 }
 await p.mouse.up()
 await p.evaluate(()=>setGraphics('Ultra'))
 await p.waitForFunction(()=>shaderOn)
 await p.evaluate(()=>gpuCanvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
 await p.waitForFunction(()=>!shaderOn)
 console.log('Context loss fallback passed')
 await p.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...opts){return type==='webgl2'?null:get.call(this,type,...opts)}
 })
 await p.reload()
 await p.click('#solo')
 await p.waitForFunction(()=>playing&&landIndex===0&&mode==='Lite')
 console.log('No WebGL fallback passed')
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

