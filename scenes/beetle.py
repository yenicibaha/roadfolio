import bpy,bmesh,sys,math,numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
src,png,out=sys.argv[sys.argv.index("--")+1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
img=bpy.data.images.load(png); iw,ih=img.size; px=np.array(img.pixels[:]).reshape(ih,iw,4)
M={n:bpy.data.materials.new(n) for n in "paint chrome rubber white rim dark glass red amber lamp bowl bulb trim".split()}
root=[o for o in bpy.data.objects if o.type=="MESH"][0]; bpy.context.view_layer.objects.active=root; root.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=0.0004); bpy.ops.mesh.separate(type="LOOSE"); bpy.ops.object.mode_set(mode="OBJECT")
parts=[o for o in bpy.data.objects if o.type=="MESH"]
def box(o):
    a=np.array([v.co[:] for v in o.data.vertices]); return a.min(0),a.max(0)
def near(o,lo,hi,e=.03): a,b=box(o); return np.allclose(a,lo,atol=e) and np.allclose(b,hi,atol=e)
def colour(o,p):
    uv=o.data.uv_layers.active.data; c=np.mean([uv[i].uv[:] for i in p.loop_indices],0); return px[int((c[1]%1)*ih)%ih,int((c[0]%1)*iw)%iw,:3]
def new(name,verts,faces,mat,smooth=True):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in verts],[],faces); m.materials.append(M[mat]); m.update()
    o=bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o)
    b=bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(m); b.free()
    if smooth: m.shade_smooth()
    return o
def loft(name,rings,mat,cap=True,smooth=True):
    n=len(rings[0]); v=[p for r in rings for p in r]; f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(rings)-1) for j in range(n)]
    if cap: v.append(sum((V(p) for p in rings[-1]),V())/n); k=len(v)-1; f+=[((len(rings)-1)*n+j,(len(rings)-1)*n+(j+1)%n,k) for j in range(n)]
    return new(name,v,f,mat,smooth)
def tube(name,pts,r,mat,n=6):
    pts=[V(p) for p in pts]; rings=[]
    for i,p in enumerate(pts):
        d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); a=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((1,0,0))).normalized(); b=d.cross(a); rings.append([p+a*math.cos(t)*r+b*math.sin(t)*r for t in [k*2*math.pi/n for k in range(n)]])
    return loft(name,rings,mat,False)
body=max(parts,key=lambda o:len(o.data.polygons)); kept=[]; lenses=[]; rounder=[]
for o in parts:
    a,b=box(o); c=(a+b)/2; s=b-a; n=len(o.data.polygons); dark=np.mean([o.data.materials[p.material_index].name.startswith("lambert3") for p in o.data.polygons])>.5
    if o is body: continue
    wheel=abs(c[0])>.4 and a[2]<.03 and b[2]<.47 and s[1]>.4
    tail=abs(abs(c[0])-.34)<.03 and c[1]>.9 and abs(c[2]-.36)<.04 and s[2]>.1
    plate=s[0]>.2 and s[0]<.24 and abs(c[0])<.02 and abs(c[1])>1.1 and n==12
    if dark and c[1]<-1 and .2<abs(c[0])<.45: lenses.append((V(c),o)); print("LENS",c,s,n)
    if wheel or tail or plate or (dark and c[1]<-1): bpy.data.objects.remove(o) if not(dark and c[1]<-1) else None; print("DROP",wheel,tail,plate,np.round(c,2)) ; continue
    if dark:
        o.data.materials.clear(); o.data.materials.append(M["glass"]); [setattr(p,"material_index",0) for p in o.data.polygons]; print("GLASS",np.round(a,2),np.round(b,2),n); kept.append(o); continue
    cols=np.array([colour(o,p) for p in o.data.polygons]); m=cols.mean(0); sat=m.max()-m.min()
    inside=abs(c[0])<.4 and -.5<c[1]<.9 and .2<c[2]<.84
    o.data.materials.clear()
    for k in ("trim","chrome","red","amber"): o.data.materials.append(M[k])
    load=c[2]>.99 and s[2]<.6 and not near(o,[-.35,-.22,.83],[.35,.5,1.05]); metal=sat<.09 and m.mean()>.45 and not inside and not load
    for p,q in zip(o.data.polygons,cols):
        red=q[0]>.75 and q[1]<.5 and q[2]<.5; p.material_index=0 if load else (3 if c[1]<0 else 2) if red and s.max()<.2 else 1 if metal or (s.max()<.2 and not inside and q.max()-q.min()<.1 and q.mean()>.5) else 0
    kept.append(o)
    if load: [setattr(e,'use_edge_sharp',True) for e in o.data.edges]
    if metal and n<=300 and not(abs(c[2]-.95)<.06): rounder.append(o)
# ---- the body, rounder than it came
bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active=body; body.select_set(True)
tri=BVHTree.FromPolygons([v.co[:] for v in body.data.vertices],[p.vertices[:] for p in body.data.polygons]); outside=[]
for p in body.data.polygons:
    n=p.normal; c=p.center; free=0
    for d in (n,(n+V((0,0,.5))).normalized(),(n+V((0,0,-.3))).normalized(),(n+V((0,.5,0))).normalized(),(n-V((0,.5,0))).normalized()): free+=tri.ray_cast(c+n*.004,d)[0] is None
    q=colour(body,p); outside.append((free>=4 and n.z>-.75 and not (abs(c.x)<.3 and c.z<.2)) or (abs(c.y)>1.0 and free>=2)); 
body.data.materials.clear(); [body.data.materials.append(M[k]) for k in ("trim","paint","dark")]
for p,f in zip(body.data.polygons,outside): p.material_index=1 if f else 0
def soft(o,level=1,angle=38):
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.join_triangles(b,faces=b.faces,angle_face_threshold=math.radians(25),angle_shape_threshold=math.radians(40),cmp_materials=True)
    cl=b.edges.layers.float.get("crease_edge") or b.edges.layers.float.new("crease_edge")
    for e in b.edges:
        if len(e.link_faces)!=2 or e.calc_face_angle(0)>math.radians(angle): e[cl]=1
    b.to_mesh(o.data); b.free(); m=o.modifiers.new("s","SUBSURF"); m.levels=m.render_levels=level; m.boundary_smooth="PRESERVE_CORNERS"; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier="s")
soft(body,1)
for o in kept:
    if o.data.materials[0].name=="glass": soft(o,1)
for o in rounder: soft(o,1,50)
bvh=BVHTree.FromPolygons([v.co[:] for v in body.data.vertices],[p.vertices[:] for p in body.data.polygons])
def hit(o,d):
    h=bvh.ray_cast(V(o),V(d)); return (h[0],h[1]) if h[0] else None
def drape(name,pts,mat,r,lift,cast):
    """A line drawn on the body: every point is thrown at it from outside."""
    fine=[]; 
    for a,b in zip(pts,pts[1:]):
        k=max(2,int(math.dist(a,b)/.02)); fine+=[(a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k) for i in range(k)]
    fine.append(pts[-1]); run=[]; n=0
    def close():
        nonlocal run,n
        if len(run)>2: tube(f"{name}{n}",run,r,mat); n+=1
        run=[]
    for p in fine:
        h=hit(*cast(p))
        if not h or (run and (h[0]-run[-1]).length>.06): close()
        if h: run.append(h[0]+h[1]*lift)
    close()
for s in (-1,1):
    side=lambda p,s=s:((s*1.5,p[0],p[1]),(-s,0,0))
    drape("door",[(.135,.66),(.135,.25),(.12,.215),(-.36,.215),(-.40,.25),(-.43,.45),(-.44,.66)],"dark",.0026,.0004,side)
    drape("belt",[(.80,.595),(.55,.612),(.14,.617)],"chrome",.0045,.002,side); drape("belt",[(.13,.617),(-.43,.612)],"chrome",.0045,.002,side); drape("belt",[(-.45,.611),(-.62,.60)],"chrome",.0045,.002,side)
# ---- engine lid and its vents
back=lambda p:((p[0],2,p[1]),(0,-1,0))
arc=[(.235*math.copysign(abs(math.cos(t))**.75,math.cos(t)),.50+.145*math.sin(t)) for t in [math.pi*i/24 for i in range(25)]]
drape("lid",[(.15,.24),(.225,.38)]+arc+[(-.225,.38),(-.15,.24)],"dark",.0026,.0004,back)
for i in range(-9,10):
    if i: drape("vent",[(i*.017+(.01 if i>0 else -.01),.668),(i*.017+(.01 if i>0 else -.01),.69)],"dark",.0034,.0,back)
# ---- headlamps
def frame(n): a=n.cross(V((1,0,0))).normalized(); return n.cross(a).normalized(),a
for c,o in lenses:
    nn=sum((p.normal*p.area for p in o.data.polygons),V()); nn.normalize(); pts=[v.co for v in o.data.vertices]; c=sum(pts,V())/len(pts); 
    if nn.y>0: nn=-nn
    R=max((p-c).length for p in pts); print("LAMP",c[:],nn[:],R); bpy.data.objects.remove(o); a,b=frame(nn)
    ring=lambda r,h:[c+nn*h+(a*math.cos(t)+b*math.sin(t))*r for t in [k*2*math.pi/48 for k in range(48)]]
    loft("bowl",[ring(R*1.0,.004),ring(R*.8,-.016),ring(R*.5,-.03),ring(R*.2,-.036)],"bowl"); loft("bulb",[ring(R*.17,-.034),ring(R*.17,-.012),ring(R*.1,-.006)],"bulb")
    loft("lens",[ring(R*math.cos(t),.004+.02*math.sin(t)) for t in [math.pi/2*i/9 for i in range(9)]],"lamp")
    loft("bezel",[ring(R*r,h) for r,h in ((1.1,-.012),(1.13,.0),(1.1,.009),(1.03,.012),(.98,.006))],"chrome",False)
# ---- tail lamps: a painted foot, a chrome rim, amber on top, ribbed red below and a round reflector
for s in (-1,1):
    c=V((s*.342,0,.368)); N=56
    oval=lambda k,y,dy=None:[V((c.x+.045*k*math.cos(t),y,c.z+.078*k*math.sin(t)*(1-.06*math.sin(t)))) for t in [j*2*math.pi/N for j in range(N)]]
    loft("foot",[oval(1.16,.90),oval(1.14,.98),oval(1.1,1.012)],"paint",False)
    loft("rim_",[oval(1.1,1.008),oval(1.16,1.014),oval(1.16,1.022),oval(1.08,1.029),oval(.99,1.026)],"chrome",False)
    rings=[]
    for i in range(20):
        k=1-i/20; y=1.024+.034*math.sqrt(max(0,1-k**2.6)); rings.append([V((p.x,y+.0016*math.sin((p.z-c.z)*560)*min(1,(1-k)*6),p.z)) for p in oval(k,0)])
    o=loft("tail",rings,"red"); o.data.materials.append(M["amber"]); o.data.materials.append(M["chrome"])
    for p in o.data.polygons: p.material_index=1 if p.center.z>c.z+.034 else 0
    d=[V((c.x+.0455*.86*t,1.0595-.0125*t*t,c.z+.034)) for t in [i/8-1 for i in range(17)]]; tube("bar",d,.0022,"chrome")
    q=V((c.x,1.052,c.z-.045)); disc=lambda r,h:[q+V((r*math.cos(t),h,r*math.sin(t))) for t in [j*2*math.pi/28 for j in range(28)]]
    loft("eye",[disc(.0175,-.004),disc(.0175,.008),disc(.014,.011)],"chrome",False); loft("eyered",[disc(.014,.009),disc(.008,.0115)],"red")
# ---- frames for the plates
for y,z,sgn in ((1.135,.478,1),(-1.285,.243,-1)):
    w,h=.17,.046; 
# ---- wheels: one, used four times
def lathe(name,prof,mat,seg=72,x0=0): return loft(name,[[V((x,r*math.cos(t),r*math.sin(t))) for t in [k*2*math.pi/seg for k in range(seg)]] for r,x in prof],mat,False)
W=[]
tire=[(.140,-.052),(.150,-.062),(.172,-.066),(.196,-.062),(.209,-.052),(.2155,-.044)]
tread=[]; 
for i in range(5):
    l=-.043+i*.0175; tread+=[(.2185,l),(.2195,l+.0125),(.2125,l+.0135),(.2125,l+.0165)]
tire+=tread[:-2]+[(.2155,.044),(.209,.052),(.196,.062),(.172,.066),(.150,.062),(.140,.052)]
W.append(lathe("tire",tire,"rubber",96)); W.append(lathe("wall",[(.149,.0618),(.153,.0650),(.166,.0670),(.178,.0665),(.182,.0645)],"white",96))
W.append(lathe("rimedge",[(.147,.05),(.1465,.058),(.142,.0605),(.137,.058),(.135,.048)],"chrome",96)); W.append(lathe("dish",[(.136,.050),(.130,.036),(.118,.030),(.098,.032),(.088,.040),(.06,.042)],"rim",96))
W.append(lathe("cap",[(.088,.040),(.0885,.047),(.084,.052)]+[(.084*math.cos(t),.052+.022*math.sin(t)) for t in [math.pi/2*i/10 for i in range(1,11)]],"chrome",72)); W.append(lathe("drum",[(.136,.03),(.136,-.05),(.02,-.05)],"dark",48))
for k in range(12):
    t=k*math.pi/6; u=V((0,math.cos(t),math.sin(t))); w_=V((0,-math.sin(t),math.cos(t))); q=u*.112; W.append(loft("slot",[[V((x,0,0))+q+u*.0065*math.sin(g)*k_+w_*.014*math.cos(g)*k_ for g in [j*2*math.pi/14 for j in range(14)]] for x,k_ in ((.0322,1.15),(.0345,1.05),(.0335,.9))],"dark"))
for k in range(48): # lugs on the shoulders
    t=k*math.pi/24; u=V((0,math.cos(t),math.sin(t))); w_=V((0,-math.sin(t),math.cos(t)))
    for s in (-1,1): W.append(new("lug",[V((s*x,0,0))+u*r+w_*g for x,r in ((.046,.2165),(.058,.2035)) for g in (-.0045,.0045)]+[V((s*x,0,0))+u*r+w_*g for x,r in ((.044,.212),(.056,.199)) for g in (-.0045,.0045)],[(0,1,3,2),(0,1,5,4),(2,3,7,6),(0,2,6,4),(1,3,7,5)],"rubber",False))
def join(obs,name):
    bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.join(); obs[0].name=name; return obs[0]
wheel=join(W,"wheel")
for o in [o for o in bpy.data.objects if o.type=="MESH" and o is not wheel]: pass
rest=join([body]+[o for o in bpy.data.objects if o.type=="MESH" and o is not wheel and o is not body],"beetle")
for o in (rest,):
    bpy.context.view_layer.objects.active=o; o.select_set(True); wheel.select_set(False); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
m=[i.name for i in rest.data.materials]; print("TRIS",{o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in (rest,wheel)},m)
for o in list(bpy.data.objects):
    if o.type!="MESH": bpy.data.objects.remove(o)
wheel.select_set(True); rest.select_set(True)
bpy.ops.export_scene.gltf(filepath=out,export_format="GLB",export_apply=True,export_materials="EXPORT",export_image_format="NONE",export_yup=True)
