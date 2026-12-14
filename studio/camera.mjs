// One editable camera track using the same marks as the interactive cut.
import {OrthographicCamera,Euler} from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
import {duration} from '../src/song.js'
import {compose,cuts} from '../src/director.js'
const buf=fs.readFileSync('public/band.glb')
const {scene}=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')
const get=name=>scene.getObjectByName(name)
const cam=new OrthographicCamera(-512,512,512,-512,2,9200)
const angle=new Euler(),fps=30
const marks=Array.from({length:Math.ceil(duration*fps)},(_,i)=>{
 const cut=compose(cam,get,i/fps,-1,0,0,fps)
 const p=cam.position
 angle.setFromQuaternion(cam.quaternion,'YXZ')
 return [p.x,-p.z,p.y,Math.PI*.5+angle.x,angle.y,1024/cam.zoom,cut]
})
fs.writeFileSync('studio/camera.json',JSON.stringify(marks))
console.log(marks.length,'camera samples in',cuts.length,'shots')
