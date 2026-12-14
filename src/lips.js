import {duration,songFrame} from './song.js'

// Smooth the actual mouth poses, including the entrance and exit of each
// backing part. Symmetric weights keep vowels centered on their cues.
const rate=50, n=Math.ceil(duration*rate)+1
function soften(values,seconds){
 const sigma=seconds*rate,r=Math.ceil(3*sigma)
 const weights=Array.from({length:2*r+1},(_,j)=>Math.exp(-.5*((j-r)/sigma)**2))
 const total=weights.reduce((a,b)=>a+b)
 return values.map((_,i)=>{
  let sum=0
  for(let j=0;j<weights.length;j++)sum+=weights[j]*values[Math.max(0,Math.min(n-1,i+j-r))]
  return sum/total
 })
}
function prepare(){
 const poses=Array.from({length:4},()=>({jaw:new Float32Array(n),width:new Float32Array(n)}))
 for(let i=0;i<n;i++){
  const s=songFrame(i/rate)
  for(let j=0;j<poses.length;j++){
   const open=s.pulse[0]*s.backing[j]
   const round=(1-s.width)*Math.min(1,open*2.8)
   poses[j].jaw[i]=open
   poses[j].width[i]=j===0?.82+.26*open-.54*round:.95+.08*open-.34*round
  }
 }
 for(const [j,p] of poses.entries()){
  // Let the jaw articulate fast notes while the lips hold a vowel longer.
  p.jaw=soften(p.jaw,j===0?.037:.042)
  p.width=soften(p.width,.056)
 }
 return poses
}
const poses=prepare()
function curve(samples,x){
 const i=Math.floor(x),u=x-i
 const a=samples[Math.max(0,i-1)],b=samples[i],c=samples[Math.min(n-1,i+1)],d=samples[Math.min(n-1,i+2)]
 const slope=(p,q)=>p*q>0?2*p*q/(p+q):0
 const m=slope(b-a,c-b),k=slope(c-b,d-c)
 return b+(c-b)*u*u*(3-2*u)+u*(1-u)*((1-u)*m-u*k)
}
export function sing(mouth,index,seconds){
 const p=poses[index],x=Math.min(n-1,Math.max(0,seconds*rate))
 const open=curve(p.jaw,x),spread=curve(p.width,x)
 const height=index===0?.16+.99*open:.65+open*(index===2?1.43:.69)
 if(index===0)mouth.position.set(0,-34+3*open,4)
 mouth.scale.set(spread,height,1)
}
