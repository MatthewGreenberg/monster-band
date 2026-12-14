import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {attribute,color,uniformArray,vertexStage} from 'three/tsl'
import {BufferAttribute,Mesh,Matrix4,Skeleton,SkinnedMesh,MeshStandardNodeMaterial} from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Bake only rigid parts into the space of the joint that drives them.
// The source object index still supplies the tom pivots for stick targeting.
const moving=/Target$|Torso$|Boot|^Cymbal[01]$|^String\d|^Ivory|^Signal|^Sunburst$/
function combine(root){
 const groups=new Map(),inv=new Matrix4().copy(root.matrixWorld).invert()
 function gather(o){
  if(moving.test(o.name)||o.isSkinnedMesh||o.userData.pile)return
  if(o.isMesh&&!o.children.length&&!o.material.transparent){
   if(!groups.has(o.material))groups.set(o.material,[])
   groups.get(o.material).push(o)
  }
  for(const c of o.children)gather(c)
 }
 for(const c of root.children)gather(c)
 for(const [mat,nodes] of groups){
  if(nodes.length<2)continue
  const pieces=nodes.map(o=>o.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(inv,o.matrixWorld)))
  const g=mergeGeometries(pieces)
  if(!g)continue
  const result=new Mesh(g,mat)
  result.userData.parts=nodes.length
  result.name=root.name+' • '+(mat.name||'hardware')
  result.castShadow=nodes.some(o=>o.castShadow)
  result.receiveShadow=nodes[0].receiveShadow
  root.add(result)
  for(const o of nodes)o.removeFromParent()
  for(const p of pieces)p.dispose()
 }
}
// A finger joint is a rigid skin influence, with its vertices already in
// joint space. Keep the original targets for IK, taps and pose blending.
// All of one player's fingers share one skin and one layer of fibers.
function bindPieces(root,nodes,name,shadow,material=null){
 const identity=new Matrix4()
 const skeleton=new Skeleton(nodes,nodes.map(()=>identity))
 for(const layer of material?[0]:[0,1]){
  const parts=nodes.map(o=>layer?o.children.at(-1):o)
  const pieces=parts.map((part,i)=>{
   const g=part.geometry.clone(),n=g.attributes.position.count
   const indices=new Uint16Array(n*4),weights=new Float32Array(n*4)
   for(let k=0;k<indices.length;k+=4){indices[k]=i;weights[k]=1}
   g.setAttribute('skinIndex',new BufferAttribute(indices,4))
   g.setAttribute('skinWeight',new BufferAttribute(weights,4))
   return g
  })
  const g=mergeGeometries(pieces)
  const mesh=new SkinnedMesh(g,material||parts[0].material)
  mesh.name=name+(layer?' • fibers':'')
  mesh.frustumCulled=false
  mesh.castShadow=!layer&&shadow
  mesh.receiveShadow=!layer
  mesh.bind(skeleton,identity)
  if(layer)mesh.geometry.userData.stride=3
  root.add(mesh)
  for(const p of parts)p.visible=false
  for(const p of pieces)p.dispose()
 }
}
function keyboard(get){
 const keys=Array.from({length:29},(_,i)=>get('Ivory'+i).children[0])
 const bars=Array.from({length:9},(_,i)=>get('Signal'+i))
 const mat=new MeshStandardNodeMaterial()
 const src=keys[0].material
 mat.color.copy(src.color);mat.roughness=src.roughness;mat.metalness=src.metalness
 const amounts=keys.map(()=>0)
 const light=uniformArray(amounts,'float')
 mat.emissiveNode=color(0xff752e).mul(vertexStage(light.element(attribute('skinIndex','uvec4').x)))
 keys.forEach((key,i)=>{key.userData.keyLight=x=>amounts[i]=x})
 bindPieces(get('Piano'),keys,'Ivories',false,mat)
 bindPieces(get('Piano'),bars,'Meters',false,bars[0].material)
}
function hands(root,small){
 const nodes=[]
 root.traverse(o=>{
  if(o.userData.pile&&!o.isSkinnedMesh&&/^(FeltFinger|.*F[012]Pad|.*Grip)/.test(o.name))nodes.push(o)
 })
 if(nodes.length)bindPieces(root,nodes,root.name+' fingers',!small)
}

// Keep the Blender source intact. Replace only the index buffer of dense
// rigid meshes after grooming, preserving authored colors, UVs and normals.
async function compactProps(band){
 if(!MeshoptSimplifier.supported)return
 await MeshoptSimplifier.ready
 const done=new Set()
 band.traverse(o=>{
  if(!o.isMesh||o.isSkinnedMesh||o.name.includes('• fibers')||/^String/.test(o.name))return
  const g=o.geometry,p=g.attributes.position
  if(!g.index||g.index.count<1500||p.isInterleavedBufferAttribute||done.has(g))return
  done.add(g)
  const target=Math.floor(g.index.count*(g.index.count>30000?.20:.42)/3)*3
  const [indices]=MeshoptSimplifier.simplify(g.index.array,p.array,3,target,.003)
  g.setIndex(new BufferAttribute(indices,1))
 })
}
export async function batchStage(band,get,small){
 if(small)await compactProps(band)
 for(const name of ['Drums','Piano','Microphone','Mustang','Woven_label','Cymbal0','Cymbal1','Sneaker','Sneaker001']){
  const root=get(name)
  if(root)combine(root)
 }
 keyboard(get)
 for(const name of ['Vox','Keys','Bass','Drums'])hands(get(name),small)
 // The fur uses its solid undercoat as a shadow caster. Tiny accessory
 // shadows fall inside the silhouette of their parent prop or player.
 band.traverse(o=>{
  if(!o.isMesh||!o.castShadow||o.isSkinnedMesh)return
  if(small&&/Hand$|Thumb$|^(String|Porcelain|Pin|Vintage|Pickguard|Rosewood|Sole|Felt|Fascia|Stick_shaft)/.test(o.name))o.castShadow=false
  if(o.userData.pile)return
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
  if(o.geometry.boundingSphere.radius<(small?23:8)||
     /^(Natural|Weave|Wire|Signal|Sharp|.*Lid|.*Iris|.*Smile|.*Eye|.*F[0-2]|.*Badge|.*Thumb)/.test(o.name))o.castShadow=false
 })
}
