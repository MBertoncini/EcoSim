"""Attrezzi comuni ai piccoli mammiferi: topo, riccio, scoiattolo, marmotta (e il pelo del pipistrello).
Le misure si danno in millimetri veri: x avanti, y a sinistra, z in alto, terra a zero. `k` dice quante unita' di Blender fa un millimetro, perche'
un topo lungo nove centimetri e una marmotta di mezzo metro si illuminino allo stesso modo; il rapporto resta scritto sulle ossa ('metri').
Come per gli uccelli una sola funzione, `Bestia.posa`, dice dove sta ogni osso: pelle e movimento non possono contraddirsi. I piedi si danno dove
toccano; la gamba si piega per arrivarci e le ossa non cambiano lunghezza."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
from uccelli import Uccello, telaio, gira, curva
from mathutils import Matrix, noise
X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
LATI = (('s', 1), ('d', -1)); rad = math.radians
lerp = lambda a, b, t: a + (b-a)*t
import time; T0 = time.time()
def tempo(x): print(f'  {time.time()-T0:5.1f} s  {x}', flush=True)
def rum(p, f=1.0): return noise.noise(Vector(p)*f)

SPINA = ('bacino', 'lombi', 'torace', 'collo', 'testa')
DAVANTI, DIETRO = ('omero', 'radio', 'mano', 'dita'), ('femore', 'tibia', 'piede', 'ditap')

class Bestia(Uccello):
    """`P`, tutto in mm nella posa in cui si scolpisce: schiena (anca, lombi, torace, base del collo, nuca), naso, coda [(x,z)..],
    davanti [cima della scapola, spalla, gomito, polso, palmo, punta], dietro [anca, ginocchio, tallone, palmo, punta], orecchio (base, cima), occhio, cardine."""
    def __init__(s, nome, P, k):
        s.nome, s.P, s.k = nome, P, k; s.padri, s.lunghe, s.pelli = {}, {}, []
        q = [Vector((x, 0, z))*k for x, z in P['schiena'] + [P['naso']]]; s.q = q
        s.ang = [math.degrees(math.atan2((b-a).z, (b-a).x)) for a, b in zip(q, q[1:])]; s.lu = [(b-a).length for a, b in zip(q, q[1:])]
        c = [Vector((x, 0, z))*k for x, z in P['coda']]; s.c0 = c
        s.ca = [math.degrees(math.atan2((b-a).z, -(b-a).x)) for a, b in zip(c, c[1:])]; s.cl = [(b-a).length for a, b in zip(c, c[1:])]
        s.gamba = {n: [Vector(p)*k for p in P[n]] for n in ('davanti', 'dietro')}
        s.manca = 0; s.R = s.posa({})
    def base_(s, i):
        """Le assi del pezzo di schiena `i` nella posa di partenza: serve a dire dove sono attaccate le cose."""
        a = rad(s.ang[i]); return Matrix(((math.cos(a), 0, -math.sin(a)), (0, 1, 0), (math.sin(a), 0, math.cos(a))))
    def su(s, i, p): return s.base_(i).transposed() @ (Vector(p)*s.k - s.q[i])
    # ------------------------------------------------------------ dove sta ogni osso
    def posa(s, p):
        """Angoli in gradi. `ang`: quanto punta in alto ogni pezzo di schiena (bacino, lombi, torace, collo, testa), rispetto al mondo; `storta`: quanto gira di lato.
        Zampe `davanti_s`, `dietro_d`...: `posto` del palmo in mm sul mondo, oppure `rel` rispetto alla posa di partenza nel corpo; `piede` inclinazione (0 piatto, -60 tallone su), `dita`, `fuori`, `punta`, `scap`."""
        k = s.k; P, G = s.P, {}
        def osso(n, o, y, su, padre, l): G[n] = telaio(o, y, su); s.padri[n] = padre; s.lunghe[n] = l
        ang = p.get('ang', s.ang); st = p.get('storta', (0,)*5); rl = p.get('rollio', 0); rotta = p.get('rotta', 0); q = Vector(p['pos'])*k if 'pos' in p else s.q[0].copy()
        R = []; O = []
        for i, n in enumerate(SPINA):
            a = rad(ang[i]); r = Matrix.Rotation(rad(rotta + st[i]), 3, 'Z') @ Matrix.Rotation(-a, 3, 'Y') @ Matrix.Rotation(rad((rl if not isinstance(rl, (list, tuple)) else rl[i]) + (p.get('inclina', 0) if i == 4 else 0)), 3, 'X')
            R.append(r); O.append(q); osso(n, q, r @ X, r @ Z, SPINA[i-1] if i else None, s.lu[i]); q = q + (r @ X)*s.lu[i]
        qui = lambda i, v: O[i] + R[i] @ s.su(i, v); gira_i = lambda i, v: R[i] @ (s.base_(i).transposed() @ Vector(v))
        # ---- coda
        d0 = s.base_(0).transposed() @ (s.c0[0]-s.q[0]); q = O[0] + R[0] @ d0; cA = p.get('coda'); cY = p.get('codaY', (0,)*len(s.ca)); padre = 'bacino'; dp = ang[0]-s.ang[0]
        for i, l in enumerate(s.cl):
            a = rad(cA[i] if cA else s.ca[i]-dp); r = Matrix.Rotation(rad(rotta + st[0] + cY[i]), 3, 'Z'); d = r @ Vector((-math.cos(a), 0, math.sin(a))); osso(f'coda{i+1}', q, d, r @ Vector((math.sin(a), 0, math.cos(a))), padre, l); padre = f'coda{i+1}'; q = q + d*l
        # ---- testa: mandibola, orecchie, occhi
        H = lambda v: gira_i(4, v); lat = R[4] @ Y
        if 'cardine' in P: d = gira(H(Vector(P['mento'])-Vector(P['cardine'])), lat, rad(p.get('bocca', 0))); osso('mandibola', qui(4, P['cardine']), d, d.cross(-lat), 'testa', (Vector(P['mento'])-Vector(P['cardine'])).length*k)
        for z, w in LATI:
            sp = lambda v: Vector((v[0], v[1]*w, v[2]))
            if 'orecchio' in P:
                b, c = P['orecchio']; d = H(sp(Vector(c)-Vector(b))); oo = p.get('orecchie', (0, 0)); oo = oo if not isinstance(oo, dict) else oo[z]
                d = gira(gira(d, lat, rad(oo[0])), R[4] @ X, rad(oo[1])*-w); osso(f'orecchio.{z}', qui(4, sp(b)), d, (R[4] @ X) if abs(d.normalized().dot(R[4] @ X)) < .9 else R[4] @ Z, 'testa', (Vector(c)-Vector(b)).length*k)
            if 'occhio' in P:
                C = qui(4, sp(P['occhio'])); g = H(sp(P['guarda'])).normalized(); u = H(Vector(P.get('alto', (0,0,1)))); u = (u-g*u.dot(g)).normalized(); asse = g.cross(u)*1.0; ch = p.get('palpebre', 0)
                osso(f'bulbo.{z}', C, g, u, 'testa', .02)
                for n, m in (('palpsu', -1), ('palpgiu', 1)): r = rad(ch*P.get('chiude', (58, 42))[0 if m < 0 else 1])*m; osso(f'{n}.{z}', C, gira(g, asse, r), gira(u, asse, r), 'testa', .02)
            # ---- zampe
            for nome, ossa, i, piega in (('davanti', DAVANTI, 2, -1), ('dietro', DIETRO, 0, 1)):
                pt = s.gamba[nome]; c = p.get(f'{nome}_{z}', p.get(nome, {})); T = [sp(v) for v in pt]; f = lambda v: O[i] + R[i] @ (s.base_(i).transposed() @ (v - s.q[i])); g = lambda v: R[i] @ (s.base_(i).transposed() @ v)
                j = 0; padre = SPINA[i]
                if nome == 'davanti':
                    d = gira(g(T[1]-T[0]), R[i] @ Y, rad(-c.get('scap', 0))); a0 = f(T[0]); osso(f'scapola.{z}', a0, d, d.cross(R[i] @ Y), padre, d.length); padre = f'scapola.{z}'; A = a0 + d; j = 1
                else: A = f(T[0])
                L = [(T[h+1]-T[h]).length for h in range(j, len(T)-1)]
                rf = Matrix.Rotation(rad(rotta + st[i] + c.get('punta', 0)*w), 3, 'Z')
                if 'posto' in c: F = Vector(c['posto'])*k
                else:
                    F = f(T[-2] + Vector((c.get('rel', (0,0,0))[0], c.get('rel', (0,0,0))[1]*w, c.get('rel', (0,0,0))[2]))*k); rf = R[i] @ s.base_(i).transposed() @ Matrix.Rotation(rad(c.get('punta', 0)*w), 3, 'Z')
                fa = T[-2]-T[-3]; a = rad(c.get('piede', math.degrees(math.atan2(fa.z, math.hypot(fa.x, fa.y))))); df = rf @ Vector((math.cos(a), 0, math.sin(a))); nf = rf @ Y; K_ = F - df*L[2]
                v = K_ - A; l = max(v.length, 1e-6); di = max((l - (L[0]+L[1])*.999)/k, (abs(L[0]-L[1])*1.001 - l)/k); s.manca = max(s.manca, di); s.dove_manca = {**getattr(s, 'dove_manca', {}), f'{nome}_{z}': round(di, 1)}; l2 = min(max(l, abs(L[0]-L[1])*1.002), (L[0]+L[1])*.998); v = v/l
                n = R[i] @ Y; n = (n - v*n.dot(v)).normalized(); n = gira(n, v, rad(c.get('fuori', P.get(f'fuori_{nome}', 8)))*w*piega); e = v.cross(n)*piega
                h = (L[0]**2 - L[1]**2 + l2*l2)/(2*l2); J = A + v*h + e*math.sqrt(max(0, L[0]**2 - h*h)); d1 = (J-A).normalized(); K2 = A + v*l2; d2 = (K2-J).normalized()
                osso(f'{ossa[0]}.{z}', A, d1, d1.cross(n), padre, L[0]); osso(f'{ossa[1]}.{z}', J, d2, d2.cross(n), f'{ossa[0]}.{z}', L[1]); K2 = J + d2*L[1]
                osso(f'{ossa[2]}.{z}', K2, df, df.cross(nf), f'{ossa[1]}.{z}', L[2]); F = K2 + df*L[2]; a += rad(c.get('dita', math.degrees(math.atan2((T[-1]-T[-2]).z, (T[-1]-T[-2]).x)) - math.degrees(a) if 'piede' not in c else -c['piede'] if 'posto' in c else 0)); dd = rf @ Vector((math.cos(a), 0, math.sin(a)))
                osso(f'{ossa[3]}.{z}', F, dd, dd.cross(nf), f'{ossa[2]}.{z}', L[3])
        # ---- tutto l'animale su un tronco o a testa in giu': si gira il mondo attorno all'origine
        if 'mondo' in p: M = p['mondo']; G = {n: M @ g for n, g in G.items()}
        return G
    # ------------------------------------------------------------ pezzi di pelle
    def tronco(s, tab, e=2.1, fitto=5):
        """x, dorso, ventre, mezza larghezza, quanto pesa in basso."""
        r = []
        for x, t, b, w, q in infittisci([(*r, 0) if len(r) == 4 else r for r in tab], fitto): r.append(sezione(Vector((x, 0, (t+b)/2))*s.k, Z, Y, (t-b)/2*s.k, (t-b)/2*s.k, w*s.k, e, q))
        return tubo('tronco', r)
    def capo(s, t, u, l=0.0):
        """Un punto della testa: t lungo l'asse nuca-naso, u in alto, l di lato, in mm. Torna in mm."""
        c = s.P.get('grande', 1); t, u, l = t*c, u*c, l*c; a = rad(s.ang[4]); q = s.q[4]/s.k; return Vector((q.x + t*math.cos(a) - u*math.sin(a), l, q.z + t*math.sin(a) + u*math.cos(a)))
    def nel_capo(s, p): d = s.base_(4).transposed() @ (p - s.q[4])/(s.k*s.P.get('grande', 1)); return d.x, d.z, d.y
    def testa(s, tab, e=2.1, nome='testa'):
        r = []; B = s.base_(4); g = s.k*s.P.get('grande', 1)
        for t, u, d, w, q in infittisci([(*r, 0) if len(r) == 4 else r for r in tab], 5): r.append(sezione(s.capo(t, (u-d)/2)*s.k, B @ Z, Y, (u+d)/2*g, (u+d)/2*g, w*g, e, q))
        return tubo(nome, r)
    def zampa(s, nome, q, tab):
        """Lungo le ossa della zampa: u (0 = primo punto, 1 = secondo...), mezzo spessore avanti-dietro, di lato."""
        T = [Vector((v.x, v.y*q, v.z)) for v in s.gamba[nome]]; r = []; c = infittisci(tab, 4); pt = lambda u: T[min(int(u), len(T)-2)].lerp(T[min(int(u), len(T)-2)+1], u - min(int(u), len(T)-2))
        for i, (u, a, b) in enumerate(c):
            d = (pt(min(u+.22, len(T)-1)) - pt(max(u-.22, 0))).normalized(); n = (Y - d*Y.dot(d)).normalized(); r.append(sezione(pt(u), d.cross(n), n, a*s.k, a*s.k, b*s.k, 2.1))
        return tubo('zampa', r)
    def pal(s, c, r, giro=0.0): return palla(Vector(c)*s.k, r, s.k, giro)
    def codino(s, tab, n=18):
        """u lungo la coda 0..1, raggio."""
        T = s.c0; l = np.cumsum([0]+s.cl); r = []
        for u, a in infittisci(tab, 5):
            x = u*l[-1]; i = min(int(np.searchsorted(l, x, 'right'))-1, len(T)-2); p = T[i].lerp(T[i+1], (x-l[i])/s.cl[i]); d = (T[min(i+1, len(T)-1)]-T[i]).normalized(); r.append(sezione(p, Y.cross(d)*-1, Y, a*s.k, a*s.k, a*s.k, 2, 0, n))
        return tubo('coda', r)
    # ------------------------------------------------------------ pesi
    def scheletro(s):
        s.pelli = []; A = s.armatura(); A['metri'] = .001/s.k; return A
    def pesa(s, o, salta=('mandibola', 'orecchio', 'bulbo', 'palp', 'dita'), tira=()):
        """I pesi della pelle col calore di Blender; torna la matrice punti x ossa."""
        A = s.A; nomi = list(s.R)
        for b in A.data.bones: b.use_deform = not b.name.startswith(salta)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); A.select_set(True); bpy.context.view_layer.objects.active = A; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
        W = np.zeros((len(o.data.vertices), len(nomi)), np.float32); ix = {g.index: nomi.index(g.name) for g in o.vertex_groups}
        for v in o.data.vertices:
            for g in v.groups: W[v.index, ix[g.group]] = g.weight
        for b in A.data.bones: b.use_deform = True
        persi = np.where(W.sum(1) < .01)[0]
        if len(persi):
            print('SENZA PESO', len(persi)); co = np.array([o.data.vertices[int(i)].co for i in persi]); D = []
            for n in nomi:
                M = s.R[n]; a, d = np.array(M.translation), np.array(M.to_3x3() @ Y)*s.lunghe[n]; t = np.clip(((co-a)@d)/max(1e-9, d@d), 0, 1); D.append(np.linalg.norm(co-a-t[:, None]*d, axis=1) + (0 if not n.startswith(salta) else 9))
            W[persi, np.argmin(D, 0)] = 1
        W /= W.sum(1, keepdims=True); o.vertex_groups.clear()
        for m in list(o.modifiers): o.modifiers.remove(m)
        s.attacca(o, W); tempo('pesi'); return W
    def rigido(s, o, nome):
        """Un pezzo che segue un osso solo."""
        W = np.zeros((len(o.data.vertices), len(s.R)), np.float32); W[:, list(s.R).index(nome)] = 1; s.attacca(o, W); return W
    def attacca(s, o, W, righe=1):
        """`righe`: quanti punti di fila hanno gli stessi pesi (un filo di pelo)."""
        nomi = list(s.R); W = W.copy(); m = min(4, W.shape[1]); sog = -np.partition(-W, m-1, axis=1)[:, m-1:m]; W[W < np.maximum(sog, .02)] = 0; W /= np.maximum(W.sum(1, keepdims=True), 1e-9); Q = np.round(W*40).astype(np.int8)
        for j, n in enumerate(nomi):
            col = Q[:, j]
            if not col.any(): continue
            g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n); ord_ = np.argsort(col, kind='stable'); val = col[ord_]
            for v in np.unique(val[val > 0]): ix = ord_[np.searchsorted(val, v):np.searchsorted(val, v, 'right')]; g.add((ix if righe == 1 else (ix[:, None]*righe + np.arange(righe)).ravel()).tolist(), float(v)/40, 'REPLACE')
        o.modifiers.new('ossa', 'ARMATURE').object = s.A; o.parent = s.A

class Mucchio:
    """Tanti pezzi piccoli in una maglia sola: dita, unghie, baffi, orecchie, palpebre. Ogni punto col suo colore e i suoi pesi {osso: quanto}."""
    def __init__(s): s.v, s.f, s.c, s.w = [], [], [], []
    def metti(s, v, f, c, w): k = len(s.v); s.v += v; s.f += [tuple(i+k for i in q) for q in f]; s.c += [tuple(x) for x in c]; s.w += w if isinstance(w, list) else [w]*len(v)
    def filo(s, punti, raggi, colore, peso, n=8, schiaccia=1.0, fitto=3):
        """Un bastoncino tondo che passa per i punti. `colore(u, a)` e `peso(u)`: u da 0 a 1 lungo, a attorno (90 gradi e' sopra)."""
        a = infittisci([(*p, r) for p, r in zip(punti, raggi)], fitto); P = [Vector(q[:3]) for q in a]; m = len(P); v, c, w = [], [], []; g = (P[-1]-P[0]).normalized(); lato0 = g.cross(Z) if g.cross(Z).length > .1 else g.cross(X)
        for i, p in enumerate(P):
            d = (P[min(i+1, m-1)]-P[max(i-1, 0)]).normalized(); la = (lato0 - d*lato0.dot(d)).normalized(); su = la.cross(d); u = i/(m-1)
            for j in range(n): t = 2*math.pi*j/n; v.append(p + (la*math.cos(t) + su*math.sin(t)*schiaccia)*a[i][3]); c.append(colore(u, t)); w.append(peso(u) if callable(peso) else peso)
        f = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m-1) for j in range(n)] + [tuple(range(n))[::-1], tuple((m-1)*n+j for j in range(n))]; s.metti(v, f, c, w)
    def oggetto(s, b, nome, mat):
        me = bpy.data.meshes.new(nome); me.from_pydata([tuple(p) for p in s.v], [], s.f); me.update(); o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o); import bmesh
        q = bmesh.new(); q.from_mesh(me); bmesh.ops.recalc_face_normals(q, faces=q.faces); q.to_mesh(me); q.free()
        at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array([(*c[:3], 1) for c in s.c], np.float32).ravel()); liscio(o); me.materials.append(mat); nomi = list(b.R); W = np.zeros((len(s.v), len(nomi)), np.float32)
        for i, d in enumerate(s.w):
            for n, k in (d if isinstance(d, dict) else {d: 1}).items(): W[i, nomi.index(n)] = k
        b.attacca(o, W); o['pesi'] = 0; s.W = W; return o

def orecchio(mu, b, lato, profilo, conca, dentro, fuori, spesso=.35, n=14, righe=12, apre=(.72, .7), piega=.25):
    """Un padiglione sottile, a cucchiaio. `profilo`: (altezza 0..1, mezza larghezza mm); `conca`: quanto e' incavato, in mm; `apre`: quanto guarda avanti e quanto di lato."""
    q = 1 if lato == 's' else -1; k = b.k; B, C = (Vector((p[0], p[1]*q, p[2]))*k for p in b.P['orecchio']); asse = C-B; L = asse.length; asse.normalize(); H = b.base_(4)
    av = H @ Vector((apre[0], apre[1]*q, 0)); av = (av - asse*av.dot(asse)).normalized(); la = asse.cross(av); pr = infittisci(profilo, 6); w = lambda h: float(np.interp(h, pr[:, 0], pr[:, 1])); G = {}
    v, c, f = [], [], []; m = n+1
    for faccia in (0, 1):
        for i in range(righe+1):
            h = -.10 + 1.10*i/righe; W = max(w(h), .02)
            for j in range(m):
                a = -1 + 2*j/n; fondo = conca*(1-a*a)*(1-.55*max(0, h)**2); sp = spesso*(1-abs(a)**4)*(1-.6*max(0, h)); arco = piega*L*max(0, h)**2
                v.append(B + asse*(L*h*(1-.07*a*a*ss(.4, 1, h))) + la*(a*W*k) - av*((fondo + (sp if faccia else 0))*k) - av*0*arco); c.append((fuori if faccia else dentro)(max(0, h), a))
    for o in (0, 1):
        z = o*(righe+1)*m
        for i in range(righe):
            for j in range(n): f.append((z+i*m+j, z+i*m+j+1, z+(i+1)*m+j+1, z+(i+1)*m+j))
    z = (righe+1)*m
    for i in range(righe): f += [(i*m, (i+1)*m, z+(i+1)*m, z+i*m), (i*m+n, (i+1)*m+n, z+(i+1)*m+n, z+i*m+n)]
    f += [(righe*m+j, righe*m+j+1, z+righe*m+j+1, z+righe*m+j) for j in range(n)]
    mu.metti(v, f, c, [({f'orecchio.{lato}': ss(-.12, .1, -.10+1.10*i/righe), 'testa': 1-ss(-.12, .1, -.10+1.10*i/righe)}) for _ in (0, 1) for i in range(righe+1) for j in range(m)]); return B, asse, L, av

def occhi(b, raggio, mu, pelle, bulbo=((.010,.007,.006), (.030,.016,.010)), apre=(56, 46), orlo=(.012,.009,.009), sporge=0.0, fuori=1.09):
    """Occhi da roditore: una goccia nera e lucida, appena bruna al bordo, fra due palpebre che ruotano sulla riga dei due angoli. Con `palpebre` a 1 si chiudono."""
    R = raggio*b.k; ml = bpy.data.materials.get('luce') or materia('luce', .3, (1,1,1)); e = ml.node_tree.nodes['Principled BSDF']; e.inputs['Emission Color'].default_value = (1,.98,.93,1); e.inputs['Emission Strength'].default_value = .9
    for z, q in LATI:
        M = b.R[f'bulbo.{z}']; C = M.translation; T = M.to_3x3(); g, u, la = T @ Y, T @ Z, T @ X; n, m = 36, 20; v, c, f = [], [], []
        for i in range(m+1):
            t = math.pi*i/m
            for j in range(n): a = 2*math.pi*j/n; v.append(C + (g*math.cos(t) + (la*math.cos(a) + u*math.sin(a))*math.sin(t))*R*(1+.05*max(0, math.cos(t))**3)); c.append(mix(bulbo[0], bulbo[1], ss(20, 70, math.degrees(t))))
        o = maglia(f'bulbo.{z}', v, [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m) for j in range(n)]); liscio(o); at = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i, x in enumerate(c): at.data[i].color = (*x, 1)
        mt = bpy.data.materials.get('bulbo') or materia('bulbo', .06); mt.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .6; o.data.materials.append(mt); b.rigido(o, f'bulbo.{z}')
        for dove_, gr in (((.42, .40), .15), ((-.30, -.34), .06)):
            d = (g + u*dove_[0] + (X*.0 + la*q*dove_[1])).normalized(); l1 = d.cross(u).normalized(); l2 = l1.cross(d); l = maglia(f'luce.{z}', [C + (d + (l1*math.cos(2*math.pi*j/14) + l2*math.sin(2*math.pi*j/14))*gr).normalized()*R*1.062 for j in range(14)], [tuple(range(14))]); l.data.materials.append(ml); b.rigido(l, 'testa')
        # palpebre: due spicchi di guscio appena piu' grandi del bulbo, col bordo nero
        for nome, vs, ap in (('palpsu', 1, apre[0]), ('palpgiu', -1, apre[1])):
            v, c = [], []; FI = [0, 0, 5, 11, 20, 34, 52, 76]; m = 27
            for i, fi in enumerate(FI):
                for j in range(m):
                    t = rad(-90 + 180*j/(m-1)); a = rad(ap + fi)*vs; r = R*(1.02 if i == 0 else fuori + .05*math.sin(math.pi*min(1, fi/40)) - .16*ss(34, 76, fi)); v.append(C + la*math.sin(t)*r*.99 + (g*math.cos(a) + u*math.sin(a))*math.cos(t)*r); c.append(mix(orlo, pelle(vs, fi), ss(7, 22, fi)))
            f = [(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j) for i in range(len(FI)-1) for j in range(m-1)]; mu.metti(v, f, c, f'{nome}.{z}')

def piede(mu, b, nome, lato, dita, pelle, unghia, palmo=(1.0, .7), lungo_unghia=1.4, grosso=1.0, cuscini=None, tallone=.9, schiaccia=.8):
    """Il palmo e le dita, una per una, con le unghie. `dita`: (di lato mm, angolo, lunghezza, raggio) da dentro in fuori. Seguono l'osso del piede e quello delle dita."""
    q = 1 if lato == 's' else -1; k = b.k; A, F, E = ('mano', 'dita', 'radio') if nome == 'davanti' else ('piede', 'ditap', 'tibia'); M, D = b.R[f'{A}.{lato}'], b.R[f'{F}.{lato}']; a, z = M.translation, D.translation
    T = D.to_3x3(); av, su, la = T @ Y, T @ Z, (T @ X)*-q; d = (z-a); uA, uF = f'{A}.{lato}', f'{F}.{lato}'
    w0, w1 = palmo; mu.filo([a - d.normalized()*w0*k*tallone, a, a+d*.5, z, z+av*w1*k*.6], [w0*k*.55, w0*k*.95, w0*k, w1*k*1.05, w1*k*.75], lambda u, t: pelle(u*.5, t), lambda u: {uA: 1-ss(.7, 1, u), uF: ss(.7, 1, u)}, 14, schiaccia)
    for i, (y, an, l, r) in enumerate(dita):
        g = gira(av, su, rad(an)*q*-1); o = z + la*y*k - av*(abs(y)*.22*k); r = r*grosso; nocca = su*(r*.55*k)
        mu.filo([o - av*(l*.25*k), o, o + g*(l*.45*k) + nocca, o + g*(l*.85*k) + su*.0, o + g*(l*k) - su*(r*.15*k)], [r*.8*k, r*k, r*.92*k, r*1.02*k, r*.55*k], lambda u, t: pelle(.5+u*.5, t), lambda u: {uA: .6*(1-ss(.1, .35, u)), uF: 1-.6*(1-ss(.1, .35, u))}, 10, .9)
        p = o + g*(l*.95*k) + su*(r*.25*k); mu.filo([p, p + g*(lungo_unghia*.55*k) + su*(.10*lungo_unghia*k), p + g*(lungo_unghia*k) - su*(lungo_unghia*.32*k)], [r*.55*k, r*.38*k, r*.05*k], lambda u, t: unghia(u), uF, 7, 1.2)
        for h, rr in ((.02, 1.0), (.86, .95)):
            if cuscini: c = o + g*(l*h*k) - su*(r*.62*k); mu.filo([c - g*r*.8*k, c, c + g*r*.8*k], [r*.3*k, r*rr*.8*k, r*.3*k], lambda u, t: cuscini, uF, 8, .7)

def baffi(mu, b, quanti, zona, lunghi, colore, raggio=.05, seme=3, osso='testa', cala=.25):
    """`zona`: (t0, t1, u0, u1, l) sul muso; lunghezze in mm."""
    rnd = random.Random(seme); H = b.base_(4)
    for q in (1, -1):
        for i in range(quanti):
            t, u = rnd.uniform(*zona[:2]), rnd.uniform(*zona[2:4]); a = b.capo(t, u, zona[4]*q)*b.k; L = rnd.uniform(*lunghi)*b.k; d = (H @ Vector((rnd.uniform(-.55, .25), q*1.0, rnd.uniform(-.28, .42)))).normalized()
            mu.filo([a, a + d*L*.5 + Z*L*.02, a + d*L - Z*L*cala*rnd.uniform(.3, 1) - (H @ X)*L*.12], [raggio*b.k, raggio*.75*b.k, raggio*.12*b.k], lambda uu, t_: colore, osso, 4, 1, 7)

# ---------------------------------------------------------------- pelo
def tele(o):
    me = o.data; n = len(me.vertices); co, no = np.empty(n*3, np.float32), np.empty(n*3, np.float32); me.vertices.foreach_get('co', co); me.vertices.foreach_get('normal', no); return co.reshape(-1, 3), no.reshape(-1, 3)
def pelliccia(b, o, W, quanti, regola, mat, seme=7, largo=.06, nodi=3, ruga=.16, punta_chiara=.0, ombra=.5, nome='pelo'):
    """Il pelo, un filo alla volta ma tutti insieme. `regola(p_mm, n, i)` per ogni punto della pelle: None, oppure (lunghezza mm, verso, quanto si alza 0..1, colore sotto, colore in punta, quanto cambia tono).
    Ogni filo e' un nastro di `nodi` tratti che nasce dalla pelle, si alza e poi si piega nel verso; prende dalla pelle i pesi, cosi' la segue senza staccarsi."""
    r = np.random.default_rng(seme); co, no = tele(o); k = b.k; n = len(co); at = np.zeros((n, 13), np.float32)
    for i in range(n):
        e = regola(Vector(co[i])/k, Vector(no[i]), i)
        if e: at[i] = (e[0], *(Vector(e[1]).normalized()), e[2], *e[3], *e[4], e[5], 1)
    me = o.data; me.calc_loop_triangles(); tr = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('vertices', tr); tr = tr.reshape(-1, 3)
    ar = np.linalg.norm(np.cross(co[tr[:, 1]]-co[tr[:, 0]], co[tr[:, 2]]-co[tr[:, 0]]), axis=1)*(at[tr, 12].min(1)); cu = np.cumsum(ar); t = tr[np.searchsorted(cu, r.random(quanti)*cu[-1])]
    w = r.random((quanti, 2), np.float32); w = np.where((w.sum(1) > 1)[:, None], 1-w, w); w = np.column_stack([1-w.sum(1), w]).astype(np.float32); media = lambda a: np.einsum('ij,ijk->ik', w, a[t])
    p, N, a = media(co), media(no), media(at); N /= np.linalg.norm(N, axis=1, keepdims=True); L = a[:, 0]*k*(.65+.7*r.random(quanti)); v = a[:, 1:4] + r.normal(0, ruga, (quanti, 3)); v -= N*(v*N).sum(1, keepdims=True); v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-6)
    alza = a[:, 4]*(.7+.6*r.random(quanti)); lat = np.cross(N, v); larg = L*largo*(.7+.6*r.random(quanti)); V, C = [], []; tono = np.clip(1 + r.normal(0, 1, quanti)*a[:, 11], .35, 1.9)[:, None]; m = nodi+1
    for j in range(m):
        u = j/nodi; h = math.sin(u*math.pi*.5)*(1-.28*u*u) - (.08 if j == 0 else 0); q = p + v*(L*(u*.55+.45*u*u))[:, None]*(1) + N*(L*alza*h*1.15)[:, None]*1.0
        c = (a[:, 5:8]*(ombra+(1-ombra)*min(1, u*2.2)))*(1-ss(.35, .85, u)) + a[:, 8:11]*ss(.35, .85, u); c = np.clip(c*tono*(1+punta_chiara*u), 0, 1)
        if j < nodi: g = (larg*(1-u*.72)*(.75 if j == 0 else 1))[:, None]; V += [q - lat*g, q + lat*g]; C += [c, c]
        else: V.append(q); C.append(c)
    righe = 2*nodi+1; V = np.stack(V, 1).astype(np.float32).reshape(-1, 3); C = np.stack(C, 1).astype(np.float32).reshape(-1, 3); base_ = (np.arange(quanti)*righe)[:, None]; quad = np.concatenate([base_ + np.array([[2*j, 2*j+1, 2*j+3, 2*j+2]]) for j in range(nodi-1)]); tri = base_ + np.array([[2*nodi-2, 2*nodi-1, 2*nodi]])
    o2 = maglia_np(nome, V, quad, tri, C, mat, np.repeat(N, righe, 0)); b.attacca(o2, np.einsum('ij,ijk->ik', w, W[t]), righe); tempo(f'pelo {quanti}'); return o2
def maglia_np(nome, V, quad, tri, C, mat, N=None):
    me = bpy.data.meshes.new(nome); nq, nt = len(quad), len(tri); lo = np.concatenate([quad.ravel(), tri.ravel()]).astype(np.int32); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(len(lo)); me.loops.foreach_set('vertex_index', lo)
    me.polygons.add(nq+nt); me.polygons.foreach_set('loop_start', np.concatenate([np.arange(nq)*4, nq*4+np.arange(nt)*3]).astype(np.int32)); me.update(calc_edges=True); me.validate()
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.column_stack([C, np.ones(len(C))]).astype(np.float32).ravel()); me.color_attributes.active_color = at; o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o)
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if N is not None: me.normals_split_custom_set_from_vertices(N.astype(np.float32))
    me.materials.append(mat); return o

def pulita(pezzi, voxel, lisci=8, forza=.5):
    """Una pelle sola, chiusa: quel che serve al calore per dare i pesi."""
    o = unisci(pezzi, voxel, lisci, forza); import bmesh; b = bmesh.new(); b.from_mesh(o.data); giri = []; visti = set()
    for v in b.verts:
        if v in visti: continue
        pila, g = [v], []; visti.add(v)
        while pila:
            x = pila.pop(); g.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in visti: visti.add(y); pila.append(y)
        giri.append(g)
    giri.sort(key=len); bmesh.ops.delete(b, geom=[v for g in giri[:-1] for v in g], context='VERTS'); b.to_mesh(o.data); b.free(); return o

# ---------------------------------------------------------------- confronto con la foto
def motore(s):
    """EEVEE ha cambiato nome tra una versione di Blender e l'altra."""
    for n in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try: s.render.engine = n; s.eevee.taa_render_samples = 20; return
        except TypeError: pass
def scatta(cartella, nome, largo_px, alto_px, mm_px, centro, k, giro=-90, alza=0, riduci=1.0):
    """Il modello visto di profilo alla scala della foto, su fondo trasparente: un pixel qui e' un pixel la'. `centro`: il punto del mondo (mm) che cade in mezzo alla foto."""
    s = bpy.context.scene; motore(s); s.render.resolution_x, s.render.resolution_y = round(largo_px*riduci), round(alto_px*riduci); s.view_settings.view_transform = 'Standard'; s.render.film_transparent = True
    cam = s.camera or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if not cam.users_collection: bpy.context.collection.objects.link(cam)
    s.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(largo_px, alto_px)*mm_px*k; d = Vector((math.cos(rad(alza))*math.cos(rad(giro)), math.cos(rad(alza))*math.sin(rad(giro)), math.sin(rad(alza))))
    cam.location = Vector(centro)*k + d*6; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{cartella}/{nome}.png'; bpy.ops.render.render(write_still=True); s.render.film_transparent = False
def foglio(cartella, nome, b, quali, px=560, colonne=3, fondo=None):
    """Tante viste in un foglio. quali: (posa, giro, alza, centro mm, larghezza mm)."""
    s = bpy.context.scene; motore(s); s.render.resolution_x = s.render.resolution_y = px; s.view_settings.view_transform = 'Standard'; cam = s.camera or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if not cam.users_collection: bpy.context.collection.objects.link(cam)
    s.camera = cam; cam.data.type = 'ORTHO'; pezzi = []
    scelte = sys.argv[sys.argv.index('--')+2:] if '--' in sys.argv else []
    for i, (posa, giro, alza, c, largo) in enumerate(quali):
        if posa is not None: b.metti(posa)
        d = Vector((math.cos(rad(alza))*math.cos(rad(giro)), math.cos(rad(alza))*math.sin(rad(giro)), math.sin(rad(alza)))); cam.data.ortho_scale = largo*b.k; cam.location = Vector(c)*b.k + d*6; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = f'{cartella}/{nome}-{i}.png'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); a = np.empty(px*px*4, np.float32); im.pixels.foreach_get(a); pezzi.append(a.reshape(px, px, 4)); bpy.data.images.remove(im)
    while len(pezzi) % colonne: pezzi.append(np.ones((px, px, 4), np.float32))
    f = np.concatenate([np.concatenate(pezzi[i:i+colonne], 1) for i in range(0, len(pezzi), colonne)][::-1], 0); im = bpy.data.images.new('foglio', f.shape[1], f.shape[0]); im.pixels.foreach_set(f.ravel()); im.filepath_raw = f'{cartella}/{nome}-foglio.png'; im.file_format = 'PNG'; im.save()
