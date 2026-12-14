import {profile,frameBudget} from './quality.js'
import {unpack} from './embedded.js'
import {batchStage} from './batch.js'
import {finishKit} from './drums.js'
import {finishPiano} from './piano.js'
import {entrance} from './entrance.js'
import {recording} from './recording.js'
import { controls } from './controls.js'
import { performanceRig } from './performance.js'
import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {taps} from './taps.js'
import {interaction} from './touch.js'
import {concert} from './concert.js'
import {compose} from './director.js'
import { light,lacquer,polishedHardware,clock,grain,dust } from './light.js'
import { groom,breeze,lightFibers,dynamics } from './groom.js'
const params=new URLSearchParams(location.search)
const quality=profile(params)
const loaded=window.stageLoad
// Let the browser paint milestones between CPU-intensive setup passes.
const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
loaded(.13,'Starting the renderer')
await paint()
const renderer=new T.WebGPURenderer({antialias:!quality.small,forceWebGL:params.has('gl')})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
document.body.append(renderer.domElement)
await renderer.init()
loaded(.23,'Loading the band')
await paint()
console.log('WebGPU backend',renderer.backend.isWebGPUBackend)
const scene=new T.Scene(),cam=new T.OrthographicCamera(-512,512,512,-512,2,9200)
const view={mode:-1,cut:0}
let budget
function resize(){
 const w=innerWidth,h=innerHeight,ratio=w/h
 const s=512*Math.max(1,1/ratio)
 cam.top=s;cam.bottom=-s;cam.left=-s*ratio;cam.right=s*ratio
 cam.updateProjectionMatrix()
 budget.resize()
}
const loader=new GLTFLoader()
const inline=document.getElementById('embeddedBand')
const band=(inline?await loader.parseAsync(unpack(inline),''):await loader.loadAsync('./band.glb',e=>{
 if(e.lengthComputable&&e.total)loaded(.23+.19*e.loaded/e.total,'Loading the band')
})).scene
loaded(.44,'Fluffing the fur')
await paint()
scene.add(band);scene.updateMatrixWorld(true)
const names=new Map()
band.traverse(o=>{if(o.name&&!names.has(o.name))names.set(o.name,o)})
const get=name=>names.get(name)
const silver=polishedHardware()
let total=0;const coats=[]
band.traverse(o=>{
 if(!o.isMesh)return
 o.castShadow=true
 o.receiveShadow=true
 if(['DG_Pupil','DG_Cloud','DG_Velvet'].includes(o.material.name)||o.name.startsWith('Gumball')||o.name.startsWith('HoneyHorn'))lacquer(o)
 if(o.material.name==='DG_Chrome'&&!/^(Weave|Grille|Wire|Fret|Pedestal)/.test(o.name))o.material=silver
 if(o.name==='Sunburst'){
  const geometry=o.geometry,p=geometry.attributes.position
  const hues=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
   const edge=T.MathUtils.smoothstep(Math.abs(p.getY(i)),13,42)
   const hue=new T.Color(0xffbf6b).lerp(new T.Color(0xa14c26),edge*.78)
   if(p.getZ(i)<8.8)hue.lerp(new T.Color(0xffcb77),.63)
   hue.toArray(hues,i*3)
  }
  geometry.setAttribute('color',new T.BufferAttribute(hues,3))
  o.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.16})
 }
 if(o.material.name==='DG_Nickel'){o.material.metalness=.44;o.material.emissive.setHex(0xa29384)}
 if(o.userData.pile)coats.push(o)
})
let slice=performance.now()
for(const [i,o] of coats.entries()){
 total+=groom(o,quality.density,quality.steps)
 if(performance.now()-slice>38){
  loaded(.44+.15*(i+1)/coats.length,'Fluffing the fur')
  await paint()
  slice=performance.now()
 }
}
loaded(.60,'Setting up instruments')
await paint()
console.log('Strands',total)
finishPiano(get("Piano"))
finishKit(get("Drums"))
await batchStage(band,get,quality.small)
budget=frameBudget(renderer,quality,coats,params)
resize();window.addEventListener('resize',resize)
loaded(.67,'Lighting the stage')
await paint()
const {pipe,glow,sun,contacts,dim}=light(scene,renderer,cam,get('Terrazzo'),quality)
lightFibers(sun)
const stageFX=concert(scene,cam,get,quality)
const rig=performanceRig(get,cam)
loaded(.76,'Getting the song ready')
await paint()
const transport=await recording(params)
loaded(.83,'Syncing the moves')
await paint()
const updatePanel=controls({rig,transport,view,renderer,glow,grain,dust,contacts,params,stageFX})
let frames=0,last=performance.now()

const motion=interaction(renderer.domElement,cam,get)
const reactions=taps(renderer.domElement,cam,rig,get)
const savedFur=dynamics.vectors.map(v=>v.clone())
let breezeFrom=0,clockFrom=0,mistOffset=0,entryCut=null
const blendCycle=(from,to,period,u)=>to+(from-to-Math.round((from-to)/period)*period)*(1-u)
const wideFrom=new T.Quaternion(),centerFrom=new T.Vector3(),center=new T.Vector3(),axis=new T.Vector3()
let wasWaiting=false,idleTime=0,elapsed=1,zoomFrom=1,preview=params.has('time')||params.has('beat')
let lastBeat=0,lastSeconds=0,restBeat=0,restTime=0
const opening=!preview&&!transport.demo&&!params.has('shot')&&params.get('intro')!=='0'&&
 (!params.has('clean')||params.has('intro'))&&!matchMedia('(prefers-reduced-motion: reduce)').matches?
 entrance(cam,view,transport):null
const focusPoint=out=>out.copy(cam.position).addScaledVector(cam.getWorldDirection(axis),opening?.distance??3000)
function renderAt(seconds,dt=0,captureFps=0,live=false){
 if(transport.playing)preview=false
 const waiting=live&&!preview&&!transport.playing
 const changed=waiting!==wasWaiting
 if(changed){
  elapsed=frames?0:1
  if(live&&frames){
   rig.remember()
   wideFrom.copy(cam.quaternion);zoomFrom=cam.zoom;focusPoint(centerFrom)
   savedFur.forEach((v,i)=>v.copy(dynamics.vectors[i]))
   // Secondary motion keeps running across a play or pause transition.
   reactions.fluff(savedFur,-1)
   breezeFrom=breeze.value;clockFrom=clock.value
   entryCut=null
   stageFX.take()
   if(!waiting){
    mistOffset=lastSeconds+mistOffset-(transport.demo?transport.beat*60/transport.bpm:seconds)
   }
  }
  if(waiting){
   view.inspect=frames?0:Math.max(0,view.mode)
   restBeat=lastBeat-.5*elapsed
   restTime=lastSeconds-elapsed
  }
  wasWaiting=waiting
 }
 if(waiting)idleTime+=dt
 elapsed+=dt
 const mode=waiting?view.inspect:view.mode
 if(changed||view.shown!==mode){view.show(mode);view.shown=mode}
 view.waiting=waiting
 motion.aim(dt)
 reactions.advance(dt)
 view.cut=compose(cam,get,seconds,mode,motion.pan.x,motion.pan.y,captureFps)
 // Ease into playback without delaying the audio or softening the next cut.
 if(entryCut===null)entryCut=view.cut
 const settle=live?T.MathUtils.smoothstep(elapsed,0,waiting?.42:.43):1
 const enter=live?T.MathUtils.smootherstep(elapsed,0,waiting?.28:.69):1
 const cameraTime=waiting?.78:.56
 if(live&&elapsed<cameraTime&&entryCut===view.cut&&(!waiting||!view.inspect)){
   const u=T.MathUtils.smootherstep(elapsed,0,cameraTime)
   focusPoint(center).lerp(centerFrom,1-u)
   cam.quaternion.slerp(wideFrom,1-u)
   cam.zoom=zoomFrom*(cam.zoom/zoomFrom)**u
   cam.position.copy(center).addScaledVector(cam.getWorldDirection(axis),-3000)
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 }
 opening?.step(dt,live,frames)
 let song=null
 if(waiting)rig.wait(idleTime,transport.energy,settle)
 else if(transport.demo)rig.play(transport.beat,transport.energy,null,null,settle)
 else {
  song=rig.at(seconds,transport.energy,settle)
  transport.beat=song.beat
 }
 motion.react(dt,view.cut)
 const beat=waiting?idleTime/2:transport.beat
 dynamics.update(beat,transport.energy,transport.bpm,transport.follow,waiting||transport.demo?null:seconds,waiting)
 if(settle<1)dynamics.vectors.forEach((v,i)=>v.lerp(savedFur[i],1-settle))
 reactions.fluff(dynamics.vectors)
 breeze.value=blendCycle(breezeFrom,beat*Math.PI,4*Math.PI,settle)
 lastBeat=waiting?restBeat+elapsed*.5:beat
 lastSeconds=waiting?restTime+elapsed:transport.demo?beat*60/transport.bpm:seconds
 clock.value=blendCycle(clockFrom,lastBeat,4,settle)
 stageFX.update(lastSeconds,lastBeat,song,waiting,elapsed,enter,live?mistOffset:0)
 dim(stageFX.cue.dim*stageFX.dimming)
 updatePanel()
 pipe.render()
}
if(!transport.demo)dynamics.update(0,0,transport.bpm,0,0)
loaded(.91,'Warming up the lights')
await paint()
// At 120 Hz, leave alternate refreshes free for input and compositing.
// Compare rAF timestamps so work in the previous callback cannot skew it.
let lastStamp=-Infinity
renderer.setAnimationLoop(stamp=>{
 if(stamp>lastStamp&&stamp-lastStamp<9.5)return
 lastStamp=stamp
 const now=performance.now()
 if(transport.demo&&transport.playing)transport.beat+=Math.min(60,now-last)*transport.bpm/60000
 const gap=now-last,dt=Math.min(.05,gap/1000)
 last=now
 renderAt(transport.seconds,dt,0,true)
 if(frames>5)budget.sample(now,gap,performance.now()-now)
 if(++frames===1)loaded(.97,'Final sound check')
 if(frames===2){
  loaded(1,'Ready to play')
  if(!opening)document.getElementById('load')?.remove()
  console.log('READY')
 }
})
window.stage={quality,opening,renderAt,rig,transport,scene,get,cam,renderer,pipe,view,glow,motion,stageFX}

