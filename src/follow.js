export const zones=10

// Each follower tracks the bounce on its own spring. The distance between
// the follower and its moving base drives the visible flex, including the
// overshoot after the torso stops. Repeated taps preserve spring velocity.
function follower(hz,damping){
 const w=2*Math.PI*hz
 let x=0,v=0
 return {
  offset:0,
  step(base,dt){
   v+=(w*w*(base-x)-2*damping*w*v)*dt
   x+=v*dt
   this.offset=1.55*Math.tanh((x-base)/1.55)
   if(!base&&Math.abs(x)+Math.abs(v)/w<.001)x=v=this.offset=0
   return x!==0||v!==0
  }
 }
}

export function followersFor(j){
 const fur=Array.from({length:zones},(_,i)=>{
  const soft=i/(zones-1)
  return follower((j===0?4.3:5.9)-(j===0?2.28:3.15)*soft,.46-.18*soft)
 })
 const trim=j===1?[follower(4.25,.235),follower(3.57,.25)]:
            j===2?[follower(3.6,.37),follower(2.62,.26)]:[]
 return {fur,trim}
}

// The cuff stays close to the skull. The knitted crown has a slower,
// springier response. The two horn roots stay fixed as the tips splay.
export function applyTrim(extras,j,a,b){
 if(j===1){
  extras[0].rotateZ(-.21*a).rotateX(.102*a)
  extras[1].rotateZ(.21*b).rotateX(.102*b)
 }else if(j===2){
  const [hat,crown]=extras
  hat.rotateZ(.052*a).rotateX(-.035*a)
  crown.rotation.z+=.143*b
  crown.rotation.x-=.096*b
  crown.scale.y*=1+.163*b
 }
}

// Add displacement and its spatial gradients to one band of the coat.
// Locks higher up travel further. Free ends fan out on landing.
export function addLock(vectors,j,i,base,offset,gain){
 const k=4*(j*zones+i),soft=i/(zones-1)
 const d=offset*gain*(.42+.58*soft)
 const spread=(offset-base)*gain*(.035+.061*soft)
 vectors[k].y+=(j===0?32:21)*d
 vectors[k].x+=d*[9,-6,-9,-6][j]
 vectors[k+1].x+=spread
 vectors[k+2].y+=d*.075
 vectors[k+3].z+=spread
}
