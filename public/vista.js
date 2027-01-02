const gpuCanvas=$('world'),renderer=landscape(gpuCanvas)
let mode='Auto',scale=mobile?.78:.88,slow=0,shaderOn=false,reportAt=0,frames=0
const options=renderer.ready?['Auto','Ultra','Lite']:['Lite']
function setGraphics(value){
 mode=options.includes(value)?value:options[0]
 scale=mode==='Lite'?0:mode==='Ultra'?1.3:mobile?.78:.88
 frameAvg=16;slow=0;checkTime=performance.now();frames=0;reportAt=checkTime
 $('gfx').textContent=mode
 $('preset').value=mode
}
if(!renderer.ready){
 $('preset').options[0].disabled=true
 $('preset').options[1].disabled=true
}
$('preset').onchange=e=>setGraphics(e.target.value)
$('gfx').onclick=()=>setGraphics(options[(options.indexOf(mode)+1)%options.length])
setGraphics('Auto')
function stats(t){
 if(!playing||t-reportAt>1450&&frames<4){frames=0;reportAt=t;return}
 frames++
 if(t-reportAt<1000)return
 const fps=Math.round(1000*frames/(t-reportAt))
 $('rate').textContent=fps+' FPS  /  '+(shaderOn?'GL':'2D')+(ws?.local?'  /  Solo':'  /  '+Math.round(rtt)+' ms')
 if(mode==='Auto'&&scale&&fps<52&&frames>3){
  slow++
  if(slow>=2){scale=scale>.75?.72:scale>.58?.55:0;slow=0}
 }else slow=0
 frames=0;reportAt=t
}
const flare=document.createElement('canvas')
flare.width=flare.height=96
{
 const g=flare.getContext('2d'),a=g.createRadialGradient(48,48,0,48,48,48)
 a.addColorStop(0,'#fffacb');a.addColorStop(.19,'#ffbb58bc');a.addColorStop(.55,'#ff6b2340');a.addColorStop(1,'#ff562300')
 g.fillStyle=a;g.fillRect(0,0,96,96)
}
function bloom(x,y,r){
 c.drawImage(flare,x-r,y-r,r*2,r*2)
}
let lastScape=-1
function vista(W,H,z,t,dx,dy){
 const zone=state?.arena??Number($('map').value)
 const img=panorama[zone]
 const ready=img.naturalWidth>0&&img.complete
 const aspect=W/H
 const fw=.88*Math.min(1,aspect/2.4),fh=.88*Math.min(1,2.4/aspect)
 const frame=[(1-fw)*(state?camX/1840:.46),(1-fh)*(state?camY/1050:.45),fw,fh]
 shaderOn=false
 if(state)rocks(zone)
 if(state&&ready&&scale>0&&renderer.ready){
  const lamps=[]
  for(const e of bursts)lamps.push(e.x,e.y,210,Math.max(0,1-(t-e.start)/490)*1.9)
  for(const p of state.p){
   if(p.dead)continue
   if(flames.get(p.id)>t)lamps.push(p.x+p.ax*44,p.y+p.ay*44,106,.9)
   if(p.jet)lamps.push(p.x,p.y+23,74,.47)
  }
  const res=Math.min(scale,Math.sqrt((mode==='Ultra'?2700000:700000)/(W*H)))
  shaderOn=renderer.draw(zone,img,land,frame,[camX-(W/2+dx)/z,camY-(H/2+dy)/z,W/z,H/z],t,lamps,Math.round(W*res),Math.round(H*res))
 }
 if(gpuCanvas.hidden===shaderOn)gpuCanvas.hidden=!shaderOn
 if(shaderOn)c.clearRect(0,0,W+1,H+1)
 else if(ready){
  const iw=img.naturalWidth,ih=img.naturalHeight
  c.drawImage(img,iw*frame[0],ih*frame[1],iw*fw,ih*fh,0,0,W,H)
 }else rect(0,0,W,H,'#213344')
 if(!state)return
 // Small windborne motes in front of the distant scene.
 for(let i=1;i<=(mobile?15:34);i++){
  const x=((i*131.71-camX*.32+t*.012)%(W+50)+W+50)%(W+50)-25
  const y=(i*79.13-camY*.19+H+Math.sin(i+t*.001)*11)%H
  dot(x,y,.6+(i%4)*.31,zone===1?'#82f8ef96':'#fff6cdbb')
 }
}
function rocks(index){
 if(landIndex===index)return
 landIndex=index
 if(land)land.width=land.height=0
 land=document.createElement('canvas')
 const res=mode==='Ultra'?1.75:mobile?1:1.25
 land.width=1840*res;land.height=1120*res
 const ctx=land.getContext('2d');ctx.scale(res,res)
 surfaceArt(ctx,index,arenas[index])
}
