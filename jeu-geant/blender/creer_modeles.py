"""Ne réveille pas le géant - version réaliste. Géant : 1 unité = 20 studs (accessoires : 1 unité = 10 studs, réduits de moitié dans la scène).
Construit la scène détaillée et l'enregistre. Usage : python creer_modeles.py sortie.blend"""
import bpy, math, random, sys
import numpy as np
from mathutils import Vector, noise, Matrix, Euler
from mathutils.bvhtree import BVHTree
random.seed(7); np.random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- outils ----------
def active(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def bake(o):
    active(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def ball(c, r, sub=4, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, location=c, rotation=rot)
    o = bpy.context.object; o.scale = r if hasattr(r, '__len__') else (r,)*3; return bake(o)
def cone(a, b, r1, r2, n=12):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=d.length, location=(a+b)/2,
                                    rotation=d.to_track_quat('Z', 'Y').to_euler()); return bake(bpy.context.object)
def capsule(a, b, r1, r2, n=9):
    a, b = Vector(a), Vector(b); return [ball(a.lerp(b, i/(n-1)), r1+(r2-r1)*i/(n-1), 3) for i in range(n)]
def path(pts, rs): return [x for i in range(len(pts)-1) for x in capsule(pts[i], pts[i+1], rs[i], rs[i+1], 6)]
def join(objs, name):
    active(objs[0])
    for o in objs: o.select_set(True)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = o.data.name = name; return o
def mesh(name, v, f, mat=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if smooth: me.shade_smooth()
    return o
def co(o): a = np.empty(len(o.data.vertices)*3, 'f'); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def nor(o): a = np.empty(len(o.data.vertices)*3, 'f'); o.data.vertex_normals.foreach_get('vector', a); return a.reshape(-1, 3)
def setco(o, a): o.data.vertices.foreach_set('co', a.astype('f').ravel()); o.data.update()
def step(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def fbm(p, k, oc=4): return np.array([noise.fractal(Vector(v)*k, 1, 2, oc) for v in p])
def cracks(p, k):
    def f(v):
        v = Vector(v)*k; v += noise.noise_vector(v*1.7)*.35
        d = noise.voronoi(v)[0]; return d[1]-d[0]
    return np.array([f(v) for v in p])

# ---------- matériaux ----------
class NT:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree
        s.b = next(n for n in s.t.nodes if n.type == 'BSDF_PRINCIPLED')
    def n(s, kind, **k):
        x = s.t.nodes.new('ShaderNode'+kind)
        for a, v in k.items():
            if hasattr(x, a): setattr(x, a, v)
            else: x.inputs[a.replace('_', ' ')].default_value = v
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def ramp(s, fac, stops):
        r = s.n('ValToRGB'); s.l(fac, r.inputs[0]); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for i, (p, c) in enumerate(stops): e[i].position = p; e[i].color = (*c, 1) if len(c) == 3 else c
        return r.outputs[0]
    def noise(s, scale, detail=8, rough=.6):
        t = s.n('TexCoord'); x = s.n('TexNoise', Scale=scale, Detail=detail, Roughness=rough); s.l(t.outputs['Object'], x.inputs['Vector'])
        return x.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode
        i = [q for q in x.inputs if q.enabled]
        for q, v in zip(i, (f, a, b)):
            if isinstance(v, bpy.types.NodeSocket): s.l(v, q)
            else: q.default_value = v if not isinstance(v, tuple) else (*v, 1)
        return next(q for q in x.outputs if q.enabled)
    def bump(s, h, strength, dist, prev=None):
        b = s.n('Bump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist; s.l(h, b.inputs['Height'])
        if prev: s.l(prev, b.inputs['Normal'])
        return b.outputs[0]
def rock_mat():
    t = NT('Roche'); a = t.n('Attribute', attribute_name='mousse').outputs['Fac']; cav = t.n('Attribute', attribute_name='creux').outputs['Fac']
    c = t.ramp(t.noise(.55), [(.3, (.055, .052, .047)), (.5, (.13, .12, .105)), (.7, (.23, .215, .19))])
    c = t.mix(.55, c, t.ramp(t.noise(6, 10, .7), [(.3, (.25, .25, .25)), (.7, (.85, .83, .8))]), 'OVERLAY')
    c = t.mix(t.ramp(t.noise(1.6, 9, .75), [(.6, (0, 0, 0)), (.68, (.5, .5, .5))]), c, (.25, .24, .13))      # lichen
    c = t.mix(cav, c, (.03, .028, .022))
    m = t.mix(t.noise(2.2, 6), (.035, .06, .012), (.10, .13, .03)); m = t.mix(t.ramp(t.noise(.8), [(.55, (0, 0, 0)), (.7, (.7, .7, .7))]), m, (.11, .08, .045))
    t.l(t.mix(a, c, m), t.b.inputs['Base Color']); t.b.inputs['Roughness'].default_value = .92
    b = t.bump(t.noise(3, 12, .7), .7, .12); t.l(t.bump(t.noise(22, 6, .7), .5, .02, b), t.b.inputs['Normal']); return t.m
def simple(name, c1, c2, scale, rough=.8, bump=.3, metal=0, stretch=None):
    t = NT(name); h = t.noise(scale)
    if stretch:
        x = h.node; mp = t.n('Mapping'); mp.inputs['Scale'].default_value = stretch; t.l(x.inputs['Vector'].links[0].from_socket, mp.inputs[0]); t.l(mp.outputs[0], x.inputs['Vector'])
    t.l(t.ramp(h, [(.3, c1), (.7, c2)]), t.b.inputs['Base Color']); t.b.inputs['Roughness'].default_value = rough; t.b.inputs['Metallic'].default_value = metal
    t.l(t.bump(h, bump, .03), t.b.inputs['Normal']); return t.m
def leafy(name, c1, c2):
    t = NT(name); o = t.n('ObjectInfo').outputs['Random']; t.l(t.mix(o, c1, c2), t.b.inputs['Base Color'])
    t.b.inputs['Roughness'].default_value = .6; t.b.inputs['Subsurface Weight'].default_value = 0; return t.m
def crystal_mat(name, c, e):
    t = NT(name); t.l(t.ramp(t.noise(3, 5), [(.35, tuple(x*.45 for x in c)), (.65, c)]), t.b.inputs['Base Color'])
    t.b.inputs['Roughness'].default_value = .08; t.b.inputs['Transmission Weight'].default_value = .55; t.b.inputs['IOR'].default_value = 1.5
    t.b.inputs['Emission Color'].default_value = (*c, 1); t.b.inputs['Emission Strength'].default_value = e; return t.m
ROCK = rock_mat()
HORN = simple('Corne', (.16, .11, .07), (.50, .42, .31), 2.5, .5, .5, 0, (1, 1, .25))
BARK = simple('Ecorce', (.05, .032, .02), (.15, .10, .065), 7, .95, 1, 0, (1, 1, .2))
WOOD = simple('Bois', (.16, .085, .04), (.33, .19, .095), 5, .6, .3, 0, (4, 4, .3))
STEEL = simple('Acier', (.22, .22, .23), (.5, .5, .5), 5, .34, .15, 1)
CANVAS = simple('Toile', (.36, .27, .16), (.55, .44, .28), 5, .95, .25)
LEATHER = simple('Cuir', (.07, .035, .018), (.14, .07, .035), 9, .7, .4)
NEEDLE = leafy('Aiguilles', (.018, .05, .016), (.04, .085, .025)); GRASS = leafy('Herbe', (.05, .10, .018), (.13, .17, .04))
BLUE = crystal_mat('Cristal_Bleu', (.05, .55, .95), .35); VIO = crystal_mat('Cristal_Violet', (.5, .12, .95), .4)

# ---------- LE GÉANT ----------
def fuse(objs, name, voxel, smooth=8, flat=None, big=.35, carve=None, moss=(4, .55), front=None):
    o = join(objs, name); active(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; bpy.ops.object.modifier_apply(modifier='r')
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth; bpy.ops.object.modifier_apply(modifier='s')
    p, n = co(o), nor(o)
    if flat: z = p[:, 2]; p[:, 2] = np.where(z > flat, flat+(z-flat)*.2, z)
    k = 1 if front is None else 1-.8*step(front, front+1, p[:, 0])       # visage plus lisse
    up = step(.6, .9, n[:, 2])*(0 if front else .6)                       # dos praticable
    d = fbm(p, .35)*big + fbm(p, 1.3, 5)*.13
    cr = cracks(p, .42); cr2 = cracks(p, 1.25)
    g = np.exp(-(cr/.07)**2)*.22 + np.exp(-(cr2/.09)**2)*.06
    d = (d-g)*k*(1-up); cav = g*3*k*(1-up)
    if carve: c, cv = carve(p); d += c; cav += cv
    p += n*d[:, None]; p[:, 2] = np.maximum(p[:, 2], -.3); setco(o, p); n = nor(o)
    ms = step(moss[1], moss[1]+.22, n[:, 2]+fbm(p, .7)*.16)*step(moss[0], moss[0]+.8, p[:, 2]+fbm(p, .5)*.7)
    if front: ms *= 1-step(front+.2, front+1, p[:, 0])
    for nm, v in (('mousse', ms), ('creux', np.clip(cav, 0, .9)*(1-ms))):
        at = o.data.attributes.new(nm, 'FLOAT', 'POINT'); at.data.foreach_set('value', v.astype('f'))
    o.data.materials.clear(); o.data.materials.append(ROCK); o.data.shade_smooth(); print('HAUTE', name, len(p), flush=True); return o

torso = fuse([ball((-7, 0, 3), (5.5, 6.3, 4)), ball((-1.5, 0, 3.3), (7, 6.4, 4.4)), ball((5, 0, 3.6), (5.5, 7.8, 4.5)),
              ball((9, 0, 3.6), (3.4, 3.8, 3.2))], 'Geant_Torse', .1, flat=5.8, moss=(4.3, .5))
parts = [torso]
for s, nm in ((1, 'G'), (-1, 'D')):
    a = path([(6.5, s*7.2, 3.5), (9.5, s*9.8, 2.9), (12.6, s*11.3, 2.3), (15.6, s*11, 2.1), (18.6, s*9.8, 1.6)], [3, 2.45, 2.05, 2.1, 1.35])
    a += [ball((20.4, s*9.2, 1.25), (2, 1.9, 1.05))]
    for i, L in enumerate((2.6, 3, 2.8, 2.2)):
        y0, y1 = 7.8+i*.98, 7.3+i*1.3
        a += path([(21.6, s*y0, 1.35), (21.6+L*.5, s*(y0+y1)/2, 1.35), (21.6+L, s*y1, .55)], [.62, .58, .46])
        a += [ball((21.6+L*.5, s*(y0+y1)/2, 1.45), .62, 3)]
    a += path([(19.4, s*7.8, 1.2), (20.6, s*6.4, 1), (21.9, s*5.8, .6)], [.8, .68, .52])
    parts.append(fuse(a, 'Geant_Bras_'+nm, .075, 5, big=.22, moss=(2.9, .6)))
    a = path([(-8.5, s*3.4, 3), (-12, s*4.2, 2.8), (-15, s*4.8, 2.1), (-17.5, s*5, 2.3), (-21, s*5.2, 1.3)], [3.1, 2.75, 2.1, 2.1, 1.25])
    a += path([(-21.3, s*5.2, 1.5), (-24, s*5.5, 1.3)], [1.35, 1.4])
    for i, r in enumerate((.78, .6, .55, .5, .44)): a += capsule((-24.6, s*(4.3+i*.72), .9), (-25.7+i*.16, s*(4.1+i*.8), .7), r, r*.92, 4)
    parts.append(fuse(a, 'Geant_Jambe_'+nm, .08, 5, big=.22, moss=(2.7, .6)))

def groove(p, pts, w):      # distance à un trait, vue de face
    q = p[:, 1:]; best = np.full(len(p), 9.)
    for a, b in zip(np.array(pts[:-1]), np.array(pts[1:])):
        ab = b-a; t = np.clip(((q-a)@ab)/(ab@ab), 0, 1); best = np.minimum(best, np.linalg.norm(q-a-t[:, None]*ab, axis=1))
    return np.exp(-(best/w)**2)*step(15.2, 16, p[:, 0])
def carve_face(p):
    d = np.zeros(len(p)); c = np.zeros(len(p))
    def cut(pts, w, depth, dark): 
        nonlocal d, c; g = groove(p, pts, w); d = d-g*depth; c = c+g*dark
    A = [math.pi*i/12 for i in range(13)]
    cut([(-1.95+i*.325, 2.72-.16*math.sin(A[i])+.07*math.cos(i*1.05)) for i in range(13)], .11, .3, .9)      # bouche
    for s in (1, -1):
        cut([(s*2.05+math.cos(a)*1.08, 5.2-math.sin(a)*.3) for a in A], .085, .2, .95)                         # paupière close
        cut([(s*2.05+math.cos(a)*1.15, 5.5+math.sin(a)*.62) for a in A], .12, .14, .4)                         # pli de paupière
        for j in (1, 2): cut([(s*(2.05+math.cos(a)*(1+j*.08)), 5.0-j*.2-math.sin(a)*(.32+j*.1)) for a in A], .1, .07, .2)   # poches
        cut([(s*1.15, 4.1), (s*1.75, 3.6), (s*2.25, 2.9), (s*2.35, 2.2)], .16, .16, .3)                        # sillon
        cut([(s*.42, 3.72), (s*.62, 3.74)], .17, .35, .9)                                                      # narine
        cut([(s*.28, 6.3), (s*.34, 7.1)], .13, .12, .3)                                                        # ride du lion
        for j in range(3): cut([(s*(3.25+i*.28), 5.3+(j-1)*(.1+i*.16)) for i in range(4)], .07, .07, .3)       # pattes d'oie
    for j in range(3): cut([(-2.8+i*.4, 7.35+j*.42+.12*math.sin(i*.9+j)) for i in range(15)], .11, .1, .3)     # front
    return d, c
h = [ball((13.6, 0, 5), (4.5, 4.4, 4.7)), ball((15.8, 0, 2.7), (3.3, 3.6, 2.5)), ball((18.1, 0, 1.25), (1.35, 1.7, 1.05)), ball((17.4, 0, 2.9), (1.7, 2.3, 1.4))]
h += path([(17.75, 0, 6.25), (18.6, 0, 5.3), (19.6, 0, 4.25)], [.55, .62, .85])
h += path([(18.3, -1.7, 2.85), (18.95, 0, 3.05), (18.3, 1.7, 2.85)], [.3, .42, .3])
h += path([(18.3, -1.5, 2.4), (18.95, 0, 2.3), (18.3, 1.5, 2.4)], [.32, .5, .32])
for s in (1, -1):
    h += path([(17.6, s*.5, 6.45), (17.5, s*2, 6.75), (16.5, s*3.7, 6.2)], [.62, .8, .6])
    h += [ball((16.1, s*2.7, 4.0), (1.75, 1.75, 1.6)), ball((16.4, s*2.3, 3.2), (1.7, 1.6, 1.5)), ball((17.0, s*2.05, 5.4), (.98, 1.15, .85)), ball((19.0, s*.85, 4.0), (.72, .55, .55), 3), ball((14.8, s*3.1, 2.4), (2, 1.2, 1.6))]
    h += path([(13.2, s*4, 5.2), (12.6, s*5.6, 6), (11.8, s*7.4, 7)], [1.1, .85, .2])
    h += path([(13.4, s*4.2, 4.2), (12.8, s*5.4, 4.9), (11.8, s*7.4, 7)], [.6, .55, .2])
parts.append(fuse(h, 'Geant_Tete', .062, 5, big=.3, carve=carve_face, moss=(7.4, .5), front=15))
def horn(s):
    pts = [Vector(p) for p in ((13, s*2.6, 7.6), (12.4, s*4.2, 9.6), (12.2, s*5.6, 11.2), (12.8, s*6.2, 12.9), (13.9, s*5.9, 14.2))]
    def P(t):
        t *= len(pts)-1; i = min(int(t), len(pts)-2); f = t-i; q = [pts[max(0, min(len(pts)-1, i+k))] for k in (-1, 0, 1, 2)]
        return .5*((2*q[1])+(q[2]-q[0])*f+(2*q[0]-5*q[1]+4*q[2]-q[3])*f*f+(3*q[1]-3*q[2]+q[3]-q[0])*f**3)
    N, M = 200, 36; v = []; f = []
    for i in range(N):
        t = i/(N-1); c = P(t); d = (P(min(1, t+.01))-P(max(0, t-.01))).normalized(); q = d.to_track_quat('Z', 'Y')
        r = 1.15*(1-t)**.8+.03; r *= 1+.07*abs(math.sin(t*44))*(1-t)
        for j in range(M):
            a = j/M*math.tau; x = c+q@Vector((math.cos(a)*r, math.sin(a)*r, 0)); v.append(x+(x-c)*noise.noise(x*2)*.12)
    for i in range(N-1):
        for j in range(M): f.append((i*M+j, i*M+(j+1)%M, (i+1)*M+(j+1)%M, (i+1)*M+j))
    f.append(tuple(range((N-1)*M, N*M))); return mesh('Geant_Corne_'+('G' if s > 0 else 'D'), v, f, HORN, True)
parts += [horn(1), horn(-1)]

# ---------- ACCESSOIRES ----------
def crystal(name, mat):
    o = []
    for x, y, L, r in ((0, 0, 1.7, .3), (.42, .1, 1.15, .2), (-.4, .2, 1.25, .22), (.1, -.42, .9, .17), (-.25, -.35, .6, .13), (.35, .42, .7, .14), (-.62, -.05, .55, .1)):
        d = Vector((x*.75, y*.75, 1)).normalized(); a = Vector((x*.8, y*.8, -.15)); q = d.to_track_quat('Z', 'Y'); v = []; f = []
        an = [i/6*math.tau+random.uniform(-.17, .17) for i in range(6)]
        for hh, rr in ((0, .8), (L*.74, 1)): v += [a+q@Vector((math.cos(t)*r*rr, math.sin(t)*r*rr, hh+(random.uniform(-.1, .1)*L if hh else 0))) for t in an]
        v.append(a+q@Vector((r*.25, 0, L))); f = [(i, (i+1)%6, 6+(i+1)%6, 6+i) for i in range(6)]+[(6+i, 6+(i+1)%6, 12) for i in range(6)]
        c = mesh('c', v, f, mat); active(c); m = c.modifiers.new('b', 'BEVEL'); m.width = .012; bpy.ops.object.modifier_apply(modifier='b'); o.append(c)
    for i in range(7):
        t = i/7*math.tau; b = ball((math.cos(t)*.5, math.sin(t)*.5, -.02), (.28, .22, .16), 3); p = co(b); setco(b, p+nor(b)*(fbm(p, 3)*.09)[:, None]); b.data.materials.append(ROCK); o.append(b)
    return join(o, name)
def pine(name, whorls, needles, w):
    v = []; f = []; H = 3.4
    for k in range(whorls):
        t = k/whorls; z = .45+(H-.5)*t; L = 1.05*(1-t)**.85+.08; nb = 7 if t < .8 else 5
        for b in range(nb):
            a = b/nb*math.tau+k*1.1+random.uniform(-.25, .25); l = L*random.uniform(.75, 1.1); d = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-d.y, d.x, 0))
            for i in range(needles):
                u = (i+.5)/needles; c = d*(l*u)+Vector((0, 0, z-.32*l*u+.12*l*u*u)); sg = 1 if i % 2 else -1
                e = (d*random.uniform(.5, .9)+side*sg*random.uniform(.5, 1)+Vector((0, 0, random.uniform(-.5, .15)))).normalized()*(.24*(1-u*.55)*(.5+L*.6))
                pw = e.cross(Vector((0, 0, 1))).normalized()*w; j = len(v); v += [c-pw*.4, c+e*.5-pw, c+e, c+e*.5+pw]; f.append((j, j+1, j+2, j+3))
    n = mesh('n', v, f, NEEDLE); tr = cone((0, 0, -.25), (0, 0, H), .13, .01, 10); tr.data.materials.append(BARK); tr.data.shade_smooth(); return join([n, tr], name)
def tent():
    v = []; f = []; N = 96; R = 14; o = []
    for i in range(R):
        t = i/(R-1)
        for j in range(N):
            a = j/N*math.tau; s = abs(math.sin(a*4)); r = (1.1*(1-t)+.07)*(1-.07*(1-s)*0-.09*s*(1-t*.4))+.012*math.sin(a*23+t*9)*(1-t); v.append((math.cos(a)*r, math.sin(a)*r, 1.6*t+.03*math.sin(a*8)*(t == 0)))
    for i in range(R-1):
        for j in range(N):
            if i < 8 and min(j, N-j) < 7*(1-i/8): continue
            f.append((i*N+j, i*N+(j+1)%N, (i+1)*N+(j+1)%N, (i+1)*N+j))
    c = mesh('t', v, f, CANVAS, True); active(c); m = c.modifiers.new('s', 'SOLIDIFY'); m.thickness = .02; bpy.ops.object.modifier_apply(modifier='s'); o.append(c)
    for i in range(8):
        a = (i+.5)/8*math.tau; p = cone((math.cos(a)*1.02, math.sin(a)*1.02, -.05), (-math.cos(a)*.2, -math.sin(a)*.2, 2), .025, .018, 8); p.data.materials.append(WOOD); o.append(p)
    return join(o, 'Tente')
def pick():
    o = []; q = cone((0, 0, 0), (0, 0, 2.6), .085, .1, 20); q.data.materials.append(WOOD); q.data.shade_smooth(); o.append(q)
    for i in range(9): q = cone((0, 0, .15+i*.07), (0, 0, .215+i*.07), .105, .105, 20); q.data.materials.append(LEATHER); o.append(q)
    v = []; f = []; N = 40
    for i in range(N):
        t = i/(N-1)*2-1; k = abs(t); hw = .15*(1-k**1.6)+.012; hh = .16*(1-k**1.3)+.015; x = t*1.35; z = 2.42-.5*k**1.8
        v += [(x, -hw, z-hh*.7), (x, hw, z-hh*.7), (x, hw, z+hh*.7), (x, hw*.6, z+hh), (x, -hw*.6, z+hh), (x, -hw, z+hh*.7)]
    f = [(i*6+j, i*6+(j+1)%6, i*6+6+(j+1)%6, i*6+6+j) for i in range(N-1) for j in range(6)]+[tuple(range(5, -1, -1)), tuple(range(N*6-6, N*6))]
    q = mesh('h', v, f, STEEL); active(q); m = q.modifiers.new('b', 'BEVEL'); m.width = .012; m.segments = 2; bpy.ops.object.modifier_apply(modifier='b'); o.append(q)
    q = cone((0, 0, 2.2), (0, 0, 2.66), .14, .13, 20); q.data.materials.append(STEEL); o.append(q); return join(o, 'Pioche')
def player():
    o = []; cl = simple('Veste', (.22, .04, .02), (.36, .07, .03), 9); sk = simple('Peau', (.45, .27, .18), (.52, .32, .21), 4); pa = simple('Pantalon', (.03, .04, .06), (.06, .07, .1), 9)
    for c, d, m in (((0, 0, .3), (.1, .2, .2), cl), ((0, .05, .1), (.1, .09, .2), pa), ((0, -.05, .1), (.1, .09, .2), pa), ((0, .15, .3), (.1, .095, .2), cl), ((0, -.15, .3), (.1, .095, .2), cl), ((0, 0, .46), (.12, .12, .12), sk)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=c); q = bpy.context.object; q.scale = d; bake(q); m2 = q.modifiers.new('b', 'BEVEL'); m2.width = .012; m2.segments = 3; bpy.ops.object.modifier_apply(modifier='b'); q.data.materials.append(m); o.append(q)
    return join(o, 'Joueur')
props = [crystal('Cristal_Bleu', BLUE), crystal('Cristal_Violet', VIO), pine('Arbre', 30, 44, .02), tent(), pick()]
low_pine = pine('Arbre_Jeu', 16, 16, .055); pl = player()

# ---------- DÉCOR ----------
def hill(x, y):
    r = math.hypot(x, y); k = max(0, r-38); b = min(1, k/110); b = b*b*(3-2*b)
    return noise.fractal(Vector((x*.04, y*.04, 3)), 1, 2, 5)*.45*min(1, r/30+.2)-.15 + b*(26+noise.fractal(Vector((x*.013, y*.013, 0)), 1, 2, 7)*34)
G = 330; X = [(abs(u)**1.7*math.copysign(1, u))*300 for u in np.linspace(-1, 1, G)]
sol = mesh('Sol', [(x, y, hill(x, y)) for y in X for x in X], [(j*G+i, j*G+i+1, j*G+G+i+1, j*G+G+i) for j in range(G-1) for i in range(G-1)], None, True)
t = NT('Terre'); t.l(t.mix(t.ramp(t.noise(.12, 9), [(.42, (0, 0, 0)), (.6, (1, 1, 1))]), (.045, .065, .016), (.12, .095, .055)), t.b.inputs['Base Color']); t.l(t.bump(t.noise(1.5, 10, .7), .8, .15), t.b.inputs['Normal']); t.b.inputs['Roughness'].default_value = .95; sol.data.materials.append(t.m)
trees = [BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()) for o in parts[:6]]
def ground(x, y): return max([h[0].z for t in trees if (h := t.ray_cast(Vector((x, y, 40)), Vector((0, 0, -1))))[0]]+[hill(x, y)])
def put(src, x, y, k=1, rz=None, z=None):
    o = src.copy(); sc.collection.objects.link(o); o.location = (x, y, (ground(x, y) if z is None else z)-.05); o.scale = (k,)*3
    o.rotation_euler.z = random.random()*6.28 if rz is None else rz; return o
bl, vi, ar, te, pi = props; clear = []
def place(src, x, y, k, rz=None):
    clear.append((x, y, (1.15 if src is te else .4)*k)); return put(src, x, y, k, rz)
def free(x, y, d): return all((x-a)**2+(y-b)**2 > (d+r)**2 for a, b, r in clear)
for a in ((-1.3, -1.3, .45, .2), (.9, 1.2, .42, -.5), (-2.9, .8, .4, -.9), (1.7, -1.1, .42, 2.4), (-.9, 2, .4, -1.6)): place(te, *a)
for a in ((10.3, 2.6, .5), (10.4, -2.5, .5), (9.3, -1.5, .3), (9.2, 1.7, .32), (8.4, -4.2, .42), (8.2, 4.4, .42)): place(vi, *a)
for a in ((13.4, 1.1, .35), (14.1, -1, .3), (13.0, -.6, .4)): place(ar, *a)
def spread(src, n, box, k, d, edge=0):
    m = 0
    for _ in range(4000):
        x, y = random.uniform(*box[0]), random.uniform(*box[1])
        if m == n: break
        if ground(x, y) < 4.6 or not free(x, y, d) or abs(y) < edge: continue
        place(src, x, y, random.uniform(*k)); m += 1
spread(bl, 13, ((-11, 8), (-6, 6)), (.28, .5), .7, 2)
spread(ar, 30, ((-12, 9), (-7, 7)), (.35, .62), .45, 2.4)
for a in ((-.2, -.3), (.3, -.1), (3.6, .2), (-2.2, 2.9), (8.6, .3), (14.9, .3), (2.8, -2.4), (-5.3, -1.2), (5.6, 2), (-4.4, 1.6)): put(pl, *a, .5)   # 10 joueurs à l'échelle
far = [low for low in range(2200)]
for _ in far:
    r = random.uniform(42, 210); a = random.random()*math.tau; x, y = r*math.cos(a), r*math.sin(a)
    if noise.noise(Vector((x*.03, y*.03, 8))) < -.12 or (x > 25 and y < 0 and r < 75): continue
    put(ar, x, y, random.uniform(.6, 1.2), None, hill(x, y)-.1)
# herbe : touffes instanciées sur de petits triangles
def clump(n, h):
    v = []; f = []
    for _ in range(n):
        a = random.random()*math.tau; b = Vector((random.gauss(0, .3), random.gauss(0, .3), 0)); l = h*random.uniform(.5, 1.1); d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0))*.035; j = len(v)
        c1 = b+d*l*.12+Vector((0, 0, l*.55)); c2 = b+d*l*random.uniform(.3, .7)+Vector((0, 0, l)); v += [b-s, b+s, c1+s*.7, c1-s*.7, c2]; f += [(j, j+1, j+2, j+3), (j+3, j+2, j+4)]
    return mesh('Touffe', v, f, GRASS)
def scatter(pts, kid):
    v = []; f = []
    for p, n, s in pts:
        q = (n*.4+Vector((0, 0, .6))).normalized().to_track_quat('Z', 'Y') @ Euler((0, 0, random.random()*6.28)).to_quaternion(); j = len(v)
        v += [p+q@Vector((math.cos(a)*s, math.sin(a)*s, 0)) for a in (0, 2.094, 4.189)]; f.append((j, j+1, j+2))
    o = mesh('Herbe_support', v, f); o.instance_type = 'FACES'; o.use_instance_faces_scale = True; o.show_instancer_for_render = False; kid.parent = o; return o
pts = []
for o in parts[:6]:
    p, n = co(o), nor(o); m = np.empty(len(p), 'f'); o.data.attributes['mousse'].data.foreach_get('value', m)
    idx = np.nonzero(m > .55)[0]; idx = np.random.choice(idx, min(len(idx), len(idx)), False); idx = np.concatenate([idx]*3)
    for i in idx:
        v = Vector(p[i])
        if noise.noise(v*.55) < -.22 or any((v.x-a)**2+(v.y-b)**2 < r*r for a, b, r in clear): continue
        pts.append((v+Vector((random.uniform(-.07, .07), random.uniform(-.07, .07), -.01)), Vector(n[i]), random.uniform(.03, .062)*(1+noise.noise(v*.3))))
random.shuffle(pts); print('TOUFFES', len(pts), flush=True)
for k in range(3): scatter(pts[k::3], clump(16, 1.3))
pts = []
for _ in range(220000):
    x, y = random.uniform(-32, 52), random.uniform(-42, 32)
    if noise.noise(Vector((x*.15, y*.15, 1))) < -.1: continue
    pts.append((Vector((x, y, hill(x, y)-.02)), Vector((0, 0, 1)), random.uniform(.06, .13)))
for k in range(2): scatter(pts[k::2], clump(16, 1.4))
for i in range(260):
    a = random.random()*math.tau; r = random.uniform(16, 48); x, y = r*math.cos(a)*1.3+2, r*math.sin(a)
    if ground(x, y) > hill(x, y)+.01: continue
    if i < 6: b = ball((0, 0, 0), (1, .8, .6), 4); p = co(b); setco(b, p+nor(b)*(fbm(p, 1.2)*.35-np.exp(-(cracks(p, 1.3)/.1)**2)*.08)[:, None]); b.data.materials.append(ROCK); b.data.shade_smooth(); b.name = 'Rocher'; props.append(b)
    put(props[-1-(i % min(i+1, 6))], x, y, random.choice((.15, .25, .3, .5, .9)), None, hill(x, y))
for i, p in enumerate(props[:5]): p.location = (i*3.1-6.2, 0, 500); p.rotation_euler.z = -1.2 if p is te else 0
low_pine.location = (0, 0, 520); pl.location = (0, 0, 530)
for b in props[5:]: b.location = (0, 0, 540)

mesh('Studio', [(-60, -40, 500), (60, -40, 500), (60, 9, 500), (-60, 9, 500), (60, 14, 503), (-60, 14, 503), (60, 16, 540), (-60, 16, 540)], [(0, 1, 2, 3), (3, 2, 4, 5), (5, 4, 6, 7)], simple('Fond', (.17, .16, .15), (.2, .19, .18), 1, .9, 0), True)
# ---------- LUMIÈRE ----------
w = bpy.data.worlds.new('Ciel'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
sky = w.node_tree.nodes.new('ShaderNodeTexSky'); kinds = [e.identifier for e in sky.bl_rna.properties['sky_type'].enum_items]; print('CIEL', kinds)
sky.sky_type = 'MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in kinds else kinds[-1]
sky.sun_disc = False; sky.sun_elevation = math.radians(24); sky.sun_rotation = math.radians(150)
w.node_tree.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .17; sc.view_settings.exposure = .55
L = bpy.data.lights.new('Soleil', 'SUN'); L.energy = 4.2; L.angle = .012; L.color = (1, .83, .62)
lo = bpy.data.objects.new('Soleil', L); lo.rotation_euler = Vector((-.62, .62, -.5)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(lo)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.clip_end = 2000
sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[1], compress=True)
