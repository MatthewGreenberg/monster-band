"""Add the Zoomba Lala performance to a generated Dayglow scene."""
import bpy,json,gzip,os,numpy as np
S=bpy.context.scene
with gzip.open(os.path.join(here,'studio','performance.bin.gz'),'rb') as stream:
 meta=json.loads(stream.readline())
 data=np.frombuffer(stream.read(),dtype='<f4').reshape(-1,meta['width'])
frames=data[:,0]
fps=meta['fps']
linear=bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items['LINEAR'].value
def animate(obj):
 obj.animation_data_clear()
 ad=obj.animation_data_create()
 ad.action=bpy.data.actions.new('Zoomba • '+obj.name)
 return ad.action
def track(o,action,path,index,vec,tol=1e-6):
 # Preserve every frame and exact hit sample except constant holds.
 change=np.abs(np.diff(vec))>tol
 if not change.any():return
 mask=np.r_[True,change] | np.r_[change,True]
 coords=np.column_stack((frames[mask],vec[mask])).astype('f')
 curve=action.fcurve_ensure_for_datablock(o,path,index=index)
 pts=curve.keyframe_points;pts.add(len(coords))
 pts.foreach_set('co',coords.ravel())
 pts.foreach_set('interpolation',np.full(len(coords),linear,dtype=np.int32))
 curve.update()
names=meta['names']
assert np.isfinite(data).all()
assert all(n in S.objects for n in names)
S.frame_set(1)
for i,name in enumerate(names):
 o=S.objects[name];o.rotation_mode='QUATERNION'
 values=data[:,1+i*10:11+i*10]
 a=animate(o)
 for path,k,n in [('location',0,3),('rotation_quaternion',3,4),('scale',7,3)]:
  setattr(o,path,values[0,k:k+n])
  for j in range(n):track(o,a,path,j,values[:,k+j])
# Solve the song's spring field in the original editable shape-key basis.
with open(os.path.join(here,'studio','springs.json')) as f:
 basis=np.asarray(json.load(f),dtype='f').reshape(-1,4,10,4,3)
field=data[:,1+len(names)*10:].copy().reshape(-1,4,10,4,3)
for m in [field,basis]:m[:,:,:,1:]*=130
for j,name in enumerate(['Vox','Keys','Bass','Drums']):
 keys=S.objects[name+'Coat Tuft'].data.shape_keys
 a=animate(keys)
 u,s,v=np.linalg.svd(basis[:,j].reshape(len(basis),-1),full_matrices=False)
 for i,block in enumerate(list(keys.key_blocks)[1:]):
  coef=np.einsum('ij,j->i',field[:,j].reshape(len(data),-1),v[i])/(s[i]*np.max(np.abs(u[:,i])))
  block.slider_min=-2.5;block.slider_max=2.5
  track(keys,a,block.path_from_id('value'),0,np.clip(coef,-2.5,2.5))
S.render.fps=fps;S.render.fps_base=1;S.frame_start=1;S.frame_end=meta['count']
S.timeline_markers.clear()
for t,name in meta['sections']:S.timeline_markers.new(name,frame=1+round(t*fps))
ed=S.sequence_editor or S.sequence_editor_create()
for strip in list(ed.strips):
 if strip.name=='Zoomba Lala':ed.strips.remove(strip)
trackfile=os.path.join(here,'public','zoomba.mp3')
music=ed.strips.new_sound('Zoomba Lala',trackfile,1,1)
music.volume=.5
music.sound.pack()
S.sync_mode='AUDIO_SYNC'
S['Notes']='Zoomba Lala • 30 fps • Stereo track packed. Play from frame 1. Song markers on the timeline. IK wrists in DG 07. The browser adds real-time shading and string motion.'
S.frame_set(1)
bpy.context.view_layer.update()
print('Zoomba Lala',len(names),'tracks',music.frame_final_duration,'audio frames',music.sound.packed_file.size,'bytes')

