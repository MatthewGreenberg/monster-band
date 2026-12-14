import vox from './faces/Vox.webp?inline'
import keys from './faces/Keys.webp?inline'
import bass from './faces/Bass.webp?inline'
import drums from './faces/Drums.webp?inline'
import {parts} from './performance.js'
import {Vector3} from 'three/webgpu'
const $=id=>document.getElementById(id)
export function controls({rig,transport,view,renderer,glow,grain,dust,contacts,params,stageFX}){
 const {players,arms}=rig,desk=$('desk'),mix=$('mix'),toggle=$('toggle')
 const init=parts.map(name=>{
  const o=players[name].root
  return {position:o.position.clone(),rotation:o.rotation.y}
 })
 const stagePoints=contacts.map(u=>u.value.clone())
 let focus=0
 function updateStage(){
  for(const [index,i] of [0,2,3,1,0].entries()){
   const root=players[parts[i]].root
   const orig=stagePoints[index]
   const p=new Vector3(orig.x-init[i].position.x,0,orig.y-init[i].position.z)
   p.applyAxisAngle(new Vector3(0,1,0),root.rotation.y-init[i].rotation).add(root.position)
   if(focus&&focus!==i+1)contacts[index].value.set(20000,20000)
   else contacts[index].value.set(p.x,p.z)
  }
 }
 desk.hidden=params.has('clean')
 $('backend').textContent=renderer.backend.isWebGPUBackend?'WEBGPU':'WEBGL 2'
 let timer
 function wake(){
  toggle.classList.remove('idle')
  clearTimeout(timer);timer=setTimeout(()=>{if(mix.hidden)toggle.classList.add('idle')},2600)
 }
 window.addEventListener('pointermove',wake);window.addEventListener('pointerdown',wake);wake()
 const tabs=[...mix.querySelectorAll('[role=tab]')]
 const modes=[...$('camera').querySelectorAll('button')]
 const portraits=[vox,keys,bass,drums]
 mix.querySelectorAll('.portraits img').forEach((img,i)=>img.src=portraits[i])
 let current=tabs[0],help=false
 function select(tab,tips=false){
  current=tab;help=tips
  for(const t of tabs){
   t.setAttribute('aria-selected',t===tab&&!tips)
   t.tabIndex=t===tab?0:-1
   $(t.getAttribute('aria-controls')).hidden=t!==tab||tips
  }
  $('tips').hidden=!tips
  $('guide').setAttribute('aria-expanded',tips)
  $('guide').querySelector('span').textContent=tips?'Back to '+tab.textContent:'Controls & shortcuts'
  $('panes').scrollTop=0;mix.scrollTop=0
 }
 for(const [i,tab] of tabs.entries()){
  tab.onclick=()=>select(tab)
  tab.onkeydown=e=>{
   const next={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key]
   if(next===undefined)return
   e.preventDefault();tabs[next].focus();select(tabs[next])
  }
 }
 $('guide').onclick=()=>select(current,!help)
 function setOpen(open,returnFocus=false){
  mix.hidden=!open
  toggle.setAttribute('aria-expanded',open)
  if(open)select(current)
  if(returnFocus)toggle.focus({preventScroll:true})
  wake()
 }
 toggle.onclick=()=>setOpen(mix.hidden)
 $('dismiss').onclick=()=>setOpen(false,true)
 document.addEventListener('pointerdown',e=>{
  if(!mix.hidden&&!desk.contains(e.target)&&!transport.deck.contains(e.target))setOpen(false)
 })
 function resetGroup(group){
  for(const input of $(group).querySelectorAll('input[type=range]')){
   input.value=input.defaultValue
   input.dispatchEvent(new Event('input'))
  }
 }
 $('resetMix').onclick=()=>resetGroup('transport')
 $('resetFX').onclick=()=>resetGroup('fx')
 const slider=(id,text,object,key,min,max,step=1,callback)=>{
  const row=document.createElement('label')
  row.className='slider'
  row.innerHTML='<span>'+text+'</span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'"><output></output>'
  $(id).append(row)
  const input=row.querySelector('input'),output=row.querySelector('output')
  input.setAttribute('aria-label',text)
  input.defaultValue=object[key]
  input.value=object[key]
  const paint=()=>{
   const value=+input.value
   const places=step===1?0:step===.001?3:2
   const suffix=key==='speed'?'×':key==='yaw'?'°':''
   output.value=value.toFixed(places)+suffix
   input.style.setProperty('--fill',100*(value-min)/(max-min)+'%')
  }
  input.oninput=()=>{object[key]=+input.value;paint();callback?.()}
  paint()
  return input
 }
 $('play').onclick=()=>transport.toggle()
 $('restart').onclick=()=>{if(transport.demo)transport.beat=0;else transport.seek(0)}
 if(transport.demo)slider('transport','Tempo',transport,'bpm',52,188)
 else slider('transport','Speed',transport,'speed',.5,1.5,.05,()=>transport.audio.playbackRate=transport.speed)
 slider('transport','Energy',transport,'energy',.2,1.3,.05)
 slider('transport','Fur motion',transport,'follow',0,1.65,.05)
 slider('surface','Bloom',glow.strength,'value',0,1,.01)
 slider('surface','Glitter',dust,'value',0,3,.1)
 slider('surface','Grain',grain,'value',0,.35,.001)
 slider('atmosphere','Dimming',stageFX,'dimming',0,1,.05)
 slider('atmosphere','Fog',stageFX,'fog',0,1.6,.05)
 slider('atmosphere','Lasers',stageFX,'lasers',0,1.6,.05)
 function camera(i){
  if(view.waiting)view.inspect=Math.max(0,i)
  view.mode=i
  for(const button of modes)button.setAttribute('aria-pressed',+button.dataset.mode===i)
  show(i)
 }
 function show(i){
  focus=Math.max(0,i)
  parts.forEach((name,j)=>{players[name].root.visible=!focus||focus===j+1})
  updateStage()
 }
 view.show=show
 view.wake=wake
 for(const button of modes)button.onclick=()=>camera(+button.dataset.mode)
 function pose(){
  $('pose').replaceChildren()
  const arm=arms[$('player').value+$('hand').value]
  for(const [i,key] of ['x','y','z'].entries())slider('pose',['Across','Height','Depth'][i],arm.offset,key,-32,32)
 }
 function layout(){
  const p=players[$('player').value],o=p.root
  $('layout').replaceChildren()
  slider('layout','Across',o.position,'x',-670,670,1,updateStage)
  slider('layout','Depth',o.position,'z',-470,640,1,updateStage)
  const deg={yaw:Math.round(o.rotation.y*180/Math.PI)}
  slider('layout','Turn',deg,'yaw',-180,180,1,()=>{o.rotation.y=deg.yaw*Math.PI/180;updateStage()})
  pose();updateStage()
 }
 $('hand').onchange=pose;$('player').onchange=layout;layout()
 $('clear').onclick=()=>{
  const i=$('player').selectedIndex,name=parts[i],root=players[name].root
  root.position.copy(init[i].position);root.rotation.y=init[i].rotation
  for(const s of ['L','R'])arms[name+s].offset.setScalar(0)
  layout()
 }
 $('save').onclick=()=>{
  const data=parts.map(n=>{
   const o=players[n].root
   return [o.position.x,o.position.z,o.rotation.y,...arms[n+'L'].offset,...arms[n+'R'].offset]
  })
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download='Dayglow-pose.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 $('restore').onclick=()=>$('json').click()
 $('json').onchange=async()=>{
  try{
   const data=JSON.parse(await $('json').files[0].text())
   if(!Array.isArray(data)||data.length!==4||!data.every(r=>Array.isArray(r)&&r.length===9&&r.every((x,i)=>Number.isFinite(x)&&Math.abs(x)<=[670,640,3.15,32,32,32,32,32,32][i])))throw Error()
   parts.forEach((n,i)=>{
    const row=data[i],root=players[n].root
    root.position.set(row[0],0,row[1]);root.rotation.y=row[2]
    arms[n+'L'].offset.fromArray(row,3);arms[n+'R'].offset.fromArray(row,6)
   });layout()
  }catch{alert('Choose a Dayglow pose JSON file.')}
  $('json').value=''
 }
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!mix.hidden){setOpen(false,true);return}
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,select'))return
  if(e.key.toLowerCase()==='h'){if(!mix.hidden)setOpen(false);desk.hidden=!desk.hidden;transport.deck.hidden=transport.demo||desk.hidden;wake()}
  if(e.code==='Space'&&(!e.target.matches('button')||!e.target.matches(':focus-visible'))){e.preventDefault();$('play').click()}
  if(/^[0-4]$/.test(e.key))camera(e.key==='0'?-1:+e.key)
  if(e.key.toLowerCase()==='w')camera(0)
 })
 camera(params.has('shot')?Math.min(4,Math.max(0,parseInt(params.get('shot'))||0)):transport.demo?0:-1)
 return ()=>{transport.update();if(!mix.hidden&&!$('stagePanel').hidden)$('reach').textContent=Object.values(arms).some(a=>a.error>.1)?'An arm is beyond its reach. Reduce the wrist offset.':''}
}
