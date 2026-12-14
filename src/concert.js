import * as T from 'three/webgpu'
import {uniformArray,instanceIndex,vertexStage} from 'three/tsl'
import {mistMaterial,writeRay} from './laser-light.js'
import {showAt,beamLevel} from './show.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
const {sin,cos,PI,exp}=Math,tau=2*PI
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const basic=(color,props={})=>new T.MeshBasicMaterial({color,...props})
const shell=(color,metalness=.24)=>new T.MeshStandardMaterial({color,roughness:.29,metalness})
function texture(w,h,draw){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 draw(ctx)
 const t=new T.CanvasTexture(canvas)
 t.colorSpace=T.SRGBColorSpace
 return t
}
function mesh(group,geo,mat,x=0,y=0,z=0){
 const o=new T.Mesh(geo,mat)
 group.add(o);o.position.set(x,y,z)
 return o
}
const box=(g,w,h,d,r,m,x,y,z)=>mesh(g,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
const disc=(g,r,h,m,x,y,z)=>mesh(g,new T.CylinderGeometry(r,r,h,40),m,x,y,z)
const plane=new T.PlaneGeometry(1,1)
function stand(parent,name,x,y,z){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);g.name=name;return g
}
// Fractal density keeps each gust soft at the edges while preserving eddies.
function cloud(seed,carpet=false,small=false){
 const n=carpet?(small?512:1024):256,data=new Float32Array(n*n)
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let scale=carpet?16:4;scale<=n/2;scale*=2){
  const row=scale+1,noise=Float32Array.from({length:row*row},()=>rand()-.5)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x/n*scale,v=y/n*scale,i=Math.floor(u),j=Math.floor(v),k=i+j*row
   const dx=smooth(u-i,0,1),dy=smooth(v-j,0,1)
   data[y*n+x]+=((noise[k]*(1-dx)+noise[k+1]*dx)*(1-dy)+(noise[k+row]*(1-dx)+noise[k+row+1]*dx)*dy)*((carpet?16:4)/scale)**.55
  }
 }
 return texture(n,n,c=>{
  const im=c.createImageData(n,n)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=y*n+x,r=Math.hypot(x-n/2,y-n/2)/(n/2)
   const dx=carpet?Math.round(25*data[(n-1-y)*n+x]):0
   const dy=carpet?Math.round(18*data[(n-1-x)*n+y]):0
   const turbulence=data[((y+dy+n)%n)*n+(x+dx+n)%n]
   const edge=smooth(Math.min(x,y,n-1-x,n-1-y),0,n*.065)
   const alpha=carpet?edge*(.082+.918*smooth(turbulence,.035,.62)):(1-smooth(r,.06,.99))*clamp(.48+data[k]*1.3)
   im.data.set([255,255,255,255*alpha],4*k)
  }
  c.putImageData(im,0,0)
 })
}
function lightTextures(){
 const halo=texture(128,128,c=>{
  const gradient=c.createRadialGradient(64,64,0,64,64,64)
  for(const [k,a] of [[0,1],[.14,.64],[.4,.24],[.75,.045],[1,0]])gradient.addColorStop(k,'rgba(255,255,255,'+a+')')
  c.fillStyle=gradient;c.fillRect(0,0,128,128)
 })
 const ray=texture(256,256,c=>{
  const im=c.createImageData(256,256)
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const u=(x-127.5)/128,v=y/255
   const light=.94*exp(-u*u*490)+.18*exp(-u*u*26)+.032*exp(-u*u*4)
   im.data.set([255,255,255,255*clamp(light)*smooth(v,0,.23)],(y*256+x)*4)
  }
  c.putImageData(im,0,0)
 })
 return {halo,ray}
}
const luminous=(map,color)=>basic(color,{map,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
// Transform each line into the moving coat's unit ellipsoid. Feather a
// grazing hit through the outer pile, then stop the shaft at a solid hit.
function blockers(get){
 const bodies=['Vox','Keys','Bass','Drums','KnitCrown'].map(name=>{
  const hat=name==='KnitCrown'
  const coat=get(hat?name:name+'Coat'),root=get(hat?'Bass':name)
  const radius=new T.Vector3()
  coat.geometry.computeBoundingBox()
  coat.geometry.boundingBox.getSize(radius).multiplyScalar(.5)
  radius.addScalar(name==='Vox'?19:6)
  const center=coat.geometry.boundingBox.getCenter(new T.Vector3())
  if(hat){center.y-=15;radius.y+=20}
  return {coat,root,inverse:new T.Matrix4(),radius,center}
 })
 const p=new T.Vector3(),v=new T.Vector3()
 return {
  sync(){
   for(const {coat,root,inverse} of bodies)if(root.visible){
    coat.updateWorldMatrix(true,false)
    inverse.copy(coat.matrixWorld).invert()
   }
  },
  limit(start,axis,range){
   let length=range
   for(const {root,inverse,radius,center} of bodies){
    if(!root.visible)continue
    p.copy(start).applyMatrix4(inverse).sub(center).divide(radius)
    v.copy(axis).transformDirection(inverse).divide(radius)
    const closest=-p.dot(v)/v.lengthSq()
    if(closest<0||closest>range)continue
    const distance=p.addScaledVector(v,closest).lengthSq()
    length=Math.min(length,T.MathUtils.lerp(closest,range,smooth(distance,.86,1.54)))
   }
   return length
  }
 }
}
export function concert(scene,cam,get,{small,fixed}){
 const bodies=blockers(get)
 const group=stand(scene,'Dayglow stage',0,0,0)
 const fx={fog:1,lasers:1,dimming:1,group}
 const fogMaps=[cloud(75),cloud(654),cloud(297)]
 const {halo,ray}=lightTextures()
 const puffs=[],beams=[],lamps=[],banks=[]
 const cyan=[0x22dfff,0x52ffec,0x4cbaff,0x2deaff,0x47ffcc,0x2bddff]
 const pink=[0xff267f,0xff6396,0xff316c,0xff52c6,0xff3989,0xff6383]
 // Low sheets span the stage in world space, below the performers. The
 // two layers slide across one another under the individual rolling clouds.
 const floorMap=cloud(805,true,small)
 const grid=fixed?plane:new T.PlaneGeometry(1,1,small?120:180,small?88:132)
 const plume=fixed?plane:new T.PlaneGeometry(1,1,small?14:20,small?8:12)
 const layers=[0,1].map(i=>{
  const mat=mistMaterial(i?0xffcce2:0xaacdfb,floorMap,!fixed)
  const o=mesh(group,grid,mat)
  o.rotation.order='YXZ'
  o.rotation.x=-PI/2
  o.scale.set(i?3760:4800,i?2620:3460,1)
  o.renderOrder=i
  return o
 })
 const shellMat=shell(0x64325c,.55),brass=shell(0xffaa7c,.48),trim=shell(0xf995ab)
 for(const side of [-1,1]){
  const tint=side<0?0x58faff:0xff63aa
  const machine=stand(group,'Fog and light '+side,side<0?-322:346,0,-562)
  machine.rotation.y=-side*.48
  box(machine,71,39,55,9,shellMat,0,23,0)
  box(machine,74,8,56,3,brass,0,9,0)
  for(let j=0;j<4;j++)box(machine,4,17,4,1.7,trim,3+j*7,26,27)
  for(let j=0;j<2;j++)disc(machine,j?9:12,6,j?shellMat:brass,-18,24,29+j*4).rotation.x=PI/2
  const head=stand(machine,'Scanner',0,56,0)
  head.rotation.x=-.14
  box(head,44,31,41,10,trim,0,0,0)
  disc(head,13,6,brass,0,0,21).rotation.x=PI/2
  disc(head,10,7,basic(tint),0,0,23).rotation.x=PI/2
  const start=head.localToWorld(new T.Vector3(0,0,27))
  const flare=mesh(group,plane,luminous(halo,tint))
  flare.position.copy(start)
  const pool=mesh(group,plane,luminous(halo,tint))
  pool.rotation.x=-PI/2;pool.scale.set(390,330,1)
  pool.position.set(start.x,1,start.z+22)
  lamps.push({flare,pool})
  for(let j=0;j<6;j++){
   const o=mesh(group,plane,luminous(ray,tint))
   o.material.color.setHex((side<0?cyan:pink)[j]).multiplyScalar(side<0?2:2.68)
   o.renderOrder=4
   beams.push({o,start,j,side,line:new T.Vector3()})
  }
  // Group translucent plumes by source and noise texture on small GPUs.
  // Each instance keeps its own drift, scale and density envelope.
  const bank=[]
  for(let j=0;j<31;j+=small?2:1){
   const channel=j%3,tint=side<0?0xc9e8ff:0xffd4eb
   let obj,batch,slot
   if(small){
    if(!bank[channel]){
     const amounts=Array(6).fill(0)
     const mat=mistMaterial(tint,fogMaps[channel],true)
     mat.opacityNode=vertexStage(uniformArray(amounts,'float').element(instanceIndex))
     const layer=new T.InstancedMesh(plume,mat,amounts.length)
     layer.name='Mist';layer.renderOrder=2;layer.frustumCulled=false;layer.count=0
     layer.instanceMatrix.setUsage(T.DynamicDrawUsage)
     group.add(layer)
     bank[channel]={layer,amounts};banks.push(bank[channel])
    }
    batch=bank[channel];slot=batch.layer.count++
    obj=new T.Object3D()
   }else{
    obj=mesh(group,plume,mistMaterial(tint,fogMaps[channel],!fixed))
    obj.name='Mist';obj.renderOrder=2
   }
   puffs.push({obj,batch,slot,j,side,x:start.x,z:start.z})
  }
 }
 const line=new T.Vector3(),right=new T.Vector3(),forward=new T.Vector3(),basis=new T.Matrix4(),normal=new T.Vector3()
 let lastCue,rest,from
 // Blend the actual beam vectors rather than spinning through the long
 // accumulated phase when the song resumes after a long pause.
 fx.take=()=>{
  from={...fx.cue,gain:fx.gain}
  for(const b of beams)b.previous=b.line.clone()
 }
 fx.update=(t,beat,song,waiting,elapsed=1,enter=1,mistOffset=0)=>{
  let cue
  if(waiting){
   if(!rest)rest=lastCue
   const ease=smooth(elapsed,0,.85)
   const calm={dim:0,fog:.36+.06*sin(.73*t),pairs:2,speed:.32,phase:t*.41}
   cue=rest?{
    dim:T.MathUtils.lerp(rest.dim,0,ease),
    fog:T.MathUtils.lerp(rest.fog,calm.fog,ease),
    pairs:T.MathUtils.lerp(rest.pairs,2,ease),
    speed:T.MathUtils.lerp(rest.speed,calm.speed,ease),
    phase:rest.phase+elapsed*.41
   }:calm
  }else{
   rest=null
   cue=song?showAt(song.t):{dim:0,fog:.81,pairs:4,speed:1,phase:beat*PI/4}
  }
  if(!waiting&&enter<1&&from){
   for(const key of ['fog','pairs','speed','dim'])cue[key]=T.MathUtils.lerp(from[key],cue[key],enter)
  }
  fx.cue=cue
  const drive=smooth(cue.speed,.22,2.05)
  const groove=sin(beat*tau-1.35)*.5+.5
  const pulse=waiting?.08+.05*sin(t*1.6):.42*groove+.58*(song?Math.max(song.pulse[2],song.pulse[3]):groove)
  let gain=waiting?T.MathUtils.lerp(rest?.gain??.46,.46,smooth(elapsed,0,.85)):.57+.61*drive+.27*pulse
  if(!waiting&&enter<1&&from)gain=T.MathUtils.lerp(from.gain,gain,enter)
  fx.gain=gain
  if(!waiting)lastCue={...cue,gain}
  // The drifting plumes carry on from their waiting positions.
  t+=mistOffset
  const power=gain*fx.lasers
  layers.forEach((o,i)=>{
   o.position.set(236*sin(t*.113+i*2),8+i*18,110+176*cos(t*.098+i*2))
   o.rotation.y=i*PI+.25*sin(.071*t+i)
   o.material.opacity=clamp(fx.fog*cue.fog*(.365+.016*sin(t*.91+i)))
   o.visible=fx.fog>0
  })
  for(const {flare,pool} of lamps){
   flare.quaternion.copy(cam.quaternion)
   flare.scale.setScalar(128+25*pulse)
   flare.material.opacity=1.33*power
   pool.material.opacity=1.24*power
  }
  cam.getWorldDirection(forward)
  bodies.sync()
  for(const [index,{o,start,j,side}] of beams.entries()){
   // Two high crossovers, two sweeps at coat height, two floor skimmers.
   // Keep the tips beyond the players so the color reaches the downstage edge.
   const phase=cue.phase+(.26+.39*drive)*side
   const sway=sin(phase+j*(.14+.21*drive))
   if(j<2){
    line.set(-side*852,469-235*j+(22+62*drive)*sway,
     (j?(side<0?790:1030):180)+(16+96*drive)*cos(phase))
   }else if(j===3||j===4){
    const center=j===3
    const x=center?side*(-89+(92+156*drive)*sway):side*((side<0?377:222)+(88+103*drive)*sway)
    const y=center?261+167*cos(phase*.82+side):252+141*sin(phase*.91-side)
    line.set(x-start.x,y-start.y,1310+44*cos(phase+j))
   }else{
    const spread=.72+.39*drive+(.04+.085*drive)*cos(phase)
    const x=side*(20+(j-3.5)*250*spread+(48+99*drive)*sway)
    line.set(x-start.x,9-start.y+11*cos(phase+j),1060+76*cos(phase+j*1.35))
   }
   if(j===1)line.multiplyScalar(side<0?.79:.60)
   if(enter<1&&from)line.lerp(beams[index].previous,1-enter)
   beams[index].line.copy(line)
   const range=line.length()
   line.normalize()
   const length=bodies.limit(start,line,range)
   o.position.copy(start).addScaledVector(line,length*.5)
   right.crossVectors(forward,line).normalize()
   normal.crossVectors(right,line).normalize()
   basis.makeBasis(right,line,normal)
   o.quaternion.setFromRotationMatrix(basis)
   o.scale.set((j<2?51:67)+8*drive,length,1)
   o.material.opacity=beamLevel(cue.pairs,j)*power*(j<2?.98:1.05)
   o.visible=o.material.opacity>.001
   writeRay(index,start,line,length,o)
  }
  for(const {obj,batch,slot,j,side,x,z} of puffs){
   const drift=j>=10
   const u=(t/(drift?15+j*.19:6+j*.16)+j*.618034+.3*side+1)%1
   const gust=sin(7*u+j*5.8+side)
   const size=(drift?316+96*gust:65+315*Math.sqrt(u))*(.88+.15*cue.fog)
   if(drift){
    // Stagger travel in lanes to the front edge, well past the mic.
    const lane=(j-10)%3
    obj.position.set(side*(67+lane*205+78*gust)+35*cos(j+t*.32),
     23+12*sin(j+u*8),-650+u*1820)
   }else obj.position.set(x-side*u*246+gust*u*98,17+u*51+14*u*cos(j+u*9),z+u*430+28)
   // Lay each plume almost flat. Keep even the lower edge above the
   // ground so the stage never slices a straight line through a cloud.
   obj.scale.set(size*1.49,size*(drift?.48:.65),1)
   const incline=Math.asin(Math.min(.62,1.91*obj.position.y/obj.scale.y))
   obj.rotation.set(-PI/2+incline,.16*gust,0,'YXZ')
   const opacity=clamp(fx.fog*cue.fog*(small?1.53:1)*(drift?.44:.48)*smooth(u,0,.08)*(1-smooth(u,drift?.83:.34,1)))
   if(batch){
    obj.updateMatrix()
    batch.layer.setMatrixAt(slot,obj.matrix)
    batch.amounts[slot]=opacity
   }else{
    obj.material.opacity=opacity
    obj.visible=opacity>.003
   }
  }
  for(const {layer} of banks){
   layer.visible=fx.fog>0
   layer.instanceMatrix.needsUpdate=true
  }
 }
 return fx
}
