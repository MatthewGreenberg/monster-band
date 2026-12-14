import {Vector4} from 'three/webgpu'
import {uniform,vec3,mix,smoothstep,positionWorld,normalView,normalWorld,exp2,dot} from 'three/tsl'

// Dim the stage before adding emissions. Keep a cool fill on the performers
// and enough front light for their expressions, even under a full laser fan.
export const dusk=uniform(0)
export const fill=mix(vec3(1),vec3(.32,.36,.56),dusk)
export const mistFill=mix(vec3(1),vec3(.043,.056,.135),dusk)
// The three candy-colored globes gradually light from within. Use the same
// radiance for the frosted shells and their pools in the haze and on stage.
const night=smoothstep(.30,.97,dusk)
const lamps=[vec3(1,.086,.35),vec3(1,.45,.085),vec3(.54,.19,1)]
const centers=lamps.map(()=>uniform(new Vector4(0,0,0,1)))
export function globeEmission(mesh){
 const i=Number(mesh.name.at(-1))
 mesh.geometry.computeBoundingSphere()
 const p=mesh.matrixWorld.elements
 centers[i].value.set(p[12],p[13],p[14],mesh.geometry.boundingSphere.radius)
 const front=normalView.z.clamp(0,1)
 const diffuse=smoothstep(-.58,.76,normalWorld.y)
 const core=dot(normalView,vec3(-.15,.22,.964)).clamp(0,1).pow(2).mul(diffuse.mul(.55).add(.45))
 const edge=front.oneMinus().pow(3)
 return lamps[i].mul(diffuse.mul(.83).add(.23).add(edge.mul(.66)).add(core.mul(1.03)))
  .add(vec3(.38,.31,.34).mul(core.pow(2.3))).mul(night)
}
export const globeSpill=lamps.reduce((sum,tint,i)=>{
 const sphere=centers[i]
 const p=positionWorld.sub(sphere.xyz).div(sphere.w)
 const d2=dot(p,p)
 const light=exp2(d2.mul(-.57)).mul(.54).add(exp2(d2.mul(-.13)).mul(.073))
 return sum.add(tint.mul(light))
},vec3(0)).mul(night)
export function fadeLights(scene,sun,sky,rim){
 return depth=>{
  dusk.value=depth
  sun.intensity=4.15*(1-.84*depth)
  sky.intensity=.73*(1-.36*depth)
  rim.intensity=.60*(1+.19*depth)
  scene.environmentIntensity=.34*(1-.72*depth)
 }
}
