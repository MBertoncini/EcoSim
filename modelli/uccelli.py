"""Attrezzi comuni agli uccelli: scheletro con ali vere, remiganti che si aprono a ventaglio, copritrici, coda, zampe con artigli.
Misure in metri: x avanti, y a sinistra, z in alto, baricentro nell'origine. Una sola funzione, `Uccello.posa`, dice dove sta ogni osso: la usano
sia chi scolpisce (posa di riposo: in planata, ali aperte) sia chi muove, cosi' pelle e movimento non possono contraddirsi."""
from base import *
from mathutils import Matrix
X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
rad = math.radians
lerp = lambda a, b, k: a + (b-a)*k
LATI = (('s', 1), ('d', -1))

def telaio(o, y, su):
    """Le assi di un osso, come le vuole Blender: y lungo l'osso, z dalla parte del dorso."""
    y = y.normalized(); x = y.cross(su).normalized(); z = x.cross(y)
    return Matrix(((x.x, y.x, z.x, o.x), (x.y, y.y, z.y, o.y), (x.z, y.z, z.z, o.z), (0, 0, 0, 1)))
def gira(v, asse, a): return Matrix.Rotation(a, 3, asse) @ v
def curva(k, t):
    """Una curva liscia per punti (tempo, valore), senza gobbe fra l'uno e l'altro."""
    if t <= k[0][0]: return k[0][1]
    if t >= k[-1][0]: return k[-1][1]
    i = next(i for i in range(len(k)-1) if t < k[i+1][0]); d = [(k[j+1][1]-k[j][1])/(k[j+1][0]-k[j][0]) for j in range(len(k)-1)]
    m = lambda j: 0 if j in (0, len(k)-1) or d[j-1]*d[j] <= 0 else 2*d[j-1]*d[j]/(d[j-1]+d[j])
    h = k[i+1][0]-k[i][0]; u = (t-k[i][0])/h; u2, u3 = u*u, u*u*u
    return (2*u3-3*u2+1)*k[i][1] + (u3-2*u2+u)*h*m(i) + (-2*u3+3*u2)*k[i+1][1] + (u3-u2)*h*m(i+1)

# Una posa: tutto in gradi, tranne i posti. `piega` 0 = ala tutta aperta, 1 = ala chiusa sul fianco.
ALA = dict(alza=4, porta=0, piega=0, torci=0, polso=3, torci_m=0, apri=1.0, carico=4, alula=0)
FERMO = dict(pos=(0,0,0), becc=0, rotta=0, rollio=0, schiena=0, collo=None, collo_lungo=1, gira=0, testa=0, inclina=0, becco=0, coda=dict(apri=12, alza=0, gira=0), ala=ALA,
             zampa=dict(femore=-40, tibia=-140, tarso=-62, piede=0, stringe=.35, apre=0), sguardo=(0,0), palpebre=0, fiato=0)

class Uccello:
    def __init__(s, misure):
        s.m = misure; s.padri = {}; s.lunghe = {}; s.R = s.posa({})
    # ------------------------------------------------------------ dove sta ogni osso
    def posa(s, p):
        m = s.m; P = {**FERMO, **p}; G = {}
        for k in ('coda', 'zampa', 'ala'): P[k] = {**FERMO[k], **p.get(k, {})}
        def osso(n, o, y, su, padre, l): G[n] = telaio(o, y, su); s.padri[n] = padre; s.lunghe[n] = l
        rotta = Matrix.Rotation(rad(P['rotta']), 3, 'Z')
        B = rotta @ Matrix.Rotation(-rad(P['becc']), 3, 'Y') @ Matrix.Rotation(rad(P['rollio']), 3, 'X'); O = Vector(P['pos'])
        f, l, u = B @ X, B @ Y, B @ Z; qui = lambda v: O + B @ Vector(v)
        osso('petto', O, f, u, None, m['collo_base'][0])
        # il bacino si piega sotto la schiena, e la coda sotto il bacino
        h = qui(m['bacino']); a = rad(P['schiena']); d = gira(-f, l, -a); su = gira(u, l, -a); tb = Vector(m['coda_base']) - Vector(m['bacino'])
        osso('bacino', h, d, su, 'petto', .08); T = h + d*(-tb.x) + su*tb.z
        c = P['coda']; a = rad(c['alza']); d = gira(d, l, a); su = gira(su, l, a); lat = gira(l, d, rad(c['gira'])); su = gira(su, d, rad(c['gira']))
        osso('coda', T, d, su, 'bacino', .04); nt = m['timoniere']['n']
        for i in range(nt):
            k = (i - (nt-1)/2)/((nt-1)/2); b = rad(k*c['apri'])
            v = d*math.cos(b) + lat*math.sin(b); alto = su*(1 - .10*abs(k)*c['apri']/60) - lat*(k*.06)
            osso(f'tim{i}', T + lat*(k*m['timoniere']['largo']) + su*(.0013*(nt/2 - abs(i-(nt-1)/2))), v, alto, 'coda', m['timoniere']['l'])
        # ---- collo e testa: gli angoli sono dal piano orizzontale, perche' un uccello la testa la tiene ferma sul mondo, non sul corpo
        cn = m['collo']; ele = P['collo'] or m['collo_riposo']; q = qui(m['collo_base']); padre = 'petto'; n = len(cn)
        for i, lg in enumerate(cn):
            R = Matrix.Rotation(rad(P['rotta'] + P['gira']*(i+1)/(n+1)), 3, 'Z'); k = (i+1)/(n+1)
            d = R @ Vector((math.cos(rad(ele[i])), 0, math.sin(rad(ele[i])))); lato = R @ Matrix.Rotation(rad(P['rollio']*(1-k)), 3, 'X') @ Y
            osso(f'collo{i+1}', q, d, d.cross(lato), padre, lg); padre = f'collo{i+1}'; q = q + d*lg*P['collo_lungo']
        H = Matrix.Rotation(rad(P['rotta'] + P['gira']), 3, 'Z') @ Matrix.Rotation(-rad(P['testa']), 3, 'Y') @ Matrix.Rotation(rad(P['inclina']), 3, 'X')
        osso('testa', q, H @ X, H @ Z, padre, .05); capo = G['testa']; s.capo = H
        g = Vector(m['cerniera']); osso('mandibola', q + H @ g, H @ gira(X, Y, rad(P['becco'])), H @ gira(Z, Y, rad(P['becco'])), 'testa', .04)
        for z, w in getattr(s, 'viso', {}).items():
            C = q + H @ w['c']; yaw, pitch = P['sguardo']; ch = P['palpebre']
            osso(f'occhio.{z}', C, H @ (Matrix.Rotation(rad(yaw), 3, Z) @ Matrix.Rotation(-rad(pitch), 3, Y) @ w['d']), H @ w['su'], 'testa', .01)
            for nome, verso in (('palpsu', -1), ('palpgiu', 1)):
                R = Matrix.Rotation(verso*rad(w[nome])*ch, 3, w['asse']); osso(f'{nome}.{z}', C, H @ (R @ w['d']), H @ (R @ w['su']), 'testa', .01)
        for z, q_ in LATI: s._ala(P, z, q_, f, l, u, qui, osso); s._zampa(P, z, q_, B, qui, osso, G)
        return G
    def _ala(s, P, z, q, f, l, u, qui, osso):
        m = s.m['ala']; a = {**ALA, **P['ala'], **P.get(f'ala_{z}', {})}; k = a['piega']; h = ss(0, 1, k)
        psi = rad(m['converge']*h); U0, V0, N0 = l*q*math.cos(psi) - f*math.sin(psi), f*math.cos(psi) + l*q*math.sin(psi), u     # chiuse, le punte si toccano sulla coda
        def piano(alza, torci):
            fi = rad(alza); U = U0*math.cos(fi) + N0*math.sin(fi); N = N0*math.cos(fi) - U0*math.sin(fi); t = rad(torci)
            return U, V0*math.cos(t) + N*math.sin(t), N*math.cos(t) - V0*math.sin(t)
        # chiudendosi l'ala ruota contro il fianco: quel che era 'in fuori' diventa 'in giu''
        fianco = lerp(a['alza'], m['fianco'], h); U, V, N = piano(fianco, a['torci']); Um, Vm, Nm = piano(fianco + a['polso']*(1-h), a['torci'] + a['torci_m'])
        ap, ch = m['aperta'], m['chiusa']; ah, af, am = (lerp(ap[i], ch[i], k) + a['porta']*w for i, w in enumerate((1, .8, .9)))
        inp = lambda g: U*math.cos(rad(g)) + V*math.sin(rad(g)); inm = lambda g: Um*math.cos(rad(g)) + Vm*math.sin(rad(g))
        S = qui(tuple(lerp(b, c, h)*(q if i == 1 else 1) for i, (b, c) in enumerate(zip(m['spalla'], m['spalla_chiusa'])))); L1, L2, L3 = m['ossa']
        E = S + inp(ah)*L1; W = E + inp(af)*L2; M = W + inm(am)*L3
        osso(f'omero.{z}', S, inp(ah), N, 'petto', L1); osso(f'avambraccio.{z}', E, inp(af), N, f'omero.{z}', L2); osso(f'mano.{z}', W, inm(am), Nm, f'avambraccio.{z}', L3)
        v = inm(am + lerp(8, 4, k) + a['alula']); osso(f'alula.{z}', W + inm(am)*L3*.12 + inm(am+90)*m['orlo']*.75, v, Nm, f'mano.{z}', .05)
        nr = len(m['remiganti'])
        for i, r in enumerate(m['remiganti']):
            tr, t, te, tc, L = r['tratto'], r['t'], r['aperta'], r['chiusa'], r['l']
            w = r['mano']; Ui, Vi, Ni = (U.lerp(Um, w)).normalized(), V.lerp(Vm, w).normalized(), N.lerp(Nm, w).normalized()
            base = {'omero': S.lerp(E, t), 'avambraccio': E.lerp(W, t), 'mano': W.lerp(M, t)}[tr]
            g = lerp(m['centro'] + (te - m['centro'])*(a['apri'] if tr == 'mano' else 1), tc, k) + a['porta']*(.9 if tr == 'mano' else .55); g = rad(g)
            d = Ui*math.cos(g) + Vi*math.sin(g); lato = Vi*math.cos(g) - Ui*math.sin(g)           # lato: verso il bordo d'entrata
            strato = (nr-1-i)*lerp(m['strato'], m['strato_chiuso'], h); alto = (Ni - lato*rad(5)).normalized(); c = rad(a['carico']*r['molle'])
            asse = d.cross(Ni); d1 = gira(d, asse, c*.35); base = base + Ni*(strato - .5*nr*m['strato']*(1-h)) - Vi*(m['orlo']*.15*(1-h))
            osso(f'rem{i}.{z}', base, d1, gira(alto, asse, c*.35), f'{tr}.{z}', L*.5)
            if r['due']: osso(f'punta{i}.{z}', base + d1*L*.5, gira(d, asse, c*1.25), gira(alto, asse, c*1.25), f'rem{i}.{z}', L*.5)
    def _zampa(s, P, z, q, B, qui, osso, G):
        m = s.m['zampa']; c = {**P['zampa'], **P.get(f'zampa_{z}', {})}; L1, L2, L3 = m['ossa']; A = qui((m['anca'][0], m['anca'][1]*q, m['anca'][2]))
        lat = B @ Y*q; out = rad(c['apre']); v2 = lambda a: gira(B @ Vector((math.cos(rad(a)), 0, math.sin(rad(a)))), B @ X, 0) ; piega = lambda v: (v + lat*math.tan(out)*max(0, -v.dot(B @ Z))).normalized()
        su_ = lambda d: d.cross(lat*-q) if q > 0 else d.cross(lat)
        if c.get('posto') is not None:
            # il piede sta fermo dov'e': la gamba si piega per arrivarci, e le ossa non cambiano lunghezza
            R = Matrix.Rotation(rad(P['rotta']), 3, 'Z'); F = Vector(c['posto']); ta = rad(c['tarso']); dt = R @ Vector((math.cos(ta), 0, math.sin(ta))); K = F - dt*L3
            # due cerchi, uno attorno all'anca e uno attorno al tallone: dei due incroci il ginocchio sta su quello davanti
            w = K - A; l = w.length; s.manca = max(getattr(s, 'manca', 0), l - (L1+L2)*.998, abs(L1-L2) - l); l2 = min(max(l, abs(L1-L2)*1.002), (L1+L2)*.998); w = w/l
            av = w.cross(B @ Y).normalized(); k = (L1*L1 - L2*L2 + l2*l2)/(2*l2); J = A + w*k + av*math.sqrt(max(0, L1*L1 - k*k)); d1 = (J-A).normalized()
            d2 = (K-J).normalized(); K = J + d2*L2; d3 = (F-K).normalized()
        else: d1, d2, d3 = (piega(v2(c[n])) for n in ('femore', 'tibia', 'tarso')); J = A + d1*L1; K = J + d2*L2
        F = K + d3*L3; al = lambda d: d.cross(B @ Y)
        osso(f'femore.{z}', A, d1, al(d1), 'bacino', L1); osso(f'tibia.{z}', J, d2, al(d2), f'femore.{z}', L2); osso(f'tarso.{z}', K, d3, al(d3), f'tibia.{z}', L3)
        R = Matrix.Rotation(rad(P['rotta']), 3, 'Z'); a = rad(c['piede']); av = R @ Vector((math.cos(a), 0, math.sin(a))); su = R @ Vector((-math.sin(a), 0, math.cos(a))); g = c['stringe']
        osso(f'piede.{z}', F, av, su, f'tarso.{z}', .01)
        for j, (az, l1, l2, un) in enumerate(m['dita']):
            v = gira(av, su, rad(az)*q*(1 - .25*g)); asse = v.cross(su).normalized(); padre = f'piede.{z}'; p = F + v*m['palmo'] - su*0; tot = 0
            for n, lg, piega_ in (('a', l1, lerp(-6, 48, g)), ('b', l2, lerp(8, 62, g)), ('u', un, lerp(30, 48, g))):
                tot += piega_; d = gira(v, asse, -rad(tot)); osso(f'dito{j}{n}.{z}', p, d, gira(su, asse, -rad(tot)), padre, lg); padre = f'dito{j}{n}.{z}'; p = p + d*lg

    # ------------------------------------------------------------ ossa di Blender
    def armatura(s):
        s.R = s.posa({}); arm = bpy.data.armatures.new('ossa'); A = bpy.data.objects.new('ossa', arm); bpy.context.collection.objects.link(A)
        bpy.ops.object.select_all(action='DESELECT'); A.select_set(True); bpy.context.view_layer.objects.active = A; bpy.ops.object.mode_set(mode='EDIT')
        for n, M in s.R.items():
            e = arm.edit_bones.new(n); e.head = M.translation; e.tail = M.translation + M.to_3x3() @ Y*max(.003, s.lunghe[n]); e.align_roll(M.to_3x3() @ Z)
            if s.padri[n]: e.parent = arm.edit_bones[s.padri[n]]
        bpy.ops.object.mode_set(mode='OBJECT'); s.A = A
        for b in A.pose.bones: b.rotation_mode = 'QUATERNION'
        for o, w in s.pelli: lega(o, w, A)
        return A
    def metti(s, p, fot=None):
        """Mette le ossa in posa; con `fot` lascia un fotogramma chiave."""
        G = s.posa(p); A = s.A; inv = {n: M.inverted() for n, M in s.R.items()}
        for n, M in G.items():
            pa = s.padri[n]; b = A.pose.bones[n]
            b.matrix_basis = (inv[pa] @ s.R[n]).inverted() @ G[pa].inverted() @ M if pa else inv[n] @ M
            if fot is not None:
                if getattr(b, 'prima', None): pass
                q = s.prima.get(n) if hasattr(s, 'prima') else None
                if q and b.rotation_quaternion.dot(q) < 0: b.rotation_quaternion = -b.rotation_quaternion
                if not hasattr(s, 'prima'): s.prima = {}
                s.prima[n] = b.rotation_quaternion.copy(); b.keyframe_insert('location', frame=fot); b.keyframe_insert('rotation_quaternion', frame=fot)
        for o in getattr(s, 'palpebre', []):
            k = o.data.shape_keys.key_blocks['chiusa']; k.value = max(-.4, min(1, {**FERMO, **p}['palpebre']))
            if fot is not None: k.keyframe_insert('value', frame=fot)
        k = {**FERMO, **p}.get('pupilla', .1)
        for z in 'sd':
            o = bpy.data.objects.get(f'occhio.{z}')
            if o: b = o.data.shape_keys.key_blocks['pupilla']; b.value = k; fot is not None and b.keyframe_insert('value', frame=fot)
        bpy.context.view_layer.update(); return G

def lega(o, pesi, A):
    gr = {}
    for i, w in enumerate(pesi):
        t = sum(k for _, k in w) or 1
        for n, k in w:
            if k/t > .01: gr.setdefault(n, {}).setdefault(round(k/t, 2), []).append(i)
    for n, d in gr.items():
        g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
        for k, ix in d.items(): g.add(ix, k, 'REPLACE')
    o.modifiers.new('ossa', 'ARMATURE').object = A; o.parent = A

# ---------------------------------------------------------------- penne
class Mucchio:
    """Tante penne in una maglia sola: punti, facce, colori, pesi."""
    def __init__(s): s.V, s.F, s.C, s.W, s.N = [], [], [], [], []
    def griglia(s, P, C, W, N=None, gira_=False):
        q, m = len(s.V), len(P[0])
        for i, r in enumerate(P): s.V += r; s.C += C[i]; s.W += [W[i]]*m if not isinstance(W[i][0], list) else W[i]; s.N += (N[i] if N else [None]*m)
        for i in range(len(P)-1):
            for j in range(m-1):
                f = (q+i*m+j, q+i*m+j+1, q+(i+1)*m+j+1, q+(i+1)*m+j); s.F.append(f[::-1] if gira_ else f)
    def oggetto(s, nome, mat):
        me = bpy.data.meshes.new(nome); me.from_pydata([tuple(p) for p in s.V], [], s.F); me.update(); o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o)
        at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.array([(*c, 1) for c in s.C], np.float32).ravel()); me.color_attributes.active_color = at
        liscio(o)
        if any(s.N): me.normals_split_custom_set_from_vertices([tuple(n) if n else (0,0,0) for n in s.N])
        me.materials.append(mat); return o

def sagoma(u, punta=.2, calamo=.16, stringe=0, da=.5):
    """Quanto e' larga una penna a quel punto del rachide, 0..1. `stringe`: la punta stretta delle remiganti esterne, quelle che fanno le dita."""
    w = .22 + .78*ss(0, calamo, u); w *= 1 - stringe*ss(da-.09, da+.06, u)
    if u > 1-punta: w *= math.sqrt(max(.01, 1 - ((u-1+punta)/punta)**2))
    return w

def penna(mu, M, L, fuori, dentro, verso, pesi, tinta, nu=12, punta=.2, stringe=0, da=.5, bombata=.12, curva_=-.02, spessa=.0006, due=True, normale=None):
    """Una penna nelle assi dell'osso `M` (y lungo il rachide). `fuori`/`dentro`: larghezza dei due vessilli; `verso`: da che parte sta il bordo d'entrata.
    `tinta(sotto, u, v)`: v da -1 (vessillo interno) a 1 (esterno). `pesi(u)`: elenco (osso, peso)."""
    vs = (-1, -.5, -.06, .06, .5, 1); us = [i/nu for i in range(nu)] + [.985 if punta < .3 else .99, 1.0]
    for sotto in ((0, 1) if due else (0,)):
        P, C, W, NN = [], [], [], []
        for u in us:
            w = sagoma(u, punta, stringe=stringe, da=da); r, c = [], []
            for v in vs:
                la = fuori if v > 0 else dentro; x = verso*v*la*w; z = -bombata*la*w*v*v + curva_*L*u*u + (.0008 if abs(v) < .1 else 0)*(1-u) - (spessa if sotto else 0)
                r.append(M @ Vector((x, u*L, z))); c.append(tinta(sotto, u, v))
            P.append(r); C.append(c); W.append(pesi(u))
            if normale: NN.append([-normale if sotto else normale]*len(vs))
        mu.griglia(P, C, W, NN or None, gira_=(verso < 0) != bool(sotto))

def piume(corpo, quante, regola, pesi, mat, seme=7, nome='piume'):
    """Le penne del corpo, a pennellate larghe e tonde. `regola(p, n)`: lunghezza, largo/lungo, verso, quanto si alza, quanto cambia tono, (colore dell'orlo, quanto)."""
    rnd = random.Random(seme); me = corpo.data; me.calc_loop_triangles(); tri = me.loop_triangles; aree = np.cumsum([t.area for t in tri]); col = me.color_attributes['Col'].data; mu = Mucchio()
    for _ in range(quante):
        i = tri[int(np.searchsorted(aree, rnd.random()*aree[-1]))].vertices; a, b = rnd.random(), rnd.random()
        if a+b > 1: a, b = 1-a, 1-b
        w = (1-a-b, a, b); p = sum((me.vertices[j].co*q for j, q in zip(i, w)), Vector()); n = sum((me.vertices[j].normal*q for j, q in zip(i, w)), Vector()).normalized()
        e = regola(p, n)
        if not e: continue
        l, largo, v, su, tono, orlo = e; l *= .75 + .5*rnd.random(); c = [sum(col[j].color[h]*q for j, q in zip(i, w)) for h in range(3)]
        v = v.normalized() + Vector([rnd.gauss(0, .10) for _ in 'xyz']); v = (v - n*v.dot(n)).normalized(); la = n.cross(v); t = max(.2, 1 + rnd.gauss(0, tono)); c = [min(1, k*t) for k in c]
        P, C, NN = [], [], []; h = l*largo*.5; r0 = p + n*(l*.012 + .0004)
        for u, s_ in ((0,.45),(.3,.95),(.62,1),(.86,.72),(1,.16)):
            al = n*(l*su*(u**1.3)); cc = mix(tuple(k*.72 for k in c), c, ss(0, .5, u)); cc = mix(cc, orlo[0], orlo[1]*ss(.6, .95, u)) if orlo else tuple(k*(1+.16*ss(.6, 1, u)) for k in cc)
            bordo = mix(cc, orlo[0], orlo[1]*ss(.3, .8, u)*.7) if orlo else tuple(k*.9 for k in cc); rachide = tuple(k*.72 for k in cc)
            P.append([r0 + v*(l*u) + al - la*(h*s_) - n*(h*s_*.10), r0 + v*(l*u) + al, r0 + v*(l*u) + al + la*(h*s_) - n*(h*s_*.10)]); C.append([bordo, rachide, bordo]); NN.append([(n - la*.25).normalized(), n, (n + la*.25).normalized()])
        mu.griglia(P, C, [pesi(p)]*5, NN)
    return mu.oggetto(nome, mat), mu.W

# ---------------------------------------------------------------- l'ala intera
def remiganti(omero, avambraccio, mano):
    """L'elenco delle remiganti, da quella vicina al corpo a quella in punta. Ogni gruppo: elenco di (t sull'osso, angolo aperta, angolo chiusa, lunga, molle)."""
    r = []
    for tr, g in (('omero', omero), ('avambraccio', avambraccio), ('mano', mano)):
        for j, (t, a, c, l, mo) in enumerate(g):
            w = 0 if tr == 'omero' else ss(.6, 1.5, t) if tr == 'avambraccio' else min(1, .45 + .2*j)
            r.append(dict(tratto=tr, t=t, aperta=a, chiusa=c, l=l, molle=mo, due=tr == 'mano', mano=w))
    return r
def veste_ali(u, tinta, mat, larga, copritrici, fessura=lambda j: (0, .5)):
    """Remiganti e copritrici, sopra e sotto. `tinta(fila, i, n)` restituisce la tinta di una penna: fila 'rem', 'alula', oppure il numero della fila di copritrici.
    `larga(i)`: (vessillo esterno, interno). `copritrici`: per fila (posto fra remigante e bordo d'entrata 0..1, lunga, larga, quante, sopra, sotto)."""
    m = u.m['ala']; rr = m['remiganti']; n = len(rr); R = u.R; mu = Mucchio(); np_ = sum(r['tratto'] == 'mano' for r in rr)
    for z, q in LATI:
        for i, r in enumerate(rr):
            f, d = larga(i); st, da = fessura(i - (n-np_)) if r['due'] else (0, .5)
            pesi = (lambda u_, i=i, z=z: [(f'rem{i}.{z}', 1-ss(.38, .62, u_)), (f'punta{i}.{z}', ss(.38, .62, u_))]) if r['due'] else (lambda u_, i=i, z=z: [(f'rem{i}.{z}', 1)])
            M = R[f'rem{i}.{z}']; penna(mu, M, r['l'], f, d, q, pesi, tinta('rem', i, n), nu=18, punta=.16 if not r['due'] else lerp(.16, .3, st), stringe=st, da=da, bombata=.10, curva_=-.03)
        # il bordo d'entrata: dalla spalla al polso c'e' una pelle tesa, poi l'osso della mano
        bx = [(abs(p.y), p.x) for p in ([R[f'omero.{z}'].translation + X*m['orlo']*1.2, R[f'mano.{z}'].translation + X*m['orlo'], R[f'mano.{z}'] @ Vector((0, m['ossa'][2]*1.05, 0)) + X*m['orlo']*.35])]
        def stazione(a):
            a = min(max(a, 0), n-1.001); i = int(a); t = a-i; A_, B_ = R[f'rem{i}.{z}'], R[f'rem{i+1}.{z}']; p = A_.translation.lerp(B_.translation, t); d = (A_.to_3x3() @ Y).lerp(B_.to_3x3() @ Y, t).normalized(); nn = (A_.to_3x3() @ Z).lerp(B_.to_3x3() @ Z, t).normalized()
            le = Vector((float(np.interp(abs(p.y), [b[0] for b in bx], [b[1] for b in bx])), p.y, p.z)); return p, d, nn, le, i if t < .5 else i+1
        for fila, (g, L, w, quante, sopra, sotto) in enumerate(copritrici):
            for lato in (0, 1):
                if not (sopra, sotto)[lato]: continue
                for k in range(quante):
                    a = (k + .5*(fila % 2))/quante*(n-1); p, d, nn, le, i = stazione(a); r = rr[i]; g_ = g; osso = f'{r["tratto"]}.{z}'
                    verso_n = nn*(1 if lato == 0 else -1); alto = m['spesso']*math.sin(math.pi*min(1, .12 + g_*.8))**.8*(1 - .55*a/n)
                    # in punta le file si accorciano: la mano e' piu' stretta del braccio
                    corta = lerp(1, .62, ss(n-np_, n, a)); d2 = (d + (Vector((0, q, 0))*(.10*g_))).normalized(); base = p.lerp(le, g_) + verso_n*(alto + .0012*(len(copritrici)-fila)*0 + (.5*n*m['strato'] if fila == 0 else .003))
                    M = telaio(base, d2, verso_n); ver = q if lato == 0 else -q
                    pesi = [(f'rem{i}.{z}', 1 - .25*g_), (osso, .25*g_)]                        # seguono la loro remigante: chiusa l'ala, restano a tegola
                    if r['tratto'] == 'mano' or fila == 0: pesi = [(f'rem{i}.{z}', max(.15, 1-g_)), (osso, min(.85, g_))]
                    ti = tinta(fila, a, n); penna(mu, M, L*corta, w*corta*.55, w*corta*.55, ver, lambda _, p_=pesi: p_, (lambda s_, u_, v_, ti=ti, lato=lato: ti(lato, u_, v_)), nu=5, punta=.45, bombata=.22, curva_=-.04 - .10*g_, due=False)
        for k in range(3):
            M = R[f'alula.{z}'] @ Matrix.Translation((0, -.004*k, .0015*k)) @ Matrix.Rotation(rad(-4*k*q), 4, 'Z'); la, _ = larga(n-1)
            penna(mu, M, u.m['ala']['alula']*(1-.22*k), la*.45, la*.75, q, lambda _, z=z: [(f'alula.{z}', 1)], tinta('alula', k, 3), nu=6, punta=.3, bombata=.2)
    o = mu.oggetto('ali', mat); u.pelli.append((o, mu.W)); return o
def scapolari(u, tinta, mat, file, quante=7):
    """Le penne lunghe che dalla spalla scendono sul dorso e nascondono l'attacco dell'ala. File: (x, y, z, lunga, larga) dalla spina all'omero."""
    mu = Mucchio()
    for z, q in LATI:
        for j, (a, b) in enumerate(file):
            for i in range(quante):
                t = i/(quante-1); x, y, h, L, w = (lerp(p, r, t) for p, r in zip(a, b)); d = Vector((-1, .10*q*(1-t) - .02*q, -.05)); n = Vector((0, .55*q*(.3+t), 1))
                M = telaio(Vector((x, y*q, h)) + n.normalized()*(.0012*(len(file)-j)), d, n); k = lerp(.0, .07, t); ti = tinta(j, i, quante)
                penna(mu, M, L, w*.5, w*.5, q, lambda _, k=k, z=z: [('petto', 1-k), (f'omero.{z}', k)], ti, nu=6, punta=.42, bombata=.3, curva_=-.05)
    o = mu.oggetto('scapolari', mat); u.pelli.append((o, mu.W)); return o
def braccio(u, mat, colore):
    """La carne sotto le copritrici: dalla spalla al polso, con la pelle tesa davanti."""
    m = u.m['ala']; R = u.R; mu = Mucchio()
    for z, q in LATI:
        S, E, W = (R[f'{k}.{z}'].translation for k in ('omero', 'avambraccio', 'mano')); M = R[f'mano.{z}'] @ Vector((0, m['ossa'][2], 0)); P, C, We = [], [], []
        for i in range(17):
            t = i/16; asse = [S, E, W, M]; k = min(2, int(t*3)); h = t*3-k; c = asse[k].lerp(asse[k+1], h); fr = S.lerp(W, min(1, t*1.5)) if t < .667 else c; fr = fr + X*(m['orlo']*lerp(1.2, .35, t)); di = c - X*m['orlo']*.9
            sp = m['spesso']*lerp(1, .32, t); a = [(fr, 0), (fr.lerp(di, .06), .62), (fr.lerp(di, .28), 1), (fr.lerp(di, .65), .7), (di, .1)]
            w = [(f'omero.{z}', 1-ss(.22, .44, t)), (f'avambraccio.{z}', ss(.22, .44, t)*(1-ss(.58, .74, t))), (f'mano.{z}', ss(.58, .74, t))]
            r = [p + Z*(s_*sp) for p, s_ in a] + [p - Z*(s_*sp*.6) for p, s_ in a[::-1]]; P.append(r + r[:1]); C.append([colore]*(len(r)+1)); We.append(w)
        mu.griglia(P, C, We, gira_=q > 0)
    o = mu.oggetto('braccia', mat); u.pelli.append((o, mu.W)); return o
def veste_coda(u, tinta, mat, larga, sottocoda, punta=.14):
    """Timoniere e copritrici della coda: `sottocoda` = (lunga sopra, lunga sotto, tinta)."""
    m = u.m['timoniere']; mu = Mucchio(); n = m['n']; la, lb, ti = sottocoda
    for i in range(n):
        k = (i-(n-1)/2)/((n-1)/2); ver = 1 if k < 0 else -1; e = lerp(1, .72, abs(k))
        # vessillo esterno verso il bordo della coda
        penna(mu, u.R[f'tim{i}'], m['l']*(1 - m.get('tonda', .04)*k*k), larga*lerp(1, .6, abs(k)), larga, ver, lambda _, i=i: [(f'tim{i}', 1)], tinta(i, n), nu=16, punta=punta, bombata=.06, curva_=-.015)
    for lato, L in ((0, la), (1, lb)):
        for fila in range(2):
            for i in range(n-1):
                j = i + .5*(fila); k = (j-(n-1)/2)/((n-1)/2); i0 = min(n-1, int(round(j))); M0 = u.R[f'tim{i0}']; nn = M0.to_3x3() @ Z*(1 if lato == 0 else -1)
                M = telaio(M0.translation + nn*(.006 + .004*fila) + X*(.018*fila), (M0.to_3x3() @ Y), nn); penna(mu, M, L*(1-.25*fila)*(1-.2*abs(k)), larga*.7, larga*.7, 1, lambda _, i=i0: [(f'tim{i}', .6), ('coda', .4)], (lambda s_, u_, v_, lato=lato: ti(lato, u_, v_)), nu=5, punta=.5, bombata=.3, curva_=-.05, due=False)
    o = mu.oggetto('coda', mat); u.pelli.append((o, mu.W)); return o

# ---------------------------------------------------------------- corpo, zampe, becco
def pesi_corpo(u, dolce=.022):
    """La pelle del tronco segue la spina: ogni punto fra le due ossa piu' vicine, lungo l'asse della posa di riposo."""
    m = u.m; g = [m['bacino'][0], m['collo_base'][0]]
    for l in m['collo']: g.append(g[-1] + l*math.cos(rad(m['collo_riposo'][0])))
    nomi = ['bacino', 'petto'] + [f'collo{i+1}' for i in range(len(m['collo']))] + ['testa']; h = [m.get('dolce_bacino', .05), dolce*1.6] + [l*.55 for l in m['collo']]
    def f(p):
        k = [1.0]
        for x, w in zip(g, h): t = ss(x-w, x+w, p.x); k = k[:-1] + [k[-1]*(1-t), k[-1]*t]
        return [(n, v) for n, v in zip(nomi, k) if v > .01]
    return f
def lungo(nome, punti, facce=14, e=2.0):
    """Un tubo lungo una strada qualsiasi. Punti: (posto, raggio in su, raggio di lato, su)."""
    r = []
    for i, (p, a, b, su) in enumerate(punti):
        d = (punti[min(i+1, len(punti)-1)][0] - punti[max(i-1, 0)][0]).normalized(); la = su.cross(d).normalized(); r.append(sezione(p, d.cross(la), la, a, a, b, e, n=facce))
    o = tubo(nome, r); liscio(o); return o
def zampe(u, mat_pelle, mat_unghia, pelle, piumato, raggi):
    """Tarsi, dita e artigli. Le dita hanno i cuscinetti sotto; l'unghia e' un uncino che si assottiglia."""
    m = u.m['zampa']; out = []
    for z, q in LATI:
        R = u.R; k = R[f'tarso.{z}'].translation; F = R[f'piede.{z}'].translation; d = F-k; av = X
        pt = [(k + d*t, raggi['tarso']*w, raggi['tarso']*w*.85, av) for t, w in ((-.06,.9),(0,1.12),(.1,1),(.3,.86),(.6,.86),(.85,1.0),(1,1.25),(1.1,.8))]
        o = lungo('tarso', pt); colora(o, lambda p, n: pelle(p)); o.data.materials.append(mat_pelle); out.append(o); u.pelli.append((o, [[(f'tarso.{z}', 1)]]*len(o.data.vertices)))
        for j, (az, l1, l2, un) in enumerate(m['dita']):
            A, B, C = (R[f'dito{j}{n}.{z}'] for n in 'abu'); r = raggi['dito']; su = R[f'piede.{z}'].to_3x3() @ Z; a, b, c = A.translation, B.translation, C.translation; P, w = [], []
            for t in (0, .2, .5, .8, 1): P.append((a.lerp(b, t), r*(1.15 - .25*t + (.12 if t in (.2, .8) else 0)), r*1.02, su)); w.append(t*.5)
            for t in (.2, .5, .8, 1.05): P.append((b.lerp(c, t), r*(.92 - .12*t + (.12 if t == .5 else 0)), r*.9, su)); w.append(.5 + t*.5)
            P[0] = (F.lerp(a, .2), r*1.3, r*1.2, su); o = lungo('dito', P, 12); n = 12; ws = []
            for v in range(len(o.data.vertices)): i = min(len(P)-1, v//n) if v < n*len(P) else (0 if v == n*len(P) else len(P)-1); t = w[i]; kb = ss(.38, .62, t); ws.append([(f'dito{j}a.{z}', 1-kb), (f'dito{j}b.{z}', kb)])
            colora(o, lambda p, n: pelle(p)); o.data.materials.append(mat_pelle); u.pelli.append((o, ws)); out.append(o)
            U = []; g = C.to_3x3(); p = C.translation - g @ Y*un*.12; ang_ = 0; N_ = 9; asse = g @ X
            for i in range(N_+1):
                t = i/N_; ang_ = 78*t; dd = gira(g @ Y, asse, -rad(ang_*1.0 - 18)); U.append((p.copy(), raggi['unghia']*(1.02-t)**.8, raggi['unghia']*.8*(1.02-t)**.8, gira(g @ Z, asse, -rad(ang_-18)))); p = p + dd*(un*1.25/N_)
            o = lungo('unghia', U, 10); o.data.materials.append(mat_unghia); u.pelli.append((o, [[(f'dito{j}u.{z}', 1)]]*len(o.data.vertices))); out.append(o)
    return out
def coscia(u, mat, colora_, sezioni, quante, regola):
    """I 'pantaloni': il muscolo della gamba, vestito di penne. Sezioni: (t 0..1 dal ginocchio-anca al tallone, avanti-dietro, di lato)."""
    for z, q in LATI:
        R = u.R; A, J, K, F = (R[f'{n}.{z}'].translation for n in ('femore', 'tibia', 'tarso', 'piede')); st = [A, J, K, F]; P, T = [], []
        for t, a, b in infittisci(sezioni, 4): i = min(2, int(t)); P.append((st[i].lerp(st[i+1], t-i), a, b, X)); T.append(t)
        o = lungo('coscia', P, 24); colora(o, colora_)
        def w(t): a, b = ss(.7, 1.2, t), ss(1.88, 2.06, t); return [(f'femore.{z}', 1-a), (f'tibia.{z}', a*(1-b)), (f'tarso.{z}', b)]
        ws = [w(T[min(len(T)-1, v//24)] if v < 24*len(T) else (T[0] if v == 24*len(T) else T[-1])) for v in range(len(o.data.vertices))]
        o.data.materials.append(mat); u.pelli.append((o, ws)); tr = np.array([tuple(p[0]) for p in P])
        o2, w2 = piume(o, quante, regola, lambda p: w(T[int(np.argmin(((tr - np.array(p))**2).sum(1)))]), mat, 11+q, 'piume_gamba'); u.pelli.append((o2, w2))
def segui(u, o, osso): u.pelli.append((o, [[(osso, 1)]]*len(o.data.vertices)))
def occhi(u, mat, k, centro, guarda, raggio, colori, contorno, **altro):
    """Gli occhi di base.occhio, portati dalla testa. `centro` e `guarda` nelle assi del capo, per l'occhio sinistro. Le misure le legge `posa`."""
    import base; O = u.R['testa'].translation; u.viso = {}; u.palpebre = []
    for z, q in LATI:
        c = Vector((centro[0], centro[1]*q, centro[2])); d = Vector((guarda[0], guarda[1]*q, guarda[2])); o = base.occhio(q, O + c, d, raggio/k, X, Z, k, mat, colori, contorno, **altro)
        d = Vector(o['sguardo']); su = Vector(o['alto']); u.viso[z] = dict(c=c, d=d, su=su, asse=d.cross(su), palpsu=bpy.data.objects[f'palpsu.{z}']['corsa'], palpgiu=bpy.data.objects[f'palpgiu.{z}']['corsa'])
        segui(u, o, f'occhio.{z}'); segui(u, bpy.data.objects[f'luce.{z}'], 'testa')
        for n in ('palpsu', 'palpgiu'): segui(u, bpy.data.objects[f'{n}.{z}'], f'{n}.{z}'); u.palpebre.append(bpy.data.objects[f'{n}.{z}'])
    u.R = u.posa({})
def distanza(o, C, r):
    """Nel fare un giro di controllo: quanto sporge la pelle in un punto."""
    return min((v.co - C).length for v in o.data.vertices) - r
