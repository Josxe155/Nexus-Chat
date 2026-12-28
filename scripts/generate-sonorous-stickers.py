import io,math,random,struct,wave,zlib
from pathlib import Path
base=Path('public/expressions')
rate=16000
def effect(kind):
 rng=random.Random(kind);dur=.60 if kind!='fiesta' else .8
 frames=[]
 for n in range(int(rate*dur)):
  t=n/rate;env=min(1,t/.012)*max(0,1-t/dur)**2
  if kind=='hola':
   x=.26*math.sin(2*math.pi*(500*t+260*t*t))*math.exp(-4*t)+.09*rng.uniform(-1,1)*math.exp(-30*t)
  elif kind=='gracias':
   x=.22*math.sin(2*math.pi*(700*t-320*t*t))*math.exp(-5*t)+.12*math.sin(2*math.pi*1320*t)*math.exp(-10*t)
  else:
   x=sum(.18*rng.uniform(-1,1)*math.exp(-38*(t-a)) for a in (0,.15,.30) if t>=a)+.09*math.sin(2*math.pi*620*t)*math.exp(-5*t)
  frames.append(struct.pack('<h',int(max(-.8,min(.8,x*env))*32767)))
 b=io.BytesIO()
 with wave.open(b,'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate);f.writeframes(b''.join(frames))
 return b.getvalue()
for name in ['hola','gracias','fiesta']:
 p=(base/(name+'.png')).read_bytes();assert p[-8:-4]==b'IEND'
 payload=effect(name);chunk=b'nxAu'+payload;chunk=struct.pack('>I',len(payload))+chunk+struct.pack('>I',zlib.crc32(chunk))
 (base/('nexus-sonoro-'+name+'.png')).write_bytes(p[:-12]+chunk+p[-12:])
