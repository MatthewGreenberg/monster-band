import {MathUtils,Mesh,Raycaster,Vector2,Vector3,Quaternion} from 'three/webgpu'
import {zones,followersFor,applyTrim,addLock} from './follow.js'

function spring(player,get){
 const {torso,j}=player
 const duration=[.66,.5,.73,.55][j]
 const amount=[.108,.115,.136,.123][j]
 // Keep the shoulder displacement within the wrist solver's reach.
 const pivot=[84,106,62,82][j]
 const extras=j===1?[get('HornL'),get('HornR')]:j===2?[get('Beanie'),get('KnitCrown')]:[]
 const snapshots=[torso,...extras].map(o=>[o,new Vector3(),new Quaternion(),new Vector3()])
 const {fur,trim}=followersFor(j)
 const followers=[...fur,...trim]
 let u=1,from=0,value=0,applied=false,active=false,amountScale=1
 const points=[[0,0],[.155,-.84],[.397,1],[.631,-.43],[.825,.18],[1,0]]
 function tap(size=1){
  amountScale=size
  from=value
  u=0
  active=true
 }
 function advance(dt){
  if(!active||dt<=0)return
  // Resolve the quick compression even on slower devices.
  const steps=Math.ceil(dt*240),h=dt/steps
  for(let i=0;i<steps;i++){
   u=Math.min(1,u+h/duration)
   const k=points.findIndex(([t])=>t>=u)
   const [a,y]=points[k-1],[b,z]=points[k]
   value=MathUtils.lerp(k===1?from:y*amountScale,z*amountScale,MathUtils.smoothstep(u,a,b))
   active=u<1
   for(const f of followers)if(f.step(value,h))active=true
   if(!active)break
  }
 }
 function pose(){
  applied=active
  if(!active)return
  for(const [o,p,q,s] of snapshots){p.copy(o.position);q.copy(o.quaternion);s.copy(o.scale)}
  const height=1+amount*value,width=1/Math.sqrt(height)
  torso.position.y+=pivot*torso.scale.y*(1-height)+Math.max(0,value)*[9,4,4,5][j]
  torso.scale.x*=width;torso.scale.y*=height;torso.scale.z*=width
  torso.rotateZ(value*[.036,.007,-.061,-.052][j])
  if(trim.length)applyTrim(extras,j,trim[0].offset,trim[1].offset)
 }
 function restore(){
  if(!applied)return
  for(const [o,p,q,s] of snapshots){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}
  applied=false
 }
 function fluff(vectors,gain){
  if(!active)return
  for(let i=0;i<zones;i++)addLock(vectors,j,i,value,fur[i].offset,gain)
 }
 return {tap,advance,pose,restore,fluff,get value(){return value},get active(){return active}}
}

export function taps(canvas,cam,rig,get){
 const picks=[],owner=new Map(),springs=[],hits=[]
 const ray=new Raycaster(),point=new Vector2()
 const proxies=[]
 for(const [name,p] of Object.entries(rig.players)){
  const reaction=p.reaction=spring(p,get)
  springs.push(reaction)
  // Use the animated meshes, never the hundreds of thousands of strand triangles.
  const add=o=>{
   if(!o.isMesh||o.name.endsWith(' • fibers')||owner.has(o))return
   picks.push(o);owner.set(o,p)
  }
  p.torso.traverse(add)
  p.root.traverse(o=>{
   if(o.userData.pile)add(o)
   if(o.name.startsWith('Sneaker'))o.traverse(add)
  })
  for(const s of ['L','R'])rig.arms[name+s].target.traverse(add)
  // A slightly inflated coat also catches taps on the fuzzy silhouette.
  const coat=get(name+'Coat'),shell=new Mesh(coat.geometry,coat.material)
  const extra=name==='Vox'?new Vector3(1.22,1.1,1.19):new Vector3(1.08,1.05,1.08)
  shell.matrixAutoUpdate=false
  proxies.push({coat,shell,extra});add(shell)
 }
 function pick(event){
  const r=canvas.getBoundingClientRect()
  point.set((event.clientX-r.left)*2/r.width-1,1-(event.clientY-r.top)*2/r.height)
  ray.setFromCamera(point,cam)
  for(const {coat,shell,extra} of proxies)shell.matrixWorld.copy(coat.matrixWorld).scale(extra)
  hits.length=0
  ray.intersectObjects(picks.filter(o=>owner.get(o).root.visible),false,hits)
  return owner.get(hits[0]?.object)
 }
 let press=null
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return
  const p=pick(e)
  press=p?{id:e.pointerId,x:e.clientX,y:e.clientY,p}:null
 })
 const clear=()=>{press=null}
 canvas.addEventListener('pointermove',e=>{
  if(press&&press.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)clear()
 })
 canvas.addEventListener('pointerup',e=>{
  if(press?.id!==e.pointerId)return
  if(press.p.root.visible&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<=10)press.p.reaction.tap()
  clear()
 })
 for(const event of ['pointercancel','pointerleave'])canvas.addEventListener(event,clear)
 window.addEventListener('blur',clear)
 return {advance(dt){for(const s of springs)s.advance(dt)},fluff(v,gain=1){for(const s of springs)s.fluff(v,gain)}}
}
