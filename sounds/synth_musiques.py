import numpy as np, wave, sys, subprocess
sr=44100
def mtof(m): return 440*2**((m-69)/12)
class Track:
    def __init__(s,dur,seed):
        s.n=int(dur*sr); s.L={}; s.rng=np.random.default_rng(seed)
        s.bus={k:np.zeros((2,s.n)) for k in ("dry","wet")}
    def add(s,bus,t,x,pan=0.0,vel=1.0):
        i=int(t*sr)
        if i>=s.n: return
        x=x[:s.n-i]*vel; l=np.cos((pan+1)*np.pi/4); r=np.sin((pan+1)*np.pi/4)
        s.bus[bus][0,i:i+len(x)]+=x*l; s.bus[bus][1,i:i+len(x)]+=x*r
def T(d): return np.arange(int(sr*d))/sr
def kick(v=1,low=45,drop=110,dec=7,d=0.4):
    t=T(d); f=low+drop*np.exp(-t*30); return np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*dec)*np.minimum(1,t/0.002)
def noise(rng,d): return rng.standard_normal(int(sr*d))
def hat(rng,d=0.05,dec=90):
    t=T(d); n=noise(rng,d); n=np.diff(n,prepend=0); return n*np.exp(-t*dec)*0.5
def clap(rng):
    t=T(0.18); n=noise(rng,0.18); n=np.diff(n,prepend=0); e=np.exp(-t*28)+0.7*np.exp(-((t-0.012)**2)/2e-5); return n*e*0.45
def snare(rng,dec=24):
    t=T(0.25); n=noise(rng,0.25); n=np.diff(n,prepend=0)*0.5; return n*np.exp(-t*dec)+np.sin(2*np.pi*190*t)*np.exp(-t*30)*0.5
def pluck(f,d=0.5,dec=7,bright=3):
    t=T(d); x=sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(dec+k*bright))/k for k in range(1,6)); return x*np.minimum(1,t/0.002)
def marimba(f,d=0.45):
    t=T(d); return (np.sin(2*np.pi*f*t)*np.exp(-t*9)+0.5*np.sin(2*np.pi*f*4*t)*np.exp(-t*30))*np.minimum(1,t/0.001)
def rhodes(f,d=1.2):
    t=T(d); x=np.sin(2*np.pi*f*t)*np.exp(-t*2.2)+0.35*np.sin(2*np.pi*2*f*t)*np.exp(-t*3.5)+0.2*np.sin(2*np.pi*f*7.02*t)*np.exp(-t*18)
    return x*np.minimum(1,t/0.004)
def pad(f,d,a=0.4,r=0.5,det=0.004):
    t=T(d+r); x=0
    for k,w in ((1,1),(2,.5),(3,.25),(4,.12)):
        for dd in (-det,0,det): x=x+w*np.sin(2*np.pi*f*k*(1+dd)*t+k)/3
    e=np.minimum(1,t/a)*np.where(t>d,np.exp(-(t-d)*6/r),1); return x*e
def saw_stab(f,d=0.22):
    t=T(d); x=sum(np.sin(2*np.pi*f*k*t)/k for k in range(1,12)); return x*np.exp(-t*9)*np.minimum(1,t/0.003)
def bass(f,d,dec=3):
    t=T(d); x=np.sin(2*np.pi*f*t)+0.3*np.sin(2*np.pi*2*f*t); return x*np.exp(-t*dec)*np.minimum(1,t/0.004)*np.minimum(1,(d-t)/0.03+0)
def lp(x,fc):
    a=np.exp(-2*np.pi*fc/sr); y=np.zeros_like(x); s=0.0
    for i in range(len(x)): s=(1-a)*x[i]+a*s; y[i]=s
    return y
def reverb(x,rng,rt=1.1):
    n=int(sr*rt); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/sr*5.5); ir[:int(0.012*sr)]*=0.2
    out=[]
    for c in range(2):
        N=len(x[c])+n; out.append(np.fft.irfft(np.fft.rfft(x[c],N)*np.fft.rfft(ir*(1 if c==0 else -1) if False else np.roll(ir,c*37),N),N)[:len(x[c])])
    o=np.array(out); return o/ (np.max(np.abs(o))+1e-9)
def chord(root,kind):
    return {"m":[0,3,7],"M":[0,4,7],"m7":[0,3,7,10],"M7":[0,4,7,11],"7":[0,4,7,10],"sus":[0,5,7]}[kind]
def render(spec,dur,out,seed):
    s=Track(dur,seed); rng=s.rng; bpm=spec["bpm"]; beat=60/bpm; bars=int(dur/(beat*4))+1
    prog=spec["prog"]; g=spec["gain"]
    for bar in range(bars):
        t0=bar*beat*4; root,kind=prog[bar%len(prog)]; notes=[root+i for i in chord(root,kind)]
        spec["bar"](s,rng,t0,beat,root,notes,bar,g)
    dry,wet=s.bus["dry"],s.bus["wet"]
    if np.any(wet): wet=reverb(wet,rng,spec.get("rt",1.1))*np.max(np.abs(wet))
    x=dry+wet*spec.get("wet",0.5)
    n=x.shape[1]; fi=int(0.5*sr); fo=int(1.2*sr)
    x[:,:fi]*=np.linspace(0,1,fi); x[:,-fo:]*=np.linspace(1,0,fo)
    rms=np.sqrt((x**2).mean()); x=x/rms*10**(-21.5/20)   # target mean ~ -21.5 dB
    x=np.tanh(x*1.3)/1.3
    pk=np.max(np.abs(x)); 
    if pk>0.5: x=x/pk*0.5
    w=wave.open(out,"wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((x.T*32767).astype(np.int16).tobytes()); w.close()
    print(out, f"rms {20*np.log10(np.sqrt((x**2).mean())):.1f} dB peak {20*np.log10(np.max(np.abs(x))):.1f} dB")

# ---------- 5 styles ----------
def bar_p1(s,rng,t0,b,root,notes,bar,g):           # cinématique chaleureux, 88 BPM
    for n in notes: s.add("wet",t0,pad(mtof(n+12),4*b,0.8,0.8),pan=(n%5-2)*0.3,vel=0.16*g)
    s.add("dry",t0,bass(mtof(root-12),4*b-0.1,1.2),vel=0.5*g)
    arp=[notes[0],notes[1],notes[2],notes[1]+12,notes[2],notes[1],notes[0]+12,notes[1]]
    for i,n in enumerate(arp): s.add("wet",t0+i*b/2,pluck(mtof(n+24),0.6,6),pan=-0.3+0.1*i,vel=0.22*g if i%2==0 else 0.14*g)
    s.add("dry",t0,kick(),vel=0.45*g); s.add("dry",t0+2*b,kick(),vel=0.3*g)
    for i in range(8): s.add("dry",t0+i*b/2+b/4*0,hat(rng),pan=0.3,vel=0.05*g)
def bar_p3(s,rng,t0,b,root,notes,bar,g):           # tension nerveuse, 104 BPM
    for i in range(16):
        s.add("dry",t0+i*b/4,bass(mtof(root-24),b/4*0.9,9),vel=0.5*g*(1.0 if i%4==0 else 0.55))
    for i in (0,3,6,10,13): s.add("wet",t0+i*b/4,saw_stab(mtof(notes[(i)%len(notes)]+12),0.18),pan=0.4*(1 if i%2 else -1),vel=0.1*g)
    for i in range(8): s.add("dry",t0+i*b/2,hat(rng,0.04,110),pan=0.2,vel=0.09*g if i%2 else 0.05*g)
    s.add("dry",t0,kick(),vel=0.55*g); s.add("dry",t0+2*b,kick(),vel=0.45*g); s.add("dry",t0+3.5*b,kick(),vel=0.3*g)
    s.add("dry",t0+b,snare(rng),vel=0.25*g); s.add("dry",t0+3*b,snare(rng),vel=0.3*g)
    if bar%2==1:
        for n in notes: s.add("wet",t0,pad(mtof(n+12),4*b,0.3,0.4),vel=0.08*g)
def bar_p5(s,rng,t0,b,root,notes,bar,g):           # ludique, 112 BPM
    pat=[0,2,1,2,0,2,1,2]
    for i in range(8):
        n=notes[pat[i]%3]+12+(12 if i%4==3 else 0); s.add("wet",t0+i*b/2,marimba(mtof(n+12)),pan=-0.4+0.1*i,vel=0.35*g)
    for i in (0,1.5,2,3.5): s.add("dry",t0+i*b,bass(mtof(root-12),b*0.45,6),vel=0.5*g)
    s.add("dry",t0,kick(),vel=0.5*g); s.add("dry",t0+2*b,kick(),vel=0.45*g); s.add("dry",t0+2.5*b,kick(),vel=0.25*g)
    s.add("dry",t0+b,clap(rng),vel=0.28*g); s.add("dry",t0+3*b,clap(rng),vel=0.28*g)
    for i in range(8): s.add("dry",t0+i*b/2+b/4,hat(rng),pan=0.3,vel=0.07*g)
def bar_p8(s,rng,t0,b,root,notes,bar,g):           # lo-fi créatif, 84 BPM
    for n in notes: s.add("wet",t0+0.01*(n%4),rhodes(mtof(n+12),2.2),pan=(n%3-1)*0.35,vel=0.26*g)
    for n in notes[:3]: s.add("wet",t0+2.5*b,rhodes(mtof(n+12),1.4),pan=(n%3-1)*0.35,vel=0.18*g)
    s.add("dry",t0,bass(mtof(root-12),1.5*b,2.2),vel=0.55*g); s.add("dry",t0+2.5*b,bass(mtof(root-12+7),b,3),vel=0.4*g)
    s.add("dry",t0,kick(),vel=0.45*g); s.add("dry",t0+1.5*b,kick(),vel=0.3*g); s.add("dry",t0+2.5*b,kick(),vel=0.38*g)
    s.add("dry",t0+b,snare(rng,18),vel=0.2*g); s.add("dry",t0+3*b,snare(rng,18),vel=0.22*g)
    for i in range(8): s.add("dry",t0+i*b/2+(b/6 if i%2 else 0),hat(rng,0.045,85),pan=0.3,vel=0.07*g if i%2 else 0.045*g)
    for n in (notes[2]+24,notes[1]+24): pass
def bar_p10(s,rng,t0,b,root,notes,bar,g):          # punchy, 124 BPM
    for i in range(4): s.add("dry",t0+i*b,kick(),vel=0.6*g)
    for i in range(4): s.add("dry",t0+i*b+b/2,bass(mtof(root-12),b*0.4,8),vel=0.5*g)
    for i in range(4): s.add("dry",t0+i*b+b/2,hat(rng,0.09,45),pan=0.4,vel=0.1*g)
    s.add("dry",t0+b,clap(rng),vel=0.35*g); s.add("dry",t0+3*b,clap(rng),vel=0.35*g)
    for i in (0.5,1.5,2.5,3.5):
        for n in notes: s.add("wet",t0+i*b,saw_stab(mtof(n+12),0.2),pan=(n%3-1)*0.4,vel=0.07*g)
    for i in range(16): s.add("dry",t0+i*b/4,hat(rng,0.03,130),pan=-0.3,vel=0.04*g)
    if bar%4 in (1,3):
        for i,n in enumerate([notes[0],notes[1],notes[2],notes[1]]): s.add("wet",t0+i*b,pluck(mtof(n+24),0.4,8),pan=0.3,vel=0.18*g)
specs={
 "Post_1":dict(bpm=88,prog=[(57,"m"),(53,"M"),(48,"M"),(55,"M")],bar=bar_p1,gain=1.0,rt=1.6,wet=0.55),     # Am F C G
 "Post_3":dict(bpm=104,prog=[(50,"m"),(46,"M"),(55,"m"),(57,"7")],bar=bar_p3,gain=1.0,rt=0.8,wet=0.35),    # Dm Bb Gm A7
 "Post_5":dict(bpm=112,prog=[(48,"M"),(55,"M"),(57,"m"),(53,"M")],bar=bar_p5,gain=1.0,rt=0.7,wet=0.3),     # C G Am F
 "Post_8":dict(bpm=84,prog=[(53,"M7"),(52,"m7"),(50,"m7"),(48,"M7")],bar=bar_p8,gain=1.0,rt=1.4,wet=0.6), # Fmaj7 Em7 Dm7 Cmaj7
 "Post_10":dict(bpm=124,prog=[(55,"m"),(51,"M"),(58,"M"),(53,"M")],bar=bar_p10,gain=1.0,rt=0.6,wet=0.25),# Gm Eb Bb F
}
durs={"Post_1":13.955,"Post_3":18.633,"Post_5":13.119,"Post_8":19.333,"Post_10":15.567}
for k,sp in specs.items(): render(sp,durs[k],f"{sys.argv[1]}/{k}.wav",sum(map(ord,k)))
