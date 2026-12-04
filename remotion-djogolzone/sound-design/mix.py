import wave, numpy as np, sys
from scipy.ndimage import minimum_filter1d, uniform_filter1d
def rd(p):
    with wave.open(p) as w:
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels()).astype(float)/32768
        return x, w.getframerate()
o,sr=rd(sys.argv[1]); s,sr2=rd(sys.argv[2]); assert sr==sr2
n=min(len(o),len(s)); g=10**(float(sys.argv[4])/20)
m=o.copy(); m[:n]+=g*s[:n]
ceil=10**(-1/20)
peak=np.abs(m).max(1)
gain=np.minimum(1, ceil/np.maximum(peak,1e-9))
w=int(0.004*sr)                      # 4 ms look-ahead/behind window, offline => zero latency
gain=minimum_filter1d(gain, 2*w+1)
gain=uniform_filter1d(gain, w)       # smooth
gain=np.minimum(gain, minimum_filter1d(np.minimum(1, ceil/np.maximum(peak,1e-9)), 3))
y=m*gain[:,None]
print('max gain reduction dB', 20*np.log10(gain.min()), 'peak', 20*np.log10(np.abs(y).max()))
with wave.open(sys.argv[3],'wb') as w2:
    w2.setnchannels(2); w2.setsampwidth(2); w2.setframerate(sr); w2.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes())
