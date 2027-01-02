const {chromium}=require('playwright-core')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage({viewport:{width:812,height:375},isMobile:true,hasTouch:true,deviceScaleFactor:3})
 await p.goto('http://127.0.0.1:3061/')
 await p.selectOption('#map','2')
 await p.tap('#solo')
 await p.waitForFunction(()=>playing&&landIndex===2)
 const r=await p.evaluate(async()=>{
  const samples=[],start=performance.now()
  for(let i=0;i<10;i++){
   await new Promise(done=>setTimeout(done,1000))
   samples.push([document.getElementById('rate').textContent,scale,quality])
  }
  return samples
 })
 console.log(r)
 }finally{await browser.close()}
})()

