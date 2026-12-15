# Acoustic features per junction for the short-waqf study. Local only; reads recordings, writes numbers.
import json, sys, wave, numpy as np
SR=16000; HOP=320; WIN=512
def lcg_pad(x):
    seed=12345; z=int(round(0.4*SR)); n=len(x)+2*z
    y=np.empty(n,dtype=np.float32)
    for i in range(n):
        seed=(seed*1103515245+12345)&0x7fffffff; y[i]=(seed/0x7fffffff-0.5)*2e-4
    y[z:z+len(x)]=x; return y
_NOISE=np.load('/home/user/wq/noise.npy') if __import__('os').path.exists('/home/user/wq/noise.npy') else None
def noise(n):
    global _NOISE
    if _NOISE is None or len(_NOISE)<n:
        m=max(n,16000*700); a=np.empty(m,dtype=np.float32); seed=12345
        for i in range(m):
            seed=(seed*1103515245+12345)&0x7fffffff; a[i]=(seed/0x7fffffff-0.5)*2e-4
        _NOISE=a
    return _NOISE[:n]
def load(f,padded):
    w=wave.open(f); x=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(np.float32)/32768
    if padded:
        z=int(round(0.4*SR)); y=noise(len(x)+2*z).copy(); y[z:z+len(x)]=x; return y,x
    return x,x
win=np.hanning(WIN).astype(np.float32); FR=np.fft.rfftfreq(WIN,1/SR)
BANDS=[(0,300),(300,1000),(1000,4000),(4000,8001)]
def spec(x):
    n=1+max(0,(len(x)-WIN)//HOP)
    idx=np.arange(WIN)[None,:]+HOP*np.arange(n)[:,None]
    X=np.abs(np.fft.rfft(x[idx]*win,axis=1))**2+1e-12
    return X
def frame_feats(X):
    tot=10*np.log10(X.sum(1))
    bands=np.stack([10*np.log10(X[:,(FR>=a)&(FR<b)].sum(1)) for a,b in BANDS],1)
    flat=np.exp(np.mean(np.log(X[:,FR>100]),1))/np.mean(X[:,FR>100],1)
    cen=(X*FR).sum(1)/X.sum(1)
    return tot,bands,flat,cen
