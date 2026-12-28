# realistic single-stroke handwriting for the demo pages (photographs only)
# needs: pip install Hershey-Fonts   (in a cloud workspace add --break-system-packages)
import json, math, random, os
from HersheyFonts import HersheyFonts
random.seed(7)
f = HersheyFonts(); f.load_default_font('scripts'); f.normalize_rendering(26)
g = HersheyFonts(); g.load_default_font('futural'); g.normalize_rendering(24)
def text(s, x, y, size=1.0, colour='ink', width=1.35, font=f, slant=0.0):
    out=[]; wob=random.random()*6
    for st in font.strokes_for_text(s):
        pts=[]; st=list(st)
        # resample
        P=[]
        for i in range(len(st)-1):
            (x0,y0),(x1,y1)=st[i],st[i+1]; d=math.hypot(x1-x0,y1-y0); n=max(1,int(d/2.2))
            for k in range(n): P.append((x0+(x1-x0)*k/n,y0+(y1-y0)*k/n))
        P.append(st[-1])
        for i,(px,py) in enumerate(P):
            X=x+px*size+slant*py*size+math.sin((px+wob)/19)*0.8+random.uniform(-.18,.18)
            Y=y-py*size+math.sin((px+wob)/33)*1.6+random.uniform(-.18,.18)
            pr=0.45+0.25*math.sin(min(1,i/max(1,len(P)-1))*math.pi)
            pts+= [round(X,1),round(Y,1),round(pr,2)]
        if len(pts)>=6: out.append(dict(tool='pen',colour=colour,width=width,pts=pts))
    return out
def poly(pts, colour='ink', width=1.35, tool='pen', jit=.3):
    P=[]
    for i in range(len(pts)-1):
        (x0,y0),(x1,y1)=pts[i],pts[i+1]; d=math.hypot(x1-x0,y1-y0); n=max(1,int(d/6))
        for k in range(n): P.append((x0+(x1-x0)*k/n,y0+(y1-y0)*k/n))
    P.append(pts[-1]); out=[]
    for (a,b) in P: out+=[round(a+random.uniform(-jit,jit),1),round(b+random.uniform(-jit,jit),1),.55]
    return dict(tool=tool,colour=colour,width=width,pts=out)
def box(x,y,w,h,c='ink',wd=1.35): return poly([(x,y),(x+w,y),(x+w,y+h),(x,y+h),(x,y)],c,wd)
def arrow(x0,y0,x1,y1,c='ink',w=1.35):
    a=math.atan2(y1-y0,x1-x0); L=11
    return [poly([(x0,y0),(x1,y1)],c,w), poly([(x1-L*math.cos(a-.45),y1-L*math.sin(a-.45)),(x1,y1),(x1-L*math.cos(a+.45),y1-L*math.sin(a+.45))],c,w)]
LD=28
def y(line): return 23+LD*line+17
pages={}
def pg(name, *parts):
    S=[]
    for p in parts: S += p if isinstance(p,list) else [p]
    pages[name]=S
def lines(start, rows, x=58, colour='blue', size=.86, width=1.35):
    out=[]
    for i,r in enumerate(rows): out+=text(r,x,y(start+i),size,colour,width)
    return out
def mark(x,yy,w,c='amber'): return poly([(x,yy),(x+w,yy)],c,14,'marker',.2)
def sine(x,yy,w,a,per,c,wd=1.6,ph=0): return poly([(x+i,yy-a*math.sin(i/per*2*math.pi+ph)) for i in range(0,w,4)],c,wd)
pg('mos1',
   text('MOSFET as a switch',58,y(1),1.12,'ink',2.2), mark(56,y(1)-6,270),
   lines(3,['Cut-off:  VGS < Vth  ->  no channel','Linear:  VDS < VGS - Vth','Saturation:  VDS > VGS - Vth']),
   text('ID = k/2 (VGS - Vth)^2 (1 + L VDS)',90,y(7),.95,'red',1.6), box(78,y(6)-6,430,44,'red',1.35),
   lines(9,['k depends on W/L  and  the oxide.','Bigger W -> more current, more area.']),
   arrow(110,y(24),110,y(13)), arrow(110,y(24),560,y(24)),
   text('ID',74,y(13)+6,.8,'ink'), text('VDS',566,y(24)+6,.8,'ink'),
   [poly([(110+i, y(24)-h*(1-math.exp(-i/60.0))-i*.03*h/60) for i in range(0,430,5)],c,1.9) for h,c in ((70,'green'),(140,'blue'),(230,'violet'))],
   text('VGS = 1.2 V',430,y(22)-4,.62,'green',.85), text('1.8 V',470,y(19)-12,.62,'blue',.85), text('2.5 V',470,y(16)-14,.62,'violet',.85),
   lines(26,['Why flat? the channel pinches off near','the drain, extra VDS falls across the gap.'],colour='ink'),
   text('Ask in class: short channel?',58,y(29),.86,'red',1.35))
pg('mos2',
   text('CMOS inverter',58,y(1),1.12,'ink',2.2),
   box(250,y(4),70,60), box(250,y(9),70,60), arrow(285,y(4)-34,285,y(4)), poly([(285,y(4)+60),(285,y(9))]), poly([(285,y(9)+60),(285,y(13))]),
   text('PMOS',338,y(5)+6,.8,'blue'), text('NMOS',338,y(10)+6,.8,'blue'), text('VDD',262,y(2)+16,.8,'red'),
   arrow(150,y(8)-6,246,y(8)-6), text('IN',120,y(8),.8), arrow(285,y(8)-6,440,y(8)-6), text('OUT',446,y(8),.8),
   lines(15,['Only one transistor is on at a time,','so no steady current  ->  low power.','Power is spent while switching:']),
   text('P = a C V^2 f',120,y(19),1.05,'red',1.6), mark(116,y(19)-6,170,'green'))
pg('mos3', text('Timing',58,y(1),1.12,'ink',2.2), lines(3,['setup time  +  hold time','critical path sets the clock']),
   poly([(80,y(9)),(140,y(9)),(140,y(7)),(220,y(7)),(220,y(9)),(300,y(9)),(300,y(7)),(380,y(7)),(380,y(9)),(460,y(9)),(460,y(7)),(540,y(7))],'blue',1.9),
   poly([(80,y(12)),(190,y(12)),(202,y(10)),(350,y(10)),(362,y(12)),(540,y(12))],'green',1.9), text('CLK',36,y(8)+6,.7), text('D',46,y(11)+6,.7))
pg('dig1', text('K-map and minimisation',58,y(1),1.1,'ink',2.2),
   [box(150+c*60,y(4)+r*42,60,42) for r in range(4) for c in range(4)],
   [t for r in range(4) for c in range(4) for t in text('10110100111001101'[r*4+c],172+c*60,y(5)+r*42+4,.8,'blue')],
   poly([(146,y(4)-4),(274,y(4)-4),(274,y(4)+88),(146,y(4)+88),(146,y(4)-4)],'red',2.2),
   lines(13,['Group in 1, 2, 4, 8.','Bigger group  ->  fewer inputs.','F = B D + A C']))
pg('ppg1', text('Pulse signal: AC on a big DC',58,y(1),1.05,'ink',2.2), arrow(80,y(12),80,y(4)), arrow(80,y(12),600,y(12)),
   poly([(80+i, y(7)-26*math.sin(i/80*2*math.pi)-9*math.sin(i/40*2*math.pi+1)) for i in range(0,490,4)],'red',2.0),
   poly([(80,y(9)+10),(590,y(9)+10)],'blue',1.2), text('DC level',470,y(9)+4,.62,'blue',.85),
   lines(14,['AC is about 1 percent of the DC part.','Take the DC away first, then amplify.','Loop must be slow: below 0.5 Hz.']), mark(56,y(15)-6,360))
pg('mtg1', text('Meeting notes',58,y(1),1.1,'ink',2.2), lines(3,['1. send the figure list','2. repeat the noise test','3. fix the table on page 4'],colour='ink'), poly([(40,y(3)-8),(48,y(3)),(60,y(3)-20)],'green',2.6), poly([(40,y(4)-8),(48,y(4)),(60,y(4)-20)],'green',2.6))
pg('short', text('Sum up',58,y(1),1.1,'ink',2.2), lines(3,['saturation = current flat','P = a C V^2 f','setup + hold -> clock']))
pg('work', text('find ID at VGS = 1.8 V',58,y(1),.95,'ink',1.6), lines(3,['= 0.5 x 200u x (1.8 - 0.5)^2','= 169 uA']), poly([(56,y(5)),(200,y(5))],'red',1.6))
OUT=os.environ.get('MARGIN_SHOTS','/tmp/margin-shots'); os.makedirs(OUT,exist_ok=True)
json.dump(pages,open(OUT+'/hand.json','w'))
print({k:len(v) for k,v in pages.items()})
