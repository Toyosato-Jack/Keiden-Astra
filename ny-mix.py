"""Render the instrumental overdub against the supplied 210 s vocal master."""
import subprocess as sub
import numpy as np

sr=44100
original=np.frombuffer(sub.check_output(['ffmpeg','-v','error','-i','last-train.mp3','-ar',str(sr),'-ac','2','-f','f32le','-']),np.float32).reshape(-1,2)
layer=np.zeros_like(original)
random=np.random.default_rng(2027)
def add(t,pcm,pan=0):
    i=int(t*sr)
    for c in range(2):
        dst=layer[i:i+len(pcm),c]
        dst+=pcm[:len(dst)]*np.sqrt(.5+(c-.5)*pan)
def koto(t,n,amp,pan,bend=0):
    x=np.arange(2*sr)/sr
    f=440*2**((n-69)/12)
    phase=2*np.pi*f*np.cumsum(1+.014*np.exp(-x*58)+bend*.055*np.exp(-((x-.29)/.09)**2))/sr
    y=sum(np.sin(phase*h*(1+.00013*h*h))*a*np.exp(-x*(2.05+h*.37)) for h,a in enumerate([0,1,.64,.37,.19,.21,.1,.05,.1,.038]))
    y+=.082*np.exp(-x*100)*random.normal(size=len(x))
    add(t,y*amp*np.minimum(x*850,1),pan)
def taiko(t,amp):
    x=np.arange(sr)/sr
    phi=2*np.pi*(61*x-2.1*np.exp(-x*21))
    skin=np.sin(phi)+.57*np.sin(1.53*phi)*np.exp(-4*x)+.33*np.sin(2.17*phi)
    add(t,amp*np.minimum(450*x,1)*(skin*np.exp(-5.8*x)+.2*random.normal(size=len(x))*np.exp(-145*x)))
def suzu(t,amp):
    x=np.arange(sr*2)/sr
    y=sum(np.sin(2*np.pi*x*f)*np.exp(-x*(f/1480)) for f in (1760,1765,2656,3634,4644,6490))
    add(t,y*amp*np.minimum(180*x,1),.62)
# Accent a note already present in the accompaniment. Keep the high register clear of the voice.
pent=[62,64,65,69,70,72,74,76,77,81,82,84,86]
def harmony(t):
    x=original[int(sr*t):int(sr*(t+1.42)):2].mean(1)
    f=np.abs(np.fft.rfft(np.hanning(len(x))*x,sr))
    def strength(n):
        hz=440*2**((n-69)/12)
        return sum(f[round(1.98*hz*o):round(2.02*hz*o)+1].max() for o in (.25,.5,1))
    return sorted(sorted(pent[:5]+[72],key=strength,reverse=True)[:3])
for i in range(139):
    t=i*1.5
    a,b,c=harmony(t)
    intro=t<12 or 90<=t<108 or t>=174
    refrain=48<=t<87 or 120<=t<150 or 162<=t<180
    amp=(.092 if intro else .061 if refrain else .044)*min(1,(210-t)/7)
    if i%2==0 or intro:
        koto(t,a-12,amp,-.33)
        koto(t+.038,b,amp*.77,.22)
        koto(t+.083,c+12,amp*.69,.45,1)
    else: koto(t,b,amp*.94,.16)
    if intro or refrain or i%4==3:
        for j,n in enumerate([a+12,b+12,c+12]):
            koto(t+.75+j*.1875,n,amp*(.82-j*.16),.55-.4*j)
    if i%8==7 and t<205:
        for j,n in enumerate([c+12,b+12,a+12,c,b,a]):
            koto(t+1.22+j*.045,n,amp*.43,-.58+j*.18)
    if i%8==0: suzu(t,.031)
    if t<201:
        taiko(t,.127 if i%2==0 else .081)
        if refrain or i%4==3:
            taiko(t+1.125,.066)
            taiko(t+1.313,.045)
for offset,amount in [(.181,.16),(.372,.13),(.564,.07)]:
    delay=round(offset*sr)
    layer[delay:]+=amount*layer[:-delay,::-1]
out=np.tanh(original*.94+layer*1.15)
sub.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-b:a','192k','-metadata','title=明日ゆきの切符（正月MIX）','-metadata','artist=競電 ／ VOICEVOX Nemo（女声2・女声1）','ny-song.mp3'],input=out.astype('f4').tobytes(),check=True)
