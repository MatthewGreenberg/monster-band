import score from './score.js'
import {duration,tempo} from './song.js'

// Song seconds, floor density, number of beam pairs, sweeps per eight beats.
// The theatrical builds lead into the drum attacks. The lights pull back
// on the vocal breaks and leave a narrow crossing pair for the solo.
export const cues=[
 [0,.24,1,.31],[2.55,.32,1,.36],[4.46,.46,2,.61],[7.53,.48,2,.65],
 [9.99,.69,3,.91],[12.47,.51,2,.67],[17.44,.59,2,.71],[22.39,.72,3,.98],
 [27.35,.5,2,.64],[29.83,.59,2,.74],[32.31,.79,3,.92],[34.79,1,4,1.22],
 [36.96,1.16,5,1.48],[37.58,.97,1,.31],[38.8,.73,1,.35],[39.42,1.04,3,1.22],
 [39.74,1.26,6,1.83],[42.22,1.19,6,1.57],[44.7,1,5,1.34],[47.18,1.23,6,1.7],
 [49.66,.92,4,1.21],[52.14,1.11,5,1.58],[54.62,1.31,6,1.93],[56.48,1.24,6,1.67],
 [57.1,.79,2,.49],[59.26,.34,1,.29],[59.58,.4,2,.56],
 [64.54,.59,2,.79],[67.64,.61,2,.75],[68.26,.78,3,1.1],[70.74,.66,3,.83],
 [74.46,.49,2,.65],[79.42,.55,2,.71],[81.9,.8,3,.97],[84.38,1.03,4,1.23],
 [86.54,1.17,5,1.48],[87.16,.86,1,.31],[88.09,.68,1,.35],[89.02,1.03,3,1.28],
 [89.34,1.31,6,1.92],[91.82,1.21,6,1.67],[94.3,1,4,1.31],[96.78,1.24,6,1.85],
 [98.64,1.14,6,1.53],[99.26,.64,1,.55],[100.5,.37,2,.85],[101.74,.32,1,.49],
 [102.98,.37,2,.97],[104.22,.48,3,1.15],[105.46,.38,1,.58],[106.7,.55,3,1.12],
 [109.18,.62,2,.72],[111.66,.75,3,1.04],[114.14,.53,2,.69],
 [116.62,.57,2,.73],[119.1,.81,3,1.03],[120.34,.98,4,1.23],[121.58,1.13,5,1.51],
 [122.82,1.34,6,1.96],[123.44,1.26,6,1.66],[124.06,.81,1,.42],
 [125.3,.31,1,.29],[127.78,.26,1,.3],[128.4,.63,2,.87],[128.82,1.11,4,1.55],
 [129.02,1.32,6,2.06],[131.5,1.24,6,1.72],[133.98,1.04,5,1.41],[136.46,1.15,5,1.71],
 [138.94,1.38,6,2.15],[141.42,1.23,6,1.82],[143.9,1.04,5,1.54],[146.38,1.28,6,1.97],
 [148.86,1.16,5,1.51],[151.34,.89,4,1.23],[153.82,.74,3,.97],[156.3,.93,4,1.19],
 [158.16,.81,4,1.1],[158.78,.6,2,.59],[161.26,.38,1,.39],[163.74,.29,1,.33],
 [165.6,.22,1,.26],[167.46,.2,1,.22],[168.06,.28,2,.49],[duration,.28,1,.21]
]
const smooth=x=>x*x*(3-2*x)
const mix=(a,b,u)=>a+(b-a)*u
const clamp=x=>Math.max(0,Math.min(1,x))
// Keep the house lights down through vocal stops and quieter bars of a
// chorus. Depth follows the phrase, independently of individual hits.
export const fades=[
 [0,0],[7.53,.04],[9.99,.17],[17.44,.08],[22.39,.23],[29.82,.13],
 [34.79,.45],[37.58,.69],[39.1,.76],[39.74,.96],[47.18,.91],[49.66,.84],
 [54.62,.97],[56.48,.96],[57.72,.54],[59.54,.14],
 [64.54,.07],[69.5,.25],[74.46,.12],[79.16,.16],[84.38,.49],[87.16,.71],
 [88.69,.79],[89.34,.99],[94.3,.9],[96.78,.99],[98.64,.95],
 [99.88,.39],[104.22,.22],[108.75,.35],[114.14,.21],[116.46,.24],
 [120.34,.55],[122.82,.9],[123.44,.92],[124.68,.51],[127.16,.36],
 [128.29,.68],[129.02,1],[133.98,.92],[138.94,1],[143.9,.94],
 [146.38,1],[148.86,.86],[153.82,.63],[158.16,.54],[161.26,.18],
 [165.55,.06],[duration,0]
]
function dimAt(t){
 const j=Math.min(fades.length-2,fades.findLastIndex(c=>c[0]<=t))
 const [start,a]=fades[j],[end,b]=fades[j+1]
 return mix(a,b,smooth(clamp((t-start)/(end-start))))
}
const rad=2*Math.PI*tempo/(8*60)
// Smooth the four measured stem levels over a phrase. Damp the fog
// response more than the scanner movement to avoid pulsing on syllables.
const activity=score.activity.map(([v,k,b,d])=>(.12*v+.16*k+.34*b+.38*d)/255)
const rate=60
const envelope=[],phase=[0]
for(let i=0;i<=Math.ceil(duration*rate);i++){
 const t=i/rate
 const index=Math.min(cues.length-2,cues.findLastIndex(c=>c[0]<=t))
 const a=cues[index],b=cues[index+1],span=b[0]-a[0]
 const f=smooth(clamp((t-a[0])/span))
 let total=0,weights=0
 for(let k=-30;k<=30;k++){
  const w=31-Math.abs(k)
  total+=w*activity[Math.min(activity.length-1,Math.max(0,Math.round(t*20)+k))]
  weights+=w
 }
 const level=total/weights
 const fog=mix(a[1],b[1],f)*(.81+.32*level)
 const speed=mix(a[3],b[3],f)*(.84+.26*level)
 // Finish each pair's fade at the scored attack. Short accents get a
 // shorter lead-in, even when the incoming and outgoing counts differ.
 const lead=Math.min(span,.22+.095*Math.abs(b[2]-a[2]))
 const pairs=mix(a[2],b[2],smooth(clamp(1-(b[0]-t)/lead)))
 envelope.push([fog,pairs,speed,dimAt(t)])
 // Integrate velocity once, so speed ramps never jump to a new angle.
 if(i)phase[i]=phase[i-1]+rad*(speed+envelope[i-1][2])/(2*rate)
}
export function showAt(seconds){
 const x=clamp(seconds/duration)*duration*rate
 const i=Math.min(Math.floor(x),envelope.length-2),u=x-i
 const value=j=>mix(envelope[i][j],envelope[i+1][j],u)
 return {fog:value(0),pairs:value(1),speed:value(2),dim:value(3),phase:mix(phase[i],phase[i+1],u)}
}
// Start with one pair coming downstage. Next add the high crossover,
// then alternate outer and inner paths until both fans are open.
const order=[1,4,3,0,2,5]
export function beamLevel(pairs,j){
 return smooth(clamp(pairs-order[j]))
}
