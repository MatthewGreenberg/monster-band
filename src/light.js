import {dusk,fill,fadeLights,globeEmission,globeSpill} from './house.js'
import {scatter} from './laser-light.js'
import * as T from 'three/webgpu'
import { pass, screenUV, screenCoordinate, mix, vec3, vec4, float, smoothstep, color, uniform, positionWorld, texture, sin, shadow, length, normalWorld, vec2, uv, screenSize, positionLocal, normalView, abs } from 'three/tsl'
import { ao as ambientOcclusion } from 'three/addons/tsl/display/GTAONode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'

export const clock=uniform(0),dust=uniform(2.8),grain=uniform(.2)
// Broad sky, horizon and peach floor reflections in the rolled hardware.
export function polishedHardware(){
 const material=new T.MeshBasicNodeMaterial()
 const n=normalView
 const refl=n.mul(n.z.mul(2)).sub(vec3(0,0,1))
 const h=refl.y.mul(.77).add(refl.z.mul(.64))
 const base=mix(color(0x64372e),color(0x434268),smoothstep(-.1,.12,h))
 const horizon=abs(h.add(.16))
 const hot=smoothstep(.79,.96,refl.x.negate()).pow(2)
 const cool=smoothstep(.82,.97,refl.x)
 const pink=smoothstep(.015,.2,horizon).oneMinus()
 material.colorNode=base.mul(.7).add(vec3(.91,.33,.22).mul(pink))
    .add(vec3(1.46,1.28,1.23).mul(hot)).add(vec3(.46,.58,.85).mul(cool))
    .add(vec3(.38,.42,.55).mul(smoothstep(.18,.96,h)))
 material.colorNode=material.colorNode.mul(fill)
 material.emissiveNode=scatter.mul(.36)
 return material
}
export function lacquer(o){
 const mat=new T.MeshBasicNodeMaterial()
 const n=normalWorld
 const light=n.dot(vec3(-.69,.69,-.23))
 const warm=smoothstep(-.32,.52,light)
 const sky=smoothstep(-.7,.6,n.y)
 const ball=o.name.startsWith('Gumball'), pupil=o.material.name==='DG_Pupil'
 if(ball){
  mat.emissiveNode=globeEmission(o)
  const hot=color([0xffaed5,0xffdc83,0xffdcf3][Number(o.name.at(-1))])
  mat.colorNode=mix(mix(color(0xfe865e),color(0x49628a),smoothstep(-.63,.04,n.y)),hot,warm)
 }else if(o.material.name==='DG_Velvet'){
  mat.vertexColors=true
  const softBox=smoothstep(-.52,.96,normalView.dot(vec3(-.45,.73,.51))).pow(3)
  const ink=mix(color(0x090911),color(0x302e38),softBox)
  mat.colorNode=ink.add(vec3(.015,.013,.022).mul(abs(normalView.z).oneMinus().pow(3)))
 }else if(pupil){
  const gloss=mix(color(0x0e1b08),color(0x1a3211),sky.mul(.48).add(warm.mul(.37)))
  const spec=length(normalView.xy.sub(vec2(-.11,.145)))
  mat.colorNode=o.name.includes('Iris')?gloss.add(vec3(.71,.81,1).mul(smoothstep(.007,.062,spec).oneMinus().mul(.81).add(smoothstep(0,.145,spec).oneMinus().mul(.062)))):gloss
 }
 else if(o.name.startsWith('HoneyHorn')){
  const height=smoothstep(10,87,positionLocal.y)
  const honey=mix(color(0xa34f43),color(0xe6a16f),height)
  const cream=mix(color(0xffc197),color(0xffefcd),height)
  const soft=smoothstep(-.51,.58,light.add(height.mul(.2)))
  mat.colorNode=mix(honey,cream,soft).mul(mix(.7,1.1,height)).add(normalView.z.oneMinus().clamp(0,1).pow(3).mul(.09))
 }else{
  const vox=o.parent.name.startsWith('Vox')
  const ceramic=mix(mix(color(0xe0999d),color(0x44649a),sky),color(0xdce1ff),smoothstep(-.27,.83,light))
  mat.colorNode=vox?ceramic.mul(vec3(.48,.62,.82)).mul(smoothstep(-.1,.8,n.y).mul(-.41).add(1)):ceramic
 }
 if(ball)mat.colorNode=mat.colorNode.mul(fill.mul(fill))
 else if(!pupil)mat.colorNode=mat.colorNode.mul(mix(fill,vec3(1),o.material.name==='DG_Cloud'?.54:.04))
 o.material=mat
}
export function light(scene,renderer,cam,stage,quality){
 const sun=new T.DirectionalLight(0xffd4ac,4.15)
 sun.position.set(-1520,1530,-1140)
 sun.castShadow=true
 // Share one shadow pass across the floor, fibers and standard materials.
 sun.shadow.shadowNode=shadow(sun)
 Object.assign(sun.shadow.camera,{left:-1024,right:1024,bottom:-1024,top:1024,near:10,far:4400})
 sun.shadow.mapSize.setScalar(quality.shadow)
 sun.shadow.radius=14*quality.shadow/3072;sun.shadow.bias=-.00038;sun.shadow.normalBias=1.2
 const skyLight=new T.HemisphereLight(0x759de4,0xff9141,.73)
 scene.add(sun,skyLight)
 const edge=new T.DirectionalLight(0xff99dc,.60);edge.position.set(-1,.35,.1);scene.add(edge)
 const pixels=new Float32Array(256*128*4)
 for(let y=0;y<128;y++)for(let x=0;x<256;x++){
  const z=Math.sin((y/128-.5)*Math.PI),a=x/128*Math.PI
  const w=.042+.22*Math.max(0,z)+1.15*Math.exp(-((z+.21)**2)*18)+
    (z>.11&&z<.8&&Math.sin(a*4)>.76?4.9:0)+(z>.51&&Math.cos(a*3)>.92?5.2:0)
  pixels.set([w*(z>0?.97:1.55),w*(z>0?.95:.52),w*(z>0?1.27:.3),1],4*(y*256+x))
 }
 const env=new T.DataTexture(pixels,256,128,T.RGBAFormat,T.FloatType)
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
 scene.environment=env;scene.environmentIntensity=.34
 const buf=new Uint8Array(1024*1024*4)
 let seed=2449
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<buf.length;i+=4){
  buf[i]=rand()*255;buf[i+1]=rand()<.014?rand()*255:0;buf[i+2]=rand()*255;buf[i+3]=255
 }
 const noise=new T.DataTexture(buf,1024,1024)
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const p=positionWorld.xz, far=smoothstep(-673,-146,p.y).oneMinus()
 const film=texture(noise,p.div(1050))
 const big=texture(noise,p.div(2440))
 const horizon=mix(color(0x236697),mix(color(0x87a677),color(0xf0bc68),smoothstep(-815,-457,p.y)),smoothstep(-278,480,p.x.add(p.y.mul(-.13))))
 const sand=mix(color(0xff714b),color(0xee653c),smoothstep(-420,450,p.x))
 const tint=mix(sand,horizon,far)
 // Pull the warm floor toward plum faster than the players. Leave a
 // little starlight in the distance even at the deepest cue.
 const night=mix(vec3(.027,.009,.046),mix(vec3(.006,.023,.065),vec3(.035,.014,.064),smoothstep(-410,510,p.x)),far)
 const fade=dusk.oneMinus().pow(1.65)
 const grainy=mix(night,tint,fade).mul(film.r.sub(.5).mul(.25).add(big.r.sub(.5).mul(.09)).add(1))
 const glints=film.g.mul(.63).add(big.g.pow(2).mul(1.27)).mul(sin(clock.mul(Math.PI*.5).add(big.b.mul(6))).mul(.33).add(.88))
 const lit=grainy.add(glints.mul(dust).mul(fade.mul(.87).add(.13)).mul(far.mul(1.52).add(.6)))
 let ao=float(1),contacts=[]
 for(const [x,y,w,h] of [[-72,435,133,91],[243,330,134,86],[78,-8,178,120],[-389,117,121,86],[-72,548,59,59],[-487,-260,84,84],[451,-182,84,84],[-413,-403,51,51],[-322,-562,71,60],[346,-562,71,60]]){
  const offset=uniform(new T.Vector2(x,y))
  contacts.push(offset)
  const dist=length(p.sub(offset).div(vec2(w,h)))
  ao=ao.mul(smoothstep(.24,1.14,dist).mul(.82).add(.18))
 }
 const floor=new T.MeshBasicNodeMaterial()
 floor.emissiveNode=scatter.mul(.115).add(globeSpill)
 floor.colorNode=mix(mix(vec3(.004,.003,.012),vec3(.022,.027,.008),fade).add(film.r.sub(.5).mul(.024).mul(fade)),lit,sun.shadow.shadowNode.r).mul(ao)
 stage.material=floor;stage.castShadow=false;stage.receiveShadow=true
 const pipe=new T.RenderPipeline(renderer)
 const frame=pass(scene,cam)
 const base=frame.getTextureNode('output')
 const shade=ambientOcclusion(frame.getTextureNode('depth'),null,cam)
 shade.radius.value=26
 shade.thickness.value=48
 shade.samples.value=12
 shade.resolutionScale=.73
 const occlusion=shade.getTextureNode()
 const glow=bloom(base,.8,.71,.88)
 if(quality.small)glow.setResolutionScale(.34)
 const tex=uv(),px=vec2(.8).div(screenSize)
 const diag=vec2(px.x,px.y.negate())
 const diffusion=base.sample(tex.add(px)).rgb.add(base.sample(tex.sub(px)).rgb).add(base.sample(tex.add(diag)).rgb).add(base.sample(tex.sub(diag)).rgb).mul(.25)
 const lens=mix(base.rgb,diffusion,.48)
 const d=vec2(1.5).div(screenSize)
 const visibility=quality.small?float(1):occlusion.sample(tex.add(d)).r.add(occlusion.sample(tex.sub(d)).r).add(occlusion.r.mul(2)).mul(.25)
 const hdr=lens.mul(mix(vec3(.41,.43,.47),vec3(1),visibility)).add(glow.rgb)
 const rolled=hdr.div(hdr.mul(.35).add(.93))
 const noisePx=texture(noise,screenCoordinate.xy.div(1024)).r.sub(.5)
 const vignette=screenUV.sub(.5).length().pow(2).mul(.16).oneMinus()
 pipe.outputNode=vec4(rolled.mul(vignette).add(noisePx.mul(grain).mul(rolled.sqrt().add(.08))).add(vec3(.004,.004,.0015)),1)
 return {pipe,glow,sun,contacts,dim:fadeLights(scene,sun,skyLight,edge)}
}

