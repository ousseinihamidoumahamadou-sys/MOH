"""Synthesize a sound-design layer frame-locked to the DjogolZone edit."""
import numpy as np, wave, sys
SR=48000; DUR=15.0186875; N=int(DUR*SR)
rng=np.random.default_rng(7)
L=np.zeros(N); R=np.zeros(N)

def place(sig, t, gain_db=0.0, pan=0.0, panL=None):
    """sig: mono array or (l,r); t: start seconds; pan -1..1"""
    g=10**(gain_db/20); i=int(round(t*SR))
    if isinstance(sig,tuple): l,r=sig
    else:
        a=(pan+1)/2*np.pi/2; l=sig*np.cos(a); r=sig*np.sin(a)
    n=min(len(l),N-i)
    if n<=0: return
    L[i:i+n]+=g*l[:n]; R[i:i+n]+=g*r[:n]

def onepole_lp(x, fc):
    fc=np.broadcast_to(np.asarray(fc,float),x.shape)
    a=np.exp(-2*np.pi*fc/SR); y=np.zeros_like(x); s=0.0
    for i in range(len(x)): s=(1-a[i])*x[i]+a[i]*s; y[i]=s
    return y
def bandsweep(x, f0, f1):
    f=np.geomspace(f0,f1,len(x))
    lo=onepole_lp(x,f*1.6); return lo-onepole_lp(lo,f*0.6)
def env(n, att, rel, shape=2.0):
    t=np.arange(n)/SR; a=np.clip(t/att,0,1)**shape; d=np.clip((n/SR-t)/rel,0,1)**shape
    return a*d

def whoosh(d=0.55, f0=300, f1=4000, peak=0.6):
    n=int(d*SR); x=rng.standard_normal(n)
    y=bandsweep(x,f0,f1); t=np.arange(n)/n
    e=np.where(t<peak,(t/peak)**2.2,((1-t)/(1-peak))**1.6)
    y=y*e; y/=np.abs(y).max()+1e-9
    pan=np.linspace(-0.7,0.7,n); a=(pan+1)/2*np.pi/2
    return (y*np.cos(a), y*np.sin(a))
def riser(d=0.8):
    n=int(d*SR); t=np.arange(n)/SR
    f=np.geomspace(180,1400,n); ph=2*np.pi*np.cumsum(f)/SR
    tone=0.35*np.sin(ph)+0.2*np.sin(2*ph)
    nz=bandsweep(rng.standard_normal(n),500,9000)
    y=(tone+nz*2.0)*(t/d)**2.5
    return y/np.abs(y).max()
def impact(d=1.6):
    n=int(d*SR); t=np.arange(n)/SR
    f=55*np.exp(-t*3)+38; ph=2*np.pi*np.cumsum(f)/SR
    sub=np.sin(ph)*np.exp(-t*2.6)
    click=onepole_lp(rng.standard_normal(n),3000)*np.exp(-t*60)
    tail=onepole_lp(rng.standard_normal(n),900)*np.exp(-t*4)*0.35
    y=sub+click*1.5+tail
    return y/np.abs(y).max()
def shimmer(d=1.8, base=880):
    n=int(d*SR); t=np.arange(n)/SR; y=np.zeros(n)
    for k,(m,a) in enumerate([(1,1),(1.5,.7),(2,.6),(3,.4),(4,.3),(5.04,.2)]):
        y+=a*np.sin(2*np.pi*base*m*t+rng.uniform(0,6))*(0.6+0.4*np.sin(2*np.pi*(5+k)*t))
    y*=np.clip(t/0.03,0,1)*np.exp(-t*2.2)
    return y/np.abs(y).max()
def pop(f=900, d=0.12):
    n=int(d*SR); t=np.arange(n)/SR
    fr=f*(1+1.2*np.exp(-t*60)); ph=2*np.pi*np.cumsum(fr)/SR
    y=np.sin(ph)*np.exp(-t*38)*np.clip(t/0.002,0,1)
    return y/np.abs(y).max()
def tick(d=0.04):
    n=int(d*SR); t=np.arange(n)/SR
    y=onepole_lp(rng.standard_normal(n),6000)*np.exp(-t*180)+0.6*np.sin(2*np.pi*2400*t)*np.exp(-t*150)
    return y/np.abs(y).max()
def ding(d=1.4, f=1318.5):
    n=int(d*SR); t=np.arange(n)/SR
    y=(np.sin(2*np.pi*f*t)+0.5*np.sin(2*np.pi*f*1.5*t)*np.exp(-t*3)+0.3*np.sin(2*np.pi*f*2.01*t)*np.exp(-t*5))
    y*=np.clip(t/0.004,0,1)*np.exp(-t*3.2)
    return y/np.abs(y).max()
def soft_sweep_up(d=0.45, f0=400, f1=1200):
    n=int(d*SR); t=np.arange(n)/SR; f=np.geomspace(f0,f1,n)
    y=np.sin(2*np.pi*np.cumsum(f)/SR)*env(n,0.15,0.2,1.5)
    return y/np.abs(y).max()

# ------------------- cue sheet (seconds = same timestamps as the visuals) ---
# Scene 1: "Au Niger,"
place(whoosh(0.45,400,5000,0.7), 0.00, -20)
place(pop(700), 0.18, -24); place(pop(820), 0.38, -24)
place(soft_sweep_up(0.3,500,1500), 0.55, -28)       # tricolour line
# Scene 2: market text + converging glows
place(whoosh(0.5,300,4000,0.6), 1.05, -20)            # transition into 1.25
place(riser(0.85), 1.92, -19)                         # glows converge
# Light burst / logo reveal (2.77)
place(impact(1.6), 2.77, -12)
place(shimmer(2.0,880), 2.80, -24)
place(whoosh(0.5,600,7000,0.5), 3.40, -24)            # wordmark slide
for i in range(7): place(tick(), 3.72+i*0.065, -32, pan=-0.4+i*0.13)   # tagline words
# Scene 4: categories
place(whoosh(0.45,300,4000,0.75), 5.18, -21)
for t,f,p in [(5.58,780,-.5),(6.18,880,-.17),(6.68,990,.17),(7.25,1100,.5)]:
    place(pop(f), t, -17, pan=p)
place(whoosh(0.35,800,6000,0.6), 7.74, -26)           # "+N" appears
import math
prev=None
for fr in range(240,256):                             # counter 5 -> 15, ease-out cubic
    p=min(1,(fr-240)/15); v=round(5+10*(1-(1-p)**3))
    if v!=prev and prev is not None: place(tick(), fr/30, -26, pan=0.1)
    prev=v
place(ding(1.0,1760), 8.50, -30)
# Scene 5: verified
place(whoosh(0.4,300,3500,0.7), 8.80, -22)
place(soft_sweep_up(0.45,300,900), 9.15, -24)         # shield draw
place(ding(1.4,1318.5), 9.72, -18)                    # check mark
# Scene 6: app
place(whoosh(0.6,200,3000,0.55), 10.05, -16)          # phone slides in
place(tick(), 10.50, -28)
place(whoosh(0.35,800,6000,0.6), 10.80, -26)          # wordmark
place(pop(1000), 11.45, -22, pan=0.2); place(pop(1180), 11.58, -22, pan=0.45)
place(soft_sweep_up(0.5,500,1600), 12.18, -28)
place(shimmer(1.4,1174.7), 13.20, -22)                # "dans votre poche." glow
# Outro
place(whoosh(0.4,500,6000,0.7), 13.62, -22)

out=np.stack([L,R],1)
print('sfx peak', 20*np.log10(np.abs(out).max()))
pcm=(np.clip(out,-1,1)*32767).astype('<i2')
with wave.open(sys.argv[1],'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
