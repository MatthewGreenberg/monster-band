import assert from 'node:assert/strict'
import fs from 'node:fs'
import {OrthographicCamera} from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {compose,cuts} from '../src/director.js'
import {duration} from '../src/song.js'
import score from '../src/score.js'

const {scene}=await new GLTFLoader().parseAsync(fs.readFileSync('public/band.glb').buffer,'')
const get=n=>scene.getObjectByName(n)
const cam=new OrthographicCamera(-512,512,512,-512,2,9200)
const fps=30
const frames=JSON.parse(fs.readFileSync('studio/camera.json'))
const attacks=score.sticks.concat(score.keys).flat().map(row=>row[0])
assert.equal(frames.length,Math.ceil(duration*fps))
assert.equal(cuts[0][0],0)
for(let i=0;i<cuts.length;i++){
 const start=cuts[i][0],end=cuts[i+1]?.[0]??duration
 assert.ok(end>start)
 assert.equal(compose(cam,get,start),i)
 assert.equal(compose(cam,get,end-.00001),i)
 if(i){
  const nearest=Math.min(...attacks.map(t=>Math.abs(start-t)))
  // The coda is unaccompanied. Its last vocal pickup is at 163.74.
  assert.ok(nearest<.02||Math.abs(start-163.74)<.01,'Check attack at '+start)
  const frame=frames.findIndex(m=>m[6]===i)
  assert.ok(Math.abs(frame/fps-start)<=.5/fps+1e-8,'Late cut at '+start)
 }
 // The angular velocity and zoom speed should settle at each edit.
 for(const [t,dt] of [[start,.001],[end-.00001,-.001]]){
  compose(cam,get,t)
  const rotation=cam.quaternion.clone(),zoom=cam.zoom
  compose(cam,get,t+dt)
  assert.ok(rotation.angleTo(cam.quaternion)<1e-6&&Math.abs(zoom-cam.zoom)<1e-6)
 }
}
for(const [i,m] of frames.entries()){
 assert.equal(compose(cam,get,i/fps,-1,0,0,fps),m[6])
 const p=cam.position
 const dist=Math.hypot(p.x-m[0],-p.z-m[1],p.y-m[2],1024/cam.zoom-m[5])
 assert.ok(dist<.001,'Rebake the camera at frame '+(i+1))
}
console.log(cuts.length,'shots and',frames.length,'camera samples verified')
