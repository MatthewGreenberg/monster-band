// Run in the dev player to sample the stage for the Blender preview.
import {compose} from '../src/director.js'
import {duration} from '../src/song.js'
import {Vector3,Quaternion,PlaneGeometry} from 'three/webgpu'
export async function exportStage(){
 const {cam,stageFX,get}=window.stage
 const textures={},objects=[],moving=[],frames=[],house=[]
 const geo=new PlaneGeometry(1,1),z=new Vector3(0,0,1),rotation=new Quaternion()
 function sample(i){
  const t=i/30
  const cut=compose(cam,get,t,-1,0,0,30)
  const s=window.stage.rig.at(t)
  stageFX.update(t,s.beat,s,false)
  stageFX.group.updateMatrixWorld(true)
  return cut
 }
 function pose(o){
  const p=o.position,k=o.scale,q=o.isSprite?rotation.setFromAxisAngle(z,o.material.rotation).premultiply(cam.quaternion):o.quaternion
  return [p.x,-p.z,p.y,q.w,q.x,-q.z,q.y,k.x,k.z,k.y,o.material.opacity]
 }
 sample(0)
 stageFX.group.traverse(o=>{
  if(!o.isMesh&&!o.isSprite)return
  const m=o.material,map=m.map
  const role=o.name==='Mist'||map?.image.width===1024?'Mist':!map?'Shell':map.image.width===256?'Beam':'Glow'
  const data={role,color:m.color.toArray(),lit:!!m.isMeshStandardMaterial}
  if(map){
   data.tex=map.uuid
   if(!textures[map.uuid])textures[map.uuid]=map.image.toDataURL().split(',')[1]
  }
  if(role==='Mist'||role==='Glow'||role==='Beam'){
   data.samples=[]
   moving.push([o,data])
  }
  const geometry=data.samples?geo:o.geometry.clone().applyMatrix4(o.matrixWorld)
  data.xyz=Array.from(geometry.attributes.position.array)
  data.idx=geometry.index?Array.from(geometry.index.array):Array.from({length:data.xyz.length/3},(_,i)=>i)
  if(map)data.uv=Array.from(geometry.attributes.uv.array)
  objects.push(data)
 })
 const count=Math.ceil(duration*30)
 let last=-1,previousPairs=-1
 for(let i=0;i<count;i++){
  const cut=sample(i)
  const pairs=stageFX.cue.pairs
  if(i%3&&cut===last&&pairs===previousPairs&&i<count-1)continue
  previousPairs=pairs
  frames.push([i+1,cut])
  house.push(stageFX.cue.dim)
  last=cut
  for(const [o,data] of moving)data.samples.push(pose(o))
 }
 return {textures,objects,frames,house}
}
