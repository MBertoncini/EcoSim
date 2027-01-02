"""Il ferro di cavallo maggiore (Rhinolophus ferrumequinum): una mano grande come l'animale intero, con la pelle tesa fra le dita, e sul muso una foglia di pelle per mirare i gridi.
Misure vere: avambraccio 57 mm, testa e corpo 66, apertura 350, orecchio 23, tibia 24, coda 38; dita: metacarpi 39-42-43, prime falangi 20-11-13, seconde 30-20-14.
Ala aperta dal preparato «Rhinolophus hipposideros Goteborgs 8070» (stesse proporzioni, piu' piccolo), muso da «Rhinolophus ferrumequinum Slovakia», riposo da «Greater Horseshoe bat (2321181688)»: vedi giri/FONTI-piccoli.md.
Qui z=0 e' l'asse del corpo: l'origine sta sul bacino, x verso il muso. Le membrane non hanno ossa loro: ogni punto e' tirato dalle ossa che ne tengono l'orlo, in proporzione (equazione del calore sul telo)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piccoli import *

V = lambda *a: Vector(a).normalized()
P = dict(schiena=[(0,0), (13,1), (26,2.2), (40,3.2), (47,5)], naso=(69,.5), coda=[(-7,-1), (-20,-2), (-33,-3), (-45,-4)],
         davanti=[(30,5,4), (34,8,3), (30,10,0), (34,10,-4), (36,10,-5), (38,10,-5)], dietro=[(2,5,0), (4,8,-4), (0,8,-8), (3,8,-9), (5,8,-9)], chiude=(60, 46))   # le zampe di `Bestia` qui non servono: si buttano
SPALLA, ANCA = Vector((37, 9, 4)), Vector((0, 5.5, -.5))
LUNGHE = dict(omero=33, radio=57, pollice=5.5, d2=34, m3=39, f3a=20, f3b=30, m4=42, f4a=11, f4b=20, m5=43, f5a=13, f5b=14, femore=23, tibia=24, piede=5.5, ditap=4.5)
PADRE = dict(omero='torace', radio='omero', pollice='radio', d2='radio', m3='radio', f3a='m3', f3b='f3a', m4='radio', f4a='m4', f4b='f4a', m5='radio', f5a='m5', f5b='f5a', femore='bacino', tibia='femore', piede='tibia', ditap='piede')
ALA_ = [n for n in LUNGHE if n not in ('femore', 'tibia', 'piede', 'ditap')]
# tre modi di tenere l'ala, a sinistra: verso di ogni osso e da che parte guarda il dorso della mano
APERTA = dict(omero=(-.36,.93,0), radio=(.60,.80,0), pollice=(.9,.35,.25), d2=(.16,.987,0), m3=(.06,.998,0), f3a=(-.16,.987,0), f3b=(-.50,.866,0), m4=(-.47,.883,0), f4a=(-.62,.785,0), f4b=(-.78,.626,0), m5=(-.945,.327,0), f5a=(-.97,.243,0), f5b=(-.985,.17,0),
              femore=(-.42,.90,-.10), tibia=(-.985,.17,-.05), piede=(-.93,.30,-.2), ditap=(-.9,.3,-.3))
RACCOLTA = dict(omero=(-.80,.60,0), radio=(.86,.51,0), pollice=(.9,.2,.3), d2=(-.45,.89,0), m3=(-.55,.835,0), f3a=(-.72,.694,0), f3b=(-.90,.436,0), m4=(-.84,.54,0), f4a=(-.90,.436,0), f4b=(-.96,.28,0), m5=(-.99,.14,0), f5a=(-1,.05,0), f5b=(-1,0,0),
                femore=(-.55,.83,-.1), tibia=(-.99,.10,-.05), piede=(-.93,.30,-.2), ditap=(-.9,.3,-.3))
AVVOLTA = dict(omero=(-27,-7.4,-19), radio=(56,4.6,-3), pollice=(.5,.1,-.86), d2=(-33,13,3), m3=(-36,16,12), f3a=(-17,0,10), f3b=(-26,-12,3), m4=(-39,16,7), f4a=(-11,1,3), f4b=(-19,-3,5), m5=(-41,12,3), f5a=(-13,1.5,2), f5b=(-14,-1.5,3),
               femore=(-.95,.03,-.25), tibia=(-.99,-.02,.08), piede=(-.95,-.02,-.3), ditap=(-.70,0,-.71))
NORMA_AVV = dict(omero=(0,.6,-.8), radio=(0,.3,-.95), pollice=(1,0,0), d2=(0,.6,-.8), m3=(.2,.85,-.5), f3a=(0,.98,.2), f3b=(0,.85,.5), m4=(.2,.85,-.5), f4a=(0,.95,-.3), f4b=(0,.98,0), m5=(.2,.7,-.7), f5a=(0,.85,-.5), f5b=(0,.9,-.4), femore=(0,.1,1), tibia=(0,.1,1), piede=(-.3,0,1), ditap=(-.7,0,.7))
def quat(d, n):
    """L'orientamento di un osso: y lungo, z dal lato del dorso."""
    d = Vector(d).normalized(); n = Vector(n); n = (n - d*n.dot(d)).normalized(); x = d.cross(n); return Matrix((x, d, n)).transposed().to_quaternion()
MODI = {n: [quat(APERTA[n], (0,0,1)), quat(RACCOLTA[n], (0,0,1)), quat(AVVOLTA[n], NORMA_AVV[n])] for n in LUNGHE}
ALA0 = dict(alza=0, porta=0, torci=0, piega=0, avvolgi=0, mano=0, arco=0)
GAMBA0 = dict(alza=0, apri=0, avvolgi=0, dita=0)
SPECCHIO = Matrix(((1,0,0),(0,-1,0),(0,0,1)))

class Pipistrello(Bestia):
    """`posa` in piu': `ala` (o `ala_s`, `ala_d`) con alza, porta (avanti), torci (bordo davanti in basso), piega 0..1, avvolgi 0..1, mano (quanto la mano resta indietro), arco (dita curve in giu'); `gamba` con alza, apri, avvolgi, dita; `gonfia` -1..1."""
    def posa(s, p):
        p = dict(p); mondo = p.pop('mondo', None); G = Bestia.posa(s, p); k = s.k; R0 = getattr(s, 'R', None)
        for z, _ in LATI:
            for n in ('scapola',)+DAVANTI+DIETRO: G.pop(f'{n}.{z}', None)
        I = Matrix.Identity(4); Mt, Mb = ((G[n] @ R0[n].inverted() if R0 else I) for n in ('torace', 'bacino'))
        for z, q in LATI:
            a = {**ALA0, **p.get('ala', {}), **p.get(f'ala_{z}', {})}; g = {**GAMBA0, **p.get('gamba', {}), **p.get(f'gamba_{z}', {})}; fine = {}
            F = Matrix.Rotation(rad(a['alza']), 3, 'X') @ Matrix.Rotation(rad(-a['porta']), 3, 'Z') @ Matrix.Rotation(rad(a['torci']), 3, 'Y')
            Fm = F @ Matrix.Rotation(rad(-a['mano']), 3, 'X'); L = Matrix.Rotation(rad(g['alza']), 3, 'Y') @ Matrix.Rotation(rad(-g['apri']), 3, 'Z')
            for n, l in LUNGHE.items():
                A, B, C = MODI[n]; ala = n in ALA_; v = a['avvolgi'] if ala else g['avvolgi']; r = A.slerp(B, max(0, min(1, a['piega']))) if ala else A
                r = r.to_matrix()
                if ala: r = (Fm if n not in ('omero', 'radio') else F) @ r
                else: r = L @ r
                if v > 0: r = r.to_quaternion().slerp(C if r.to_quaternion().dot(C) >= 0 else -C, v).to_matrix()
                if ala and n[0] == 'f' and a['arco']: r = r @ Matrix.Rotation(rad(-a['arco']*(1 if n[-1] == 'a' else 1.7)), 3, 'X')
                if n in ('piede', 'ditap') and g['dita']: r = r @ Matrix.Rotation(rad(-g['dita']*(1 if n == 'ditap' else .4)), 3, 'X')
                o = SPALLA if n == 'omero' else ANCA if n == 'femore' else fine[PADRE[n]]; fine[n] = o + (r @ Y)*l
                d, su = r @ Y, r @ Z; sp = lambda w: Vector((w.x, w.y*q, w.z)); M = Mt if ala else Mb; m3 = M.to_3x3()
                G[f'{n}.{z}'] = telaio(M @ (sp(o)*k), m3 @ sp(d), m3 @ sp(su)); s.padri[f'{n}.{z}'] = PADRE[n] + ('' if PADRE[n] in SPINA else f'.{z}'); s.lunghe[f'{n}.{z}'] = l*k
        if mondo is not None: G = {n: mondo @ g for n, g in G.items()}
        return G
    def metti(s, p, fot=None):
        G = Bestia.metti(s, p, fot)
        for o in getattr(s, 'teli', []):
            kb = o.data.shape_keys.key_blocks
            for n, v in (('gonfia', p.get('gonfia', 0)), ('avvolto', ss(.45, 1, {**ALA0, **p.get('ala', {})}['avvolgi']))):
                kb[n].value = v
                if fot is not None: kb[n].keyframe_insert('value', frame=fot)
        return G

def nuovo():
    b = Pipistrello('pipistrello', dict(P), .006)
    b.P.update(orecchio=(tuple(b.capo(4.5, 6.4, 6.4)), tuple(b.capo(5.5, 27, 15.5))), occhio=tuple(b.capo(15.6, 1.9, 4.7)), guarda=(.50, .85, .15), cardine=tuple(b.capo(8, -4.2)), mento=tuple(b.capo(18.5, -5.2))); b.R = None; b.R = b.posa({}); return b

# ---------------------------------------------------------------- i teli
def linea(tratti, n):
    """Punti e pesi lungo una spezzata: [(punto, osso del tratto che comincia qui)..., (ultimo, None)], a passo uguale."""
    p = [np.array(t[0], float) for t in tratti]; l = np.cumsum([0]+[np.linalg.norm(b-a) for a, b in zip(p, p[1:])]); out, w = [], []
    for i in range(n):
        x = l[-1]*i/(n-1); j = min(int(np.searchsorted(l, x, 'right'))-1, len(p)-2); out.append(p[j] + (p[j+1]-p[j])*((x-l[j])/max(1e-9, l[j+1]-l[j]))); w.append({tratti[j][1]: 1.0})
    return out, w
def orlo(a, b, wa, wb, n, rientra):
    """Un bordo libero, teso fra due punti e scavato di `rientra` (vettore in mm)."""
    a, b = np.array(a, float), np.array(b, float); u = [i/(n-1) for i in range(n)]; mescola = lambda t: {k: wa.get(k, 0)*(1-t) + wb.get(k, 0)*t for k in {**wa, **wb}}
    return [a + (b-a)*t + np.array(rientra)*(4*t*(1-t)) for t in u], [mescola(t) for t in u]
def calore(A, giri=900):
    """Riempie l'interno di una griglia coi bordi fissi: ogni punto diventa la media dei vicini."""
    for _ in range(giri): A[1:-1, 1:-1] = .25*(A[:-2, 1:-1] + A[2:, 1:-1] + A[1:-1, :-2] + A[1:-1, 2:])
    return A
def telo(b, nome, davanti, dietro, sx, dx, gonfio, tinta, mat, libero='dietro'):
    """Quattro orli -> una membrana. Righe da davanti a dietro, colonne da sinistra a destra."""
    nomi = list(b.R); nv, nu = len(sx[0]), len(davanti[0]); Q = np.zeros((nv, nu, 3)); W = np.zeros((nv, nu, len(nomi)))
    D, E, S, T = (np.array(c[0]) for c in (davanti, dietro, sx, dx)); v = np.linspace(0, 1, nv)[:, None, None]; u = np.linspace(0, 1, nu)[None, :, None]
    Q = (1-v)*D[None] + v*E[None] + (1-u)*S[:, None] + u*T[:, None] - ((1-u)*(1-v)*D[0] + u*(1-v)*D[-1] + (1-u)*v*E[0] + u*v*E[-1])
    for (pu, pe), ix in ((sx, lambda i: (i, 0)), (dx, lambda i: (i, nu-1)), (davanti, lambda i: (0, i)), (dietro, lambda i: (nv-1, i))):
        for i, d in enumerate(pe):
            W[ix(i)] = 0
            for n, x in d.items(): W[ix(i)][nomi.index(n)] = x
    W[1:-1, 1:-1] = W[0].mean(0); calore(W); W /= W.sum(2, keepdims=True)
    # quanto si gonfia col vento: nullo sugli orli tenuti dalle ossa
    h = np.zeros((nv, nu))
    for _ in range(700): h[1:-1, 1:-1] = .25*(h[:-2, 1:-1] + h[2:, 1:-1] + h[1:-1, :-2] + h[1:-1, 2:]) + 1/(nu*nv)
    h = h/h.max()*gonfio
    k = b.k; co = (Q*k).reshape(-1, 3); ix = np.arange(nu*nv).reshape(nv, nu); quad = np.stack([ix[:-1, :-1], ix[:-1, 1:], ix[1:, 1:], ix[1:, :-1]], -1).reshape(-1, 4)
    c = np.array([tinta(Q[i, j], i/(nv-1), j/(nu-1)) for i in range(nv) for j in range(nu)]); o = maglia_np(nome, co, quad, np.zeros((0, 3), int), c, mat); Wf = W.reshape(-1, len(nomi)).astype(np.float32)
    for j, n in enumerate(nomi):
        col = np.round(Wf[:, j], 2)
        if col.max() < .01: continue
        g = o.vertex_groups.new(name=n)
        for x in np.unique(col[col > 0]): g.add(np.where(col == x)[0].tolist(), float(x), 'REPLACE')
    o.modifiers.new('ossa', 'ARMATURE').object = b.A; o.parent = b.A; o.shape_key_add(name='Basis')
    g = o.shape_key_add(name='gonfia'); g.slider_min = -1; q = co.copy(); q[:, 2] += h.ravel()*k; g.data.foreach_set('co', q.astype(np.float32).ravel())
    a = o.shape_key_add(name='avvolto'); a.data.foreach_set('co', avvolto(b, co, np.round(Wf, 2), nv, nu, libero, nome.startswith('plagio')).astype(np.float32).ravel()); b.teli.append(o); return o
LARGO = ((-10,7,7), (0,11,10), (12,13.5,12.5), (26,15,14), (40,14.5,13.5), (52,13,12.5), (62,9.5,10), (72,4,5))   # quanto occupa il corpo col pelo: x, di lato, in alto
def fuori(p, k, agio=1):
    """Spinge i punti fuori dal corpo; `agio` lascia posto anche ai peli piu' lunghi."""
    x = p[..., 0]/k; L = np.interp(x, [r[0] for r in LARGO], [r[1] for r in LARGO], left=.1, right=.1)*k*agio; H = np.interp(x, [r[0] for r in LARGO], [r[2] for r in LARGO], left=.1, right=.1)*k*agio; z0 = 1.5*k
    e = np.sqrt((p[..., 1]/L)**2 + ((p[..., 2]-z0)/H)**2); s = np.where(e < 1, 1/np.maximum(e, .15), 1); q = p.copy(); q[..., 1] *= s; q[..., 2] = z0 + (q[..., 2]-z0)*s; return q
def avvolto(b, co, W, nv, nu, libero, piega=False):
    """Dove deve stare il telo in partenza perche', messe le ossa nel riposo, cada intorno al corpo senza attraversarlo."""
    G = b.posa(dict(ala=dict(avvolgi=1), gamba=dict(avvolgi=1))); M = np.array([np.array(G[n] @ b.R[n].inverted()) for n in b.R]); T = np.einsum('vn,nij->vij', W/W.sum(1, keepdims=True), M)
    p = (np.einsum('vij,vj->vi', T, np.column_stack([co, np.ones(len(co))]))[:, :3]).reshape(nv, nu, 3)
    # l'orlo che nessun osso tiene si tira dritto fra i suoi due capi, e passa fuori dal corpo
    tira = lambda a, z, n: fuori(a[None] + (z-a)[None]*np.linspace(0, 1, n)[:, None], b.k)
    if libero == 'dietro': p[-1, 1:-1] = tira(p[-1, 0], p[-1, -1], nu)[1:-1]
    elif libero == 'davanti': p[0, 1:-1] = tira(p[0, 0], p[0, -1], nu)[1:-1]
    else: p[1:-1, -1] = tira(p[0, -1], p[-1, -1], nv)[1:-1]
    u, v = np.linspace(0, 1, nu)[None, :, None], np.linspace(0, 1, nv)[:, None, None]; Q = (1-v)*p[:1] + v*p[-1:] + (1-u)*p[:, :1] + u*p[:, -1:] - ((1-u)*(1-v)*p[0, 0] + u*(1-v)*p[0, -1] + (1-u)*v*p[-1, 0] + u*v*p[-1, -1]); p[1:-1, 1:-1] = Q[1:-1, 1:-1]; fisso = p.copy()
    # fra gomito e caviglia la membrana fa una piega davanti al ventre, e da li' torna al fianco: nelle foto e' la V scura che lo chiude
    if piega:
        jg = round(LUNGHE['omero']/(LUNGHE['omero']+LUNGHE['radio'])*(nu-1)); va = np.linspace(0, 1, nv)[1:-1]; ii = np.arange(1, nv-1); jj = np.maximum(1, np.round(jg*(1-va)).astype(int)); V_ = fuori(p[0, jg][None] + (p[-1, 0]-p[0, jg])[None]*va[:, None], b.k, 1.16)
    for g in range(260):
        if piega: p[ii, jj] = V_; p[ii, np.minimum(jj+1, nu-2)] = V_
        p[1:-1, 1:-1] = .25*(p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:])
        if g % 4 == 3: p[1:, :] = fuori(p[1:, :], b.k, 1.13 if piega else 1)
    p[0], p[:, 0], p[:, -1] = fisso[0], fisso[:, 0], fisso[:, -1]; p = p.reshape(-1, 3); A = T[:, :3, :3]; d = p - np.einsum('vij,vj->vi', T, np.column_stack([co, np.ones(len(co))]))[:, :3]
    At = A.transpose(0, 2, 1); return co + np.linalg.solve(At @ A + np.eye(3)*.004, (At @ d[..., None]))[..., 0]

DORSO, VENTRE, MUSO = (.168,.100,.060), (.40,.33,.255), (.26,.175,.115)
def tinte(b, p):
    t, u, l = b.nel_capo(p*b.k); f = rum(p, .25)*.6 + rum(p, .7)*.4; c = mix(VENTRE, DORSO, ss(-4, 5, p.z + f*3.5)); e = ss(-1, 8, t); m = mix(mix(VENTRE, DORSO, ss(-3, 5, u + f*2)), MUSO, ss(5, 14, t)); return mix(c, m, e)
def membrana():
    """Sottile come carta velina: in controluce passa un po' di luce."""
    m = bpy.data.materials.new('membrana'); m.use_nodes = True; n = m.node_tree; e = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); out = next(x for x in n.nodes if x.type == 'OUTPUT_MATERIAL'); a = n.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; e.inputs['Roughness'].default_value = .62
    tr = n.nodes.new('ShaderNodeBsdfTranslucent'); mx = n.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .30; g = n.nodes.new('ShaderNodeMix'); g.data_type = 'RGBA'; g.inputs[0].default_value = .5; col = [i for i in g.inputs if i.type == 'RGBA']; col[1].default_value = (.35,.13,.08,1)
    n.links.new(a.outputs['Color'], col[0]); n.links.new(a.outputs['Color'], e.inputs['Base Color']); n.links.new([o for o in g.outputs if o.type == 'RGBA'][0], tr.inputs['Color']); n.links.new(e.outputs[0], mx.inputs[1]); n.links.new(tr.outputs[0], mx.inputs[2]); n.links.new(mx.outputs[0], out.inputs['Surface']); return m

def ali(b, mat):
    """Cinque teli per lato: davanti al braccio, fra le dita, dal mignolo al fianco, fra gamba e coda."""
    k = b.k; b.teli = []; C = [Vector(c)/k for c in b.c0]
    for z, q in LATI:
        o = lambda n: f'{n}.{z}'; I = lambda n: b.R[o(n)].translation/k; F = lambda n: I(n) + (b.R[o(n)].to_3x3() @ Y)*LUNGHE[n]; y = lambda *v: np.array((v[0], v[1]*q, v[2]))
        def pelle(pu, v, u):
            r = rum(pu, .9)*.5 + rum(pu, 2.6)*.3; vene = max(0, 1-abs(rum(pu*1.0, .16))*16)*.55 + max(0, 1-abs(rum(pu+40, .33))*14)*.3; punti = .22*(math.sin(pu[0]*1.5 + pu[1]*.5) > .55 and math.sin(pu[1]*1.9) > .1); return mix(tuple(x*(1+.25*r+punti) for x in (.060,.042,.037)), (.125,.060,.050), min(1, vene))
        t3, t4, t5 = F('f3b'), F('f4b'), F('f5b'); cav = F('tibia'); d3 = [(I('m3'), o('m3')), (I('f3a'), o('f3a')), (I('f3b'), o('f3b')), (t3, None)]; d4 = [(I('m4'), o('m4')), (I('f4a'), o('f4a')), (I('f4b'), o('f4b')), (t4, None)]; d5 = [(I('m5'), o('m5')), (I('f5a'), o('f5a')), (I('f5b'), o('f5b')), (t5, None)]
        polso = I('m3'); punto = lambda n: ([np.array(polso, float)]*n, [{o('radio'): 1.0}]*n); br = [(I('omero'), o('omero')), (I('radio'), o('radio')), (polso, None)]; n = 40
        spalla = y(45, 7, 5)
        telo(b, f'propatagio.{z}', orlo(spalla, polso, {'torace': 1}, {o('radio'): 1}, n, y(-5, -4, 0)), linea(br, n), orlo(spalla, I('omero'), {'torace': 1}, {'torace': .5, o('omero'): .5}, 14, (0, 0, 0)), punto(14), 2.5, pelle, mat, 'davanti')
        d2 = [(I('d2'), o('d2')), (F('d2'), o('m3')), (F('m3'), None)]; telo(b, f'dita23.{z}', linea(d2, n), linea(d3[:1]+[(F('m3'), None)], n), punto(6), ([np.array(F('m3'), float)]*6, [{o('m3'): 1.0}]*6), .6, pelle, mat, 'dx')
        telo(b, f'dita34.{z}', linea(d3, 54), linea(d4, 54), punto(34), orlo(t3, t4, {o('f3b'): 1}, {o('f4b'): 1}, 34, y(4, -5, 0)), 4, pelle, mat, 'dx')
        telo(b, f'dita45.{z}', linea(d4, 54), linea(d5, 54), punto(40), orlo(t4, t5, {o('f4b'): 1}, {o('f5b'): 1}, 40, y(7, -3, 0)), 6, pelle, mat, 'dx')
        fianco = [(I('omero'), 'torace'), (y(24, 9.5, 2), 'lombi'), (y(10, 8.5, .5), 'bacino'), (I('femore') + Vector((0, 1.5*q, 0)), o('femore')), (I('tibia'), o('tibia')), (cav, None)]
        telo(b, f'plagiopatagio.{z}', linea(br, 70), orlo(cav, t5, {o('tibia'): 1}, {o('f5b'): 1}, 70, y(9, 0, 0)), linea(fianco, 60), linea(d5, 60), 9, pelle, mat)
        coda = [(Vector((-5, 0, -1)), 'bacino'), (C[0], 'coda1'), (C[1], 'coda2'), (C[2], 'coda3'), (C[3], None)]; gamba = [(I('femore'), o('femore')), (I('tibia'), o('tibia')), (cav, None)]
        telo(b, f'uropatagio.{z}', orlo((-5, 0, -1), I('femore'), {'bacino': 1}, {'bacino': 1}, 30, (0, 0, 0)), orlo(C[3], cav, {'coda3': 1}, {o('tibia'): 1}, 30, y(7, 0, 0)), linea(coda, 36), linea(gamba, 36), 3, pelle, mat)

def costruisci():
    vuota(); b = nuovo(); k = b.k; pz = []
    pz.append(b.tronco([(-9,1.5,-4,2.5), (-6,4.5,-6,5), (0,7,-7.5,7.4), (10,9.2,-9.2,9.6), (22,11,-10.4,11), (32,12,-10,11.2), (40,11.8,-8,9.8), (48,11.6,-5,8.4), (54,11,-3,6)]))
    pz.append(b.testa([(-6,5,7,6), (-1,7,7.4,7.4), (4,8.3,6.6,8.0), (9,7.9,5.6,7.3), (13,6.1,5.2,6.0), (17,4.3,5.2,5.6), (20,3.2,5.0,5.0), (21.8,2.3,4.2,3.9), (22.6,1.0,2.4,2.0)]))
    for q in (1, -1): pz += [b.pal((34, 8*q, 3.5), (6.5,4.5,5.5), .2), b.pal((1, 5.5*q, -.6), (5.5,3.6,4.6))]
    pelle = pulita(pz, .5*k, 7); pelle.name = 'pipistrello'
    mand = pulita([b.testa([(6,-3.6,6.4,4.6), (11,-4.2,7.2,4.6), (16,-4.5,7.4,3.7), (18.6,-4.7,6.9,2.5), (19.6,-5.0,6.3,1.1)], nome='mandibola')], .35*k, 4); mand.name = 'mandibola'
    b.scheletro(); via = tuple({n.split('.')[0] for n in b.R} - set(SPINA)); W = b.pesa(pelle, via)
    colora(pelle, lambda p, n: mix(tuple(.55*c for c in tinte(b, p/k)), (.30,.19,.15), ss(17.5, 20.5, b.nel_capo(p)[0]))); colora(mand, lambda p, n: (.36,.24,.19))
    mp = pelame(); ms = materia('pelle', .5); e = ms.node_tree.nodes['Principled BSDF']; e.inputs['Subsurface Weight'].default_value = .12; e.inputs['Subsurface Radius'].default_value = (.02,.009,.006)
    pelle.data.materials.append(mp); mand.data.materials.append(ms); b.rigido(mand, 'mandibola'); mu = Mucchio()
    # ---- ossa dell'ala e della gamba sotto la pelle: si vedono come cannucce, piu' grosse ai nodi
    osso_ = lambda u, t: mix((.135,.070,.058), (.085,.048,.042), .5+.5*math.sin(t)); R_ = dict(omero=(2.3,1.5), radio=(1.65,1.25), d2=(.55,.25), m3=(.85,.55), f3a=(.6,.45), f3b=(.45,.14), m4=(.85,.55), f4a=(.6,.45), f4b=(.45,.14), m5=(.9,.6), f5a=(.65,.45), f5b=(.45,.14), femore=(2.0,1.3), tibia=(1.15,.95))
    for z, q in LATI:
        for n, (r0, r1) in R_.items():
            M = b.R[f'{n}.{z}']; a = M.translation; d = M.to_3x3() @ Y; L = LUNGHE[n]*k; nodo = 1.35 if n not in ('omero', 'd2') else 1.1; ultimo = n.endswith('b') or n == 'd2'
            mu.filo([a - d*r0*.3*k, a + d*L*.04, a + d*L*.13, a + d*L*.5, a + d*L*.88, a + d*L*.97, a + d*L], [r0*.7*k, r0*nodo*k, r0*k, (r0+r1)*.48*k, r1*k, r1*(1 if ultimo else 1.3)*k, r1*(.4 if ultimo else .9)*k], osso_, f'{n}.{z}', 10, .9, 2)
        M = b.R[f'radio.{z}']; w = M.translation + (M.to_3x3() @ Y)*LUNGHE['radio']*k; mu.metti(*sferetta(w, 1.9*k, (.11,.06,.05)), f'radio.{z}')
        T = b.R[f'pollice.{z}']; a, d, u = T.translation, T.to_3x3() @ Y, T.to_3x3() @ Z; L = LUNGHE['pollice']*k
        mu.filo([a, a+d*L*.5, a+d*L], [1.1*k, .8*k, .75*k], osso_, f'pollice.{z}', 9); mu.filo([a+d*L*.95, a+d*(L+1.3*k)-u*.5*k, a+d*(L+1.9*k)-u*1.9*k], [.6*k, .42*k, .06*k], lambda u_, t: (.10,.075,.06), f'pollice.{z}', 8)
        piede(mu, b, 'dietro', z, [(-1.7,-12,5.2,.5), (-.9,-6,5.8,.5), (0,0,6,.5), (.9,6,5.8,.5), (1.7,12,5.2,.5)], lambda u, t: (.19,.105,.085), lambda u: mix((.13,.09,.07), (.25,.19,.15), u), (1.3,1.6), 2.1, 1, None, .8, .7)
        # l'orecchio: largo alla base, la punta stretta e voltata in fuori, e davanti la piega dell'antitrago al posto del trago
        B, as_, L, av = orecchio(mu, b, z, [(-.1,5.4), (0,6.6), (.15,7.9), (.33,8.3), (.52,7.2), (.70,4.7), (.84,2.5), (.95,1.0), (1,.25)], 4.6, lambda h, a: mix(tuple(x*(1-.16*(math.sin(h*46) > .3)*ss(.9, .2, abs(a))) for x in mix((.46,.31,.26), (.25,.16,.13), ss(.1, .7, h))), (.10,.065,.055), ss(.72, 1, abs(a))), lambda h, a: mix((.17,.11,.08), (.11,.075,.06), h), .28, 20, 20, (.86,.5))
        la = as_.cross(av); mu.filo([B + av*3.4*k + la*q*6*k*-1 - as_*1*k, B + av*4.6*k - la*q*2.5*k + as_*3.2*k, B + av*4.8*k + la*q*1.5*k + as_*3.4*k, B + av*3.6*k + la*q*5*k + as_*1.5*k], [.4*k, .55*k, .55*k, .3*k], lambda u, t: (.20,.13,.105), f'orecchio.{z}', 10, 2.7)
    foglia(mu, b); occhi(b, .95, mu, lambda vs, fi: (.13,.085,.06), apre=(44, 40), orlo=(.03,.02,.018), fuori=1.12); baffi(mu, b, 9, (18, 21.5, -3.5, .5, 4.2), (4, 8), (.10,.07,.05), .04); cose = mu.oggetto(b, 'cose', ms)
    ali(b, membrana()); tempo('teli')
    # ---- pelo lungo e soffice, che nasconde collo e spalle; finisce dove comincia la membrana
    H = b.base_(4)
    def regola(p, n, i):
        c = tinte(b, p); t, u, l = b.nel_capo(p*k); e = ss(0, 8, t); q = 1 if p.y > 0 else -1
        if t > 18.8 or (t > 12 and math.hypot(t-15.6, u-1.9) < 1.5 and abs(l) > 3.4): return None
        if math.hypot(t-5.5, u-8.0) < 4.2 and abs(l) > 4.4 and u > 4: return None
        L = lerp(8.4, lerp(5.6, 1.4, ss(6, 19, t)), e)*(1 - .62*(1-e)*ss(3, -3, p.z)*ss(-4, 4, p.x)*ss(46, 38, p.x)); v = Vector((-1, .05*q, -.12)).lerp(H @ Vector((-1, .35*q, .22)), e); return L, v, .46, mix(c, (.42,.34,.27), .45), c, .16
    pelliccia(b, pelle, W, 52000, regola, mp, largo=.030, ombra=.55)
    def reg_m(p, n, i): t, u, l = b.nel_capo(p*k); return None if n.dot(H @ Z) > .2 or t > 17.5 else (2.6 - .09*t, H @ Vector((-1, 0, -.3)), .3, VENTRE, (.46,.38,.30), .12)
    pelliccia(b, mand, np.eye(len(b.R), dtype=np.float32)[[list(b.R).index('mandibola')]*len(mand.data.vertices)], 2600, reg_m, mp, largo=.05)
    print('PIPISTRELLO punti', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')); return b

def sferetta(c, r, tinta, n=10, m=7):
    v = [c + Vector((math.cos(2*math.pi*j/n)*math.sin(math.pi*i/m), math.sin(2*math.pi*j/n)*math.sin(math.pi*i/m), math.cos(math.pi*i/m)))*r for i in range(m+1) for j in range(n)]
    return v, [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m) for j in range(n)], [tinta]*len(v)
def foglia(mu, b):
    """La foglia nasale: il ferro di cavallo attorno alle narici, la sella in mezzo, la lancetta a punta sopra gli occhi."""
    k = b.k; T = lambda t, u, l: b.capo(t, u, l)*k; U0 = -1.3; carne = lambda f: mix((.34,.215,.175), (.47,.33,.28), f)
    # il ferro: un piatto aperto in alto, con l'orlo rialzato e una tacca in basso
    n, m = 44, 7; v, c, f = [], [], []
    for faccia in (0, 1):
        for i in range(n+1):
            a = rad(-90 + 148*(-1 + 2*i/n)); giu = math.exp(-((math.degrees(a)+90)/9)**2)
            for j in range(m+1):
                x = j/m; r = lerp(1.0, 4.1*(1-.13*giu)*(1+.06*max(0, -math.sin(a))), x); t = 21.5 + .5*ss(.55, .95, x) - .9*x*x*(1-ss(.8, 1, x)) - 1.1*max(0, math.sin(a))*x - (.55 if faccia else 0)*(1-ss(.9, 1, x)*.5)
                v.append(T(t, U0 + r*math.sin(a)*.98, r*math.cos(a))); c.append(mix(carne(.3+.7*x), (.20,.115,.10), .5*ss(.35, .0, x)))
    z = (n+1)*(m+1)
    for s_ in (0, z): f += [(s_+i*(m+1)+j, s_+i*(m+1)+j+1, s_+(i+1)*(m+1)+j+1, s_+(i+1)*(m+1)+j) for i in range(n) for j in range(m)]
    f += [(i*(m+1)+m, (i+1)*(m+1)+m, z+(i+1)*(m+1)+m, z+i*(m+1)+m) for i in range(n)]; mu.metti(v, f, c, 'testa')
    for q in (1, -1): mu.filo([T(21.2, -1.5, .75*q), T(21.9, -1.7, 1.0*q), T(21.6, -2.2, 1.15*q)], [.35*k, .55*k, .2*k], lambda u, t: (.035,.008,.010), 'testa', 9)
    # la sella: sale dritta fra le narici, strozzata a meta'; dietro, il ponte che la lega alla lancetta
    mu.filo([T(20.9, -1.8, 0), T(22.3, -1.0, 0), T(22.9, .5, 0), T(22.9, 1.8, 0), T(22.5, 2.4, 0)], [.95*k, .85*k, .62*k, .75*k, .4*k], lambda u, t: carne(.6+.4*u), 'testa', 12, .55)
    mu.filo([T(22.4, 1.9, 0), T(21.6, 3.1, 0), T(20.2, 3.9, 0)], [.5*k, .6*k, .7*k], lambda u, t: carne(.45), 'testa', 9)
    # la lancetta: fianchi incavati e punta sottile, con due tasche per parte alla base
    n, m = 16, 10; v, c, f = [], [], []
    for faccia in (0, 1):
        for i in range(n+1):
            h = i/n; w = 3.3*(1-h)**1.7 + .75*(1-h) + .04
            for j in range(m+1): l = -1+2*j/m; v.append(T(19.9 - 2.6*h + .5*(1-l*l)*(1-h) - faccia*.45*(1-h*.7), 3.0 + 7.2*h, l*w)); c.append(mix(carne(.35), carne(1), h)); 
    z = (n+1)*(m+1)
    for s_ in (0, z): f += [(s_+i*(m+1)+j, s_+i*(m+1)+j+1, s_+(i+1)*(m+1)+j+1, s_+(i+1)*(m+1)+j) for i in range(n) for j in range(m)]
    f += [(i*(m+1)+x, (i+1)*(m+1)+x, z+(i+1)*(m+1)+x, z+i*(m+1)+x) for i in range(n) for x in (0, m)]; mu.metti(v, f, c, 'testa')
    for q in (1, -1):
        for x, u in ((1.2, 3.5), (2.5, 3.1)): mu.filo([T(20.4, u+.7, (x-.5)*q), T(21.0, u, x*q), T(20.6, u-.7, (x+.35)*q)], [.3*k, .62*k, .3*k], lambda uu, t: mix(carne(.7), (.14,.07,.06), .5+.5*math.cos(t)*q), 'testa', 8)
    # denti minuti
    for q in (1, -1): mu.filo([b.capo(18.6, -4.9, 1.5*q)*k, b.capo(18.9, -6.1, 1.5*q)*k], [.38*k, .08*k], lambda u, t: (.75,.70,.60), 'testa', 6)

GIU = Matrix.Rotation(rad(90), 4, 'Y')   # a testa in giu'
VOLO = dict(ang=(6, 8, 4, 6, -8), ala=dict(alza=4, torci=3, arco=5), gonfia=.5, coda=(-4, -2, 0))
SU = dict(ang=(10, 10, 6, 6, -8), ala=dict(alza=46, torci=-4, arco=3, mano=8), gonfia=.15, coda=(0, 2, 2), gamba=dict(alza=-6))
APPESO = dict(ang=(0, 4, 4, -18, -58), ala=dict(avvolgi=1), gamba=dict(avvolgi=1), coda=(50, 112, 165), mondo=GIU)
GUARDA = dict(APPESO, ang=(0, 2, -4, -30, -84), ala=dict(avvolgi=.62), orecchie=(6, 4))
def mostra(FUORI, b):
    """Il foglio di confronto."""
    C = (20, 0, 0)
    foglio(FUORI, 'pipistrello', b, [({}, 180, 89.9, (18, 0, 0), 360), (VOLO, -140, 24, C, 300), (SU, 8, 6, (20, 0, 45), 300), (APPESO, 180, 0, (0, 0, -20), 130), (APPESO, 250, 4, (0, 0, -20), 130), (APPESO, 0, 0, (0, 0, -20), 130), (VOLO, 12, 4, (66, 0, 6), 62), (VOLO, -60, 8, (56, 0, 8), 62), (GUARDA, 215, 4, (0, 0, -26), 130)])
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--')+1]; b = costruisci(); luci(); mostra(FUORI, b)
    b.metti({}); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/pipistrello.blend')
