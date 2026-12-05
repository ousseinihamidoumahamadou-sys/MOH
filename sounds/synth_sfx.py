import numpy as np, wave, sys
sr=44100; rng=np.random.default_rng(7)
out=sys.argv[1]
def t(d): return np.arange(int(sr*d))/sr
def env(n,a,r,curve=3):
    e=np.ones(n); na=max(1,int(a*sr)); nr=max(1,int(r*sr))
    e[:na]=np.linspace(0,1,na)**1.5; e[-nr:]*=np.linspace(1,0,nr)**curve; return e
def norm(x,peak_db=-3):
    x=x/np.max(np.abs(x)); return x*10**(peak_db/20)
def save(name,x):
    x=np.clip(x,-1,1); w=wave.open(f"{out}/{name}.wav","wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((x*32767).astype(np.int16).tobytes()); w.close()
def svf_bandpass(x,f0,q=2.0):
    # state-variable filter, f0 array per sample
    n=len(x); low=band=0.0; y=np.zeros(n)
    for i in range(n):
        f=2*np.sin(np.pi*min(f0[i],sr/6)/sr)
        low+=f*band; high=x[i]-low-band/q; band+=f*high; y[i]=band
    return y
def whoosh(d,f_a,f_b,peak_pos=0.55):
    n=int(sr*d); noise=rng.standard_normal(n)
    f=np.geomspace(f_a,f_b,n); y=svf_bandpass(noise,f,q=1.6)
    x=np.linspace(0,1,n); e=np.exp(-((x-peak_pos)**2)/(2*0.2**2))
    e*=np.minimum(1,x/0.04)*np.minimum(1,(1-x)/0.1)
    return norm(y*e)
# whooshes
save("whoosh_up",whoosh(0.55,350,4200,0.6))
save("whoosh_down",whoosh(0.5,4200,350,0.4))
save("whoosh_short",whoosh(0.3,600,3800,0.55))
# impact: pitch-dropping sine + noise thump
d=0.7; tt=t(d); f=40+110*np.exp(-tt*14); ph=2*np.pi*np.cumsum(f)/sr
body=np.sin(ph)*np.exp(-tt*6.5)
click=svf_bandpass(rng.standard_normal(len(tt)),np.full(len(tt),1800.0),1.2)*np.exp(-tt*60)*0.5
sub=np.sin(2*np.pi*55*tt)*np.exp(-tt*9)*0.4
x=body+click+sub; x*=np.minimum(1,tt/0.002); save("impact",norm(x))
# pop (bubble)
tt=t(0.14); f=900*np.exp(-tt*18)+250; x=np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-tt*38)*np.minimum(1,tt/0.001); save("pop",norm(x))
tt=t(0.12); f=1300*np.exp(-tt*20)+380; x=np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-tt*42)*np.minimum(1,tt/0.001); save("pop_hi",norm(x))
# tick
tt=t(0.07); x=svf_bandpass(rng.standard_normal(len(tt)),np.full(len(tt),3000.0),3)*np.exp(-tt*80)+np.sin(2*np.pi*2200*tt)*np.exp(-tt*90)*0.6
x*=np.minimum(1,tt/0.0008); save("tick",norm(x))
# ding (check)
tt=t(0.7); x=(np.sin(2*np.pi*1319*tt)+0.5*np.sin(2*np.pi*1760*tt)+0.25*np.sin(2*np.pi*2637*tt))*np.exp(-tt*7.5)*np.minimum(1,tt/0.002); save("ding",norm(x))
# error buzz (cross)
tt=t(0.32); saw=lambda f: 2*((tt*f)%1)-1
x=(saw(150)+0.5*saw(151.5))*(np.exp(-((tt-0.0)%0.15)*18))
x=x*np.minimum(1,tt/0.002)*np.minimum(1,(0.32-tt)/0.05)
# lowpass crude via moving average
k=int(sr/1800); x=np.convolve(x,np.ones(k)/k,mode="same"); save("error",norm(x))
# soft shimmer for logo/MOH
tt=t(0.9); x=sum(np.sin(2*np.pi*f*tt+i)*np.exp(-tt*(4+i)) for i,f in enumerate([1046,1568,2093,3136]))*np.minimum(1,tt/0.01); save("shimmer",norm(x))
