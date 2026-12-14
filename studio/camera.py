"""Animate the orthographic camera and preserve hard cuts at subframes."""
import bpy, os, json, numpy as np
S=bpy.context.scene
cam=S.camera
assert cam.name=='Sleeve' and cam.data.type=='ORTHO'
with open(os.path.join(here,'studio','camera.json')) as f:
 marks=np.asarray(json.load(f),dtype='f')
assert len(marks)==S.frame_end and np.isfinite(marks).all()
enum=bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items
hold=np.r_[np.diff(marks[:,6])!=0,False]
kind=np.where(hold,enum['CONSTANT'].value,enum['LINEAR'].value).astype(np.int32)
frames=np.arange(1,len(marks)+1)
cam.rotation_mode='XYZ'
for owner,label,channels in [
 (cam,'Moves',[('location',0),('location',1),('location',2),('rotation_euler',0),('rotation_euler',2)]),
 (cam.data,'Framing',[('ortho_scale',0)])]:
 owner.animation_data_clear()
 action=bpy.data.actions.new('Zoomba • Camera • '+label)
 owner.animation_data_create().action=action
 for j,(path,index) in enumerate(channels):
  curve=action.fcurve_ensure_for_datablock(owner,path,index=index)
  points=curve.keyframe_points
  points.add(len(marks))
  coords=np.column_stack((frames,marks[:,j if owner==cam else 5])).astype('f')
  points.foreach_set('co',coords.ravel())
  points.foreach_set('interpolation',kind)
  curve.update()
S.frame_set(S.frame_current)
bpy.context.view_layer.update()
print('Camera',int(hold.sum()+1),'shots',S.frame_current,cam.data.ortho_scale)
