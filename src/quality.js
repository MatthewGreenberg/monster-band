// Start conservatively on touch screens and small GPUs. Never change the
// song clock or skip a pose to make up for a slow frame.
export function profile(params){
 const choice=params.get('quality')
 const fixed=params.has('clean')||choice==='full'
 const small=!fixed&&(choice==='low'||matchMedia('(pointer: coarse)').matches||
  Math.min(innerWidth,innerHeight)<540||navigator.hardwareConcurrency<=4||
  navigator.deviceMemory<=4||navigator.connection?.saveData)
 return {small,fixed,label:fixed?'full':small?'compact':'desktop',level:0,
  density:Math.min(2,Math.max(.18,Number(params.get('density'))||(small?.28:1))),
  steps:small?3:4,shadow:small?1024:3072}
}

export function frameBudget(renderer,quality,coats,params){
 const {small,fixed}=quality
 const report=params.has('stats')&&!params.has('clean')?meter(renderer,quality):null
 const scales=[1,.86,.72,.60,.49]
 const ranges=coats.map(o=>{
  const hair=o.children.at(-1).geometry
  return {hair,count:hair.index.count,stride:hair.userData.stride}
 })
 let next=0,start=0,count=0,late=0,stable=0,work=0
 function reset(now){
  start=now
  count=late=work=0
 }
 function resize(){
  const width=Math.max(innerWidth,1),height=Math.max(innerHeight,1)
  const ratio=Math.min(devicePixelRatio,small?1.5:1.6,(small?1350:1850)/Math.max(width,height),
   small?Math.sqrt(690000/(width*height)):Infinity)
  renderer.setDrawingBufferSize(width,height,ratio*scales[quality.level])
  // Roots were sampled uniformly. Trim whole locks from the end of each
  // draw without reallocating buffers or changing the groom on a cut.
  if(!params.has('density'))for(const {hair,count,stride} of ranges){
   const fraction=(small?[1,.90,.80,.72,.65]:[1,.77,.55,.40,.28])[quality.level]
   hair.setDrawRange(0,Math.floor(count/stride*fraction)*stride)
  }
  next=performance.now()+750
  stable=0
  reset(0)
 }
 function sample(now,gap,cpu){
  if(report)report(now,gap)
  if(fixed||now<next)return
  if(!start||document.hidden||gap>250){
   reset(now);stable=0;return
  }
  count++;work+=cpu
  if(gap>20.5)late++
  const elapsed=now-start
  if(elapsed<850)return
  const missed=late/count
  if(missed>.14&&quality.level<scales.length-1){
   quality.level=Math.min(scales.length-1,quality.level+(elapsed/count>32?2:1))
   resize()
  }else{
   // Slow recovery avoids repeated allocations on borderline devices.
   stable=missed<.025&&work/count<11?stable+elapsed:0
   if(stable>12000&&quality.level>0){
    quality.level--;resize()
   }
  }
  reset(now)
 }
 return {resize,sample}
}

// Optional on-device readout. Count rendered frames, including the cost
// of controls and compositing, without waiting on GPU readback.
function meter(renderer,quality){
 const out=document.createElement('div')
 out.setAttribute('aria-hidden','true')
 out.style.cssText='position:fixed;inset:calc(12px + env(safe-area-inset-top)) auto auto 12px;z-index:5;pointer-events:none;background:#110f18ae;color:white;font:12px ui-monospace,monospace;padding:7px 10px;border-radius:9px'
 document.body.append(out)
 let start=0,frames=0,late=0
 return (now,gap)=>{
  if(!start||gap>1000||document.hidden){
   start=now;frames=late=0;return
  }
  frames++
  if(gap>22)late++
  if(now-start<2000)return
  const fps=(1000*frames/(now-start)).toFixed(1)
  const {width,height}=renderer.domElement
  out.textContent=fps+' fps · '+width+'×'+height+' · '+quality.label+' '+quality.level+' · '+late+' late'
  start=now;frames=late=0
 }
}
