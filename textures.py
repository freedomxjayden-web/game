from PIL import Image,ImageOps,ImageEnhance
from pathlib import Path
for f in Path('art').glob('*.jpg'):
 im=Image.open(f)
 if 'Diffuse' in f.name:
  im=ImageOps.grayscale(im)
  if 'rusty' in f.name: im=im.point(lambda x: min(250,90+x*.85))
  else: im=ImageEnhance.Contrast(im).enhance(1.32)
 im.save('public/'+str(f),quality=89,subsampling=0)
f=open('art/sky.hdr','rb')
while not f.readline().startswith(b'-Y'):pass
pixel=bytearray();w=2048
for y in range(1024):
 assert f.read(4)==bytes((2,2,8,0))
 channels=[]
 for c in range(4):
  line=bytearray()
  while len(line)<w:
   n=f.read(1)[0]
   line.extend(f.read(1)*(n-128) if n>128 else f.read(n))
  channels.append(line)
 for r,g,b,e in zip(*channels):
  k=2**(e-136)*.55
  for val in (r,g,b):
   a=val*k
   pixel.append(int(255*(a/(1+a))**.48))
im=Image.frombytes('RGB',(2048,1024),bytes(pixel))
im=ImageEnhance.Contrast(im).enhance(1.24)
im.save('public/art/clouds.jpg',quality=92)
im.resize((650,325)).save('/tmp/sky.jpg')
