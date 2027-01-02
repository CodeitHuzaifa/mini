// Settings are local to this browser. Positions use landscape coordinates even
// if the viewport is rotated by the game to fit a portrait phone.
const layoutKey='mks.touch.1',parts=['move','fire','bomb']
const limit=(n,min,max)=>Math.max(min,Math.min(n,max))
function defaults(){
 return Object.fromEntries(parts.map(id=>[id,{size:100,alpha:100}]))
}
function loadLayout(){
 const out=defaults()
 try{
  const saved=JSON.parse(localStorage.getItem(layoutKey))
  for(const id of parts){
   const d=saved?.[id]
   if(!d)continue
   if(Number.isFinite(d.size))out[id].size=limit(d.size,65,160)
   if(Number.isFinite(d.alpha))out[id].alpha=limit(d.alpha,0,100)
   if(Number.isFinite(d.x)&&Number.isFinite(d.y)){
    out[id].x=limit(d.x,0,1);out[id].y=limit(d.y,0,1)
   }
  }
 }catch{}
 return out
}
let layout=loadLayout(),draft=null,handles={},moving=null
const editing=()=>!!draft
function geometry(settings){
 const w=screenW,h=screenH,base=Math.min(54,w*.093,h*.15)
 const sizes=parts.map((id,i)=>Math.min((i===2?base*.56:base)*settings[id].size/100,(h-100)/2))
 const [l,r,g]=sizes,pad=base*.47
 const centers=[[l+pad,h-l-pad],[w-r-pad,h-r-pad],[w-2*r-pad-g-18,h-g-pad]]
 const out={}
 parts.forEach((id,i)=>{
  const a=settings[id],radius=Math.max(12,sizes[i]),margin=radius+5
  const x=limit(a.x==null?centers[i][0]:a.x*w,margin,w-margin)
  const y=limit(a.y==null?centers[i][1]:a.y*h,84+margin,h-margin)
  out[id]={x,y,r:radius,opacity:a.alpha/100}
 })
 return out
}
function place(el,p){
 Object.assign(el.style,{left:(p.x-p.r)+'px',top:(p.y-p.r)+'px',right:'auto',bottom:'auto',
  width:p.r*2+'px',height:p.r*2+'px',opacity:p.opacity})
}
function refreshLayout(){
 handles=geometry(layout)
 place(grenade,handles.bomb)
 if(editing())preview()
}
window.refreshLayout=refreshLayout
refreshLayout()

function startStick(id,pt){
 const distance=a=>Math.hypot(pt.clientX-a.x,pt.clientY-a.y)
 const m=distance(handles.move),f=distance(handles.fire)
 // Retain free thumb placement until the user pins a stick in the editor.
 const left=(layout.move.x!=null||layout.fire.x!=null)?m<f:pt.clientX<screenW/2
 for(const s of sticks.values())if(s.left===left)return
 const name=left?'move':'fire',p=handles[name],pin=layout[name].x!=null&&distance(p)<=p.r*1.25
 const stick={...p,left,dx:0,dy:0}
 if(pin)moveStick(stick,pt)
 else {stick.x=pt.clientX;stick.y=pt.clientY}
 sticks.set(id,stick)
 sendInput()
}
function moveStick(s,pt){
 const x=pt.clientX-s.x,y=pt.clientY-s.y,r=Math.hypot(x,y)
 const strength=limit((r/s.r-.074)/.704,0,1)/Math.max(1,r)
 s.dx=x*strength;s.dy=y*strength
}
function drawSticks(){
 c.save()
 for(const left of [true,false]){
  let p=left?handles.move:handles.fire
  for(const s of sticks.values())if(s.left===left)p=s
  const {x,y,r,dx=0,dy=0,opacity}=p
  if(!opacity)continue
  c.globalAlpha=opacity
  dot(x,y,r,'#10212d78');c.strokeStyle='#fff7dfbd';c.lineWidth=2.5;c.stroke()
  dot(x+dx*r*.76,y+dy*r*.76,r*.41,left?'#9bf8ed80':'#ffbd698a')
  label(left?'MOVE':'FIRE',x,y+r*.09,r*.22)
 }
 c.restore()
}

$('bomb').append(grenade.querySelector('svg').cloneNode(true))
function selectHandle(id){
 $('control').value=id
 for(const k of ['size','alpha'])$(k).value=draft[id][k]
 preview()
}
function preview(){
 const selected=$('control').value,positions=geometry(draft)
 let blocked=false
 parts.forEach((id,i)=>{
  const a=positions[id],el=$(id)
  place(el,{...a,opacity:Math.max(.3,a.opacity)})
  el.classList.toggle('selected',id===selected)
  el.style.fontSize=a.r*.23+'px'
  for(let j=0;j<i;j++){
   const b=positions[parts[j]]
   if(Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r+3)blocked=true
  }
 })
 for(const k of ['size','alpha'])$(k+'Val').textContent=draft[selected][k]+'%'
 $('save').disabled=blocked
 $('hint').textContent=blocked?'Separate overlapping controls to save.':'Drag controls to position them. Zero visibility keeps touch active.'+(playing?' Match continues.':'')
}
function openEditor(){
 releaseControls()
 draft=JSON.parse(JSON.stringify(layout))
 $('editor').hidden=false;stage.classList.add('editing')
 selectHandle('move')
}
function endEditor(save){
 if(save){
  layout=draft
  try{localStorage.setItem(layoutKey,JSON.stringify(layout))}catch{}
 }
 draft=null;moving=null;stage.classList.remove('editing');$('editor').hidden=true
 refreshLayout()
 if(playing)cv.focus({preventScroll:true})
}
$('editLobby').onclick=$('editLive').onclick=openEditor
$('control').onchange=e=>selectHandle(e.target.value)
$('reset').onclick=()=>{draft=defaults();selectHandle('move')}
$('save').onclick=()=>endEditor(true)
$('cancel').onclick=()=>endEditor(false)
for(const k of ['size','alpha'])$(k).oninput=e=>{
 draft[$('control').value][k]=Number(e.target.value)
 preview()
}
for(const id of parts){
 const el=$(id)
 el.onpointerdown=e=>{
  if(moving)return
  e.preventDefault();capture(el,e);selectHandle(id)
  const p=point(e),a=geometry(draft)[id]
  moving={pointer:e.pointerId,dx:p.clientX-a.x,dy:p.clientY-a.y}
 }
 el.onpointermove=e=>{
  if(moving?.pointer!==e.pointerId)return
  const p=point(e),d=draft[id]
  d.x=(p.clientX-moving.dx)/screenW;d.y=(p.clientY-moving.dy)/screenH
  const a=geometry(draft)[id]
  d.x=a.x/screenW;d.y=a.y/screenH
  preview()
 }
 el.onpointerup=el.onlostpointercapture=el.onpointercancel=e=>{if(moving?.pointer===e.pointerId)moving=null}
}

$('duration').onchange=()=>{const n=Number($('duration').value)
 $('rules').textContent=n===90?'First to 8 KOs or highest score at 90 seconds':'Most KOs in '+n/60+' minutes wins'
}

let showingFinal=false,held=false,lastRanks=''
function closeBoard(){
 held=false;showingFinal=false;$('board').hidden=true
 if(playing)cv.focus({preventScroll:true})
}
function closeOverlays(){
 closeBoard()
 if(editing())endEditor(false)
 $('scores').hidden=$('bar').hidden=true
}
function openBoard(){
 if(!playing||editing())return
 releaseControls();$('board').hidden=false;updateBoard()
}
$('scores').onclick=openBoard
$('closeBoard').onclick=closeBoard
$('board').onclick=e=>{if(e.target===$('board')&&playing)closeBoard()}
addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(editing())endEditor(false)
  else if(playing)closeBoard()
 }
 if(e.key==='Tab'&&playing&&!editing()&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
  e.preventDefault()
  if(!e.repeat){held=true;openBoard()}
 }
})
addEventListener('keyup',e=>{if(e.key==='Tab'&&held&&playing)closeBoard()})
addEventListener('blur',()=>{if(held&&playing)closeBoard()})
function updateBoard(){
 $('scores').hidden=!playing
 if(!playing&&!showingFinal){
  releaseControls()
  if(editing())endEditor(false)
  showingFinal=true;held=false;$('board').hidden=false
  $('rows').scrollTop=0
 }else if(playing&&showingFinal)closeBoard()
 if($('board').hidden)return
 const seconds=Math.ceil(state.time/60)
 const clock=playing?(state.p.length===1?'Warm-up':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')):'FINAL'
 if($('clock').textContent!==clock)$('clock').textContent=clock
 const players=[...(state.final||state.p)].sort((a,b)=>b.score-a.score||a.id-b.id)
 const signature=JSON.stringify([state.end,state.arena,players.map(p=>[p.id,p.score,p.deaths]),sprites.filter(Boolean).length])
 if(lastRanks===signature)return
 lastRanks=signature
 $('closeBoard').hidden=!playing
 $('again').hidden=$('leave').hidden=playing
 $('board').classList.toggle('final',!playing)
 const arenaName=$('map').options[state.arena].text
 $('round').textContent=arenaName+'  /  '+(state.duration===90?'Sprint':state.duration/60+' min')+'  /  '+(playing?'Live':'Results')
 $('winner').textContent=state.end||'Leaderboard'
 const rows=document.createDocumentFragment()
 let rank=1
 $('placing').textContent='Spectating'
 players.forEach((p,i)=>{
  if(i&&players[i-1].score!==p.score)rank=i+1
  const row=document.createElement('div')
  row.className='row fighter';row.dataset.rank=rank
  if(p.id===me){
   row.classList.add('mine')
   $('placing').textContent='Your rank   #'+rank+' / '+players.length
  }
  const cell=text=>{const s=document.createElement('span');s.textContent=text;row.append(s);return s}
  cell(rank)
  const name=cell(p.name),face=document.createElement('canvas')
  face.width=320;face.height=240;paint(face,p.hero,false);name.prepend(face)
  if(p.bot||p.id===me){
   const badge=document.createElement('em');badge.textContent=p.bot?'BOT':'YOU';name.append(badge)
  }
  cell(p.score);cell(p.deaths);cell((p.score/Math.max(p.deaths,1)).toFixed(2))
  rows.append(row)
 })
 $('rows').replaceChildren(rows)
}

// A browser may suppress the synthetic click following a control drag.
for(const id of ['save','cancel','reset']){
 const button=$(id)
 button.addEventListener('touchend',e=>{
  if(!e.cancelable||e.changedTouches.length!==1)return
  const t=e.changedTouches[0]
  e.preventDefault()
  if(document.elementFromPoint(t.clientX,t.clientY)===button)button.click()
 },{passive:false})
}
