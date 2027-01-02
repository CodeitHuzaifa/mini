// Driftbell HQ. The GPU samples static map textures; no per-frame canvas uploads.
const panorama=['sand','vault','pass'].map(name=>{
 const img=new Image()
 img.src='/'+name+'.png'
 return img
})
function landscape(canvas){
 const vertex=`#version 300 es
 out vec2 uv;
 void main(){
   vec2 pos=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   uv=vec2(pos.x,1.-pos.y);
   gl_Position=vec4(pos*2.-1.,0.,1.);
 }`
 const fragment=`#version 300 es
 precision highp float;
 in vec2 uv;
 out vec4 outColor;
 uniform sampler2D valley,wall,mist;
 uniform vec4 viewBox,crop;
 uniform vec4 lights[6];
 uniform int count,zone;
 uniform float clock;
 void main(){
   vec2 p=viewBox.xy+uv*viewBox.zw;
   vec2 skyUV=crop.xy+uv*crop.zw;
   vec2 tex=p/vec2(1840.,1120.);
   vec2 n=texture(mist,p/780.+clock*vec2(.006,-.002)).rg;
   vec2 sun=zone==1?vec2(.15,-.18):vec2(.72,.26);
   vec2 ray=(skyUV-sun)*vec2(2.4,1.);
   float beamCoord=ray.x+(zone==1?-.62:.78)*ray.y;
   float beams=texture(mist,vec2(beamCoord*.073+clock*.00065,.31)).r;
   float shaft=smoothstep(.32,.83,beams)*(1.-uv.y*.72);
   vec3 sky=texture(valley,skyUV+vec2((n.y-.5)*.0008,0.)).rgb;
   vec3 tint=zone==1?vec3(.37,.97,1.):vec3(1.,.82,.48);
   sky+=shaft*tint*(.038+.067*n.x);
   if(zone==0)sky+=vec3(1.,.64,.29)*.14/(1.+24.*dot(ray,ray));
   vec4 ground=texture(wall,tex);
   float shadow=texture(wall,tex+vec2(.006,-.016)).a;
   float rim=1.-texture(wall,tex+vec2(.001,-.002)).a;
   sky*=1.-.26*shadow;
   vec3 rock=ground.rgb+rim*.31*tint+(.04*n.x-.02);
   vec3 scene=mix(sky,rock,ground.a);
   for(int i=0;i<6;i++){
     if(i>=count)break;
     vec4 l=lights[i];
     vec2 delta=(p-l.xy)/l.z;
     float r=dot(delta,delta);
     float bounce=max(0.,1.-r);
     scene+=vec3(1.,.47,.12)*bounce*bounce*l.w*(.36+ground.a*.64);
   }
   float dark=zone==1?.28:.19;
   scene*=1.-dark*dot(uv-.5,uv-.5);
   outColor=vec4(scene,1.);
 }`
 let gl,program,uniforms,bindings,loaded=null,fail=false
 const sparks=new Float32Array(24)
 function init(){
  try{
   gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false})
   if(!gl)return false
   program=gl.createProgram()
   for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader);gl.deleteShader(shader)
   }
   gl.linkProgram(program)
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
   gl.useProgram(program)
   uniforms={}
   for(const k of ['lights[0]','count','zone','clock','crop','viewBox'])
    uniforms[k]=gl.getUniformLocation(program,k)
   bindings=['valley','wall','mist'].map((k,i)=>{
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i===2?gl.REPEAT:gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i===2?gl.REPEAT:gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.uniform1i(gl.getUniformLocation(program,k),i)
    return tex
   })
   const noise=new Uint8Array(128*128*2)
   crypto.getRandomValues(noise)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,128,128,0,gl.RG,gl.UNSIGNED_BYTE,noise)
   loaded=null
   return true
  }catch(e){console.warn('Using canvas scenery',e);return false}
 }
 fail=!init()
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail=true})
 canvas.addEventListener('webglcontextrestored',()=>{fail=!init()})
 function draw(index,img,terrain,frame,box,t,lights,w,h){
  if(fail||!gl||gl.isContextLost())return false
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  if(loaded!==terrain){
   for(const [i,src] of [img,terrain].entries()){
    if(Math.max(src.width,src.height)>gl.getParameter(gl.MAX_TEXTURE_SIZE))return false
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,bindings[i])
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src)
   }
   loaded=terrain
  }
  const u=uniforms
  gl.uniform4fv(u.crop,frame);gl.uniform4fv(u.viewBox,box)
  gl.uniform1i(u.zone,index);gl.uniform1f(u.clock,t*.001)
  sparks.set(lights.slice(0,24));gl.uniform4fv(u['lights[0]'],sparks)
  gl.uniform1i(u.count,Math.min(6,lights.length/4))
  gl.drawArrays(gl.TRIANGLES,0,3)
  return true
 }
 return {draw,get ready(){return !fail}}
}

// Prepaint the exact top and bottom contours from the server, once per round.
function surfaceArt(ctx,index,shapes){
 let seed=123+index
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const path=(pts,col,stroke=0)=>{
  ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y)
  if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle=col;ctx.stroke()}
  else{ctx.closePath();ctx.fillStyle=col;ctx.fill()}
 }
 function box(x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
 function orb(x,y,r,col){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
 const green=index===2
 const tones=green?['#1d6255','#336f5a','#265351','#153943','#142a38']:['#b55f42','#9e4942','#78394a','#563048','#34233b']
 ctx.lineJoin='round'
 for(const [x,a,b] of shapes){
  const top=a.map((y,i)=>[x+i*40,y]),bottom=b.map((y,i)=>[x+i*40,y])
  const width=(a.length-1)*40,y=a[0],depth=b[0]-y
  if(index===1&&a.every(v=>v===y)&&b.every(v=>v===b[0])){
   box(x,y,width,depth,'#07191f')
   box(x+2,y+2,width-4,depth-5,'#345361')
   box(x+4,y+5,width-8,depth-10,'#112835')
   for(let i=0;i<width-10;i+=52){
    const size=Math.min(50,width-i-10)
    box(x+i+5,y+7,size,depth-15,'#25414b')
    path([[x+i+5,y+7],[x+i+size+4,y+7],[x+i+6,y+depth-9]],'#304e55')
    for(let k=0;k<2;k++)orb(x+i+10,y+12+k*(depth-26),2,'#142830')
    if(size>28)for(let k=0;k<3;k++)box(x+i+size*.5-2,y+depth*.5+k*4-5,12,2,'#0a242e')
   }
   box(x,y,width,4,'#87c6ba');box(x+2,y+depth-4,width-4,2,'#538182')
   for(let j=0;j<width-22;j+=98){
    box(x+6+j,y+1,20,6,'#a65f27');box(x+8+j,y+1,16,3,'#ffdb7b')
   }
   continue
  }
  const outline=[...top,...bottom.slice().reverse()]
  path(outline,'#211c32')
  ctx.save();ctx.clip()
  // Fluted rock facets and horizontal sediment bands.
  for(let i=0;i<a.length-1;i++){
   const xx=x+i*40
   for(let k=0;k<4;k++){
    const f=k/4,X=xx+k*10,Y=a[i]*(1-f)+a[i+1]*f,B=b[i]*(1-f)+b[i+1]*f
    const D=B-Y
    const shade=ctx.createLinearGradient(X,Y,X+8,B)
    shade.addColorStop(0,tones[0]);shade.addColorStop(.24,tones[1]);shade.addColorStop(.7,tones[3]);shade.addColorStop(1,tones[4])
    box(X,Y-60,11,D+120,shade)
   }
  }
  for(let i=0;i<width;i+=6+rand()*18){
   const X=x+i,j=Math.floor(i/40),f=i/40-j
   const Y=a[j]*(1-f)+a[j+1]*f,D=b[j]*(1-f)+b[j+1]*f-Y
   const W=10+rand()*42,K=rand()*D*.65
   path([[X,Y-12],[X+W,Y-20],[X+W*.64,Y+K],[X+W*.4,Y+K+7],[X-5,Y+D*.92],[X+3,Y+K]],rand()>.54?'#19122c40':'#ffc48624')
   path([[X,Y+K],[X+W,Y+K-5],[X+W*.3,Y+K+3],[X,Y+K+45]],'#1c132d40')
   for(let n=0;n<6;n++)box(X+rand()*18,Y+rand()*D,2+rand()*8,1+rand()*2,'#ffe4a32d')
  }
  for(let i=0;i<6;i++){
   const f=.12+rand()*.83
   path(top.map(([X,Y],j)=>[X,Y+(b[j]-Y)*f+rand()*6]),'#23152935',rand()*5)
  }
  path(top,green?'#397837':'#c57542',30);path(top,green?'#83b939':'#edaa5a',13)
  path(bottom,'#100e253f',20)
  ctx.restore()
  path(top,green?'#d4e878':'#ffe399',3)
  for(let j=0;j<width;j+=4+rand()*7){
   const X=x+j,i=Math.floor(j/40),f=j/40-i,Y=a[i]*(1-f)+a[i+1]*f
   if(!Y)continue
   if(green){
    path([[X-4,Y+2],[X+rand()*12-6,Y-3-rand()*14],[X+6,Y+5]],rand()>.45?'#83b939':'#b4d751')
    if(rand()<.23){
     ctx.beginPath();ctx.moveTo(X,Y+3);ctx.lineTo(X-5,Y+20);ctx.lineTo(X+2,Y+45);ctx.strokeStyle='#387644';ctx.lineWidth=2;ctx.stroke()
     for(let n=0;n<6;n++)orb(X-5+rand()*9,Y+8+rand()*33,rand()*4,'#6da13b')
    }
   }else{
    if(rand()<.36)path([[X-5,Y],[X-2,Y-5],[X+3,Y-4],[X+6,Y+3]],'#df9552')
    if(rand()<.06)for(let n=0;n<5;n++)path([[X-2,Y],[X+rand()*24-12,Y-5-rand()*12],[X+2,Y+1]],'#994d37')
   }
  }
 }
}
