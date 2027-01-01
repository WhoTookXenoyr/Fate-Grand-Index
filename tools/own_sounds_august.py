"""The five sounds of "August" (librorum/own/august) that FGO doesn't have: a creaking board, a lick, a key, a pen and a heartbeat. Made in code.
The sound under her True Name (name.mp3) is made by tools/own_sounds_name.py.

    pip install numpy imageio-ffmpeg && python3 tools/own_sounds_august.py
"""
import os,wave,subprocess,imageio_ffmpeg,numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));D=os.path.join(ROOT,'librorum','own','august','');R=24000;rng=np.random.default_rng(8)
def out(n,x,peak=.85):
    x=np.asarray(x,float);x=x/np.abs(x).max()*peak;w=wave.open(D+n+'.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-i',D+n+'.wav','-b:a','96k',D+n+'.mp3'],check=True);os.remove(D+n+'.wav')
def ring(x,parts):   # what the wood (or the metal) does with a knock: a few tones that die out
    v=np.arange(int(.25*R))/R;h=sum(g*np.sin(2*np.pi*f*v)*np.exp(-v*d) for f,g,d in parts);n=len(x)+len(h);return np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(h,n),n)[:len(x)]
# a board that creaks: it sticks and slips, first slowly, then faster, then slowly again
n=int(1.1*R);T=np.arange(n)/R;f=np.interp(T,[0,.25,.6,.85,1.1],[38,85,150,95,40])*(1+.05*np.sin(2*np.pi*7*T));ph=np.cumsum(f)/R;k=np.flatnonzero(np.diff(np.floor(ph)));x=np.zeros(n);x[k]=rng.uniform(.6,1,len(k))
out('creak',ring(x,((310,.8,60),(540,1,55),(910,.8,70),(1480,.45,90),(2300,.2,120)))*np.interp(T,[0,.06,.35,.7,1,1.1],[0,.6,1,.8,.3,0]))
# a lick: a wet, narrow band of noise that goes up, with bubbles in it
n=int(.55*R);T=np.arange(n)/R;z=rng.normal(size=n);x=np.zeros(n);a=b=0.
for i in range(n):
    w=2*np.pi*(500+1900*(i/n)**1.6)/R;r=.965;y=z[i]+2*r*np.cos(w)*a-r*r*b;b,a=a,y;x[i]=y
x*=np.sin(np.pi*np.clip(T/.5,0,1))**.7*(.55+.45*np.sign(np.sin(2*np.pi*np.cumsum(18+30*T)/R)));x=np.convolve(x,np.ones(24)/24,'same')*.5+x*.5;i=int(.47*R);v=np.arange(int(.03*R))/R;x[i:i+len(v)]+=np.abs(x).max()*1.2*np.sin(2*np.pi*(700+9000*v)*v)*np.exp(-v*120)
out('lick',x)
# a key: two small hits, the second one lower
n=int(.5*R);x=np.zeros(n)
for at,g in((.02,.5),(.05,.25),(.21,1),(.235,.4)): i=int(at*R);x[i:i+30]+=g*rng.normal(size=30)*np.exp(-np.linspace(0,5,30))
out('key',ring(x,((420,.9,75),(1250,.7,90),(2650,.6,110),(4300,.4,140))))
# a pen on old paper: three short strokes of a dry, thin hiss
n=int(.75*R);T=np.arange(n)/R;z=np.fft.rfft(rng.normal(size=n));f=np.fft.rfftfreq(n,1/R);x=np.fft.irfft(z*np.exp(-((f-4300)/1900)**2),n);e=sum(g*np.sin(np.pi*np.clip((T-a)/d,0,1))**.6 for a,d,g in((.02,.2,.8),(.25,.13,.6),(.42,.27,1.)));out('scratch',x*e*(.6+.4*np.sin(2*np.pi*np.cumsum(60+50*np.sin(T*17))/R)),.6)
# a heartbeat: two soft, low knocks, the second one smaller. It has no sharp start, so it doesn't make you jump
n=int(1.*R);T=np.arange(n)/R;x=np.zeros(n)
for a,g,f0 in ((.03,1.,62.),(.31,.62,74.)): u=np.clip(T-a,0,None);p=2*np.pi*np.cumsum(f0+34*np.exp(-u/.03))/R;x+=g*(np.sin(p)+.35*np.sin(2*p)+.12*np.sin(3*p))*(1-np.exp(-u/.014))*np.exp(-u/.075)*(T>a)
out('heart',x,.6)
