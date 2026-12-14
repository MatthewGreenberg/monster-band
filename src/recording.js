import {unpack} from './embedded.js'
import {duration,tempo,sections} from './song.js'
const $=id=>document.getElementById(id)
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
// Keep the fixed-length PCM master for desktop playback and frame captures.
async function masterURL(embedded){
 // Use the media element's streaming decoder on phones. This avoids
 // simultaneously retaining a decoded stereo buffer and a large WAV.
 const mobile=navigator.maxTouchPoints>0||matchMedia('(pointer: coarse)').matches
 if(mobile&&!embedded)return './zoomba.mp3'
 const bytes=embedded?unpack(embedded):await (await fetch('./zoomba.mp3')).arrayBuffer()
 if(mobile)return URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}))
 const rate=48000
 const ctx=new OfflineAudioContext(2,1,rate)
 const pcm=await ctx.decodeAudioData(bytes)
 const frames=Math.min(pcm.length,Math.round(duration*rate)),size=frames*4
 const wav=new ArrayBuffer(44+size),v=new DataView(wav)
 const tag=(at,s)=>[...s].forEach((ch,i)=>v.setUint8(at+i,ch.charCodeAt(0)))
 const u32=(at,n)=>v.setUint32(at,n,true),u16=(at,n)=>v.setUint16(at,n,true)
 tag(0,'RIFF');u32(4,size+36);tag(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,2)
 u32(24,rate);u32(28,4*rate);u16(32,4);u16(34,16);tag(36,'data');u32(40,size)
 const left=pcm.getChannelData(0),right=pcm.getChannelData(1)
 const sample=x=>Math.min(32767,Math.max(-32768,Math.round(x*32768)))
 const out=new Int16Array(wav,44)
 for(let i=0;i<frames;i++){out[2*i]=sample(left[i]);out[2*i+1]=sample(right[i])}
 return URL.createObjectURL(new Blob([wav],{type:'audio/wav'}))
}
export async function recording(params){
 const demo=params.has('beat')||params.has('rehearse')
 const audio=$('songAudio'),embedded=$('master')
 audio.volume=.5
 audio.preload='auto'
 if(!demo)audio.src=await masterURL(embedded)
 const deck=$('deck'),listen=$('listen'),seek=$('seek')
 const volume=$('volume'),mute=$('mute')
 $('end').textContent=stamp(duration)
 function position(t){
  seek.style.setProperty('--fill',100*t/duration+'%')
  const label=stamp(t)
  if($('counter').textContent!==label){
   $('counter').textContent=label
   seek.setAttribute('aria-valuetext',label+' of '+stamp(duration))
  }
 }
 function showLevel(){
  const level=audio.muted?0:Math.round(audio.volume*100)
  volume.value=String(level)
  volume.style.setProperty('--fill',level+'%')
  volume.setAttribute('aria-valuetext',level+'%')
  $('levelText').value=level+'%'
  mute.title=level?'Mute':'Unmute'
  mute.setAttribute('aria-label',mute.title)
  $('waves').setAttribute('d',level===0?'M16 9l6 6m0-6-6 6':level<40?'M16 8a6 6 0 0 1 0 8':'M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14')
 }
 let previous=.5,shown=-1,message='',attempt=0,watchdog,retry=false
 function failed(){
  clearTimeout(watchdog)
  retry=true
  message='Tap to retry'
  $('section').textContent=message
  sync()
 }
 function pending(label){
  clearTimeout(watchdog)
  message=label
  wake()
  const at=audio.currentTime
  watchdog=setTimeout(()=>{
   if(audio.currentTime>at+.1){message='';wake();return}
   ++attempt
   audio.pause()
   failed()
  },12000)
 }
 function start(){
  const id=++attempt
  if(audio.error||retry&&audio.readyState===0)audio.load()
  retry=false
  pending('Starting…')
  if(audio.ended)transport.seek(0)
  // Stay in the trusted gesture, including when iOS defers loading until play.
  try{
   audio.play().then(()=>{
    if(id===attempt){clearTimeout(watchdog);message='';wake()}
   }).catch(err=>{
    if(id!==attempt)return
    console.warn('Playback failed',err)
    failed()
   })
  }catch(err){console.warn('Playback failed',err);failed()}
 }
 audio.addEventListener('error',failed)
 audio.addEventListener('playing',()=>{clearTimeout(watchdog);message='';retry=false;wake()})
 audio.addEventListener('pause',()=>{clearTimeout(watchdog);if(!retry)message=''})
 audio.addEventListener('waiting',()=>{if(!audio.paused)pending('Buffering…')})
 volume.oninput=()=>{
  const gain=Number(volume.value)/100
  if(gain>0)previous=gain
  audio.volume=gain
  audio.muted=gain===0
  showLevel()
 }
 mute.onclick=()=>{
  if(audio.muted||audio.volume===0){
   audio.volume=previous
   audio.muted=false
  }else{
   previous=audio.volume
   audio.muted=true
  }
  showLevel()
 }
 audio.addEventListener('volumechange',showLevel)
 showLevel()
 const transport={demo,audio,beat:Math.max(0,+params.get('beat')||0),bpm:demo?108:tempo,energy:1,follow:1,
  playing:demo&&!params.has('beat'),speed:1,
  get seconds(){return audio.currentTime},
  seek(t){audio.currentTime=Math.max(0,Math.min(t,duration))},
  toggle(){
   if(demo)transport.playing=!transport.playing
   else if(audio.paused||audio.error||retry)start()
   else {attempt++;message='';audio.pause()}
   sync()
  },
  update(){
   if(demo)return
   const t=audio.currentTime
   if(!dragging&&(Math.abs(t-shown)>=.075||audio.paused&&shown!==t)){
    shown=t;seek.value=t;position(t)
   }
   const passage=sections.findLast(s=>t>=s[0])?.[1]||'Intro'
   const section=message||(audio.paused?(audio.ended?'Encore?':t>0?passage:'Ready to play'):passage)
   if($('section').textContent!==section)$('section').textContent=section
  }}
 let timer,dragging=false
 function wake(){
  deck.classList.remove('idle');clearTimeout(timer)
  if(!audio.paused&&!message)timer=setTimeout(()=>{if(!dragging&&!deck.matches(':hover'))deck.classList.add('idle')},2600)
 }
 function sync(){
  if(!demo)transport.playing=!audio.paused&&!retry
  const p=transport.playing
  $('play').title=p?'Pause':'Play'
  $('play').setAttribute('aria-label',$('play').title)
  listen.setAttribute('aria-label',(p?'Pause':'Play')+' Zoomba Lala')
  listen.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(p?'M6 5Q6 4 7 4H9.5Q10.5 4 10.5 5V19Q10.5 20 9.5 20H7Q6 20 6 19ZM13.5 5Q13.5 4 14.5 4H17Q18 4 18 5V19Q18 20 17 20H14.5Q13.5 20 13.5 19Z':'M6.5 5.2Q6.5 3.1 8.4 4.1L20 10.8Q21.9 12 20 13.2L8.4 19.9Q6.5 20.9 6.5 18.8Z')+'"/></svg>'
  wake()
 }
 transport.deck=deck
 deck.hidden=demo||params.has('clean')
 for(const event of ['play','pause','ended'])audio.addEventListener(event,sync)
 for(const event of ['pointerdown','pointermove','keydown'])window.addEventListener(event,wake)
 // A native touchend also works in browsers that suppress the synthesized
 // click when hover styles or the controls change during a tap.
 function wirePlay(button){
  let touch=null,lastTap=-Infinity
  button.addEventListener('touchstart',e=>{
   touch=e.touches.length===1?e.touches[0]:null
  },{passive:true})
  button.addEventListener('touchcancel',()=>{touch=null})
  button.addEventListener('touchend',e=>{
   const end=e.changedTouches[0],from=touch
   touch=null
   if(!from||from.identifier!==end.identifier||Math.hypot(from.clientX-end.clientX,from.clientY-end.clientY)>14)return
   if(e.cancelable)e.preventDefault()
   lastTap=performance.now()
   transport.toggle()
   button.blur()
  },{passive:false})
  button.onclick=e=>{
   if(e.detail&&performance.now()-lastTap<650)return
   transport.toggle()
   button.blur()
  }
 }
 wirePlay(listen)
 wirePlay($('play'))
 seek.max=duration
 seek.setAttribute('aria-valuetext','0:00 of '+stamp(duration))
 seek.oninput=()=>{position(+seek.value);transport.seek(+seek.value)}
 seek.onpointerdown=()=>dragging=true
 function release(){
  if(dragging)seek.blur()
  if(document.activeElement===volume||document.activeElement===mute)document.activeElement.blur()
  dragging=false;wake()
 }
 for(const event of ['pointerup','pointercancel'])window.addEventListener(event,release)
 deck.addEventListener('pointerleave',wake)
 if(params.has('time'))transport.seek(+params.get('time')||0)
 sync()
 return transport
}
