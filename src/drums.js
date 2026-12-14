import {MeshBasicNodeMaterial,MeshStandardNodeMaterial} from 'three/webgpu'
import {abs,cameraWorldMatrix,clamp,color,dot,exp2,fwidth,length,mix,modelWorldMatrix,
 normalWorld,normalize,output,max,positionLocal,positionWorld,reflectVector,sin,smoothstep,vec3,vec4} from 'three/tsl'
import {fill} from './house.js'
import {scatter} from './laser-light.js'

// Long warm and cool light sources, with a dark horizon between the floor
// and sky. The reflected ray changes with the lens and the moving hardware.
const R=reflectVector
const strip=(u,at,width,soft)=>smoothstep(width,width+soft,abs(u.sub(at))).oneMinus()
const x=R.x.add(R.z.mul(.36)).add(positionWorld.x.mul(.0012))
const y=R.y.add(R.z.mul(.09))
const key=strip(x,-.65,.07,.145).add(strip(x,-.39,.009,.05).mul(.68))
const rim=strip(x,.67,.045,.13).add(strip(x,.49,.012,.04).mul(.82))
const overhead=strip(y,.79,.052,.14)
const lamps=vec3(1,.86,.71).mul(key).add(vec3(.66,.81,1).mul(rim)).add(vec3(1,.92,.89).mul(overhead))
const sky=mix(vec3(.13,.038,.047),vec3(.19,.24,.39),smoothstep(-.09,.25,y))
 .add(vec3(.79,.52,.37).mul(strip(y,-.21,.018,.064)))
 .mul(smoothstep(.025,.19,abs(y)).mul(.96).add(.04))
const stageFill=mix(fill,vec3(1),.21)
function chrome(mat){
 mat.color.multiplyScalar(.26)
 mat.emissiveNode=sky.mul(.54).add(lamps.mul(.9)).add(lamps.pow(4).mul(.49)).mul(stageFill).add(scatter.mul(.42))
}

function cymbal(mat){
 // Use the actual cymbal's local frame, including the tilt left after a hit.
 mat.color.multiplyScalar(.19)
 const p=positionLocal.xz,r=length(p)
 const axis=modelWorldMatrix.mul(vec4(0,1,0,0)).xyz
 const tangent=modelWorldMatrix.mul(vec4(p.y,0,p.x.negate(),0)).xyz.div(r.max(.001))
 const view=cameraWorldMatrix.mul(vec4(0,0,1,0)).xyz
 const bell=smoothstep(9,16,r).oneMinus()
 const edge=smoothstep(53.7,54.98,r)
 // Fade unresolved lathe marks in the wide shot to avoid sparkling aliases.
 const pixel=fwidth(r)
 const lines=sin(r.mul(7.35)).mul(smoothstep(.15,.56,pixel).oneMinus()).mul(.20)
   .add(sin(r.mul(3.65)).mul(smoothstep(.4,1.03,pixel).oneMinus()).mul(.125))
   .add(sin(r.mul(1.72)).mul(.049))
 const rings=strip(r,15.8,.17,.46).add(strip(r,48.3,.24,.42)).add(strip(r,50.1,.09,.32))
 const spin=lines.mul(1.25).add(1).sub(rings.mul(.26))
 // A brushed disc spreads each light across the grooves. Its highlight
 // tightens along the local tangent, with a smaller return on the far side.
 function sheen(location){
  const L=normalize(location.sub(positionWorld))
  const H=normalize(view.add(L))
  const t=dot(tangent,H)
  const v=t.mul(t)
  const width=exp2(v.mul(-19)).mul(.46).add(exp2(v.mul(-195)).mul(.99))
    .add(exp2(v.mul(-1150)).mul(1.45))
  const facing=clamp(dot(normalWorld,H),0,1)
  return width.mul(facing.pow(18).mul(1.14).add(.19))
     .mul(clamp(dot(axis,L),0,1))
 }
 const warm=sheen(vec3(-430,655,-90)),cool=sheen(vec3(590,585,-590))
 const flash=vec3(1.69,.89,.27).mul(warm).add(vec3(.84,.77,.55).mul(cool))
 const amber=smoothstep(-.18,.41,R.x.negate().add(R.y.mul(.065)))
 const copper=mix(vec3(.057,.029,.022),vec3(.46,.207,.043),amber)
 const spec=lamps.mul(vec3(.86,.46,.19)).mul(bell.mul(.64).add(edge.mul(.78)).add(.042))
 const bronze=copper.add(flash).mul(spin).add(spec).add(vec3(.48,.25,.075).mul(edge))
 mat.emissiveNode=bronze.mul(stageFill).add(scatter.mul(vec3(.43,.36,.24)))
}
function pearl(mat){
 const base=color(mat.color)
 const lacquer=mix(base.mul(vec3(.48,.24,.24)),base,smoothstep(-.35,.43,normalWorld.x.negate()))
 mat.colorNode=lacquer
 mat.emissiveNode=lamps.mul(vec3(.205,.133,.092)).add(lacquer.mul(.16)).mul(fill).add(scatter.mul(.25))
}
export function finishKit(drums){
 // Low-contrast, world-locked shading on thin tubes. No specular, laser
 // or view vector terms here. Only the slow stage dimmer changes brightness.
 const satin=new MeshBasicNodeMaterial()
 satin.name='DG_StandSatin'
 const side=dot(normalWorld,vec3(-.81,.28,.51)).mul(.5).add(.5)
 satin.colorNode=mix(vec3(.115,.11,.145),vec3(.45,.445,.49),side).mul(fill)
 const cache=new Map()
 const finishes={DG_KitChrome:chrome,DG_SpunBronze:cymbal,DG_Lacquer:pearl,DG_ApricotPearl:pearl}
 drums.traverse(o=>{
  const src=o.material,finish=finishes[src?.name]
  if(src?.name===satin.name){o.material=satin;return}
  if(!finish)return
  if(!cache.has(src)){
   const mat=new MeshStandardNodeMaterial({color:src.color,metalness:src.metalness,roughness:src.roughness})
   mat.name=src.name
   finish(mat)
   // Roll off extreme sun glints before they spread through the bloom pass.
   const peak=max(output.r,max(output.g,output.b))
   mat.outputNode=vec4(output.rgb.div(peak.mul(.254).add(1)),output.a)
   cache.set(src,mat)
  }
  o.material=cache.get(src)
 })
}
