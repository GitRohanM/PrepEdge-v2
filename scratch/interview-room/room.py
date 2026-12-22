"""Builds the interview room in Blender and renders stills with Cycles.

  python room.py <font.ttf> <out-dir> <shot,shot> [--scale 1] [--samples 128] [--letters white|blue]

Units are metres and Z is up. The candidate sits at -X, the interviewer at +X.
"""
import argparse, math, os, random
import bpy
from mathutils import Vector, noise

ap = argparse.ArgumentParser()
ap.add_argument('font'); ap.add_argument('out'); ap.add_argument('shots')
ap.add_argument('--scale', type=float, default=1); ap.add_argument('--samples', type=int, default=128)
ap.add_argument('--letters', default='white'); ap.add_argument('--exposure', type=float, default=-.12)
A = ap.parse_args()

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(4)


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


def material(name, color, rough=.6, bump=None, **inputs):
    """Principled material. bump = (kind, texture scale, strength, distance in metres)."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough
    for k, v in inputs.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    if bump:
        kind, scale, strength, dist = bump
        co = nt.nodes.new('ShaderNodeTexCoord'); bn = nt.nodes.new('ShaderNodeBump')
        bn.inputs['Strength'].default_value = strength; bn.inputs['Distance'].default_value = dist
        if kind == 'weave':
            mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'ADD'
            for i, axis in enumerate('XY'):
                w = nt.nodes.new('ShaderNodeTexWave'); w.bands_direction = axis
                w.inputs['Scale'].default_value = scale; w.inputs['Distortion'].default_value = 1.2
                w.inputs['Detail Scale'].default_value = 3
                nt.links.new(co.outputs['Object'], w.inputs['Vector']); nt.links.new(w.outputs['Fac'], mul.inputs[i])
            h = mul.outputs[0]
        elif kind == 'pores':
            t = nt.nodes.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = scale
            nt.links.new(co.outputs['Object'], t.inputs['Vector']); h = t.outputs['Distance']
        else:
            t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
            nt.links.new(co.outputs['Object'], t.inputs['Vector']); h = t.outputs[0]
        nt.links.new(h, bn.inputs['Height']); nt.links.new(bn.outputs['Normal'], b.inputs['Normal'])
    return m


BLUE = '#0f5ad2'
M = dict(
    wall=material('wall', BLUE, .85, ('noise', 38, .22, .004)),
    floor=material('floor', '#0d50be', .42, ('noise', 16, .10, .004)),
    table=material('table', '#1463dc', .24, ('noise', 60, .03, .001), Coat_Weight=.4, Coat_Roughness=.12),
    fabric=material('fabric', '#0b45aa', .95, ('weave', 130, .5, .0012), Sheen_Weight=.08, Sheen_Roughness=.4),
    steel=material('steel', '#dfe3e8', .11, None, Metallic=1.0),
    black=material('black', '#11131a', .42, ('noise', 400, .12, .0006)),
    foam=material('foam', '#f9b400', .95, ('pores', 480, 1.0, .0016), Subsurface_Weight=.12, Subsurface_Scale=.01),
    block=material('block', '#f9b400', .55, ('noise', 90, .10, .001)),
    white=material('white', '#f5f4ef', .5, ('noise', 60, .06, .001)),
    blue=material('blue', BLUE, .45, ('noise', 60, .06, .001)),
    glass=material('glass', '#ffffff', 0, None, Transmission_Weight=1.0, IOR=1.45),
    water=material('water', '#f2f8ff', 0, None, Transmission_Weight=1.0, IOR=1.33),
)


def link(name, data, m=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, data); scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.parent = loc, rot, parent
    if m: data.materials.append(M[m])
    return o


def mesh(name, verts, faces, m, smooth=True, **k):
    d = bpy.data.meshes.new(name); d.from_pydata(verts, [], faces); d.validate()
    if smooth: d.polygons.foreach_set('use_smooth', [True] * len(d.polygons))
    return link(name, d, m, **k)


def tube(name, pts, r, m, corner=0, closed=False, **k):
    """Round pipe through pts. Corners are replaced with arcs."""
    P = [Vector(p) for p in pts]; n = len(P); path = []
    for i, p in enumerate(P):
        if corner and (closed or 0 < i < n - 1):
            a, b = P[i - 1], P[(i + 1) % n]
            s = p + (a - p).normalized() * min(corner, (a - p).length / 2.05)
            e = p + (b - p).normalized() * min(corner, (b - p).length / 2.05)
            for j in range(15):
                t = j / 14; path.append(s.lerp(p, t).lerp(p.lerp(e, t), t))
        else: path.append(p)
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True
    s = c.splines.new('POLY'); s.points.add(len(path) - 1); s.use_cyclic_u = closed; s.use_smooth = True
    for q, p in zip(s.points, path): q.co = (*p, 1)
    return link(name, c, m, **k)


def lathe(name, prof, m, seg=128, **k):
    V, F = [], []
    for r, z in prof:
        V += [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z) for i in range(seg)]
    for j in range(len(prof) - 1):
        F += [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for i in range(seg)]
    o = mesh(name, V, F, m, **k)
    # Glass renders black if any normal points inwards.
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    return o


def box(name, size, m, bevel=.004, **k):
    x, y, z = (s / 2 for s in size)
    V = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = mesh(name, V, F, m, smooth=True, **k)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 5; b.harden_normals = True
    return o


def cushion(name, w, d, h, puff, bend=0, **k):
    """Two domed panels meeting at a piped seam."""
    seg, rings = 160, 26
    def edge(t):
        c, s = math.cos(t), math.sin(t); q = (abs(c) ** 5 + abs(s) ** 5) ** -.2
        return c * q * w / 2, s * q * d / 2
    def lift(y): return bend * (y / (d / 2)) ** 2
    V, F = [], []
    for side in (1, -1):
        base = len(V)
        for j in range(rings + 1):
            r = math.sin(j / rings * math.pi / 2)
            z = h / 2 * math.sqrt(max(0, 1 - r ** 6)) + puff * (1 - r * r)
            for i in range(seg):
                x, y = edge(2 * math.pi * i / seg)
                n = noise.noise((x * r * 9, y * r * 9, side * 3)) * .0022 * (1 - r ** 8)
                V.append((x * r, y * r, side * (z + n) + lift(y * r)))
        for j in range(rings):
            for i in range(seg):
                f = (base + j * seg + i, base + j * seg + (i + 1) % seg, base + (j + 1) * seg + (i + 1) % seg, base + (j + 1) * seg + i)
                F.append(f if side < 0 else f[::-1])
    o = mesh(name, V, F, 'fabric', **k)
    e = [edge(2 * math.pi * i / seg) for i in range(seg)]
    tube(name + 'Piping', [(x * 1.003, y * 1.003, lift(y)) for x, y in e], .0042, 'fabric', closed=True, parent=o)
    return o


def chair(x, turn):
    g = link('chair', None, loc=(x, 0, 0), rot=(0, 0, turn)); w, r = .235, .0125
    side = lambda s: [(-.25, s * w, .85), (-.2, s * w, .452), (.25, s * w, .468), (.27, s * w, r), (-.24, s * w, r)]
    tube('frame', side(-1) + side(1)[::-1], r, 'steel', corner=.075, closed=True, parent=g)
    cushion('seat', .45, .455, .05, .013, loc=(.025, 0, .508), rot=(0, -.035, 0), parent=g)
    cushion('back', .30, .455, .042, .010, bend=.012, loc=(-.212, 0, .725), rot=(0, math.pi / 2 + .125, 0), parent=g)


def microphone(loc, turn):
    g = link('mic', None, loc=loc, rot=(0, 0, turn))
    lathe('base', [(0, 0), (.066, 0), (.07, .002), (.071, .006), (.071, .016), (.069, .0195), (.065, .021), (.02, .0225), (.0135, .025), (.012, .04), (.0085, .042), (0, .042)], 'black', parent=g)
    tube('neck', [(0, 0, .03), (0, 0, .18), (-.062, 0, .262)], .0052, 'steel', corner=.09, parent=g)
    h = link('head', None, loc=(-.098, 0, .311), rot=(0, -.62, 0), parent=g)
    lathe('body', [(0, -.128), (.0085, -.128), (.0125, -.124), (.0165, -.09), (.0195, -.06), (.0195, 0), (0, 0)], 'black', parent=h)
    lathe('ring', [(.0165, -.079), (.0197, -.079), (.0205, -.0775), (.0205, -.0725), (.0197, -.071), (.0165, -.071)], 'steel', parent=h)
    # Foam windscreen: a capsule with lumpy, slightly torn skin.
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=7, radius=1)
    for v in bm.verts:
        n = v.co.normalized(); k = .047 * (1 - .010 * noise.noise(n * 4) - .022 * abs(noise.noise(n * 60)) - .022 * abs(noise.noise(n * 110)))
        z = n.z * k + math.copysign(min(1, abs(n.z) * 3), n.z) * .008
        if z < -.045: z = -.045 + (z + .045) * .25
        v.co = (n.x * k, n.y * k, z)
    d = bpy.data.meshes.new('foam'); bm.to_mesh(d); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons))
    link('foam', d, 'foam', parent=h)


def page(path, seed):
    """A printed sheet, drawn as an image so it looks like a real document."""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (1240, 1754), '#fbfaf6'); d = ImageDraw.Draw(im); R = random.Random(seed)
    d.text((110, 110), 'Interview notes' if seed == 1 else 'Questions', font=ImageFont.truetype(A.font, 74), fill='#14161f')
    y = 260
    while y < 1580:
        d.rectangle((110, y, 110 + R.randint(200, 420), y + 20), fill='#14161f'); y += 48
        for _ in range(R.randint(3, 5)):
            x = 110; end = R.randint(760, 1120)
            while x < end:
                w = R.randint(26, 110); d.rectangle((x, y, min(x + w, end), y + 11), fill='#6d7180'); x += w + 14
            y += 31
        y += 40
    im.save(path)


def sheet(loc, turn, seed):
    f = os.path.join(A.out, f'page{seed}.png'); page(f, seed)
    m = material(f'page{seed}', '#ffffff', .7); nt = m.node_tree
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(f))
    nt.links.new(t.outputs['Color'], next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
    n = 24; V, F, U = [], [], []
    for j in range(n + 1):
        for i in range(n + 1):
            u, v = i / n, j / n
            V.append(((u - .5) * .21, (v - .5) * .297, .0006 + .006 * max(0, u - .72) ** 1.5 * v * 6)); U.append((u, v))
    F = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
    M[f'p{seed}'] = m; o = mesh('sheet', V, F, f'p{seed}', loc=loc, rot=(0, 0, turn))
    uv = o.data.uv_layers.new()
    for l in o.data.loops: uv.data[l.index].uv = U[l.vertex_index]


def build():
    # Room: floor, back wall and right wall joined by soft coves. Open towards the camera and the light.
    R, cx, by = .35, 4.2, 2.3
    prof = [(-9.0, 0), (by - R, 0)] + [(by - R + R * math.sin(a), R - R * math.cos(a)) for a in [math.pi / 2 * i / 24 for i in range(1, 25)]] + [(by, 9)]
    V = [(x, y, z) for x in (-7, 9) for y, z in prof]; n = len(prof)
    mesh('back', V[:], [(i, n + i, n + i + 1, i + 1) for i in range(1, n - 1)], 'wall')
    mesh('floor', [(-7, -9, 0), (9, -9, 0), (9, by - R, 0), (-7, by - R, 0)], [(0, 1, 2, 3)], 'floor')
    mesh('right', [(cx, -9, 0), (cx, by + .2, 0), (cx, by + .2, 9), (cx, -9, 9)], [(0, 3, 2, 1)], 'wall')
    box('skirting', (.018, 11.2, .09), 'wall', loc=(cx - .009, -3.4, .045))

    T = .74; w, d, r = 1.42, .8, .14
    out = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        out += [(sx * (w / 2 - r) + r * math.cos(math.pi / 2 * (a0 + i / 20)), sy * (d / 2 - r) + r * math.sin(math.pi / 2 * (a0 + i / 20))) for i in range(21)]
    n = len(out)
    top = mesh('top', [(x, y, z) for z in (T - .036, T) for x, y in out], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 'table')
    b = top.modifiers.new('b', 'BEVEL'); b.width = .007; b.segments = 6; b.limit_method = 'ANGLE'; b.harden_normals = True
    for x in (-.38, .38):
        lathe('leg', [(0, 0), (.106, 0), (.11, .004), (.11, T - .036)], 'table', loc=(x, 0, 0))

    chair(-1.06, 0); chair(1.06, math.pi)
    microphone((-.12, -.12, T), .16)
    tube('cable', [(-.055, -.10, T + .008), (.02, .04, T + .0035), (-.03, .2, T + .0035), (.09, .33, T + .0035), (.09, .405, T + .003), (.09, .41, T - .1), (.1, .43, .3), (.12, .5, .0045), (.9, .95, .0045), (2.4, .7, .0045), (4.1, 1.4, .0045)], .0032, 'black', corner=.16)
    lathe('glass', [(0, 0), (.030, 0), (.0335, .003), (.0375, .108), (.0368, .1095), (.0359, .108), (.032, .012), (0, .0105)], 'glass', loc=(-.25, .27, T + .0002))
    lathe('water', [(0, .0108), (.0319, .0123), (.0344, .072), (0, .072)], 'water', loc=(-.25, .27, T + .0002))

    # Results: one column per skill. The gap marks the first attempt; the block above it is the gain.
    global RESULTS, GAINS, TALK
    TALK = [o for o in scene.objects if o.name.split('.')[0] in ('base', 'neck', 'body', 'ring', 'foam', 'cable', 'glass', 'water')]
    before = set(scene.objects)
    for i, (a, b) in enumerate(((60, 80), (56, 84), (44, 88), (56, 76))):  # Sample scores. Height is in proportion.
        first, gain = a * .0027, (b - a) * .0027
        x = -.33 + i * .22
        box('first', (.12, .12, first), 'block', bevel=.006, loc=(x, -.02, T + first / 2))
        box('gain', (.12, .12, gain), 'block', bevel=.006, loc=(x + .004, -.017, T + first + .0005 + gain / 2), rot=(0, 0, .05 * (-1) ** i))
    RESULTS = [o for o in scene.objects if o not in before]
    GAINS = [o for o in RESULTS if o.name.startswith('gain')]

    if A.letters != 'none':
        f = bpy.data.fonts.load(os.path.abspath(A.font))
        c = bpy.data.curves.new('letters', 'FONT'); c.font = f; c.body = 'REHEARSE\nTHE ROOM'
        c.size = 1.12; c.space_line = .80; c.space_character = .97; c.align_x = 'CENTER'
        c.extrude = .075; c.bevel_depth = .006; c.bevel_resolution = 4; c.resolution_u = 24
        link('letters', c, A.letters, loc=(0, by - .115, 1.98), rot=(math.pi / 2, 0, 0))


def light(kind, name, energy, color, loc, aim, **k):
    l = bpy.data.lights.new(name, kind); l.energy = energy; l.color = color
    for a, v in k.items(): setattr(l, a, v)
    o = link(name, l, loc=loc); o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o


def lights():
    # Low sun through a two-pane window, plus large soft sky light.
    src, aim = Vector((-7.2, -6.2, 5.6)), Vector((-.3, .9, 1.5))
    light('SUN', 'sun', 9, (1, .86, .68), src, aim, angle=math.radians(.7))
    q = (aim - src).to_track_quat('-Z', 'Y'); g = link('window', None, loc=src.lerp(aim, .28)); g.rotation_euler = q.to_euler()
    W, H, bar = 2.15, 1.72, .045   # half width, half height, half mullion
    def pane(x0, x1, y0, y1):
        mesh('gobo', [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], [(0, 1, 2, 3)], 'black', parent=g).visible_camera = False
    pane(-14, -W, -14, 14); pane(W, 14, -14, 14); pane(-W, W, H, 14); pane(-W, W, -14, -H)
    pane(-bar, bar, -H, H); pane(-W, W, .1 - bar, .1 + bar)
    light('AREA', 'sky', 230, (.90, .95, 1), (-1.2, -2.6, 5.0), (.2, .3, .6), shape='RECTANGLE', size=5.5, size_y=3.5)
    light('AREA', 'front', 55, (1, .97, .93), (1.8, -8.4, 2.6), (0, 0, 1), shape='RECTANGLE', size=5, size_y=2.6)
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (.75, .85, 1, 1); b.inputs[1].default_value = .22


# name: (camera position, target, lens mm, focus point or None, f-stop, width, height)
SHOTS = {
    'wide': ((-.25, -8.0, 1.40), (0, 0, 1.40), 50, None, 0, 1920, 1080),
    'seat': ((-1.12, -.05, 1.2), (1.1, -.12, .84), 29, (-.15, -.12, 1.0), 9, 1920, 1080),
    'mic': ((-.86, -.62, 1.13), (-.13, -.10, .965), 62, (-.215, -.16, 1.04), 3.2, 1600, 1200),
    'phone': ((-.25, -8.0, 1.40), (0, 0, 1.42), 69, None, 0, 780, 1688),
    'phoneseat': ((-1.12, -.08, 1.2), (.6, -.12, .98), 40, (-.15, -.12, 1.0), 9, 780, 1688),
    'results': ((-.55, -1.9, 1.24), (.0, 0, .90), 50, (0, -.05, .86), 4, 1920, 1080),
    'first': ((-.55, -1.9, 1.24), (.0, 0, .90), 50, (0, -.05, .86), 4, 1920, 1080),
}

build(); lights()
r = scene.render; r.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'
c.samples = A.samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True
c.max_bounces = 10; c.sample_clamp_indirect = 6; c.caustics_reflective = False; c.blur_glossy = 1
r.image_settings.file_format = 'PNG'; r.use_persistent_data = True
scene.view_settings.view_transform = 'Khronos PBR Neutral'; scene.view_settings.exposure = A.exposure  # AgX turned the yellow tan
cam = bpy.data.cameras.new('cam'); co = link('cam', cam); scene.camera = co
for s in A.shots.split(','):
    pos, aim, lens, focus, stop, W, H = SHOTS[s]
    for o in TALK:  # From the chair the glass is a dark blob in the way of the record button.
        o.hide_render = s in ('results', 'first') or ('seat' in s and o.name.split('.')[0] in ('glass', 'water'))
    for o in RESULTS: o.hide_render = s not in ('results', 'first')
    for o in GAINS: o.hide_render = s != 'results'
    co.location = pos; co.rotation_euler = (Vector(aim) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens
    cam.sensor_fit = 'HORIZONTAL'
    cam.dof.use_dof = bool(focus)
    if focus: cam.dof.focus_distance = (Vector(focus) - Vector(pos)).dot((Vector(aim) - Vector(pos)).normalized()); cam.dof.aperture_fstop = stop
    r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, int(A.scale * 100)
    r.filepath = os.path.abspath(os.path.join(A.out, s + '.png')); bpy.ops.render.render(write_still=True)
