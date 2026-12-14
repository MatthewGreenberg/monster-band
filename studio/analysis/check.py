import numpy as np
from scipy.signal import find_peaks
names=['vocals','other','bass','drums']
d=[np.load(n+'.npz') for n in names]
if __name__=='__main__':
 for i in range(0,169,2):
  print('%3d '%i+' '.join(''.join(' ._:+=*#@'[int(min(8,r.max()*40))] for r in np.array_split(p['rms'][100*i:100*i+200],20)) for p in d))
