"""Attrezzi comuni per scolpire gli animali in Blender: sezioni lungo un asse, fusione in una pelle sola, viste di controllo.
Le misure si danno nei pixel della foto di riferimento (x a destra, y in basso); x avanti, y a sinistra, z in alto nel modello."""
import bpy, math, random, numpy as np
from mathutils import Vector

class Foto:
    def __init__(s, scala, terra, centro): s.k, s.terra, s.cx = 1 / scala, terra, centro
    def p(s, x, y, lat=0.0): return Vector(((x - s.cx) * s.k, lat * s.k, (s.terra - y) * s.k))

def vuota():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def infittisci(st, n):
    """Curva liscia per le sezioni, senza gobbe tra una misura e l'altra (Hermite monotona)."""
    a = np.array(st, float); m = len(a)
    if m < 3: return a
    d = np.diff(a, axis=0); t = np.zeros_like(a)
    t[0], t[-1] = d[0], d[-1]
    for i in range(1, m - 1):
        s = d[i-1] * d[i] > 0
        t[i] = np.where(s, 2 * d[i-1] * d[i] / np.where(s, d[i-1] + d[i], 1), 0)
    out = []
    for i in range(m - 1):
        for j in range(n):
            u = j / n; u2, u3 = u*u, u*u*u
            out.append((2*u3-3*u2+1)*a[i] + (u3-2*u2+u)*t[i] + (-2*u3+3*u2)*a[i+1] + (u3-u2)*t[i+1])
    return np.array(out + [a[-1]])

def maglia(nome, v, f):
    me = bpy.data.meshes.new(nome); me.from_pydata([tuple(p) for p in v], [], f); me.validate(); me.update()
    o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o)
    import bmesh
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    return o

def tubo(nome, anelli):
    n = len(anelli[0]); v = [p for r in anelli for p in r]; f = []
    for i in range(len(anelli) - 1):
        for j in range(n): f.append((i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j))
    for i, q in ((0, 0), (len(anelli)-1, 1)):
        c = len(v); v.append(sum(anelli[i], Vector()) / n)
        for j in range(n): f.append((i*n+j, i*n+(j+1)%n, c))
    return maglia(nome, v, f)

def sezione(c, su, lat, alto, basso, largo, e=2.0, peso=0.0, n=40):
    """Ovale: `alto` e `basso` dal centro, `largo` di lato. `peso` > 0 porta la larghezza massima verso il basso."""
    r = []
    for j in range(n):
        a = 2 * math.pi * j / n; ca, sa = math.cos(a), math.sin(a)
        k = (abs(ca)**e + abs(sa)**e) ** (-1/e)
        z = sa * k * (alto if sa > 0 else basso); y = ca * k * largo * (1 - peso * sa)
        r.append(c + su * z + lat * y)
    return r

def unisci(oggetti, voxel, lisci=6, forza=0.5):
    bpy.ops.object.select_all(action='DESELECT')
    for o in oggetti: o.select_set(True)
    bpy.context.view_layer.objects.active = oggetti[0]; bpy.ops.object.join()
    o = bpy.context.object
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH'); s.factor = forza; s.iterations = lisci
    for q in ('r', 's'): bpy.ops.object.modifier_apply(modifier=q)
    return o

def liscio(o):
    for p in o.data.polygons: p.use_smooth = True

def colora(o, fn):
    me = o.data
    c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c
    for v in me.vertices: c.data[v.index].color = (*fn(v.co, v.normal), 1)

def materia(nome, ruvido=0.9, colore=None):
    m = bpy.data.materials.new(nome); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = ruvido; b.inputs['Specular IOR Level'].default_value = .5 if ruvido < .5 else .12
    if colore: b.inputs['Base Color'].default_value = (*colore, 1)
    else:
        a = m.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        m.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
    return m

def arto(nome, punti, foto, segno, n=4):
    """Una zampa o un collo: sezioni perpendicolari al percorso. Punti: x, y, raggio nel piano, raggio di lato, distanza dal centro."""
    c = infittisci(punti, n); r = []; Y = Vector((0,1,0)); k = foto.k
    for i, (x, y, a, b, l) in enumerate(c):
        d = c[min(i+1, len(c)-1)] - c[max(i-1, 0)]; d = Vector((d[0], 0, -d[1])).normalized()
        r.append(sezione(foto.p(x, y, l*segno), Y.cross(d), Y, a*k, a*k, b*k, 2.1))
    return tubo(nome, r)

def palla(c, r, k, giro=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=26, location=c); o = bpy.context.object
    o.scale = [v*k for v in r]; o.rotation_euler = (0, giro, 0); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o

def cono(a, b, r):
    """Un dente, o un'unghia: dalla base alla punta."""
    d = b - a; bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=r, radius2=r*.08, depth=d.length, location=(a+b)/2); o = bpy.context.object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); liscio(o); return o

def ciocche(o, quante, regola, mat, k, seme=7):
    """Il pelo come pennellate. `regola(p, n)`: lunghezza in pixel, verso, quanto si solleva, quanto cambia tono da una all'altra; oppure None."""
    rnd = random.Random(seme); me = o.data; me.calc_loop_triangles()
    tri = me.loop_triangles; aree = np.cumsum([t.area for t in tri]); V, FF, C, NN = [], [], [], []
    col = me.color_attributes['Col'].data
    for _ in range(quante):
        i = tri[int(np.searchsorted(aree, rnd.random()*aree[-1]))].vertices
        a, b = rnd.random(), rnd.random()
        if a + b > 1: a, b = 1-a, 1-b
        w = (1-a-b, a, b)
        p = sum((me.vertices[j].co*q for j, q in zip(i, w)), Vector()); n = sum((me.vertices[j].normal*q for j, q in zip(i, w)), Vector()).normalized()
        e = regola(p, n)
        if not e: continue
        l, v, su, tono = e; l *= k*(.7 + .6*rnd.random())
        c = [sum(col[j].color[h]*q for j, q in zip(i, w)) for h in range(3)]
        v = v.normalized() + Vector((rnd.gauss(0,.13), rnd.gauss(0,.13), rnd.gauss(0,.13)))
        v = (v - n*v.dot(n)).normalized(); la = n.cross(v); h = l*(.13 + .07*rnd.random())
        q = len(V); r0 = p - n*(l*.1)
        V += [r0 - la*h, r0 + la*h, p + v*l*.45 + n*l*su - la*h*.9, p + v*l*.45 + n*l*su + la*h*.9, p + v*l + n*l*su*.85]
        FF += [(q, q+1, q+3, q+2), (q+2, q+3, q+4)]; NN += [n]*5
        t = max(.12, 1 + rnd.gauss(0, tono)); c = [min(1, z*t) for z in c]; C += [[z*.8 for z in c]]*2 + [c]*2 + [[min(1, z*1.22) for z in c]]
    me2 = bpy.data.meshes.new('ciocche'); me2.from_pydata([tuple(q) for q in V], [], FF); me2.update()
    o2 = bpy.data.objects.new('ciocche', me2); bpy.context.collection.objects.link(o2)
    at = me2.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for j, q in enumerate(C): at.data[j].color = (*q, 1)
    liscio(o2); me2.normals_split_custom_set_from_vertices([tuple(q) for q in NN]); me2.materials.append(mat); return o2

def pelame():
    """Una ciocca vista da dietro prende la stessa luce del corpo su cui sta."""
    m = materia('pelo'); nt = m.node_tree; ge, ve, mu = (nt.nodes.new(k) for k in ('ShaderNodeNewGeometry', 'ShaderNodeVectorMath', 'ShaderNodeMath'))
    mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = -2; mu.inputs[2].default_value = 1; ve.operation = 'SCALE'
    nt.links.new(ge.outputs['Backfacing'], mu.inputs[0]); nt.links.new(ge.outputs['Normal'], ve.inputs[0]); nt.links.new(mu.outputs[0], ve.inputs['Scale']); nt.links.new(ve.outputs[0], nt.nodes['Principled BSDF'].inputs['Normal'])
    return m

def ss(a, b, v):
    t = min(1, max(0, (v-a)/(b-a))); return t*t*(3-2*t)
def mix(a, b, k): return tuple(p+(q-p)*k for p, q in zip(a, b))

def luci():
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.82, 0.9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.45
    for e, r in ((3.2, (math.radians(48), 0, math.radians(-35))), (0.8, (math.radians(60), 0, math.radians(140)))):
        l = bpy.data.lights.new('sole', 'SUN'); l.energy = e; l.angle = 0.15
        o = bpy.data.objects.new('sole', l); o.rotation_euler = r; bpy.context.collection.objects.link(o)

def viste(cartella, nome, centro, largo, quali, px=640):
    # Dopo la cartella si possono nominare solo le viste che servono: il giro dura meno.
    import sys
    scelte = sys.argv[sys.argv.index('--') + 2:]
    if scelte: quali = {q: v for q, v in quali.items() if q in scelte}
    s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE'; s.render.resolution_x = s.render.resolution_y = px
    s.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam
    cam.data.type = 'ORTHO'
    pezzi = []
    for q, (giro, alza, zoom, c, *prima) in quali.items():
        if prima: prima[0]()
        d = Vector((math.cos(alza)*math.cos(giro), math.cos(alza)*math.sin(giro), math.sin(alza)))
        cam.data.ortho_scale = largo * zoom; cam.location = Vector(c or centro) + d * 5
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = f'{cartella}/{nome}-{q}.png'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(s.render.filepath); a = np.empty(px*px*4, np.float32); im.pixels.foreach_get(a); pezzi.append(a.reshape(px, px, 4))
    col = 3; righe = []
    while len(pezzi) % col: pezzi.append(np.ones((px, px, 4), np.float32))
    for i in range(0, len(pezzi), col): righe.insert(0, np.concatenate(pezzi[i:i+col], 1))
    f = np.concatenate(righe, 0); im = bpy.data.images.new('foglio', f.shape[1], f.shape[0]); im.pixels.foreach_set(f.ravel())
    im.filepath_raw = f'{cartella}/{nome}-foglio.png'; im.file_format = 'PNG'; im.save()

def occhio(q, c, d, raggio, AV, SU, k, mat, colori, contorno, apre=(30, 22), angolo=62, inclina=22, pupilla=17, iride=47, colmo=-.2):
    """Un occhio che vive: bulbo che gira, due palpebre che ruotano attorno alla riga fra i due angoli, pupilla che si allarga.
    `d` dove guarda, `apre` quanto stanno aperte le palpebre (gradi), `inclina` quanto l'angolo esterno sta piu' in alto. Le misure restano scritte sull'oggetto per moto.py."""
    Y = Vector((0,1,0)); s = 's' if q > 0 else 'd'; R = raggio*k; d = d.normalized(); rnd = random.Random(5)
    su = (SU - d*SU.dot(d)).normalized(); fuori = Y*q - AV; fuori = (fuori - d*fuori.dot(d)); fuori = (fuori - su*fuori.dot(su)).normalized()
    a = math.radians(inclina); eh = fuori*math.cos(a) + su*math.sin(a); ev = su*math.cos(a) - fuori*math.sin(a)
    # ---- bulbo: anelli attorno allo sguardo, cosi' pupilla e iride hanno il bordo netto
    AN = [0, pupilla*.5, pupilla-.8, pupilla+.8] + [pupilla+.8+(iride-6-pupilla-.8)*i/5 for i in range(1, 6)] + [iride-2, iride, iride+2.5, 60, 72, 86, 104]; n = 48
    def anelli(allarga):
        v = []
        for g in AN:
            p = pupilla*allarga; g2 = g*allarga if g <= pupilla else p + (g-pupilla)*(iride-p)/(iride-pupilla) if g < iride else g
            r = R*(1 + .07*max(0, 1-(g2/iride)**2)); t = math.radians(g2)
            for j in range(n): b = 2*math.pi*j/n; v.append(c + (d*math.cos(t) + (eh*math.cos(b) + ev*math.sin(b))*math.sin(t))*r)
        return v
    F = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(len(AN)-1) for j in range(n)]
    o = maglia(f'occhio.{s}', anelli(1), F); liscio(o); chiaro, orlo, bianco = colori
    fibra = [rnd.uniform(.78, 1.15) for _ in range(n)]; me = o.data; ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, g in enumerate(AN):
        for j in range(n):
            h = (g-pupilla)/(iride-pupilla); alto = max(0, math.sin(2*math.pi*j/n))
            if g < pupilla: col = (.002,.002,.003)
            elif g <= iride: col = tuple(z*fibra[j]*(1-.5*alto*h) for z in mix(mix(chiaro, orlo, ss(.0, .16, .16-h)*.5), orlo, ss(.55, 1, h)))
            else: col = mix(orlo, bianco, ss(iride, iride+9, g))
            ca.data[i*n+j].color = (*col, 1)
    o.data.materials.append(materia('occhio', .07)); o.shape_key_add(name='fermo'); kk = o.shape_key_add(name='pupilla'); kk.value = 0
    for i, p in enumerate(anelli(1.6)): kk.data[i].co = p
    for nome, v in (('centro', c), ('sguardo', d), ('angoli', eh), ('alto', ev), ('testa_su', SU), ('testa_av', AV)): o[nome] = tuple(v)
    # ---- palpebre: due gusci. Il bordo e' nero e bagnato, poi comincia il pelo.
    for verso, nome, ap in ((1, 'palpsu', apre[0]), (-1, 'palpgiu', apre[1])):
        # chiuse combaciano su una riga sola: l'osso le fa ruotare di `corsa_`, la forma 'chiusa' tiene fermi gli angoli
        corsa_ = ap + .35*apre[1] + 2 if verso > 0 else .65*ap + 1
        V, V2, C, m = [], [], [], 41; FI = [0, 0, 3, 7, 11, 16, 24, 36, 52, 72, 96]
        for i, fi in enumerate(FI):
            for j in range(m):
                al = -86 + 172*j/(m-1); x = al/angolo; sp = (x-colmo)/((1 if x > colmo else -1)-colmo) if abs(x) < 1 else 1
                orlo_ = ap*(1-sp**2.3) if abs(x) < 1 else 0; g = orlo_ + fi*(1-orlo_/110); r = R*(1.0 if i == 0 else 1.10 + .05*ss(0, 7, fi) - .10*ss(20, 96, fi))
                A_ = math.radians(al); dove = lambda g: c + (eh*math.sin(A_) + (d*math.cos(math.radians(g)*verso) + ev*math.sin(math.radians(g)*verso))*math.cos(A_))*r; p = dove(g)
                chiuso = -verso*.35*apre[1]*(1-sp**2.3 if abs(x) < 1 else 0) + corsa_*(1 if abs(x) < 1 else 1) - (2 if verso > 0 else 1); V2.append(dove(chiuso + fi*(1-chiuso/110)))
                V.append(p); C.append(contorno(p, verso, fi, x))
        o2 = maglia(f'{nome}.{s}', V, [(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j) for i in range(len(FI)-1) for j in range(m-1)]); liscio(o2)
        ca = o2.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i, col in enumerate(C): ca.data[i].color = (*col, 1)
        o2.data.materials.append(mat); o2['corsa'] = corsa_; o2.shape_key_add(name='fermo'); kk = o2.shape_key_add(name='chiusa'); kk.value = 0; kk.slider_min = -.5
        for i, p in enumerate(V2): kk.data[i].co = p
    # ---- il punto di luce: resta fermo sulla testa mentre l'occhio gira
    l = maglia(f'luce.{s}', [c + (d + su*.36 + fuori*(-.20 + .115*math.cos(2*math.pi*j/16)) + ev*.115*math.sin(2*math.pi*j/16)).normalized()*R*1.064 for j in range(16)], [tuple(range(16))])
    ml = bpy.data.materials.new('luce'); ml.use_nodes = True; b = ml.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (1,1,1,1); b.inputs['Emission Color'].default_value = (1,.98,.93,1); b.inputs['Emission Strength'].default_value = .85; l.data.materials.append(ml)
    return o
