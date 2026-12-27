"""Genera las imágenes ilustrativas de MURI (frascos genéricos, sin marca de terceros).
Uso: python render_bottles.py <salida> <escena|all> [escala] [muestras]      Requiere: pip install bpy pillow"""
import bpy, math, sys, os
from mathutils import Vector
OUT, WHAT = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 96

def lin(h):
    h = h.lstrip('#'); h = h if len(h) == 6 else ''.join(x*2 for x in h); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c) + (1,)
CREAM, WINE, GOLD = '#fcecdf', '#6d0413', '#b78057'

def mat(name, color, rough=.5, metal=0, trans=0, ior=1.45, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    for k, v in {'Base Color': lin(color), 'Roughness': rough, 'Metallic': metal, 'Transmission Weight': trans, 'IOR': ior, 'Coat Weight': coat}.items():
        b.inputs[k].default_value = v
    return m

def reset(w, h):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.samples = SAMPLES; c.use_denoising = True; c.max_bounces = 16; c.transmission_bounces = 16; c.transparent_max_bounces = 16
    c.caustics_refractive = True; c.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y = int(w*SCALE), int(h*SCALE)
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True

def world(color, k):
    b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = lin(color); b.inputs[1].default_value = k

def mesh(name, v, f, m, smooth=True, bevel=0):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(25)
    for p in me.polygons: p.use_smooth = smooth
    if bevel and smooth:
        b.harden_normals = False
    return o

def section(a, b, n, seg):
    pts = []
    for i in range(seg):
        t = 2*math.pi*(i+.5)/seg; c, s = math.cos(t), math.sin(t)
        pts.append((a*math.copysign(abs(c)**(2/n), c), b*math.copysign(abs(s)**(2/n), s)))
    return pts

def loft(name, sec, prof, m, smooth=True, bevel=0):
    """prof: lista de (z, escala_x, escala_y)"""
    v, f, k = [], [], len(sec)
    for z, sx, sy in prof: v += [(x*sx, y*sy, z) for x, y in sec]
    for r in range(len(prof)-1):
        for i in range(k):
            j = (i+1) % k; f.append((r*k+i, r*k+j, (r+1)*k+j, (r+1)*k+i))
    f.append(tuple(reversed(range(k)))); f.append(tuple(range((len(prof)-1)*k, len(prof)*k)))
    return mesh(name, v, f, m, smooth, bevel)

def edge(z0, z1, r, n=6, top=True):
    """perfil vertical con cantos redondeados"""
    p = []
    for i in range(n+1):
        t = i/n*math.pi/2; p.append((z0+r*(1-math.sin(t)) if False else z0+r*(1-math.cos(t)), 1-r*(1-math.sin(t))))
    q = [(z1-r*(1-math.cos(t)), 1-r*(1-math.sin(t))) for t in [i/n*math.pi/2 for i in range(n+1)]]
    return p+list(reversed(q))

def star(m, r, loc, thick=.02, rot=(math.pi/2, 0, 0)):
    n, pts = 14, []
    for q in range(4):
        a = q*math.pi/2; c, s = math.cos(a), math.sin(a)
        for i in range(n):
            t = i/n*math.pi/2; x = 1-math.sin(t); y = 1-math.cos(t); x, y = x**1.15, y**1.15
            pts.append(((x*c-y*s)*r, (x*s+y*c)*r))
    k = len(pts); v = [(x, y, -thick/2) for x, y in pts]+[(x, y, thick/2) for x, y in pts]
    f = [tuple(reversed(range(k))), tuple(range(k, 2*k))]+[(i, (i+1) % k, (i+1) % k+k, i+k) for i in range(k)]
    o = mesh('star', v, f, m, False); o.location = loc; o.rotation_euler = rot; return o

def arc(m, R, a0, a1, w, loc, rot=(math.pi/2, 0, 0)):
    """arco del logo: tubo que se afina en las puntas"""
    cu = bpy.data.curves.new('arc', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = w; cu.bevel_resolution = 6
    N = 90; sp = cu.splines.new('POLY'); sp.points.add(N)
    for i in range(N+1):
        u = i/N; a = a0+(a1-a0)*u; sp.points[i].co = (R*math.cos(a), R*math.sin(a), 0, 1); sp.points[i].radius = max(.05, math.sin(math.pi*u)**.6)
    sp.use_smooth = True
    o = bpy.data.objects.new('arc', cu); bpy.context.collection.objects.link(o); cu.materials.append(m); o.location = loc; o.rotation_euler = rot; return o

SHAPES = {  # a, b, n(superelipse), seg, alto, hombro, tapa
    'cubo':    dict(a=.62, b=.34, n=9,  seg=96, h=1.35, r=.10, cap='block'),
    'torre':   dict(a=.42, b=.32, n=8,  seg=96, h=1.85, r=.08, cap='block'),
    'cilindro':dict(a=.46, b=.46, n=2,  seg=96, h=1.55, r=.12, cap='cyl'),
    'octogono':dict(a=.60, b=.40, n=2,  seg=8,  h=1.40, r=.14, cap='oct', flat=True),
    'domo':    dict(a=.60, b=.32, n=5,  seg=96, h=1.55, r=.10, cap='ball', dome=True),
    'petaca':  dict(a=.72, b=.30, n=3.2,seg=96, h=1.20, r=.22, cap='cyl'),
    'facetado':dict(a=.54, b=.42, n=2,  seg=12, h=1.55, r=.18, cap='oct', flat=True, taper=.8),
    'gota':    dict(a=.60, b=.42, n=2.2,seg=96, h=1.45, r=.10, cap='ball', drop=True),
}
def bottle(shape, liquid, cap=GOLD, glass='#ffffff', loc=(0, 0, 0), rot=0, s=1, opaque=None, fill=.80):
    d = SHAPES[shape]; H, flat = d['h'], d.get('flat'); sec = section(d['a'], d['b'], d['n'], d['seg'])
    before = set(bpy.data.objects)
    def prof(z0, z1, inset, r):
        out = []
        for z, k in edge(z0, z1, r):
            u = z/H; f = 1
            if d.get('dome') and u > .6: f = math.sqrt(max(.0, 1-((u-.6)/.44)**2))*.72+.28
            if d.get('drop'): f = .62+.38*math.sin(math.pi*min(1, u*.78+.24))**.8
            if d.get('taper'): f = 1-(1-d['taper'])*abs(u-.45)*1.4
            out.append((z, (k*f)-inset/d['a'], (k*f)-inset/d['b']))
        return out
    def dense(p):
        q = []
        for i in range(len(p)-1):
            (z, a, b), (z2, a2, b2) = p[i], p[i+1]; n = 14 if z2-z > .3 else 1
            for j in range(n): q.append((z+(z2-z)*j/n, a+(a2-a)*j/n, b+(b2-b)*j/n))
        return q+[p[-1]]
    def build(z0, z1, inset, r):
        base = edge(z0, z1, r); zs = []
        for i in range(len(base)-1):
            z, k = base[i]; z2, k2 = base[i+1]; n = 22 if (z2-z > .3 and not flat) else 1
            zs += [(z+(z2-z)*j/n, k+(k2-k)*j/n) for j in range(n)]
        zs.append(base[-1]); out = []
        for z, k in zs:
            u = z/H; f = 1
            if d.get('dome') and u > .55: f = .30+.70*math.sqrt(max(0, 1-((u-.55)/.46)**2))
            if d.get('drop'): f = .45+.55*math.sin(math.pi*min(1, .22+u*.68))
            if d.get('taper'): f = 1-(1-d['taper'])*u
            out.append((z, k*f-inset/d['a'], k*f-inset/d['b']))
        return out
    if opaque:
        loft('body', sec, build(0, H, 0, d['r']), mat('laca', opaque, .16, 0, 0, 1.5, 1), not flat, .012 if flat else 0)
    else:
        loft('glass', sec, build(0, H, 0, d['r']), mat('vidrio', glass, .0, 0, 1, 1.47), not flat, .012 if flat else 0)
        loft('liq', sec, build(.13, H*fill, .055, d['r']*.6), mat('liq', liquid, 0, 0, 1, 1.36), not flat, .01 if flat else 0)
    gm = mat('oro', GOLD, .2, 1); cm = mat('tapa', cap, .2, 1 if cap == GOLD else 0, 0, 1.5, 1)
    circ = section(1, 1, 2, 64)
    loft('cuello', circ, [(H-.03, .17, .17), (H+.10, .17, .17)], gm, True, .008)
    loft('collar', circ, [(H-.005, .23, .23), (H+.045, .23, .23)], gm, True, .012)
    z = H+.07; k = d['cap']
    if k == 'block': loft('cap', section(.25, .22, 9, 96), [(zz+z, q, q) for zz, q in edge(0, .42, .04)], cm)
    if k == 'cyl': loft('cap', circ, [(zz+z, q*.24, q*.24) for zz, q in edge(0, .46, .03)], cm)
    if k == 'oct': loft('cap', section(.27, .27, 2, d['seg']), [(z, .92, .92), (z+.07, 1, 1), (z+.33, 1, 1), (z+.42, .72, .72)], cm, False, .01)
    if k == 'ball':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.26, location=(0, 0, z+.22), segments=64, ring_count=32); o = bpy.context.object; o.data.materials.append(cm)
        for p in o.data.polygons: p.use_smooth = True
    # emblema: la estrella de MURI
    yb = d['b']*(math.cos(math.pi/d['seg']) if d['seg'] == 8 else (.93 if d['seg'] == 12 else 1))
    star(gm, .15, (0, -yb*1.0-.012, H*.44), .02)
    root = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(root)
    for o in set(bpy.data.objects)-before-{root}: o.parent = root
    root.location = loc; root.rotation_euler = (0, 0, math.radians(rot)); root.scale = (s, s, s); return root

def area(loc, target, size, power, color='#ffffff', sy=None):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = lin(color)[:3]; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def cam(loc, target, lens, shift=(0, 0), fstop=None, focus=None):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.shift_x, c.shift_y = shift; c.sensor_fit = 'HORIZONTAL'
    o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus

def cyc(m, back=3.2, w=30):
    v, f, p = [], [], [(-14, 0)]+[(back-1.4+1.4*math.sin(t), 1.4-1.4*math.cos(t)) for t in [i/16*math.pi/2 for i in range(17)]]+[(back, 14)]
    for y, z in p: v += [(-w/2, y, z), (w/2, y, z)]
    for i in range(len(p)-1): f.append((2*i, 2*i+1, 2*i+3, 2*i+2))
    return mesh('cyc', v, f, m)

def plinth(m, r, h, loc):
    o = loft('pl', section(r, r, 2, 128), [(z, k, k) for z, k in edge(0, h, .03, 5)], m); o.location = loc; return o

def save(name, q=88):
    p = os.path.join(OUT, name+'.png'); s = bpy.context.scene; s.render.filepath = p; s.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    from PIL import Image
    Image.open(p).convert('RGB').save(os.path.join(OUT, name+'.webp'), quality=q, method=6); os.remove(p); print('ok', name, flush=True)

PRODUCTS = [('cubo','#8d1226',GOLD,None),('torre','#d98f3c','#4a0510',None),('cilindro','#f0a9a0',GOLD,None),('octogono','#b9641c',GOLD,None),
    ('domo','#e9b7b0','#6d0413',None),('petaca','#5fa3b8','#e9e2da',None),('facetado','#6b2a7a',GOLD,None),('gota','#e8c06a',GOLD,None),
    ('cubo','#000000',GOLD,'#1b1213'),('torre','#e7f0ea','#d9d4cd',None),('octogono','#000000',GOLD,'#6d0413'),('cilindro','#7a3a16','#1b1213',None)]

def product(i):
    sh, liq, cap, op = PRODUCTS[i]; reset(800, 960); world('#fff8f2', .62)
    cyc(mat('fondo', '#fbe6d6', .9), 3.4)
    bottle(sh, liq, cap, rot=-14, opaque=op)
    area((-3.2, -2.2, 3.6), (0, 0, .8), 1.6, 120, '#fffaf4', 3); area((3.4, -1.2, 1.8), (0, 0, .8), .5, 45, '#ffffff', 3)
    H = SHAPES[sh]['h']; cam((0, -7.2, 1.7), (0, 0, (H+.5)*.46), 92); save(f'frasco-{i+1:02d}')

HW, HM = (2400, 1000), (1200, 700)   # banner de escritorio y de celular
def view(mobile, z, target_z, lens, lens_m, up=1.0, tilt=0):
    """La escena va centrada en celular y a la derecha en escritorio, para dejar lugar al texto."""
    cam((0, -11, z), (0, 0, target_z), lens_m if mobile else lens, (0, tilt) if mobile else (-.235, tilt))

def box3(name, w, d, h, m, loc, rot=0, bevel=.02):
    v = [(x*w/2, y*d/2, z*h) for z in (0, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    o = mesh(name, v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, False, bevel)
    o.location = loc; o.rotation_euler = (0, 0, math.radians(rot)); return o

def sun(loc, target, power, color, angle=1.2):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = power; l.color = lin(color)[:3]; l.angle = math.radians(angle)
    o = bpy.data.objects.new('s', l); bpy.context.collection.objects.link(o)
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o

def hero1(mobile):
    """MURI: el arco y la estrella del logo sobre bordó profundo."""
    reset(*(HM if mobile else HW)); world('#5a0612', .16)
    cyc(mat('pared', '#5c0411', .8), 3.4); gold = mat('oro', '#d19a63', .18, 1)
    floor = mesh('piso', [(-15, -14, .004), (15, -14, .004), (15, 1.9, .004), (-15, 1.9, .004)], [(0, 1, 2, 3)], mat('piso', '#4a030d', .22, 0, 0, 1.45, .6))
    pl = mat('plinto', '#6d0413', .35, 0, 0, 1.45, .5)
    plinth(pl, 1.05, .34, (0, .1, 0)); plinth(pl, .78, .62, (1.55, .5, 0))
    bottle('cubo', '#ffae92', GOLD, loc=(0, 0, .34), rot=-10, s=1.34)
    bottle('gota', '#ffd27a', GOLD, loc=(-1.5, -.25, 0), rot=14, s=1.02)
    bottle('torre', '#f0b49c', '#fcecdf', loc=(1.55, .45, .62), rot=-20, s=.92)
    arc(gold, 2.5, math.radians(186), math.radians(36), .04, (0, 1.5, 1.15)); star(gold, .42, (2.28, 1.35, 2.72), .06, (math.pi/2, 0, math.radians(-12)))
    area((-4, -3.4, 5), (0, 0, 1), 1.4, 420, '#ffe6cf', 3.4); area((4.2, -1.2, 2.6), (0, 0, 1.2), .6, 190, '#fff1e4', 4)
    area((0, 2.6, 5.4), (0, .4, .8), 2.2, 200, '#ffc79a'); area((.4, 1.2, .3), (0, 3.4, 2.0), 1.6, 80, '#ff9d72')
    area((1.5, -9, 3.2), (.5, 0, 1.6), 5, 150, '#ffdcb8')
    view(mobile, 1.9, 1.56, 39, 59); save('hero-1-m' if mobile else 'hero-1')

def hero2(mobile):
    """Mayorista: seis perfumes distintos en escalera; los escalones 3 y 6 marcan los cambios de precio."""
    reset(*(HM if mobile else HW)); world('#fff3e8', .5)
    cyc(mat('p', '#f3d6c1', .9), 3.2); cr = mat('cr', '#f0d5c1', .7); wn = mat('wn', '#6d0413', .35, 0, 0, 1.45, .5)
    six = [('cilindro', '#f0a9a0', GOLD), ('petaca', '#e3a04a', '#6d0413'), ('cubo', '#a51c34', GOLD), ('torre', '#f3cfa0', '#4a0510'), ('domo', '#e6a59c', GOLD), ('gota', '#d98a35', GOLD)]
    for i, (sh, l, c) in enumerate(six):
        x, h = (i-2.5)*.98, .14+i*.27; box3('esc', .985, 1.7, h, wn if i in (2, 5) else cr, (x, .1, 0), 0, .012)
        bottle(sh, l, c, loc=(x, -.12, h), rot=-12+i*3, s=.74 if sh in ('petaca', 'cubo') else .8)
    sun((-5, -4.6, 5.4), (0, 0, 0), 1.55, '#fff0dc', 1.5)
    for k in range(5):   # sombra de ventana
        box3('som', .22, .05, 9, cr, (-8.2+k*1.5, -6.2, 0)).visible_camera = False
    area((-4, -4, 5), (0, 0, 1), 2, 90, '#fff8f0'); area((4.6, -2, 2.4), (0, 0, 1.2), .6, 70, '#fff', 4)
    view(mobile, 2.5, 1.5, 33, 57); save('hero-2-m' if mobile else 'hero-2')

def hero3(mobile):
    """Novedades: una caja recién abierta sobre dorado."""
    reset(*(HM if mobile else HW)); world('#f6d9b8', .55)
    cyc(mat('p', '#d3a273', .85), 3.0); wn = mat('wn', '#6d0413', .4, 0, 0, 1.45, .4); cr = mat('cr', '#fcecdf', .85); gold = mat('oro', '#d9a570', .22, 1)
    star(mat('est', '#e3b98c', .5), 2.0, (0, 2.8, 1.95), .16)
    W, D, H, T = 1.75, 1.35, .92, .05
    for w, d, x, y in ((W, T, 0, -D/2), (W, T, 0, D/2), (T, D, -W/2, 0), (T, D, W/2, 0)): box3('caja', w, d, H, wn, (x, y, 0), 0, .012)
    box3('forro', W-.08, D-.08, .5, cr, (0, 0, .02), 0, .03); star(gold, .2, (0, -D/2-.04, H*.5), .02)
    bottle('facetado', '#f2ae55', GOLD, loc=(0, 0, .52), rot=-10, s=1.12)
    box3('tapa', W*.86, D*.9, .26, wn, (1.66, -.3, 0), -10, .02)
    bottle('cilindro', '#f3b7a6', '#fcecdf', loc=(-1.6, -.35, 0), rot=12, s=.84); bottle('petaca', '#a3263b', GOLD, loc=(1.66, -.3, .26), rot=-20, s=.82)
    area((-4, -3.4, 4.8), (0, 0, 1), 1, 330, '#fff2e2', 2.4); area((4.2, -1.6, 2.6), (0, 0, 1.2), .6, 140, '#fff', 4); area((0, 1.4, 5), (0, 2.8, 1.8), 2, 90, '#ffe0b8')
    view(mobile, 2.3, 1.42, 39, 60); save('hero-3-m' if mobile else 'hero-3')

def cat(kind):
    reset(1100, 900); world('#fff6ee' if kind == 'disenador' else '#7a1322', .5 if kind == 'disenador' else .4)
    if kind == 'arabes':
        cyc(mat('p', '#7a0a1c', .8), 2.4); g = mat('g', '#c9925f', .22, 1); plinth(mat('pl', '#8a1226', .5), 2.4, .2, (0, 0, 0))
        bottle('domo', '#ffc861', GOLD, loc=(-.75, 0, .2), rot=-8, s=1.1); bottle('facetado', '#ffd9a0', GOLD, loc=(.8, -.2, .2), rot=-18, s=.92)
        arc(g, 1.9, math.radians(190), math.radians(20), .03, (0, 1.3, 1.2))
    else:
        cyc(mat('p', '#f3d3bc', .9), 2.4); plinth(mat('pl', '#fbe9db', .6), 2.4, .2, (0, 0, 0))
        bottle('torre', '#eef2e6', '#d9d4cd', loc=(-.6, 0, .2), rot=-8, s=1.05); bottle('cubo', '#f0a9a0', '#6d0413', loc=(.75, -.3, .2), rot=-20, s=.92)
    area((-3.6, -3, 4.6), (0, 0, 1), 1.2, 460 if kind == 'arabes' else 230, '#fff8f0', 3); area((4, -1.5, 2.4), (0, 0, 1.2), .6, 130 if kind == 'arabes' else 70, '#fff', 4)
    cam((0, -8.5, 1.8), (0, 0, 1.25), 62); save('cat-'+kind)

J = {f'p{i+1}': (lambda i=i: product(i)) for i in range(len(PRODUCTS))}
for n, fn in (('hero1', hero1), ('hero2', hero2), ('hero3', hero3)): J[n] = lambda fn=fn: fn(False); J[n+'m'] = lambda fn=fn: fn(True)
J['arabes'] = lambda: cat('arabes'); J['disenador'] = lambda: cat('disenador')
os.makedirs(OUT, exist_ok=True)
for k in (J if WHAT == 'all' else WHAT.split(',')): J[k]()
