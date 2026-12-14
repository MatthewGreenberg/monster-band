import assert from 'node:assert/strict'
import {profile,frameBudget} from '../src/quality.js'

Object.assign(globalThis,{
 innerWidth:390,innerHeight:844,devicePixelRatio:3,
 document:{hidden:false},matchMedia:()=>({matches:true})
})
let time=0
Object.defineProperty(globalThis,'performance',{value:{now:()=>time},configurable:true})

function testRig(query=''){
 const params=new URLSearchParams(query)
 const quality=profile(params)
 const buffers=[]
 const renderer={setDrawingBufferSize:(w,h,scale)=>buffers.push([w,h,scale])}
 const geometry={index:{count:2100},userData:{stride:21},
  setDrawRange(start,count){assert.equal(start,0);assert.equal(count%21,0);this.count=count}}
 const budget=frameBudget(renderer,quality,[{children:[{geometry}]}],params)
 budget.resize()
 const run=(count,gap)=>{
  for(let i=0;i<count;i++){
   time+=gap
   budget.sample(time,gap,6)
  }
 }
 return {quality,buffers,geometry,run,resize:budget.resize}
}
const test=testRig()
assert.equal(test.quality.label,'compact')
const [w,h,ratio]=test.buffers[0]
assert(w*h*ratio**2<=690001)
test.run(100,1000/60)
test.run(1,86)
test.run(70,1000/60)
assert.equal(test.quality.level,0,'one hitch should not change resolution')
document.hidden=true
test.run(100,34)
document.hidden=false
test.run(1,1500)
assert.equal(test.quality.level,0,'ignore hidden frames')
test.run(50,29)
assert.equal(test.quality.level,1)
assert(test.geometry.count<2100)
assert(test.buffers.at(-1)[2]<ratio)
test.run(200,40)
assert.equal(test.quality.level,4,'bound the minimum resolution')
test.run(310,1000/60)
assert.equal(test.quality.level,4,'wait for sustained recovery')
test.run(600,1000/60)
assert.equal(test.quality.level,3)
test.run(2800,1000/60)
assert.equal(test.quality.level,0)
assert.equal(test.geometry.count,2100)
for(const query of ['clean&time=30','quality=full']){
 const capture=testRig(query)
 capture.run(200,50)
 assert.equal(capture.quality.label,'full')
 assert.equal(capture.quality.level,0)
 assert.equal(capture.geometry.count,2100)
}
const custom=testRig('density=.54&quality=low')
custom.run(150,35)
assert.equal(custom.quality.density,.54)
assert.equal(custom.geometry.count,undefined,'preserve explicit fur settings')
innerWidth=844;innerHeight=390
test.resize()
assert.deepEqual(test.buffers.at(-1),[844,390,ratio])
console.log('Frame budget, recovery, rotation and fixed render settings passed')
