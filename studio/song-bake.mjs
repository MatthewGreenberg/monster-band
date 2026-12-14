// Bake transforms from the same absolute-time sampler as the interactive player.
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeDynamics} from '../src/coat-motion.js'
import {performanceRig} from '../src/performance.js'
import {duration,tempo,sections} from '../src/song.js'
import score from '../src/score.js'
const buf=fs.readFileSync('public/band.glb')
const {scene}=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')
const get=name=>scene.getObjectByName(name.replace('.001','001'))
const rig=performanceRig(get),field=makeDynamics()
const fps=30,count=Math.ceil(fps*duration),names=Object.keys(JSON.parse(fs.readFileSync('studio/take.json'))),objects=names.map(get)
const samples=Array.from({length:count},(_,i)=>i/30)
for(const track of [...score.keys,...score.sticks,score.bass])for(const [t] of track)if(Math.abs(t*30-Math.round(t*30))>.03)samples.push(t)
const times=[...new Set(samples)].sort((a,b)=>a-b)
const width=1+10*names.length+field.vectors.length*3
const data=new Float32Array(width*times.length)
let k=0
for(const t of times){
 const pose=rig.at(t)
 data[k++]=1+t*fps
 for(const obj of objects){
  const {position:p,quaternion:q,scale:s}=obj
  data.set([p.x,-p.z,p.y,q.w,q.x,-q.z,q.y,s.x,s.z,s.y],k);k+=10
 }
 field.update(pose.beat,1,tempo,1,t)
 for(const v of field.vectors){data[k++]=v.x;data[k++]=v.y;data[k++]=v.z}
}
const header=Buffer.from(JSON.stringify({fps,count,width,names,sections})+'\n')
fs.writeFileSync('studio/performance.bin.gz',gzipSync(Buffer.concat([header,Buffer.from(data.buffer)]),{level:2}))
console.log({count,samples:times.length,channels:names.length})
