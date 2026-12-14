"""Anisotropic radial brush and clear coat for editable Blender materials.
The web asset retains simple PBR materials, upgraded at runtime by drums.js.
"""
import bpy
def kitFinish():
 def shader(name):
  mat=bpy.data.materials['DG_'+name]
  shader=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
  return mat.node_tree,shader
 for name in ('Lacquer','ApricotPearl'):
  _,bs=shader(name)
  bs.inputs['Coat Weight'].default_value=.58
  bs.inputs['Coat Roughness'].default_value=.135
 tree,bs=shader('SpunBronze')
 for n in list(tree.nodes):
  if n.label.startswith('Turned bronze'):tree.nodes.remove(n)
 def node(kind,name,x,y):
  n=tree.nodes.new('ShaderNode'+kind)
  n.location=(bs.location.x+x,bs.location.y+y)
  n.label='Turned bronze • '+name
  return n
 tangent=node('Tangent','Radial',-270,-690)
 tangent.direction_type='RADIAL'
 tangent.axis='Z'
 bs.inputs['Anisotropic'].default_value=.78
 bs.inputs['Anisotropic Rotation'].default_value=.25
 tree.links.new(tangent.outputs[0],bs.inputs['Tangent'])
 coord=node('TexCoord','Disc space',-870,-220)
 wave=node('TexWave','Fine rings',-600,-220)
 wave.wave_type='RINGS'
 wave.rings_direction='Z'
 wave.inputs['Scale'].default_value=.735
 tree.links.new(coord.outputs['Object'],wave.inputs['Vector'])
 bump=node('Bump','Polished grooves',-270,-200)
 bump.inputs['Distance'].default_value=.048
 bump.inputs['Strength'].default_value=.23
 tree.links.new(wave.outputs['Fac'],bump.inputs['Height'])
 tree.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
kitFinish()
