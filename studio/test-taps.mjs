import fs from 'node:fs'
import assert from 'node:assert/strict'
import {Vector4} from 'three/webgpu'
import {zones} from '../src/coat-motion.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {performanceRig} from '../src/performance.js'
import {taps} from '../src/taps.js'
global.window={addEventListener(){}}
const {scene}=await new GLTFLoader().parseAsync(fs.readFileSync('public/band.glb').buffer,'')
const get=n=>scene.getObjectByName(n),rig=performanceRig(get)
const clicks=taps(window,null,rig,get)
for(const phase of [.155,.397]){
 for(const [j,p] of Object.values(rig.players).entries()){
  p.reaction.tap();p.reaction.advance(phase*[.66,.50,.73,.55][j])
 }
 for(const energy of [1,1.3]){
  let worst={},count=0
  for(let i=0;i<5056;i++){
   rig.at(i/30,energy)
   for(const a of Object.values(rig.arms)){
    if(a.error<.001)continue
    count++
    if(!worst[a.tag]||worst[a.tag][0]<a.error)worst[a.tag]=[a.error,i/30]
   }
  }
  if(count)throw Error('Tap moved a hand beyond reach '+JSON.stringify({phase,energy,count,worst}))
  console.log('All eight wrists in reach at tap phase',phase,'energy',energy)
 }
 for(const p of Object.values(rig.players))p.reaction.advance(1)
}

// Freeze the song clock to isolate motion caused by taps. Fur and accessories
// must still be moving when the body comes to rest, then settle completely.
const players=Object.values(rig.players)
const trim=['HornL','HornR','KnitCrown','Beanie'].map(get)
const field=Array.from({length:16*zones},()=>new Vector4())
function sample(dt){
 clicks.advance(dt)
 rig.at(40)
 for(const v of field)v.set(0,0,0,0)
 clicks.fluff(field)
}
sample(4)
const home=trim.map(o=>o.quaternion.clone())
const travel=()=>trim.map((o,i)=>o.quaternion.angleTo(home[i]))
for(const fps of [24,60,120]){
 const coatPeak=[0,0,0,0],trimPeak=coatPeak.slice()
 for(const p of players)p.reaction.tap()
 for(let frame=0;frame<fps*4;frame++){
  sample(1/fps)
  const angle=travel()
  for(const [j,p] of players.entries()){
   if(p.reaction.value!==0)continue
   for(let i=0;i<zones;i++)coatPeak[j]=Math.max(coatPeak[j],Math.abs(field[(j*zones+i)*4].y))
  }
  if(!players[1].reaction.value&&!players[2].reaction.value){
   angle.forEach((v,i)=>trimPeak[i]=Math.max(trimPeak[i],v))
  }
 }
 assert.ok(coatPeak.every(y=>y>.2),String(coatPeak))
 assert.ok(trimPeak.every(angle=>angle>.001),String(trimPeak))
 assert.ok(players.every(p=>!p.reaction.active))
 assert.ok(travel().every(x=>x<.00001))
 assert.ok(field.every(v=>v.lengthSq()===0))
 console.log('Follow-through and rest at',fps,'fps',coatPeak.map(x=>x.toFixed(2)),trimPeak.map(x=>x.toFixed(3)))
}
