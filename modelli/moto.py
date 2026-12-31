"""Ossa e movimento. Uso: blender -b -P moto.py -- <cartella dei .blend> <lupo|lepre> <corsa|balzo> [video]
Il corpo segue poche curve (altezza, beccheggio, schiena); i piedi stanno fermi sul terreno finché poggiano, e le zampe
si piegano per raggiungerli. Le ossa hanno lunghezza fissa. Si ragiona nei pixel della foto: x avanti, z in alto."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
from mathutils import Matrix, kdtree
CART, CHI, FA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]
if 'DENTRO' not in globals(): bpy.ops.wm.open_mainfile(filepath=f'{CART}/{CHI}.blend')      # presa.py carica da se' i due animali
rad = math.radians

LUPO = CHI == 'lupo'
if LUPO:
    F, TERRA, CX = Foto(309, 298, 222), 298, 222
    r = lambda y: y if y < 182 else 182 + (y-182)*(TERRA-182)/88
    SPINA = [(126,98),(162,89),(200,86),(240,87),(280,90),(318,94)]; PIEGHE = (1, .72, .22, -.28, -.55)
    CATENE = {'collo': [(318,94),(352,101),(385,98)], 'testa': [(385,98),(470,136)], 'coda': [(116,100),(98,126),(86,156),(72,188),(57,213),(45,224)]}
    ANT = [(310,84),(328,146),(319,186),(325,r(231)),(331,r(258)),(346,293)]; POST = [(128,114),(144,183),(107,r(231)),(112,r(258)),(128,293)]
    LATO = (20, 18); ORECCHIE = None
else:
    F, TERRA, CX = Foto(1300, 548, 440), 548, 440
    SPINA = [(165,180),(275,135),(420,140),(560,132),(690,125)]; PIEGHE = (1, .55, -.25, -.85)
    CATENE = {'collo': [(690,125),(725,80),(757,30)], 'testa': [(757,30),(900,85)], 'coda': [(150,250),(105,302),(66,352)]}
    ANT = [(650,105),(694,215),(684,306),(717,455),(727,516),(756,538)]; POST = [(205,205),(318,350),(138,446),(262,526),(308,538)]
    LATO = (43, 55); ORECCHIE = [(757,-6),(752,-90),(748,-188)]
K = F.k
P = lambda p: np.array([p[0]-CX, TERRA-p[1]], float)
M3 = lambda q, l=0.0: Vector((q[0]*K, l*K, q[1]*K))
rot = lambda a, v: np.array([math.cos(a)*v[0]-math.sin(a)*v[1], math.sin(a)*v[0]+math.cos(a)*v[1]])
ang = lambda v: math.atan2(v[1], v[0])

# ---------------------------------------------------------------- ossa: nome -> (inizio, fine, lato, padre)
OSSA = {}
def catena(nome, pts, padre, lato=0):
    pts = [P(p) for p in pts]
    for i in range(len(pts)-1):
        n = f'{nome}{i+1}' if len(pts) > 2 else nome
        OSSA[n] = (pts[i], pts[i+1], lato, padre); padre = n
    return padre
petto = catena('spina', SPINA, None)
collo = catena('collo', CATENE['collo'], petto); catena('testa', CATENE['testa'], collo); catena('coda', CATENE['coda'], 'spina1')
if LUPO:
    from mathutils import Vector as V
    o, n = P((385,98)), P((470,136)); av = (n-o)/np.linalg.norm(n-o); su = np.array([-av[1], av[0]])
    OSSA['mandibola'] = (o+av*34-su*8, o+av*88-su*12, 0, 'testa')
for i, q in enumerate((1, -1)):
    s = 'sd'[i]
    for j, n in enumerate(('scapola','omero','avambraccio','metacarpo','dita_a')): OSSA[f'{n}.{s}'] = (P(ANT[j]), P(ANT[j+1]), q*LATO[0], petto if j == 0 else f"{('scapola','omero','avambraccio','metacarpo')[j-1]}.{s}")
    for j, n in enumerate(('femore','tibia','metatarso','dita_p')): OSSA[f'{n}.{s}'] = (P(POST[j]), P(POST[j+1]), q*LATO[1], 'spina1' if j == 0 else f"{('femore','tibia','metatarso')[j-1]}.{s}")
    if ORECCHIE:
        for j in (0, 1): OSSA[f'orecchio{j+1}.{s}'] = (P(ORECCHIE[j]), P(ORECCHIE[j+1]), q*(17, 32)[j], 'testa' if j == 0 else f'orecchio1.{s}')

# ---- parti molli: ogni osso elencato ha un gemello che lo segue in ritardo, come una massa attaccata a una molla.
# Punto della massa (foto), quante oscillazioni al secondo, smorzamento. Pelle e pelo si dividono fra l'osso e il gemello.
MOLLI = {}
if LUPO:
    capo2 = lambda t, u: o + av*t + su*u
    ORE = [capo2(7,28), capo2(5,42), capo2(2,60)]
    for i, q in enumerate((1, -1)):
        for j in (0, 1): OSSA[f'orecchio{j+1}.{"sd"[i]}'] = (ORE[j], ORE[j+1], q*(20, 24)[j], 'testa' if j == 0 else f'orecchio1.{"sd"[i]}')
    MOLLI = {'spina1': ((140,150),5,.30), 'spina2': ((180,150),4.6,.28), 'spina3': ((218,152),4.4,.26), 'spina4': ((258,160),4.6,.27), 'spina5': ((298,165),4.9,.28), 'collo1': ((338,150),4.0,.24), 'collo2': ((365,150),4.3,.24), 'testa': ((392,130),5.5,.3)}
    for q in 'sd': MOLLI |= {f'scapola.{q}': ((316,125),6,.3), f'omero.{q}': ((322,165),6.5,.32), f'femore.{q}': ((136,150),5.6,.3), f'tibia.{q}': ((130,195),7,.35)}
    for i in range(5): MOLLI[f'coda{i+1}'] = ([(107,113),(92,141),(79,172),(65,200),(51,218)][i], 5.2-.3*i, .3)
    for n in MOLLI: OSSA['m_'+n] = (*OSSA[n][:3], n)

# ---- muscoli: ossa che non girano, si gonfiano. Centro (foto), raggi in cui agiscono, lato, osso che li porta, quanto si gonfiano.
MUSCOLI = {}
if LUPO:
    for i, q in enumerate((1, -1)):
        z = 'sd'[i]
        MUSCOLI |= {f'mus_gluteo.{z}': ((138,120),(26,26),17*q,f'femore.{z}',.30), f'mus_coscia.{z}': ((146,150),(22,30),17*q,f'femore.{z}',.36), f'mus_polpaccio.{z}': ((130,196),(13,22),17*q,f'tibia.{z}',.36),
                    f'mus_spalla.{z}': ((314,112),(22,34),18*q,f'scapola.{z}',.32), f'mus_tricipite.{z}': ((312,150),(17,24),19*q,f'omero.{z}',.40), f'mus_braccio.{z}': ((324,196),(11,18),20*q,f'avambraccio.{z}',.26)}
    for n, (p, rg, l, pa, g) in MUSCOLI.items(): OSSA[n] = (P(p), P((p[0]+10, p[1])), l, pa)
# ---- occhi: bulbo, due palpebre, sopracciglio; le misure le ha scritte base.occhio sugli oggetti
VISO = {}
for i, q in enumerate((1, -1)):
    z = 'sd'[i]; oc = bpy.data.objects[f'occhio.{z}']; VISO[z] = dict(q=q, **{n: Vector(oc[n]) for n in ('centro','sguardo','angoli','alto','testa_su','testa_av')}, chiave=oc.data.shape_keys.key_blocks['pupilla'], **{n: bpy.data.objects[f'{n}.{z}'] for n in ('palpsu', 'palpgiu')})
    c = VISO[z]['centro']; p = np.array([c.x/K, c.z/K])
    for n in ('occhio','palpsu','palpgiu','ciglio'): OSSA[f'{n}.{z}'] = (p, p + np.array([6, 0]), c.y/K, 'testa')
NOVISO = ('occhio', 'palp', 'ciglio'); SPECIALI = NOVISO + ('mus_',)

arm = bpy.data.armatures.new('ossa'); A = bpy.data.objects.new('ossa', arm); bpy.context.collection.objects.link(A)
bpy.ops.object.select_all(action='DESELECT'); A.select_set(True); bpy.context.view_layer.objects.active = A
bpy.ops.object.mode_set(mode='EDIT')
for n, (a, b, l, pa) in OSSA.items():
    e = arm.edit_bones.new(n); e.head = M3(a, l); e.tail = M3(b, l + (15 if n.startswith('orecchio') else 0)*np.sign(l)); e.roll = 0
    if pa: e.parent = arm.edit_bones[pa]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- pelle: ogni punto segue le ossa vicine
RIGIDE = ('mandibola', 'orecchio', 'm_') + SPECIALI
for b in arm.bones: b.use_deform = not b.name.startswith(RIGIDE)
corpo = bpy.data.objects[CHI]
bpy.ops.object.select_all(action='DESELECT'); corpo.select_set(True); A.select_set(True); bpy.context.view_layer.objects.active = A
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for b in arm.bones: b.use_deform = True
nomi = [g.name for g in corpo.vertex_groups]
W = [[(nomi[g.group], g.weight) for g in v.groups if g.weight > .02] for v in corpo.data.vertices]
vuoti = sum(not w for w in W)
if 'STRETTA' in globals(): W = STRETTA(corpo, W)      # la pelle fra i denti segue un osso solo
# I muscoli e il sopracciglio prendono per se' una parte del peso della pelle che hanno sopra.
def ruba(co, w):
    x, z, y = co.x/K+CX, TERRA-co.z/K, co.y/K; tolto = []
    for n, (p, rg, l, pa, g) in MUSCOLI.items():
        if y*l > 0: k = math.exp(-1.1*(((x-p[0])/rg[0])**2 + ((z-p[1])/rg[1])**2)); tolto += [(n, k)] if k > .04 else []
    for z_, v in VISO.items():
        if co.y*v['q'] > 0:
            d = co - (v['centro'] + v['alto']*((9 if LUPO else 26)*K)); k = .9*math.exp(-(d.length/((6.5 if LUPO else 20)*K))**2)
            if k > .04: tolto.append((f'ciglio.{z_}', k))
    t = sum(k for _, k in tolto)
    if not t: return w
    s = min(1, .92/t); return [(n, k*(1-t*s)) for n, k in w] + [(n, k*s) for n, k in tolto]
def lega(o, pesi):
    gr = {}
    for i, w in enumerate(pesi):
        for n, k in w: gr.setdefault(n, {}).setdefault(round(k, 2), []).append(i)
    for n, d in gr.items():
        g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
        for k, ix in d.items(): g.add(ix, k, 'REPLACE')
    if not any(m.type == 'ARMATURE' for m in o.modifiers): o.modifiers.new('ossa', 'ARMATURE').object = A; o.parent = A
def albero(o):
    t = kdtree.KDTree(len(o.data.vertices))
    for v in o.data.vertices: t.insert(v.co, v.index)
    t.balance(); return t
def tenera(p):
    """Quanto la pelle e' lenta: poco sulla schiena, molto su ventre, gola e pieghe; niente su muso e zampe basse."""
    x, z = p.x/K+CX, TERRA-p.z/K
    g = .16 + .5*ss(120, 165, z)*ss(100, 135, x) + .38*ss(322, 345, x)*ss(90, 135, z)
    return min(.78, g)*ss(212, 182, z)*ss(408, 385, x)
def molle(w, g): return [e for n, k in w for e in (((n, k*(1-g)), ('m_'+n, k*g)) if n in MOLLI and g > .01 else ((n, k),))]
import random
def ciuffi(o, su, pesi):
    """Una ciocca segue tutta intera il punto di pelle da cui nasce."""
    t = albero(su); v = o.data.vertices; w = []
    rnd = random.Random(4)
    for i in range(0, len(v), 5):
        p = (v[i].co + v[i+1].co)/2; b = pesi[t.find(p)[1]]
        if not MOLLI or su is not corpo: w += [b]*5; continue
        g = tenera(p); punta = max(g, ss(236, 190, TERRA-p.z/K)*ss(425, 395, p.x/K+CX)*(1 - .55*ss(125, 80, TERRA-p.z/K)*ss(108, 125, p.x/K+CX))*rnd.uniform(.5, 1))   # sul dorso meno, o affonderebbe nella pelle
        w += [molle(b, g)]*2 + [molle(b, (g+punta)/2)]*2 + [molle(b, punta)]       # la radice segue la pelle, la punta resta indietro
    lega(o, w)
if vuoti:
    pieni = kdtree.KDTree(len(W))
    for v, w in zip(corpo.data.vertices, W):
        if w: pieni.insert(v.co, v.index)
    pieni.balance(); W = [w or W[pieni.find(v.co)[1]] for v, w in zip(corpo.data.vertices, W)]; lega(corpo, W)
W = [ruba(v.co, w) for v, w in zip(corpo.data.vertices, W)]
for g in corpo.vertex_groups: g.remove(range(len(W)))
lega(corpo, [molle(w, tenera(v.co)) for v, w in zip(corpo.data.vertices, W)] if MOLLI else W)
orecchi = [bpy.data.objects[n] for n in ('orecchio', 'orecchio.001')]; pesi_o = []
for i, o in enumerate(orecchi):
    s = 'sd'[i]; w = []
    for v in o.data.vertices:
        if ORECCHIE: h = (v.co.z/K - (TERRA+6))/182; a, b = ss(-.02, .14, h), ss(.3, .65, h)
        else: h = np.dot(np.array([v.co.x/K, v.co.z/K]) - ORE[0], ORE[2]-ORE[0])/np.dot(ORE[2]-ORE[0], ORE[2]-ORE[0]); a, b = ss(-.1, .22, h), ss(.3, .75, h)
        w.append([(n, k) for n, k in (('testa', 1-a), (f'orecchio1.{s}', a*(1-b)), (f'orecchio2.{s}', a*b)) if k > .01])
    lega(o, w); pesi_o.append(w)
ciuffi(bpy.data.objects['ciocche'], corpo, W)
for i in (0, 1): ciuffi(bpy.data.objects[f'ciocche.00{i+1}'], orecchi[i], pesi_o[i])
fatti = {corpo.name, 'ciocche', 'ciocche.001', 'ciocche.002', 'orecchio', 'orecchio.001'}
for o in list(bpy.data.objects):
    if o.type != 'MESH' or o.name in fatti or o.name.startswith('L_'): continue
    sotto = o.matrix_world != Matrix.Identity(4); o.matrix_world = Matrix.Identity(4)
    n_ = o.name if o.name.startswith(('occhio', 'palp')) else 'mandibola' if sotto else 'testa'; lega(o, [[(n_, 1)]]*len(o.data.vertices))
print('OSSA', len(OSSA), 'punti', len(W), 'rimasti senza osso', vuoti)

# ---------------------------------------------------------------- curve
def curva(k, x, giro=None):
    """Passa per tutte le chiavi, liscia; con `giro` ricomincia da capo."""
    k = sorted(k)
    if giro: x %= giro; k = [(a-giro, v) for a, v in k] + k + [(a+giro, v) for a, v in k]
    if x <= k[0][0]: return k[0][1]
    if x >= k[-1][0]: return k[-1][1]
    i = next(j for j in range(len(k)-1) if k[j+1][0] >= x)
    d = lambda j: 0 if j in (0, len(k)-1) else (k[j+1][1]-k[j-1][1])/(k[j+1][0]-k[j-1][0])
    h = k[i+1][0]-k[i][0]; u = (x-k[i][0])/h
    return (2*u**3-3*u*u+1)*k[i][1] + (u**3-2*u*u+u)*h*d(i) + (-2*u**3+3*u*u)*k[i+1][1] + (u**3-u*u)*h*d(i+1)
cos = lambda f: math.cos(2*math.pi*f)

# Piede: 0..1 mentre poggia, 1..2 mentre vola. Angolo del metacarpo o metatarso: 0 a piombo, positivo col piede avanti.
# Sono intenzioni: i limiti delle articolazioni, sotto, hanno sempre l'ultima parola.
if LUPO:
    ROLL_A = [(0,20),(.3,40),(.6,24),(.85,-14),(1,-48),(1.25,-118),(1.55,-105),(1.8,-30),(1.93,14)]; ROLL_P = [(0,34),(.4,22),(.8,-4),(1,-34),(1.25,-72),(1.55,-50),(1.85,20)]
else:
    ROLL_A = [(0,22),(.3,36),(.6,16),(.85,-22),(1,-55),(1.25,-115),(1.55,-105),(1.8,-25),(1.93,14)]; ROLL_P = [(0,64),(.35,56),(.7,26),(1,-34),(1.2,-72),(1.42,-78),(1.65,-35),(1.83,42),(1.95,64)]
# Limiti veri, in gradi. Piega = quanto il pezzo sotto devia da quello sopra: 0 e' la zampa dritta, sotto zero sarebbe slogata.
LIMITI = dict(tallone=(22, 125) if LUPO else (24, 134), polso=(-125, 44), ginocchio=(28, 140), gomito=(22, 118), anca=(-78, 46) if LUPO else (-85, 58), spalla=(-75, 70))
DITA = (112, 38, 30) if LUPO else (95, 34, 10)      # piega massima all'insu' quando spinge; piega in volo: mano, piede
# ---------------------------------------------------------------- gravita'
GRAV = 9.81/K                                                # in pixel al secondo quadrato: K e' in metri, l'animale e' a grandezza vera
def fisica(tocca, T, davanti=.58, passo=1.0, n=512):
    """Le zampe spingono solo mentre toccano; fra un appoggio e l'altro il corpo cade. Da qui escono altezza, beccheggio e carico su ogni zampa.
    In una falcata la spinta media deve reggere esattamente il peso, e la torsione media deve essere zero: per questo il moto si ripete."""
    t = np.arange(n)/n; F = np.zeros((4, n))
    for i, (a, d) in enumerate(tocca):
        u = ((t-a) % 1)/d; F[i] = np.where(u < 1, np.sin(np.pi*np.clip(u, 0, 1)**.78), 0); F[i] *= GRAV*(davanti if i < 2 else 1-davanti)/2/F[i].mean()
    corpo = float(np.linalg.norm(OSSA[f'spina{len(PIEGHE)}'][1]-OSSA['spina1'][0])); leva = np.array([1-davanti, 1-davanti, -davanti, -davanti])*corpo*.42*passo   # le zampe spingono in parte verso il baricentro: la leva vera e' meno di meta'
    w = 2*np.pi*np.fft.fftfreq(n, T/n); w[0] = 1
    due = lambda acc: np.real(np.fft.ifft(np.where(np.arange(n) == 0, 0, -np.fft.fft(acc)/w**2)))
    z, p = due(F.sum(0)-GRAV), due((F*leva[:,None]).sum(0)/(corpo*.36)**2); giro = lambda v: (lambda f: float(np.interp(f % 1, np.append(t, 1), np.append(v, v[0]))))
    return giro(z), giro(p), [giro(v/GRAV) for v in F]
# Il baricentro non sta in mezzo alla schiena: quando la groppa fa la cupola sale. A cadere come un sasso dev'essere lui.
MASSE = dict(spina1=.15, spina2=.13, spina3=.14, spina4=.17, spina5=.19, collo1=.06, collo2=.06, testa=.10) if LUPO else dict(spina1=.27, spina2=.23, spina3=.20, spina4=.14, collo1=.04, collo2=.04, testa=.08)
GREZZO = [False]
def baricentro(f):
    G = busto(f, True)[0]; return sum(m*(G[n][0] + rot(G[n][1], (OSSA[n][1]-OSSA[n][0])/2)) for n, m in MASSE.items())/sum(MASSE.values())
def pareggia(grezzo, giro=False):
    """Dalla curva voluta per il baricentro a quella della schiena."""
    tab = []
    def f_(f):
        c = grezzo(f)
        if GREZZO[0]: return c
        if not tab:
            GREZZO[0] = True; tab.append(np.array([baricentro(i/400)[1] - grezzo(i/400)['z'] for i in range(401)])); GREZZO[0] = False; tab[0] -= tab[0][:400].mean() if giro else tab[0][0]
        c['z'] -= float(np.interp(f % 1 if giro else min(max(f, 0), 1), np.linspace(0, 1, 401), tab[0])); return c
    return f_

# Quanto si piega la schiena lungo la falcata, in gradi al bacino: cupola quando si raccoglie, aperta quando si distende (Muybridge, cani al galoppo).
ARCO = lambda f: curva([(0,34),(.10,20),(.24,-4),(.38,-15),(.50,-10),(.64,6),(.80,29),(.92,38)], f, 1)
if FA == 'corsa':
    if LUPO:
        S, T = 960, .45; TOCCA = [(.475,.175),(.585,.175),(-.01,.20),(.085,.20)]; SPOSTA, ALZA = (-13, 10), (74, 58)
        ROLL_A = [(0,24),(.3,40),(.6,22),(.85,-18),(1,-50),(1.22,-118),(1.45,-100),(1.64,-22),(1.8,22),(1.93,26)]     # in volo la zampa davanti si riapre presto e si allunga
        ZF, PF, CARICO = fisica(TOCCA, T); corpo_a = pareggia(lambda f: dict(x=S*f, z=-15 + ZF(f), p=rad(-1) + PF(f), f=rad(ARCO(f))), True)
    else:
        S, T = 1900, .36; TOCCA = [(.455,.135),(.55,.135),(-.02,.28),(.03,.28)]; SPOSTA, ALZA = (-56, -105), (120, 165)
        ZF, PF, CARICO = fisica(TOCCA, T, .45); corpo_a = pareggia(lambda f: dict(x=S*f, z=-4 + ZF(f), p=rad(-5.5) + PF(f), f=rad(9+21*cos(f-.86))), True)
    POSE = 24; TEMPO = T
    contatti = [[(c+a, c+a+d, S*(c+a+d/2)) for c in range(-3, 9)] for a, d in TOCCA]
elif FA == 'presa':
    # Galoppo fino al morso, poi frena in un'ultima falcata e resta piantato. f va da 0 a 1 su TOT secondi; fa = falcate.
    S, T, TOT, MORSO = 700, .46, 3.9, 2.62*.46; ALZA = (62, 52); TEMPO = TOT; SPOSTA = (0, 0); POSE = 24
    fa = lambda f: f*TOT/T; dal = lambda f: f*TOT - MORSO
    _v = [1-ss(2.7, 3.95, i/4000*TOT/T) for i in range(4001)]; _x = np.concatenate([[0], np.cumsum(_v[:-1])])*S*TOT/T/4000
    strada = lambda f: S*fa(f) if f < 0 else float(np.interp(f, np.linspace(0, 1, 4001), _x))
    galoppa = lambda f: 1-ss(2.75, 3.9, fa(f))
    ZF, PF, CARICO = fisica([(.495,.215),(.61,.215),(0,.26),(.12,.26)], T)
    _alza = []
    def alza_(h):                          # quanto la cupola della schiena alza il baricentro, lungo una falcata dell'inseguimento
        if GREZZO[0]: return 0
        if not _alza:
            GREZZO[0] = True; q = np.array([baricentro(i/200*T/TOT)[1] - ZF(i/200) for i in range(201)]); GREZZO[0] = False; q -= np.linspace(0, q[-1]-q[0], 201); _alza.append(q - q.mean())
        return float(np.interp(h % 1, np.linspace(0, 1, 201), _alza[0]))
    def corpo_a(f):
        g, h, t = galoppa(f), fa(f), dal(f); k = lambda v: curva(v, t)
        return dict(x=strada(f), z=g*(-13 + mix((9*cos(2*(h-.93)),), (ZF(h) - alza_(h),), ss(-.1, -.45, t))[0]) + k([(-.3,0),(.05,-3),(.3,-11),(.62,-17),(.95,-6),(2.7,0)]),
                    p=g*mix((rad(4.5*cos(h-.24)),), (PF(h),), ss(-.1, -.45, t))[0] + rad(k([(-.3,0),(.1,-1),(.42,2),(.68,4),(1,1),(2.7,0)])), f=rad(g*mix((4+13*cos(h-.93),), (ARCO(h)*.68,), ss(-.12, -.5, t))[0] + k([(.2,0),(.6,7),(1,2),(2.7,0)])))
    contatti = []
    for i, ((a, d), sp) in enumerate(zip([(.495,.215),(.61,.215),(0,.26),(.12,.26)], (-13,-13,12,12))):
        q = [(c+a, c+a+d) for c in range(-2, 4) if c+a < 3.3]
        q = [(u*T/TOT, v*T/TOT, strada((u+v)/2*T/TOT) + sp*galoppa((u+v)/2*T/TOT)) for u, v in q]
        contatti.append(q + [((3.42,3.56,3.98,4.1)[i]*T/TOT, 99, strada(1) + (10,-12,-14,12)[i])])
else:
    D, T = (640, 1.36) if LUPO else (1150, 1.12)
    SPOSTA, ALZA = (0, 0), ((55, 35) if LUPO else (60, 55)); Q = 15 if LUPO else 22
    CX_, CZ = [(0,0),(.26,-30),(.42,.2*D),(.74,.85*D),(.87,.985*D),(1,D)], None
    CP, CF = [(0,0),(.26,-5),(.37,17),(.48,17),(.6,0),(.72,-17),(.85,-4),(1,0)], [(0,0),(.26,.8),(.42,-.7),(.58,-.25),(.74,.1),(.86,1),(1,0)]
    # In volo: velocita' costante in avanti, 9,81 in giu'. Prima la spinta porta a quella velocita', dopo le zampe la smorzano.
    STACCO, ARRIVO = (.385, .765) if LUPO else (.415, .755); X0, X1 = (.115*D, .905*D) if LUPO else (.25*D, .87*D); Z0, Z1 = (22, 1) if LUPO else (62, 14); GIU, GIU2 = (-50, -46) if LUPO else (-98, -92)
    VOLO = (ARRIVO-STACCO)*T; VX = (X1-X0)/VOLO; VZ = (Z1-Z0)/VOLO + GRAV*VOLO/2; VG = VZ - GRAV*VOLO; H = Z0 + VZ*VZ/(2*GRAV)
    def lega_(t, a, b, xa, xb, va, vb): h = (b-a)*T; e = min(1, max(0, (t-a)/(b-a))); return (2*e**3-3*e*e+1)*xa + (e**3-2*e*e+e)*h*va + (-2*e**3+3*e*e)*xb + (e**3-e*e)*h*vb
    def cx(f): return lega_(f, .10, STACCO, 0, X0, 0, VX) if f < STACCO else X0 + VX*(f-STACCO)*T if f < ARRIVO else lega_(f, ARRIVO, .97, X1, D, VX, 0)
    def cz(f):
        t = (f-STACCO)*T
        return lega_(f, 0, .25, 0, GIU, 0, 0) if f < .25 else lega_(f, .25, STACCO, GIU, Z0, 0, VZ) if f < STACCO else Z0 + VZ*t - GRAV*t*t/2 if f < ARRIVO else lega_(f, ARRIVO, .875, Z1, GIU2, VG, 0) if f < .875 else lega_(f, .875, 1, GIU2, 0, 0, 0)
    corpo_a = pareggia(lambda f: dict(x=cx(f), z=cz(f), p=rad(curva(CP, f) - (0 if LUPO else 4)), f=rad(Q*curva(CF, f))))
    POSE = 32; TEMPO = T
    contatti = [[(-9,.30,0),(ARRIVO-.005,9,D)], [(-9,.32,0),(ARRIVO+.012,9,D)], [(-9,STACCO-.01,0),(.82,9,D)], [(-9,STACCO,0),(.84,9,D)]]

SP = [f'spina{i+1}' for i in range(len(PIEGHE))]; MEZZO = (OSSA[SP[0]][0] + OSSA[SP[-1]][1])/2
SCARTI, SOTTO = [], []; TQ = ('-tq' if 'trequarti' in ALTRO else '') + ('-gr' if 'grande' in ALTRO else '')
def piede(i, f, casa):
    """Dove sta la punta del metatarso, a che punto del passo è."""
    av = i < 2; c = contatti[i]
    for a, b, x in c:
        if a <= f <= b: return np.array([x + casa[0] + SPOSTA[not av], casa[1]]), ((f-a)/(b-a) if b-a < 2 else .4)
    prima = [q for q in c if q[1] < f][-1]; poi = [q for q in c if q[0] > f][0]
    a, b = prima[1], poi[0]; e = (f-a)/(b-a); X = lambda t: corpo_a(t)['x']
    # Rispetto al corpo: parte e arriva con la velocità del terreno, così il tocco non strappa.
    xa, xb = prima[2]-X(a), poi[2]-X(b); h = 1e-3; va, vb = [-(X(t+h)-X(t-h))/(2*h)*(b-a)*q for t, q in ((a, .45 if av else (.75 if LUPO else 1.0)), (b, .45))]   # dietro la zampa resta distesa piu' a lungo
    x = (2*e**3-3*e*e+1)*xa + (e**3-2*e*e+e)*va + (-2*e**3+3*e*e)*xb + (e**3-e*e)*vb
    z = ALZA[not av]*(.45+.55*corre(f))*(math.sin(math.pi*e**.85) if av or LUPO else curva([(0,0),(.12,.62),(.27,1),(.42,.62),(.58,.3),(.8,.2),(1,0)], e)) + max(0, corpo_a(f)['z'])*math.sin(math.pi*e)**.5*(FA == 'balzo')
    return np.array([x + X(f) + casa[0] + SPOSTA[not av], casa[1] + z]), 1 + e

# Quanto sta correndo (1) o e' piantato (0)
corre = (lambda f: 1) if FA == 'corsa' else galoppa if FA == 'presa' else (lambda f: 0)
def busto(f, tutto=False):
    """Per ogni osso: dove comincia e di quanto è girato; per le zampe anche quanto si scostano di lato."""
    c = corpo_a(f); G = {}
    q = np.zeros(2); pt = [q]
    for n, k in zip(SP, PIEGHE):
        d = c['p'] + c['f']*k; G[n] = [q, d, None]; q = q + rot(d, OSSA[n][1]-OSSA[n][0]); pt.append(q)
    via = MEZZO + np.array([c['x'], c['z']]) - (pt[0]+pt[-1])/2
    for n in SP: G[n][0] = G[n][0] + via
    su = lambda b, p: G[b][0] + rot(G[b][1], p - OSSA[b][0])
    def metti(n, d): G[n] = [su(OSSA[n][3], OSSA[n][0]), d, None]
    dp = G[SP[-1]][1]
    if not tutto: return G, su, metti, dp
    ritardo = corpo_a(f-.09)
    allunga = -ss(0, 1, 1)*rad(10 if LUPO else 4)*corre(f)
    if LUPO and FA == 'corsa': allunga = allunga*(1.15 - .45*cos(f-.93))      # si allunga quando il corpo si stende
    metti('collo1', dp*.55 + allunga); metti('collo2', dp*.35 + allunga*1.2); metti('testa', dp*.12 + c['p']*.25 + rad(4 if LUPO else 0)*corre(f))
    if FA == 'corsa' and LUPO:              # la testa pesa: a ogni atterraggio davanti il collo cede un poco, un attimo dopo il colpo
        peso = (CARICO[0](f-.05) + CARICO[1](f-.05) - .58*2)*rad(2.2); metti('collo1', G['collo1'][1] - peso); metti('collo2', G['collo2'][1] - peso*1.2); metti('testa', G['testa'][1] + peso*.3)
    if FA == 'presa':
        k = lambda v: rad(curva(v, dal(f))); giu = k(COLLO); c1 = G['collo1'][1] + giu*.75; c2 = G['collo2'][1] + giu*1.1; te = G['testa'][1]*(1-ss(-.2, 0, dal(f))) + k(CAPO)
        metti('collo1', c1); metti('collo2', c2); metti('testa', te)
    if LUPO:
        apre = 9 if FA == 'corsa' else curva(GOLA_, dal(f)) if FA == 'presa' else curva([(0,-5.5),(.3,-5.5),(.5,30),(.7,32),(.8,-3),(1,-5.5)], f)
        metti('mandibola', G['testa'][1] - rad(apre))
    if LUPO:
        # La coda frusta: ogni osso ripete il precedente un attimo dopo e piu' ampio. Al galoppo sta quasi orizzontale.
        for i in range(5):
            u = OSSA[f'coda{i+1}'][1]-OSSA[f'coda{i+1}'][0]; riposo = math.degrees(ang(u)) % 360
            if FA == 'corsa': d = rad((212,197,187,182,180)[i] - (14,23,31,37,42)[i]*cos(f-.93-(.02,.08,.14,.20,.26)[i]) - riposo) + ritardo['p']
            elif FA == 'presa':
                g = corre(f); t_ = dal(f)-.05*i
                d = g*(rad((212,197,187,182,180)[i] - (14,23,31,37,42)[i]*cos(fa(f)-.93-(.02,.08,.14,.20,.26)[i]) - riposo) + ritardo['p']) - (1-g)*rad(curva([(.2,40),(.55,58),(.9,30),(1.4,22),(2.7,16)], t_)*(.6,.85,1,1.1,1.15)[i])
            else: d = -rad(curva([(0,0),(.2,-6),(.34,12),(.48,38),(.62,54),(.78,60),(.9,34),(1.02,8),(1.15,0)], max(0, f-.035*i))*(.55, .8, 1, 1.12, 1.2)[i]*(1-ss(.93, 1, f)*ss(0, 1, i))) + ritardo['p']*.4
            metti(f'coda{i+1}', d)
        largo = [rad(k)*math.sin(2*math.pi*(f*(1 if FA == 'corsa' else 2)-.12*i))*(1 if FA == 'corsa' else ss(0,.2,f)*ss(1,.85,f)) for i, k in enumerate((3,5,7,8,9))]
        if FA == 'presa': largo = [rad(k)*(corre(f)*math.sin(2*math.pi*(fa(f)-.12*i)) - .9*scossa(f-(.03+.022*i)/TOT)) for i, k in enumerate((3,5,7,8,9))]
        for i in range(5): G[f'coda{i+1}'][2] = [('Z', G[f'coda{j+1}'][0], 0, largo[j]) for j in range(i+1)]
    else:
        d0 = ritardo['p'] - ritardo['f']*.5
        for i in range(2): metti(f'coda{i+1}', d0 + rad(12)*(1 if FA == 'corsa' else .6)*(1 + .5*math.sin(2*math.pi*(f-.15*i))*(FA == 'corsa')))
    if FA == 'presa':
        # Lo strattone: collo e testa girano di lato, il collo prima e la testa piu' forte.
        for n, v in torsione(G, f).items(): G[n][2] = v
    if ORECCHIE:
        r2 = corpo_a(f-.05); r3 = corpo_a(f-.12); via_ = 1 if FA == 'corsa' else curva([(0,.1),(.3,.6),(.6,.7),(.85,.5),(1,.1)], f)
        for s in 'sd': metti(f'orecchio1.{s}', G['testa'][1] + rad(48)*via_ - r2['p']*.8); metti(f'orecchio2.{s}', G['testa'][1] + rad(58)*via_ - r3['p']*2.2 + r3['f']*.3)
    return G, su, metti, dp, c

def sforzo(f):
    """Quanto e' contratto ogni muscolo, da 0 a 1: chi spinge si gonfia mentre il piede e' a terra, chi richiama la zampa subito dopo."""
    if not MUSCOLI: return {}
    D = {}
    for i in range(4):
        c = contatti[i]; z = 'sd'[i%2]; a_terra = next(((f-a)/(b-a) for a, b, _ in c if a <= f <= b and b-a < 2), None)
        if a_terra is None:
            dopo = min((f-b for a, b, _ in c if b < f), default=9); prima = min((a-f for a, b, _ in c if a > f), default=9); u = TEMPO
            spinge = .15 + .45*ss(.05, 0, dopo*u) + .25*ss(.04, 0, prima*u) if min(dopo, prima)*u < 1 else .15; tira = ss(0, .05, dopo*u)*ss(.16, .07, dopo*u)
        else: spinge = max(.40, math.sin(math.pi*min(1, .12+a_terra*.9))**.7); tira = 0
        if any(a <= f <= b and b-a >= 2 for a, b, _ in c): spinge = .25
        if i < 2: D |= {f'mus_spalla.{z}': max(spinge*.9, tira*.8), f'mus_tricipite.{z}': spinge, f'mus_braccio.{z}': max(spinge*.6, tira)}
        else: D |= {f'mus_gluteo.{z}': spinge, f'mus_coscia.{z}': max(spinge, tira*.7), f'mus_polpaccio.{z}': spinge}
    return D
RIPOSO = dict(yaw=0, pitch=0, su=0, giu=0, ciglio=0, pupilla=0)
def batte(x, quando, dura=.13):
    """Un battito di palpebra, in secondi: chiude in fretta, riapre piu' piano."""
    return max(ss(q-dura*.35, q, x)*ss(q+dura*.65, q+dura*.12, x) for q in quando)
def espressione(f):
    """Gradi: su e giu quanto si aprono le palpebre rispetto al riposo; ciglio quanto scende; pitch in alto positivo."""
    dt = math.degrees(busto(f, True)[0]['testa'][1])
    if LUPO:
        if FA == 'presa':
            t = dal(f); k = lambda v: curva(v, t); sc_ = abs(scossa(f)); b = batte(t, (-.9, 2.15))
            e = dict(yaw=0, pitch=-.8*dt*ss(.1,-.1,t) + k([(-.4,-6),(-.05,-16),(.05,-8),(.8,0),(2.2,2),(2.7,0)]) , su=k([(-.6,-2),(-.25,5),(-.03,3),(.04,-15),(.30,-9),(.9,-13),(1.7,-10),(2.1,-2)]) - 6*sc_, giu=k([(-.3,0),(.04,-10),(.4,-5),(1.6,-7),(2.1,-2)]) - 4*sc_, ciglio=k([(-.6,1.6),(-.05,2.6),(.05,3.4),(.5,2.2),(1.0,3.2),(1.7,2.6),(2.3,.8)]), pupilla=k([(-.6,.2),(-.05,.8),(.4,.5),(2.3,.1)]))
            e['yaw'] = 16*(scossa(f+.05/TOT)-scossa(f))          # lo sguardo arriva prima della testa
        elif FA == 'balzo': b = 0; e = dict(yaw=0, pitch=-.7*dt + curva([(0,0),(.3,7),(.6,-14),(.85,-4),(1,0)], f), su=curva([(0,-3),(.25,3),(.55,5),(.78,-13),(1,-3)], f), giu=curva([(0,-2),(.5,0),(.78,-8),(1,-2)], f), ciglio=curva([(0,1),(.25,2.4),(.6,1.8),(.8,3.2),(1,1)], f), pupilla=.5*ss(.1,.5,f)*ss(1,.8,f))
        else:                                                    # corsa: fissa la preda; gli occhi restano fermi mentre la testa beccheggia, e si stringono a ogni impatto
            colpo = max(cos(f-.52), cos(f-.62), 0)**6; b = batte(f*T, (2.62*T,), .16)
            e = dict(yaw=3.5*math.sin(2*math.pi*f*.4), pitch=-.9*dt - 3, su=-3 - 6*colpo + 2*cos(f-.4), giu=-3 - 4*colpo, ciglio=1.8 + 1.3*colpo, pupilla=.35)
    else:                                                        # la lepre in fuga: occhi spalancati, che cercano dietro
        b = batte(f*TEMPO, (3.3*TEMPO,), .11) if FA == 'corsa' else 0
        e = dict(yaw=9 + 5*math.sin(2*math.pi*f*.6), pitch=-.6*dt + 2, su=6, giu=5, ciglio=-1.5, pupilla=.45)
    e['su'] -= b*(CHIUDE[0]+e['su']); e['giu'] -= b*(CHIUDE[1]+e['giu']); return e
CHIUDE = tuple(VISO['s'][n]['corsa'] for n in ('palpsu', 'palpgiu'))
def viso(Dt, e):
    """Le ossa della faccia, partendo da dove sta la testa. yaw positivo = verso sinistra."""
    D = {}; G_ = lambda c, asse, g: Matrix.Translation(c) @ Matrix.Rotation(rad(g), 4, asse) @ Matrix.Translation(-c)
    for z, v in VISO.items():
        c, su_, av_ = v['centro'], v['testa_su'], v['testa_av']; lat = su_.cross(av_); asse = v['sguardo'].cross(v['alto']); q = v['q']
        yaw = e['yaw'] if LUPO else -e['yaw']*q                  # la lepre guarda indietro con tutti e due gli occhi
        D[f'occhio.{z}'] = Dt @ G_(c, su_, yaw) @ G_(c, lat, -e['pitch'])
        D[f'palpsu.{z}'] = Dt @ G_(c, asse, e['su'] + .45*e['pitch']); D[f'palpgiu.{z}'] = Dt @ G_(c, asse, -e['giu'] + .25*e['pitch'])
        D[f'ciglio.{z}'] = Dt @ Matrix.Translation((-su_ + av_*.35 - Vector((0, q*.35, 0)))*(e['ciglio']*K*(1 if LUPO else 2.2)))
    return D
def chiave_viso(e, fot):
    for v in VISO.values(): v['chiave'].value = max(0, min(1, e['pupilla'])); v['chiave'].keyframe_insert('value', frame=fot); [(setattr(k, 'value', max(-.5, min(1, -a/c))), k.keyframe_insert('value', frame=fot)) for n, a, c in (('palpsu', e['su'], CHIUDE[0]), ('palpgiu', e['giu'], CHIUDE[1])) for k in (v[n].data.shape_keys.key_blocks['chiusa'],)]

# ---- curve della presa, in secondi dal morso
COLLO = [(-.5,0),(-.2,9),(0,21),(.14,19),(.45,17),(.8,17),(1.9,15),(2.7,20)]
CAPO = [(-.35,0),(-.16,-6),(0,-27),(.12,-28),(.45,-15),(.8,4),(1.9,2),(2.7,6)]
GOLA_ = [(-.42,9),(-.22,22),(-.07,40),(-.03,40),(.03,20),(2.7,20)]
def scossa(f):
    t = dal(f); return math.sin(2*math.pi*3.1*(t-.92))*ss(.90, 1.06, t)*ss(1.95, 1.6, t)
def torsione(G, f):
    a, b = scossa(f), scossa(f-.03/TOT); c1, c2, te = (G[n][0] for n in ('collo1','collo2','testa')); D = {}
    z1, z2, z3 = ('Z', c1, 0, rad(9*a)), ('Z', c2, 0, rad(10*a)), ('Z', te, 0, rad(17*b)); D['collo1'] = [z1]; D['collo2'] = [z1, z2]
    D['testa'] = D['mandibola'] = [z1, z2, z3, ('X', te, 0, rad(9*b))]; return D
ELAST = {}
def posa_ossa(f):
    G, su, metti, dp, c = busto(f, True)
    for i in range(4):
        z = zampa(i, f, G, su, metti, dp); a = piega_di(i, f); r = z['risolvi'](np.array([a])); cat = z['cat']; av = i < 2
        dist, lim = r['dist'][0], r['lim'][0]; pt3, polso = r['palla'][0], r['polso'][0]
        if dist != lim:                                # non ci arriva: il piede intero viene verso il corpo, le ossa non si allungano
            via = (z['att'] + (polso-z['att'])/dist*lim) - polso; polso = polso + via; pt3 = pt3 + via
        if z['fase'] <= 1: SCARTI.append((abs(dist-lim), ('ant','post')[not av], round(f % 1, 2)))
        d1, d2 = r['d1'][0], r['d2'][0]; tip = pt3 + z['ld']*np.array([math.cos(r['dt'][0]), math.sin(r['dt'][0])])
        SOTTO.append((min(tip[1], pt3[1]) - min(z['casa'][1], 10), ('ant','post')[not av], round(f % 1, 2)))
        for k in ('piega', 'medio', 'attacco'): PIEGA.setdefault((('polso','gomito','spalla') if av else ('tallone','ginocchio','anca'))[('piega','medio','attacco').index(k)], []).append(math.degrees(r[k][0]))
        gin = z['att'] + z['l1']*np.array([math.cos(d1), math.sin(d1)])
        for n, p, d in zip(cat, (z['att'], gin, polso, pt3), (d1, d2, a-math.pi/2, r['dt'][0])): G[n] = [p, wrap(d - ang(OSSA[n][1]-OSSA[n][0])), None]
        largo = rad(0 if av else (3 if LUPO else 9))*math.sin(math.pi*max(0, z['fase']-1))*(1, -1)[i%2]
        for n in cat: G[n][2] = [('X', z['att'], OSSA[cat[0]][2], largo)]
    return G, c

def elastico(n, f):
    if n not in ELAST: return np.zeros(2)
    x = (f % 1 if FA == 'corsa' else min(max(f, 0), 1))*NM; j = min(int(x), NM-1); return ELAST[n][j]*(1-x+j) + ELAST[n][j+1]*(x-j)
def posa(f):
    G, c = posa_ossa(f); G['_viso'] = espressione(f); G['_muscoli'] = sforzo(f)
    for n in OSSA:
        if n.startswith(SPECIALI): G[n] = G[OSSA[n][3]]
    if not MOLLI: return G, c
    for n, (p, _, _) in MOLLI.items():
        o_ = elastico(n, f)
        if FA != 'balzo': fi = 2*math.pi*(4*(f if FA == 'corsa' else fa(f)) + p[0]/85); o_ = o_ + 1.3*corre(f)*np.array([.5*math.cos(fi), math.sin(fi)])   # un'onda leggera d'aria che scorre dalla testa alla coda
        if FA != 'balzo' and n.startswith(('spina', 'collo')): o_ = o_ + np.array([0, max(0, -o_[1])*.35])   # in giu' si schiaccia contro il corpo, in su e' libera
        G['m_'+n] = [G[n][0] + o_, G[n][1], G[n][2]]
    if FA == 'presa':                       # la pelle del collo gira un attimo dopo le ossa
        for n, v in torsione(G, f-.035/TOT).items():
            if 'm_'+n in G: G['m_'+n][2] = v
    u = ORE[2]-ORE[0]; L = np.linalg.norm(u); dt = G['testa'][1]; ur = rot(dt, u/L)
    indietro = 22 + 7*cos(f-.1) if FA == 'corsa' else corre(f)*(22 + 7*cos(fa(f)-.1)) + curva([(-.3,0),(-.05,16),(.1,22),(.5,6),(.9,20),(1.8,18),(2.3,2)], dal(f)) if FA == 'presa' else curva([(0,0),(.22,-6),(.45,18),(.65,24),(.82,2),(1,0)], f)
    for i, s in enumerate('sd'):
        e = [elastico(f'orecchio{j}.{s}', f) for j in (1, 2)]; pi = [math.degrees((ur[0]*v[1]-ur[1]*v[0])/L)*(1 if FA == 'corsa' else .55) for v in e]; giro = G['testa'][2] or []; sbanda = 0 if FA != 'presa' else 16*(scossa(f)-scossa(f-.05/TOT))
        b = OSSA[f'orecchio1.{s}']; a1 = dt + rad(indietro + 3*i + 2.6*pi[0]); q = G['testa'][0] + rot(dt, b[0]-OSSA['testa'][0])
        G[f'orecchio1.{s}'] = [q, a1, giro + [('X', q, b[2], rad((-.35*indietro - 1.1*pi[1])*(1, -1)[i] + sbanda))]]
        G[f'orecchio2.{s}'] = [q + rot(a1, b[1]-b[0]), a1 + rad(.35*indietro + 2.6*pi[1]), G[f'orecchio1.{s}'][2]]
    return G, c

NM = 400 if FA != 'presa' else 2000
def molleggia():
    """Simula le molle: ogni massa sente l'accelerazione vera del suo osso, nel tempo vero della corsa. Al galoppo gira finche' il moto si ripete."""
    g = [posa_ossa(i/NM)[0] for i in range(NM+1)]; h = TEMPO/NM; m = np.exp(-(np.arange(-9, 10)/4)**2); m /= m.sum()
    parti = {n: (n, P(p), hz, sm, 15) for n, (p, hz, sm) in MOLLI.items()}
    for i, s in enumerate('sd'): parti |= {f'orecchio1.{s}': ('testa', ORE[2], 8.5-i, .16, 16), f'orecchio2.{s}': ('testa', ORE[2], 6.6-.7*i, .15, 16)}
    for n, (osso, p, hz, sm, tetto) in parti.items():
        q = np.array([G[osso][0] + rot(G[osso][1], p-OSSA[osso][0]) for G in g])
        if FA == 'corsa': v = np.diff(q, axis=0)/h; v = np.concatenate([v[-10:], v, v[:10]]); a = np.diff(v, axis=0)/h; a = np.stack([np.convolve(a[:,k], m, 'same')[9:9+NM] for k in (0, 1)], 1); giri_ = 8
        else: v = np.gradient(q, h, axis=0); a = np.gradient(v, h, axis=0)[:NM]; a = np.stack([np.convolve(np.pad(a[:,k], 9, 'edge'), m, 'valid') for k in (0, 1)], 1); giri_ = 1
        w = 2*math.pi*hz; x, u = np.zeros(2), np.zeros(2); out = np.zeros((NM+1, 2))
        for _ in range(giri_):
            for i in range(NM): out[i] = x; u = u + h*(-w*w*x - 2*sm*w*u - a[i]); x = x + h*u
        out[NM] = out[0] if FA == 'corsa' else x
        if FA == 'balzo': out *= (1-np.array([ss(.93, 1, i/NM) for i in range(NM+1)]))[:,None]
        d = np.linalg.norm(out, axis=1, keepdims=True); ELAST[n] = out*np.tanh(d/tetto)*tetto/np.maximum(d, 1e-6)
    ga = [[math.degrees(wrap(G[f'orecchio{j}.s'][1]-G['testa'][1])) for G in (posa(i/100)[0] for i in range(101))] for j in (1, 2)]; print('MOLLE, orecchio: base e punta, gradi', [(round(min(v)), round(max(v))) for v in ga])
    print('MOLLE, escursione massima px:', {n: (round(float(np.linalg.norm(v, axis=1).max()), 1)) for n, v in ELAST.items() if not n.endswith('.d')}, 'su 232')

def affonda(i, f):
    """Di quanti pixel sale la scapola rispetto al petto: col peso addosso si', in volo scende."""
    if FA == 'balzo': t = (f-ARRIVO)*T; return 9*math.exp(-t/.16)*ss(0, .05, t) - 2.5*ss(STACCO, STACCO+.06, f)*ss(ARRIVO+.02, ARRIVO, f)
    return (3.4*CARICO[i](f) - 2.2)*1.0 if FA == 'corsa' else corre(f)*(3.4*CARICO[i](fa(f)) - 2.2)
wrap = lambda x: (x + math.pi) % (2*math.pi) - math.pi
PIEGA = {}
def zampa(i, f, G, su, metti, dp):
    """Dove si attacca la zampa, dove vuole la punta del piede, e una funzione che la risolve per qualunque angolo di metacarpo o metatarso."""
    av = i < 2; s = 'sd'[i%2]; cat = [n+'.'+s for n in (('omero','avambraccio','metacarpo','dita_a') if av else ('femore','tibia','metatarso','dita_p'))]
    casa = OSSA[cat[3]][1]; punta, fase = piede(i, f, casa); v = [OSSA[n][1]-OSSA[n][0] for n in cat]; l1, l2, L, ld = map(np.linalg.norm, v)
    if av:
        top = su(petto, OSSA[f'scapola.{s}'][0]); rel = (punta[0] - top[0])/(TERRA*.6 if LUPO else 330)
        metti(f'scapola.{s}', dp*.3 + rad(24)*max(-1, min(1, rel - (.12 if LUPO else .3)))); G[f'scapola.{s}'][0] = G[f'scapola.{s}'][0] + np.array([0, affonda(i, f)*(1 if LUPO else 1.8)])       # il petto affonda fra le scapole
        att = su(f'scapola.{s}', OSSA[cat[0]][0]); tronco = dp
    else: att = su('spina1', OSSA[cat[0]][0]); tronco = G['spina1'][1]
    segno = 1 if v[0][0]*v[1][1]-v[0][1]*v[1][0] > 0 else -1; a0 = ang(v[2]) + math.pi/2; piatto = ang(v[3])
    rr = ROLL_A if av else ROLL_P; meta = rad(curva(rr, fase, 2))
    if FA == 'balzo':
        stacco, arrivo = contatti[i][0][1], contatti[i][1][0]; g0, g1 = (-48, 22) if av else ((-34, 14) if LUPO else (-42, 10))
        if fase == .4: meta = a0 + (rad(curva([(.2,0),(stacco,g0)], f)) if f < .5 else rad(curva([(arrivo,g1),(arrivo+.13,0)], f)))
        else: meta += (a0 + rad(g0) - rad(curva(rr, 1, 2)))*(1-ss(1, 1.4, fase)) + (a0 + rad(g1) - rad(curva(rr, 0, 2)))*ss(1.6, 2, fase)
    if FA == 'presa':
        g1 = 20 if av else 12; ultimo = contatti[i][-1][0]; penultimo = contatti[i][-2][1]
        if fase == .4: meta = a0 + rad(curva([(ultimo,g1),(ultimo+.16/TOT,0)], f))
        elif f > penultimo: meta += (a0 + rad(g1) - rad(curva(rr, 0, 2)))*ss(1.6, 2, fase)
    vola = ss(1, 1.3, fase)*(1-ss(1.72, 2, fase)); su_, in_volo = rad(DITA[0]), rad(DITA[1 if av else 2])
    def risolvi(a):
        m = a - math.pi/2; b = np.minimum(piatto - m, su_)*(1-vola) + in_volo*(1 if av else 1)*vola; dt = m + b
        if vola > 0 and av: dt = m + np.minimum(piatto - m, su_)*(1-vola) - in_volo*vola*ss(1.75, 1.3, fase)      # in volo la mano si chiude sotto il polso
        palla = punta - ld*np.stack([np.cos(dt), np.sin(dt)], 1); polso = palla - L*np.stack([np.cos(m), np.sin(m)], 1)
        d = polso - att; dist = np.linalg.norm(d, axis=1); lim = np.clip(dist, abs(l1-l2)*1.02+1, (l1+l2)*.99)
        al = np.arccos(np.clip((l1*l1+lim*lim-l2*l2)/(2*l1*lim), -1, 1)); d1 = np.arctan2(d[:,1], d[:,0]) - segno*al
        gin = att + l1*np.stack([np.cos(d1), np.sin(d1)], 1); p2 = att + d/dist[:,None]*lim[:,None]; d2 = np.arctan2(p2[:,1]-gin[:,1], p2[:,0]-gin[:,0])
        return dict(palla=palla, polso=polso, dist=dist, lim=lim, d1=d1, d2=d2, dt=dt, piega=wrap(m-d2), medio=wrap(d2-d1)*segno, attacco=wrap(d1-ang(v[0])-tronco))
    return dict(cat=cat, casa=casa, punta=punta, fase=fase, att=att, l1=l1, l2=l2, ld=ld, meta=meta, vola=vola, risolvi=risolvi)

# Per ogni zampa si cerca l'intero movimento migliore: vicino all'intenzione, dentro i limiti, senza scatti.
NF, GR = (160 if FA != 'presa' else 1300), np.radians(np.arange(-135, 101, 2.0)); TAB = {}
def fuori(x, lim): return np.maximum(0, rad(lim[0])-x)**2 + np.maximum(0, x-rad(lim[1]))**2
def cerca():
    costi = np.zeros((4, NF+1, len(GR)))
    for j in range(NF+1):
        G, su, metti, dp = busto(j/NF)
        for i in range(4):
            z = zampa(i, j/NF, G, su, metti, dp); r = z['risolvi'](GR); n = ('polso','gomito','spalla') if i < 2 else ('tallone','ginocchio','anca')
            costi[i,j] = 1.2*(GR-z['meta'])**2 + 60*fuori(r['piega'], LIMITI[n[0]]) + 25*fuori(r['medio'], LIMITI[n[1]]) + 12*fuori(r['attacco'], LIMITI[n[2]]) + (0 if i < 2 or LUPO else 14*z['vola'])*np.maximum(0, (r['polso'][:,1]-z['att'][1]+130)/100)**2 + ((r['dist']-r['lim'])/(z['l1']+z['l2'])*(40 if z['fase'] <= 1 else 6))**2
    passo = 9*(GR[:,None]-GR[None,:])**2
    for i in range(4):
        co = np.concatenate([costi[i,:-1]]*3) if FA == 'corsa' else costi[i]; tot = co[0]; da = []
        for c in co[1:]: q = tot[:,None] + passo; da.append(q.argmin(0)); tot = q.min(0) + c
        k = [int(tot.argmin())]
        for d in da[::-1]: k.append(int(d[k[-1]]))
        a = GR[np.array(k[::-1])]; m = np.exp(-(np.arange(-6, 7)/2.5)**2); m /= m.sum()
        a = np.convolve(np.pad(a, 6, 'edge'), m, 'valid'); TAB[i] = np.append(a[NF:2*NF], a[NF]) if FA == 'corsa' else a
def piega_di(i, f):
    x = (f % 1 if FA == 'corsa' else min(max(f, 0), 1))*NF; j = min(int(x), NF-1); return TAB[i][j]*(1-x+j) + TAB[i][j+1]*(x-j)

RIP = {b.name: b.matrix_local.copy() for b in arm.bones}
def matrici(G):
    """Per ogni osso, lo spostamento nel mondo rispetto alla posa di riposo."""
    D = {}
    for n in OSSA:
        if n.startswith(SPECIALI): continue
        h, d, z = G[n]; a, _, l, pa = OSSA[n]
        M = Matrix.Translation(M3(h, l)) @ Matrix.Rotation(-d, 4, 'Y') @ Matrix.Translation(-M3(a, l))
        for asse, p0, l0, giro in reversed(z or []): c0 = M3(p0, l0); M = Matrix.Translation(c0) @ Matrix.Rotation(giro, 4, asse) @ Matrix.Translation(-c0) @ M
        D[n] = M
    D |= viso(D['testa'], G['_viso'])
    for n, (p, rg, l, pa, g) in MUSCOLI.items():
        k = g*G['_muscoli'][n]; c0 = M3(P(p), l*.35); D[n] = D[pa] @ Matrix.Translation(c0) @ Matrix.Diagonal((1+k*.45, 1+k*1.25, 1-k*.12, 1)) @ Matrix.Translation(-c0)       # si accorcia e si gonfia verso fuori
    return D
def scrivi(D, fot):
    for b in arm.bones:
        n = b.name; pa = OSSA[n][3]; m = D[n] @ RIP[n]
        base = (RIP[pa].inverted() @ RIP[n]).inverted() @ (D[pa] @ RIP[pa]).inverted() @ m if pa else RIP[n].inverted() @ m
        pb = A.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; pb.matrix_basis = base
        pb.keyframe_insert('location', frame=fot); pb.keyframe_insert('rotation_quaternion', frame=fot)
        if n.startswith('mus_'): pb.keyframe_insert('scale', frame=fot)
def applica(f, fot):
    G, c = posa(f); scrivi(matrici(G), fot); chiave_viso(G['_viso'], fot); return c['x']

cerca()
if MOLLI: molleggia()
def cade():
    """L'accelerazione del baricentro mentre nessuna zampa tocca, in multipli della gravita': deve essere -1."""
    h = 1/400*(.3 if FA == 'presa' else 1); voli = []
    for j in range(400):
        f = j*h; ff = [f-h, f, f+h]
        if (FA != 'presa' or .02 < f and dal(f) < -.47) and not any(a <= q <= b for q in ff for c in contatti for a, b, _ in c): voli.append((f, (baricentro(ff[0])[1]-2*baricentro(ff[1])[1]+baricentro(ff[2])[1])/(h*TEMPO)**2/GRAV))
    v = [a for _, a in voli]; print('CADE, in volo, gravita\' = -1:', 'media', round(float(np.mean(v)), 2), 'da', round(min(v), 2), 'a', round(max(v), 2), '| in aria', round(len(v)*h*TEMPO, 3), 's; baricentro sale e scende di cm', round((lambda q: max(q)-min(q))([baricentro(i/200)[1] for i in range(200)])*K*100, 1))
# ---------------------------------------------------------------- scena
SCENA = 'scena' in ALTRO                                  # 60 fotogrammi al secondo, rallentato 2: un fotogramma su due e' la velocita' vera
if SCENA: ALTRO.append('video')
sc = bpy.context.scene; cam = sc.camera; sc.render.fps = 60 if SCENA else 24
giri = 6 if FA == 'corsa' else 1
passo = TEMPO*(120 if SCENA else 24*2.6)                                  # rallentato 2,6 volte, per vedere le pose
N = round(passo*giri) if 'video' in ALTRO else POSE
f_di = lambda i: i/passo if 'video' in ALTRO else i/POSE
ALT = 232 if LUPO else 480
suolo = []
for i in range(-14, 90):
    x0, x1 = (i*.5)*ALT, (i*.5+.5)*ALT
    o = maglia('suolo', [M3((x0,-1), -6*ALT), M3((x1,-1), -6*ALT), M3((x1,-1), 6*ALT), M3((x0,-1), 6*ALT)], [(0,1,2,3)])
    o.data.materials.append(bpy.data.materials.get(f's{i%2}') or materia(f's{i%2}', 1, (.20,.24,.13) if i % 2 else (.235,.275,.155)))
for i in range(N + 1):
    x = applica(f_di(i), i+1)
    cam.location = Vector((x*K, 0, ALT*K*(.62 if FA == 'corsa' else .85))) + Vector((0, -5, .5 if not LUPO else .5)); cam.keyframe_insert('location', frame=i+1)
if 'trequarti' in ALTRO:
    for i in range(N + 1):
        x = corpo_a(f_di(i))['x']; cam.location = Vector((x*K, 0, ALT*K*.6)) + Vector((3.6, -3.2, 1.3)); cam.keyframe_insert('location', frame=i+1)
cam.rotation_euler = (math.pi/2 - math.atan((.5 if not LUPO else .5)/5), 0, 0); cam.data.ortho_scale = ALT*K*(2.75 if FA == 'corsa' else 3.7)
cade()
for i in range(401): posa(i/400)          # misure fitte: le 24 pose della striscia nascondono l'istante del contatto
print('PIEGHE, gradi (0 = dritta, sotto zero = al contrario):', {k: (round(min(v)), round(max(v))) for k, v in PIEGA.items()})
SCARTI.sort(key=lambda s: -s[0]); print('PIEDE che non arriva, px:', [(round(a,1), b, c) for a, b, c in SCARTI[:6]], 'su', ALT)
SOTTO.sort(); print('SOTTO terra, px:', [(round(a,1), b, c) for a, b, c in SOTTO[:4]])

# Scatti: quanto gira ogni osso in un duecentesimo di ciclo.
g = [posa(i/200)[0] for i in range(201)]; sc_ = []
for i in range(200):
    for n in OSSA:
        d = g[i+1][n][1]-g[i][n][1]; sc_.append((abs(math.degrees((d+math.pi) % (2*math.pi)-math.pi)), n, i/200))
sc_.sort(reverse=True); visti = {}
for a, n, t in sc_: visti.setdefault((n.split('.')[0], round(t, 1)), (round(a,1), n, t))
print('SCATTI, gradi:', list(visti.values())[:7])

if SCENA: sc.frame_start, sc.frame_end = 1, N; sc.view_settings.view_transform = 'Standard'; cam.rotation_euler = (math.pi/2 - math.atan(1.3/math.hypot(3.6, 3.2)), 0, math.atan2(3.6, 3.2)) if 'trequarti' in ALTRO else cam.rotation_euler; print('FOTOGRAMMI', N); bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{CHI}-{FA}{TQ}.blend'); sys.stdout.flush(); os._exit(0)
if 'misure' in ALTRO: sys.stdout.flush(); os._exit(0)
# Il corpo tiene il suo volume?
import bmesh
vol = []
for i in range(0, POSE if 'video' not in ALTRO else 1, 3):
    sc.frame_set(i+1); e = corpo.evaluated_get(bpy.context.evaluated_depsgraph_get()); b = bmesh.new(); b.from_mesh(e.to_mesh()); vol.append(b.calc_volume(signed=False)); b.free(); e.to_mesh_clear()
b = bmesh.new(); b.from_mesh(corpo.data); v0 = b.calc_volume(signed=False); print('VOLUME rispetto a fermo: da', round(min(vol)/v0, 3), 'a', round(max(vol)/v0, 3))
if 'trequarti' in ALTRO: cam.rotation_euler = (math.pi/2 - math.atan(1.3/math.hypot(3.6, 3.2)), 0, math.atan2(3.6, 3.2))
sc.view_settings.view_transform = 'Standard'
if 'video' in ALTRO:
    sc.render.resolution_x, sc.render.resolution_y = 960, 600; sc.frame_start, sc.frame_end = 1, N
    sc.render.image_settings.media_type = 'VIDEO'; sc.render.image_settings.file_format = 'FFMPEG'
    sc.render.ffmpeg.format = 'MPEG4'; sc.render.ffmpeg.codec = 'H264'; sc.render.ffmpeg.constant_rate_factor = 'HIGH'
    sc.render.filepath = f'{CART}/{CHI}-{FA}{TQ}.mp4'; bpy.ops.render.render(animation=True)
    bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{CHI}-{FA}{TQ}.blend')
else:
    GRANDE = 'grande' in ALTRO; w, h = (960, 600) if GRANDE else (480, 300); sc.render.resolution_x, sc.render.resolution_y = w, h; pz = []
    for i in ((0, 2, 4, 6, 8, 10) if GRANDE else range(12)):
        sc.frame_set(1 + round(i*POSE/(12 if FA == 'corsa' else 11))); sc.render.filepath = f'{CART}/tmp-{CHI}-{FA}{TQ}.png'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath); a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); pz.append(a.reshape(h, w, 4)); bpy.data.images.remove(im)
    f = np.concatenate([np.concatenate(pz[i:i+2], 1) for i in (4, 2, 0)] if GRANDE else [np.concatenate(pz[i:i+3], 1) for i in (9, 6, 3, 0)], 0)
    im = bpy.data.images.new('striscia', f.shape[1], f.shape[0]); im.pixels.foreach_set(f.ravel()); im.filepath_raw = f'{CART}/{CHI}-{FA}{TQ}.png'; im.file_format = 'PNG'; im.save()
