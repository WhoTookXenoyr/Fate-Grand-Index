"""The sounds of "Zero Percent" (librorum/own/zero-percent), made in code: nothing in them is the game's.

    pip install numpy imageio-ffmpeg && python3 tools/own_sounds.py
"""
import os,re,wave,subprocess,imageio_ffmpeg,numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R=24000;D=os.path.join(ROOT,'librorum','own','zero-percent','');rng=np.random.default_rng(5)
LOOPS=('sea','sizzle','bells')   # an mp3 has a little silence at both ends, so what loops stays a wav
def out(n,x,peak=.8,norm=True):
    x=np.asarray(x,float);x=x/np.abs(x).max()*peak if norm else x
    w=wave.open(D+n+'.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
    if n in LOOPS: return
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-i',D+n+'.wav','-b:a','96k',D+n+'.mp3'],check=True); os.remove(D+n+'.wav')
def band(n,lo,hi):
    f=np.fft.rfft(rng.normal(size=n));q=np.fft.rfftfreq(n,1/R);f*=np.exp(-((np.log(np.maximum(q,1)/np.sqrt(lo*hi)))/(np.log(hi/lo)/2))**4);x=np.fft.irfft(f,n);return x/np.abs(x).max()
def room(x,sec=1.6,wet=.3):
    n=int(sec*R);ir=rng.normal(size=n)*np.exp(-np.linspace(0,6,n));m=len(x)+n;y=np.fft.irfft(np.fft.rfft(x,m)*np.fft.rfft(ir,m),m);y*=np.abs(x).max()/np.abs(y).max();r=np.zeros(m);r[:len(x)]=x;return r+wet*y
hz=lambda m:440*2**((m-69)/12)
def sea(sec,loop):
    n=int(sec*R);x=np.zeros(n);t=np.arange(n)/sec/R*2*np.pi
    for lo,hi,a,k,p in((60,300,1,2,0),(200,900,.7,2,.9),(700,3500,.28,2,1.5),(200,1500,.4,3,2.2)): x+=band(n,lo,hi)*a*(.35+.65*(.5+.5*np.sin(k*t+p))**2)
    return x
# the title sounds: played like the title cards' own chimes in Librorum (a score of steady tones and bands of breath, chimes.js),
# lower for the opening, with the sea under it. No tune on purpose: Noyr wants an opening sound, not a song
SRC=open(os.path.join(ROOT,'librorum','src','chimes.js'),encoding='utf-8').read();SC=re.search(r"avalon: \[[\d.]+, `([^`]*)`",SRC).group(1)
def chime(sec,start,shift,low=1.,air=1.):
    n=int(sec*R);T=np.arange(n)/R;x=np.zeros(n)
    for l in SC.split('; '):
        f,q=l.split(': ');q=np.array(q.split(),float);t=q[::2]/50+start;v=q[1::2]/1e4;e=np.interp(T,t,v,left=0,right=0)
        if f[0]=='~':
            a,b=map(float,f[1:].split('-'));F=np.fft.rfft(rng.normal(size=n));w=np.fft.rfftfreq(n,1/R);F*=(w>a)&(w<b);z=np.fft.irfft(F,n);x+=air*e*z/(z.std()+1e-9)*.55
        else: f=float(f)*2**(shift/12);x+=e*np.sin(2*np.pi*f*T+f)*(low if f<300 else 1)
    return x
def ends(x,a,b): n=len(x);T=np.arange(n)/R;return x*np.clip(T/a,0,1)*np.clip((n/R-T)/b,0,1)
SEC=11.;T=np.arange(int(SEC*R))/R
c=chime(SEC,3.9,-2);c/=np.abs(c).max();s=sea(SEC,0);s/=np.abs(s).max()
wash=band(len(T),180,1400)*np.interp(T,[0,1.2,3,5.5],[0,.09,.06,0])   # the brush, very soft
out('theme',ends(room(c,2.,.25)[:len(T)]*.8+s*np.interp(T,[0,4.5,6.5,9,11],[0,0,.16,.16,0])+wash,.3,1.5),.7)
c=chime(12.,1.7,0,.6);out('dawn',ends(room(c,2.2,.3)[:int(12*R)],.3,1.5),.55)
out('sea',sea(9,1))
u=np.arange(int(.5*R))/R;d=np.sin(2*np.pi*np.cumsum(620+1500*np.clip(u/.07,0,1)**2)/R)*np.exp(-u*26)*np.clip(u/.002,0,1);out('drip',room(d,1.3,.4),.75)
n=6*R;z=band(n,2500,9000)*.35
for i in rng.integers(0,n-900,520): L=int(rng.integers(60,700));z[i:i+L]+=rng.normal(size=L)*np.exp(-np.linspace(0,7,L))*rng.uniform(.1,.9)
out('sizzle',z,.5)
x=np.zeros(int(7*R))
for k in range(18):   # the counter ticks, slower and slower
    a=.9+3.1*(k/17)**1.7;i=int(a*R);v=np.arange(int(.09*R))/R;x[i:i+len(v)]+=.35*np.sin(2*np.pi*(1500-45*k)*v)*np.exp(-v*45)
v=np.arange(int(2.6*R))/R;i=int(4.35*R);x[i:i+len(v)]+=.95*np.sin(2*np.pi*(52*v+6*(1-np.exp(-v*9))))*np.exp(-v*2.2)+.12*np.sin(2*np.pi*207*v)*np.exp(-v*1.8)
v=np.arange(int(.9*R))/R;x[:len(v)]+=.16*np.sin(2*np.pi*(300*v+500*v*v))*np.sin(np.pi*v/.9);out('scan',x)
n=8*R;x=np.zeros(n+6*R)
for a,f in((0,1),(1.1,.84),(2.0,1),(3.2,.84),(4.0,1),(5.1,.84),(6.1,1),(7.0,.84)):
    v=np.arange(int(5*R))/R;s=sum(g*np.sin(2*np.pi*330*f*h*v)*np.exp(-v*d) for h,g,d in((.5,.5,.7),(1,1,1.1),(1.19,.7,1.4),(1.5,.4,1.8),(2,.6,2.4),(2.67,.25,4)));i=int(a*R);x[i:i+len(v)]+=s
y=x[:n].copy();y[:6*R]+=x[n:];f=np.fft.rfft(y);q=np.fft.rfftfreq(n,1/R);f*=1/(1+(q/900)**2);out('bells',np.fft.irfft(f,n),.6)
