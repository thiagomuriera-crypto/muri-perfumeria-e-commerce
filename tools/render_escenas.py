"""Genera los fondos de los banners y las categorías de MURI. No dibuja frascos genéricos.
Uso: python render_escenas.py <salida> <escena|all> [escala] [muestras] [carpeta de fotos]      Requiere: pip install bpy pillow
Con la carpeta de fotos (<slug>.png recortadas) pone perfumes del catálogo en la escena; esas versiones NO van al repo público."""
import bpy, math, sys, os
from mathutils import Vector
OUT, WHAT = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 96
FOTOS = sys.argv[5] if len(sys.argv) > 5 else ''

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

def perfume(slug, loc, h):
    """Foto recortada de un perfume del catálogo (FOTOS/<slug>.png, fondo transparente), parada en la escena y con su sombra.
    Sin la foto no se dibuja nada: nunca un frasco inventado."""
    p = FOTOS and os.path.join(FOTOS, slug+'.png')
    if not p: return
    img = bpy.data.images.load(os.path.abspath(p)); w = h*img.size[0]/img.size[1]
    m = bpy.data.materials.new(slug); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new
    tx, em, tr, mx, out = N('ShaderNodeTexImage'), N('ShaderNodeEmission'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeMixShader'), N('ShaderNodeOutputMaterial')
    tx.image = img; tx.extension = 'CLIP'
    for a, b in ((tx.outputs[0], em.inputs[0]), (tx.outputs[1], mx.inputs[0]), (tr.outputs[0], mx.inputs[1]), (em.outputs[0], mx.inputs[2]), (mx.outputs[0], out.inputs[0])): t.links.new(a, b)
    me = bpy.data.meshes.new(slug); me.from_pydata([(-w/2, 0, 0), (w/2, 0, 0), (w/2, 0, h), (-w/2, 0, h)], [], [(0, 1, 2, 3)]); uv = me.uv_layers.new()
    for k, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[k].uv = c
    o = bpy.data.objects.new(slug, me); bpy.context.collection.objects.link(o); me.materials.append(m); o.location = loc
    # Volumen que la cámara no ve: da la sombra de apoyo que una foto plana no tiene.
    v = box3('vol', w*.86, .34, h*.8, mat('vol', '#201010', 1), (loc[0], loc[1]+.2, loc[2]+.004)); v.visible_camera = v.visible_glossy = False; return o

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

TRIO = {  # banner principal: izquierda, centro y derecha
    '': ['lattafa-qaed-al-fursan', 'rayhaan-corium', 'lattafa-ejaazi'],
    'b': ['lattafa-victoria', 'rasasi-hawas-verde', 'lattafa-angham-second-song'],
    'c': ['lattafa-eternal-oud', 'jo-milano-game-of-spades-fullhouse', 'lattafa-al-nashama-caprice'],
    'd': ['lattafa-nebras-pride', 'zimaya-tiramisu-caramel', 'lattafa-opulent-dubai']}
BAJOS = ('lattafa-opulent-dubai', 'lattafa-victoria', 'lattafa-qaed-al-fursan')   # fotos apaisadas: a la misma altura quedarían más anchas
ARABES = {'': ['lattafa-badee-al-oud-amethyst', 'lattafa-victoria'], 'b': ['rayhaan-corium', 'lattafa-ejaazi'],
    'c': ['rasasi-hawas-verde', 'lattafa-angham-second-song'], 'd': ['zimaya-tiramisu-coco', 'lattafa-qaed-al-fursan']}
def hero1(mobile, v=''):
    """MURI: el arco y la estrella del logo sobre bordó profundo."""
    reset(*(HM if mobile else HW)); world('#5a0612', .16)
    cyc(mat('pared', '#5c0411', .8), 3.4); gold = mat('oro', '#d19a63', .18, 1)
    floor = mesh('piso', [(-15, -14, .004), (15, -14, .004), (15, 1.9, .004), (-15, 1.9, .004)], [(0, 1, 2, 3)], mat('piso', '#4a030d', .22, 0, 0, 1.45, .6))
    pl = mat('plinto', '#6d0413', .35, 0, 0, 1.45, .5)
    plinth(pl, 1.05, .34, (0, .1, 0)); plinth(pl, .78, .62, (1.55, .5, 0))
    a, b, c = TRIO[v]; perfume(b, (0, -.45, .34), 1.95); perfume(a, (-1.85, -.75, 0), 1.6 if a in BAJOS else 1.75); perfume(c, (1.75, .05, .62), 1.15 if c in BAJOS else 1.35)
    arc(gold, 2.5, math.radians(186), math.radians(36), .04, (0, 1.5, 1.15)); star(gold, .42, (2.28, 1.35, 2.72), .06, (math.pi/2, 0, math.radians(-12)))
    area((-4, -3.4, 5), (0, 0, 1), 1.4, 420, '#ffe6cf', 3.4); area((4.2, -1.2, 2.6), (0, 0, 1.2), .6, 190, '#fff1e4', 4)
    area((0, 2.6, 5.4), (0, .4, .8), 2.2, 200, '#ffc79a'); area((.4, 1.2, .3), (0, 3.4, 2.0), 1.6, 80, '#ff9d72')
    area((1.5, -9, 3.2), (.5, 0, 1.6), 5, 150, '#ffdcb8')
    view(mobile, 1.9, 1.56, 39, 50); save(f'hero-1{v}-m' if mobile else f'hero-1{v}')

ESCALERA = {  # el banner mayorista rota: un juego de perfumes por visita
    '': ['lattafa-angham-second-song', 'lattafa-opulent-dubai', 'rasasi-hawas-verde', 'lattafa-nebras-pride'],
    'b': ['zimaya-tiramisu-caramel', 'lattafa-qaed-al-fursan', 'jo-milano-game-of-spades-fullhouse', 'lattafa-badee-al-oud-amethyst'],
    'c': ['lattafa-victoria', 'rayhaan-corium', 'lattafa-ejaazi', 'zimaya-tiramisu-coco'],
    'd': ['lattafa-al-nashama-caprice', 'lattafa-eternal-oud', 'lattafa-mashrabya', 'montale-arabians-tonka']}
def hero2(mobile, v=''):
    """Mayorista: cuatro perfumes del catálogo en escalera; el tercer escalón marca el cambio de precio."""
    reset(*(HM if mobile else HW)); world('#fff3e8', .5)
    cyc(mat('p', '#f3d6c1', .9), 3.2); cr = mat('cr', '#f0d5c1', .7); wn = mat('wn', '#6d0413', .35, 0, 0, 1.45, .5)
    for i, slug in enumerate(ESCALERA[v]):
        x, h = (i-1.5)*1.5, .14+i*.34; box3('esc', 1.505, 1.7, h, wn if i == 2 else cr, (x, .1, 0), 0, .012)
        perfume(slug, (x, -.5, h), 1.2 if slug in BAJOS else 1.42)
    sun((-5, -4.6, 5.4), (0, 0, 0), 1.55, '#fff0dc', 1.5)
    for k in range(5):   # sombra de ventana
        box3('som', .22, .05, 9, cr, (-8.2+k*1.5, -6.2, 0)).visible_camera = False
    area((-4, -4, 5), (0, 0, 1), 2, 90, '#fff8f0'); area((4.6, -2, 2.4), (0, 0, 1.2), .6, 70, '#fff', 4)
    view(mobile, 2.5, 1.5, 30, 50); save(f'hero-2{v}-m' if mobile else f'hero-2{v}')

def hero3(mobile):
    """Novedades: una caja de regalo sobre dorado. Sin perfumes, para no presentar como nuevo uno que no lo es."""
    reset(*(HM if mobile else HW)); world('#f6d9b8', .55)
    cyc(mat('p', '#d3a273', .85), 3.0); wn = mat('wn', '#6d0413', .4, 0, 0, 1.45, .4); cr = mat('cr', '#fcecdf', .85); gold = mat('oro', '#d9a570', .22, 1)
    star(mat('est', '#e3b98c', .5), 2.0, (0, 2.8, 1.95), .16)
    W, D, H, T = 1.75, 1.35, .92, .05
    for w, d, x, y in ((W, T, 0, -D/2), (W, T, 0, D/2), (T, D, -W/2, 0), (T, D, W/2, 0)): box3('caja', w, d, H, wn, (x, y, 0), 0, .012)
    box3('forro', W-.08, D-.08, .5, cr, (0, 0, .02), 0, .03); star(gold, .2, (0, -D/2-.04, H*.5), .02)
    box3('tapa', W+.08, D+.08, .3, wn, (0, 0, H-.12), 0, .02); box3('cinta', .2, D+.1, H+.2, gold, (.45, 0, 0), 0, .01)
    for x, k in ((-1.75, .62), (1.8, .46)): box3('caja2', k*1.5, k*1.3, k, wn if x > 0 else cr, (x, -.2, 0), 12 if x < 0 else -14, .02); star(gold, k*.24, (x, -.2-k*.65-.05, k*.5), .02, (math.pi/2, 0, math.radians(12 if x < 0 else -14)))
    area((-4, -3.4, 4.8), (0, 0, 1), 1, 330, '#fff2e2', 2.4); area((4.2, -1.6, 2.6), (0, 0, 1.2), .6, 140, '#fff', 4); area((0, 1.4, 5), (0, 2.8, 1.8), 2, 90, '#ffe0b8')
    view(mobile, 2.3, 1.42, 39, 60); save('hero-3-m' if mobile else 'hero-3')

DISENADOR = {'': ['montale-arabians-tonka', 'jo-milano-game-of-spades-fullhouse'], 'b': ['calvin-klein-ck-one', 'montale-arabians-tonka'],
    'c': ['jo-milano-game-of-spades-fullhouse', 'calvin-klein-ck-one']}
def cat(kind, v=''):
    reset(1100, 900); world('#fff6ee' if kind == 'disenador' else '#7a1322', .5 if kind == 'disenador' else .4)
    if kind == 'arabes':
        cyc(mat('p', '#7a0a1c', .8), 2.4); g = mat('g', '#c9925f', .22, 1); plinth(mat('pl', '#8a1226', .5), 2.4, .2, (0, 0, 0))
        a, b = ARABES[v]; perfume(a, (-.72, -.5, .2), 1.7); perfume(b, (.98, -.8, .2), 1.3 if b in BAJOS else 1.45)
        arc(g, 1.9, math.radians(190), math.radians(20), .03, (0, 1.3, 1.2))
    else:
        cyc(mat('p', '#f3d3bc', .9), 2.4); plinth(mat('pl', '#fbe9db', .6), 2.4, .2, (0, 0, 0))
        a, b = DISENADOR[v]; perfume(a, (-.5, -.5, .2), 1.3 if a == 'calvin-klein-ck-one' else 1.5); perfume(b, (.72, -.8, .2), 1.15 if b == 'calvin-klein-ck-one' else 1.3)
    area((-3.6, -3, 4.6), (0, 0, 1), 1.2, 460 if kind == 'arabes' else 230, '#fff8f0', 3); area((4, -1.5, 2.4), (0, 0, 1.2), .6, 130 if kind == 'arabes' else 70, '#fff', 4)
    cam((0, -8.5, 1.8), (0, 0, 1.25), 62); save('cat-'+kind+v)

J = {}
for n, fn in (('hero1', hero1), ('hero2', hero2), ('hero3', hero3)): J[n] = lambda fn=fn: fn(False); J[n+'m'] = lambda fn=fn: fn(True)
for v in 'bcd': J['hero1'+v] = lambda v=v: hero1(False, v); J['hero1'+v+'m'] = lambda v=v: hero1(True, v); J['arabes'+v] = lambda v=v: cat('arabes', v)
for v in 'bcd': J['hero2'+v] = lambda v=v: hero2(False, v); J['hero2'+v+'m'] = lambda v=v: hero2(True, v)
J['arabes'] = lambda: cat('arabes'); J['disenador'] = lambda: cat('disenador')
for v in 'bc': J['disenador'+v] = lambda v=v: cat('disenador', v)
os.makedirs(OUT, exist_ok=True)
for k in ([k for k in J if FOTOS or not k[:6] in ('hero1b', 'hero1c', 'hero1d', 'hero2b', 'hero2c', 'hero2d') and k not in ('arabesb', 'arabesc', 'arabesd', 'disenadorb', 'disenadorc')] if WHAT == 'all' else WHAT.split(',')): J[k]()
