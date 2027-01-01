"""Attrezzi comuni agli insetti: corpo a segmenti rigidi, zampe con anca, femore, tibia e tarso, occhi composti, antenne, ali con le nervature.
Un insetto ha l'armatura fuori: ogni pezzo segue un osso solo e si piega soltanto alle giunture. Tutto finisce in una pelle sola con le sue ossa,
quindi si esporta come gli altri animali. Misure: il corpo e' lungo 1; x avanti, y a sinistra, z in alto. Chi usa questi attrezzi: gerride.py, libellula.py."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
from mathutils import Matrix, noise
import bmesh
X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
V = lambda *p: Vector(p)
LATI = (('s', 1), ('d', -1))
specchia = lambda p, q: Vector((p[0], p[1]*q, p[2]))

class Insetto:
    """Raccoglie i pezzi. `ossa`: nome -> (inizio, fine, padre). Ogni punto ha un colore e uno o due ossa con il loro peso."""
    MATERIE = ('corpo', 'occhio', 'membrana', 'nervo')
    def __init__(s, nome, seme=3):
        s.nome, s.ossa, s.v, s.f, s.c, s.w, s.m, s.rnd = nome, {}, [], [], [], [], [], random.Random(seme)
    def osso(s, nome, a, b, padre=None): s.ossa[nome] = (Vector(a), Vector(b), padre); return nome
    def metti(s, v, f, colori, osso, materia='corpo'):
        """`osso`: un nome, oppure per ogni punto una lista di (nome, peso)."""
        k = len(s.v); s.v += v; s.f += [tuple(i+k for i in q) for q in f]; s.c += [tuple(c) if len(c) == 4 else (*c, 1) for c in colori]
        s.w += [[(osso, 1)]]*len(v) if isinstance(osso, str) else osso; s.m += [s.MATERIE.index(materia)]*len(f)
    # ---- pezzi del corpo
    def tubo(s, anelli, colore, osso, materia='corpo'):
        """Anelli chiusi ai capi. `colore(p, u, a)`: punto, quanto avanti lungo il pezzo 0..1, angolo (90 gradi e' il dorso)."""
        n, m = len(anelli[0]), len(anelli); v = [p for r in anelli for p in r]
        f = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m-1) for j in range(n)]
        c = [colore(p, i/(m-1), 2*math.pi*j/n) for i, r in enumerate(anelli) for j, p in enumerate(r)]
        for i, u in ((0, 0), (m-1, 1)):
            q = len(v); v.append(sum(anelli[i], Vector())/n); c.append(colore(v[-1], u, 0)); f += [(i*n+j, i*n+(j+1)%n, q) for j in range(n)]
        s.metti(v, f, c, osso, materia)
    def guscio(s, osso, stazioni, colore, n=36, fitto=5, e=2.0):
        """Un segmento. Stazioni: x, z, alto, basso, largo; sezioni perpendicolari al percorso."""
        a = infittisci(stazioni, fitto); r = []
        for i, (x, z, al, ba, la) in enumerate(a):
            d = a[min(i+1, len(a)-1)] - a[max(i-1, 0)]; d = Vector((d[0], 0, d[1])).normalized(); d = d if d.length else X
            su = d.cross(Y)*(-1 if d.cross(Y).z < 0 else 1); r.append(sezione(V(x, 0, z), su, Y, max(al, 1e-4), max(ba, 1e-4), max(la, 1e-4), e, 0, n))
        s.tubo(r, colore, osso)
    def stelo(s, osso, punti, raggi, colore, n=10, schiaccia=1.0, materia='corpo', fitto=4):
        """Un cilindro che segue una linea di punti, tondo ai capi: zampe, antenne, spine."""
        a = infittisci([(*p, r) for p, r in zip(punti, raggi)], fitto) if len(punti) > 2 else np.array([(*(punti[0]+(punti[1]-punti[0])*t), raggi[0]+(raggi[1]-raggi[0])*t) for t in np.linspace(0, 1, 7)])
        p = [Vector(q[:3]) for q in a]; r = []; g = p[1]-p[0]; lato = g.cross(Z) if g.cross(Z).length > .05*g.length else g.cross(Y); lato.normalize()
        def giro(c, d, k): su = lato.cross(d).normalized(); la = d.cross(su).normalized(); return [c + (la*math.cos(2*math.pi*j/n)*schiaccia + su*math.sin(2*math.pi*j/n))*k for j in range(n)]
        d0, d1 = (p[1]-p[0]).normalized(), (p[-1]-p[-2]).normalized()
        r += [giro(p[0]-d0*a[0][3]*z, d0, a[0][3]*k) for z, k in ((.95, .3), (.6, .8))]
        for i in range(len(p)): r.append(giro(p[i], (p[min(i+1, len(p)-1)]-p[max(i-1, 0)]).normalized(), a[i][3]))
        r += [giro(p[-1]+d1*a[-1][3]*z, d1, a[-1][3]*k) for z, k in ((.6, .8), (.95, .3))]
        s.tubo(r, colore, osso, materia)
    def palla(s, osso, centro, raggi, colore, materia='corpo', giro=None, n=20, m=12):
        M = (giro or Matrix.Identity(3)); v, c = [], []
        r = [[centro + M @ Vector((-math.cos(math.pi*i/m)*raggi[0], math.sin(math.pi*i/m)*math.cos(2*math.pi*j/n)*raggi[1], math.sin(math.pi*i/m)*math.sin(2*math.pi*j/n)*raggi[2])) for j in range(n)] for i in range(1, m)]
        s.tubo([[centro + (p-centro)*.35 + M @ V(-raggi[0]*.93, 0, 0)*.65 for p in r[0]]] + r + [[centro + (p-centro)*.35 + M @ V(raggi[0]*.93, 0, 0)*.65 for p in r[-1]]], colore, osso, materia)
    def occhio(s, nome, centro, raggi, colore, padre='testa', giro=None, fine=4, rilievo=.012):
        """Occhio composto: una cupola di lenti. Ogni punto della sfera e' una lente, un poco sporgente e piu' chiara dei suoi bordi."""
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=fine, radius=1); M = giro or Matrix.Identity(3)
        k = len(b.verts); v = [q.co.copy() for q in b.verts]; f = []
        # un punto nel mezzo di ogni triangolo, piu' basso e scuro: e' il solco fra tre lenti
        for t in b.faces: i = len(v); v.append(t.calc_center_median().normalized()*(1-rilievo)); q = [x.index for x in t.verts]; f += [(q[0], q[1], i), (q[1], q[2], i), (q[2], q[0], i)]
        b.free(); c = [mix(colore(p), (0,0,0), 0 if i < k else .16) for i, p in enumerate(v)]
        s.osso(nome, centro, centro + (M @ X)*max(raggi), padre); s.metti([centro + M @ Vector((p.x*raggi[0], p.y*raggi[1], p.z*raggi[2])) for p in v], f, c, nome, 'occhio')
    # ---- zampe e antenne
    PEZZI = ('anca', 'femore', 'tibia', 'tarso')
    def zampa(s, coppia, lato, padre, punti, raggi, colore, spine=0, lunghe=.03, pieno=1.0):
        """Cinque punti: attacco, fine dell'anca, ginocchio, caviglia, punta. `raggi` alle stesse giunture. Le ossa si chiamano femore2.s: seconda coppia, a sinistra."""
        q = 1 if lato == 's' else -1; p = [specchia(z, q) for z in punti]
        for i, n in enumerate(s.PEZZI):
            o = s.osso(f'{n}{coppia}.{lato}', p[i], p[i+1], padre if i == 0 else f'{s.PEZZI[i-1]}{coppia}.{lato}'); a, b = raggi[i], raggi[i+1]; d = p[i+1]-p[i]
            # Il femore e' gonfio di muscolo vicino al corpo, la tibia e' un tubo quasi dritto; la giuntura e' una testa tonda che resta sempre coperta.
            r = (a, a*1.08*pieno, (a+b)/2, b) if i < 2 else (a, a*.86, b*1.04, b); r = [z*(1.0 if n != 'tarso' else .9) for z in r]
            s.stelo(o, [p[i], p[i]+d*.3, p[i]+d*.75, p[i+1]], r, lambda P, u, w, i=i: colore(i, u, w), 10)
            if spine and i in (1, 2):
                for h in range(spine):
                    t = (h+.8)/(spine+.6); su = d.cross(Z).normalized()*(1 if h % 2 else -1); su = (su*.8 - Z*.6 + d.normalized()*.5).normalized(); z = p[i]+d*t
                    s.stelo(o, [z, z+su*lunghe], [b*.16+.0004, .0003], lambda P, u, w: mix(colore(i, .5, 0), (0,0,0), .5), 5)
        if raggi[4] > .002:
            for g in (-1, 1): d = (p[4]-p[3]).normalized(); la = d.cross(Z).normalized()*g; s.stelo(f'tarso{coppia}.{lato}', [p[4], p[4]+d*raggi[4]*2.2+la*raggi[4]*1.5, p[4]+d*raggi[4]*3.2+la*raggi[4]*1.7-Z*raggi[4]*1.6], [raggi[4]*.45, raggi[4]*.3, raggi[4]*.06], lambda P, u, w: (.02,.015,.01), 6)
    def antenna(s, lato, punti, raggi, colore, padre='testa'):
        q = 1 if lato == 's' else -1; p = [specchia(z, q) for z in punti]; o = padre
        for i in range(len(p)-1): o = s.osso(f'antenna{i+1}.{lato}', p[i], p[i+1], o); s.stelo(o, [p[i], p[i+1]], [raggi[i], raggi[i+1]], lambda P, u, w, i=i: colore(i, u), 8)
    # ---- ali
    def ala(s, coppia, lato, padre, base, lunga, davanti, dietro, colore, nervo, giro=0.0, nodo=.5, stigma=(.80,.87), righe=9, fitte=20, alza=0.0, spessa=.0022, velo=.16):
        """Un'ala distesa di lato. `davanti` e `dietro`: il profilo, coppie (lungo l'ala 0..1, quanto avanti). `giro`: quanto punta indietro.
        Due ossa: la base batte, la punta la segue e si torce. Le nervature sono vere, a griglia larga davanti e a celle piccole dietro."""
        q = 1 if lato == 's' else -1; F, D = infittisci(davanti, 6), infittisci(dietro, 6); fr, di = (lambda t: float(np.interp(t, F[:,0], F[:,1]))), (lambda t: float(np.interp(t, D[:,0], D[:,1])))
        asse = V(-math.sin(giro), math.cos(giro), math.sin(alza)).normalized(); av = V(math.cos(giro), math.sin(giro), 0); base = Vector(base)
        # fra una nervatura lunga e l'altra la lamina fa una piega: e' cosi' che un foglio tanto sottile resta rigido
        def P(t, k, su=0.0): a, b = fr(t), di(t); piega = .012*math.sin(k*math.pi*5)*(1-t)*(1 if k < .5 else .4); return specchia(base + asse*(t*lunga) + av*(a+(b-a)*k) + Z*(piega*.5 + su), q)
        o1 = s.osso(f'ala{coppia}.{lato}', specchia(base, q), P(.5, .3), padre); o2 = s.osso(f'punta{coppia}.{lato}', P(.5, .3), P(1, .5), o1)
        peso = lambda t: (lambda k: [(o1, 1-k), (o2, k)] if 0 < k < 1 else [(o2 if k else o1, 1)])(ss(.36, .64, t))
        n, m = 40, 12; v, c, w = [], [], []
        for i in range(n+1):
            t = i/n
            for j in range(m+1): v.append(P(t, j/m)); c.append((*colore(t, j/m), velo)); w.append(peso(t))
        s.metti(v, [(i*(m+1)+j, i*(m+1)+j+1, (i+1)*(m+1)+j+1, (i+1)*(m+1)+j) for i in range(n) for j in range(m)], c, w, 'membrana')
        def filo(pt, largo, tinta=None):
            """Una nervatura: un nastrino appena sopra la lamina."""
            v, c, w = [], [], []
            for i, (t, k) in enumerate(pt):
                a, b = P(*pt[max(i-1, 0)]), P(*pt[min(i+1, len(pt)-1)]); d = (b-a); la = d.cross(Z).normalized() if d.length > 1e-7 else X; g = largo*(1-.45*t); p = P(t, k, .0007)
                v += [p-la*g, p+la*g]; c += [(*(tinta or nervo), 1)]*2; w += [peso(t)]*2
            s.metti(v, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(pt)-1)], c, w, 'nervo')
        T = np.linspace(0, 1, 34); filo([(t, .0) for t in T], spessa*1.7); filo([(t, 1.0) for t in T[1:]], spessa*.6)
        # tre nervature robuste vicino al bordo davanti, poi le altre che si aprono a ventaglio dal terzo interno
        lun = [lambda t: .0, lambda t: .07 + .02*t, lambda t: .15 - .02*t] + [lambda t, h=h: .24 + (1.02-.24)*(h/(righe-3))**1.05*(.62 + .38*ss(0, .45, t)) + .10*(h/(righe-3))*ss(.5, 1, t) for h in range(righe-3)]
        for h, g in enumerate(lun[1:], 1):
            z = [(t, g(t)) for t in T if .01 < t < ((nodo if h == 1 else .985) if h < 3 else 1.0) and g(t) < .995]
            if len(z) > 2: filo(z, spessa*(1.15 if h < 3 else .75))
        for h in range(len(lun)):
            su, giu = lun[h], lun[h+1] if h+1 < len(lun) else (lambda t: 1.0); quante = fitte if h > 1 else round(fitte*.8)
            for i in range(1, quante*(1 if h < 3 else 2)):
                t = (i + s.rnd.uniform(-.25, .25))/(quante*(1 if h < 3 else 2)); a, b = su(t), min(1, giu(t))
                if h == 0 and t > nodo: b = min(1, lun[2](t))
                if h == 1 and t > nodo or a >= .99 or b-a < .012 or (stigma[0]-.01 < t < stigma[1]+.01 and h < 2): continue
                if h > 2 and b-a > .07 and s.rnd.random() < .85:       # celle: il traverso si spezza a meta'
                    k = (a+b)/2; dt = .5/(quante*2); filo([(t, a), (t, k)], spessa*.42); filo([(min(1, t+dt), k), (min(1, t+dt), b)], spessa*.42); filo([(t, k), (min(1, t+dt), k)], spessa*.42); filo([(max(0, t-dt), k), (t, k)], spessa*.42)
                else: filo([(t, a), (t+.004, (a+b)/2), (t, b)], spessa*.5)
        if stigma[1] > stigma[0]: filo([(t, lun[2](t)*.5) for t in np.linspace(*stigma, 6)], (di(.8)-fr(.8))*-.5*lun[2](.85)*1.25, mix(nervo, (.20,.12,.03), .5))
        return asse, av
    # ---- pennellate e peli
    def pennellate(s, quante, lungo, largo, regola, su=.0015):
        """Tocchi di colore stesi sul corpo. `regola(p, n, colore)`: verso, tono, quanto si alza; oppure None. Seguono l'osso della faccia su cui stanno."""
        f = [q for q, m in zip(s.f, s.m) if m == 0]; P = lambda q: [s.v[i] for i in q]; ar = np.cumsum([(P(q)[1]-P(q)[0]).cross(P(q)[-1]-P(q)[0]).length for q in f]); centro = {}
        v, F, c, w = [], [], [], []
        for _ in range(quante):
            q = f[min(int(np.searchsorted(ar, s.rnd.random()*ar[-1])), len(f)-1)]; p = P(q); a, b = s.rnd.random(), s.rnd.random(); x = (p[0]*(1-a)+p[1]*a)*(1-b) + (p[-1]*(1-a)+p[-2 if len(p) > 3 else -1]*a)*b
            n = (p[1]-p[0]).cross(p[-1]-p[0]); o = s.w[q[0]][0][0]
            if n.length < 1e-12: continue
            if o not in centro: i = [s.v[j] for j, z in enumerate(s.w) if z[0][0] == o]; centro[o] = sum(i, Vector())/len(i)
            n.normalize(); asse = (s.ossa[o][1]-s.ossa[o][0]).normalized(); r = x-s.ossa[o][0]; r = r-asse*r.dot(asse); n = -n if n.dot(r if r.length > 1e-5 else x-centro[o]) < 0 else n
            e = regola(x, n, s.c[q[0]][:3])
            if not e: continue
            d, tono, alza = e; d = (d - n*d.dot(n)); 
            if d.length < 1e-6: continue
            d = (d.normalized() + Vector([s.rnd.gauss(0, .16) for _ in range(3)])); d = (d-n*d.dot(n)).normalized(); l = lungo*s.rnd.uniform(.6, 1.35); g = n.cross(d)*(largo*s.rnd.uniform(.6, 1.3)); k = len(v); t = max(.2, 1+s.rnd.gauss(0, tono)); C = tuple(min(1, z*t) for z in s.c[q[0]][:3])
            v += [x-g*.6+n*su*.4, x+g*.6+n*su*.4, x+d*l*.5+g+n*(su+alza*.5*l), x+d*l*.5-g+n*(su+alza*.5*l), x+d*l+n*(su*.6+alza*l)]; F += [(k, k+1, k+2, k+3), (k+3, k+2, k+4)]; c += [C]*5; w += [[(o, 1)]]*5
        s.metti(v, F, c, w); s.tocchi = len(v)
    # ---- fine
    def finisci(s, ruvido=.62, occhio=.16):
        me = bpy.data.meshes.new(s.nome); me.from_pydata([tuple(p) for p in s.v], [], s.f); me.update(); o = bpy.data.objects.new(s.nome, me); bpy.context.collection.objects.link(o)
        for p, m in zip(me.polygons, s.m): p.material_index = m; p.use_smooth = True
        c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.array(s.c, np.float32).ravel()); me.color_attributes.active_color = c
        b = bmesh.new(); b.from_mesh(me); fermi = {i for i, m in enumerate(s.m) if m < 2}; bmesh.ops.recalc_face_normals(b, faces=[f for f in b.faces if f.index in fermi]); b.to_mesh(me); b.free()
        for m in s.MATERIE: me.materials.append(materia_insetto(m, occhio if m == 'occhio' else ruvido))
        arm = bpy.data.armatures.new('ossa'); A = bpy.data.objects.new('ossa', arm); bpy.context.collection.objects.link(A); bpy.context.view_layer.objects.active = A; bpy.ops.object.mode_set(mode='EDIT')
        for n, (a, z, pa) in s.ossa.items(): e = arm.edit_bones.new(n); e.head, e.tail = a, z; e.roll = 0; e.parent = arm.edit_bones[pa] if pa else None
        bpy.ops.object.mode_set(mode='OBJECT'); gr = {n: o.vertex_groups.new(name=n) for n in s.ossa}; per = {}
        for i, w in enumerate(s.w):
            for n, k in w: per.setdefault((n, round(k, 3)), []).append(i)
        for (n, k), ix in per.items(): gr[n].add(ix, k, 'REPLACE')
        o.modifiers.new('ossa', 'ARMATURE').object = A; o.parent = A; s.o, s.A = o, A
        print(s.nome.upper(), 'punti', len(s.v), 'facce', len(s.f), 'ossa', len(s.ossa)); return o, A

def materia_insetto(nome, ruvido):
    """Colori sui punti. L'occhio e' lucido; la membrana lascia vedere dietro e prende un riflesso di taglio."""
    m = bpy.data.materials.get(nome)
    if m: return m
    m = materia(nome, {'corpo': ruvido, 'occhio': ruvido, 'membrana': .14, 'nervo': .5}[nome]); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = {'corpo': .2, 'occhio': .55, 'membrana': .6, 'nervo': .3}[nome]
    if nome == 'membrana':
        nt = m.node_tree; a = [n for n in nt.nodes if n.type == 'VERTEX_COLOR'][0]; nt.links.new(a.outputs['Alpha'], b.inputs['Alpha']); m.surface_render_method = 'BLENDED'; m.use_transparency_overlap = True
    return m

def tinta(p, scala=14, forza=.5, stira=(1, 1, 1)):
    """Macchie morbide come pittura mescolata sulla tela, da -1 a 1."""
    q = Vector((p.x*stira[0], p.y*stira[1], p.z*stira[2]))*scala; return forza*(noise.noise(q) + .5*noise.noise(q*2.3))
def fondo(colore=(.36,.41,.46)):
    luci(); w = bpy.context.scene.world.node_tree.nodes['Background']; w.inputs[0].default_value = (*colore, 1); w.inputs[1].default_value = .9
