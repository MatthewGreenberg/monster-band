// All tracks loop over eight beats. Each player's leading gesture has a
// different duration and direction. The same poses also drive coat inertia.
const {sin,cos,PI,exp}=Math
const TAU=PI*2
const pivot=[68,43,38,70]
function bump(phase,width){return exp((cos(phase)-1)*width)}
function accent(beat,center,width=.21,span=8){
 const a=TAU*(beat-center)/span
 return bump(a,(span/(TAU*width))**2)
}
export function groove(pose,j,b,e=1){
 const t=TAU*b
 let roll,pitch,yaw,side,lift,advance,stretch
 if(j===0){
  // Lead: long, asymmetric four-beat sways; lean into the mic at phrase ends.
  const arc=sin(.25*t+.21)+.18*sin(.625*t-.9)
  const push=accent(b,2.91,.28)+.86*accent(b,6.56,.37)
  const catchBeat=accent(b,.09,.18)+.63*accent(b,1.56,.22)+.9*accent(b,4.06,.19)+.68*accent(b,5.12,.17)+.68*accent(b,7.54,.18)
  const breath=.63*sin(.5*t-.82)+.32*sin(.75*t-.86)+.23*sin(t-1.1)-.83*catchBeat+.23
  roll=.106*arc+.019*sin(t-.89)
  pitch=.041*push+.029*cos(t*.5+.45)+.031*catchBeat-.014
  yaw=-.104*arc+.043*sin(.375*t-.8)
  side=4.3*arc;advance=6.5*push+2.5*sin(t*.5)
  stretch=.029*breath;lift=3.7+3.1*breath
 }else if(j===1){
  // Keys: change shoulders between chords, perk up on the rests.
  const off=b-.49
  const chord=accent(off,0,.14,1)*(.86+.25*cos(.5*t-1.2))
  const reach=sin(.5*t-1.7)+.32*sin(.25*t+.31)
  const rest=accent(b,3.81,.29,4)
  roll=.10*reach-.029*chord
  pitch=.093*chord-.052*rest+.019*sin(.25*t)
  yaw=.116*sin(.5*t-1.16)-.064*cos(t*.25-.64)
  side=7.1*reach;advance=6*chord-4*rest
  stretch=.012+.015*rest-.032*chord;lift=1.8-2.3*chord+2*rest
 }else if(j===2){
  // Bass: settle back into a half-time pocket and roll across the strap.
  const pocket=accent(b,1.19,.31,2)
  const rock=sin(.25*t-1.42)+.17*sin(.375*t-.31)
  const answer=accent(b,5.84,.21)
  roll=.13*rock-.032*cos(t*.5-.96)
  pitch=.078*pocket-.029+.043*answer+.034*sin(.25*t-.32)
  yaw=.13*cos(.25*t-1.29)+.041*sin(.5*t+.18)
  side=7.5*rock;advance=4.2*pocket-2.8*sin(.25*t)
  stretch=.022-.061*pocket-.018*answer;lift=1.8-3.3*pocket+1.6*sin(.25*t)
 }else{
  // Drums: a seated twist from the right crash to the floor tom and left crash.
  const ride=accent(b,.43,.29,4),tom=accent(b,1.50,.24,4),crash=accent(b,2.96,.27,4)
  const hit=accent(b,.025,.13,1)*(.56-.32*cos(t*.5))
  const twist=.94*ride+.62*tom-crash
  roll=.126*twist-.036*cos(t+.24)
  pitch=.084*hit+.069*(ride+crash)-.039+.024*sin(.75*t)
  yaw=.19*twist-.055*cos(t-.12)
  side=6.3*twist;advance=5*(ride+crash)+2.8*hit
  stretch=.011-.026*hit-.017*(ride+crash)+.009*sin(t*1.5+.58)
  lift=1-2*hit+1.15*sin(t*1.5)
 }
 const hips=pivot[j],height=1+stretch*e
 pose.rotation.set(e*pitch,e*yaw,-e*roll,'YXZ')
 pose.scale.set(1/Math.sqrt(height),height,1/Math.sqrt(height))
 pose.position.set(e*(side-hips*roll),hips*(1-height)+e*lift,e*(advance-hips*pitch))
}
export function accents(get){
 const beanie=get('Beanie'),homeHat=beanie.quaternion.clone()
 const crown=get('KnitCrown')
 const horns=[get('HornL'),get('HornR')],rest=horns.map(h=>h.quaternion.clone())
 const feet=['VoxBoot','VoxBoot001','Sneaker','Sneaker001'].map(get)
 const home=feet.map(foot=>foot.position.clone())
 return (beat,e,song)=>{
  const master=e
  e=master*(song?.energy[2]??1)*(song?.25:1)
  const t=TAU*beat
  const drag=accent(beat,1.36,.25,2)
  beanie.quaternion.copy(homeHat)
  beanie.rotateX(-.026*e*drag).rotateZ(.018*e*sin(t*.25-2))
  crown.rotation.z=.058*e*cos(t*.25-1.82)
  crown.rotation.x=-.054*e*drag
  crown.scale.y=1+e*(.024*cos(.5*t-1.34)-.044*drag)
  e=master*(song?.energy[1]??1)*(song?.25:1)
  for(let i=0;i<2;i++){
   const h=horns[i]
   h.quaternion.copy(rest[i])
   h.rotateZ(e*.074*sin(t*.5-2.26+i*.23)).rotateX(.055*e*sin(t-2.61))
  }
  feet.forEach((foot,i)=>{
   const tap=master*(song?.energy[i<2?0:2]??1)*(i<2?accent(beat,.72+i,.18,2):accent(beat,.94+2*(i-2),.24,4))
   foot.position.copy(home[i])
   foot.position.y+=tap*(i>1?4.2:5.2)
   foot.rotation.x=-(i>1?.13:.12)*tap
  })
 }
}

// Each player has a different number of slow weight shifts per 16 seconds.
export function sway(pose,j,seconds,e){
 const t=seconds*TAU/16,phase=j*1.61
 const a=t*[4,5,3,4][j]+phase+.18*sin(2*t+phase)
 const roll=(sin(a)+.12*sin(2*a+.35))*[.057,.071,.079,.062][j]*e
 const breath=sin(t*[5,4,6,5][j]+phase+.6)
 const height=1+(.009*breath-.006*cos(a*2))*e
 pose.rotation.set(.022*e*cos(a+.65),.056*e*cos(a+.24),-roll,'YXZ')
 pose.scale.set(1/Math.sqrt(height),height,1/Math.sqrt(height))
 pose.position.set(-pivot[j]*roll+2*e*sin(a),pivot[j]*(1-height)+1.5*breath*e,1.8*e*cos(a))
 return a
}
