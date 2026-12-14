import numpy as np,soundfile as sf
from scipy import signal as s, ndimage as ndi
def audio(name):
 y,sr=sf.read('separated/htdemucs/mix/'+name+'.wav',dtype='float32')
 return y.mean(1)
def spec(y,win=1764,hop=441,nfft=2048,sr=44100):
 f,t,D=s.stft(y,sr,nperseg=win,noverlap=win-hop,nfft=nfft)
 return f,t,np.abs(D).T
def bands(F,D,edges):
 return np.stack([np.sqrt((D[:,(F>=a)&(F<b)]**2).sum(axis=1)) for a,b in zip(edges,edges[1:])],axis=-1)
for name in ['drums','vocals','other','bass']:
 y=audio(name)
 F,t,D=spec(y)
 B=bands(F,D,[0,120,290,450,820,1600,2900,5000,11500,19000])
 flux=np.diff(np.log1p(D*300),axis=0,prepend=0).clip(0).mean(axis=1)
 rms=(np.sum(B*B,axis=1))**.5
 low=s.resample_poly(y,1,10)
 f,t0,L=spec(low,480,44,2048,4410)
 L=L[:,12:250]
 pit=f[L.argmax(axis=1)+12]
 note=np.interp(t,t0,69+12*np.log2(pit/440))
 np.savez(name,B=B,flux=flux,rms=rms,note=note,t=t)
 print(name,np.percentile(rms,[5,30,50,90,99]).round(3),np.percentile(B,95,axis=0).round(3),np.percentile(flux,[50,80,90,99]).round(4))
