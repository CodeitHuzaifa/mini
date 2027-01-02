const {chromium}=require('playwright-core')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:812,height:375},deviceScaleFactor:3})
 p.on('pageerror',e=>console.error(e.message))
 await p.goto('http://127.0.0.1:3061/')
 await p.waitForFunction(()=>panorama.every(i=>i.naturalWidth>0)&&sprites.filter(Boolean).length===5)
 await p.screenshot({path:'checks/phone-menu.png',scale:'css'})
 await p.tap('#solo')
 await p.waitForFunction(()=>playing&&landIndex===0)
 await p.waitForTimeout(1200)
 await p.screenshot({path:'checks/phone.png',scale:'css'})
 await p.tap('#gfx')
 console.log(await p.evaluate(()=>[mode,shaderOn]))
 }finally{await b.close()}
})()

