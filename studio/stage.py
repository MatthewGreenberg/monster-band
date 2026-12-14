"""Editable preview of the rear scanners, laser beams and low rolling fog."""
import bpy, os, gzip, json, base64, numpy as np, tempfile
s=bpy.context.scene
D=bpy.data
with gzip.open(os.path.join(here,'studio','stage.json.gz'),'rt') as f:
 stage=json.load(f)
C=D.collections.get('DG 09 • Stage') or D.collections.new('DG 09 • Stage')
if C.name not in s.collection.children:s.collection.children.link(C)
for o in list(C.objects):
 if o.get('concert'):D.objects.remove(o,do_unlink=True)
images={}
for key,value in stage['textures'].items():
 with tempfile.NamedTemporaryFile(suffix='.png') as file:
  file.write(base64.b64decode(value));file.flush()
  im=D.images.load(file.name);im.pack();im.name='Dayglow • '+key[:6]
  images[key]=im
times,cuts=np.array(stage['frames']).T
enum=bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items
kind=np.where(np.r_[np.diff(cuts)!=0,False],enum['CONSTANT'].value,enum['LINEAR'].value).astype('i')
def key(owner,path,i,data):
 a=owner.animation_data_create()
 if not a.action:a.action=D.actions.new('Stage • '+owner.name)
 curve=a.action.fcurve_ensure_for_datablock(owner,path,index=i)
 p=curve.keyframe_points
 if len(p):p.clear()
 p.add(len(times))
 p.foreach_set('co',np.column_stack((times,data)).astype('f').ravel())
 p.foreach_set('interpolation',kind)
 curve.update()
# Reduce the stage wash independently of the scanner lights. Fade the
# peach floor to plum and keep some cool front fill on the faces.
depth=np.array(stage['house'])
sun=s.objects['Honey'].data
key(sun,'energy',0,3.4*(1.-.80*depth))
for j,tint in enumerate([.74,.81,1.]):key(sun,'color',j,1.+depth*(tint-1.))
floor=s.objects['Terrazzo'].active_material.node_tree
sand=next(n for n in floor.nodes if n.type=='MIX_RGB').inputs[1]
fade=(1.-depth)**1.65
for j,(day,night) in enumerate(zip([.82,.15,.058],[.088,.031,.155])):
 key(floor,sand.path_from_id('default_value'),j,night+fade*(day-night))
# Give just the spheres their own emitting material. Their original dyes
# are shared by many small pieces of the band and instruments.
night=np.clip((depth-.30)/.67,0,1)
night=night*night*(3-2*night)
for i,rgb in enumerate([(1.,.086,.35),(1.,.45,.085),(.54,.19,1.)]):
 globe=s.objects['Gumball'+str(i)]
 if not globe.active_material.get('stage_globe'):
  globe.active_material=globe.active_material.copy()
  globe.active_material.name='DG Globe '+str(i+1)
  globe.active_material['stage_globe']=True
 nt=globe.active_material.node_tree
 bsdf=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
 bsdf.inputs['Emission Color'].default_value=(*rgb,1.)
 key(nt,bsdf.inputs['Emission Strength'].path_from_id('default_value'),0,1.6*night)
 point_type=next(e.identifier for e in bpy.types.Light.bl_rna.properties['type'].enum_items if e.identifier=='POINT')
 lamp=D.lights.new('Globe glow',type=point_type)
 lamp.color=rgb
 lamp.use_shadow=False
 radius=globe.dimensions.x/2
 lamp.shadow_soft_size=radius
 lamp.use_custom_distance=True
 lamp.cutoff_distance=radius*3.7
 obj=D.objects.new('Globe glow',lamp)
 C.objects.link(obj)
 obj['dg']=obj['concert']=True
 obj.parent=globe
 obj.hide_set(True)
 key(lamp,'energy',0,night*radius**2*32.)
def light_beam(a,color):
 # The browser evaluates continuous falloff along each beam. In Blender,
 # soft samples along local Z follow the same moving, trimmed segment.
 w,x,y,z=a[:,3:7].T
 axis=np.column_stack((2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)))
 rgb=np.asarray(color)
 point_type=next(e.identifier for e in bpy.types.Light.bl_rna.properties['type'].enum_items if e.identifier=='POINT')
 for u,gain in [(.22,.55),(.45,.85),(.68,1.),(.89,.85)]:
  lamp=D.lights.new('Laser spill',type=point_type)
  lamp.color=rgb/rgb.max()
  lamp.use_shadow=False
  lamp.shadow_soft_size=49.
  lamp.use_custom_distance=True
  lamp.cutoff_distance=198.
  obj=D.objects.new('Laser spill',lamp)
  C.objects.link(obj)
  obj['dg']=obj['concert']=True
  obj.hide_set(True)
  pos=a[:,:3]+axis*((u-.5)*a[:,9:10])
  obj.location=pos[0]
  for k in range(3):key(obj,'location',k,pos[:,k])
  # Reduce the intensity if a musician intercepts a shaft close to its source.
  energy=84000*gain*rgb.max()*a[:,10]*np.minimum(1.,a[:,9]/900.)
  lamp.energy=energy[0]
  key(lamp,'energy',0,energy)
for d in stage['objects']:
 role=d['role'];name='Stage '+role
 m=D.meshes.new(name)
 xyz=np.array(d['xyz']).reshape(-1,3)
 m.from_pydata([(x,-z,y) for x,y,z in xyz],[],np.array(d['idx']).reshape(-1,3).tolist());m.update()
 if 'uv' in d:
  uv=m.uv_layers.new()
  uv.data.foreach_set('uv',np.asarray(d['uv'],dtype='f').reshape(-1,2)[d['idx']].ravel())
 o=D.objects.new(name,m);C.objects.link(o);o['dg']=o['concert']=True
 mat=D.materials.new(name);m.materials.append(mat)
 mat.diffuse_color=(*d['color'],1)
 mat.use_nodes=True
 nt=mat.node_tree
 shader=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
 shader.inputs['Base Color'].default_value=mat.diffuse_color
 shader.inputs['Roughness'].default_value=.34
 if 'tex' in d:
  im=nt.nodes.new('ShaderNodeTexImage');im.image=images[d['tex']];im.location=(-880,30)
  mult=nt.nodes.new('ShaderNodeMath');mult.operation='MULTIPLY';mult.location=(-540,-200)
  mult.inputs[1].default_value=1.
  nt.links.new(im.outputs['Alpha'],mult.inputs[0]);nt.links.new(mult.outputs[0],shader.inputs['Alpha'])
  shader.inputs['Emission Color'].default_value=mat.diffuse_color
  shader.inputs['Emission Strength'].default_value=.55 if role=='Mist' else 2.
  if role=='Mist':
   key(nt,shader.inputs['Emission Strength'].path_from_id('default_value'),0,.55*(1.-.92*depth))
  # Avoid solid rectangles in modeling view. Cards remain in the render.
  o.hide_set(True)
  o.visible_shadow=False
  a=np.asarray(d['samples'],dtype='f')
  if role=='Beam':light_beam(a,d['color'])
  o.rotation_mode='QUATERNION'
  for path,k,size in [('location',0,3),('rotation_quaternion',3,4),('scale',7,3)]:
   setattr(o,path,a[0,k:k+size])
   for j in range(size):
    if np.ptp(a[:,k+j])>1e-6:key(o,path,j,a[:,k+j])
  key(nt,mult.inputs[1].path_from_id('default_value'),0,a[:,10])
s.frame_set(s.frame_current)
print('Concert stage',len(C.objects),'objects',len(times),'samples')
