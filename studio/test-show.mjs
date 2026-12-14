import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cues,showAt,beamLevel} from '../src/show.js'
import {duration} from '../src/song.js'
const beams=t=>Array.from({length:6},(_,i)=>beamLevel(showAt(t).pairs,i))
const count=t=>2*beams(t).filter(x=>x>.5).length
const cueTimes=[1,15,32.5,35,36.96,38,40,119.2,120.5,121.7,122.9,126,130,166]
assert.deepEqual(cueTimes.map(count),[2,4,6,8,10,2,12,6,8,10,12,2,12,2])
for(let i=1;i<cues.length;i++)assert.ok(cues[i][0]>cues[i-1][0])
const quiet=showAt(126),peak=showAt(130)
assert.ok(peak.fog>quiet.fog*3&&peak.speed>quiet.speed*4)
let prev=showAt(0)
for(let i=1;i<=duration*60;i++){
 const current=showAt(i/60)
 assert.ok(current.dim>=0&&current.dim<=1&&Math.abs(current.dim-prev.dim)<.02)
 assert.ok(current.phase>prev.phase&&current.phase-prev.phase<.06)
 assert.ok(Math.abs(current.fog-prev.fog)<.055)
 assert.ok(current.pairs>=1&&current.pairs<=6)
 prev=current
}
const data=JSON.parse(gunzipSync(readFileSync('studio/stage.json.gz')))
const dim=t=>showAt(t).dim
for(const [start,mid,hit] of [[29.82,34.79,39.74],[79.16,84.38,89.34],[127.16,128.29,129.02]]){
 assert.ok(dim(start)<dim(mid)&&dim(mid)<dim(hit)&&dim(hit)>.94)
}
assert.ok(dim(126)<.6&&dim(0)===0&&dim(duration)<1e-6)
assert.ok(dim(139)>dim(40.5))
assert.equal(data.house.length,data.frames.length)
const rays=data.objects.filter(o=>o.role==='Beam')
assert.equal(rays.length,12)
for(const [i,[frame]] of data.frames.entries()){
 const t=(frame-1)/30,weights=beams(t)
 assert.ok(Math.abs(data.house[i]-dim(t))<.00001)
 for(const [j,ray] of rays.entries()){
  const opacity=ray.samples[i][10]
  if(!weights[j%6])assert.equal(opacity,0)
  if(weights[j%6]>.02)assert.ok(opacity>0)
 }
}
console.log('Beam pairs, motion, fog and',data.frames.length,'Blender stage samples verified')
