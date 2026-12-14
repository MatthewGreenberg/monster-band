import {Vector3,Euler,Quaternion} from 'three/webgpu'
import {duration} from './song.js'
// Camera marks are in each player's rest space. Each cue is an absolute
// source time followed by the subject and two lens positions.
// A mark = zoom, world yaw, elevation, horizontal and vertical trim.
const aims={
 W:[null,0,175,199], V:['Vox',0,297,62], F:['Vox',0,383,83],
 K:['Keys',-10,194,76], P:['Keys',-32,166,147],
 B:['Bass',10,175,48], G:['Bass',18,143,92],
 D:['Drums',0,235,77], T:['Drums',0,176,128],
 L:['Vox',-160,255,-113], R:['Vox',151,256,-24]
}
// Use actual drum attacks from the score. Where the band drops out,
// keep the underlying pulse. Each move spans the whole phrase.
export const cuts=[
 [0,'W',[1,0,41.299],[1.08,-3,38,-9,4]],
 [4.46,'K',[2.57,9,44,-7,-6],[2.21,4,39,8,5]],
 [7.53,'V',[1.88,7,35,11,0],[2.12,3,32,7,16]],
 // Two-bar takes in the verses. Let the singer finish the rising phrase.
 [9.99,'D',[2.54,6,61,5,0],[2.75,1,58,0,8]],
 [12.47,'F',[2.56,-9,29,-12,-8],[3.02,2,26,4,4]],
 [17.44,'B',[2.39,-7,36,9,-3],[2.72,3,31,-5,5]],
 [22.39,'L',[1.31,4,42,-5,4],[1.48,-2,37,3,0]],
 [27.35,'V',[2.37,7,28,13,30],[1.84,-4,35,-4,-14]],
 [32.31,'W',[.96,4,45,2,-5],[1.06,-2,40,-5,4]],
 [34.79,'F',[2.77,7,31,10,0],[3.53,-3,25,-3,13]],
 // Chorus. Let the downbeat open out, then trade one-bar answers.
 [39.74,'W',[1.08,-3,37,-5,7],[.99,1,41]],
 [42.22,'V',[2.22,5,29,9,21],[2.45,-1,27,0,38]],
 [44.70,'D',[2.55,6,60,6,0],[2.76,2,57,0,8]],
 [47.18,'B',[2.51,2,36,-3,0],[2.69,-3,33,3,7]],
 [49.66,'R',[1.34,-4,35,0,0],[1.48,1,37,9,3]],
 [52.14,'K',[2.49,6,39,0,7],[2.24,10,42,-6,0]],
 [54.62,'W',[.97,-3,43],[1.07,1,39,0,5]],
 [57.10,'F',[3.03,-5,27,-6,7],[2.78,1,30,0,-4]],
 // Verse two, pre-chorus and vocal break
 [59.58,'B',[2.94,-6,36,9,-8],[2.37,2,31,0,4]],
 [64.54,'V',[2.13,8,32,13,3],[2.55,-2,27,-5,40]],
 [69.50,'K',[2.32,9,43,-4,-5],[2.61,3,37,3,11]],
 [74.46,'R',[1.51,3,34,8,7],[1.32,-4,39,0,-3]],
 [79.42,'W',[.98,4,42],[1.09,-3,37,-8,6]],
 [84.38,'F',[2.74,-8,31,-8,-4],[3.51,2,24,3,13]],
 [89.34,'W',[1.07,-3,38,-6,5],[.97,1,42]],
 [91.82,'L',[1.34,2,38,-2,6],[1.45,-2,41,-7,-4]],
 [94.30,'F',[2.77,6,28,8,1],[3.06,1,26,1,8]],
 [96.78,'B',[2.42,-4,37,4,-6],[2.68,2,33,-2,6]],
 // Beatbox, call and response. Two quick answers on the accents.
 [99.26,'D',[2.57,-6,62,-6,1],[2.82,0,58,1,10]],
 [101.74,'F',[3.23,5,26,7,7],[3.48,0,28,0,10]],
 [104.22,'T',[3.07,3,69,3,8],[3.16,1,71,0,6]],
 [105.46,'F',[3.45,-4,25,-8,9],[3.55,-2,24,-4,12]],
 [106.70,'D',[2.77,4,58,4,8],[2.48,-1,61,0,-3]],
 [109.18,'P',[3.22,9,54,-12,-1],[3.13,5,50,4,5]],
 [111.66,'V',[2.32,-5,30,-8,22],[2.05,3,34,5,0]],
 // Sustained note. Pull back from the strings over the whole solo.
 [116.62,'F',[2.45,-8,33,-12,-25],[3.54,5,24,6,16]],
 [124.06,'B',[3.21,-3,38,-4,-31],[2.38,3,33,0,4]],
 // Final chorus. Reserve half-bar cuts for the last big instrumental hits.
 [129.02,'W',[1.08,3,37,0,6],[.96,-1,41]],
 [131.50,'D',[2.61,-3,60,-5,1],[2.82,2,56,0,12]],
 [133.98,'V',[2.32,5,28,6,23],[2.57,0,30,0,44]],
 [136.46,'K',[2.53,7,37,-3,10],[2.25,4,42,4,-6]],
 [138.94,'W',[.98,-2,44],[1.09,2,39,0,7]],
 [141.42,'G',[3.21,3,37,-5,0],[3.33,1,36,-6,2]],
 [142.66,'T',[3.09,-2,68,-4,9],[3.17,0,70,0,5]],
 [143.90,'L',[1.36,-2,42,-8,-4],[1.46,2,38,2,2]],
 [146.38,'F',[3.17,-5,26,-6,9],[2.87,0,30,0,-4]],
 // The last voices and coda settle back into longer shots.
 [148.86,'W',[1.08,3,37,0,4],[.97,-3,43]],
 [153.82,'R',[1.33,3,38,-2,0],[1.49,-3,35,9,5]],
 [158.78,'V',[1.96,-6,34,-10,0],[2.59,3,28,6,48]],
 [163.74,'W',[1.09,-3,37,-6,5],[1,0,41.299]]
]
const pinned=[
 ['W',[1,0,41.299]],['V',[1.66,0,34,0,-35]],['K',[2,32,34,0,-10]],
 ['B',[2.14,-27,34,0,0]],['D',[2,-6,34,0,-32]]
]
const deg=Math.PI/180
const aim=new Vector3(),offset=new Vector3(),euler=new Euler(),orient=new Quaternion()
export function compose(cam,get,time,mode=-1,panX=0,panY=0,captureFps=0){
 // For fixed-rate exports pick the frame nearest the attack. The live
 // player samples the audio clock directly, including during scrubbing.
 const edgeTime=time+(captureFps>0?.5/captureFps:0)
 const i=mode<0?Math.max(0,cuts.findLastIndex(r=>r[0]<=edgeTime)):0
 const [start,key,a,b]=mode<0?cuts[i]:[0,...pinned[mode],pinned[mode][1]]
 const span=mode<0?(cuts[i+1]?.[0]??duration)-start:1
 const f=mode<0?Math.max(0,Math.min(1,(time-start)/span)):0
 // Ease through a short acceleration and deceleration, with steady speed
 // between them. The velocity and acceleration vanish at both ends.
 const ramp=.24, edge=Math.min(f,1-f)
 const t=edge/ramp
 const distance=edge<ramp?ramp*t*t*t*(1-.5*t):edge-ramp*.5
 const progress=distance/(1-ramp)
 const u=f<.5?progress:1-progress
 const blend=k=>(a[k]??0)*(1-u)+(b[k]??0)*u
 const [name,x,y,z]=aims[key]
 aim.set(x,y,z)
 let yaw=blend(1)
 // Clear the foreground vocalist on the keyboard inserts.
 if(mode<0&&(key==='K'||key==='P'))yaw-=10
 if(name){
  const root=get(name)
  aim.applyQuaternion(root.quaternion).add(root.position)
  yaw+=root.rotation.y/deg-({Vox:0,Keys:32,Bass:-27,Drums:-6})[name]
 }
 const wide=key==='W',amount=wide?.55:1
 const pitch=blend(2)+panY*3.5*amount
 yaw+=panX*4.3*amount
 const magnification=k=>wide&&k>1?1+(k-1)*.44:k
 const zoom=(wide?.895:1)*magnification(a[0])*(magnification(b[0])/magnification(a[0]))**u
 orient.setFromEuler(euler.set(-pitch*deg,yaw*deg,0,'YXZ'))
 offset.set(blend(3)+panX*amount*35/zoom,blend(4)+(wide?28:0)+panY*amount*31/zoom,3000)
 cam.position.copy(aim).add(offset.applyQuaternion(orient))
 cam.quaternion.copy(orient)
 cam.zoom=zoom
 cam.updateProjectionMatrix()
 cam.updateMatrixWorld(true)
 return mode<0?i:-1-mode
}
