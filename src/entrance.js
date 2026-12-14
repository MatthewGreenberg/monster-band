import {Vector3,Quaternion,Euler,MathUtils} from 'three/webgpu'

// Keep the title opaque through renderer setup and two complete stage frames.
// The recording stays at zero throughout the reveal and the push toward the band.
export function entrance(cam,view,transport){
 const screen=document.getElementById('load'),jacket=document.getElementById('jacket')
 const start=new Quaternion().setFromEuler(new Euler(-.858,-.095,0,'YXZ'))
 const focus=new Vector3(),axis=new Vector3()
 const hold=Math.max(.36,1.4-performance.now()/1000)
 let time=0,done=false,distance=3000
 document.body.classList.add('entering')
 function finish(){
  done=true
  distance=3000
  screen.remove()
  document.body.classList.remove('entering')
  view.wake()
 }
 function step(dt,live,frames){
  if(done)return
  if(!live||view.inspect>0||transport.playing){finish();return}
  if(frames>=2)time+=dt
  const t=time-hold
  if(t>=2.45){finish();return}
  if(screen.isConnected){
   const dissolve=MathUtils.smootherstep(t,0,.8)
   jacket.style.opacity=1-MathUtils.smoothstep(t,0,.55)
   screen.style.opacity=1-dissolve
   if(dissolve===1)screen.remove()
  }
  // An orthographic lens needs magnification proportional to the travel.
  // Lower the viewpoint on the way in to move the players against the kit.
  const back=1-MathUtils.smootherstep(t,-.25,2.45)
  distance=3000+1550*back
  focus.copy(cam.position).addScaledVector(cam.getWorldDirection(axis),3000)
  focus.y+=38*back
  cam.quaternion.slerp(start,back)
  cam.position.copy(focus).addScaledVector(cam.getWorldDirection(axis),-distance)
  cam.zoom*=3000/distance
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld(true)
 }
 return {step,get distance(){return distance},get time(){return time},get done(){return done}}
}
