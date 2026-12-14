import {Vector3 as V,Quaternion as Q,MathUtils} from 'three/webgpu'
const {sin,cos,PI}=Math, {clamp,smoothstep}=MathUtils
const up=new V(0,1,0),front=new V(0,0,1)
const mix=(a,b,t)=>a+(b-a)*t
const ease=(x,a,b)=>smoothstep(x,a,b)

// Markers are expressed in the same space as the instrument. The two link
// centers form an arch above the key or around the neck.
function fingers(get,tag){
 const hand=get(tag+'Target')
 const joints=[0,1,2].map(i=>{
  const prefix=tag+'F'+i
  return ['Base','End','Pad'].map(k=>get(prefix+k))
 })
 const ray=new V(),bend=new V(),point=new V(),knuckle=new V(),mid=new V()
 function bone(o,start,end){
  o.position.copy(start)
  ray.subVectors(end,start)
  o.scale.y=ray.length()/10
  o.quaternion.setFromUnitVectors(up,ray.normalize())
 }
 return function pose(i,at,base,pole,arch){
  const [prox,dist,pad]=joints[i]
  knuckle.copy(base)
  point.copy(at).sub(hand.position)
  ray.subVectors(point,knuckle).normalize()
  bend.copy(pole).addScaledVector(ray,-pole.dot(ray)).normalize()
  mid.lerpVectors(knuckle,point,.53).addScaledVector(bend,arch)
  bone(prox,knuckle,mid);bone(dist,mid,point)
  pad.position.copy(point)
 }
}
function keyboard(get){
 const keys=Array.from({length:29},(_,i)=>get('Ivory'+i))
 const meters=Array.from({length:9},(_,i)=>get('Signal'+i))
 const hands=['KeysL','KeysR'].map(tag=>[get(tag+'Target'),fingers(get,tag)])
 // Eighth-note positions and three-bit fingering patterns.
 const phrase=[
  [[5,5],[5,2],[4,1],[4,4],[3,5],[3,2],[4,5],[4,0],[5,5],[5,4],[6,2],[6,1],[7,5],[7,2],[6,5],[5,0]],
  [[22,2],[22,4],[23,1],[23,6],[24,2],[24,5],[23,4],[22,1],[21,3],[21,4],[22,2],[23,4],[23,1],[22,2],[21,4],[21,1]]
 ]
 return (beat,energy,song)=>{
  // The meter baseline is the edge nearest the keys. Local +Z points away from the player.
  for(let i=0;i<meters.length;i++){
   const bar=meters[i],event=song?.k[i%2]
   const wave=sin(i*2.16+beat*PI*.75)
   const peak=event?event.pulse*(1-event.rest):Math.min(1,energy)
   const h=1.2+(1.6+5.45*peak)*wave*wave
   bar.scale.z=h/(1.7+6*sin(i*2.16)**2)
   bar.position.z=24.3+h*.5
  }
  for(const key of keys)key.rotation.x=0
  for(let j=0;j<2;j++){
   const event=song?.k[j], [wrist,pose]=hands[j]
   const time=beat*2+j*.13,step=Math.floor(time),u=event?.u??time-step
   const [index,mask]=event?event.a.slice(1):phrase[j][step%16]
   const [next,upcoming]=event?event.b.slice(1):phrase[j][(step+1)%16]
   const travel=ease(u,.53,.97),center=mix(index,next,travel)
   const lift=sin(PI*travel)*(1-(event?.rest??0)),act=(1-ease(u,.22,.52))
   const weight=mask?act:0
   const x=(center-14)*10.4
   wrist.position.set(x,165+energy*(5*lift-3.8*weight+1.7*sin(PI*u)),-39.5-1.7*cos(PI*time))
   for(let finger=0;finger<3;finger++){
    const slot=finger-1,note=index+slot,key=keys[note]
    const held=!!(mask & (1<<finger))
    const pre=!!(upcoming & (1<<finger))
    const depth=held?act:0
    const angle=key.rotation.x=-.068*depth
    const dist=36+finger%2*3.8
    const clearance=(held?ease(u,.52,.72):1)*(pre?1-ease(u,.78,1):1)
    const y=145+7.75*cos(angle)+dist*sin(angle)+clearance*(3.6+energy*(lift*6+finger%2))
    const z=key.position.z+7.75*sin(angle)-dist*cos(angle)
    pose(finger,new V(x+slot*10.4,y,z),new V(slot*8,-1,5.5),new V(0,1,1),5.3+lift)
   }
  }
 }
}
function bassGuitar(get){
 const g=get('Mustang'),initial=g.quaternion.clone(),home=g.position.clone().add(new V(-13,-27,12)),turn=new Q()
 const pick=get('BassLTarget'),fret=get('BassRTarget')
 const pluck=fingers(get,'BassL'),press=fingers(get,'BassR')
 const strings=[0,1,2,3].map(i=>{
  const mesh=get('String'+i),pos=mesh.geometry.attributes.position
  return {mesh,pos,rest:pos.array.slice()}
 })
 const line=[[3,4,1],[3,4,1],[2,5,2],[1,6,1],[3,7,0],[2,7,0],[1,5,1],[2,6,1],
             [3,4,1],[2,4,1],[3,5,2],[1,7,1],[2,8,0],[2,8,0],[3,6,1],[3,5,2]]
 const fretX=n=>154-182*(1-2**(-n/12))+2.3
 const height=x=>16.7-(x+27)*2.6/181
 return (beat,energy,song)=>{
  const event=song?.bass,time=beat*2,step=event?.i??Math.floor(time),u=event?.u??time-step
  const [string,number,active]=event?event.a.slice(1):line[step%16],next=event?event.b.slice(1):line[(step+1)%16]
  const switching=number!==next[1]||string!==next[0]||active!==next[2]
  const travel=ease(u,.57,.97),hold=switching?1-ease(u,.42,.65):1
  g.quaternion.copy(initial).multiply(turn.setFromAxisAngle(front,.093-.092*energy*sin(PI*beat*.5-1.58)+.034*energy*cos(PI*beat-.64)))
  g.position.copy(home).addScaledVector(new V(11*sin(PI*beat*.5-1.43),5.2*cos(PI*beat-.52),3*sin(PI*beat*.5)),energy)
  const xF=fretX(number),center=mix(xF-(active-1)*8.8,fretX(next[1])-(next[2]-1)*8.8,travel)
  const yS=string*4-6,yN=next[0]*4-6,sy=mix(yS,yN,travel)
  fret.position.set(center,-28+sy*.1,2+energy*.55*sin(PI*time))
  const plucker=step%2,px=-16.3+plucker*10.2
  const pull=1.24*energy*ease(u,0,.155)*(1-ease(u,.155,.245))
  const release=Math.max(0,u-.16),wave=sin(release*PI*9)*Math.exp(-5.7*release)*energy
  for(let i=0;i<4;i++){
   const {pos,rest}=strings[i]
   const depression=height(xF)-12.08
   const preTouch=next[0]===i&&switching?ease(u,.89,1):0
   const xf=preTouch?fretX(next[1]):xF
   for(let k=0;k<pos.count;k++){
    const x=rest[k*3]
    if(x>154.01)continue
    const t=clamp((x+27)/(xf+27),0,1)
    const amp=i===string?hold:0
    const shape=x<=xf?t:Math.max(0,(154-x)/(154-xf))
    pos.setZ(k,rest[k*3+2]-shape*(depression*amp+preTouch*(height(xf)-12.08)))
    const plucked=Math.min((x+27)/(px+27),Math.max(0,(xf-x)/(xf-px)))
    pos.setY(k,rest[k*3+1]+(i===string?pull*plucked+.77*wave*sin(PI*t):0))
   }
   pos.needsUpdate=true
  }
  pick.position.set(-21+1.9*sin(time*PI),24+sy*.48+energy*1.75*sin(2*PI*u),45+1.1*cos(2*PI*u))
  for(let j=0;j<3;j++){
   const slot=j-1,x=center+slot*8.8
   const contact=Math.max(j===active?hold:0,j===next[2]?ease(u,.89,1):0)
   press(j,new V(x,sy-(1-contact)*(4+j*1.1),mix(24.8,16.33,contact)),new V(slot*7,3,6),new V(0,-.4,1),6.8)
   const y=j===plucker?sy+pull+4*ease(u,.17,.44):sy+4.2+2*j
   const lift=j===plucker?ease(u,.16,.51):j===(1-plucker)?1-ease(u,.64,1):1
   const xx=-16.3+j*10.2
   pluck(j,new V(xx,y,height(xx)+4.25+5.6*lift-(j===plucker?(height(xF)-12.08)*(xx+27)/(xF+27)*(1-lift):0)),new V(slot*7,-5,0),new V(.16,.2,1),3.5)
  }
 }
}
function drums(get){
 
 const hands=['DrumsL','DrumsR'].map(tag=>[get(tag+'Target'),get(tag+'Stick')])
 const cym=[get('Cymbal0'),get('Cymbal1')],neutral=cym.map(c=>c.quaternion.clone())
 const hits=[
  [['RackA',19,6],['RackA',12,7],['RackB',-13,4],['Cymbal0',38,4]],
  [['RackB',9,0],['Cymbal1',-39,5],['FloorTom',-16,4],['RackB',7,-3]]
 ]
 const contacts=hits.map(pattern=>pattern.map(([name,x,z])=>{
  const surface=get(name)
  const radius=Math.hypot(x,z)
  const y=surface.name.startsWith('Cymbal')?.00155*(55-radius)**2+.058*(55-radius):({RackA:27,RackB:21,FloorTom:24})[name]+1.1
  return new V(x,y+1.95,z).applyQuaternion(surface.quaternion).add(surface.position)
 }))
 const roll=new Q()
 return (beat,energy,song)=>{
  for(let j=0;j<2;j++){
   const [hand,stick]=hands[j],sgn=j?1:-1
   const event=song?.d[j],time=beat+j*.5,step=Math.floor(time),u=event?.u??time-step
   const from=event?.a[1]??step%4,to=event?.b[1]??(step+1)%4
   const head=contacts[j][from],next=contacts[j][to]
   const lift=Math.pow(Math.sin(PI*u),.84)*(event?(.5+.5*event.b[2])*(1-.69*event.rest):1)
   const travel=event&&event.age+event.wait>.39?1-ease(event.wait,.035,.19):ease(u,.12,.86)
   const axisAt=(pt,i)=>{
    const crash=hits[j][i][0].startsWith('Cymbal')
    const want=crash?new V(sgn*53,219,89):new V(sgn*72,207,70)
    return pt.clone().sub(want).normalize()
   }
   const dir=axisAt(head,from),finish=axisAt(next,to)
   const wristA=head.clone().addScaledVector(dir,-81)
   const wristB=next.clone().addScaledVector(finish,-81)
   hand.position.lerpVectors(wristA,wristB,travel)
   hand.position.y+=lift*energy*13
   hand.position.z+=lift*10
   const axis=dir.lerp(finish,travel)
   axis.y+=lift*(.82*energy+.37)
   axis.x-=sgn*lift*.34
   axis.z=Math.max(.18,axis.z)
   axis.normalize()
   stick.quaternion.setFromUnitVectors(front,axis)
   const elapsed=event?(event.a[1]===(j===0?3:1)?event.age/.62:10):(time+(j?3:1))%4
   cym[j].quaternion.copy(neutral[j]).multiply(roll.setFromAxisAngle(front,energy*.14*Math.exp(-5*elapsed)*sin(33*elapsed)))
  }
 }
}
export function buildPhrases(get){
 const parts=[keyboard(get),bassGuitar(get),drums(get)]
 return (beat,energy,song)=>{parts.forEach((perform,j)=>perform(beat,energy*(song?.energy[j+1]??1),song))}
}
