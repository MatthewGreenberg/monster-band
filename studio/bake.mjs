// Sample the web rig in local space for Blender. Preserve editable IK constraints.
import fs from 'node:fs'
import {makeDynamics} from '../src/coat-motion.js'
const field=makeDynamics(),springFrames=[]
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3 as V} from 'three/webgpu'
import {performanceRig} from '../src/performance.js'
const glb=fs.readFileSync('public/band.glb')
const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'')
const get=name=>scene.getObjectByName(name)
const rig=performanceRig(get), take={}, metrics={reach:0,keys:0,contactGap:0,drums:0,tipGap:0,frets:0,pluck:0}
const channels=[]
scene.traverse(o=>{
 if(/(Torso|Face|Lid(Upper|Lower)-?1|Eye-?1|Iris-?1|Smile|Target|F[012](Base|End|Pad)|Stick|Cymbal[01]|Mustang|VoxBoot(001)?|Sneaker(001)?|Horn[LR]|Beanie|KnitCrown|Ivory\d+|Signal\d+)$/.test(o.name)){
  channels.push(o);take[o.name]=[]
 }
})
const round=x=>Math.round(x*1e5)/1e5
const pos=(id,parent)=>get(parent).worldToLocal(get(id).getWorldPosition(new V()))
for(let i=0;i<=240;i++){
 const beat=i/30
 if(i%2===0){
  field.update(beat)
  springFrames.push(field.vectors.flatMap(v=>[v.x,v.y,v.z].map(round)))
 }
 rig.play(beat,1);scene.updateMatrixWorld(true)
 for(const a of Object.values(rig.arms))metrics.reach=Math.max(metrics.reach,a.error)
 for (const o of channels){
  const {position:p,quaternion:q,scale:s}=o
  take[o.name].push([p.x,-p.z,p.y,q.w,q.x,-q.z,q.y,s.x,s.z,s.y].map(round))
 }
 for(const tag of ['KeysL','KeysR'])for(let finger=0;finger<3;finger++){
  const at=pos(tag+'F'+finger+'Pad','Piano')
  const k=Math.round(at.x/10.4)+14
  const ivory=get('Ivory'+k)
  if(ivory.rotation.x<-.04){
   const local=at.sub(ivory.position).applyQuaternion(ivory.quaternion.clone().invert())
   metrics.keys++
   metrics.contactGap=Math.max(metrics.contactGap,Math.abs(local.y-3.5-4.25))
  }
 }
 if(i%15===0&&i<240){
  const slot=i/15%8
  const surface=get(['RackA','Cymbal1','RackA','FloorTom','RackB','RackB','Cymbal0','RackB'][slot])
  const at=pos((slot%2?'DrumsR':'DrumsL')+'Tip',surface.name)
  const r=Math.hypot(at.x,at.z)
  const h=surface.name.startsWith('Cymbal')?.00155*(55-r)**2+.058*(55-r):({RackA:27,RackB:21,FloorTom:24})[surface.name]+1.1
  metrics.drums++
  metrics.tipGap=Math.max(metrics.tipGap,Math.abs(at.y-h-1.95))
  if(r>50)throw new Error('Missed drum')
  const pads=Array.from({length:3},(_,j)=>pos('BassRF'+j+'Pad','Mustang'))
  if(pads.some(p=>Math.abs(p.z-4.25-12.08)<.06))metrics.frets++
  const pad=pos('BassLF'+slot%2+'Pad','Mustang')
  if(Math.abs(pad.z-4.25-16.7+(pad.x+27)*2.6/181)<1)metrics.pluck++
 }
}
for(const name of Object.keys(take)){
 const frames=take[name]
 const last=frames.at(-1)
 if(frames[0].some((v,j)=>Math.abs(last[j]-v)>.01)) console.log('Boundary',name,frames[0],last)
}
console.log('Channels:',channels.length,'Contact checks:',metrics)
if(metrics.reach>.01||metrics.contactGap>.1||metrics.tipGap>.1||metrics.frets!==16||metrics.pluck!==16)throw Error('Check performance contacts')
for(const name of ['VoxBoot','Sneaker']){
 take[name+'.001']=take[name+'001'];delete take[name+'001']
}
fs.writeFileSync('studio/take.json',JSON.stringify(take))
fs.writeFileSync('studio/springs.json',JSON.stringify(springFrames))
