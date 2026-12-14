import {dressMotion} from './coat-motion.js'
import {sing} from './lips.js'
import {songFrame,emphasis} from './song.js'
import {groove,accents,sway} from './groove.js'
import {buildPhrases} from './playing.js'
import {Vector3 as V, Quaternion as Q, MathUtils, Matrix4} from 'three/webgpu'
const {sin,cos,PI}=Math, tau=2*PI, clamp=MathUtils.clamp
const up=new V(0,1,0),forward=new V(0,0,1)
export const parts=['Vox','Keys','Bass','Drums']

// Solve in torso space. Keep the rig's authored roll and use the rest elbow as a pole.
function arm(get,tag){
 const rig=get(tag+'Rig'),upper=get(tag+'Upper'),fore=get(tag+'Fore'),target=get(tag+'Target')
 const d=rig.userData.reach
 const point=i=>new V(d[i],d[i+2],-d[i+1])
 const a=point(0),b=point(3),w=point(6),pole=b.clone().sub(a)
 // Give the plucking sleeve space over the bout and keep the fretting
 // elbow behind the neck when the bass dips with the player's shoulders.
 if(tag==='BassL')pole.z+=52
 if(tag==='BassR')pole.z-=43
 const l=a.distanceTo(b),r=b.distanceTo(w)
 const U=upper.quaternion.clone(),F=U.clone().multiply(fore.quaternion)
 const axisU=up.clone().applyQuaternion(U),axisF=up.clone().applyQuaternion(F)
 const rest=target.position.clone(),offset=new V()
 const goal=new V(),axis=new V(),elbow=new V(),dir=new V(),q=new Q()
 function solve(){
  target.position.add(offset)
  rig.worldToLocal(target.getWorldPosition(goal))
  axis.subVectors(goal,a)
  const reach=axis.length()
  axis.normalize()
  const h=clamp(reach,Math.abs(l-r)+.001,l+r-.001)
  if(Math.abs(h-reach)>.001){
   goal.copy(a).addScaledVector(axis,h)
   target.position.copy(target.parent.worldToLocal(rig.localToWorld(goal.clone())))
  }
  const along=(l*l-r*r+h*h)/(2*h)
  const radius=Math.sqrt(Math.max(0,l*l-along*along))
  elbow.copy(pole).addScaledVector(axis,-axis.dot(pole)).normalize().multiplyScalar(radius).addScaledVector(axis,along).add(a)
  upper.quaternion.setFromUnitVectors(axisU,dir.subVectors(elbow,a).normalize()).multiply(U)
  fore.quaternion.setFromUnitVectors(axisF,dir.subVectors(goal,elbow).normalize()).multiply(F)
  fore.quaternion.premultiply(q.copy(upper.quaternion).invert())
  return Math.abs(reach-h)
 }
 return {tag,rig,rest,target,offset,solve}
}
// Closing is quicker than reopening. The eyes keep their full diameter
// and continue tracking the camera underneath the two hinged shells.
const blinkCenters=[7.23,2.32,4.7,1.33]
export function blinkAmount(beat,index){
 const t=(beat-blinkCenters[index]+12)%8-4
 const pace=[1,.93,1.09,.89][index]
 const a=clamp((.034-t)/(.222*pace)+1,0,1)
 const b=clamp((t+.03)/(.142*pace)+1,0,1)
 const u=Math.min(a,b)
 return u*(.68+.32*u*(3-2*u))
}
export function performanceRig(get,camera){
 const arms={},players={}
 for(const [j,name] of parts.entries()){
  for(const s of ['L','R'])arms[name+s]=arm(get,name+s)
  players[name]={root:get(name),torso:get(name+'Torso'),eyes:[get(name+'Eye-1'),get(name+'Eye1')],face:get(name+'Face'),irises:[get(name+'Iris-1'),get(name+'Iris1')],mouth:get(name+'Smile'),j,energy:1,
   lids:['LidUpper','LidLower'].flatMap(key=>[-1,1].map(side=>get(name+key+side)))}
 }
 const perform=buildPhrases(get),dress=accents(get),follow=dressMotion(get)
 const rests=Object.values(players).map(p=>p.face.quaternion.clone())
 const vowels=[1,.89,.53,.28,.79,.95,.52,.87,.62,.26,.77,1,.74,.42,.9,.85]
 // For an orthographic lens the rays are parallel. Undo the complete
 // parent transform, including squash, before aiming the two eye pivots.
 const lens=new V(0,1980,2253.7).normalize(),local=new V(),inverse=new Matrix4()
 for(const p of Object.values(players)){
  for(const iris of p.irises){
   iris.position.x=iris.position.y=0
   iris.scale.set(.97,[.94,1,1.08,.985][p.j],1)
  }
 }
 const rot=new Q(),axis=new V(0,0,1)
 const standby=[]
 for(const name of parts)players[name].root.traverse(o=>{
  if(/(Torso|Face|Smile|Target|F[012](Base|End|Pad)|Stick|Cymbal[01]|Mustang|VoxBoot\d*|Sneaker\d*|Lid(?:Upper|Lower)-?1|Beanie|KnitCrown|Horn[LR]|Ivory\d+|Signal\d+)$/.test(o.name))
   standby.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone()])
 })
 function remember(){
  for(const p of Object.values(players))p.reaction?.restore()
  for(const [o,p,q,s] of standby){p.copy(o.position);q.copy(o.quaternion);s.copy(o.scale)}
  for(const [o,p] of standby)if(o.name.endsWith('Target'))p.sub(arms[o.name.slice(0,-6)].offset)
 }
 function play(beat,energy=1,song=null,idle=null,settle=1){
  const t=beat*tau
  if(camera)camera.getWorldDirection(lens).negate()
  for(const [name,p] of Object.entries(players)){
   const f=t+p.j*1.23,e=energy*p.energy*(song?.energy[p.j]??1)
   groove(p.torso,p.j,beat,e)
   if(song)emphasis(p.torso,p.j,song,energy)
   const blink=blinkAmount(idle===null?beat:idle*(1.62+.11*p.j)+.82,p.j)
   for(const lid of p.lids)lid.rotation.x=lid.userData.sweep*blink
   const tilt=[.061*sin(t*.25+.2)+.024*sin(t*.625),.055*sin(t*.5-1.95)+.025*cos(t*1.5),.057*cos(t*.25+.71)-.028*cos(t*.5-.9),.044*sin(t+.14)+.019*cos(t*.5)][p.j]
   p.face.quaternion.copy(rests[p.j]).multiply(rot.setFromAxisAngle(axis,tilt*e+[-.02,-.035,-.054,.034][p.j]))
   if(idle!==null){
    const a=sway(p.torso,p.j,idle,e)
    p.face.quaternion.copy(rests[p.j]).multiply(rot.setFromAxisAngle(axis,.04*sin(a-.72)-.02))
   }
   if(idle!==null){
    if(name==='Vox')p.mouth.position.set(0,-33,4)
    p.mouth.scale.set(1,name==='Vox'?.28:.78,1)
    p.mouth.rotation.z=.015*sin(idle*1.7+p.j)
   }else if(song){
    sing(p.mouth,p.j,song.t)
    p.mouth.rotation.z=.026*e*sin(t*.75)
   }else if(name==='Vox'){
    p.mouth.position.set(0,-24,0)
    const u=beat*2,idx=Math.floor(u),s=u-idx
    const voice=MathUtils.lerp(vowels[idx%16],vowels[(idx+1)%16],s*s*(3-2*s))
    p.mouth.scale.set(1-.28*e*(1-voice),Math.max(.17,1+e*(voice-1)),1)
    p.mouth.rotation.z=.027*e*sin(t*.75)
   }else p.mouth.scale.y=1+.12*e*sin(f*.5)
  }
  for(const a of Object.values(arms))a.target.position.copy(a.rest)
  if(idle===null){
   dress(beat,energy,song)
   if(song)follow(song.t,energy)
   perform(beat,energy,song)
  }else{
   // Hands hover over the keys and sticks stay above the skins.
   dress(idle*.47,.38*energy,null)
   perform(.38,0,null)
   const bass=get('Mustang')
   bass.rotateZ(.038*sin(idle*3*Math.PI/8+3.2)*energy)
   for(const [i,s] of ['L','R'].entries()){
    get('Drums'+s+'Target').position.y+=9+1.8*sin(idle*1.6+i)
    get('Keys'+s+'Target').position.y+=4+1.4*cos(idle*1.4+i)
   }
  }
  // Lower the bass on a forward nod or squash, with the neck supported
  // by the fretting hand. Both wrists are solved after this adjustment.
  const player=players.Bass,bass=get('Mustang')
  const dip=MathUtils.smoothstep(player.torso.rotation.x,.015,.13)
  const crouch=Math.max(0,-(player.reaction?.value||0))
  const drop=16*dip+20*crouch
  bass.position.y-=drop
  bass.rotateZ(drop*.004)
  if(settle<1){
   for(const [o,p,q,s] of standby){
    o.position.lerp(p,1-settle);o.quaternion.slerp(q,1-settle);o.scale.lerp(s,1-settle)
   }
  }
  // Add a tap over the blended pose, then aim eyes and solve the wrists.
  for(const p of Object.values(players)){
   p.reaction?.pose()
   p.face.updateWorldMatrix(true,false)
   local.copy(lens).transformDirection(inverse.copy(p.face.matrixWorld).invert())
   for(const eye of p.eyes)eye.quaternion.setFromUnitVectors(forward,local)
  }
  for(const a of Object.values(arms))a.error=a.solve()
 }
 function at(seconds,energy=1,settle=1){const song=songFrame(seconds);play(song.beat,energy,song,null,settle);return song}
 return {arms,players,play,at,remember,wait:(t,e,s)=>play(0,e,null,t,s)}
}
