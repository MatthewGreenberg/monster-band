"""Project the periodic spring response onto editable Blender shape keys."""
import numpy as np,json
with open(os.path.join(here,'studio','springs.json')) as stream:
 spring_frames=np.asarray(json.load(stream),dtype=np.float32).reshape(-1,4,10,4,3)
def flex_coat(obj,player):
 long=player==0
 mesh=obj.data
 n=len(mesh.vertices)
 P=np.empty(n*3,dtype=np.float32)
 mesh.vertices.foreach_get('co',P)
 xyz=P.reshape(-1,3)[:,[0,2,1]];xyz[:,2]*=-1
 num=5 if long else 3
 strands=xyz.reshape(-1,num,3)
 base=(strands[:,0]+strands[:,1])/2
 unit=strands[:,-1]-base
 L=np.maximum(1,np.linalg.norm(unit,axis=1))
 unit/=L[:,None]
 assert np.isfinite(xyz).all()
 cell=np.floor(base/(12 if long else 6))
 seed=np.sin(cell[:,0]*13.4+cell[:,1]*8.59+cell[:,2]*5.19)
 bands=np.clip(np.round(4.5+2.3*seed+.027*(L-38)),0,9).astype(np.int32)
 response=spring_frames[:,player].copy()
 # Weight gradient columns by the spatial extent of the coat before decomposition.
 response[:,:,1:]*=130
 u,s,v=np.linalg.svd(response.reshape(len(response),-1),full_matrices=False)
 obj.shape_key_add(name='Pinned roots')
 def ease(x):return np.clip(x,0,1)
 scale=np.minimum(1.18,L/(56 if long else 12))
 if long:
  scale*=.81+.71*ease(-base[:,1]/140)
  scale*=1-.77*ease((base[:,1]-96)/60)*ease(base[:,2]/50)
 else:scale*=.27
 radial=base*np.array([.0105,0,.011],np.float32)
 downward=ease((-unit[:,1]-.45)*2.25)
 for j in range(6 if long else 4):
  peak=np.max(np.abs(u[:,j]))
  coeff=(s[j]*v[j]*peak).reshape(10,4,3);coeff[:,1:]/=130
  d=coeff[bands,0]+np.einsum('ij,ijk->ik',base,coeff[bands,1:])
  flare=radial*(-.62*downward*d[:,1])[:,None]
  d+=flare-unit*(d*unit).sum(axis=1)[:,None]*.72
  d*=scale[:,None]
  coords=strands.copy()
  coords[:,-1]+=d
  if long:coords[:,2:4]+=d[:,None,:]*.29
  coords=coords[:,:,[0,2,1]];coords[:,:,1]*=-1
  assert np.isfinite(coords).all() and np.max(np.abs(coords))<500
  key=obj.shape_key_add(name='Follow through %02d'%(j+1),from_mix=False)
  key.data.foreach_set('co',np.ascontiguousarray(coords.flatten()))
  key.slider_min=-1.1;key.slider_max=1.1
  for idx,value in enumerate(u[:,j]/peak):
   key.value=float(value)
   key.keyframe_insert(data_path='value',frame=idx+1)

