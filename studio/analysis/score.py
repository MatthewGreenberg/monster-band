from check import *
from scipy.ndimage import gaussian_filter1d as blur, maximum_filter1d as peak
import json, soundfile as sf
duration=sf.info('mix.wav').duration
score=dict(duration=round(duration,5))
for j,name in enumerate(names):
 globals()[name]={k:v for k,v in d[j].items()}
# Vocal tract opening and vowel width from the vocal stem. Leave room for breath.
v=vocals
B=v['B']; voice=np.linalg.norm(B[:,1:6],axis=1)
noise=np.linalg.norm(B[:,6:],axis=1)
rel=voice/(.038+peak(voice,29)*.56)
formant=(B[:,3]+1.2*B[:,4]+.85*B[:,5])/(.01+B[:,1]+B[:,2]+B[:,3]+B[:,4]+B[:,5])
op=blur(np.clip((rel-.103)*1.18,0,1)*np.clip(1.14-noise*6,.24,1),1.55)
width=blur(np.clip(.13+1.21*formant,0,1),2.25)
t=v['t']
for a,b,w,opening in [(7.53,8.55,.07,.71),(29.84,30.29,.16,.5),(31.96,32.65,.16,.5),(35.6,36.9,1,.8),(56.8,58.2,.06,.74),(79.2,79.82,.15,.49),(85,86.4,1,.78),(116.45,118.5,1,.61),(118.63,123.33,.96,.91),(123.57,124.06,.12,.7),(145.95,147.28,.09,.74),(168.04,168.24,.07,.93)]:
 mix=np.clip(np.minimum((t-a)/.08,(b-t)/.1),0,1)
 width=width*(1-mix)+mix*w
 op=op*(1-.75*mix)+mix*.75*opening
for base in [39.1,49.02,88.7,128.38,138.3]:
 for a in [base,base+2.48]:
  mix=np.clip(np.minimum((t-a)/.055,(a+.47-t)/.09),0,1)
  width=width*(1-mix)+mix*.09
  if a==base:
   for shift in [1.27,1.88]:
    mix=np.clip(np.minimum((t-a-shift)/.07,(a+shift+.35-t)/.07),0,1)
    width=width*(1-mix)+mix*.08
op[(t>124.2)&(t<128.25)]=0
score['voice']=np.round(np.stack([op,width],1)[::2]*255).astype(int).tolist()
def candidates(z,minr,h,gap):
 r=z['rms']; f=z['flux']
 inc=np.diff(blur(r,1),prepend=0).clip(0)
 m=blur(f,.62)+inc*.54
 ix=find_peaks(m,height=h,distance=gap)[0]
 return [i for i in ix if r[i:i+6].max()>=minr]
L=[];R=[]
for i in candidates(drums,.014,.015,10):
 b=drums['B'][i:i+5].max(axis=0);kick=b[0]>.062
 snare=not kick and (b[1]>.056 or b[2]>.039 or b[4]>.045)
 if not (snare or kick) and b[7]<.012:continue
 a=round(float(min(1,(drums['rms'][i:i+5].max()/.18)**.58)),2)
 # drum hits grouped by sound, choose the nearest hand for fast fills
 arm,slot=(0,0) if snare else (1,2) if kick else (1,1)
 if i in (5,6): arm,slot=0,0
 if kick and i%3==0: slot=0
 if not (kick or snare) and (not L or i/100-L[-1][0]>.32):arm,slot=0,3
 track=L if arm==0 else R
 if track and i/100-track[-1][0]<.167:
  alt=R if arm==0 else L
  if not alt or i/100-alt[-1][0]>.18:track=alt;slot=2 if kick else 0 if snare else (3 if track is L else 1)
  elif track[-1][2]>a:continue
  else:track.pop()
 track.append([i/100,slot,a])
score['sticks']=[L,R]
def note(z,i):return int(round(np.median(z['note'][i+2:i+8])))
notes=[]
for i in candidates(bass,.027,.0035,12):
 if i<990 or (9980<i<10910) or i>15877:continue
 n=note(bass,i)
 if 12424<i<12840 and n>54:n-=24
 while n>54:n-=12
 while n<31:n+=12
 # Compact on-neck voicing, favouring the middle of each string.
 string=int(np.clip(round((n-33.5)/5),0,3))
 fret=int(np.clip(n-(28+5*string),3,11))
 notes.append([i/100,string,fret,int(np.clip((fret-3)//2,0,2))])
score['bass']=notes
keys=[[],[]]
for k,i in enumerate(candidates(other,.012,.005,12)):
 if (222<i<441) or (9915<i<10939) or (12400<i<12913) or (15850<i<16370) or (16620<i):continue
 n=note(other,i)
 amp=other['rms'][i:i+6].max()
 degree=[0,0,1,1,2,3,3,4,4,5,5,6][n%12]
 for j in range(2):
  if amp<.035 and (j+k)%2==0:continue
  center=[5,22][j]+int(np.clip(degree-3,-2,2))
  mask=[1,2,4][(degree+k+j)%3] if amp<.046 else [5,3,6,5][(k+j)%4]
  keys[j].append([i/100,center,mask])
score['keys']=keys
# Low-pass movement energy follows each player's individual performance.
values=[]
for j,z in enumerate([vocals,other,bass,drums]):
 r=z['rms']
 env=blur(peak(r,29),12)
 env=np.clip((env-.003)/[.085,.056,.105,.217][j],0,1)
 values.append(env)
score['activity']=np.round(np.stack(values,1)[::5]*255).astype(int).tolist()
print(duration,len(notes),len(L),len(R),list(map(len,keys)))
for s in [L,R,notes,keys[0]]:
 print(' '.join(str(r[0]) for r in s if r[0]<12 or 124<=r[0]<129 or r[0]>157))
print('bass solo',[i for i in notes if 124<i[0]<129])
open('../../src/score.js','w').write('// Time in seconds from the decoded stereo master. Generated with studio/analysis/score.py.\nexport default '+json.dumps(score,default=float,separators=(',',':'))+'\n')
