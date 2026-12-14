import {fill} from './house.js'
import {coatLight} from './laser-light.js'
import {makeDynamics,zones} from './coat-motion.js'
import * as T from 'three/webgpu'
import { modelViewMatrix, vec4, vec2, attribute, positionLocal, sin, vec3, uniform, mix, float, uniformArray, int, dot, sqrt, clamp as saturateRange } from 'three/tsl'

const V=T.Vector3,up=new V(0,1,0)
const clamp=t=>Math.min(1,Math.max(t,0))
const ramp=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)}
export const breeze=uniform(0)
export const dynamics=makeDynamics()
const undercoat=new T.MeshBasicNodeMaterial({vertexColors:true})
undercoat.colorNode=fill
undercoat.emissiveNode=coatLight.mul(.27)
const fur=new T.MeshBasicNodeMaterial({side:T.DoubleSide,vertexColors:true})
const springs=uniformArray(dynamics.vectors,'vec4')
const yarn=new T.MeshBasicNodeMaterial({side:T.DoubleSide,vertexColors:true})
const flex=attribute('flex','float')
yarn.positionNode=positionLocal.add(vec3(sin(breeze.add(positionLocal.y.mul(.035)).add(positionLocal.z.mul(.024))).mul(flex),0,0))

// Fast fibers only move a little. For each coat, interpolate two damped
// responses, following the acceleration of the root in its own body frame.
const elastic=attribute('spring','vec4')
const comb=attribute('comb','vec3')
const response=index=>{
 const i=int(index)
 return springs.element(i).xyz
  .add(springs.element(i.add(1)).xyz.mul(positionLocal.x))
  .add(springs.element(i.add(2)).xyz.mul(positionLocal.y))
  .add(springs.element(i.add(3)).xyz.mul(positionLocal.z))
}
const lag=mix(response(elastic.x),response(elastic.y),elastic.z)
// Downward locks spread out on compression instead of stretching vertically.
const down=saturateRange(comb.y.negate().sub(.45).mul(2.25),0,1)
const radius=vec3(positionLocal.x.mul(.0105),0,positionLocal.z.mul(.011))
const sideFan=radius.mul(lag.y.mul(-.68).mul(down))
const bend=lag.sub(comb.mul(dot(lag,comb).mul(.72))).add(sideFan)
const bounded=bend.div(sqrt(dot(bend,bend).div(900).add(1)))
// Orthographic camera-space brush. Comb only the free ends, with a
// radial parting and a short directional trail from the last stroke.
export const brush=uniform(new T.Vector4(0,0,80,0))
export const stroke=uniform(new T.Vector2())
const basePos=positionLocal.add(bounded.mul(elastic.w))
const delta=modelViewMatrix.mul(vec4(basePos,1)).xy.sub(brush.xy).div(brush.z)
const zone=saturateRange(float(1).sub(dot(delta,delta)),0,1)
const lift=zone.mul(zone).mul(brush.w).mul(elastic.z).mul(elastic.x.lessThan(40).select(1,.42))
const sweep=delta.mul(39).add(stroke.mul(13)).add(vec2(1,6))
const localSweep=vec4(sweep,0,0).mul(modelViewMatrix).xyz
fur.positionNode=basePos.add(localSweep.mul(lift))

// Only the reflective tips pulse. The shadow map catches the hat, glasses and strings.
export function lightFibers(key){
 const fleck=attribute('glitter','float')
 const glisten=sin(breeze.mul(1.5).add(fleck.mul(217))).mul(.47).add(.88)
 const scatter=mix(vec3(.70,.79,.91),vec3(1),key.shadow.shadowNode.r)
 yarn.colorNode=scatter.mul(fill).mul(fleck.greaterThan(0).select(glisten,float(1)))
 fur.colorNode=yarn.colorNode
 // Stray ends and sequin fibers pick up more light than sheltered roots.
 const tips=attribute('tip','float').mul(.98).add(.35)
 const sheen=fleck.greaterThan(0).select(glisten.mul(1.85),float(1))
 fur.emissiveNode=yarn.emissiveNode=coatLight.mul(tips).mul(sheen)
}
// Dye stops in shadow, skylight, key, rim and bounce.
const dyes={
 Merino:['772e57','b74f7e','fb759d','ffc7b6','fa8a80'],
 Cashmere:['883258','d86286','ff96ae','ffdbcd','ff8b8c'],
 Ice:['274467','75aecb','cddcff','f9e2fc','ef879c'],
 Indigo:['132555','2c519a','5d81c9','ffb2db','b65e92'],
 Papaya:['b2361e','f6572d','ff673a','ff9c65','eb633c'],
 Saffron:['a73b11','fc9c29','ffcd43','fff578','ff9453']
}
for(const k in dyes)dyes[k]=dyes[k].map(h=>new T.Color('#'+h))
const sun=new V(-.78,.54,-.32).normalize()
const dyeShadow=new T.Color(0x12304b),peach=new T.Color(0xffb586)
const partSizes={VoxCoat:[49,48,142],KeysCoat:[50,41,65],DrumsCoat:[49,42,76],BassCoat:[49,42,61]}
function mask(name,x,y,z){
 if(z<0||!partSizes[name])return 1
 const [w,h,mid]=partSizes[name]
 return .61+.39*ramp(.67,1.08,Math.hypot(x/w,(y-mid)/h))
}
function dye(coat,p,n,worldN,plain,glint,rand) {
 const name=coat.material.name.slice(3),[shade,sky,key,rim,bounce]=dyes[name]
 const s=worldN.dot(sun),h=n.y,body=coat.name.endsWith('Coat')
 const c=shade.clone().lerp(sky,.14+.8*ramp(-.94,.05,s))
 c.lerp(key,ramp(-.08,.72,s)).lerp(rim,ramp(.43,.96,s))
 let lum=plain?.57:.61+rand()*.57
 if(coat.name==='VoxCoat'){
  // A rose bounce from the floor, under the cooler hanging top coat.
  const rose=ramp(-5,-120,p.y)
  c.lerp(bounce,rose*.79)
  c.lerp(peach,.34*ramp(-35,5,p.y)*ramp(87,30,p.y)*ramp(0,80,p.x))
  const cap=ramp(124,182,p.y)
  c.lerp(sky,.56*cap*ramp(.72,.1,s))
  c.lerp(rim,.37*ramp(.51,1,h))
  const fringe=ramp(116,149,p.y)*ramp(182,161,p.y)*ramp(20,66,p.z)
  c.lerp(dyeShadow,.62*fringe)
  lum*=1-.29*ramp(35,106,p.x)*ramp(-137,25,p.y)
 }else if(body){
  c.lerp(bounce,.32*ramp(-.25,-.95,h))
  if(name==='Saffron'){
   lum*=.48+.52*ramp(104,47,p.y)
   lum*=1-.32*ramp(-62,5,p.y)*ramp(49,100,p.x)
  }
  if(name==='Papaya')lum*=.81+.40*ramp(-30,110,p.y)
  if(name==='Indigo')lum*=.98+.33*ramp(-50,108,p.y)
 }else if(name==='Ice'){
  c.lerp(sky,.29)
  if(coat.name.startsWith('VoxL'))c.lerp(key,.32)
 }else if(name==='Indigo'){
  c.lerp(sky,.62)
 }else c.lerp(sky,.29)
 if(coat.userData.pile<4)c.lerp(sky,.46)
 if(body&&p.z>0){
  const dims=partSizes[coat.name]
  const eyeOcclusion=Math.hypot((Math.abs(p.x)-22)/25,(p.y-dims[2]-9)/23)
  const smileOcclusion=Math.hypot(p.x/dims[0],(p.y-dims[2]+21)/18)
  lum*=(.43+.57*ramp(.32,1.32,eyeOcclusion))*(.4+.6*ramp(.3,1.17,smileOcclusion))
  if(coat.name==='VoxCoat'){
   lum*=1-.35*ramp(7,37,p.z)*ramp(46,0,Math.abs(p.y+2))
   lum*=1-.22*ramp(10,70,p.z)*ramp(37,0,Math.abs(p.x))*ramp(-80,56,p.y)*ramp(112,67,p.y)
  }
  if(coat.name==='BassCoat'){
   lum*=1-.25*ramp(104,54,p.y)*ramp(0,46,p.x)
   lum*=1-.31*ramp(39,7,Math.abs(p.y+5))
  }
 }
 lum*=1+.29*ramp(.22,.95,s)
 if(glint)lum*=1.64+rand()*3.86
 return c.multiplyScalar(lum)
}
// A jittered spatial grid of guide hairs. Neighboring fibers share guide
// angle, length and tint. Draw only the tangential component toward the guide.
function hash(x,y,z){
 let i=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)
 i=Math.imul(i^(i>>>16),0x45d9f3b);i=Math.imul(i^(i>>>16),0x45d9f3b)
 return ((i^(i>>>16))>>>0)/4294967296
}
function findGuide(p,n,size,delta){
 const x=p.x/size,y=p.y/size,z=p.z/size
 const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z)
 let nearest=Infinity,guide=0
 for(let k=Z-1;k<=Z+1;k++)for(let j=Y-1;j<=Y+1;j++)for(let i=X-1;i<=X+1;i++){
  const r=hash(i,j,k),dx=i+.22+.56*r-x,dy=j+.22+.56*((r*113)%1)-y,dz=k+.22+.56*((r*2339)%1)-z
  const d=dx*dx+dy*dy+dz*dz
  if(d<nearest){nearest=d;guide=r;delta.set(dx,dy,dz)}
 }
 delta.addScaledVector(n,-delta.dot(n)).multiplyScalar(size)
 return guide
}
export function groom(o,density=1,longSteps=4){
 const pile=o.userData.pile, long=pile>20,body=o.name.endsWith('Coat')
 let seed=937
 for(const ch of o.name)seed=(seed*31+ch.charCodeAt(0))>>>0
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const geom=o.geometry,{position,normal,skinIndex,skinWeight}=geom.attributes
 const idx=geom.index.array, cumulative=new Float32Array(idx.length/3)
 const A=new V(),B=new V(),C=new V(),n=new V(),p=new V(),u=new V(),v=new V(),wn=new V()
 let area=0
 for(let j=0;j<idx.length;j+=3){
  A.fromBufferAttribute(position,idx[j]); B.fromBufferAttribute(position,idx[j+1]);C.fromBufferAttribute(position,idx[j+2])
  area+=B.sub(A).cross(C.sub(A)).length()*.5
  cumulative[j/3]=area
 }
 const count=Math.floor(density*area*(long?.47:body?.49:.54)), steps=long?longSteps:1, nv=2*steps+1
 const pos=new Float32Array(count*nv*3),col=new Float32Array(pos.length),wind=new Float32Array(count*nv),glitter=new Float32Array(count*nv)
 const normals=new Float32Array(pos.length),tips=new Float32Array(count*nv)
 const field=body?new Float32Array(count*nv*4):null
 const combing=body?new Float32Array(pos.length):null
 const player=['VoxCoat','KeysCoat','BassCoat','DrumsCoat'].indexOf(o.name)
 const faces=new Uint32Array(count*(nv-2)*3)
 const bones=skinIndex&&new Uint16Array(count*nv*4),weights=skinIndex&&new Float32Array(count*nv*4)
 const world=o.getWorldQuaternion(new T.Quaternion())
 const tangent=new V(), center=new V(),direction=new V(), crinkle=new V()
 let f=0
 for(let i=0;i<count;i++){
  const sel=random()*area
  let lo=0,hi=cumulative.length-1
  while(lo<hi){const mid=(lo+hi)>>1;if(cumulative[mid]<sel)lo=mid+1;else hi=mid}
  const a=idx[lo*3],b=idx[lo*3+1],c=idx[lo*3+2]
  const x=Math.sqrt(random()),y=random()*x
  function bary(out,att){
   return out.fromBufferAttribute(att,a).multiplyScalar(1-x).addScaledVector(B.fromBufferAttribute(att,b),x-y).addScaledVector(C.fromBufferAttribute(att,c),y)
  }
  bary(p,position);bary(n,normal).normalize()
  wn.copy(n).applyQuaternion(world)
  const guide=findGuide(p,n,long?12.4:body?5.2:3.2,u)
  const lock=long?findGuide(p,n,26,v):guide
  const glint=random()<(long?0:body?.065:.017)*(.12+1.44*ramp(-.3,.72,wn.dot(sun)))
  const tint=dye(o,p,n,wn,false,glint,random)
  const stray=random()<(long?.055:.16)
  const clump=stray?.06:(long?.58:.51)+.15*random()
  const crown=long?ramp(101,185,p.y):0
  const fore=long?ramp(24,64,p.z)*ramp(120,164,p.y):0
  const wave=6.283*guide
  const lengthVariance=.77+Math.sin(7*wave)*.104+random()*.285+(long?.125*Math.sin(lock*17):0)
  let len=pile*(stray?1.15:lengthVariance)*(body?mask(o.name,p.x,p.y,p.z):1)
  if(long){
   const skirt=ramp(16,-126,p.y)
   len*=1.15-.34*ramp(-99,-169,p.y)+.105*skirt*Math.sin(p.x*.082+p.y*.031)
   len*=1-.18*fore
  }
  const fluff=long?.286+.63*crown:.68
  direction.copy(n).multiplyScalar(fluff)
  crinkle.set(random()-.5,random()-.5,random()-.5).multiplyScalar(long?(stray?.31:.105):.83)
  direction.add(crinkle)
  if(long){
   direction.x+=.068*Math.sin(p.y*.045+p.x*.082)+.54*crown*Math.tanh(p.x*.075)+.079*Math.sin(wave)+.045*Math.sin(18*lock)
   direction.z+=crown*.41*Math.tanh(p.z*.06)+.06*Math.cos(wave)+.07*Math.sin(p.y*.078+lock)
   direction.y+=.084*Math.cos(wave*3)-fore*.08+.05*Math.sin(lock*22)
   const hem=ramp(90,-93,p.y)
   direction.x+=hem*(.09*Math.sin(p.y*.065+p.x*.073)+.093*Math.sin(lock*14))
   direction.z+=hem*.085*Math.sin(lock*6.28)
   tint.multiplyScalar(.96+.135*Math.cos(wave*2))
  }
  tangent.set(random()-.5,random()-.5,random()-.5).normalize()
  const width=(long?.66:.82)*(.63+random()*.65)*(glint?1.42:1)/Math.sqrt(density)
  const softness=clamp(.08+.48*guide+.25*lock+.1*Math.sin(p.y*.05)+.21*(len/pile-.74)+(stray?.12:0))
  const slow=Math.round(softness*7)+2,fast=Math.max(0,slow-4)
  const scale=body?(long?(1.1-.8*fore)*(.89+.84*ramp(20,-130,p.y)):.29):0
  const axis=body?B.copy(direction).addScaledVector(up,long?-.69*(1-crown)-.41:-.19).normalize():null
  for(let j=0;j<nv;j++){
   const k=i*nv+j,frac=(j>>1)/steps,t=glint?.76+.24*frac:frac
   center.copy(p).addScaledVector(n,-.46).addScaledVector(direction,len*t)
   center.y-=len*t*(long?(.685*(1-crown)+.536*t):.21)
   center.addScaledVector(u,clump*t*(2-t))
   if(long){
    const curl=t*(1-t)
    center.x+=Math.sin(3.6*t+wave)*t*2.4+curl*(11*Math.cos(lock*21)+.81*v.x)
    center.z+=Math.sin(4*t+p.y*.047+p.x*.035)*t*2.3+curl*(.63*v.z+5*Math.sin(lock*16))
    center.y+=curl*(3*Math.sin(lock*21)+.33*v.y)
   }
   if(long&&p.z>0){
    // Comb under the folded forearms and keep a channel against the mic stand.
    const fold=ramp(75,9,Math.abs(center.y+14))*ramp(43,88,p.z)
    center.z-=fold*Math.max(0,center.z-88)*.75
    center.z-=ramp(42,12,Math.abs(p.x))*ramp(29,-15,p.y)*Math.max(0,center.z-91)*.94
   }
   if(body){
    field[k*4]=4*(player*zones+fast)
    field[k*4+1]=4*(player*zones+slow)
    field[k*4+2]=t*t*(3-2*t)
    field[k*4+3]=t*t*scale*Math.min(1.34,len/pile)*(stray?1.07:1)*(long?1-.75*ramp(45,90,p.z)*ramp(58,20,Math.abs(p.x)):1)
    axis.toArray(combing,k*3)
   }
   center.addScaledVector(tangent,(j%2?1:-1)*width*(1-frac))
   center.toArray(pos,k*3)
   n.toArray(normals,k*3)
   tips[k]=t
   const value=(long?.42+1.03*t:.53+.63*Math.sqrt(t))*(glint?1.3:1)
   col[k*3]=tint.r*value;col[k*3+1]=tint.g*value;col[k*3+2]=tint.b*value
   wind[k]=t*t*len*.048;glitter[k]=glint?guide+.012*i%1:0
   if(bones){
    for(let l=0;l<4;l++){
     bones[k*4+l]=skinIndex.getComponent(a,l)
     weights[k*4+l]=skinWeight.getComponent(a,l)
    }
   }
   if(j>1){faces[f++]=k-2;faces[f++]=k-1;faces[f++]=k}
  }
 }
 const hair=new T.BufferGeometry()
 const put=(name,buf,size)=>hair.setAttribute(name,new T.BufferAttribute(buf,size))
 put('position',pos,3);put('color',col,3);put('flex',wind,1);put('glitter',glitter,1)
 put('normal',normals,3);put('tip',tips,1)
 if(body){put('spring',field,4);put('comb',combing,3)}
 hair.setIndex(new T.BufferAttribute(faces,1))
 hair.userData.stride=(nv-2)*3
 let strands
 if(bones){
  put('skinIndex',bones,4);put('skinWeight',weights,4)
  strands=new T.SkinnedMesh(hair,yarn)
  strands.bind(o.skeleton,o.bindMatrix)
  strands.frustumCulled=false
 }else strands=new T.Mesh(hair,body?fur:yarn)
 strands.name=o.name+' • fibers'
 o.add(strands)
 const base=new Float32Array(position.count*3)
 for(let j=0;j<position.count;j++){
  p.fromBufferAttribute(position,j);n.fromBufferAttribute(normal,j);wn.copy(n).applyQuaternion(world)
  dye(o,p,n,wn,true,false,random).toArray(base,j*3)
 }
 geom.setAttribute('color',new T.BufferAttribute(base,3))
 o.material=undercoat
 return count
}
