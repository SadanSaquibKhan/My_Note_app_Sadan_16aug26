# lay several photographs side by side for looking at
import sys, os
OUT=os.environ.get("MARGIN_SHOTS","/tmp/margin-shots")
from PIL import Image, ImageDraw
out=sys.argv[1]; cw=int(sys.argv[2]); fs=sys.argv[3:]
ims=[]
for f in fs:
    p=f if f.startswith('/') else OUT+'/'+f+'.png'
    im=Image.open(p).convert('RGB'); r=cw/im.size[0]; ims.append((f.split('/')[-1],im.resize((cw,int(im.size[1]*r)),Image.LANCZOS)))
H=max(i.size[1] for _,i in ims)+18; S=Image.new('RGB',(len(ims)*(cw+8),H),'#888'); d=ImageDraw.Draw(S)
for k,(n,i) in enumerate(ims): S.paste(i,(k*(cw+8),18)); d.text((k*(cw+8)+4,3),n,fill='white')
S.save(OUT+'/'+out+'.png'); print(S.size)
