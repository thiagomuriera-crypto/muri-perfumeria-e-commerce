"""Genera los ambientes de la portada animada: el escenario vacío de cada clima, sin frascos ni ingredientes.
Uso: python render_ambientes.py <salida> <clima,clima|all> [escala] [muestras]      Requiere: pip install bpy numpy pillow
El foco de luz cae al 66 % del ancho: ahí flota el frasco en computadora, y en celular se recorta alrededor."""
import sys, math, os
ARGS = sys.argv[1:]; sys.argv = [sys.argv[0], ARGS[0], '', *ARGS[2:4]]
# Comparte luces, materiales y cámara con los banners
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render_escenas.py')).read().split('\nJ = {}')[0]; exec(src)
import numpy as np, random

def surface(m, kind, amp, seed=1, y0=-9, y1=9, n=(420, 300), z=0):
    """Tela (pliegues anchos que convergen) o líquido (ondas finas)."""
    r = np.random.default_rng(seed); X, Y = np.meshgrid(np.linspace(-11, 11, n[0]), np.linspace(y0, y1, n[1])); Z = np.zeros_like(X)
    if kind == 'seda':
        W = .9*np.sin(Y*.55+1)+.5*np.sin(Y*1.1+X*.2)
        for f, a, p in ((.9, 1, 0), (1.7, .55, 1.3), (3.1, .22, 2.1)): Z += a*np.sin((X+W)*f+p+.35*np.sin(Y*.8*f+p))*(.55+.45*np.sin(Y*.5+p))
        Z = np.abs(Z)**1.25*np.sign(Z)
    else:
        for _ in range(26):
            t, f, p = r.uniform(0, 2*math.pi), r.uniform(1.2, 7), r.uniform(0, 6.28); Z += np.sin((X*math.cos(t)+Y*math.sin(t))*f+p)/f**1.15
        D = np.hypot(X, Y*1.0+.6); Z += 1.3*np.sin(D*6)*np.exp(-D*.55)   # anillos debajo del frasco
    V = np.stack([X, Y, Z*amp+z], -1).reshape(-1, 3).tolist(); w = n[0]
    F = [(j*w+i, j*w+i+1, (j+1)*w+i+1, (j+1)*w+i) for j in range(n[1]-1) for i in range(w-1)]; return mesh('sup', V, F, m)

def glow(color, k):
    m = bpy.data.materials.new('luz'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e, o = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial')
    e.inputs[0].default_value = lin(color); e.inputs[1].default_value = k; t.links.new(e.outputs[0], o.inputs[0]); return m

def bokeh(cols, n, seed, k=3, lo=.3, hi=5, y=(5, 8)):
    r = random.Random(seed); ms = [glow(c, k*r.uniform(.2, .8)) for c in cols*2]
    for i in range(n):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r.uniform(.04, .13), segments=12, ring_count=8, location=(r.uniform(-9, 7), r.uniform(*y), r.uniform(lo, hi))); bpy.context.object.data.materials.append(ms[i % len(ms)])

def wall(c, y=8.5): return mesh('pared', [(-30, y, -4), (30, y, -4), (30, y, 20), (-30, y, 20)], [(0, 1, 2, 3)], mat('pared', c, .95))
def lado(*a):
    """Luz lateral que modela sin dejar un manchón blanco reflejado en el líquido."""
    area(*a).visible_glossy = False
def halo(color, power, z=2.1, y=5.5, size=.5): area((0, y, z), (0, 8.5, z+.1), size, power, color)
def sol(color, k, x=0, z=1.6, r=1.0):
    """Sol desenfocado detrás del frasco: conserva su color, que un foco sobre la pared mezclaría."""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=48, ring_count=24, location=(x, 7, z)); bpy.context.object.data.materials.append(glow(color, k))
def suave(name):
    """Desenfoca lo que está detrás del horizonte, como un lente luminoso: las luces quedan difusas."""
    from PIL import Image, ImageFilter
    p = os.path.join(OUT, name+'.webp'); a = Image.open(p).convert('RGB'); w, h = a.size; m = Image.new('L', (1, h)); m.putdata([int(255*min(1, max(0, (.56-y/h)/.1))) for y in range(h)])
    a = Image.composite(a.filter(ImageFilter.GaussianBlur(w/130)), a, m.resize(a.size)); (sol_suave(a) if name in ('amb-citrico', 'amb-tropical') else a).save(p, quality=74, method=6)
def sol_suave(a, y=.34, k=.55):
    """Resplandor sobre el sol, para que se funda con el aire en vez de quedar como un disco plano."""
    from PIL import Image, ImageChops, ImageFilter, ImageDraw
    w, h = a.size; g = Image.new('RGB', (w//4, h//4)); d = ImageDraw.Draw(g); x, y = w/4*.66, h/4*y
    for r, c in ((h*.17, (70, 50, 22)), (h*.075, (150, 128, 80)), (h*.032, (255, 244, 210))): d.ellipse((x-r, y-r, x+r, y+r), fill=tuple(int(v*k) for v in c))
    return ImageChops.screen(a, g.filter(ImageFilter.GaussianBlur(h/4*.055)).resize(a.size, 3))
def shot(name, fstop=.28, z=1.9, tz=1.25):
    cam((0, -10, z), (0, 0, tz), 40, (-.16, 0), fstop, 9.6); save('amb-'+name, 95); suave('amb-'+name)
def start(c, k): reset(2200, 1240); world(c, k); bpy.context.scene.view_settings.view_transform = 'Filmic'; bpy.context.scene.view_settings.look = 'High Contrast'; bpy.context.scene.cycles.max_bounces = 8

def noche():
    start('#150a24', .35); wall('#1d1030'); surface(mat('piso', '#0a0710', .09, .55, 0, 1.45, 1), 'agua', .022, 3)
    bokeh(['#ff4fa0', '#a46bff', '#ffb36b', '#5f7dff'], 120, 7, 16); halo('#8a3cff', 620)
    area((-6, 1, 4), (0, 0, 1), 1, 320, '#ff3f92', 4); area((6, 1, 4), (0, 0, 1), 1, 260, '#5b6cff', 4); shot('noche', .2)
def gourmand():
    start('#2a1206', .3); wall('#5a2a10'); surface(mat('seda', '#7a3a12', .32, .25, 0, 1.45, .4), 'seda', .55, 2, z=-.5); bokeh(['#ffc069', '#ff9a3c'], 70, 3, 9, 1.2)
    halo('#ffa552', 760); lado((-5, -2, 5), (0, 0, 0), 1.2, 620, '#ffc98a', 3); area((5, 2, 3), (0, 0, .5), .8, 260, '#ff8a3a', 3); shot('gourmand')
def ambar():
    start('#1c0a06', .3); wall('#3b170c'); surface(mat('liq', '#4a1d0c', .07, .1, 0, 1.5, 1), 'agua', .075, 11); bokeh(['#f2b25c', '#c9742f'], 60, 9, 8, 1)
    halo('#d97a35', 640); lado((-5, 3, 4), (0, 0, 0), 1, 620, '#ffcf8f', 5); lado((5, 3, 3), (0, 0, 0), .8, 320, '#ff9c55', 4); shot('ambar')
def citrico():
    start('#8fdcf5', .55); wall('#35b4de'); surface(mat('agua', '#1aa3cf', .05, 0, 0, 1.33, 1), 'agua', .06, 5); bokeh(['#ffffff', '#ffe2a8'], 50, 4, 7, 1)
    halo('#e9fbff', 500); sol('#ffb14a', 2.2, 0, 2.2, 1.5); lado((-5, 2, 5), (0, 0, 0), 2, 700, '#fff1d8', 4); lado((5, 3, 2.4), (0, 0, .2), 1, 420, '#ff9a2e', 4); shot('citrico')
def dulce():
    start('#ffb3c9', .4); wall('#f0749c'); surface(mat('seda', '#ee5f8e', .3, 0, 0, 1.45, .5), 'seda', .55, 6, z=-.5); bokeh(['#fff0f4', '#ffd0a8'], 60, 12, 6, 1.2)
    halo('#ffd9dc', 900); lado((-5, -2, 5), (0, 0, 0), 1.4, 560, '#fff2ea', 3); area((5, 2, 3), (0, 0, .4), .8, 260, '#ffc48a', 3); shot('dulce')
def hielo():
    start('#9fd0f2', .4); wall('#2a6fb0'); surface(mat('agua', '#1c5f9e', .05, 0, 0, 1.33, 1), 'agua', .05, 8)
    ic = mat('hielo', '#e3f4ff', .12, 0, .96, 1.31); r = random.Random(5)
    for i in range(20):
        a = r.uniform(0, 6.28); d = r.uniform(2.6, 7); s = r.uniform(.35, .85); o = box3('hielo', s, s*r.uniform(.8, 1.2), s*r.uniform(.6, 1.1), ic, (math.cos(a)*d, abs(math.sin(a))*d*.8+.2, -s*.25), r.uniform(0, 90), .05); o.rotation_euler = (r.uniform(-.3, .3), r.uniform(-.3, .3), r.uniform(0, 3))
    halo('#d8f1ff', 1100); lado((-5, 2, 5), (0, 0, 0), 2, 760, '#ffffff', 4); area((5, 3, 3), (0, 0, .3), 1, 380, '#8fd0ff', 4); shot('hielo')
def marmol():
    start('#f3ebe1', .22); wall('#e4d6c6'); surface(mat('seda', '#f4ebe0', .42, 0, 0, 1.45, .2), 'seda', .6, 9, z=-.5); g = mat('oro', '#d6a45c', .16, 1)
    arc(g, 2.35, math.radians(-25), math.radians(205), .035, (0, 2.6, 1.5)); arc(g, 2.9, math.radians(20), math.radians(160), .018, (0, 3.2, 1.5))
    halo('#fff3dc', 120); lado((-5, -3, 5), (0, 0, 0), .5, 620, '#fff4e4', 1.2); area((5, 1, 3), (0, 0, .4), .8, 130, '#ffd9a8', 3); shot('marmol', .9)
def tropical():
    start('#0aa6b5', .35); wall('#0b8fa3'); surface(mat('agua', '#0794a6', .05, .1, 0, 1.33, 1), 'agua', .07, 14); bokeh(['#ffc247', '#ff7a3c', '#9ff5ea'], 90, 6, 9, .8)
    halo('#8ffff0', 260); sol('#ff8a2e', 2.4, 0, 2.0, 1.4); lado((-5, 2, 5), (0, 0, 0), 1.6, 640, '#d8fff6', 4); lado((5, 3, 2.6), (0, 0, .2), 1, 560, '#ff8a2a', 4); shot('tropical')

A = {f.__name__: f for f in (noche, gourmand, ambar, citrico, dulce, hielo, marmol, tropical)}
os.makedirs(OUT, exist_ok=True)
for k in A if ARGS[1] == 'all' else ARGS[1].split(','): A[k]()
