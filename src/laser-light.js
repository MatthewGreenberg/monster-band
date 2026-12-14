import {mistFill,globeSpill} from './house.js'
import {Vector4,MeshBasicNodeMaterial} from 'three/webgpu'
import {Fn,If,uniformArray,positionWorld,normalWorldGeometry,normalViewGeometry,
 vertexStage,abs,vec3,vec4,dot,exp2,smoothstep,materialColor,max} from 'three/tsl'

// One world-space light field for the ribbons, moving fibers and soft mist.
// Pack each finite segment's origin + length, unit axis and linear RGB power.
const data=Array.from({length:12*3},()=>new Vector4(0,0,0,0))
const rays=uniformArray(data,'vec4')
export function writeRay(index,start,axis,length,o){
 const i=3*index,c=o.material.color
 const power=o.visible?o.material.opacity:0
 data[i].set(start.x,start.y,start.z,length)
 data[i+1].set(axis.x,axis.y,axis.z,0)
 data[i+2].set(c.r*power,c.g*power,c.b*power,power)
}
const field=mist=>Fn(()=>{
 const total=vec3(0).toVar()
 for(let i=0;i<data.length;i+=3){
  // This branch is uniform across the draw. Idle uses only four rays.
  const radiance=rays.element(i+2)
  If(radiance.w.greaterThan(0),()=>{
   const source=rays.element(i),axis=rays.element(i+1).xyz
   const p=positionWorld.sub(source.xyz).toVar()
   const depth=dot(p,axis).toVar()
   const offset=p.sub(axis.mul(depth)).toVar()
   const d2=dot(offset,offset).toVar()
   // Fade out with the beam texture. Soft core surrounded by a wider halo.
   const fade=smoothstep(-16,mist?238:48,depth).mul(smoothstep(mist?.76:.94,mist?1:1.09,depth.div(source.w.max(1))).oneMinus())
   const core=exp2(d2.mul(mist?-1/1450:-1/1024))
   const halo=exp2(d2.mul(mist?-1/9500:-1/7800))
   const light=core.mul(mist?.64:1.08).add(halo.mul(mist?.26:.56))
   const wrap=mist?1:smoothstep(-.94,.52,dot(normalWorldGeometry,axis).negate()).mul(.83).add(.17)
   total.addAssign(radiance.xyz.mul(fade.mul(light).mul(wrap)))
  })
 }
 // Preserve the hue when several beams meet.
 const peak=max(total.x,max(total.y,total.z))
 return total.div(peak.mul(mist?.28:.22).add(1))
})()
const grazing=abs(normalViewGeometry.z).oneMinus().pow(2)
export const coatLight=field(false).mul(grazing.mul(1.25).add(.69))
export const scatter=field(true)
// The broad light field varies slowly across a mist sheet. Interpolate
// it across the grid instead of tracing 12 beams per transparent pixel.
function mistColor(light,spill){
 const brightness=max(light.x,max(light.y,light.z))
 return vec4(materialColor.rgb.mul(mistFill).div(brightness.mul(1.65).add(1)).add(light).add(spill.mul(1.55)),materialColor.a)
}
const smoothMist=mistColor(vertexStage(scatter),vertexStage(globeSpill))
const fullMist=mistColor(scatter,globeSpill)
export function mistMaterial(color,map,interpolate){
 const mat=new MeshBasicNodeMaterial({color,map,transparent:true,depthWrite:false,alphaTest:.002})
 mat.colorNode=interpolate?smoothMist:fullMist
 return mat
}
