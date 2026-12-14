import score from './score.js'
export const duration=score.duration, tempo=60/.62
export const sections=[
 [0,'Intro'],[9.68,'Verse 1'],[29.82,'Pre-chorus'],[39.1,'Chorus'],[59.54,'Verse 2'],
 [79.16,'Pre-chorus'],[88.69,'Chorus'],[99.2,'Beatbox'],[108.75,'Call & response'],
 [116.46,'Build'],[124.1,'Bass solo'],[128.29,'Final chorus'],[148.24,'Outro'],[158.6,'Voices'],[165.55,'Coda']
]
const {min,max,exp}=Math
const clip=x=>min(1,max(0,x))
const smooth=x=>{x=clip(x);return x*x*(3-2*x)}
const windowed=(t,a,b,r=.12)=>smooth((t-a+r)/r)*smooth((b-t+r)/r)
const hit=(t,c,w)=>exp(-((t-c)**2)/(2*w*w))
function sample(table,x,i){
 const u=min(table.length-1,max(0,x)),a=Math.floor(u),b=min(a+1,table.length-1)
 return (table[a][i]+(table[b][i]-table[a][i])*(u-a))/255
}
// Event times are in seconds. Stretch only the resting portion of a long gap.
function segment(track,t,kind){
 let lo=0,hi=track.length
 while(lo<hi){const mid=(lo+hi)>>1;if(track[mid][0]<=t)lo=mid+1;else hi=mid}
 const a=track[max(0,lo-1)],b=track[min(lo,track.length-1)]
 const age=lo?t-a[0]:10,wait=lo<track.length?b[0]-t:10
 const span=age+wait
 let u=age/span
 if(span>.39){
  const breakAt=[.58,.66,.48][kind]
  if(age<.19)u=age/.19*breakAt
  else if(wait<.19)u=1-wait/.19*(1-breakAt-.06)
  else u=breakAt+.06*smooth((age-.19)/(span-.38))
 }
 return {a,b,u,i:max(0,lo-1),age,wait,pulse:max((kind===2?a[2]:1)*hit(age,0,.088),(kind===2?b[2]:1)*hit(wait,0,.056)),rest:smooth((min(age,wait)-.22)/.35)}
}
export function songFrame(seconds){
 const t=max(0,min(duration,seconds))
 const beat=8+(t-.06)/.62
 const k=score.keys.map(track=>segment(track,t,0)),bass=segment(score.bass,t,1)
 const d=score.sticks.map(track=>segment(track,t,2))
 const activity=[0,1,2,3].map(i=>sample(score.activity,t*20,i))
 const chorus=windowed(t,39.4,57,.23)+windowed(t,88.9,99,.23)+windowed(t,128.55,148.12,.23)
 const solo=windowed(t,124.28,128.32,.28), ending=windowed(t,158.85,168.52,.24)
 const bare=windowed(t,99.53,108.85)+solo+ending+windowed(t,1.98,4.36)+windowed(t,37.17,38.79)+windowed(t,86.74,88.04)
 const band=clip(.54*activity[3]+.29*activity[2]+.17*activity[1])
 const energy=activity.map((x,j)=>min(1.22,(.26+.4*band+.36*x+.19*chorus)*(1-.53*min(1,bare))+.22*x*min(1,bare)))
 const pop=hit(t,168.11,.069),build=windowed(t,118.75,123.34,.49)
 energy[0]=min(1.24,.38+.26*band+.35*activity[0]+.17*chorus+.12*build+.39*pop-.25*solo)
 energy[2]=min(1.22,energy[2]+.67*solo)
 energy[3]=min(1.23,energy[3]+.41*windowed(t,99.45,108.83))
 const pulse=[sample(score.voice,(t+.028)*50,0),max(k[0].pulse,k[1].pulse),bass.pulse,max(d[0].pulse,d[1].pulse)]
 const width=sample(score.voice,(t+.03)*50,1)
 let response=0
 for(const a of [39.1,49.02,88.7,128.38,138.3]){
  response=max(response,windowed(t,a+1.25,a+2.4,.055),windowed(t,a+3.7,a+4.9,.055))
 }
 const group=max(response,windowed(t,7.53,9.51),windowed(t,115.8,123.44),windowed(t,148.57,162.1))
 const backing=[1,group,max(group,windowed(t,99.23,108.78)*.75),max(group,windowed(t,99.85,108.8)*.85)]
 return {t,beat,k,bass,d,activity,energy,pulse,width,backing,pop,build,solo,chorus}
}
export function emphasis(pose,j,song,energy){
 const a=song.pulse[j],s=song.solo
 pose.rotation.x+=energy*([.019,.036,.043,.053][j]*a-(j===0?.073*song.build+.093*song.pop:0))
 pose.position.y+=energy*([2,-1.6,-2.1,-2.2][j]*a+(j===0?9*song.build+14*song.pop:0))
 pose.rotation.z+=energy*(j===3?.049*(song.d[0].pulse-song.d[1].pulse):j===2?-.031*s:.017*s)
}
