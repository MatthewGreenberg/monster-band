// Measure the projected gap between the mouth and upper bout in the edit,
// wide view, bassist close-up and head-on rig view, including click extremes.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3,Matrix4,OrthographicCamera} from 'three/webgpu'
import {performanceRig} from '../src/performance.js'
import {compose} from '../src/director.js'
import {taps} from '../src/taps.js'
global.window={addEventListener(){}}
const {scene}=await new GLTFLoader().parseAsync(fs.readFileSync('public/band.glb').buffer,'')
const get=n=>scene.getObjectByName(n),cam=new OrthographicCamera(-512,512,512,-512,1,9000),rig=performanceRig(get,cam),mouth=get('BassSmile'),g=get('Mustang'),body=get('Sunburst')
taps(window,cam,rig,get)
const inv=new Matrix4(),mx=new Matrix4(),pt=new Vector3()
const corners=o=>{
 const a=o.geometry.attributes.position,r=[],s=new Set()
 for(let i=0;i<a.count;i++){
  const p=new Vector3().fromBufferAttribute(a,i),k=[p.x,p.y,p.z].map(x=>Math.round(x*.8)).join(',')
  if(!s.has(k)&&((o===mouth&&p.z>-4)||(o===body&&p.y>20)))r.push(p)
  s.add(k)
 }
 return r
}
const smiles=corners(mouth),bass=corners(body)
assert(smiles.length && bass.length)
const indices=[-1,0,3,5]
for(const power of [1,1.3])for(const compression of [0,.155,.397]){
 const bounce=rig.players.Bass.reaction
 bounce.advance(4)
 if(compression){bounce.tap();bounce.advance(.73*compression)}
 let stats=indices.map(()=>[1e6,0,0]),reach=0
 for(let i=0;i<5056;i++){
  const t=i/30
  rig.at(t,power);get('Bass').updateMatrixWorld(true)
  reach=Math.max(reach,...Object.values(rig.arms).map(a=>a.error))
  for(const [k,mode] of indices.entries()){
   if(mode===5)inv.copy(get('Bass').matrixWorld).invert()
   else{compose(cam,get,t,mode);inv.copy(cam.matrixWorldInverse)}
   let left=1e6,right=-1e6,low=1e6,top=-1e6
   mx.multiplyMatrices(inv,mouth.matrixWorld)
   for(const v of smiles){
    pt.copy(v).applyMatrix4(mx)
    left=Math.min(left,pt.x);right=Math.max(right,pt.x);low=Math.min(low,pt.y)
   }
   mx.multiplyMatrices(inv,body.matrixWorld)
   for(const v of bass){
    pt.copy(v).applyMatrix4(mx)
    if(pt.x>left-3&&pt.x<right+3)top=Math.max(top,pt.y)
   }
   if(mode===-1&&(left>512/cam.zoom||right< -512/cam.zoom||low>512/cam.zoom||low< -512/cam.zoom))continue
   if(low-top<stats[k][0]){stats[k][0]=+(low-top).toFixed(2);stats[k][1]=+t.toFixed(2)}
   if(low-top<2)stats[k][2]++
  }
 }
 console.log('Bass clearance', {power,compression,reach,stats})
 assert(stats.every(([gap])=>gap>0 && gap<1e6),'Bassist mouth overlaps instrument or missing samples')
}
