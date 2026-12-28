# Holul: perete cu lambriuri, tocul, un canat de ușă și podeaua. Randări ortografice, folosite ca texturi în pagină.
# blender -b -P hol-usi-blender.py -- <wall|leaf|floor|spill|persp> <lățime px> <mostre> <ieșire.png>
import bpy, math, sys, random
from mathutils import Vector
what, W, SPP, OUT = sys.argv[sys.argv.index('--')+1:][:4]; W=int(W); SPP=int(SPP)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=bpy.context.collection
# ---------- dimensiuni (metri) ----------
OW,OH=0.95,2.80          # jumătate din lățimea golului, înălțimea lui
DEEP=0.24                # cât de adânc stau canaturile în perete
HX,CEIL=5.2,4.2          # jumătate din lățimea peretelui, tavanul
def srgb(h):
    v=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)+(1,)
# ---------- materiale ----------
def mat(name,col,rough=.45,metal=0,coat=0,bump=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=srgb(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.25
    if bump:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=220; t.inputs['Detail'].default_value=3
        c=n.new('ShaderNodeTexCoord'); u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.002
        l=m.node_tree.links; l.new(c.outputs['Object'],t.inputs['Vector']); l.new(t.outputs['Fac'],u.inputs['Height']); l.new(u.outputs['Normal'],b.inputs['Normal'])
    return m
PAINT=mat('lac','35503F',.40,0,.12,.10); BRASS=mat('alama','C79A55',.24,1); DARK=mat('umbra','1b211d',.6)
def emit(name,rgb,k):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); e=n.nodes.new('ShaderNodeEmission'); o=n.nodes.new('ShaderNodeOutputMaterial')
    e.inputs['Color'].default_value=(*rgb,1); e.inputs['Strength'].default_value=k; n.links.new(e.outputs[0],o.inputs[0]); return m
# ---------- unelte de modelat ----------
def mesh(name,v,f,m,smooth=False):
    d=bpy.data.meshes.new(name); d.from_pydata(v,[],f); d.materials.append(m); d.validate(); o=bpy.data.objects.new(name,d); C.objects.link(o)
    if smooth: d.shade_smooth()
    return o
def sweep(path,profile,y0,m,closed=True):
    """Profilul (distanță spre interior, relief) plimbat pe un contur din planul peretelui, cu colțuri la 45 de grade."""
    n=len(path); P=[Vector(p) for p in path]; mit=[]
    for i in range(n):
        a=P[i-1] if (closed or i>0) else None; b=P[(i+1)%n] if (closed or i<n-1) else None
        d1=(P[i]-a).normalized() if a is not None else None; d2=(b-P[i]).normalized() if b is not None else None
        n1=Vector((-d1.y,d1.x)) if d1 else None; n2=Vector((-d2.y,d2.x)) if d2 else None
        if n1 is None: mit.append(n2)
        elif n2 is None: mit.append(n1)
        else:
            s=(n1+n2); s.normalize(); mit.append(s/max(.3,s.dot(n1)))
    v=[];k=len(profile)
    for i in range(n):
        for d,h in profile: q=P[i]+mit[i]*d; v.append((q.x,y0-h,q.y))
    f=[]
    for i in range(n if closed else n-1):
        j=(i+1)%n
        for a in range(k-1): f.append((i*k+a,i*k+a+1,j*k+a+1,j*k+a))
    return mesh('profil',v,f,m)
def rect(x0,x1,z0,z1): return [(x0,z0),(x1,z0),(x1,z1),(x0,z1)]   # sens trigonometric: normala e spre interior
def slab(outer,holes,y,t,m,bev=0):
    c=bpy.data.curves.new('placa','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=t/2; c.bevel_depth=bev
    for poly in [outer]+holes:
        s=c.splines.new('POLY'); s.points.add(len(poly)-1); s.use_cyclic_u=True
        for p,(x,z) in zip(s.points,poly): p.co=(x,z,0,1)
    o=bpy.data.objects.new('placa',c); c.materials.append(m); C.objects.link(o); o.rotation_euler=(math.pi/2,0,0); o.location=(0,y+t/2,0); return o
def cyl(x,y,z,r,h,m,axis='Z',seg=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg,radius=r,depth=h,location=(x,y,z),rotation=(0,0,0) if axis=='Z' else (math.pi/2,0,0)); o=bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o
def box(x0,x1,y0,y1,z0,z1,m):
    v=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]
    return mesh('cutie',v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m)
arc=lambda r,n,f:[f(math.pi/2*i/n) for i in range(n+1)]
# profilul baghetei de lambriu: treaptă, ciubuc, scobitură
PANEL=[(0,0),(0,.010)]+[(.004+.017*(1-math.cos(t)),.010+.014*math.sin(t)) for t in [math.pi*i/14 for i in range(15)]]+[(.044,.010)]+[(.044+.018*math.sin(t),.010-.013*(1-math.cos(t))) for t in [math.pi/2*i/8 for i in range(9)]]+[(.064,0)]
BEAD=[(0,0),(0,.006)]+[(.008*(1-math.cos(t)),.006+.009*math.sin(t)) for t in [math.pi*i/10 for i in range(11)]]+[(.020,.004),(.024,-.030)]
CASE=[(0,-.02),(0,.030)]+[(.014*(1-math.cos(t)),.030+.012*math.sin(t)) for t in [math.pi*i/12 for i in range(13)]]+[(.032,.026),(.060,.026),(.064,.034),(.112,.034),(.116,.046)]+[(.116+.017*(1-math.cos(t)),.046+.016*math.sin(t)) for t in [math.pi*i/12 for i in range(13)]]+[(.154,.040),(.162,.040),(.162,0)]
def wall():
    slab([(-HX,0),(-OW,0),(-OW,OH),(OW,OH),(OW,0),(HX,0),(HX,CEIL),(-HX,CEIL)],[],0,.34,PAINT)
    # tocul: merge pe marginea golului, spre exterior
    sweep([(-OW,0),(-OW,OH),(OW,OH),(OW,0)],CASE,0,PAINT,closed=False)
    # cornișa de peste ușă
    sweep([(-OW-.20,OH+.205),(OW+.20,OH+.205)],[(0,0),(0,.05),(.02,.055),(.035,.075),(.05,.10),(.075,.10),(.08,0)],0,PAINT,closed=False)
    box(-OW-.20,OW+.20,-.05,0,OH+.165,OH+.206,PAINT)
    sweep(rect(-OW-.02,OW+.02,OH+.42,CEIL-.42),PANEL,0,PAINT)
    # lambriurile, simetrice
    x=OW+.32; w=1.12; gap=.15
    while x<HX:
        for s in(1,-1):
            a,b=(x,x+w) if s>0 else (-x-w,-x)
            sweep(rect(a,b,.27,.86),PANEL,0,PAINT); sweep(rect(a,b,1.10,CEIL-.42),PANEL,0,PAINT)
            sweep(rect(a+.10,b-.10,1.20,CEIL-.52),[(0,0),(.003,.005),(.008,.007),(.013,.005),(.016,0)],0,PAINT)
        x+=w+gap
    for s in(1,-1):
        p=[(s*(OW+.162),.96),(s*HX,.96)]; p=p if s>0 else p[::-1]
        sweep(p,[(0,0),(0,.02),(.012,.032),(.03,.036),(.045,.026),(.05,0)],0,PAINT,closed=False)          # brâul
        q=[(s*(OW+.162),0),(s*HX,0)]; q=q if s>0 else q[::-1]
        sweep(q,[(0,.030),(.145,.030),(.155,.036),(.170,.026),(.185,.012),(.19,0)],0,PAINT,closed=False)  # plinta
    # cornișa de sus
    n=[(0,.30),(.02,.30),(.03,.27)]+[(.03+.16*math.sin(t),.27-.19*(1-math.cos(t))) for t in [math.pi/2*i/12 for i in range(13)]]+[(.20,.07),(.215,.055),(.235,.05),(.24,0)]
    sweep([(HX,CEIL),(-HX,CEIL)],n,0,PAINT,closed=False)
def sconces(k):
    lit=emit('opal',(1,.66,.36),k)
    for s in(1,-1):
        for x in(OW+.32+.56,OW+.32+.56+2*1.27):
            X=s*x; Y=-.105; Z=2.12
            cyl(X,-.012,Z,.045,.024,BRASS,'Y'); cyl(X,-.055,Z,.010,.09,BRASS,'Y')
            cyl(X,Y,Z,.040,.44,lit); cyl(X,Y,Z-.235,.047,.035,BRASS); cyl(X,Y,Z+.235,.047,.035,BRASS); cyl(X,Y,Z,.0465,.022,BRASS)
def leaf(y0):
    """Canatul din dreapta: balama la x=OW, cant de întâlnire la x=0. Sticla e un sfert de arc; cele două canaturi fac arcul întreg."""
    st,ms=.115,.085; R=OW-st; zc=OH-.115-R; zb=.92; g=.0025
    arch=[(R*math.cos(t),zc+R*math.sin(t)) for t in [math.acos(ms/R)*i/40 for i in range(41)]]
    glass=[(ms,zb),(R,zb)]+arch[1:]
    slab(rect(g,OW-g,.008,OH-g),[glass],y0,.045,PAINT,.0015)
    sweep(glass,BEAD[::-1] and [(-d,h) for d,h in BEAD][::-1],y0,PAINT)
    sweep(rect(ms+.01,R-.0,.17,.80),PANEL,y0,PAINT)
    sweep(rect(ms+.105,R-.095,.265,.705),[(0,0),(.006,.012),(.02,.016),(.03,.016)],y0,PAINT); slab(rect(ms+.134,R-.124,.294,.676),[],y0-.016,.004,PAINT)
    x=.043; cyl(x,y0-.062,1.33,.0095,.74,BRASS)
    for z in(1.33-.31,1.33+.31): cyl(x,y0-.031,z,.0075,.062,BRASS,'Y'); cyl(x,y0-.003,z,.017,.006,BRASS,'Y')
    for z in(1.33-.375,1.33+.375): cyl(x,y0-.062,z,.0125,.018,BRASS)
def floor():
    random.seed(4); B=.09; K6=6; L=K6*B; v=[];f=[];uv=[];col=[]; s2=math.sqrt(.5)
    for i in range(-150,150):
        for j in range(-14,14):
            for k in(0,1):
                ox,oy=i+j*K6,i-j*K6
                x,y,w,h=(ox,oy,K6,1) if k==0 else (ox,oy+1,1,K6)
                q=[(x,y),(x+w,y),(x+w,y+h),(x,y+h)]; q=[((p-r)*B*s2,(p+r)*B*s2-2.8) for p,r in q]
                cx=sum(p[0] for p in q)/4; cy=sum(p[1] for p in q)/4
                if abs(cx)>HX+.5 or cy>.9 or cy<-6.9: continue
                m=Vector((cx,cy)); q=[tuple(m+(Vector(p)-m)*.994) for p in q]
                t=len(v); v+=[(p,r,0) for p,r in q]; f.append((t,t+1,t+2,t+3)); r=random.random(); o=random.random()*50
                e=[(0,0),(L,0),(L,B),(0,B)] if k==0 else [(0,B),(0,0),(L,0),(L,B)]
                uv+=[(p[0]+o,p[1]+o) for p in e]; col+=[r]*4
    m=bpy.data.materials.new('stejar'); m.use_nodes=True; T=m.node_tree; N=T.nodes; K=T.links; P=N['Principled BSDF']
    U=N.new('ShaderNodeUVMap'); M=N.new('ShaderNodeMapping'); M.inputs['Scale'].default_value=(2.2,38,1); K.new(U.outputs[0],M.inputs[0])
    Z=N.new('ShaderNodeTexNoise'); Z.inputs['Scale'].default_value=2.2; Z.inputs['Detail'].default_value=7; Z.inputs['Distortion'].default_value=.7; K.new(M.outputs[0],Z.inputs['Vector'])
    A=N.new('ShaderNodeVertexColor'); A.layer_name='ton'
    X=N.new('ShaderNodeMath'); X.operation='MULTIPLY_ADD'; K.new(A.outputs[0],X.inputs[0]); X.inputs[1].default_value=.5; K.new(Z.outputs['Fac'],X.inputs[2])
    Rr=N.new('ShaderNodeValToRGB'); Rr.color_ramp.elements[0].position=.30; Rr.color_ramp.elements[0].color=srgb('33231A'); Rr.color_ramp.elements[1].position=1.05; Rr.color_ramp.elements[1].color=srgb('8A6243'); K.new(X.outputs[0],Rr.inputs[0]); K.new(Rr.outputs[0],P.inputs['Base Color'])
    P.inputs['Roughness'].default_value=.38
    o=mesh('podea',v,f,m); d=o.data; d.uv_layers.new(name='UVMap'); d.color_attributes.new('ton','FLOAT_COLOR','CORNER'); ul=d.uv_layers['UVMap']; cl=d.color_attributes['ton']
    for i in range(len(uv)): ul.data[i].uv=uv[i]; cl.data[i].color=(col[i],)*3+(1,)
    b=box(-HX-1,HX+1,-7,1.5,-.06,-.004,DARK)
def shell():
    for v,f in(([(-HX,-7,CEIL),(HX,-7,CEIL),(HX,.2,CEIL),(-HX,.2,CEIL)],(0,1,2,3)),([(-HX,-7,0),(HX,-7,0),(HX,-7,CEIL),(-HX,-7,CEIL)],(0,1,2,3)),([(-HX,-7,0),(-HX,0,0),(-HX,0,CEIL),(-HX,-7,CEIL)],(0,1,2,3)),([(HX,-7,0),(HX,0,0),(HX,0,CEIL),(HX,-7,CEIL)],(0,1,2,3))):
        o=mesh('hol',v,[f],PAINT); o.visible_camera=False
def area(loc,rot,sx,sy,p,rgb=(1,.9,.76)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=p; l.color=rgb; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=rot; C.objects.link(o); o.visible_camera=False; return o
def cam(loc,rot,scale,w,h):
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=scale; c.sensor_fit='HORIZONTAL'; o=bpy.data.objects.new('c',c); o.location=loc; o.rotation_euler=rot; C.objects.link(o); S.camera=o; S.render.resolution_x=w; S.render.resolution_y=h; return c
# ---------- scena ----------
wall(); floor(); shell()
if what!='spill':
    sconces(20); area((0,-1.7,CEIL-.03),(math.radians(-14),0,0),9,.5,52); area((0,-6.4,2.2),(math.radians(90),0,0),8,3,34)
if what!='spill':
    before=set(C.objects); leaf(DEEP); new=[o for o in C.objects if o not in before]; bpy.context.view_layer.update()
    from mathutils import Matrix
    for o in new:
        if what in('wall','floor'): o.visible_camera=False
        if what!='leaf':
            c=o.copy(); C.objects.link(c); c.matrix_world=Matrix.Scale(-1,4,(1,0,0))@o.matrix_world; c.visible_camera=o.visible_camera
S.render.engine='CYCLES'; cy=S.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.05; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=3; cy.caustics_reflective=False; cy.caustics_refractive=False; cy.sample_clamp_indirect=4
S.render.film_transparent=True; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=1.15; S.render.threads_mode='AUTO'
S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[1].default_value=0
if what=='wall':      # jumătatea dreaptă a peretelui: x 0..5.2, z 0..4.2
    for o in list(C.objects):
        pass
    H=round(W*CEIL/HX); cam((HX/2,-5,CEIL/2),(math.pi/2,0,0),HX,W,H)
elif what=='leaf':    # un canat: x 0..0.95, z 0..2.8
    cam((OW/2,-5,OH/2),(math.pi/2,0,0),OW,W,round(W*OH/OW))
elif what in('floor','spill'):   # podeaua văzută de sus: x -5.2..5.2, y -6..0.3
    if what=='spill':
        S.view_settings.view_transform='Standard'; S.view_settings.look='None'
        area((0,1.6,1.55),(math.radians(-90),0,0),2.6,2.4,150,(1,.86,.62))
    for o in C.objects:
        if not o.name.startswith('podea') and o.type=='MESH': o.visible_camera=False
    cam((0,-2.85,3.6),(0,0,0),2*HX,W,round(W*6.3/(2*HX)))
elif what=='persp':
    # oglindirea canatului
    import bmesh
    c=bpy.data.cameras.new('c'); c.angle=math.radians(62); o=bpy.data.objects.new('c',c); o.location=(0,-5.7,1.55); o.rotation_euler=(math.pi/2,0,0); C.objects.link(o); S.camera=o; S.render.resolution_x=W; S.render.resolution_y=round(W*.5625)
S.render.filepath=OUT; bpy.ops.render.render(write_still=True)
