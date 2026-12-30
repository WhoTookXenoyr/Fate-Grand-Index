"""The sound under Zonneke's True Name (librorum/own/august/name.mp3), 21 seconds: a low rumble, two booms, a glassy hit for the
card, and the chime of the Avalon title card (librorum/src/chimes.js) when her name comes up. The water is FGO's own and is asked
for by the script. Made in code; nothing in here is recorded from the game.

    pip install numpy imageio-ffmpeg && python3 tools/own_sounds_name.py
"""
import os,subprocess,imageio_ffmpeg
import re,numpy as np,wave
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));OUT=os.path.join(ROOT,'librorum','own','august','name');R=44100;rng=np.random.default_rng(8);SEC=21.;N=int(SEC*R);T=np.arange(N)/R
src=open(os.path.join(ROOT,'librorum','src','chimes.js'),encoding='utf-8').read();SC=re.search(r"avalon: \[[\d.]+, `([^`]*)`",src).group(1)
def chime(start,shift,low=1.,air=1.):
    x=np.zeros(N)
    for l in SC.split('; '):
        f,q=l.split(': ');q=np.array(q.split(),float);t=q[::2]/50+start;v=q[1::2]/1e4;e=np.interp(T,t,v,left=0,right=0)
        if f[0]=='~':
            a,b=map(float,f[1:].split('-'));F=np.fft.rfft(rng.normal(size=N));w=np.fft.rfftfreq(N,1/R);F*=(w>a)&(w<b);z=np.fft.irfft(F,N);x+=air*e*z/(z.std()+1e-9)*.55
        else: f=float(f)*2**(shift/12);x+=e*np.sin(2*np.pi*f*T+f)*(low if f<300 else 1)
    return x/np.abs(x).max()
def band(lo,hi):
    f=np.fft.rfft(rng.normal(size=N));q=np.fft.rfftfreq(N,1/R);f*=np.exp(-((np.log(np.maximum(q,1)/np.sqrt(lo*hi)))/(np.log(hi/lo)/2))**4);x=np.fft.irfft(f,N);return x/x.std()/3.5
E=lambda *p:np.interp(T,p[::2],p[1::2])
def at(x,t,s): i=int(s*R);n=min(len(t),N-i);x[i:i+n]+=t[:n]
dry=np.zeros(N)
# under everything: deep water
dry+=band(45,160)*E(0,0,.8,.16,7,.2,8.3,.12,13,.08,16,.1,20,0)
def boom(sec,a,f=48):
    v=np.arange(int(3*R))/R;at(dry,a*np.sin(2*np.pi*(f*v+5*(1-np.exp(-v*10))))*np.exp(-v*2)*np.clip(v/.004,0,1),sec)
boom(.6,.42);boom(1.5,.3,58)
v=np.arange(int(2.6*R))/R   # glassy hit as the card lands
for f,a in((880,.09),(1318.5,.07),(1760,.05),(2637,.025)): at(dry,a*np.sin(2*np.pi*f*v)*np.exp(-v*2.4)*np.clip(v/.006,0,1),.6)
# the ink runs, and the other name comes up
dry+=band(900,4200)*E(9.8,0,10.6,.06,11.4,.05,12.2,.02,12.5,0)
for i,f in enumerate((440,554.4,659.3,880,1108.7,1318.5)):   # one bright chord that opens as she surfaces, held, no tune
    dry+=.03*np.sin(2*np.pi*f*T+i)*E(10.8+.12*i,0,12.2,1,12.6,.5,14.5,0)
c=chime(9.6,3,.7,1.);c2=chime(14.05,-2,.6,.6)
wet=dry*.5+.62*c+.34*c2;boom2=np.zeros(N);dry_=dry.copy();dry=boom2;boom(12.4,.4,52);dry_+=boom2
n=int(2.4*R);ir=rng.normal(size=n)*np.exp(-np.linspace(0,6.5,n));m=2**int(np.ceil(np.log2(N+n)));w=np.fft.irfft(np.fft.rfft(wet,m)*np.fft.rfft(ir,m),m)[:N];w*=np.abs(wet).max()/np.abs(w).max()
x=dry_+.62*c+.34*c2+.3*w;x*=E(0,1,19.6,1,20.9,0);x=np.tanh(x/np.abs(x).max()*1.25);x=x/np.abs(x).max()*.8
o=wave.open(OUT+'.wav','wb');o.setnchannels(1);o.setsampwidth(2);o.setframerate(R);o.writeframes((x*32767).astype('<i2').tobytes());o.close()
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-i',OUT+'.wav','-b:a','96k',OUT+'.mp3'],check=True);os.remove(OUT+'.wav')
