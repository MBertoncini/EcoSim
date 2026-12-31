"""Il moto degli insetti: zampe che raggiungono un punto, ali che battono a coppie, acqua che si affossa. Vale per ogni insetto fatto con insetti.py.
Uso: blender -b -P moto_insetti.py -- <cartella dei .blend> <gerride|libellula|ninfa> <riposo|moto|presa> [video] [vista]
Le ossa sono rigide e si toccano sempre: ogni osso parte dove finisce il padre. Il corpo non segue una curva disegnata: lo muovono le forze che
zampe e ali scambiano con acqua, aria e fondo, alla scala vera dell'animale. Unita': corpi (lunghezza 1) e secondi veri; il filmato rallenta."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from insetti import *
import subprocess
rad = math.radians; G_TERRA = 9.81
def rot(asse, g): return Matrix.Rotation(rad(g), 3, asse)
def unit(v): return v.normalized() if v.length > 1e-9 else Vector(v)
def telaio(d, su):
    """Terna con la prima direzione lungo `d` e la terza il piu' vicino possibile a `su`."""
    x = unit(d); z = unit(su - x*su.dot(x)); y = z.cross(x); return Matrix((x, y, z)).transposed()
def curva(t, punti):
    """Valori legati da rampe dolci: (tempo, valore)."""
    if t <= punti[0][0]: return punti[0][1]
    for (a, p), (b, q) in zip(punti, punti[1:]):
        if t <= b: return p + (q-p)*ss(a, b, t)
    return punti[-1][1]
def curva3(t, punti): return Vector([curva(t, [(a, p[i]) for a, p in punti]) for i in range(3)])

class Posa:
    """Per ogni osso lo spostamento dal riposo alla posa, nello spazio dell'animale. Il corpo intero lo porta `petto`."""
    def __init__(s, A):
        s.A = A; s.R = {b.name: b.matrix_local.copy() for b in A.data.bones}; s.testa_ = {b.name: b.head_local.copy() for b in A.data.bones}; s.coda = {b.name: b.tail_local.copy() for b in A.data.bones}
        s.padre = {b.name: b.parent.name if b.parent else None for b in A.data.bones}; s.G = {}; s.vecchi = {}; s.tirato = 0; s.giro_max = 0; s.piede = {}; s.angoli = {}
        for b in A.pose.bones: b.rotation_mode = 'QUATERNION'
    def nuova(s): s.G = {}
    def g(s, b):
        if b not in s.G: s.G[b] = s.g(s.padre[b]) if s.padre[b] else Matrix.Identity(4)
        return s.G[b]
    def dove(s, b, p=None): return s.g(b) @ (s.testa_[b] if p is None else Vector(p))
    def corpo(s, M): s.G['petto'] = M
    def ruota(s, b, M):
        """Gira un osso attorno alla sua giuntura; `M` e' detta negli assi dell'animale a riposo."""
        h = s.testa_[b]; s.G[b] = s.g(s.padre[b]) @ Matrix.Translation(h) @ M.to_4x4() @ Matrix.Translation(-h)
    def punta_(s, b, da, d, su, su0):
        """Mette l'osso con la radice in `da` e lo rivolge lungo `d`."""
        F0 = telaio(s.coda[b]-s.testa_[b], su0); s.G[b] = Matrix.Translation(da) @ (telaio(d, su) @ F0.transposed()).to_4x4() @ Matrix.Translation(-s.testa_[b])
    def zampa(s, k, l, meta, polo=(0, 0, 1), verso=None, segue=.35):
        """La punta va su `meta`. `polo`: da che parte sta il ginocchio, negli assi del corpo (y verso fuori). `verso`: come si posa il tarso."""
        q = 1 if l == 's' else -1; n = [f'{z}{k}.{l}' for z in Insetto.PEZZI]; C = s.g('petto'); R3 = C.to_3x3(); su0 = Vector((polo[0], polo[1]*q, polo[2])); su = R3 @ su0
        p0 = C @ s.testa_[n[0]]; nn0 = (s.testa_[n[3]]-s.coda[n[0]]).cross(su0); d0 = R3 @ (s.coda[n[0]]-s.testa_[n[0]]); L0 = d0.length; fine0 = s.coda[n[3]]; a = unit(d0) + segue*(unit(meta-p0) - unit(R3 @ (fine0-s.testa_[n[0]]))); s.punta_(n[0], p0, a, su, su0)
        h = p0 + unit(a)*L0; LF, LT, LS = ((s.coda[z]-s.testa_[z]).length for z in n[1:])
        if verso is None: v = meta-h; v.z = 0; verso = unit(unit(v) - Z*max(0, -unit(R3 @ (s.coda[n[3]]-s.testa_[n[3]])).z))
        cav = meta - unit(verso)*LS; D = cav-h; d = D.length; m = (LF+LT)*.9985; s.tirato, s.chi_t = max((s.tirato, getattr(s, 'chi_t', '')), (d-m, f'{k}.{l}@{len(s.vecchi) and s.quadro}')); d = min(max(d, abs(LF-LT)*1.03+1e-4), m); x = unit(D)
        u = (LF*LF - LT*LT + d*d)/(2*d); gi = h + x*u + unit(su - x*su.dot(x))*math.sqrt(max(0, LF*LF-u*u)); cav = h + x*d
        nn = x.cross(su); s.punta_(n[1], h, gi-h, nn, nn0); s.punta_(n[2], gi, cav-gi, nn, nn0); s.punta_(n[3], cav, verso, nn, nn0); s.piede[k, l] = cav + unit(verso)*LS; s.angoli[k, l] = math.degrees((gi-h).angle(cav-gi)); return s.piede[k, l]
    def ala(s, k, l, su, piega, molle=0.0, piano=60.0):
        """Un'ala: `su` gradi sopra il piano di mezzo, `piega` gradi di punta all'insu' della corda, `molle` quanto la punta resta indietro torcendosi. `piano`: inclinazione del battito."""
        q = 1 if l == 's' else -1; b, t = f'ala{k}.{l}', f'punta{k}.{l}'; R3 = s.g('petto').to_3x3(); S = Vector((-math.cos(rad(piano)), 0, math.sin(rad(piano)))); d = Y*q*math.cos(rad(su)) + S*math.sin(rad(su))
        c0 = X; c = X*math.cos(rad(piega)) + Z*math.sin(rad(piega)); D0 = s.coda[t]-s.testa_[b]; D0 = V(0, D0.y, 0)
        def giro(d, c): F0 = telaio(D0, Z); n = unit(d.cross(unit(c - d*c.dot(d)))*q); n = -n if n.dot(Z*math.cos(rad(piega)) - X*math.sin(rad(piega))) < 0 else n; return telaio(d, n) @ F0.transposed()
        s.ruota(b, giro(d, c)); c2 = X*math.cos(rad(piega+molle)) + Z*math.sin(rad(piega+molle)); M = giro(d, c).transposed() @ giro(d, c2); s.ruota(t, M)
    quadro = 0
    def scrivi(s, f):
        s.quadro = f+1
        P = {b: s.g(b) @ s.R[b] for b in s.R}
        for b, p in P.items():
            pa = s.padre[b]; B = (s.R[pa].inverted() @ s.R[b]).inverted() @ P[pa].inverted() @ p if pa else s.R[b].inverted() @ p; pb = s.A.pose.bones[b]; q = B.to_quaternion()
            if b in s.vecchi:
                if q.dot(s.vecchi[b]) < 0: q.negate()
                if 'ala' not in b and 'punta' not in b: g = 2*math.degrees(math.acos(min(1, abs(q.dot(s.vecchi[b]))))); s.giro_max, s.chi = max((s.giro_max, getattr(s, 'chi', '')), (g, f'{b}@{f}'))
            s.vecchi[b] = q; pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=f)
            if not pa: pb.location = B.to_translation(); pb.keyframe_insert('location', frame=f)

def rumore(t, s): return noise.noise(Vector((t, s*7.3, .5)))
def corpo(pos, imb=0, bec=0, rol=0, perno=(0, 0, 0)):
    """`imb` a sinistra, `bec` muso in su, `rol` fianco destro giu'."""
    p = Vector(perno); return Matrix.Translation(Vector(pos)) @ (rot('Z', imb) @ rot('Y', -bec) @ rot('X', rol)).to_4x4() @ Matrix.Translation(-p)

# ==== oggetti di scena ================================================================================================================================
def preda(nome='moscerino'):
    """Un moscerino caduto, o un girino per la ninfa: poche forme, un osso."""
    g = Insetto(nome, 4)
    if nome == 'girino':
        g.osso('petto', V(0,0,0), V(.1,0,0)); g.guscio('petto', [(-.055,0,.012,.012,.011),(-.02,0,.034,.032,.036),(.03,0,.040,.038,.044),(.065,0,.026,.026,.030),(.078,0,.008,.010,.012)], lambda p, u, a: mix((.030,.024,.014), (.16,.13,.07), ss(-.2, -.9, math.sin(a))), 28, 4)
        g.osso('coda1', V(-.045,0,0), V(-.13,0,0), 'petto'); g.osso('coda2', V(-.13,0,0), V(-.23,0,0), 'coda1')
        for o, st in (('coda1', [(-.04,0,.014,.014,.010),(-.09,0,.030,.028,.006),(-.135,0,.031,.029,.004)]), ('coda2', [(-.13,0,.031,.029,.004),(-.19,0,.020,.019,.002),(-.235,0,.003,.003,.001)])): g.guscio(o, st, lambda p, u, a: mix((.10,.08,.045), (.03,.022,.012), ss(.012, .004, abs(p.z))), 16, 4)
        for l, q in LATI: g.palla('petto', V(.052,.020*q,.022), (.009,.008,.009), lambda p, u, a: (.004,.004,.004), 'occhio', n=12, m=8)
    else:
        g.osso('petto', V(-.03,0,0), V(.04,0,0)); C = (.045,.036,.024)
        g.guscio('petto', [(-.105,-.006,.005,.005,.005),(-.07,-.002,.015,.015,.014),(-.02,.002,.018,.018,.017),(0,.006,.012,.012,.012),(.02,.010,.022,.020,.019),(.045,.006,.016,.016,.015),(.055,.003,.006,.006,.006)], lambda p, u, a: mix(C, (.10,.08,.05), .5+tinta(p, 60)), 20, 4)
        for l, q in LATI:
            g.palla('petto', V(.064,.008*q,.004), (.010,.009,.011), lambda p, u, a: (.05,.012,.008), 'occhio', n=12, m=8); o = g.osso(f'ala1.{l}', V(.018,.010*q,.026), V(-.05,.10*q,.034), 'petto')
            r = [[V(.018,.010*q,.026) + V(-.075*t, .115*q*t, .010*t) + V(-.026*math.sin(math.pi*t**.7)*k - .0*t, -.020*q*math.sin(math.pi*t**.7)*k, 0) for k in (-.7, 0, .7, 1)] for t in np.linspace(0.02, .99, 9)]
            g.metti([p for z in r for p in z], [(i*4+j, i*4+j+1, i*4+j+5, i*4+j+4) for i in range(8) for j in range(3)], [(.75,.78,.75,.35)]*36, o, 'membrana')
            for h, x in enumerate((.035, .015, -.005)): g.stelo('petto', [V(x,.012*q,-.008), V(x+.02*(1-h),.050*q,.008), V(x+.035*(1-h),.085*q,-.022)], (.0025,.002,.0012), lambda p, u, a: C, 6)
    o, A = g.finisci(.6, .2); return o, A

class Acqua:
    """La pelle dell'acqua: onde vere (corrono, rimbalzano poco, si smorzano) piu' le fossette sotto le zampe. Tutto in corpi: un corpo e' 1 cm, l'onda piu' lenta possibile fa 23 cm/s."""
    C = 23.0
    def __init__(s, x0, x1, y0, y1, dx=.05):
        s.xs, s.ys, s.dx = np.arange(x0, x1, dx), np.arange(y0, y1, dx), dx; s.X_, s.Y_ = np.meshgrid(s.xs, s.ys, indexing='ij'); s.h = np.zeros_like(s.X_); s.p = s.h.copy()
        bo = np.minimum.reduce([s.X_-x0, x1-s.X_, s.Y_-y0, y1-s.Y_]); s.att = 6 + 120*np.clip(1-bo/.8, 0, 1)**2
    def passo(s, dt, fonti):
        """`fonti`: (x, y, spinta): quanto sprofonda (o si rialza) la superficie in quel punto in questo istante."""
        L = -4*s.h; L[1:-1,1:-1] += s.h[2:,1:-1]+s.h[:-2,1:-1]+s.h[1:-1,2:]+s.h[1:-1,:-2]; L[0], L[-1], L[:,0], L[:,-1] = 0, 0, 0, 0; k = (s.C*dt/s.dx)**2; n = s.h + (s.h-s.p)*(1-s.att*dt) + k*L
        for x, y, f in fonti:
            i, j = int((x-s.xs[0])/s.dx), int((y-s.ys[0])/s.dx); a, b = slice(max(i-5, 0), i+6), slice(max(j-5, 0), j+6)
            if i > 0 and j > 0: n[a, b] += f*dt*np.exp(-((s.X_[a, b]-x)**2+(s.Y_[a, b]-y)**2)/.0072)
        s.p, s.h = s.h, n
    def quota(s, x, y): i, j = int(round((x-s.xs[0])/s.dx)), int(round((y-s.ys[0])/s.dx)); return float(s.h[min(max(i, 0), len(s.xs)-1), min(max(j, 0), len(s.ys)-1)])

def fossette(X_, Y_, tocchi):
    """Ogni zampa affossa l'acqua lungo il tratto che poggia. `tocchi`: (a, b, profondita')."""
    z = np.zeros_like(X_)
    for a, b, d in tocchi:
        if d <= 0: continue
        ux, uy = b[0]-a[0], b[1]-a[1]; q = max(ux*ux+uy*uy, 1e-9); t = np.clip(((X_-a[0])*ux+(Y_-a[1])*uy)/q, 0, 1); r = np.sqrt((X_-a[0]-t*ux)**2+(Y_-a[1]-t*uy)**2+.0009); z -= d*np.exp(-r/.13)*1.25
    return z
def cielo(alto=(.62,.70,.80), basso=(.16,.20,.24), mezzo=.5):
    """Un cielo sfumato: e' cio' che fa vedere la forma dell'acqua nel riflesso."""
    luci(); w = bpy.context.scene.world; nt = w.node_tree; co, sp, cr = (nt.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB')); nt.links.new(co.outputs['Generated'], sp.inputs[0])
    m = nt.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = .5; m.inputs[2].default_value = .5; so = nt.nodes.new('ShaderNodeMath'); so.operation = 'ADD'; sc = nt.nodes.new('ShaderNodeMath'); sc.operation = 'MULTIPLY'; sc.inputs[1].default_value = .8; sz = nt.nodes.new('ShaderNodeMath'); sz.operation = 'MULTIPLY'; sz.inputs[1].default_value = -.25; nt.links.new(sp.outputs['Z'], sz.inputs[0])
    nt.links.new(sp.outputs['Y'], sc.inputs[0]); nt.links.new(sc.outputs[0], so.inputs[0]); nt.links.new(sz.outputs[0], so.inputs[1]); nt.links.new(so.outputs[0], m.inputs[0]); nt.links.new(m.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], nt.nodes['Background'].inputs[0])
    e = cr.color_ramp.elements; e[0].position, e[1].position = .28, .92; e[0].color, e[1].color = (*basso, 1), (*alto, 1); nt.nodes['Background'].inputs[1].default_value = .85
def materia_semplice(nome, colore, ruvido, alfa=1.0, spec=.5):
    m = bpy.data.materials.new(nome); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*colore, 1); b.inputs['Roughness'].default_value = ruvido; b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Alpha'].default_value = alfa
    if alfa < 1: m.surface_render_method = 'BLENDED'
    return m
def griglia(nome, X_, Y_, Z_, mat):
    n, m = X_.shape; i = np.arange((n-1)*m).reshape(n-1, m)[:, :-1].ravel(); o = maglia(nome, np.stack([X_, Y_, Z_], -1).reshape(-1, 3), np.stack([i, i+m, i+m+1, i+1], -1).tolist()); liscio(o); o.data.materials.append(mat); return o
def erbe(quante, x, y, z0, z1, seme=2):
    """Steli sfocati sullo sfondo: servono a far capire che si muove l'animale, non la camera."""
    r = random.Random(seme); g = Insetto('erbe', seme); g.osso('petto', V(0,0,0), V(0,0,1))
    for _ in range(quante):
        a, b = r.uniform(*x), r.uniform(*y); k = r.uniform(.02, .06); c = mix((.055,.10,.03), (.16,.20,.06), r.random()); p = r.uniform(-.5, .5); g.stelo('petto', [V(a, b, z0), V(a+p*.3, b, (z0+z1)/2), V(a+p, b, z1)], (k, k*.8, k*.4), lambda q, u, w, c=c: c, 8)
    return g.finisci(.8)

# ==== gerride =========================================================================================================================================
class Gerride:
    """Un corpo rigido appoggiato su sei molle d'acqua. Le zampe medie premono e scappano indietro: la spinta nasce dalla loro velocita' nell'acqua, e il corpo parte, si impenna un poco e scivola."""
    H = .105; COPPIE = [(k, l) for k in (1, 2, 3) for l in 'sd']; LIMITE = .38          # oltre 3.8 mm la pelle dell'acqua si rompe
    def __init__(s, P, colpi, davanti=None, cala=None, tieni=None, massa=None):
        s.P, s.colpi = P, colpi; s.riposo = {(k, l): P.coda[f'tarso{k}.{l}'] - V(0,0,s.H) for k, l in s.COPPIE}; s.anca = {(k, l): P.testa_[f'anca{k}.{l}'] - V(0,0,s.H) for k, l in s.COPPIE}
        s.tarso1 = None; s.pos = V(0,0,-.03); s.vel = V(0,0,0); s.imb = s.vimb = s.bec = s.vbec = 0.0; s.davanti, s.cala, s.massa = davanti, cala, massa or (lambda t: 1); s.prof = {c: .03 for c in s.COPPIE}; s.max_prof = s.max_vel = s.max_forza = 0; s.K = 981/.03/5.4
    def comando(s, t, k, l):
        """Dove la zampa vuole avere la punta, negli assi del corpo, e se in questo istante sta remando."""
        q = 1 if l == 's' else -1; r = s.riposo[k, l].copy()
        if k == 1: return (s.davanti(t, l, r) if s.davanti else r), 0
        for t0, fs, fd in s.colpi:
            f = fs if q > 0 else fd; u = t-t0
            if not (0 <= u < .20) or f == 0: continue
            if k == 3: r.y += .10*q*curva(u, [(0,0),(.05,(fd-fs)*q),(.20,0)]); return r, 0
            a = s.anca[k, l]; v = r-a; ang0 = math.degrees(math.atan2(v.y*q, v.x)); R0 = math.hypot(v.x, v.y); ang = curva(u, [(0,ang0),(.012,ang0),(.060,128),(.075,132),(.150,ang0),(.20,ang0)]) if f > 0 else ang0
            ang = ang0 + (ang-ang0)*min(1, .55+.45*f); R = R0*(1-.10*math.sin(math.pi*min(1, max(0, (ang-ang0)/(130-ang0))))); z = r.z + curva(u, [(0,0),(.012,-.045*f),(.055,-.045*f),(.075,.05),(.110,.10),(.150,.02),(.175,0)])
            return V(a.x+R*math.cos(rad(ang)), a.y+q*R*math.sin(rad(ang)), z), 1 if .008 < u < .066 else 0
        return r, 0
    def M(s): return corpo(s.pos + V(0,0,s.H), s.imb, s.bec, 0, (0, 0, s.H))
    def punto(s, p): return s.M() @ (p + V(0,0,s.H))
    def passo(s, t, dt, acqua):
        F = V(0,0,0); T = B = 0.0; fonti = []; B_ = s.bec; R = (rot('Z', s.imb) @ rot('Y', -s.bec))
        for c in s.COPPIE:
            r, rema = s.comando(t, *c); r1, _ = s.comando(t+dt, *c); w = R @ r; vz = s.vel.z; u = s.vel + R @ ((r1-r)/dt) + Z.cross(w)*rad(s.vimb)
            onda = acqua.quota(s.pos.x+w.x, s.pos.y+w.y) if acqua else 0; d = max(0, onda - (s.pos.z + s.H*0 + w.z + s.H)); k = s.K*(.7 if c[0] == 1 else 1)
            fz = max(0, k*d - 26*u.z*(d > 0)*k/s.K) ; f = V(0,0,fz); uo = V(u.x, u.y, 0)
            if d > 0: f -= uo*uo.length*(.95 if rema else .010) + uo*(0 if rema else .9)
            if c[0] != 1: s.max_forza = max(s.max_forza, f.length/981)
            if acqua: fonti.append((s.pos.x+w.x, s.pos.y+w.y, -(d-s.prof[c])/dt*.35)); fonti += [(s.pos.x+w.x+uo.x*.004, s.pos.y+w.y+uo.y*.004, 1.1*uo.length*.06)] if rema and d > 0 else []
            s.prof[c] = d; s.max_prof = max(s.max_prof, d); F += f; T += w.x*f.y - w.y*f.x; B += w.x*fz + s.H*(f.x*math.cos(rad(s.imb))+f.y*math.sin(rad(s.imb)))
        if s.cala: B += s.cala(t)
        m = s.massa(t); s.vel += (F/m - Z*981)*dt; s.vel.x *= 1-1.2*dt; s.vel.y *= 1-1.2*dt; s.pos += s.vel*dt; s.vimb += (math.degrees(T/.16) - 9*s.vimb)*dt; s.imb += s.vimb*dt; s.vbec += (math.degrees(B/.085) - 28*s.vbec)*dt; s.bec += s.vbec*dt; s.max_vel = max(s.max_vel, s.vel.length)
        if acqua: acqua.passo(dt, fonti)
    def posa(s, t, antenne=1.0, ta=0):
        P = s.P; P.nuova(); P.corpo(s.M()); o = {}
        for c in s.COPPIE:
            r, _ = s.comando(t, *c); w = s.punto(r); aria = max(0, w.z) if c[0] == 2 else 0; q = 1 if c[1] == 's' else -1
            o[c] = P.zampa(*c, w, (0,0,1) if c[0] > 1 else (.15,.9,.45), None if c[0] > 1 else unit(s.M().to_3x3() @ V(s.tarso1(t) if s.tarso1 else -.25,.55*q,-.60)), .5 if c[0] == 2 else .3)
        P.ruota('addome', rot('Y', .35*s.bec)); P.ruota('coda', rot('Y', .25*s.bec))
        for l, q in LATI:
            a, b = rumore(ta*3.1, q), rumore(ta*2.3, q+5); P.ruota(f'antenna1.{l}', rot('Z', antenne*22*a*q) @ rot('Y', antenne*16*b)); P.ruota(f'antenna3.{l}', rot('Y', 14*a)); P.ruota(f'antenna4.{l}', rot('Y', 10*b))
        return o
    def tocchi(s):
        r = []
        for k, l in s.COPPIE:
            a = s.P.dove(f'tarso{k}.{l}'); b = s.P.piede[k, l]; g = s.P.dove(f'tibia{k}.{l}'); a = b + (a-b)*1.0 if k == 1 else a + (g-a)*.22; r.append((b, a, s.prof[k, l]))
        return r

def scena_gerride(cosa):
    apri('gerride'); P = Posa(bpy.data.objects['ossa']); dt = .0005; fa = {}
    if cosa == 'riposo': fps, N, colpi = 24, 72, []
    elif cosa == 'moto': fps, N, colpi = 240, 190, [(.03, 1, 1), (.25, 1, .45), (.47, 1, 1)]
    else: fps, N, colpi = 240, 210, [(.03, .5, .9), (.24, 1, 1)]
    TG = .455
    def davanti(t, l, r):
        q = 1 if l == 's' else -1
        if cosa == 'riposo':      # si strofina le zampe davanti: le tiene asciutte e pulite
            k = curva(t, [(.8,0),(1.05,1),(2.2,1),(2.5,0)]); return r + (V(.52, .018*q, -.065) - r + V(.030*math.sin(t*26 + (0 if q > 0 else math.pi)), 0, .010*math.cos(t*26)))*k
        if cosa == 'presa':       # si aprono, scattano insieme sulla preda, la tirano sotto il muso
            return curva3(t, [(TG-.10, r), (TG-.03, V(.62,.20*q,-.045)), (TG-.018, V(.62,.20*q,-.045)), (TG, V(.705,.046*q,-.105)), (TG+.05, V(.690,.042*q,-.100)), (TG+.16, V(.585,.036*q,-.085)), (9, V(.585,.036*q,-.085))])
        return r
    def cala(t): return -170*curva(t, [(TG-.04,0),(TG,1),(TG+.10,.55),(9,.55)]) if cosa == 'presa' else 0
    def prova(acqua, fino, ogni=None):
        g = Gerride(P, colpi, davanti, cala, None, lambda t: 1 + (.22 if cosa == 'presa' and t > TG else 0)); t = -.25
        if cosa == 'presa': g.tarso1 = lambda t: curva(t, [(TG-.10,-.25),(TG-.03,.55),(TG+.05,.4),(TG+.16,-.2)])
        while t < 0: g.passo(-1, dt, None); t += dt
        g.max_prof = g.max_vel = g.max_forza = 0; g.pos.x = g.pos.y = 0; i = 0
        for n in range(int(fino/dt)):
            if ogni and n % round(1/fps/dt) == 0 and i < N: ogni(i, n*dt, g); i += 1
            g.passo(n*dt, dt, acqua)
        return g
    if cosa == 'riposo': dt = 1/24/40
    arrivo = None; pr = None
    if cosa == 'presa': g = prova(None, TG); arrivo = g.punto(V(.715, 0, -.095)); po, pA = preda(); pA.location = arrivo; pA.scale = (1.15,)*3; pA.rotation_euler[2] = rad(130); pr = pA
    fin = prova(None, N/fps).pos; x1 = max(fin.x, 0)+2.6; ac = Acqua(-2.6, x1, min(fin.y, 0)-2.4, max(fin.y, 0)+2.4, .05); fx, fy = np.arange(-2.6, x1, .032), np.arange(ac.ys[0], ac.ys[-1], .032); FX, FY = np.meshgrid(fx, fy, indexing='ij')
    cielo((.78,.82,.86), (.05,.075,.095)); m = materia_semplice('acqua', (.55,.60,.62), .17, 1, .5); m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .88; lago = griglia('acqua', FX, FY, FX*0, m); ix, iy = np.clip((FX-ac.xs[0])/ac.dx, 0, len(ac.xs)-1.001), np.clip((FY-ac.ys[0])/ac.dx, 0, len(ac.ys)-1.001); i0, j0 = ix.astype(int), iy.astype(int); a, b = ix-i0, iy-j0; quadri = []; via = []
    est = {}
    def ogni(i, t, g):
        g.posa(t, 1, t if cosa == 'riposo' else t*2.5); tc = g.tocchi()
        if pr:
            fermo = t < TG
            if not fermo:
                c = (P.piede[1,'s']+P.piede[1,'d'])/2 + V(0,0,.012); pr.location = c; pr.rotation_euler[2] = rad(130) + rad(g.imb)*.5
                k = curva(t, [(TG+.07,0),(TG+.15,1),(9,1)]); P.ruota('rostro1', rot('Y', -62*k)); P.ruota('rostro2', rot('Y', -78*k))
            tc.append((pr.location - V(.05,.05,0), pr.location + V(.05,.05,0), .035 if fermo else .01)); fr = max(0, 1 - max(0, t-TG)/.1)*(1 if (t*30 % 3) < 1.6 else .15)
            for l, q in LATI: pA.pose.bones[f'ala1.{l}'].rotation_mode = 'XYZ'; pA.pose.bones[f'ala1.{l}'].rotation_euler = (rad(28*math.sin(t*900)*fr)*q, 0, 0); pA.pose.bones[f'ala1.{l}'].keyframe_insert('rotation_euler', frame=i)
            pr.keyframe_insert('location', frame=i); pr.keyframe_insert('rotation_euler', frame=i)
        P.scrivi(i); h = ac.h; z = h[i0,j0]*(1-a)*(1-b) + h[i0+1,j0]*a*(1-b) + h[i0,j0+1]*(1-a)*b + h[i0+1,j0+1]*a*b; quadri.append((z + fossette(FX, FY, tc)).astype(np.float32)); via.append(g.pos.copy())
    class Onde(Acqua): pass
    if pr:      # la preda si dibatte: e' da queste onde che il gerride l'ha sentita
        v = ac.passo; tempo = [0]
        def passo(dt_, f): tempo[0] += dt_; t = tempo[0]; v(dt_, f + ([(arrivo.x, arrivo.y, 1.3*math.sin(t*380)*(1 if (t*30 % 3) < 1.6 else .15))] if t < TG else []))
        ac.passo = passo
    if cosa == 'riposo':        # la brezza: onde lontane che lo cullano
        v = ac.passo; tempo = [0]
        def passo(dt_, f): tempo[0] += dt_; t = tempo[0]; v(dt_, f + [(-2.2, y, .9*math.sin(t*13+y)) for y in np.arange(-2.2, 2.3, .4)])
        ac.passo = passo
    g = prova(ac, N/fps, ogni); print(f'GERRIDE {cosa}: velocita massima {g.max_vel:.1f} corpi/s ({g.max_vel/100:.2f} m/s), fossetta piu fonda {g.max_prof*10:.1f} mm (si rompe a {g.LIMITE*10:.1f}), forza massima di una zampa {g.max_forza:.1f} pesi (la pelle ne regge circa 11), strada {via[-1].length:.1f} corpi')
    def acqua_(i): z = np.empty(len(lago.data.vertices)*3, np.float32); lago.data.vertices.foreach_get('co', z); z = z.reshape(-1, 3); z[:,2] = quadri[i].ravel(); lago.data.vertices.foreach_set('co', z.ravel()); lago.data.update()
    vista = {'alto': (-100, 58, 2.7), 'fianco': (-90, 14, 2.3), 'vicino': (-60, 24, 1.15)}[VISTA or ('vicino' if cosa == 'presa' else 'alto')]; av = V(.55,0,0) if vista[2] < 1.5 else V(0,0,0)
    return P, N, fps, via, vista, acqua_, av

# ==== libellula =======================================================================================================================================
class Volo:
    """Quattro ali, due coppie. Da come si muovono si ricava la forza a strisce (ogni striscia d'ala nella sua aria), e da quella quanto deve battere largo per reggersi."""
    L, MASSA, ARIA, F, PIANO = .072, .00075, 1.2, 38.0, 50
    def __init__(s, ali): s.ali = ali; s.ampio = 35.0; s.riga = None
    def angoli(s, k, fase, A, spinta=0.0):
        """Di una coppia: alzata, piega della corda, ritardo della punta. Da fermo le coppie battono quasi opposte; quando spinge si avvicinano."""
        f = fase + (0 if k == 2 else 165 - 80*spinta); mezzo = 8 if k == 1 else 4; v = -math.sin(rad(f)); return mezzo + A*math.cos(rad(f)), 74 - 38*math.tanh(-2.2*v)/math.tanh(2.2), 9*math.tanh(2*v) + 7*math.cos(rad(f))
    def forza(s, A, spinta=0, piano=PIANO, n=48):
        r = []
        for i in range(n):
            tot = V(0,0,0)
            for k, (b, lu, da, di_, gi) in s.ali.items():
                f = 360*i/n; e = .5; a0, pi_, mo = s.angoli(k, f, A, spinta); a1 = s.angoli(k, f+e, A, spinta)[0]; w = rad(a1-a0)/(rad(e)/(2*math.pi*s.F)); S = V(-math.cos(rad(piano)), 0, math.sin(rad(piano))); d = Y*math.cos(rad(a0)) + S*math.sin(rad(a0)); td = S*math.cos(rad(a0)) - Y*math.sin(rad(a0))
                D, E = np.array(da), np.array(di_)
                for j in range(10):
                    t = (j+.5)/10; R = t*lu*s.L; c = (np.interp(t, D[:,0], D[:,1])-np.interp(t, E[:,0], E[:,1]))*s.L; u = td*(w*R) + Z*.9; g = rad(pi_ + mo*t); ch = X*math.cos(g) + Z*math.sin(g); ch = unit(ch - d*ch.dot(d)); no = d.cross(ch); no = no if no.z > 0 else -no
                    un = unit(u); al = math.atan2(-un.dot(no), un.dot(ch)); li = unit(no*un.dot(ch) - ch*un.dot(no)); q = .5*s.ARIA*u.length_squared*c*(lu*s.L/10)*2; F = (li*2.2*math.sin(2*al) - un*(.10 + 1.9*math.sin(al)**2))*q; tot += V(F.x, 0, F.z)
            r.append(tot/(s.MASSA*G_TERRA))        # 2.2: un'ala che batte trattiene un vortice sul bordo e porta piu' di una ferma
        return r
    def tara(s):
        A = 20.0
        while A < 60 and sum(f.z for f in s.forza(A))/48 < 1: A += .5
        s.ampio = A; r = s.forza(A); s.riga = r; m = sum(r, Vector())/48; s.media = m
        # sobbalzo del corpo dentro un battito: due integrazioni della forza meno la sua media
        a = np.array([[(f.x-m.x), (f.z-m.z)] for f in r])*G_TERRA/s.L; T = 1/s.F/48; v = np.cumsum(a, 0)*T; v -= v.mean(0); p = np.cumsum(v, 0)*T; s.sobb = p - p.mean(0)
        print(f'VOLO: si regge battendo {2*A:.0f} gradi a {s.F:.0f} al secondo; punta delle ali a {rad(A)*2*math.pi*s.F*.665*s.L:.1f} m/s; spinta media {m.z:.2f} pesi in su e {m.x:+.2f} avanti; picco {max(f.z for f in r):.1f}; battendo al massimo ne alza {sum(f.z for f in s.forza(48))/48*1.25:.1f}')
        return sum(f.z for f in s.forza(48))/48*1.25
    def sobbalzo(s, fase): i = (fase/360*48) % 48; j = int(i); return s.sobb[j]*(1-(i-j)) + s.sobb[(j+1) % 48]*(i-j)

def scena_libellula(cosa):
    import libellula as LB; apri('libellula'); P = Posa(bpy.data.objects['ossa']); w = Volo(LB.ALI); su_max = w.tara(); g_ = G_TERRA/w.L; fps, N = (24, 72) if cosa == 'riposo' else (480, 230 if cosa == 'moto' else 190); fondo((.33,.42,.36)); via = []
    if cosa == 'riposo':      # appesa a uno stelo, col corpo che penzola
        S = Insetto('stelo', 3); S.osso('petto', V(0,0,0), V(0,0,1)); S.stelo('petto', [V(0,0,-1.6), V(.01,0,-.4), V(-.01,0,.5), V(.02,0,1.5)], (.030,.027,.024,.018), lambda p, u, a: mix((.10,.14,.045), (.20,.19,.08), .5+tinta(p, 7, .8, (1, 1, .3))), 16); S.finisci(.75)
        for i in range(N):
            t = i/fps; P.nuova(); M = corpo((-.165-.004*math.sin(t*1.7),0,.10), 0, 74 + 1.2*math.sin(t*1.7), 0, (.33,0,0)); P.corpo(M); asse = lambda z: V(.0,0,z); z0 = M @ V(.33,0,0)
            for k, dz, polo in ((1,.150,(.35,.9,.1)),(2,.045,(-.2,1,.0)),(3,-.085,(-.45,.9,.1))):
                for l, q in LATI: P.zampa(k, l, V(-.006,.020*q,z0.z+dz+.012*q), polo, unit(V(.55,-.35*q,.5 if k < 3 else -.5)), .3)
            guarda = curva(t, [(.4,0),(.52,1),(1.1,1),(1.2,-.7),(1.9,-.7),(2.02,0)]); P.ruota('testa', rot('X', 26*guarda) @ rot('Z', 16*guarda) @ rot('Y', -5*abs(guarda)))
            for k in range(1, 6): P.ruota(f'addome{k}', rot('Y', (.7*math.sin(t*2*math.pi*1.3 - k*.5) + (2.2 if k == 1 else .8))))
            for k in (1, 2):
                for l, q in LATI: P.ala(k, l, -5 - 4*(k == 1) + .8*math.sin(t*1.7+k) + 1.5*max(0, rumore(t*9, k*q))*3, 4, 0, 90)
            P.scrivi(i); via.append(V(-.10,0,.0))
        return P, N, fps, via, {'alto': (150, 24, 1.75), 'fianco': (-90, 4, 1.7), 'vicino': (-40, 14, .8)}[VISTA or 'alto'], None, V(0,0,0)
    dt = 1/fps/8; TG = .235
    def vuole(t):         # accelerazione voluta, in pesi: avanti e in su
        if cosa == 'moto': return 1.6*curva(t, [(.10,0),(.125,1),(.185,1),(.21,0)]) - 1.6*curva(t, [(.235,0),(.26,1),(.32,1),(.345,0)]), .5*curva(t, [(.11,0),(.14,1),(.17,0),(.25,0),(.28,-.9),(.32,0)])
        return 1.3*curva(t, [(.05,0),(.08,1),(.16,1),(.20,.1)]) - 1.5*curva(t, [(TG+.02,0),(TG+.06,1),(TG+.11,1),(TG+.15,0)]), 1.0*curva(t, [(.06,0),(.09,1),(.17,1),(.21,0)]) - 1.1*curva(t, [(TG,0),(TG+.04,1),(TG+.10,1),(TG+.14,0)])
    imb = lambda t: curva(t, [(.37,0),(.43,82)]) if cosa == 'moto' else 0; fase = 0.0; pos, vel = V(0,0,0), V(0,0,0); bec = 0.0; vb = 0.0; stati = []; picco = 0
    for n in range(N*8):
        t = n*dt; ax, az = vuole(t); T = V(ax, 0, 1+az); forte = T.length; incl = math.degrees(math.atan2(ax, 1+az)); A = w.ampio*math.sqrt(forte) ; A = min(A, 48); picco = max(picco, forte)
        voglia = -.42*incl + (14 if cosa == 'presa' and .02 < t < TG else 0); vb += ((voglia-bec)*2600 - 90*vb)*dt; bec += vb*dt; sp = min(1, max(0, forte-1)); fase += 360*w.F*(1+.12*sp)*dt; vel += V(ax, 0, az)*g_*dt; pos += vel*dt
        if n % 8 == 0: b = w.sobbalzo(fase); stati.append((t, pos + V(b[0], 0, b[1])*forte, bec, A, sp, fase, incl, imb(t), vel.length))
    print(f'LIBELLULA {cosa}: spinta massima chiesta {picco:.1f} pesi (le ali ne danno fino a {su_max:.1f}), velocita massima {max(q[8] for q in stati)*w.L:.1f} m/s, sobbalzo per battito {(w.sobb[:,1].max()-w.sobb[:,1].min())*w.L*1000:.2f} mm')
    erbe(26, (-4, max(q[1].x for q in stati)+4), (2.5, 6), -3, 4); pA = None
    RACC = {1: (V(.285,.030,-.088), (.2,.9,-.1)), 2: (V(.215,.032,-.082), (.3,.9,-.1)), 3: (V(.120,.030,-.062), (.3,.9,-.2))}; APER = {1: (V(.522,.090,-.098), (.1,.8,-.5)), 2: (V(.500,.110,-.165), (-.1,.8,-.5)), 3: (V(.420,.120,-.225), (-.3,.7,-.5))}; CHIU = {1: (V(.500,.022,-.085), (.1,.9,-.4)), 2: (V(.485,.022,-.122), (-.2,.9,-.4)), 3: (V(.440,.022,-.145), (-.3,.8,-.5))}
    def busto(q): t, p, be, A, sp, f, inc, im, _ = q; return corpo(p, im, be, 7*math.sin(math.pi*ss(.36, .44, t))*(cosa == 'moto')*2, (.28,0,0))
    if cosa == 'presa': po, pA = preda(); q = min(stati, key=lambda q: abs(q[0]-TG)); arrivo = busto(q) @ V(.485,0,-.080); PV = V(4.2,0,1.0)
    vecchio = 0
    for i, q in enumerate(stati):
        t, p, be, A, sp, f, inc, im, _ = q; P.nuova(); M = busto(q); P.corpo(M); R3 = M.to_3x3(); piano = w.PIANO - .45*inc
        if cosa == 'presa': ap, ch = ss(TG-.075, TG-.025, t), ss(TG-.008, TG+.010, t); su_ = ss(TG+.03, TG+.09, t)
        else: ap = ch = su_ = 0
        for k in (1, 2, 3):
            for l, s_ in LATI:
                z = lambda T_: Vector(T_[k][0]); a = z(RACC)*(1-ap) + z(APER)*ap; a = a + V(.02,.05,-.05)*4*ap*(1-ap); a = a*(1-ch) + (z(CHIU) + (V(.475,0,-.052)-V(.485,0,-.080))*su_)*ch; po_ = Vector(RACC[k][1])*(1-ap) + Vector(APER[k][1])*ap; ve = V(-1,-.1*s_,.05)*(1-ap) + V(.5,.3*s_ - .9*s_*ch,-.45+.2*ch)*ap - Z*1.5*ap*(1-ap); P.zampa(k, l, M @ V(a.x, a.y*s_, a.z), po_, unit(R3 @ ve), .3)
        # la testa resta diritta mentre il corpo beccheggia: e' cosi' che tiene ferma l'immagine
        guarda = 0 if cosa == 'moto' else 14*curva(t, [(.02,0),(.05,1),(TG-.03,1),(TG+.02,-1.6),(9,-1.6)]); im1 = imb(t+.012)-im; P.ruota('testa', rot('Z', max(-25, min(25, im1))) @ rot('Y', be*.8 - guarda))
        if cosa == 'presa' and su_ > .5: P.ruota('bocca', rot('Y', 16 + 14*math.sin(t*170)))
        fr = math.sin(rad(f)); vecchio = vecchio*.86 + be*.14
        for k in range(1, 6): P.ruota(f'addome{k}', rot('Y', (be-vecchio)*.10 + .35*fr*(1 if k < 3 else .5) + (1.2 if k == 1 else .3)))
        for k in (1, 2):
            for l, s_ in LATI: a, pi_, mo = w.angoli(k, f, A, sp); gira = 5*s_*math.sin(math.pi*ss(.36, .44, t))*(cosa == 'moto'); P.ala(k, l, a, pi_ + gira, mo, piano)
        if pA:
            pA.location = arrivo + PV*(t-TG) + V(0,.03*math.sin(t*60),.02*math.sin(t*43)) - V(0,.03*math.sin(TG*60),.02*math.sin(TG*43)) if t < TG else M @ (V(.485,0,-.080)*(1-su_) + V(.482,0,-.056)*su_); pA.rotation_euler = (0, 0, 0) if t < TG else (0, rad(-be), rad(40*ch)); pA.keyframe_insert('location', frame=i); pA.keyframe_insert('rotation_euler', frame=i)
            for l, s_ in LATI: b = pA.pose.bones[f'ala1.{l}']; b.rotation_mode = 'XYZ'; b.rotation_euler = (rad(60*math.sin(t*2*math.pi*170))*s_*(t < TG+.03), 0, 0); b.keyframe_insert('rotation_euler', frame=i)
        P.scrivi(i); via.append(p.copy())
    return P, N, fps, via, {'alto': (-60, 28, 2.6), 'fianco': (-88, 8, 2.3), 'vicino': (-52, 6, 1.25)}[VISTA or ('fianco' if cosa == 'moto' else 'vicino')], None, V(.30,0,0) if (VISTA or cosa) in ('presa', 'vicino') else V(0,0,0)

# ==== ninfa ===========================================================================================================================================
def scena_ninfa(cosa):
    apri('ninfa'); P = Posa(bpy.data.objects['ossa']); H = .088; COP = [(k, l) for k in (1, 2, 3) for l in 'sd']; anca_ = {c: P.testa_[f'anca{c[0]}.{c[1]}'] for c in COP}; riposo = {c: anca_[c] + (P.coda[f'tarso{c[0]}.{c[1]}']-anca_[c])*({1:.88,2:.84,3:.80}[c[0]]) for c in COP}; via = []; fps, N = {'riposo': (24, 72), 'moto': (48, 150), 'presa': (480, 190)}[cosa]
    cielo((.30,.38,.30), (.08,.11,.08)); r = random.Random(4); xs, ys = np.arange(-2.5, 5, .06), np.arange(-2.5, 2.5, .06); X_, Y_ = np.meshgrid(xs, ys, indexing='ij'); alt = np.vectorize(lambda x, y: .030*noise.noise(V(x*1.3, y*1.3, 0)) + .012*noise.noise(V(x*6, y*6, 3)))
    def suolo(x, y): return .030*noise.noise(V(x*1.3, y*1.3, 0)) + .012*noise.noise(V(x*6, y*6, 3))
    f = Insetto('fondo', 6); f.osso('petto', V(0,0,0), V(0,0,1)); n, m = X_.shape; vv = [V(x, y, suolo(x, y)) for x in xs for y in ys]; col = [mix(mix((.13,.105,.060), (.060,.055,.030), .5+tinta(p, 2.2, .9)), (.24,.20,.12), max(0, tinta(p, 11, .8))) for p in vv]; f.metti(vv, [(i*m+j, (i+1)*m+j, (i+1)*m+j+1, i*m+j+1) for i in range(n-1) for j in range(m-1)], col, 'petto')
    for _ in range(90):
        a, b = r.uniform(-2.2, 4.6), r.uniform(-2.2, 2.2); k = r.uniform(.03, .13)
        if abs(b) < .62: continue
        c = mix((.16,.14,.10), (.30,.26,.19), r.random()); f.palla('petto', V(a, b, suolo(a, b)+k*.12), (k*r.uniform(.8, 1.5), k, k*.55), lambda p, u, w, c=c: tuple(z*(1+tinta(p, 14, .5)) for z in c), giro=Matrix.Rotation(r.uniform(0, 3), 3, 'Z'), n=16, m=10)
    for _ in range(14): a, b = r.uniform(-2, 4.4), r.choice((-1, 1))*r.uniform(.9, 2.2); f.stelo('petto', [V(a, b, 0), V(a+r.uniform(-.2, .2), b, .5), V(a+r.uniform(-.5, .5), b+.1, 1.2)], (.018, .014, .003), lambda p, u, w: mix((.05,.10,.025), (.10,.16,.04), u), 8, .5)
    f.finisci(.9)
    # ---- passo a due terne: tre zampe reggono, tre vanno avanti; chi regge sta inchiodata al fondo
    PERIODO, REGGE, PASSO = .80, .62, .15; vel = PASSO/(PERIODO*REGGE); CAMMINA = 2.05
    terna = {c: 0 if (c[0]+(c[1] == 's')) % 2 else .5 for c in COP}
    def avanti(t):       # quanta strada: parte e si ferma piano; poi il getto d'acqua dalla coda
        if cosa != 'moto': return 0
        return vel*(t if t < CAMMINA else CAMMINA)
    def getto(t):        # spinta .14 s, poi l'acqua frena: v' = a - k v^2 - c v
        x = v = 0; T = CAMMINA+.10; q = T
        while q < t: v += ((90 if q < T+.12 else 0) - .8*v*v - 1.6*v)*.002; x += v*.002; q += .002
        return x, v
    tiro = {c: None for c in COP}; TG = .215; scorre = 0; ancora = {}; pA = None; vecchia = None
    # lo scatto della maschera: 25 millesimi, spinta dall'acqua che l'addome comprime
    def maschera(t):
        k = curva(t, [(TG-.028,0),(TG,1),(TG+.030,1),(TG+.115,0)]) if cosa == 'presa' else 0; un = curva(t, [(TG-.030,0),(TG-.012,1),(TG-.002,1),(TG+.006,.25),(9,.25)]) if cosa == 'presa' else 0; return k, un
    def metti_maschera(k, un):
        """A riposo e' piegata in tre sotto la testa; aperta e' una leva diritta, un poco verso il basso."""
        P.ruota('maschera1', rot('Y', -160*k)); P.ruota('maschera2', rot('Y', 170*k))
        for l, q in LATI: P.ruota(f'uncino.{l}', rot('Z', 62*un*q))
    if cosa == 'presa': po, pA = preda('girino')
    for i in range(N):
        t = i/fps; P.nuova(); g, vg = getto(t) if cosa == 'moto' else (0, 0); nuota = ss(CAMMINA+.06, CAMMINA+.16, t) if cosa == 'moto' else 0; s_ = avanti(t); k, un = maschera(t); respira = math.sin(t*2*math.pi*(.9 if cosa != 'presa' else 1.4))
        carica = curva(t, [(.03,0),(.13,1),(TG-.028,1),(TG,-.6),(TG+.06,0)]) if cosa == 'presa' else 0
        alzata = curva(t, [(TG-.075,0),(TG-.028,1),(TG+.05,1),(TG+.17,0)]) if cosa == 'presa' else 0        # si alza davanti: la maschera si apre passando da sotto
        x = s_ + g - .055*carica*(1 if carica > 0 else 1.1); z = H + .004*respira + (.006*math.cos(2*math.pi*2*t/PERIODO) if cosa == 'moto' and t < CAMMINA else 0) - .014*max(0, carica) + .040*alzata + .42*ss(CAMMINA+.08, CAMMINA+.9, t)*(cosa == 'moto')
        M = corpo((x+.15,0,z), 2.2*math.sin(2*math.pi*t/PERIODO)*(cosa == 'moto' and t < CAMMINA), 1.0*respira*.6 + 5*max(0, carica) + 13*alzata + 11*curva(t, [(CAMMINA+.08,0),(CAMMINA+.25,1),(CAMMINA+1,.3)])*(cosa == 'moto'), 0, (.15,0,H)); P.corpo(M)
        for c in COP:
            r0 = riposo[c]; q = 1 if c[1] == 's' else -1
            if cosa == 'moto':
                f_ = min(t, CAMMINA)/PERIODO + terna[c]; ciclo = math.floor(f_); u = f_-ciclo; giu = lambda n_: vel*(n_-terna[c])*PERIODO + r0.x + PASSO*.5; t_g = max(giu(ciclo), r0.x if ciclo <= terna[c] else -9)
                if ciclo < 1 and terna[c] == 0: t_g = r0.x
                if ciclo < 1 and terna[c] == .5: t_g = r0.x
                pr_ = giu(ciclo+1); a = ss(REGGE, 1, u); xx = t_g + (pr_-t_g)*a; me = V(xx, r0.y, suolo(xx, r0.y)*1.0 + .075*math.sin(math.pi*a)); verso = None
                if nuota > 0: li = M @ V({1:.05,2:-.10,3:-.22}[c[0]], (.085 if c[0] < 3 else .10)*q, .045+.01*c[0]); me = me.lerp(li, nuota); v_ = me - P.dove(f'anca{c[0]}.{c[1]}'); v_.z = 0; verso = unit(unit(unit(v_)-Z*.3).lerp(M.to_3x3() @ V(-1,.05*q,0), nuota) - Z*3*nuota*(1-nuota)) if nuota > 0 else None
                elif u < REGGE or t >= CAMMINA:
                    if u < REGGE and c in ancora and ancora[c][0] == ciclo: scorre = max(scorre, (me-ancora[c][1]).length)
                    if u < REGGE: ancora[c] = (ciclo, me.copy())
            else: me = V(r0.x, r0.y, suolo(r0.x, r0.y)); verso = None
            if verso is None: v_ = me - P.dove(f'anca{c[0]}.{c[1]}'); v_.z = 0; verso = unit(unit(v_) - Z*.30)
            P.zampa(*c, me, (0,.25+.9*nuota,1-.85*nuota), verso, .35)
        P.ruota('testa', rot('Y', 8*alzata) @ rot('Z', (10*curva(t, [(.7,0),(1.0,1),(1.8,1),(2.1,-.4)]) if cosa == 'riposo' else 0)) @ rot('Y', -4*max(0, carica)))
        for j in range(1, 4): P.ruota(f'addome{j}', rot('Y', -.9*respira - (2.5*carica if j == 1 else 0)) @ rot('Z', (1.6*math.sin(2*math.pi*t/PERIODO - j*.7) if cosa == 'moto' and t < CAMMINA else 0)))
        for l, q in LATI: P.ruota(f'antenna1.{l}', rot('Z', 14*rumore(t*2.5, q)*q) @ rot('Y', 10*rumore(t*2, q+3)))
        metti_maschera(k, un); P.scrivi(i); via.append(V(x, 0, z*.6))
        if pA:
            presa_ = P.dove('maschera2', (P.coda['uncino.s']+P.coda['uncino.d'])/2)
            if vecchia is None: vecchia = 0
            stati = (t, presa_)
            pA['p'] = 0; via[-1] = V(x+.12, 0, z*.6); bersagli.append(stati)
    if pA:
        tocco = min(bersagli, key=lambda b: abs(b[0]-TG))[1]
        for i, (t, pr_) in enumerate(bersagli):
            deriva = V(-.30,-.22,.05); pA.location = (tocco + V(.045,0,0) + deriva*(t-TG)) if t < TG else pr_ + V(.045,0,0); pA.rotation_euler = (0, 0, rad(215) + (rad(9*math.sin(t*70)) if t < TG else rad(14*math.sin(t*95))*max(0, 1-(t-TG)*4)))
            for nome, fa in (('coda1', 0), ('coda2', 1.1)): b = pA.pose.bones[nome]; b.rotation_mode = 'XYZ'; am = 14 if t < TG else 34*max(.15, 1-(t-TG)*4); b.rotation_euler = (0, 0, rad(am*math.sin(t*(70 if t < TG else 130) - fa))); b.keyframe_insert('rotation_euler', frame=i)
            pA.keyframe_insert('location', frame=i); pA.keyframe_insert('rotation_euler', frame=i)
        a = [(b[1]-bersagli[0][1]).length for b in bersagli]; vm = max((bersagli[i+1][1]-bersagli[i][1]).length*fps for i in range(N-1)); print(f'NINFA maschera: si allunga di {max(a):.2f} corpi, punta a {vm:.0f} corpi/s ({vm*.04:.1f} m/s)')
    if cosa == 'moto': print(f'NINFA passo: {vel:.2f} corpi/s, piede che scivola al piu {scorre:.5f} corpi; getto fino a {max(getto(CAMMINA+.02*j)[1] for j in range(60)):.1f} corpi/s')
    return P, N, fps, via, {'alto': (-70, 48, 2.0), 'fianco': (-88, 14, 1.9), 'vicino': (-55, 20, 1.05)}[VISTA or ('vicino' if cosa == 'presa' else 'alto')], None, V(.36,0,.02) if cosa == 'presa' else V(0,0,0)
bersagli = []

# ==== regia ===========================================================================================================================================
def apri(chi): bpy.ops.wm.open_mainfile(filepath=f'{CART}/{chi}.blend'); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type in ('LIGHT', 'CAMERA')]
def gira(CHI, COSA, video):
    P, N, fps, via, (giro, alza, largo), prima, av = {'gerride': scena_gerride, 'libellula': scena_libellula, 'ninfa': scena_ninfa}[CHI](COSA); s = bpy.context.scene; s.frame_start, s.frame_end = 0, N-1
    print(f'CONTROLLI {CHI} {COSA}: zampa oltre la sua lunghezza {max(0, P.tirato):.4f} ({P.chi_t}); osso piu svelto {P.giro_max:.0f} gradi in un quadro ({P.chi})'); nome = f'{CHI}-{COSA}' + (f'-{VISTA}' if VISTA else ''); bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{nome}.blend', copy=True)
    if not video: return
    px = (800, 450); s.render.engine = 'BLENDER_EEVEE'; s.render.resolution_x, s.render.resolution_y = px; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92; s.eevee.taa_render_samples = 12
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam; cam.data.lens = 70; dist = largo*70/36; d = Vector((math.cos(rad(alza))*math.cos(rad(giro)), math.cos(rad(alza))*math.sin(rad(giro)), math.sin(rad(alza)))); q = f'{CART}/quadri/{nome}'; os.makedirs(q, exist_ok=True); [os.remove(f'{q}/{f}') for f in os.listdir(q)]
    a = np.array([tuple(v) for v in via]); k = max(3, N//(16 if CHI == 'gerride' else 6))|1; b = np.pad(a, ((k//2, k//2), (0, 0)), 'edge'); liscia = np.stack([np.convolve(b[:,j], np.ones(k)/k, 'valid') for j in range(3)], 1)
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    for i in range(N):
        s.frame_set(i); prima and prima(i); cam.location = Vector(liscia[i]) + av + d*dist; s.render.filepath = f'{q}/{i:04d}.jpg'; bpy.ops.render.render(write_still=True)
    ff = lambda *z: subprocess.run(['ffmpeg', '-v', 'error', '-y', *z], stdin=subprocess.DEVNULL, check=True); ff('-framerate', '24', '-i', f'{q}/%04d.jpg', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', f'{CART}/{nome}.mp4')
    ff('-framerate', '24', '-i', f'{q}/%04d.jpg', '-vf', f"select='not(mod(n,{max(1, N//12)}))',scale=480:-1,tile=4x3", '-frames:v', '1', '-q:v', '3', f'{CART}/{nome}.jpg')

if __name__ == '__main__':
    CART, CHI, COSA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]; VISTA = next((z for z in ALTRO if z != 'video'), None); gira(CHI, COSA, 'video' in ALTRO)
