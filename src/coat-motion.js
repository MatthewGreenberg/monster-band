import {Object3D,Vector3,Vector4} from 'three/webgpu'
import {emphasis,songFrame,duration} from './song.js'
import {zones,followersFor,applyTrim,addLock} from './follow.js'
import {groove,sway} from './groove.js'

// One offset field per spring rate. Translation, rotation and squash are
// affine, so four noncoplanar tracked roots exactly span the forcing term.
const rate=72,period=8*rate, span=160
export {zones}
const depth=[273,166,138,204]
const zero=()=>new Vector3()
const shape=()=>Array.from({length:zones*4*4},()=>new Vector4())
const root=[zero(),new Vector3(span,0,0),new Vector3(0,span,0),new Vector3(0,0,span)]
const sampleHz=90
// Pre-sample the secondary motion at song time so a seek, a cut and an
// offline render all land on the same rebound. The torso paths include
// individual instrument accents as well as the underlying groove.
const stride=zones+3
function trackBounce(path,j,dt,tracks){
 const {fur,trim}=followersFor(j),k=j*stride
 const range=[17,8.2,8,10.5][j]
 const last=[0,0,0],soft=[0,0],settled=[0,0]
 const ease=1-Math.exp(-dt*30)
 for(let i=0;i<path.length;i++){
  const [center,side]=path[i]
  const lift=(center.y-depth[j])/range
  // Track the two sides of the keyboardist's head independently.
  // The beanie also reacts to the bassist pitching forward on a note.
  const tilt=(side.y-center.y)/span
  const rock=lift-center.z*(j===1?.036:.048)
  const drive=[lift,rock-tilt*(j===1?4.1:1.6),rock+tilt*(j===1?4.1:3.1)]
  if(!i){
   // Let the starting pose settle without a spurious impulse on frame 0.
   for(let n=0;n<240;n++){
    for(const f of fur)f.step(drive[0],dt/3)
    for(let m=0;m<trim.length;m++)trim[m].step(drive[m+1],dt/3)
   }
   for(let m=0;m<3;m++)last[m]=drive[m]
  }
  for(let sub=1;sub<=3;sub++){
   const base=last[0]+(drive[0]-last[0])*sub/3
   for(const f of fur)f.step(base,dt/3)
   for(let m=0;m<trim.length;m++){
    const a=last[m+1]
    trim[m].step(a+(drive[m+1]-a)*sub/3,dt/3)
   }
  }
  const row=tracks[i]
  row[k]=Math.tanh(lift)
  for(let m=0;m<zones;m++)row[k+1+m]=fur[m].offset
  // Round off fast attacks before they reach the crown and horn tips.
  for(let m=0;m<trim.length;m++){
   soft[m]+=(trim[m].offset-soft[m])*ease
   settled[m]+=(soft[m]-settled[m])*ease
   row[k+1+zones+m]=settled[m]
  }
  for(let m=0;m<3;m++)last[m]=drive[m]
 }
}
let songCache
function songMotion(){
 if(!songCache)songCache=simulate(0,true)
 return songCache
}
function sampleTime(seconds){
 return Math.min(duration,Math.max(0,seconds))*sampleHz
}
export function dressMotion(get){
 const horns=[get('HornL'),get('HornR')],hat=[get('Beanie'),get('KnitCrown')]
 return (time,energy)=>{
  const {tracks}=songMotion()
  const u=sampleTime(time),i=Math.floor(u),t=u-i
  const sample=k=>tracks[i][k]*(1-t)+tracks[Math.min(i+1,tracks.length-1)][k]*t
  for(let j=1;j<=2;j++){
   const k=j*stride+zones+1
   const flex=index=>.52*Math.tanh(sample(index)*(j===1?1.68:1.86)*energy)
   applyTrim(j===1?horns:hat,j,flex(k),flex(k+1))
  }
 }
}
// Allocate each cache once. Views keep the sampler's row indexing and
// avoid thousands of separate backing stores on memory-limited devices.
function rows(count,width){
 const buffer=new Float32Array(count*width)
 return Array.from({length:count},(_,i)=>buffer.subarray(i*width,(i+1)*width))
}
function simulate(bpm,recorded=false,idle=false){
 const dt=recorded?1/sampleHz:60/(bpm*rate)
 const period=recorded?Math.ceil(duration*sampleHz)+1:rate*8
 const cue=recorded?Array.from({length:period},(_,i)=>songFrame(i/sampleHz)):null
 const tracks=recorded?rows(period,4*stride):null
 const pose=new Object3D()
 const field=rows(period,4*zones*4*3)
 for(let j=0;j<4;j++){
  const path=Array.from({length:period},(_,i)=>{
   if(recorded){
    const song=cue[i]
    groove(pose,j,song.beat,song.energy[j])
    emphasis(pose,j,song,1)
   }else if(idle)sway(pose,j,i*dt,1)
   else groove(pose,j,i/rate,1)
   pose.updateMatrix()
   return root.map(r=>r.clone().add(new Vector3(0,depth[j],0)).applyMatrix4(pose.matrix))
  })
  if(recorded)trackBounce(path,j,dt,tracks)
  for(let band=0;band<zones;band++){
   const softness=band/(zones-1)
   const hz=j===0?3.55-2.18*softness:5.5-2.9*softness
   const omega=hz*2*Math.PI,damp=.52-.145*softness
   const position=root.map(zero),speed=root.map(zero),acc=zero()
   // Run two cycles before recording the third to remove start-up transients.
   for(let k=recorded?2*period:0;k<3*period;k++){
    const i=k%period
    const prev=recorded?Math.max(0,i-1):(i+period-1)%period
    const next=recorded?Math.min(period-1,i+1):(i+1)%period
    for(let b=0;b<4;b++){
     const x=position[b],v=speed[b]
     acc.copy(path[next][b]).add(path[prev][b]).addScaledVector(path[i][b],-2).multiplyScalar(-1/(dt*dt))
     acc.addScaledVector(x,-omega*omega).addScaledVector(v,-2*omega*damp)
     v.addScaledVector(acc,dt);x.addScaledVector(v,dt)
    }
    if(k<period*2)continue
    const idx=(j*zones+band)*12
    position[0].toArray(field[i],idx)
    for(let b=1;b<4;b++)acc.subVectors(position[b],position[0]).multiplyScalar(1/span).toArray(field[i],idx+b*3)
   }
  }
 }
 return {field,tracks}
}
export function makeDynamics(){
 const vectors=shape()
 let last=0,sequence,waiting
 function update(beat,energy=1,bpm=108,strength=1,seconds=null,idle=false){
  if(idle&&!waiting)waiting=simulate(30,false,true)
  if(!idle&&seconds===null&&bpm!==last){sequence=simulate(bpm);last=bpm}
  const {field:data,tracks}=idle?waiting:seconds===null?sequence:songMotion()
  const u=seconds===null?(beat%8+8)%8*rate:sampleTime(seconds)
  const a=data[Math.floor(u)%data.length],b=data[(Math.floor(u)+1)%data.length]
  const t=u-Math.floor(u)
  for(let i=0;i<vectors.length;i++){
   const k=i*3,scale=energy*strength
   vectors[i].set((a[k]*(1-t)+b[k]*t)*scale,(a[k+1]*(1-t)+b[k+1]*t)*scale,(a[k+2]*(1-t)+b[k+2]*t)*scale,0)
  }
  if(tracks){
   const row=tracks[Math.floor(u)],next=tracks[Math.min(Math.floor(u)+1,tracks.length-1)]
   const sample=k=>row[k]*(1-t)+next[k]*t
   for(let j=0;j<4;j++){
    const k=j*stride,base=sample(k),gain=energy*strength*(j===0?.46:.51)
    for(let zone=0;zone<zones;zone++)addLock(vectors,j,zone,base,sample(k+1+zone),gain)
   }
  }
 }
 return {vectors,update}
}
