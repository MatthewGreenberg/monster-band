import {Vector2, Raycaster} from 'three/webgpu'
import {brush,stroke} from './groom.js'

// Overlay the current song pose. The rig restores the base transforms
// before every sample so a held pointer can never wind up a joint.
export function interaction(canvas,cam,get){
 const pan=new Vector2(),guide=new Vector2(),pointer=new Vector2(),last=new Vector2(),speed=new Vector2()
 const center=new Vector2(),ray=new Raycaster(),hits=[],surfaces=[],springs=[]
 const hat=get('Beanie'),crown=get('KnitCrown')
 function connect(nodes,apply,frequency=19,drag=21){
  const state={x:0,v:0,apply,frequency,drag}
  springs.push(state)
  for(const mesh of nodes){
   mesh.userData.response=state
   surfaces.push(mesh)
  }
 }
 connect([get('KnitCuff'),crown],x=>{
  hat.rotateZ(-.058*x)
  crown.scale.y*=1-.095*x
  crown.rotation.z-=.064*x
 },20,15)
 for(const [j,s] of [-1,1].entries()){
  const horn=get(j?'HornR':'HornL'),cymbal=get('Cymbal'+j)
  connect([get('HoneyHorn'+s)],x=>horn.rotateZ(-s*.135*x),25,14)
  connect([cymbal],x=>cymbal.rotateZ(s*.105*x),42,10)
 }
 for(let i=0;i<29;i++){
  const key=get('Ivory'+i).children[0]
  connect([key],x=>key.userData.keyLight(.64*x),28,50)
 }
 let active=false,priorCut=null
 function move(e){
  if(!e.isPrimary)return
  const rect=canvas.getBoundingClientRect()
  pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
  if(!active)last.copy(pointer)
  active=true
 }
 const leave=()=>{active=false}
 for(const event of ['pointermove','pointerdown'])canvas.addEventListener(event,move)
 for(const event of ['pointerleave','pointercancel'])canvas.addEventListener(event,leave)
 canvas.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')leave()})
 window.addEventListener('blur',leave)
 function aim(dt){
  const response=1-Math.exp(-9*dt)
  guide.lerp(active?pointer:center,response)
  pan.lerp(guide,response)
 }
 function visible(mesh){
  // Batched ivories retain the individual meshes as raycast targets.
  for(let p=mesh.userData.keyLight?mesh.parent:mesh;p;p=p.parent)if(!p.visible)return false
  mesh.updateWorldMatrix(true,false)
  return true
 }
 function react(dt,cut){
  const b=brush.value
  if(cut!==priorCut){
   priorCut=cut
   b.w=0
   stroke.value.set(0,0)
   last.copy(pointer)
   for(const spring of springs){spring.v=spring.x=0;spring.apply(0)}
  }
  b.w+=((active?1:0)-b.w)*(1-Math.exp(-dt*(active?14:9)))
  speed.subVectors(pointer,last).multiplyScalar(.15/Math.max(dt,.001)).clampLength(0,1)
  stroke.value.lerp(speed,1-Math.exp(-dt*15))
  last.copy(pointer)
  b.x=pointer.x*cam.right/cam.zoom
  b.y=pointer.y*cam.top/cam.zoom
  b.z=Math.max(42,86/Math.sqrt(cam.zoom))
  hits.length=0
  if(active){
   ray.setFromCamera(pointer,cam)
   ray.intersectObjects(surfaces.filter(visible),false,hits)
  }
  const focus=hits[0]?.object.userData.response
  for(const s of springs){
   const target=s===focus?1:0
   if(!target&&!s.x&&!s.v)continue
   const steps=Math.ceil(dt*120)
   for(let i=0;i<steps;i++){
    s.v+=((target-s.x)*s.frequency*s.frequency-s.v*s.drag)*dt/steps
    s.x+=s.v*dt/steps
   }
   if(!target&&Math.abs(s.x)+Math.abs(s.v)<.0001)s.x=s.v=0
   s.apply(s.x)
  }
 }
 return {pan,aim,react,brush:brush.value}
}
