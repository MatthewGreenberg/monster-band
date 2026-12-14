import {MeshStandardNodeMaterial} from 'three/webgpu'
import {normalView,positionView,smoothstep,abs,vec3} from 'three/tsl'
import {fill} from './house.js'
import {scatter} from './laser-light.js'

// A pair of long studio softboxes reflected in the metal and smoked glass.
// Include position so a flat surface picks up a moving ribbon of light, even
// through the orthographic lens. PBR lighting still supplies the key and shadows.
export function finishPiano(piano){
 const n=normalView
 const reflected=n.mul(n.z.mul(2)).sub(vec3(0,0,1))
 const x=reflected.x.add(reflected.z.mul(.42)).add(positionView.x.mul(.0036)).sub(positionView.y.mul(.0012))
 const stripe=(at,w,feather)=>smoothstep(w,w+feather,abs(x.sub(at))).oneMinus()
 const gold=stripe(-.48,.033,.064).mul(.92).add(stripe(-.44,.09,.19).mul(.42))
 const ice=stripe(.48,.042,.068).mul(.81).add(stripe(.59,.12,.22).mul(.42))
 const line=stripe(.61,.008,.017).mul(.76)
 const edge=smoothstep(.55,.98,abs(n.z).oneMinus()).mul(.47)
 const lights=vec3(1,.8,.57).mul(gold).add(vec3(.68,.85,1).mul(ice.add(line))).add(edge)
 const materials=new Map()
 const types={
  DG_RoseAlloy:[.56,.32,[.38,.102,.14]],
  DG_DiamondCut:[1.03,.46,[.21,.21,.28]],
  DG_SmokeGlass:[.091,.085,[.004,.006,.013]],
  DG_PolishedEbony:[.084,.038,[.003,.004,.008]],
  DG_Graphite:[.13,.086,[.023,.02,.032]]
 }
 piano.traverse(o=>{
  const source=o.material,settings=types[source?.name]
  if(!settings)return
  if(!materials.has(source)){
   const [spec,laser,base]=settings
   const mat=new MeshStandardNodeMaterial({color:source.color,roughness:source.roughness,metalness:source.metalness})
   mat.name=source.name
   mat.emissiveNode=lights.mul(spec).add(vec3(...base)).mul(fill).add(scatter.mul(laser))
   materials.set(source,mat)
  }
  o.material=materials.get(source)
 })
}
