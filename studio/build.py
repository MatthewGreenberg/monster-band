"""Dayglow. Run with Blender --background --factory-startup --python studio/build.py"""
import bpy, math, os, random
from math import sin,cos,pi,radians,sqrt
from mathutils import Vector as V, Matrix
here=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D=bpy.data
S=D.scenes.get("Dayglow • Take 01")
if not S:
 S=D.scenes.new("Dayglow • Take 01")
bpy.context.window.scene=S
if bpy.context.mode!='OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
for o in list(S.objects):
 if o.get('dg'):D.objects.remove(o,do_unlink=True)
def section(name):
 global C
 C=D.collections.get(name) or D.collections.new(name)
 if C.name not in S.collection.children:S.collection.children.link(C)
section('DG 01 • Vox')
def add(name,data=None,p=None,at=(0,0,0)):
 o=D.objects.new(name,data); C.objects.link(o);o['dg']=1;o.parent=p;o.location=at
 if data==None:o.empty_display_size=7
 return o
def material(name,h,metal=0,rough=.48):
 m=D.materials.get("DG_"+name) or D.materials.new("DG_"+name)
 c=[(v/255/12.92 if v<=10 else ((v/255+.055)/1.055)**2.4) for v in bytes.fromhex(h)]+[1.]
 m.diffuse_color=c;m.use_nodes=True
 bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 for k,v in [('Base Color',c),('Roughness',rough),('Metallic',metal)]:bs.inputs[k].default_value=v
 return m
milk=material('Cloud','e3ebff'); ink=material('Pupil','19200f',0,.52);dark=material('Licorice','101820',.1)
white=material('Ice','f4f2ff');blue=material('Indigo','375ec5');red=material('Papaya','ff5329');gold=material('Saffron','ffb827')
cream=material('Apricot','ffc184');pink=material('Bubblegum','f5acca');lilac=material('Lilac','ffc0df');rose=material('Berry','c54e79')
chrome=material('Chrome','c0cedd',.94,.146); brass=material('Brass','eda657',.73,.32); black=material('Rubber','222231',.2)
tan=material('Maple','df8b37',.14,.29);brown=material('Walnut','69312c'); drum=material('Lacquer','df5727',.36,.18)
def geo(name,p,verts,faces,m,at=(0,0,0),smooth=True):
 mesh=D.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 if smooth:mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
 mesh.materials.append(m);return add(name,mesh,p,at)
def grid(name,p,rows,m,at=(0,0,0),closed=False):
 n=len(rows[0]);h=len(rows)
 return geo(name,p,[a for r in rows for a in r],[(j*n+i,j*n+(i+1)%n,((j+1)%h)*n+(i+1)%n,((j+1)%h)*n+i) for i in range(n) for j in range(h if closed else h-1)],m,at)
def sp(x,e):return math.copysign(abs(x)**e,x)
def orb(p,name,at,d,m,e=1,n=28,pear=0,fur=0):
 a,b,c=d
 rows=[]
 for j in range(n//2+1):
  t=pi*(j/n*2-.5); z=sp(sin(t),e);r=max(.0001,cos(t)**e)*(1-pear*z)
  rows.append([(a*r*cos(i*2*pi/n),b*r*sin(i*2*pi/n),c*z) for i in range(n)])
 o=grid(name,p,rows,m,at)
 if fur:o['pile']=fur
 return o
def bevel(o,r):
 if r:
  b=o.modifiers.new("Edge roll","BEVEL");b.width=r;b.segments=4;b.harden_normals=True
 return o
def box(p,name,at,d,m,r=0):
 a,b,c=[v/2 for v in d]
 return bevel(geo(name,p,[(x,y,z) for z in [-c,c] for x,y in [(-a,-b),(a,-b),(a,b),(-a,b)]],[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,4+i) for i in range(4)],m,at,False),r)
def lathe(p,name,at,profile,m,n=40):
 return grid(name,p,[[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),z) for i in range(n)] for r,z in profile],m,at)
def rod(p,a,b,r,m,name='Pin',n=16):
 a=V(a);b=V(b);v=b-a;l=v.length/2;q=min(l*.2,r*.18)
 o=lathe(p,name,(a+b)/2,[(0,-l),(r-q,-l),(r,-l+q),(r,l-q),(r-q,l),(0,l)],m,n)
 o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return o
def hoop(p,name,at,R,r,m):
 return lathe(p,name,at,[(R+r*cos(i*pi/5),r*sin(i*pi/5)) for i in range(11)],m,56)
def sweep(p,name,path,radii,m,n=14):
 rows=[];v=None;path=list(map(V,path))
 for i,q in enumerate(path):
  t=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
  if not v:v=t.orthogonal()
  u=v.cross(t).normalized();v=t.cross(u).normalized()
  r=radii[i] if type(radii)==list else radii
  rows.append([q+r*(cos(j*2*pi/n)*u+sin(j*2*pi/n)*v) for j in range(n)])
 return grid(name,p,rows,m)
# Two black shells roll over the stationary cornea. Keeping the
# ellipsoidal scale on the parent lets the hinges rotate in unit space.
velvet=material('Velvet','111119',0,.77)
def eyelids(eye,id,side,s):
 pivot=add(id+'Blink'+str(side),None,eye)
 pivot.scale=(23.91*s,26.95*s,22.69*s)
 for top in (True,False):
  # The rim curves slightly lower in the middle, making a soft crease.
  span=133 if top else 99
  direction=-1 if top else 1
  arc=[(0,1.001),(.68,1.016),(1.92,1.021),(3.48,1.012),(5.32,1)]
  arc+=[(6+(span-6)*k/28,1) for k in range(29)]
  verts=[];faces=[];cols=49
  for j,(d,r) in enumerate(arc):
   for i in range(cols):
    lat=(i/(cols-1)-.5)*pi*.999
    bulge=cos(lat)
    start=(-21 if top else 201)-12*(1-bulge**2)
    theta=radians(start+direction*d)
    radius=bulge*(r if top else r*.989)
    verts.append((sin(lat),-radius*sin(theta),radius*cos(theta)))
    if i and j:
     b=j*cols+i
     face=(b-cols-1,b-cols,b,b-1)
     faces.append(face if top else face[::-1])
  lid=geo(id+('LidUpper' if top else 'LidLower')+str(side),pivot,verts,faces,velvet)
  lid['sweep']=radians(139 if top else -84)
  # Matte black leading seam with a soft light-catching bevel.
  shades=[.02,.02,.035,.17,.57,1.43,1.08] if top else [.02,.04,.22,.94,1.65,1.16]
  colors=lid.data.color_attributes.new(name='Fold',type='FLOAT_COLOR',domain='POINT')
  for k,c in enumerate(colors.data):
   row=k//cols
   w=shades[row] if row<len(shades) else 1
   c.color=(w,w,w,1)
  lid.data.color_attributes.active_color=colors
def face(p,id,y,z,s,smile,teeth=False):
 f=add(id+'Face',None,p,(0,y,z));f.rotation_euler.x=-.31
 for side in [-1,1]:
  eye=add(id+'Eye'+str(side),None,f,(side*24*s,0,0))
  orb(eye,'Porcelain',(0,0,0),(23.6*s,21*s,22.3*s),milk,n=40)
  orb(eye,id+'Iris'+str(side),(0,-18.7*s,0),(15.25*s,5.2*s,13.3*s),ink,n=40)
  eyelids(eye,id,side,s)
 w,h,g=smile
 rows=[]
 for j in range(2):
  for i in range(41):
   t=i/20-1;b=max(0,1-t*t)
   rows.append((w*t,-1+10*t*t,-g-(h*b**.56 if j==1 else h*.42*b**.72)))
 mouth=geo(id+'Smile',f,rows,[(i,i+41,i+42,i+1) for i in range(40)],ink)
 for pt in mouth.data.vertices:pt.co.z+=g
 mouth.location.z=-g
 mod=mouth.modifiers.new('Inset','SOLIDIFY');mod.thickness=27 if id in ('Vox','Bass') else 16;bevel(mouth,1.4)
 if teeth:
  for a in [-1,1]:box(f,'MilkTooth',(a*20,-5,-g-9),(12,7,14),white,2).rotation_euler.y=-a*.14
 return f
def body(id,x,y,yaw,z,d,m,e,pear,fur,feet):
 base=add(id,None,None,(x,y,0));base.rotation_euler.z=radians(yaw)
 p=add(id+'Torso',None,base)
 core=orb(p,id+'Coat',(0,0,z),d,m,e,64,pear,fur)
 for i in [-1,1]:
  if id!='Bass':
   r=feet; orb(base,id+'Boot',(i*r*1.08,-15,r*.89),(r,1.21*r,r*.86),m,.79,28,0,10)
  else:
   shoe=add('Sneaker',None,base,(i*46,-23,0));shoe.rotation_euler.z=i*.16
   orb(shoe,'Sole',(0,0,6),(22,36,6),cream,.57)
   orb(shoe,'Suede',(0,0,18),(21.7,35,15),tan,.65)
   for j in range(3):sweep(shoe,'Lace',[(k,-18+j*8,33-.018*k*k) for k in range(-15,16,3)],1.7,white)
 return base,p
vox,v=body('Vox',-72,-425,0,273,(106,88,187),white,.73,.035,56,44)
face(v,'Vox',-79,433,1.065,(54,40,24))
section('DG 02 • Keys')
keys,k=body('Keys',-389,-119,32,166,(78,69,139),blue,.77,.015,11,29)
kf=face(k,'Keys',-65,242,.90,(43,18,28),True)
for i in [-1,1]:
 eye=add('Rim',None,kf,(i*22.9-4.7,-18,5.9));hoop(eye,'Vintage',(0,0,0),22.8,1.55,brass).rotation_euler.x=pi/2
 rod(eye,(i*22,0,0),(i*56,87,-11),1.0,brass)
 # Soft keratin horns. The centerline hooks in toward the crown, then rolls forward.
 anchor=add('Horn'+('L' if i<0 else 'R'),None,k,(i*52,-12,262))
 ctrl=[(0,5,0,15),(5,4,11,18),(12,3,23,20.6),(16,2,37,20.4),
       (17,1,53,18.7),(14,-2,65,16),(8,-5,74,12.8),(3,-6,81,8.1),
       (-.5,-6,86,4.8),(-3,-5.5,90,.12)]
 samples=[]
 for j in range(len(ctrl)-1):
  a0,b0,c0,d0=[V(ctrl[max(0,min(len(ctrl)-1,j+l))]) for l in [-1,0,1,2]]
  for l in range(6):
   t=l/6
   samples.append(.5*(2*b0+(c0-a0)*t+(2*a0-5*b0+4*c0-d0)*t*t+(3*b0-a0-3*c0+d0)*t**3))
 samples.append(V(ctrl[-1]))
 pts=[V((i*x,y+(14 if i>0 else 3)*max(0,(z-40)/50)**1.4,z)) for x,y,z,r in samples]
 rows=[]
 for j,q in enumerate(pts):
  t=(pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized()
  u=V((0,1,0)).cross(t).normalized();vv=t.cross(u)
  # Shallow growth rings soften toward the polished tip.
  r=samples[j][3]*(1-.021*sum(math.exp(-((j-h)/1.4)**2) for h in [13,23,32]))
  rows.append([q+r*(u*cos(a)+vv*.93*sin(a)) for a in [l*pi/24 for l in range(48)]])
 horn=grid('HoneyHorn'+str(i),anchor,rows,material('Horn','ffd0a0',.025,.41))
 anchor.rotation_euler=(.028*i,-i*.051,-.087*i)
rod(kf,(-9.7,-19,8.9),(.3,-19,8.9),1.7,brass)
section('DG 03 • Bass')
bass,a=body('Bass',243,-309,-27,138,(98,79,111),gold,.86,.06,12,22)
face(a,'Bass',-72,208,.96,(11,5,29))
# Slouch beanie. The folded ribbed band locks to the forehead, and the
# knitted dome pivots inside the fold so its soft top can lag the beat.
beanie=add('Beanie',None,a,(7,4,224));beanie.rotation_euler=(-.245,.083,-.038)
merino=material('Merino','ec759c',0,.97)
cashmere=material('Cashmere','ff9bb4',0,.96)
def woolSurface(name,m,at,profile,cols,fn,pile):
 rows=[[fn(2*pi*i/cols,*values) for i in range(cols)] for values in profile]
 cloth=grid(name,beanie,rows,m,at)
 cloth['pile']=pile
 return cloth
def ribs(u,r,h,thickness):
 wave=cos(52*u+.064*sin(h*.68))
 knit=(1.55*wave-.38*cos(104*u)+.34*sin(h*.96+cos(u*52)*1.8))*thickness
 return ((r+knit)*sin(u),-(.83*r+knit)*cos(u),h+2.1*sin(u-.4)+1.62*cos(2*u-.23))
hem=[(64,15,0),(72,5,0),(78,1,0),(85,-1,.05),(89,0,.21),(92,2,.48),(94,5,.85)]
hem+=[(95+1.12*sin(pi*j/24),6+j,1) for j in range(25)]
hem+=[(94.6,32,.87),(93,34,.62),(90,35.5,.28),(87,35.5,.08),(83,34,0),(80,32,0),(77,29,0),(64,15,0)]
cuff=woolSurface('KnitCuff',cashmere,(0,0,0),hem,364,ribs,4.3)
def bag(u,t):
 z=sin(t*pi/2);radius=cos(t*pi/2)**.77
 r=86*radius*(1+.051*sin(pi*t)+.057*sin(3*pi*t-.47))
 gather=sin(7*u+.4*z)+.3*cos(14*u)
 r+=radius*(.96*cos(44*u+z*.46)+1.02*gather*(.21+z*z*2.4)+.31*sin(t*70+cos(u*44)))
 r+=radius*2.1*sin(t*9.8+sin(u+.5)*2.3)
 x=27*z**2.4+r*sin(u)
 y=15*z**1.5-.84*r*cos(u)
 h=87*z-5.4*z**45+radius*(1.4*cos(2*u)+2*gather*z-9*z*sin(u-.21))
 return (x,y,h)
crown=woolSurface('KnitCrown',merino,(0,0,15),[(j/70,) for j in range(71)],308,bag,6.6)
# Small embroidered four-point glint on a folded cream twill tab.
label=add('Woven label',None,beanie,(95*sin(.39),-81*cos(.39),17))
label.rotation_euler.z=.325
oat=material('Oat','ffdaaf',0,.94)
box(label,'Twill tab',(0,-2,0),(19,4,24),oat,1.9)
for side in [-1,1]:
 for j in range(4):
  rod(label,(side*7.05,-4,4.5*j-8),(side*7.05,-4,4.5*j-5.65),.42,rose,n=8)
for j in range(-8,9):
 h=j*.88
 r=.34+5.9*(1-abs(j)/8)**2.9
 rod(label,(-r,-4.14,h),(r,-4.14,h+.13),.57,rose,n=8)
section('DG 04 • Drums')
drums,d=body('Drums',79,144,-6,204,(88,77,131),red,.72,-.015,12,31)
face(d,'Drums',-72,295,1.02,(26,15,34))
section('DG 05 • Backline')
mic=add('Microphone',None,vox,(0,-123,0))
lathe(mic,'Pedestal',(0,0,0),[(0,1),(47,1),(50,3),(50,6),(46,8),(15,11),(10,17),(0,17)],chrome,64)
rod(mic,(0,0,7),(0,0,266),4.3,chrome)
for z in [14,149,227]:rod(mic,(0,0,z),(0,0,z+22),8,black)
rod(mic,(0,0,234),(0,0,330),10,black)
for z in [240,320,326]:hoop(mic,'Ferrule',(0,0,z),10,1,chrome)
orb(mic,'Grille',(0,0,355),(20,20,25),chrome,n=40)
for j in range(-8,9):
 z=2.6*j;hoop(mic,'Weave',(0,0,355+z),20.2*sqrt(1-(z/25)**2),.65,black)
for j in range(16):
 t=pi*j/16
 sweep(mic,'Wire',[(20.7*cos(t)*cos(u),20.7*sin(t)*cos(u),355+25.6*sin(u)) for u in [i*pi/20 for i in range(41)]],.46,chrome,6)
hoop(mic,'Band',(0,0,355),20,2,chrome)
kb=add('Piano',None,keys,(-32,-151,0));kb.rotation_euler.z=.22
# Slim stage piano. The original key hinges and stand stay at their marks.
alloy=material('RoseAlloy','f2adbe',.78,.195)
bright=material('DiamondCut','fff4e4',.94,.12)
graphite=material('Graphite','242131',.69,.265)
glass=material('SmokeGlass','151427',.39,.105)
pianoBlack=material('PolishedEbony','12121b',.18,.17)
ivory=material('KeyEnamel','fff5e9',.04,.18)
keyWhite=material('Celluloid','ede4df',0,.29)
felt=material('Felt','7f2b46')
led=material('PanelLight','ff8244',0,.28)
diode=next(n for n in led.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
diode.inputs['Emission Color'].default_value=(1,.155,.038,1)
diode.inputs['Emission Strength'].default_value=1.6
def softcase(p,name,at,w,h,depth,cr,roll,m):
 rows=[]
 for angle in [-90,-72,-50,-30,-14,0,0,14,30,50,72,90]:
  bottom=len(rows)<6
  a=radians(angle); inset=roll*(1-cos(a))
  z=(depth/2-roll)*(-1 if bottom else 1)+roll*sin(a)
  r=cr-inset;row=[]
  for i,(u,vv) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
   for j in range(10):
    t=pi/2*(i+j/9)
    row.append((u*(w/2-cr)+r*cos(t),vv*(h/2-cr)+r*sin(t),z))
  rows.append(row)
 rows=[[(x*.9999,y*.9999,z) for x,y,z in rows[0]]]+rows+[[(x*.9999,y*.9999,z) for x,y,z in rows[-1]]]
 rows.insert(0,[(0,0,-depth/2)]*40);rows.append([(0,0,depth/2)]*40)
 return grid(name,p,rows,m,at)
def keyboardBody(kb):
 # The two rubber saddles sit behind the tapered edge, over the X stand.
 for side in (-1,1):
  softcase(kb,'Saddle',(side*115,0,125.8),20,68,13.6,5,2.2,graphite)
  softcase(kb,'Isolator',(side*115,0,131),22,68,2.4,4,.75,dark)
 # Milled undertray. Tuck the lower edge away from the light-catching lip.
 rows=[]
 for z,inset in [(131.8,8.7),(131.8,8.5),(132,7.7),(134,2.8),(135.4,.55),(136,.24),(136.5,.24),(136.5,.5)]:
  row=[]
  for i,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
   for j in range(10):
    a=pi/2*(i+j/9);r=7.5-inset*.55
    row.append(((159-inset-r)*sx+r*cos(a),(40.5-inset-r)*sy+r*sin(a)-1,z))
  rows.append(row)
 grid('Undercut',kb,[[(0,-1,131.8)]*40]+rows+[[(0,-1,136.5)]*40],graphite)
 softcase(kb,'Polished rim',(0,-1,136.65),318,81,.95,7.5,.32,bright)
 softcase(kb,'KeyBed',(0,11.6,137.36),307,55,.74,3,.27,dark)
 # Single U-shaped fascia, open at the playing edge. Radius the two
 # outside corners before cutting the narrow highlights on the rim.
 path=[]
 for x,y,r,first in [(154,34.5,5,0),(-154,34.5,5,90),(-152,-34.5,7,180),(152,-34.5,7,270)]:
  if first==90:path+= [(151.8,39.5),(151.8,-15.6),(-151.8,-15.6),(-151.8,39.5)]
  for i in range(13):
   a=radians(first+90*i/12)
   path.append((x+r*cos(a),y+r*sin(a)))
 n=len(path)
 body=geo('Fascia',kb,[(x,y,z) for z in (137,146.6) for x,y in path],
    [tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],alloy,smooth=False)
 b=body.modifiers.new('Milled edge','BEVEL')
 b.width=1.48;b.segments=5;b.harden_normals=True;b.angle_limit=radians(25)
 body.modifiers.new('Flat panels','WEIGHTED_NORMAL')
 box(kb,'Felt',(0,-15.05,145.6),(302,1.45,2.2),felt,.42)
 # Narrow rail of smoked glass with a polished inset and low-profile controls.
 softcase(kb,'Bezel',(0,-28.4,146.54),295,19.6,.78,4,.32,bright)
 softcase(kb,'Console',(0,-28.4,146.94),293.7,18.3,.58,3.5,.22,glass)
 for i in range(8):
  x=i*15+24
  lathe(kb,'Encoder rim',(x,-28.4,147.16),[(0,0),(4.45,0),(4.56,.34),(4.15,.66),(0,.66)],bright,32)
  lathe(kb,'Encoder',(x,-28.4,147.56),[(0,0),(3.85,0),(3.8,3.4),(3.45,3.9),(0,3.9)],graphite,28)
  rod(kb,(x,-28.4,151.45),(x,-28.4,151.74),3.23,bright,'Dial',28)
  rod(kb,(x,-28.4,151.78),(x+2.9*sin(i*1.66),-28.4+2.9*cos(i*1.66),151.78),.27,dark,'Index',8)
 for i in range(9):
  x=8.35*i-132
  box(kb,'FaderSlot',(x,-28.4,147.33),(1.27,12,.22),dark,.1)
  y=-28.4+3.45*sin(i*1.72)
  box(kb,'Slider',(x,y,148.07),(5.4,2.52,1.52),bright,.47)
  box(kb,'Fader line',(x,y,148.85),(4.55,.4,.1),dark)
 softcase(kb,'Display',(-37,-28.4,147.29),30,12,.54,1.6,.2,pianoBlack)
 for i in range(9):
  h=1.7+6*sin(i*2.16)**2
  # Face the player. The near edge borders the keys, and bars extend toward the audience.
  box(kb,'Signal'+str(i),(-25.4-i*2.85,-24.3-h*.5,147.67),(1.62,h,.31),led,.11)
 for j in range(2):
  for i in range(4):
   box(kb,'Pad',(-11+i*6.55,-31.4+j*6,147.93),(4.85,4.27,1.47),led if (i==2 and j) else graphite,.65)
keyboardBody(kb)
for i in range(29):
 x=10.4*(i-14)
 key=add('Ivory'+str(i),None,kb,(x,-14,145))
 key['keyIndex']=i
 # Narrow waist fits alongside the adjacent accidentals.
 L=-5.08+(3.03 if i>0 and (i-1)%7 not in [2,6] else 0)
 R=5.08-(3.03 if i<28 and i%7 not in [2,6] else 0)
 shape=[(L,0),(R,0),(R,28),(5.08,28),(5.08,52),(-5.08,52),(-5.08,28),(L,28)]
 vs=[(xx,yy,zz) for zz in [-3.5,3.5] for xx,yy in shape]
 faces=[tuple(reversed(range(8))),tuple(range(8,16))]+[(j,(j+1)%8,(j+1)%8+8,j+8) for j in range(8)]
 bevel(geo('Natural',key,vs,faces,ivory,smooth=False),.47)
 if i<28 and i%7 not in [2,6]:
  keyb=add('Ebony'+str(i),None,kb,(x+5.2,-14,148))
  softcase(keyb,'Sharp',(0,13.1,2.6),5.32,26.2,7,1.05,.87,pianoBlack)
for i in [-1,1]:
 for j in [-1,1]:
  rod(kb,(i*116,j*29,5),(-i*116,j*29,120),3.65,black)
 rod(kb,(i*116,-56,5),(i*116,56,5),4.2,chrome)
 for j in [-1,1]:
  rod(kb,(i*116,j*50,5),(i*116,j*58,5),5,black)
  rod(kb,(i*116,j*44,5),(i*116,j*48,5),4.6,brass)
 rod(kb,(0,26*i,62),(0,36*i,62),9,black)
 rod(kb,(0,35*i,62),(0,38*i,62),5,chrome)
# Double-cut bass, with individually modeled frets, strings and tuning machines.
g=add('Mustang',None,bass,(-40,-96,132));g.rotation_euler=(radians(-12),radians(5),0)
def outline(p,name,shape,y,depth,m,r):
 pts=[]
 for i,x in enumerate(shape):
  a,b,c,d=[V(shape[j%len(shape)]) for j in (i-1,i,i+1,i+2)]
  for j in range(5):
   t=j/5;pts.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
 n=len(pts);vs=[(x,k,z) for k in [y-depth/2,y+depth/2] for x,z in pts]
 fs=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
 return bevel(geo(name,p,vs,fs,m,smooth=False),r)
outline(g,'Sunburst',[(-47,0),(-42,-31),(-23,-41),(4,-29),(31,-35),(44,-29),(23,-14),(37,0),(27,16),(54,30),(44,41),(16,39),(-1,31),(-32,42),(-47,25)],0,18,tan,3)
outline(g,'Pickguard',[(-34,4),(-26,-19),(18,-21),(14,-10),(28,0),(11,13),(-6,12),(-26,21)],-10,2,brown,1)
strings=material('Nickel','b6b9b9',.66,.32)
board=material('OiledWalnut','402023',.04,.38)
rod(g,(11,0,0),(155,0,0),8.7,tan,'Neck',32)
box(g,'Rosewood',(82,-8.7,0),(146,5,17.4),board,1.9)
outline(g,'Headstock',[(151,-8),(181,-6),(198,-10),(203,-4),(197,10),(155,9)],0,13,tan,2)
for j in range(21):
 x=154-182*(1-2**(-j/12))
 rod(g,(x,-11.24,-8.2),(x,-11.24,8.2),.46,chrome,'Fret',10)
 if j in [3,5,7,9,12,15,17]:orb(g,'Pearl',(x+3.3,-11.4,0),(.97,.3,.97),keyWhite,n=12)
box(g,'Nut',(154,-12,0),(2.4,3.4,18),cream,.8)
for x in [-9,8]:
 box(g,'Pickup',(x,-12.5,0),(6,4,21),black,1.3)
 for j in range(4):rod(g,(x,-14.5,j*4-6),(x,-15,j*4-6),1,chrome)
box(g,'Bridge',(-26,-12,0),(10,5,22),chrome,1)
for j in range(4):
 x=163+j*10
 rod(g,(x,0,6),(x,0,16),1.18,chrome)
 orb(g,'Tuner',(x,0,16),(3.4,1.7,2.4),chrome,n=16)
 rod(g,(x,-6,4),(x,-16,4),1.78,chrome)
 rod(g,(-27,-14,j*4-6),(-27,-17,j*4-6),1.75,brass)
 sweep(g,'String'+str(j),[(-27+181*k/72,-16.7+2.6*k/72,j*4-6) for k in range(73)]+[(x,-14,4)],.17+j*.055,strings,10)
for x in [-18,-6]:
 rod(g,(x,-10,-20),(x,-16,-20),3.1,brass)
 rod(g,(x,-16,-20),(x,-16.8,-20),2.56,chrome)
kitChrome=material('KitChrome','e3e6f0',.98,.115)
# Matte tubing on the two cymbal stands avoids subpixel mirror glints.
standFinish=material('StandSatin','9394a2',0,.88)
standBS=next(n for n in standFinish.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
standBS.inputs['Specular IOR Level'].default_value=0
def tripod(x,y,h):
 leg=add('Stand',None,drums,(x,y,0))
 rod(leg,(0,0,17),(0,0,h),2.3,standFinish)
 for i in range(3):
  a=2*pi*i/3;b=(37*sin(a),37*cos(a),3)
  rod(leg,(0,0,33),b,2,standFinish);orb(leg,'Foot',b,(4,4,3),black,n=12)
 for z in [28,h-20]:rod(leg,(0,0,z),(0,0,z+7),4.6,black)
hide=material('Calfskin','ffedf2',.05,.56)
snare=material('ApricotPearl','fe853a',.43,.155)
bronze=material('SpunBronze','ffc16c',.93,.238)
def shell(name,at,r,h,tilt,lean=0):
 s=add(name,None,drums,at);s.rotation_euler=(tilt,lean,0)
 # Revolved bearing edges and a gently crowned lacquer finish.
 profile=[(r-1.4,-h),(r-.5,-h+1),(r-.2,-h+4),(r+.12,0),(r-.2,h-4),(r-.5,h-1),(r-1.4,h)]
 lathe(s,'Shell',(0,0,0),profile,snare if name=='RackB' else drum,72)
 for sign in [-1,1]:
  z=sign*h
  lathe(s,'Skin',(0,0,z),[(0,-.52),(r-1,-.52),(r,.1),(r-.6,.85),(r-2,1.1),(0,1.1)],hide,72)
  # Rounded chrome bead over a recessed vertical band and a second, finer return.
  prof=[(r+.22,-5.5),(r+1.02,-5.5),(r+1.39,-5.22),(r+1.51,-4.8),(r+1.47,-4.26),
        (r+1.29,-4.01),(r+.69,-3.51),(r+.53,-3.19),(r+.51,.44),(r+.72,.84),
        (r+1.49,1.38),(r+1.79,1.88),(r+1.78,2.38),(r+1.53,2.85),(r+1.12,3.15),
        (r+.56,3.28),(r-.55,3.26),(r-1.02,3.09),(r-1.29,2.7),(r-1.32,2.13),(r-1.14,-.5)]
  lathe(s,'Rolled hoop',(0,0,z),[(x,sign*y) for x,y in (prof if sign>0 else prof[::-1])],kitChrome,112)
  hoop(s,'Gasket',(0,0,z-sign*5.35),r-.08,.58,brown)
  hoop(s,'Edge',(0,0,z-sign*6.7),r-.24,.33,brass)
 num=8 if r>42 else 6
 for j in range(num):
  alpha=(j+.5)*2*pi/num
  lug=add('Tension',None,s,((r+2.6)*cos(alpha),(r+2.6)*sin(alpha),0));lug.rotation_euler.z=alpha
  for sign in [-1,1]:
   z=sign*h
   rod(lug,(0,0,z+sign*1.8),(0,0,z-sign*13),.71,kitChrome)
   rod(lug,(0,0,z-sign*3),(0,0,z-sign*1),2,kitChrome)
   rod(lug,(0,0,z),(0,0,z+sign*2.5),1.34,kitChrome,n=6)
   orb(lug,'Lug',(-.85,0,z-sign*13.6),(2.5,2.46,5.6),kitChrome,.71,n=16)
 orb(s,'Badge',(0,-r-.18,0),(5.1,.7,3.5),brass,n=20)
 rod(s,(0,-r,0),(0,-r-1,0),1.45,dark)
 return s
kick=shell('Kick',(-14,-166,57),55,40,pi/2)
rod(kick,(14,-8,41),(14,-8,42),14,ink,'Port',48)
hoop(kick,'Port trim',(14,-8,42),14,.63,brass)
for side in [-1,1]:
 rod(kick,(side*45,-4,21),(side*64,-53,35),2.1,kitChrome)
 orb(kick,'Spur',(side*64,-53,35),(3.5,4,3.5),black)
for name,x,y,z,r,h,tilt,lean in [('RackA',-71,-124,140,36,27,-.26,.16),('RackB',9,-136,148,34,21,-.19,-.14),('FloorTom',74,-106,117,34,24,-.07,-.04)]:
 shell(name,(x,y,z),r,h,tilt,lean)
 if name=='FloorTom':
  for j in range(3):
   xx=x+37*cos(j*2*pi/3);yy=y+37*sin(j*2*pi/3)
   end=(x+(xx-x)*1.23,y+(yy-y)*1.23,4)
   sweep(drums,'Leg',[(xx,yy,z+2),(xx,yy,74),end],1.6,kitChrome)
   orb(drums,'Rubber tip',end,(3,3,4),black,n=12)
 else:
  rod(drums,(x,y,z-h),(x,y,85),3,kitChrome)
  rod(drums,(x,y,85),(-12,-155,85),3,kitChrome)
  orb(drums,'Clamp',(x,y,85),(6,6,6),kitChrome,n=16)
for j,(x,y,z) in enumerate([(-131,-148,249),(133,-132,224)]):
 tripod(x,y,z+10)
 # Continuous spun bow. Keep the strike radius on the analytic playing surface.
 prof=[(0,10.2),(4.1,10.2),(7.5,9.47),(10,7.95),(13,5.48),(15,4.14)]
 def bow(r):return .00155*(55-r)**2+.058*(55-r)
 prof.extend([(r,bow(r)-1.04+.39*(r-15)/40) for r in range(16,55)])
 prof.extend([(54.66,-.59),(54.93,-.47),(55,-.29),(54.98,-.13),(54.81,0)])
 for i in range(164):
  r=54.65-i*.24
  prof.append((r,bow(r)+.012*sin(r*7.35)))
 prof.extend([(15,5.16),(14,5.63),(13,6.38),(11,8.39),(9,9.99),(7,10.92),(5,11.4),(0,11.46)])
 c=lathe(drums,'Cymbal'+str(j),(x,y,z),prof,bronze,144)
 c.rotation_euler.y=.09 if j==0 else -.07
 # Separate felt, domed steel cup, exposed spindle and two low butterfly ears.
 lathe(c,'Cymbal felt',(0,0,11.26),[(0,0),(4.7,0),(5.1,.4),(5,2.26),(4.6,2.6),(0,2.6)],black)
 lathe(c,'Cup washer',(0,0,13.78),[(0,0),(4.92,0),(5.12,.22),(5.04,.54),(3.2,1.18),(0,1.28)],kitChrome)
 rod(c,(0,0,14),(0,0,18.2),1.56,kitChrome)
 for side in (-1,1):
  ear=orb(c,'Wingnut',(side*2.52,0,16.82),(2.9,1,1.53),kitChrome,.79,n=20)
  ear.rotation_euler.y=-side*.44
section('DG 06 • Sundown')
box(None,'Terrazzo',(0,0,-6),(9000,9000,10),material('Sunset','ed7c51'))
for i,(x,y,r,m) in enumerate([(-487,253,74,pink),(-413,405,40,cream),(451,182,74,lilac)]):orb(None,'Gumball'+str(i),(x,y,r),(r,r,r),m,n=64)
cam=add("Sleeve",D.cameras.new("Sleeve"),None,(0,-2253.7,1980));cam.rotation_euler.x=math.acos(.66)
cam.data.type='ORTHO';cam.data.ortho_scale=1024;cam.data.clip_end=10000;S.camera=cam
S.render.resolution_x=S.render.resolution_y=1024;S.render.resolution_percentage=100
sun=add('Honey',D.lights.new('Honey','SUN'),None,(-600,480,700));sun.data.energy=3.4;sun.data.angle=.045
sun.rotation_euler=V((1,-.8,-1)).to_track_quat('-Z','Y').to_euler()
S.world=S.world or D.worlds.new('Twilight');S.world.color=(.27,.34,.62)
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  spc=area.spaces.active;spc.camera=cam;spc.region_3d.view_perspective='CAMERA';spc.region_3d.view_camera_zoom=10;spc.shading.color_type='MATERIAL';spc.overlay.show_overlays=False
bpy.context.view_layer.update()
# Each instrument owns its controls. Two-bone IK with an authored rest bend.
section('DG 07 • IK')
def limb(id,torso,prop,start,elbow,grip,r,m,i):
 tag=id+('L' if i<0 else 'R')
 handle=add(tag+'Target',None,prop,grip);handle.empty_display_type='SPHERE';handle.empty_display_size=r
 bpy.context.view_layer.update()
 A,B,W=V(start),V(elbow),torso.matrix_world.inverted() @ handle.matrix_world.translation
 arm=add(tag+'Rig',D.armatures.new(tag),torso)
 arm.show_in_front=True;arm.data.display_type='STICK';arm['part']=tag
 bpy.context.view_layer.objects.active=arm
 bpy.ops.object.mode_set(mode='EDIT')
 upper=arm.data.edit_bones.new(tag+'Upper');upper.head=A;upper.tail=B
 fore=arm.data.edit_bones.new(tag+'Fore');fore.head=B;fore.tail=W;fore.parent=upper;fore.use_connect=True
 bpy.ops.object.mode_set(mode='OBJECT')
 ik=arm.pose.bones[tag+'Fore'].constraints.new('IK');ik.target=handle;ik.chain_count=2;ik.use_stretch=False
 arm['reach']=[*A,*B,*W]
 pts=[];weights=[]
 for j in range(25):
  t=j/12
  if t<.39:P=A.lerp(B,t)
  elif t>1.61:P=B.lerp(W,t-1)
  else:
   u=(t-.39)/1.22;P=B.lerp(A,.61)*(1-u)**2+B*(2*u*(1-u))+B.lerp(W,.61)*u*u
  pts.append(P);weights.append(max(0,min(1,(t-.67)/.66)))
 o=sweep(arm,tag+'Sleeve',pts,[r*(1-.12*sin(pi*j/24)) for j in range(25)],m,16)
 o['pile']=4 if id=='Bass' else 7
 for k,suf in enumerate(['Upper','Fore']):
  vg=o.vertex_groups.new(name=tag+suf)
  for j,f in enumerate(weights):vg.add(list(range(j*16,(j+1)*16)),f if k else 1-f,'REPLACE')
 o.modifiers.new('Bind','ARMATURE').object=arm
 if id in ('Keys','Bass'):
  orb(handle,tag+'Hand',(0,0,0),(15.2,11.8,10.6) if id=='Keys' else (11.8,9.7,10.7),m,.82,28,0,4.2)
  # The two phalanges are independently aimed between joint and pad centers.
  for j in range(3):
   prefix=tag+'F'+str(j)
   for part in ('Base','End'):
    pivot=add(prefix+part,None,handle,(9*(j-1),-5,-2))
    orb(pivot,'FeltFinger',(0,0,5),(4.05,4.05,8.2),m,.92,16,.04,2.4)
   orb(handle,prefix+'Pad',(9*(j-1),-13,-8),(4.25,4.25,4.25),m,n=16,fur=1.8)
  if id=='Keys':thumb=(-i*12,-5,-4);size=(6,8,6)
  elif i<0:thumb=(-7,1,-5);size=(6,7,7)
  else:thumb=(1,17,10);size=(6.5,5,15)
  digit=orb(handle,tag+'Thumb',thumb,size,m,n=20,fur=3.1)
  if id=='Bass' and i>0:digit.rotation_euler.x=-.42
 elif id=='Vox':
  orb(handle,tag+'Hand',(0,3,0),(12.7,15.2,18),m,.87,24,0,4.8)
  for j in [-1,0,1]:
   path=[];rads=[]
   for u in range(17):
    t=-.17+u*.126
    path.append((i*(14.2*cos(t)-21),-14.2*sin(t),j*10.9+1.55*sin(t)))
    rads.append(5.55*(1 if u<13 else sqrt(max(.0001,1-((u-12)/4)**2))))
   finger=sweep(handle,tag+'Grip',path,rads,m);finger['pile']=2.5
  orb(handle,tag+'Thumb',(-i*9,11,10),(11,6.7,7.8),m,n=20,fur=3)
 else:
  stick=add(tag+'Stick',None,handle);stick.rotation_euler.z=-i*.54
  orb(stick,tag+'Hand',(i*4,2,1),(11.5,15.6,11),m,.89,24,0,4.3)
  for j in [-1,0,1]:
   path=[(i*7*cos(t),j*8,7*sin(t)) for t in [1.95+u*.255 for u in range(15)]]
   digit=sweep(stick,tag+'Grip',path,[2.5]+[4.28]*13+[2.7],m);digit['pile']=2.4
  orb(stick,tag+'Thumb',(0,-4,8),(6,10,5),m,n=18,fur=2.3)
  sweep(stick,'Stick shaft',[(0,y,0) for y in [24,23,22,0,-56,-66,-77,-80]],[.1,1.65,2.09,2.05,1.76,1.59,.99,.9],cream,18)
  orb(stick,tag+'Tip',(0,-81,0),(1.85,2.6,1.85),cream,n=18)
for i in [-1,1]:
 limb('Vox',v,mic,(i*83,0,328),(i*140,-78,232),(i*21,0,258-i*19),15.5,white,i)
 limb('Keys',k,kb,(i*60,-4,191),(i*122,-55,119),(i*94,39,166),12,blue,i)
 # Wrap the picking arm over the upper bout and cradle the neck from below.
 limb('Bass',a,g,(-86 if i<0 else 78,0,146),(-154,-93,164) if i<0 else (116,-64,74),(-23,-37,24) if i<0 else (102,-2,-25),11,gold,i)
 limb('Drums',d,drums,(i*72,0,210),(i*116,-52,145),(i*70,-83,204),13,red,i)
for o in S.objects:o.select_set(False)
bpy.context.view_layer.objects.active=None
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=os.path.join(here,'public','band.glb'),use_active_scene=True,export_extras=True,export_animations=False,export_vertex_color='ACTIVE',export_apply=True,export_skins=True,export_yup=True)
print('Export complete')
# Blender inspection groom. WebGL and WebGPU rebuild their own fibers on these same surfaces.
if not os.environ.get('DAYGLOW_MESH_ONLY') and os.path.isfile(os.path.join(here,'studio','finish.py')):
 exec(compile(open(os.path.join(here,'studio','finish.py')).read(),'finish.py','exec'))
