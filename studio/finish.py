"""Blender-only inspection groom and editable 8-beat animation. Run by build.py after export."""
from bisect import bisect_left
exec(compile(open(os.path.join(here,'studio','kit.py')).read(),'kit.py','exec'),{})
exec(compile(open(os.path.join(here,'studio','flex.py')).read(),'flex.py','exec'))
section('DG 08 • Fibers')
rnd=random.Random(428)
def rand():return rnd.random()
def fiber(o):
 mesh=o.data;mesh.calc_loop_triangles()
 tris=list(mesh.loop_triangles);areas=[];total=0
 for tri in tris:
  total+=tri.area;areas.append(total)
 long=o['pile']>20
 points=[];faces=[];normals=[];bind={};count=int(total*(.28 if long else .22))
 for j in range(count):
  tri=tris[min(len(tris)-1,bisect_left(areas,rand()*total))]
  A,B,E=(mesh.vertices[i] for i in tri.vertices)
  x=sqrt(rand());y=x*rand()
  p=A.co*(1-x)+B.co*(x-y)+E.co*y
  n=(A.normal*(1-x)+B.normal*(x-y)+E.normal*y).normalized()
  size=11 if long else 5
  cell=tuple(round(t/size) for t in p)
  guide=V(cell)*size-p
  guide-=n*guide.dot(n)
  angle=sin(.73*cell[0]+cell[1]*2.45-cell[2]*1.34)
  L=o['pile']*(.75+.35*rand()+.16*angle)
  if long and p.y<0 and (p.x/54)**2+((p.z-145)/43)**2<1:L*=.54
  crown=max(0,min(1,(p.z-95)/92)) if long else 0
  strand=n*(.29+.58*crown if long else .92)+V([rand()-.5 for _ in range(3)])*(.19 if long else .91)
  strand+=guide*(.65/max(1,L))
  if long:
   strand+=V((angle*.095+.52*math.tanh(p.x/16)*crown,.38*math.tanh(p.y/14)*crown,-.69*(1-crown)))
   L*=1.09-.25*max(0,min(1,(-p.z-108)/62))
  w=V([rand()-.5 for _ in range(3)]).normalized()*(.45+.87*rand())
  if w.cross(strand*L-V((0,0,L*(.28 if long else .24)))).dot(n)<0:w.negate()
  b=len(points)
  normals.extend([n.copy()]*(5 if long else 3))
  if o.vertex_groups:
   for weight in A.groups:bind.setdefault((weight.group,weight.weight),[]).extend([b,b+1,b+2])
  points.extend((p-w,p+w))
  if long:
   q=p+strand*L*.51-V((2.7*angle,-1.4*angle,L*.13))
   points.extend((q-w*.57,q+w*.57,p+strand*L-V((0,0,L*.48))))
   faces.extend([(b,b+1,b+3,b+2),(b+2,b+3,b+4)])
  else:
   points.append(p+strand*L-V((0,0,L*.24)));faces.append((b,b+1,b+2))
 cloth=geo(o.name+' Tuft',o,points,faces,o.data.materials[0],smooth=True)
 cloth.data.normals_split_custom_set_from_vertices(normals)
 if bind:
  for vg in o.vertex_groups:cloth.vertex_groups.new(name=vg.name)
  for (idx,value),indices in bind.items():cloth.vertex_groups[idx].add(indices,value,'REPLACE')
  cloth.modifiers.new('Bind','ARMATURE').object=o.parent
 cloth['inspectionGroom']=True
 if o.name.endswith('Coat'):
  flex_coat(cloth,['VoxCoat','KeysCoat','BassCoat','DrumsCoat'].index(o.name))
 return count
print('Inspection strands',sum(fiber(o) for o in list(S.objects) if o.get('pile')))
# Stage dye in world coordinates
floor=S.objects['Terrazzo'].active_material
nt=floor.node_tree
bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
for node in list(nt.nodes):
 if node.label=='Dayglow':nt.nodes.remove(node)
def node(t,x,y):
 a=nt.nodes.new(t);a.label='Dayglow';a.location=(x,y);return a
link=nt.links.new
src=node('ShaderNodeNewGeometry',-1160,0);split=node('ShaderNodeSeparateXYZ',-960,0);link(src.outputs[0],split.inputs[0])
def ramp(i,lo,hi,c1,c2,y):
 mapping=node('ShaderNodeMapRange',-740,y);mapping.inputs[1].default_value=lo;mapping.inputs[2].default_value=hi;link(split.outputs[i],mapping.inputs[0])
 r=node('ShaderNodeValToRGB',-520,y);link(mapping.outputs[0],r.inputs[0])
 for el,c in zip(r.color_ramp.elements,[c1,c2]):el.color=(*c,1)
 return r.outputs[0]
far=ramp(0,-190,416,(.04,.18,.37),(.81,.54,.14),260)
mask=ramp(1,110,723,(0,0,0),(1,1,1),-70)
mix=node('ShaderNodeMixRGB',-225,226);link(mask,mix.inputs[0]);mix.inputs[1].default_value=(.82,.15,.058,1);link(far,mix.inputs[2]);link(mix.outputs[0],bs.inputs[0])
S.render.fps=27;S.frame_start=1;S.frame_end=120
S.timeline_markers.clear()
for i in range(8):S.timeline_markers.new('Beat '+str(i+1),frame=1+i*15)
# JS and Blender use the same two-bar performance. Convert half-frames to
# keyframes so eighth-note impacts stay on the beat even at 27 fps.
import json
from mathutils import Quaternion
with open(os.path.join(here,'studio','take.json')) as stream:take=json.load(stream)
for name,rows in take.items():
 o=S.objects[name];o.rotation_mode='QUATERNION'
 channels=[(prop,i,j) for prop,i,j in [('location',0,3),('rotation_quaternion',3,7),('scale',7,10)] if any(x[i:j]!=rows[0][i:j] for x in rows[1:])]
 for idx,row in enumerate(rows):
  if not idx:o.location=row[:3];o.rotation_quaternion=row[3:7];o.scale=row[7:]
  for prop,i,j in channels:
   setattr(o,prop,row[i:j])
   o.keyframe_insert(data_path=prop,frame=1+idx*.5)
# Fold shading stays attached to the moving rim.
lt=velvet.node_tree
for old in list(lt.nodes):
 if old.label=='Eyelid seam':lt.nodes.remove(old)
edge=lt.nodes.new('ShaderNodeVertexColor')
edge.layer_name='Fold';edge.label='Eyelid seam';edge.location=(-650,250)
tint=lt.nodes.new('ShaderNodeMixRGB');tint.label='Eyelid seam';tint.location=(-410,260)
tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1
tint.inputs[1].default_value=(.012,.011,.019,1)
lt.links.new(edge.outputs[0],tint.inputs[2])
bs=next(n for n in lt.nodes if n.type=='BSDF_PRINCIPLED')
lt.links.new(tint.outputs[0],bs.inputs['Base Color'])
# Orthographic rays stay parallel. Aim the eye pivots along the camera's
# local Z. Child eyelids rotate independently of the camera constraint.
section('DG 07 • IK')
sight=add('Camera gaze',None,S.camera)
sight.rotation_euler.x=-pi/2
sight.hide_render=True
for prefix in ['Vox','Keys','Bass','Drums']:
 for side in [-1,1]:
  eye=S.objects[prefix+'Eye'+str(side)]
  target=eye.constraints.new('COPY_ROTATION')
  target.name='Look into lens'
  target.target=sight
S.frame_set(1)
S['Notes']='27 fps / 108 BPM / 8 beats. Orthographic eye aim follows Sleeve via Camera gaze. Wrist targets in DG 07. Toggle overlays to pose. DG 08 is the Blender preview groom. Final lighting and strand motion run in Three.js.'
bpy.context.view_layer.update()
if os.path.exists(os.path.join(here,'studio','performance.bin.gz')):
 exec(compile(open(os.path.join(here,'studio','song.py')).read(),'song.py','exec'),{'here':here})
 if os.path.exists(os.path.join(here,'studio','camera.json')):
  exec(compile(open(os.path.join(here,'studio','camera.py')).read(),'camera.py','exec'),{'here':here})
 if os.path.exists(os.path.join(here,'studio','stage.json.gz')):
  exec(compile(open(os.path.join(here,'studio','stage.py')).read(),'stage.py','exec'),{'here':here})
out=os.path.join(os.path.dirname(here),'Dayglow.blend')
if os.environ.get('DAYGLOW_OUTPUT'):out=os.environ['DAYGLOW_OUTPUT']
bpy.ops.wm.save_as_mainfile(filepath=out,copy=True,compress=True)
print('Saved',out)
