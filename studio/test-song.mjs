import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {performanceRig} from '../src/performance.js'
import {duration} from '../src/song.js'
import score from '../src/score.js'
const {scene}=await new GLTFLoader().parseAsync(fs.readFileSync('public/band.glb').buffer,'')
const rig=performanceRig(n=>scene.getObjectByName(n))
for(const e of [1,1.3,.2]){
 const max={},count={}
 for(let i=0;i<duration*60;i++){
  rig.at(i/60,e)
  for(const a of Object.values(rig.arms)){
   if(!Number.isFinite(a.error))throw Error(a.tag)
   if(a.error>.001){
    if(!max[a.tag]||a.error>max[a.tag][0])max[a.tag]=[a.error,i/60]
    count[a.tag]=(count[a.tag]||0)+1
   }
  }
 }
 console.log(e,max,count)
}

// Test physical fingertip and stick contact at the exact detected timestamps.
const get=n=>scene.getObjectByName(n)
const {Vector3}=await import('three/webgpu')
const local=(id,o)=>o.worldToLocal(get(id).getWorldPosition(new Vector3()))
let worst=0,hits=0
for(const [side,row] of score.sticks.entries()){
 for(const [time,index] of row){
  rig.at(time)
  const id=[['RackA','RackA','RackB','Cymbal0'],['RackB','Cymbal1','FloorTom','RackB']][side][index]
  const p=local('Drums'+(side?'R':'L')+'Tip',get(id)),r=Math.hypot(p.x,p.z)
  const y=id.startsWith('Cymbal')?.00155*(55-r)**2+.058*(55-r):({RackA:27,RackB:21,FloorTom:24})[id]+1.1
  worst=Math.max(worst,Math.abs(y+1.95-p.y));hits++
 }
}
let keys=0,gap=0
for(const [side,row] of score.keys.entries()){
 for(const [t,n,mask] of row){
  rig.at(t)
  for(let i=0;i<3;i++)if(mask&(1<<i)){
   const p=local('Keys'+(side?'R':'L')+'F'+i+'Pad',get('Ivory'+(n+i-1)))
   gap=Math.max(gap,Math.abs(p.y-7.75));keys++
  }
 }
}
let frets=0,plucks=0
score.bass.forEach(([t,string,n,finger],i)=>{
 rig.at(t)
 const neck=get('Mustang')
 const fret=local('BassRF'+finger+'Pad',neck),pluck=local('BassLF'+(i%2)+'Pad',neck)
 if(Math.abs(fret.z-16.33)<.01&&Math.abs(fret.y-(string*4-6))<.01)frets++
 if(Math.abs(pluck.z-4.25-16.7+(pluck.x+27)*2.6/181)<1&&Math.abs(pluck.y-(string*4-6))<.01)plucks++
})
console.log({hits,worst,keys,gap,frets,plucks})
if(worst>.1||gap>.1||frets!==score.bass.length||plucks!==score.bass.length)throw Error('Instrument contact lost')

