# Abdullaah (216 ayahs, fawazahmed0/quran-audio): loudness of the mono downmix 0.5(L+R) that our harness and the app's upload path make,
# against the left channel alone, per recording; and the L/R correlation of one original (100:11). Audio stays local.
import numpy as np,wave,glob,os,subprocess,json
def rd(f):
    w=wave.open(f);return np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float64)/32768
db=lambda x:20*np.log10(max(np.sqrt((x**2).mean()),1e-9))
rows=[]
for f in sorted(glob.glob('/home/user/hadr/abdL/Abdullaah-*.wav')):
    n=os.path.basename(f); m=rd('/home/user/hadr/audio/'+n); l=rd(f)
    rows.append((n[:-4],round(db(m),1),round(db(l),1),round(db(m)-db(l),1)))
d=np.array([r[3] for r in rows])
print('recordings',len(rows),'mono-minus-left dB: median',np.median(d),'max',d.max(),'min',d.min(),'count below -10 dB',int((d<-10).sum()))
# Maher for comparison (his originals are not re-decoded; give mono loudness only)
mm=[db(rd(f)) for f in glob.glob('/home/user/hadr/audio/Maher_AlMuaiqly-*.wav')]
am=[r[1] for r in rows]
print('mono loudness dBFS: Abdullaah median',round(float(np.median(am)),1),' Maher median',round(float(np.median(mm)),1))
# one original, both channels
raw=subprocess.run(['ffmpeg','-loglevel','error','-i','/home/user/abst/abdl/orig.bin','-f','s16le','-ac','2','-ar','44100','-'],capture_output=True).stdout
x=np.frombuffer(raw,np.int16).astype(np.float64).reshape(-1,2)/32768
L,R=x[:,0],x[:,1]
print('100:11 original: channels 2; L rms dB',round(db(L),1),'R',round(db(R),1),'mid 0.5(L+R)',round(db((L+R)/2),1),'side 0.5(L-R)',round(db((L-R)/2),1),'corr(L,R)',round(float(np.corrcoef(L,R)[0,1]),3))
json.dump(rows,open('/home/user/item3/stereo-rows.json','w'))
