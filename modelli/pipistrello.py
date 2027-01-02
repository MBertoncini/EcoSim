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
    pz.append(b.testa([(-6,5,7,6), (-1,7,7.4,7.4), (4,8.3,6.6,8.0), (9,7.9,5.6,7.3), (13,6.1,5.2,6.0), (17,4.3,5.2,5.6), (19,3.3,5.0,4.9), (19.9,2.2,4.2,3.6), (20.2,.9,2.2,1.8)]))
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
        padiglione(mu, b, z)
    foglia(mu, b); occhi(b, 1.1, mu, lambda vs, fi: (.13,.085,.06), apre=(44, 40), orlo=(.03,.02,.018), fuori=1.12); baffi(mu, b, 9, (18, 21.5, -3.5, .5, 4.2), (4, 8), (.10,.07,.05), .04); cose = mu.oggetto(b, 'cose', ms)
    ali(b, membrana()); tempo('teli')
    # ---- pelo lungo e soffice, che nasconde collo e spalle; finisce dove comincia la membrana
    H = b.base_(4)
    def regola(p, n, i):
        c = tinte(b, p); t, u, l = b.nel_capo(p*k); e = ss(0, 8, t); q = 1 if p.y > 0 else -1
        if t > 18.4 or (t > 17.2 and u < 2) or (t > 12 and math.hypot(t-15.6, u-1.9) < 1.5 and abs(l) > 3.4): return None
        if math.hypot(t-5.5, u-8.0) < 4.2 and abs(l) > 4.4 and u > 4: return None
        L = lerp(8.4, lerp(5.6, 1.4, ss(6, 19, t)), e)*(1 - .62*(1-e)*ss(3, -3, p.z)*ss(-4, 4, p.x)*ss(46, 38, p.x)); v = Vector((-1, .05*q, -.12)).lerp(H @ Vector((-1, .35*q, .22)), e); return L, v, .46, mix(c, (.42,.34,.27), .45), c, .16
    pelliccia(b, pelle, W, 66000, regola, mp, largo=.022, ombra=.60, ruga=.11)
    def reg_m(p, n, i): t, u, l = b.nel_capo(p*k); return None if n.dot(H @ Z) > .2 or t > 17.5 else (2.6 - .09*t, H @ Vector((-1, 0, -.3)), .3, VENTRE, (.46,.38,.30), .12)
    pelliccia(b, mand, np.eye(len(b.R), dtype=np.float32)[[list(b.R).index('mandibola')]*len(mand.data.vertices)], 2600, reg_m, mp, largo=.05)
    print('PIPISTRELLO punti', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')); return b

def sferetta(c, r, tinta, n=10, m=7):
    v = [c + Vector((math.cos(2*math.pi*j/n)*math.sin(math.pi*i/m), math.sin(2*math.pi*j/n)*math.sin(math.pi*i/m), math.cos(math.pi*i/m)))*r for i in range(m+1) for j in range(n)]
    return v, [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m) for j in range(n)], [tinta]*len(v)
def superficie(mu, punti, tinte_, peso='testa', giro=False):
    """Una griglia di punti (righe di uguale lunghezza) come pelle."""
    n, m = len(punti), len(punti[0]); g = m if giro else m-1
    mu.metti([p for r in punti for p in r], [(i*m+j, i*m+(j+1)%m, (i+1)*m+(j+1)%m, (i+1)*m+j) for i in range(n-1) for j in range(g)], [c for r in tinte_ for c in r], peso)
def foglia(mu, b):
    """La foglia nasale, da «Rhinolophus ferrumequinum Slovakia»: il ferro di cavallo, un piatto largo 8,6 mm col bordo rialzato e una tacca in basso, scavato attorno alle
    narici; la sella, un cuscinetto fra le narici che sale in una colonna stretta; due guance chiare ai suoi lati; sopra, due celle tonde e la lancetta, un triangolo ritto."""
    k = b.k; T = lambda t, u, l: b.capo(t, u, l)*k; U0 = -1.5; T0 = 22.3
    CARNE, CHIARA, ORLO, ROSSO = (.46,.285,.235), (.66,.49,.42), (.25,.155,.13), (.17,.022,.022)
    # ---- il ferro: dal fondo scuro delle narici sale al piatto, si rovescia nell'orlo e dietro torna al muso
    prof = [(.0,-2.3), (.16,-2.2), (.27,-1.5), (.36,-.75), (.50,-.28), (.66,-.10), (.80,.02), (.89,.38), (.95,.62), (1.0,.50), (1.04,.05), (1.03,-.9), (.96,-2.6)]; n = 64; P_, C_ = [], []
    for r, t in prof:
        R, C = [], []
        for i in range(n):
            a = 2*math.pi*i/n; g = math.degrees(a); giu = math.exp(-((g-270)/11)**2); su_ = ss(.55, .95, math.sin(a)); ex = 4.35*(1 - .17*giu)*(1 + .05*max(0, -math.sin(a)))
            f = rum((r*9*math.cos(a), r*9*math.sin(a), 3), .8); t_ = lerp(t, min(t, -.5) - .5*r, su_*ss(.3, .6, r)) - .35*giu*ss(.45, .9, r)
            R.append(T(T0 + t_ + .10*f*(r > .4), U0 + r*ex*math.sin(a)*.94, r*ex*math.cos(a)))
            c = mix(ROSSO, CARNE, ss(.30, .66, r)); c = mix(c, CHIARA, ss(.84, .93, r)*.55*(1-su_)); c = mix(c, ORLO, ss(.98, 1.04, r)); c = mix(c, (.60,.36,.24), .5*ss(-.5, -.95, math.sin(a))*ss(.6, .8, r)*(1-ss(.9, 1, r))); C.append(tuple(x*(1+.18*f) for x in c))
        P_.append(R); C_.append(C)
    superficie(mu, P_, C_, giro=True)
    for q in (1, -1):
        # narici: due fessure rosso scuro ai lati del cuscinetto
        mu.metti(*sferetta(T(T0-1.25, U0-.55, 1.25*q), .62*k, (.055,.006,.008)), 'testa')
        # le guance chiare: dal bordo interno del piatto salgono e si stringono verso la lancetta
        mu.filo([T(T0-.9, U0+.9, 2.55*q), T(T0-.05, U0+1.9, 2.25*q), T(T0+.15, U0+3.1, 1.55*q), T(T0-.25, U0+4.3, .95*q)], [.55*k, .95*k, .85*k, .45*k], lambda u, t: mix(CHIARA, CARNE, .25 + .35*math.cos(t)**2), 'testa', 14, .75)
        # le celle: due cuscinetti tondi sopra un solco scuro
        v, f, c = sferetta(T(T0-1.15, 3.75, 1.85*q), 1.22*k, CARNE, 18, 12); mu.metti(v, f, [mix(CARNE, CHIARA, .35)]*len(v), 'testa')
        mu.filo([T(T0-.35, 2.55, 2.9*q), T(T0-.02, 2.62, 2.1*q), T(T0-.10, 2.75, 1.2*q)], [.12*k, .26*k, .12*k], lambda u, t: (.10,.045,.038), 'testa', 8)
    # ---- la sella: il cuscinetto in basso, la vita stretta, la cima tonda; dietro, il ponte verso la lancetta
    SEL = lambda u, t: mix(mix((.40,.22,.20), CARNE, ss(.1, .4, u)), CHIARA, .55*ss(.35, .9, u)*max(0, math.sin(t)))
    mu.filo([T(T0-1.7, U0-1.15, 0), T(T0-.35, U0-.75, 0), T(T0+.55, U0+.15, 0), T(T0+.85, U0+1.5, 0), T(T0+1.15, U0+2.9, 0), T(T0+1.05, U0+3.9, 0), T(T0+.5, U0+4.35, 0)], [.8*k, 1.25*k, 1.30*k, .66*k, .60*k, .66*k, .30*k], SEL, 'testa', 18, .85)
    mu.filo([T(T0+.6, U0+3.7, 0), T(T0-.1, U0+4.9, 0), T(T0-1.1, U0+5.9, 0)], [.45*k, .55*k, .65*k], lambda u, t: mix(CARNE, CHIARA, .4), 'testa', 10, .6)
    # ---- la lancetta: fianchi appena incavati, punta acuta, una costa in mezzo
    nh, m = 18, 12
    for faccia in (0, 1):
        R, C = [], []
        for i in range(nh+1):
            h = i/nh; w = 2.25*(1-h)**1.25 + .42*(1-h) + .03; riga, cr = [], []
            for j in range(m+1): l = -1+2*j/m; riga.append(T(T0 - 1.25 - 1.7*h + .55*(1-l*l)*(1-h) + .30*max(0, 1-abs(l)*3)*(1-h) - faccia*.55*(1-h*.7)*(1-l*l*.9), 4.35 + 5.6*h, l*w)); cr.append(mix(mix(CARNE, CHIARA, .3+.6*h), ORLO, .6*ss(.75, 1, abs(l)) + .25*(h < .08)))
            R.append(riga); C.append(cr)
        superficie(mu, R, C)
    # il labbro di sotto, chiaro, con la sua tacca
    mu.filo([T(18.2, -6.2, 2.5), T(20.0, -6.35, 1.3), T(20.3, -6.5, 0), T(20.0, -6.35, -1.3), T(18.2, -6.2, -2.5)], [.3*k, .50*k, .36*k, .50*k, .3*k], lambda u, t: (.58,.40,.33), 'mandibola', 10)
    # denti minuti
    for q in (1, -1): mu.filo([b.capo(18.6, -4.9, 1.5*q)*k, b.capo(18.9, -6.1, 1.5*q)*k], [.38*k, .08*k], lambda u, t: (.75,.70,.60), 'testa', 6)
def padiglione(mu, b, z):
    """L'orecchio senza trago: una conca larga e chiara in fondo, con pieghe di traverso verso l'orlo esterno, la punta stretta voltata in fuori,
    e in basso, di fuori, l'antitrago: un lobo largo che chiude la conca davanti, separato dall'orlo da una tacca."""
    k = b.k; q = 1 if z == 's' else -1; B, C = (Vector((p[0], p[1]*q, p[2]))*k for p in b.P['orecchio']); asse = C-B; L = asse.length; asse.normalize(); H = b.base_(4)
    av = H @ Vector((.90, .42*q, .05)); av = (av - asse*av.dot(asse)).normalized(); fu = asse.cross(av)*q      # fu: in fuori
    PR = infittisci([(-.1,5.2), (0,6.6), (.14,8.0), (.32,8.5), (.50,7.6), (.66,5.6), (.79,3.6), (.89,2.0), (.96,.95), (1,.2)], 6); W = lambda h: float(np.interp(h, PR[:, 0], PR[:, 1])); n, m = 46, 26
    peso = lambda h: {f'orecchio.{z}': ss(-.12, .1, h), 'testa': 1-ss(-.12, .1, h)}; CHIARO, FONDO, BORDO = (.70,.55,.48), (.40,.275,.235), (.115,.072,.060); pesi = []
    for faccia in (0, 1):
        R, CO = [], []
        for i in range(n+1):
            h = -.10 + 1.10*i/n; r, c = [], []
            for j in range(m+1):
                a = -1 + 2*j/m; zona = ss(.16, .30, h)*ss(.86, .70, h)*ss(-.35, .25, a)*ss(1, .88, a); onda = math.sin(h*78)*zona; d = 5.0*(1-abs(a)**2.3)*(1-.60*max(0, h)**1.6) + .30*onda - .55*ss(.86, 1, abs(a))*(1-h)
                r.append(B + asse*(L*h*(1-.06*a*a*ss(.4, 1, h))) + fu*((a*W(h) + 3.6*max(0, h-.55)**2/.2)*k) - av*((d + (.30*(1-abs(a)**4) if faccia else 0))*k))
                if faccia: x = mix((.19,.12,.085), (.12,.080,.064), max(0, h))
                else: x = mix(CHIARO, FONDO, ss(.16, .48, h + .10*abs(a))); x = mix(x, BORDO, max(ss(.70, .98, abs(a)), ss(.72, .95, h))*.9); x = mix(x, BORDO, .55*max(0, -onda))
                c.append(x)
            R.append(r); CO.append(c)
        superficie(mu, R, CO, [peso(-.10+1.10*i/n) for i in range(n+1) for j in range(m+1)])
    # l'antitrago: dal lato esterno gira davanti alla conca e cala verso la guancia
    for faccia in (0, 1):
        R, CO = [], []
        for i in range(25):
            s = i/24; r, c = [], []; x0 = lerp(8.0, -2.2, s); alto = 7.4*math.sin(math.pi*min(1, .16 + .84*s)**.72)*(1-.25*s); d0 = lerp(.2, 5.2, math.sin(math.pi*.5*min(1, s*1.5)))
            for j in range(11):
                v = j/10; r.append(B + asse*((-2.2 + (alto+2.2)*v)*k) + fu*((x0 + .9*v*v*(1-s))*k) + av*((d0 + .8*math.sin(math.pi*v) + 1.1*v*v - faccia*.34*(1-v*v*.8))*k)); c.append(mix(mix((.46,.32,.265), (.30,.195,.16), v), BORDO, ss(.78, 1, v)))
            R.append(r); CO.append(c)
        superficie(mu, R, CO, peso(.05))

GIU = Matrix.Rotation(rad(90), 4, 'Y')   # a testa in giu'
VOLO = dict(ang=(6, 8, 4, 6, -8), ala=dict(alza=4, torci=3, arco=5), gonfia=.5, coda=(-4, -2, 0))
SU = dict(ang=(10, 10, 6, 6, -8), ala=dict(alza=46, torci=-4, arco=3, mano=8), gonfia=.15, coda=(0, 2, 2), gamba=dict(alza=-6))
APPESO = dict(ang=(0, 4, 4, -18, -58), ala=dict(avvolgi=1), gamba=dict(avvolgi=1), coda=(50, 112, 165), mondo=GIU)
GUARDA = dict(APPESO, ang=(0, 2, -4, -30, -84), ala=dict(avvolgi=.62), orecchie=(6, 4))
NASO = dict(ang=(4, 4, 0, -10, -22), ala=dict(piega=1, alza=-30, porta=-10), gamba=dict(alza=10)); G_NASO, C_NASO = (6, -14), (62, 0, 3)   # di faccia, come nella foto
def mostra(FUORI, b):
    """Il foglio di confronto."""
    b.metti(NASO); scatta(FUORI, 'pipistrello-muso', 1000, 840, .052, (62, 0, 7), b.k, *G_NASO); C = (20, 0, 0)
    foglio(FUORI, 'pipistrello', b, [({}, 180, 89.9, (18, 0, 0), 360), (VOLO, -140, 24, C, 300), (SU, 8, 6, (20, 0, 45), 300), (APPESO, 180, 0, (0, 0, -20), 130), (APPESO, 250, 4, (0, 0, -20), 130), (APPESO, 0, 0, (0, 0, -20), 130), (NASO, 30, -6, (62, 0, 4), 46), (VOLO, -60, 8, (56, 0, 8), 62), (GUARDA, 215, 4, (0, 0, -26), 130)])
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--')+1]; b = costruisci(); luci(); mostra(FUORI, b)
    b.metti({}); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/pipistrello.blend')
