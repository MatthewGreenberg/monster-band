// Check the deformed sleeve vertices in bass space against conservative
// envelopes for the body and neck, including the thumb behind the neck.
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3, Matrix4} from 'three/webgpu'
import {performanceRig} from '../src/performance.js'
import {duration} from '../src/song.js'
const {scene}=await new GLTFLoader().parseAsync(fs.readFileSync('public/band.glb').buffer,'')
const get=n=>scene.getObjectByName(n),g=get("Mustang"),rig=performanceRig(get)
const p=new Vector3(),mx=new Matrix4(),inv=new Matrix4()
const parts=['BassLSleeve','BassRSleeve','BassLHand','BassRHand','BassLThumb','BassRThumb'].map(get)
for(const side of ['L','R'])for(let i=0;i<3;i++)for(const link of ['Base','End','Pad']){
 const o=get('Bass'+side+'F'+i+link)
 parts.push(link==='Pad'?o:o.children[0])
}
const samples=+(process.argv[2]||30)
let fail=false
for(const energy of [1.3,1,.2]){
 const min=parts.map(()=>[Infinity])
 for(let frame=0;frame<Math.ceil(duration*samples);frame++){
  rig.at(frame/samples,energy)
  get('Bass').updateMatrixWorld(true)
  inv.copy(g.matrixWorld).invert()
  for(const [index,o] of parts.entries()){
   mx.multiplyMatrices(inv,o.matrixWorld)
   const vertices=o.geometry.attributes.position
   for(let j=0;j<vertices.count;j++){
    o.getVertexPosition(j,p).applyMatrix4(mx)
    const {x,y,z}=p
    // Cover the entire back and both bouts, plus the neck and fingerboard.
    const body=Math.max(-48-x,x-(y<0?45:55),Math.abs(y)-43,Math.abs(z)-9)
    const neck=Math.max(9-x,x-155,Math.abs(y)-8.8,-8.8-z,z-12)
    const bridge=Math.max(-32-x,x-14,Math.abs(y)-11,9-z,z-17)
    const clearance=Math.min(body,neck,index>=6?Math.max(-31-x,x-12,Math.abs(y)-10,9-z,z-15):bridge)
    if(clearance<min[index][0])min[index]=[clearance,frame/samples,x,y,z]
   }
  }
 }
 for(const [i,a] of min.entries()){
  if(i<6||a[0]<.1)console.log(energy,parts[i].parent.name,parts[i].name,a.map(v=>+v.toFixed(2)))
  if(a[0]<0)fail=true
 }
}
if(fail)throw Error('Bass intersection')
