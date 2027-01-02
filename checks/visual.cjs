const {chromium}=require('playwright-core')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1100,height:620}})
 p.on('pageerror',e=>console.log(e.message));p.on('console',e=>{if(['error','warning'].includes(e.type()))console.log(e.text().slice(0,280))})
 p.setDefaultTimeout(4500)
 for(const i of [0,1,2]){
 await p.goto('http://127.0.0.1:3061/')
 await p.waitForFunction(()=>panorama.every(i=>i.naturalWidth>0)&&sprites.filter(Boolean).length===5)
 await p.selectOption('#map',String(i))
 if(!i)await p.screenshot({path:'checks/menu.png'})
 console.log('WebGL',await p.evaluate(()=>renderer.ready))
 if(await p.evaluate(()=>renderer.ready))await p.selectOption('#preset','Ultra')
 await p.click('#solo')
 await p.waitForFunction(()=>playing&&landIndex>=0)
 await p.waitForTimeout(550)
 await p.screenshot({path:'checks/arena'+i+'.png'})
 console.log(i,await p.evaluate(()=>[mode,shaderOn,frameAvg]))
 }
 }finally{await b.close()}
})()

