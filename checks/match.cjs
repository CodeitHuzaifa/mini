// Run the actual server on a private ephemeral port. Advance its simulation
// synchronously to check long matches without introducing test commands on the wire.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium,webkit}=require('playwright-core')
const root=path.resolve(__dirname,'..')
process.env.PORT='0'
process.env.HOST='127.0.0.1'
const source=fs.readFileSync(path.join(root,'server.js'),'utf8')
const {server,rooms,step,w}=new Function('require','__dirname',source+'\nreturn {server,rooms,step,w}')(require,root)
async function test(){
 if(!server.listening)await new Promise(resolve=>server.once('listening',resolve))
 const url='http://127.0.0.1:'+server.address().port+'/'
 assert.equal(w.launch(1,0,1),435)
 const b=await chromium.launch({channel:'chrome'})
 const errors=[]
 try{
 const page=await b.newPage({viewport:{width:812,height:375},isMobile:true,hasTouch:true})
 page.setDefaultTimeout(5000)
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 const shot=name=>page.screenshot({path:'checks/'+name+'.png',scale:'css'})
 await page.goto(url)
 await page.tap('#editLobby')
 const client=await page.context().newCDPSession(page)
 const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
 async function drag(id,x,y){
  const r=await page.locator('#'+id).boundingBox()
  await touch('touchStart',[[r.x+r.width/2,r.y+r.height/2]])
  await touch('touchMove',[[x,y]])
  await touch('touchEnd',[])
 }
 await drag('move',520,180)
 await drag('fire',170,270)
 await drag('bomb',680,165)
 await page.evaluate(()=>{for(const [id,n] of [['size',135],['alpha',65]]){$(id).value=n;$(id).dispatchEvent(new Event('input'))}})
 await shot('layout')
 await page.tap('#save')
 await page.waitForSelector('#editor',{state:'hidden'})
 await page.reload()
 await page.waitForFunction(()=>layout.bomb.alpha===65&&layout.bomb.size===135)
 await page.selectOption('#duration','600')
 await page.tap('#host')
 await page.waitForFunction(()=>playing&&state.duration===600)
 const room=[...rooms.values()][0],p=room.p[0]
 assert.equal(room.time,36000)
 await touch('touchStart',[[520,180],[170,270]])
 await touch('touchMove',[[520,120],[225,270]])
 await page.waitForFunction(()=>state.p[0].jet&&state.b.length>0)
 await shot('custom')
 await touch('touchEnd',[])
 await page.tap('#grenade')
 await page.waitForFunction(()=>state.g.length>0)
 const ticks=p.grenade
 for(let i=0;i<ticks;i++){
  p.throwing={power:1};step(room)
  assert.equal(p.grenade,ticks-i-1)
 }
 p.throwing={power:1};step(room)
 assert.equal(p.grenade,209)
 console.log('PASS saved cross-screen sticks, grenade size, opacity, launch speed and cooldown')
 const wk=await webkit.launch()
 try{
 const guest=await wk.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
 guest.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 guest.setDefaultTimeout(6000)
 await guest.goto(await page.evaluate(()=>link))
 assert(await guest.isHidden('#duration'))
 await guest.tap('#host')
 await guest.waitForFunction(()=>playing&&state.duration===600&&state.p.length===2)
 await guest.tap('#editLive')
 await guest.selectOption('#control','fire')
 await guest.tap('#cancel')
 await guest.tap('#scores')
 await guest.waitForSelector('#board .mine')
 await guest.tap('#closeBoard')
 await page.keyboard.down('Tab')
 await page.waitForSelector('#board .mine')
 await page.keyboard.up('Tab')
 await page.waitForSelector('#board',{state:'hidden'})
 await page.tap('#scores')
 p.score=13;p.deaths=5;room.p[1].score=9;room.p[1].deaths=11
 await page.waitForFunction(()=>$('rows').children[0]?.children[2].textContent==='13')
 assert(!room.end)
 await shot('live')
 while(room.time>0&&!room.end)step(room)
 assert.equal(room.time,0)
 await guest.waitForSelector('#again')
 await page.waitForSelector('#again')
 assert.equal(await page.textContent('#winner'),'Babadul wins')
 await page.tap('#again')
 await guest.waitForFunction(()=>playing&&state.duration===600&&state.arena===1&&state.time>35500&&state.p.every(p=>!p.deaths&&!p.score))
 console.log('PASS Chrome + WebKit, live scores, 10 minute timer, rematch resets')
 }finally{await wk.close()}
 await page.goto(url)
 await page.setViewportSize({width:1100,height:620})
 await page.selectOption('#duration','300')
 await page.tap('#solo')
 await page.waitForFunction(()=>playing&&state.duration===300)
 assert.equal(await page.evaluate(()=>ws.local),true)
 await page.evaluate(()=>{
  const solo=ws.room
  for(const [i,q] of solo.p.entries()){q.score=[21,29,18,12][i];q.deaths=[13,11,15,16][i]}
  solo.time=1
 })
 await page.waitForSelector('#again')
 await shot('results')
 await page.tap('#again')
 await page.waitForFunction(()=>playing&&state.time>17600)
 await page.evaluate(()=>{for(const q of ws.room.p)q.score=12;ws.room.time=1})
 await page.waitForFunction(()=>$('winner').textContent==='Draw')
 assert.equal(await page.locator('[data-rank="1"]').count(),4)
 console.log('PASS 5 minute solo match, final scores, draws and shared ranks')
 assert.deepEqual(errors,[])
 }finally{await b.close()}
}
test().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})




