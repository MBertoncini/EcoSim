"""Ossa e movimento di chi ha gli zoccoli. Uso: blender -b -P moto_ungulati.py -- <cartella dei .blend> <capriolo|camoscio|cinghiale> <passo|corsa|allerta|salto|carica> [video] [trequarti] [misure] [scena]
Da moto.py prende, senza toccarlo, le funzioni che non dipendono dall'animale (gravita', curve, molle dei pesi, viso, muscoli). Qui sta cio' che cambia:
si cammina in punta di dita. Sotto il garretto e il polso ci sono il nodello, che cede sotto il peso, il pastorale e l'unghia, che resta piatta finche' porta e poi si stacca dal tallone."""
import sys, os, math, ast, random
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
from base import *
from mathutils import Matrix, kdtree
CART, CHI, FA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=f'{CART}/{CHI}.blend'); rad = math.radians; LUPO = True      # per il viso: i due occhi guardano insieme
PRENDE = {'rot','ang','P','M3','catena','lega','albero','curva','cos','GRAV','fisica','GREZZO','baricentro','pareggia','sforzo','batte','viso','chiave_viso','wrap','fuori','matrici','scrivi','cade','ruba','molle'}
def eredita(nomi):
    """Esegue qui le definizioni con quei nomi, e solo quelle."""
    for n in ast.parse(open(f'{QUI}/moto.py', encoding='utf8').read()).body:
        nome = n.name if isinstance(n, ast.FunctionDef) else n.targets[0].id if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) else ''
        if nome in nomi: exec(compile(ast.Module([n], []), 'moto.py', 'exec'), globals())

# ---------------------------------------------------------------- le specie, nei pixel della loro foto
SPECIE = dict(
    capriolo=dict(foto=(646, 638, 420), alto=446, spina=[(222,262),(312,242),(408,238),(508,234),(596,236)], collo=[(596,236),(690,190),(764,76)], testa=[(764,76),(888,139)], coda=[(194,252),(184,282)],
        ant=[(584,216),(632,322),(579,386),(578,492),(582,583),(596,616),(621,637)], post=[(252,262),(292,358),(197,484),(205,579),(219,616),(245,637)], lato=(35,34), mand=((34,-18),(126,-30)), ore=((6,34,27),(-34,112,50)), ventre=398, sfere=(350,405), schiena=.85),
    camoscio=dict(foto=(625, 666, 440), alto=476, spina=[(277,242),(365,222),(460,224),(550,228),(628,238)], collo=[(628,238),(688,206),(714,142)], testa=[(714,142),(824,232)], coda=[(262,232),(228,260),(206,288)],
        ant=[(606,222),(660,334),(600,398),(597,500),(602,608),(617,646),(646,665)], post=[(308,258),(354,362),(252,494),(258,602),(273,644),(304,665)], lato=(37,37), mand=((33,-21),(127,-27)), ore=((3.8,31,25),(-13.4,95,54)), ventre=392, sfere=(345,400), schiena=1.0),
    cinghiale=dict(foto=(690, 640, 430), alto=566, spina=[(128,190),(238,162),(358,152),(478,152),(590,172)], collo=[(590,172),(640,182),(676,174)], testa=[(676,174),(892,383)], coda=[(92,160),(67,206),(57,262),(56,312)],
        ant=[(566,172),(628,338),(547,424),(545,530),(547,588),(561,622),(588,639)], post=[(152,236),(212,362),(119,508),(122,586),(141,622),(169,639)], lato=(52,48), mand=((47,-67),(252,-38)), ore=((9.4,74,51),(-12,137,70)), ventre=408, sfere=(355,425), schiena=.55))
D_ = SPECIE[CHI]; F = Foto(*D_['foto']); TERRA, CX = D_['foto'][1:]; K = F.k; ALT = D_['alto']; U = ALT/464          # U: quanto e' grande rispetto al capriolo, in pixel
eredita({'P','M3','rot','ang','cos','wrap','fuori','curva','GRAV','GREZZO','catena'})
PIEGHE = (1, .42, -.35, -1)
OSSA = {}; petto = catena('spina', D_['spina'], None); collo = catena('collo', D_['collo'], petto); catena('testa', D_['testa'], collo); catena('coda', D_['coda'], 'spina1')
CODE = [n for n in OSSA if n.startswith('coda')]
_o, _n = P(D_['testa'][0]), P(D_['testa'][1]); _av = (_n-_o)/np.linalg.norm(_n-_o); _su = np.array([-_av[1], _av[0]]); capo2 = lambda t, u: _o + _av*t + _su*u
OSSA['mandibola'] = (capo2(*D_['mand'][0]), capo2(*D_['mand'][1]), 0, 'testa')
if CHI == 'cinghiale': OSSA['grugno'] = (capo2(238,0), capo2(290,0), 0, 'testa')
ANT_, POST_ = ('scapola','omero','radio','metacarpo','pastorale_a','unghia_a'), ('femore','tibia','metatarso','pastorale_p','unghia_p'); ORE = []
for i, q in enumerate((1, -1)):
    s = 'sd'[i]
    for nomi, pts, l in ((ANT_, D_['ant'], D_['lato'][0]), (POST_, D_['post'], D_['lato'][1])):
        for j, n in enumerate(nomi): OSSA[f'{n}.{s}'] = (P(pts[j]), P(pts[j+1]), q*l, (petto if nomi is ANT_ else 'spina1') if j == 0 else f'{nomi[j-1]}.{s}')
    b, c = D_['ore']; ORE = [capo2(*b[:2]), (capo2(*b[:2])*.55 + capo2(*c[:2])*.45), capo2(*c[:2])]
    for j in (0, 1): OSSA[f'orecchio{j+1}.{s}'] = (ORE[j], ORE[j+1], q*(b[2], (b[2]+c[2])/2)[j], 'testa' if j == 0 else f'orecchio1.{s}')
# ---- parti molli: dove sta la massa, quante oscillazioni al secondo, smorzamento
sp, y0 = D_['spina'], TERRA; pancia = lambda i: ((sp[i][0]+sp[i+1][0])/2, D_['sfere'][0]-15)
MOLLI = {f'spina{i+1}': (pancia(i), (5.4,4.9,4.7,5.1)[i]*(.82 if CHI == 'cinghiale' else 1), .28) for i in range(4)}
MOLLI |= {'collo1': ((D_['collo'][1][0]-20, D_['collo'][1][1]+60*U), 4.8, .28), 'collo2': ((D_['collo'][2][0]-10, D_['collo'][2][1]+55*U), 5.2, .28)}
for q in 'sd': MOLLI |= {f'omero.{q}': ((D_['ant'][1][0]-25, D_['ant'][1][1]+15), 6.6, .32), f'femore.{q}': ((D_['post'][1][0]-30, D_['post'][1][1]-35), 6, .30)}
for i, n in enumerate(CODE): MOLLI[n] = (D_['coda'][i+1], 5.4-.4*i, .28)
for n in MOLLI: OSSA['m_'+n] = (*OSSA[n][:3], n)
# ---- muscoli: si gonfiano quando spingono
MUSCOLI = {}
a_, p_ = D_['ant'], D_['post']; me = lambda a, b, k=.5: (a[0]+(b[0]-a[0])*k, a[1]+(b[1]-a[1])*k)
for i, q in enumerate((1, -1)):
    z = 'sd'[i]; l = D_['lato'][0]*q
    MUSCOLI |= {f'mus_gluteo.{z}': (me(p_[0],p_[1],.25),(48*U,44*U),l,f'femore.{z}',.24), f'mus_coscia.{z}': (me(p_[0],p_[1],.75),(38*U,50*U),l,f'femore.{z}',.28), f'mus_polpaccio.{z}': (me(p_[1],p_[2],.35),(24*U,34*U),l,f'tibia.{z}',.30),
                f'mus_spalla.{z}': (me(a_[0],a_[1],.45),(38*U,56*U),l,f'scapola.{z}',.24), f'mus_tricipite.{z}': (me(a_[1],a_[2],.6),(30*U,34*U),l,f'omero.{z}',.32), f'mus_braccio.{z}': (me(a_[2],a_[3],.25),(18*U,30*U),l,f'radio.{z}',.24)}
for n, (p, rg, l, pa, g) in MUSCOLI.items(): OSSA[n] = (P(p), P((p[0]+10, p[1])), l, pa)
VISO = {}
for i, q in enumerate((1, -1)):
    z = 'sd'[i]; oc = bpy.data.objects[f'occhio.{z}']; VISO[z] = dict(q=q, **{n: Vector(oc[n]) for n in ('centro','sguardo','angoli','alto','testa_su','testa_av')}, chiave=oc.data.shape_keys.key_blocks['pupilla'], **{n: bpy.data.objects[f'{n}.{z}'] for n in ('palpsu', 'palpgiu')})
    c = VISO[z]['centro']; p = np.array([c.x/K, c.z/K])
    for n in ('occhio','palpsu','palpgiu','ciglio'): OSSA[f'{n}.{z}'] = (p, p + np.array([6, 0]), c.y/K, 'testa')
SPECIALI = ('occhio', 'palp', 'ciglio', 'mus_')
arm = bpy.data.armatures.new('ossa'); A = bpy.data.objects.new('ossa', arm); bpy.context.collection.objects.link(A)
bpy.ops.object.select_all(action='DESELECT'); A.select_set(True); bpy.context.view_layer.objects.active = A; bpy.ops.object.mode_set(mode='EDIT')
for n, (a, b, l, pa) in OSSA.items():
    e = arm.edit_bones.new(n); e.head = M3(a, l); e.tail = M3(b, l + (12 if n.startswith('orecchio') else 0)*np.sign(l)); e.roll = 0
    if pa: e.parent = arm.edit_bones[pa]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- pelle
for b in arm.bones: b.use_deform = not b.name.startswith(('mandibola','orecchio','m_','unghia','grugno') + SPECIALI)
corpo = bpy.data.objects[CHI]; bpy.ops.object.select_all(action='DESELECT'); corpo.select_set(True); A.select_set(True); bpy.context.view_layer.objects.active = A
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for b in arm.bones: b.use_deform = True
nomi = [g.name for g in corpo.vertex_groups]; W = [[(nomi[g.group], g.weight) for g in v.groups if g.weight > .02] for v in corpo.data.vertices]
eredita({'lega','albero','molle'}); vuoti = sum(not w for w in W)
if vuoti:
    pieni = kdtree.KDTree(len(W))
    for v, w in zip(corpo.data.vertices, W):
        if w: pieni.insert(v.co, v.index)
    pieni.balance(); W = [w or W[pieni.find(v.co)[1]] for v, w in zip(corpo.data.vertices, W)]
SPINA_ = [n for n in OSSA if n.startswith('spina')]
def stacca(co, w):
    """Il ventre e il petto sono del tronco: un arto si porta dietro solo la pelle che ha vicino, e non quella in mezzo alle zampe."""
    x, z, y = co.x/K+CX, TERRA-co.z/K, abs(co.y/K); p = np.array([co.x/K, co.z/K]); tieni, via = [], 0
    for n, k in w:
        b = n.split('.')[0]
        if b in ('omero','radio','femore','tibia','scapola'):
            a_, b_ = OSSA[n][0], OSSA[n][1]; d_ = b_-a_; t = min(1, max(0, float(np.dot(p-a_, d_)/np.dot(d_, d_)))); d = float(np.linalg.norm(p-a_-d_*t)); l = abs(OSSA[n][2]); r_ = {'omero': 34, 'femore': 50, 'scapola': 60}.get(b, 40)*U
            fondo = ss(D_['ventre']-5*U, D_['ventre']+35*U, z)                         # piu' in basso c'e' solo la zampa
            if b in ('femore', 'tibia'): fondo = max(fondo, ss(OSSA['femore.s'][0][0]+55*U, OSSA['femore.s'][0][0]+5*U, p[0]))      # la natica e' della coscia
            q = max(fondo*ss(.05*l, .35*l, y), ss(r_*1.9, r_*.8, d)*ss(.25*l, .8*l, y)); via += k*(1-q); k *= q
        if k > .01: tieni.append((n, k))
    hx, hz = OSSA['femore.s'][0][0]+CX, TERRA-OSSA['femore.s'][0][1]; nat = .75*ss(hz-15*U, hz+65*U, z)*ss(hx+5*U, hx-45*U, x)*ss(8*U, 28*U, y)*ss(D_['sfere'][1], D_['sfere'][0], z)
    if nat > .02:                                 # la natica segue la coscia, non la coda ne' la schiena
        o_ = 'femore.' + ('s' if co.y > 0 else 'd'); tieni = [(n, k*(1-nat)) for n, k in tieni if n != o_] + [(o_, nat + (1-nat)*sum(k for n, k in tieni if n == o_))]
    if via > .01:
        s_ = sorted((abs((OSSA[n][0][0]+OSSA[n][1][0])/2 - p[0]), n) for n in SPINA_)[:2]; a, b = s_[0][0]+1, s_[1][0]+1
        tieni += [(s_[0][1], via*b/(a+b)), (s_[1][1], via*a/(a+b))]
    return tieni
def ruba(co, w):
    """Muscoli e sopracciglio prendono per se' una parte del peso della pelle che hanno sopra."""
    x, z, y = co.x/K+CX, TERRA-co.z/K, co.y/K; tolto = []
    for n, (p, rg, l, pa, g) in MUSCOLI.items():
        if y*l > 0: k = math.exp(-1.1*(((x-p[0])/rg[0])**2 + ((z-p[1])/rg[1])**2)); tolto += [(n, k)] if k > .04 else []
    for z_, v in VISO.items():
        if co.y*v['q'] > 0:
            k = .85*math.exp(-((co - (v['centro'] + v['alto']*(16*U*K))).length/(11*U*K))**2)
            if k > .04: tolto.append((f'ciglio.{z_}', k))
    t = sum(k for _, k in tolto)
    if not t: return w
    s = min(1, .92/t); return [(n, k*(1-t*s)) for n, k in w] + [(n, k*s) for n, k in tolto]
def tenera(p):
    """Quanto la pelle e' lenta: poco sulla schiena, di piu' su ventre e gola, niente sulle zampe basse e sul muso."""
    x, z = p.x/K+CX, TERRA-p.z/K; a, b = D_['sfere']; g = .10 + (.24 if CHI == 'cinghiale' else .15)*ss(a-110*U, a, z) + .22*ss(sp[-1][0], sp[-1][0]+50, x)*ss(sp[-1][1], a-60, z)
    return min(.62, g)*ss(b+45*U, b, z)*ss(D_['testa'][0][0]+8, D_['testa'][0][0]-30, x)
W = [stacca(v.co, w) for v, w in zip(corpo.data.vertices, W)]
for _ in range(3):                       # si sfuma con i vicini, perche' fra tronco e zampa non resti un gradino
    vic = [[] for _ in W]
    for e in corpo.data.edges: a, b = e.vertices; vic[a].append(b); vic[b].append(a)
    N_ = []
    for i, w in enumerate(W):
        q = {}
        for j, h in [(i, .5)] + [(j, .5/len(vic[i])) for j in vic[i]]:
            for n, k in W[j]: q[n] = q.get(n, 0) + k*h
        N_.append([(n, k) for n, k in q.items() if k > .008])
    W = N_
W = [ruba(v.co, w) for v, w in zip(corpo.data.vertices, W)]
for g in corpo.vertex_groups: g.remove(range(len(W)))
lega(corpo, [molle(w, tenera(v.co)) for v, w in zip(corpo.data.vertices, W)])
def ciuffi(o, su, pesi, t=None):
    """Una ciocca segue tutta intera il punto di pelle da cui nasce; la punta resta un po' indietro."""
    t = t or albero(su); v = o.data.vertices; w = []; rnd = random.Random(4)
    for i in range(0, len(v), 5):
        p = (v[i].co + v[i+1].co)/2; b = pesi[t.find(p)[1]]
        if su is not corpo: w += [b]*5; continue
        g = tenera(p); punta = min(.75, g*1.35 + .06*rnd.random()); w += [molle(b, g)]*2 + [molle(b, (g+punta)/2)]*2 + [molle(b, punta)]
    lega(o, w)
TREE = albero(corpo); ciuffi(bpy.data.objects['ciocche'], corpo, W, TREE)
if 'cresta' in bpy.data.objects: ciuffi(bpy.data.objects['cresta'], corpo, W, TREE)
for i, s in enumerate('sd'):
    o = bpy.data.objects[f'orecchio.{s}']; w = []; u_ = ORE[2]-ORE[0]
    for v in o.data.vertices:
        h = np.dot(np.array([v.co.x/K, v.co.z/K]) - ORE[0], u_)/np.dot(u_, u_); a, b = ss(-.1, .20, h), ss(.3, .75, h); w.append([(n, k) for n, k in (('testa', 1-a), (f'orecchio1.{s}', a*(1-b)), (f'orecchio2.{s}', a*b)) if k > .01])
    lega(o, w); ciuffi(bpy.data.objects[f'ciocche_orecchio.{s}'], o, w)
for o in list(bpy.data.objects):
    n = o.name
    if o.type != 'MESH' or o is corpo or n in ('ciocche','cresta') or n.startswith(('orecchio','ciocche_')): continue
    osso = n if n.startswith(('occhio','palp')) else f'unghia_{n[8]}.{n[-1]}' if n.startswith('zoccolo') else 'mandibola' if n in ('mandibola','zanne_giu') else 'grugno' if n.startswith(('grugno','narice')) and 'grugno' in OSSA else 'testa'
    lega(o, [[(osso, 1)]]*len(o.data.vertices))
# ---- due forme del pelo che si alzano a comando: lo specchio del capriolo e la cresta del cinghiale
FORME = {}
def forma(o, nome, fn):
    if not o.data.shape_keys: o.shape_key_add(name='fermo')
    k = o.shape_key_add(name=nome); k.value = 0; v = o.data.vertices
    for i in range(0, len(v), 5):
        r = (v[i].co + v[i+1].co)/2; g = fn(r)
        if g:
            for j in range(5): k.data[i+j].co = r + g(v[i+j].co - r)
    FORME[nome] = k
if CHI == 'capriolo':
    def apre(r):
        x, y, z = r.x/K+CX, r.y/K, TERRA-r.z/K; d = math.hypot((abs(y)-9)/27, (z-284)/48)
        if d > 1.05 or x > 236: return None
        fuori_ = Vector((-.55, .75*(1 if y > 0 else -1)*(.4+abs(y)/25), .5*(284-z)/45)).normalized(); return lambda q: (q*.25 + fuori_*q.length*1.15)
    forma(bpy.data.objects['ciocche'], 'specchio', apre)
if 'cresta' in bpy.data.objects: forma(bpy.data.objects['cresta'], 'ritta', lambda r: lambda q: Vector((q.x*.45, q.y*1.2, q.z*1.45 + abs(q.x)*.35)))
print('OSSA', len(OSSA), 'punti', len(W), 'rimasti senza osso', vuoti)

# ---------------------------------------------------------------- andature
MASSE = dict(spina1=.20, spina2=.18, spina3=.19, spina4=.21, collo1=.07, collo2=.06, testa=.09)
eredita({'fisica','baricentro','pareggia','sforzo','batte'}); m = lambda v: v/K                     # metri -> pixel
arco = lambda k: (lambda f: k*D_['schiena']*curva([(0,17),(.10,8),(.20,-6),(.32,-11),(.45,-5),(.60,4),(.80,14),(.92,18)], f, 1))
A_PASSO = [(0,17),(.5,0),(.85,-20),(1,-30),(1.25,-62),(1.5,-52),(1.75,-4),(1.92,16)]; P_PASSO = [(0,28),(.5,10),(.85,-10),(1,-22),(1.25,-40),(1.55,-20),(1.85,24)]
A_CORSA = [(0,20),(.4,4),(.8,-24),(1,-42),(1.25,-108),(1.5,-100),(1.72,-26),(1.92,16)]; P_CORSA = [(0,34),(.4,16),(.8,-12),(1,-32),(1.25,-66),(1.5,-52),(1.8,8),(1.94,30)]
ANDATURE = {
    # passo: dietro sinistra, davanti sinistra, dietro destra, davanti destra. Tre piedi a terra, o due.
    ('capriolo','passo'): dict(T=.95, S=m(.76), tocca=[(.25,.62),(.75,.62),(0,.64),(.5,.64)], alza=(62,46), z=-9.5, p=0, arco=lambda f: 1.5*cos(2*f), collo=(-4,-5,3), cenno=2.6),
    ('camoscio','passo'): dict(T=1.0, S=m(.78), tocca=[(.25,.62),(.75,.62),(0,.64),(.5,.64)], alza=(62,48), z=-9.5, p=0, arco=lambda f: 1.5*cos(2*f), collo=(-6,-8,4), cenno=2.4),
    ('cinghiale','passo'): dict(T=.84, S=m(.72), tocca=[(.24,.61),(.74,.61),(0,.62),(.5,.62)], alza=(54,44), z=-11, p=0, arco=lambda f: 1*cos(2*f), collo=(0,1,2), cenno=1.8),
    # corsa: il capriolo a grandi balzi, il camoscio al galoppo, il cinghiale al trotto fitto
    ('capriolo','corsa'): dict(T=.66, S=m(6.1), tocca=[(.63,.10),(.695,.10),(0,.10),(.03,.10)], alza=(150,120), z=-14, p=-1, arco=arco(1), collo=(0,-6,5), cenno=0, davanti=.54, dondola=.55, protende=.55),
    ('camoscio','corsa'): dict(T=.47, S=m(3.9), tocca=[(.42,.135),(.525,.135),(0,.135),(.075,.135)], alza=(135,130), z=-12, p=-1, arco=arco(1.05), collo=(-4,-14,2), cenno=0, davanti=.56, dondola=.75),
    ('cinghiale','corsa'): dict(T=.39, S=m(1.0), tocca=[(0,.44),(.5,.44),(.515,.43),(.015,.43)], alza=(74,60), z=-11, p=0, arco=lambda f: 1.2*cos(2*f), collo=(2,2,3), cenno=1.2, trotto=True),
    ('cinghiale','carica'): dict(T=.41, S=m(3.1), tocca=[(.42,.145),(.52,.145),(0,.145),(.085,.145)], alza=(84,96), z=-6, p=-1.5, arco=arco(1.1), collo=(-3,-3,2), cenno=0, davanti=.60, dondola=.65),
}
GIRA = (CHI, FA) in ANDATURE; CORRE = FA in ('corsa','carica') and not ANDATURE.get((CHI, FA), {}).get('trotto')
lega_ = lambda t, a, b, xa, xb, va, vb: (lambda h, e: (2*e**3-3*e*e+1)*xa + (e**3-2*e*e+e)*h*va + (-2*e**3+3*e*e)*xb + (e**3-e*e)*h*vb)((b-a), min(1, max(0, (t-a)/(b-a))))
SUOLO = lambda x: 0
if GIRA:
    G_ = ANDATURE[CHI, FA]; T, S = G_['T'], G_['S']; TOCCA = G_['tocca']; ALZA = [v*U for v in G_['alza']]; TEMPO = T
    ZF, PF, CARICO = fisica(TOCCA, T, G_.get('davanti', .56)); corpo_a = pareggia(lambda f: dict(x=S*f, z=G_['z']*U + ZF(f), p=rad(G_['p']) + PF(f)*G_.get('dondola', 1), f=rad(G_['arco'](f))), True)
    contatti = [[(c+a, c+a+d, (S*(c+a+d/2) + ((22,22,10,10) if CORRE else (-8,-8,10,10))[i]*U, 0)) for c in range(-3, 14)] for i, (a, d) in enumerate(TOCCA)]
    ROLL_A, ROLL_P = (A_CORSA, P_CORSA) if CORRE else (A_PASSO, P_PASSO); POSE = 24
elif FA == 'allerta':
    # Il capriolo bruca basso; coglie qualcosa; alza la testa di scatto, orecchie avanti, lo specchio si apre; batte una zampa e resta teso.
    TEMPO = T = 4.6; s_ = lambda t: t/T; ALZA = (58*U, 0); POSE = 24
    contatti = [[(-9, s_(2.95), (44*U, 0)), (s_(3.20), 9, (30*U, 0))], [(-9, 9, (-20*U, 0))], [(-9, 9, (-8*U, 0))], [(-9, 9, (26*U, 0))]]
    CARICO = [lambda f: .5]*4; ROLL_A, ROLL_P = A_PASSO, P_PASSO
    corpo_a = lambda f: (lambda t: dict(x=curva([(0,16),(1.1,18),(1.55,-7),(2.2,-4),(4.6,-3)], t), z=curva([(0,-34),(1.1,-35),(1.5,3),(1.7,1),(2.9,1),(3.05,-2),(3.25,1),(4.6,0)], t) + 1.1*math.sin(2*math.pi*t/2.1), p=rad(curva([(0,-7.5),(1.1,-7.8),(1.5,1.2),(1.8,.6),(4.6,.4)], t)), f=rad(curva([(0,3),(1.1,3),(1.5,-3),(4.6,-2)], t))))(f*T)
elif FA == 'salto':
    # Il camoscio: si raccoglie, spinge con i dietro, vola con le zampe raccolte, tocca davanti su una roccia piu' alta e ci porta sotto i dietro.
    TEMPO = T = 2.1; D, H_ = m(2.7), m(.45); ALZA = (70*U, 70*U); POSE = 24; s_ = lambda t: t/T; ROLL_A, ROLL_P = A_CORSA, P_CORSA
    t0, t1 = .74, 1.24; VX = .82*D/(t1-t0); X0 = .09*D; X1 = X0 + VX*(t1-t0); Z0, Z1 = 34*U, H_ + 6*U; VZ = (Z1-Z0)/(t1-t0) + GRAV*(t1-t0)/2; VG = VZ - GRAV*(t1-t0); GIU, GIU2 = -92*U, H_ - 74*U
    def cx(t): return lega_(t, .30, t0, 0, X0, 0, VX) if t < t0 else X0 + VX*(t-t0) if t < t1 else lega_(t, t1, 1.62, X1, D, VX, 0)
    def cz(t): return lega_(t, .05, .52, 0, GIU, 0, 0) if t < .52 else lega_(t, .52, t0, GIU, Z0, 0, VZ) if t < t0 else Z0 + VZ*(t-t0) - GRAV*(t-t0)**2/2 if t < t1 else lega_(t, t1, t1+.17, Z1, GIU2, VG, 0) if t < t1+.17 else lega_(t, t1+.17, 1.95, GIU2, H_, 0, 0)
    corpo_a = pareggia(lambda f: (lambda t: dict(x=cx(t), z=cz(t), p=rad(curva([(0,0),(.5,-3),(.64,13),(.76,19),(.98,3),(1.24,-10),(1.40,-6),(1.7,1),(2.1,0)], t)), f=rad(curva([(0,0),(.5,13),(.74,-11),(.98,-3),(1.24,10),(1.42,14),(1.8,2),(2.1,0)], t))))(f*T))
    contatti = [[(-9, s_(.60), (0, 0)), (s_(t1-.004), 9, (D, H_))], [(-9, s_(.625), (0, 0)), (s_(t1+.03), 9, (D, H_))], [(-9, s_(t0-.012), (0, 0)), (s_(t1+.115), 9, (D, H_))], [(-9, s_(t0), (0, 0)), (s_(t1+.14), 9, (D, H_))]]
    CARICO = [lambda f: .5]*4
CORRE_ = 1 if CORRE else 0
SP = [f'spina{i+1}' for i in range(4)]; MEZZO = (OSSA[SP[0]][0] + OSSA[SP[-1]][1])/2; SCARTI, SOTTO, PIEGA = [], [], {}
# ---- intenzioni dell'unghia e del pastorale, in gradi rispetto a come stanno da fermi. Sotto zero: il tallone si alza, la punta va indietro.
UNGHIA = [(0,3),(.08,0),(.70,0),(.88,-20),(1,-48)]; PASTO = [(.70,0),(.88,-8),(1,-30)]
LIMITI = dict(polso=(-128, 12), garretto=(12, 128), ginocchio=(26, 142), gomito=(18, 128), anca=(-62, 58), spalla=(-62, 62))
NF = 160 if GIRA else 420; GR = np.radians(np.arange(-132, 61, 1.5)); TAB = {}
def carico(i, f): return CARICO[i](f)
def cede(i, f, fase):
    """Di quanto scende il nodello: segue il peso che la zampa sta portando."""
    if GIRA: return min(20, 7*max(0, carico(i, f)-.18)*(1.4 if not CORRE else 1))
    if FA == 'salto':
        t = f*T; c = contatti[i]; via, giu = c[0][1]*T, c[1][0]*T; return 22*ss(.3, .52, t)*ss(via, via-.12, t) + (26*math.exp(-max(0, t-giu-.05)/.16)*ss(giu, giu+.05, t) if t > giu else 0)
    return 0
def piede(i, f):
    """La corona, cioe' dove il pastorale entra nell'unghia; a che punto del passo e' (0..1 poggia, 1..2 vola); la rotazione dell'unghia finche' poggia."""
    s = 'sd'[i%2]; un = OSSA[f'unghia_{"ap"[i >= 2]}.{s}']; punta0, v = un[1], un[1]-un[0]; c = contatti[i]
    # In corsa la zampa davanti si allunga e poi si ritrae verso terra prima di toccare: per questo arriva con piu' velocita' all'indietro.
    def a_terra(x, z, fase): d = rad(curva(UNGHIA, min(1, fase))); return np.array([punta0[0] + x, max(0, punta0[1]) + z]) - rot(d, v), d
    for a, b, (x, z) in c:
        if a <= f <= b:
            fase = (f-a)/(b-a) if b-a < 2 else (.4 if b > 8 and a < -8 else .4 + .6*ss(b-.16/T, b, f) if b < 8 else .4*ss(a, a+.12/T, f)); q, d = a_terra(x, z, fase); return q, fase, d
    prima = [q for q in c if q[1] < f][-1]; poi = [q for q in c if q[0] > f][0]; a, b = prima[1], poi[0]; e = (f-a)/(b-a); X = lambda t: corpo_a(t)['x']; av = i < 2
    q0, d0 = a_terra(*prima[2], 1); q1, _ = a_terra(*poi[2], 0); h = 1e-3
    xa, xb = q0[0]-X(a), q1[0]-X(b); va, vb = [-(X(t+h)-X(t-h))/(2*h)*(b-a)*k for t, k in ((a, .32 if av else (.30 if CORRE else .8)), (b, .45 if not CORRE else G_.get('protende', .85) if av else .35))]
    x = (2*e**3-3*e*e+1)*xa + (e**3-2*e*e+e)*va + (-2*e**3+3*e*e)*xb + (e**3-e*e)*vb; su = math.sin(math.pi*e**.85) if av or not CORRE else curva([(0,0),(.14,.6),(.30,1),(.48,.72),(.66,.42),(.84,.22),(1,0)], e)
    z = q0[1]*(1-ss(0,.5,e)) + q1[1]*ss(0,.5,e) + ALZA[not av]*su
    if FA == 'salto': z = q0[1] + (q1[1]-q0[1])*e + ALZA[not av]*su + max(0, corpo_a(f)['z'] - H_*e)*math.sin(math.pi*e)**.6
    if CORRE: z += max(0, corpo_a(f)['z'] - G_['z']*U)*math.sin(math.pi*e)
    return np.array([x + X(f), z]), 1+e, d0
def testa_a(f, c, dp):
    """Gradi di collo basso, collo alto e testa."""
    t = f*TEMPO
    if GIRA:
        a, b, h = G_['collo']; n = G_['cenno']*cos(2*(f-.12)); a, b, h = a + n, b + n*.6, h - n*.6
        if CORRE: g = math.degrees(dp); a, b, h = a - .45*g, b - .25*g, h + .0*g; peso = (carico(0, f-.05)+carico(1, f-.05)-1.1)*1.6; a, b, h = a - peso, b - peso*.6, h + peso*.5
        if FA == 'carica':                                   # ogni tre falcate la zannata: la testa parte da sotto e sale di colpo
            u = (f - 1.62) % 3; q = curva([(-.0,0),(.22,-7),(.36,-9),(.52,30),(.62,34),(.85,12),(1.2,0),(3,0)], u); a, b, h = a + .45*q, b + .45*q, h + .75*q
        return a, b, h
    if FA == 'allerta':
        k = lambda v: curva(v, t); morso = 2.6*math.sin(2*math.pi*t*1.7)*ss(1.05, .85, t)
        return k([(0,-70),(.5,-73),(1.05,-70),(1.44,2),(1.58,9),(1.9,6),(4.6,5)]) + morso, k([(0,-20),(1.05,-20),(1.47,4),(1.65,6),(4.6,4)]) + morso*.5, k([(0,8),(1.05,8),(1.35,-4),(1.6,-5),(1.9,-3),(4.6,-3)])
    k = lambda v: curva(v, t); g = math.degrees(dp)
    return k([(0,0),(.5,-14),(.74,-8),(1.0,-6),(1.24,2),(1.42,-20),(1.8,2),(2.1,0)]) - .5*g, k([(0,0),(.5,-6),(.74,-10),(1.24,-2),(1.42,-10),(2.1,0)]) - .3*g, k([(0,0),(.35,-10),(.5,-4),(.74,6),(1.0,-4),(1.24,-12),(1.45,4),(1.8,0),(2.1,0)])
def busto(f, tutto=False):
    c = corpo_a(f); G = {}; q = np.zeros(2); pt = [q]
    for n, k in zip(SP, PIEGHE): d = c['p'] + c['f']*k; G[n] = [q, d, None]; q = q + rot(d, OSSA[n][1]-OSSA[n][0]); pt.append(q)
    via = MEZZO + np.array([c['x'], c['z']]) - (pt[0]+pt[-1])/2
    for n in SP: G[n][0] = G[n][0] + via
    su = lambda b, p: G[b][0] + rot(G[b][1], p - OSSA[b][0])
    def metti(n, d): G[n] = [su(OSSA[n][3], OSSA[n][0]), d, None]
    dp = G[SP[-1]][1]
    if not tutto: return G, su, metti, dp
    a, b, h = testa_a(f, c, dp); base_ = dp*.8; metti('collo1', base_ + rad(a)); metti('collo2', base_*.8 + rad(a+b)); metti('testa', base_*.25 + rad((a+b)*(.72 if FA == 'allerta' else .35) + h))
    t = f*TEMPO; mast = 0
    if FA == 'allerta': mast = 5*max(0, math.sin(2*math.pi*t*1.7))*ss(1.05, .85, t)
    elif FA == 'carica': mast = 7
    elif CORRE: mast = 2.5 + 1.5*cos(f-.1)
    metti('mandibola', G['testa'][1] - rad(mast))
    if 'grugno' in OSSA: metti('grugno', G['testa'][1] + rad(5*math.sin(2*math.pi*t*4.3)*(.5+.5*math.sin(2*math.pi*t*.7)) + (8 if FA == 'carica' else 0)))
    r = corpo_a(f-.08/TEMPO*(.6)); alta = {'capriolo': 24*(CORRE_ or ss(1.4, 1.8, t)*(FA == 'allerta')), 'camoscio': 34*CORRE_ + (26*ss(.5,.8,t)*ss(2,1.5,t) if FA == 'salto' else 0), 'cinghiale': 78 if FA == 'carica' else 46 if FA == 'corsa' else 6}[CHI]
    for i, n in enumerate(CODE):
        onda = (11 if GIRA else 4)*math.sin(2*math.pi*(f*(2 if FA in ('passo','corsa') and not CORRE else 1)-.14*i))*(.5+.35*i); metti(n, r['p']*.7 - rad(alta*(1-.16*i) + onda))
    lat = [rad((4+3*i)*math.sin(2*math.pi*(f*(1 if GIRA else 2)-.13*i))) for i in range(len(CODE))]
    for i in range(len(CODE)): G[CODE[i]][2] = [('Z', G[CODE[j]][0], 0, lat[j]) for j in range(i+1)]
    if FA == 'allerta':                              # si volta verso il rumore: il collo prima, la testa di piu'
        g = curva([(1.7,0),(2.0,-19),(2.7,-17),(3.3,-17),(3.7,9),(4.6,8)], t); c1, c2, te = (G[n][0] for n in ('collo1','collo2','testa')); z1, z2, z3 = ('Z', c1, 0, rad(g*.3)), ('Z', c2, 0, rad(g*.35)), ('Z', te, 0, rad(g*.6))
        G['collo1'][2], G['collo2'][2] = [z1], [z1, z2]; G['testa'][2] = G['mandibola'][2] = [z1, z2, z3]
    return G, su, metti, dp, c
def affonda(i, f): return (3.2*carico(i, f) - 2.4)*U*(1.6 if CORRE else 1) if GIRA else 0
def zampa(i, f, G, su, metti, dp):
    av = i < 2; s = 'sd'[i%2]; cat = [n+'.'+s for n in ((ANT_[1:]) if av else POST_)]; corona, fase, piatta = piede(i, f); v = [OSSA[n][1]-OSSA[n][0] for n in cat]; l1, l2, L, lp, lu = map(np.linalg.norm, v)
    if av:
        top = su(petto, OSSA[f'scapola.{s}'][0]); riposo = OSSA[cat[4]][0][0] - OSSA[f'scapola.{s}'][0][0]; rel = (corona[0]-top[0]-riposo)/(.55*ALT)
        metti(f'scapola.{s}', dp*.35 + rad(19)*max(-1, min(1, rel))); G[f'scapola.{s}'][0] = G[f'scapola.{s}'][0] + np.array([0, affonda(i, f)]); att = su(f'scapola.{s}', OSSA[cat[0]][0]); tronco = dp
    else: att = su('spina1', OSSA[cat[0]][0]); tronco = G['spina1'][1]
    segno = 1 if v[0][0]*v[1][1]-v[0][1]*v[1][0] > 0 else -1; a0 = ang(v[2]) + math.pi/2; rr = ROLL_A if av else ROLL_P; meta = rad(curva(rr, fase, 2))
    if not GIRA and fase <= 1:                                   # fermo: la zampa sta come sta; poi si prepara a staccarsi
        meta = a0 + (rad(curva(rr, 1, 2)) - a0)*ss(.55, 1, fase) + (rad(curva(rr, 0, 2)) - a0)*ss(.4, 0, fase)
    vola = ss(1, 1.22, fase)*(1-ss(1.74, 1.98, fase)); forte = 1 if CORRE or FA == 'salto' else .62; giu = rad(cede(i, f, fase)) if fase <= 1 else 0
    fp, fu = (rad(-46*forte), rad(-22*forte)) if av else (rad(-34*forte), rad(-18*forte)); rp0, rm0 = ang(v[3]), ang(v[2]); past = rad(curva(PASTO, min(1, fase))) if fase <= 1 else rad(PASTO[-1][1])*(1-ss(1.3, 1.8, fase)); un = piatta if fase <= 1 else piatta*(1-ss(1.3, 1.85, fase)) + rad(4)*ss(1.8, 2, fase)
    def risolvi(a):
        gira_ = a - a0; pa = (past + giu)*(1-vola) + (gira_ + fp)*vola; uu = un*(1-vola) + (gira_ + fp + fu)*vola; dpa = rp0 + pa; dm = a - math.pi/2
        nod = corona - lp*np.stack([np.cos(dpa), np.sin(dpa)], 1); polso = nod - L*np.stack([np.cos(dm), np.sin(dm)], 1); d = polso - att; dist = np.linalg.norm(d, axis=1); lim = np.clip(dist, abs(l1-l2)*1.02+1, (l1+l2)*.992)
        al = np.arccos(np.clip((l1*l1+lim*lim-l2*l2)/(2*l1*lim), -1, 1)); d1 = np.arctan2(d[:,1], d[:,0]) - segno*al; gin = att + l1*np.stack([np.cos(d1), np.sin(d1)], 1); p2 = att + d/dist[:,None]*lim[:,None]; d2 = np.arctan2(p2[:,1]-gin[:,1], p2[:,0]-gin[:,0])
        return dict(nod=nod, polso=polso, dist=dist, lim=lim, d1=d1, d2=d2, dm=dm, pa=pa, uu=np.broadcast_to(uu, a.shape), piega=wrap(dm-d2), medio=wrap(d2-d1)*segno, attacco=wrap(d1-ang(v[0])-tronco))
    return dict(cat=cat, corona=corona, fase=fase, att=att, l1=l1, l2=l2, meta=meta, vola=vola, v=v, risolvi=risolvi)
def cerca():
    """Per ogni zampa l'intero movimento migliore: vicino all'intenzione, dentro i limiti, senza scatti."""
    costi = np.zeros((4, NF+1, len(GR)))
    for j in range(NF+1):
        G, su, metti, dp = busto(j/NF)
        for i in range(4):
            z = zampa(i, j/NF, G, su, metti, dp); r = z['risolvi'](GR); n = ('polso','gomito','spalla') if i < 2 else ('garretto','ginocchio','anca')
            costi[i,j] = 1.2*(GR-z['meta'])**2 + 60*fuori(r['piega'], LIMITI[n[0]]) + 25*fuori(r['medio'], LIMITI[n[1]]) + 30*fuori(r['attacco'], LIMITI[n[2]]) + ((r['dist']-r['lim'])/(z['l1']+z['l2'])*(60 if z['fase'] <= 1 else 10))**2
    passo = 9*(GR[:,None]-GR[None,:])**2*(1 if GIRA else (NF/160/T*.5))
    for i in range(4):
        co = np.concatenate([costi[i,:-1]]*3) if GIRA else costi[i]; tot = co[0]; da = []
        for c in co[1:]: q = tot[:,None] + passo; da.append(q.argmin(0)); tot = q.min(0) + c
        k = [int(tot.argmin())]
        for d in da[::-1]: k.append(int(d[k[-1]]))
        a = GR[np.array(k[::-1])]; m_ = np.exp(-(np.arange(-6, 7)/2.5)**2); m_ /= m_.sum(); a = np.convolve(np.pad(a, 6, 'edge'), m_, 'valid'); TAB[i] = np.append(a[NF:2*NF], a[NF]) if GIRA else a
def tabella(t, n, f): x = (f % 1 if GIRA else min(max(f, 0), 1))*n; j = min(int(x), n-1); return t[j]*(1-x+j) + t[j+1]*(x-j)
ELAST = {}; NM = 400 if GIRA else 1200
def posa_ossa(f):
    G, su, metti, dp, c = busto(f, True)
    for i in range(4):
        z = zampa(i, f, G, su, metti, dp); a = tabella(TAB[i], NF, f); r = z['risolvi'](np.array([a])); av = i < 2; cat = z['cat']; dist, lim = r['dist'][0], r['lim'][0]; nod, polso, corona = r['nod'][0], r['polso'][0], z['corona']
        if dist != lim: via = z['att'] + (polso-z['att'])/dist*lim - polso; nod, polso, corona = nod+via, polso+via, corona+via
        if z['fase'] <= 1: SCARTI.append((abs(dist-lim), ('ant','post')[not av], round(f % 1, 2)))
        d1, d2 = r['d1'][0], r['d2'][0]; gin = z['att'] + z['l1']*np.array([math.cos(d1), math.sin(d1)]); uu, pa = float(r['uu'][0]), float(r['pa'][0])
        for k, n in zip(('piega','medio','attacco'), ('polso','gomito','spalla') if av else ('garretto','ginocchio','anca')): PIEGA.setdefault(n, []).append(math.degrees(r[k][0]))
        PIEGA.setdefault('nodello ' + ('davanti' if av else 'dietro'), []).append(math.degrees(wrap(ang(z['v'][3])+pa - r['dm'][0]))); PIEGA.setdefault('ultimo '+'as sd ps pd'.split()[i], []).append(0)
        v = z['v']; punta = corona + rot(uu, v[4]); tacco = corona + rot(uu, np.array([v[4][0]-30*U, v[4][1]])); SOTTO.append((min(punta[1], tacco[1]) - SUOLO(punta[0]), ('ant','post')[not av], round(f % 1, 2)))
        for n, p, d in zip(cat, (z['att'], gin, polso, nod, corona), (wrap(d1-ang(v[0])), wrap(d2-ang(v[1])), wrap(r['dm'][0]-ang(v[2])), pa, uu)): G[n] = [p, float(d), None]
        largo = rad(0 if av else 4*(1.6 if CORRE else .5))*math.sin(math.pi*max(0, z['fase']-1))*(1, -1)[i%2]; dentro = rad(-2.5 if av else -2)*(1, -1)[i%2]*(1 if GIRA else 0)      # in cammino i piedi vengono un po' sotto il corpo
        for n in cat: G[n][2] = [('X', z['att'], OSSA[cat[0]][2], largo + dentro)]
    return G, c
def espressione(f):
    t = f*TEMPO; dt = math.degrees(busto(f, True)[0]['testa'][1])
    if FA == 'allerta':
        k = lambda v: curva(v, t); b = batte(t, (.55, 2.35), .14); e = dict(yaw=k([(0,0),(1.0,0),(1.12,10),(1.6,-16),(2.0,-4),(2.7,-6),(3.3,-6),(3.45,16),(3.8,3),(4.6,3)]), pitch=k([(0,4),(1.0,6),(1.15,20),(1.5,2),(4.6,0)]), su=k([(0,-9),(.95,-9),(1.12,6),(2.4,4),(4.6,3)]), giu=k([(0,-6),(.95,-6),(1.12,4),(4.6,3)]), ciglio=k([(0,.6),(1.1,-1.6),(4.6,-1)]), pupilla=k([(0,0),(1.05,0),(1.4,.8),(4.6,.6)]))
    elif FA == 'passo': b = batte(f, (1.35, 3.6), .15); e = dict(yaw=5*math.sin(2*math.pi*f*.31), pitch=-.7*dt, su=-3, giu=-2, ciglio=.3, pupilla=.1)
    elif FA == 'salto': b = batte(t, (1.32,), .16); e = dict(yaw=0, pitch=-.6*dt + curva([(0,0),(.4,8),(1.0,-8),(1.3,-6),(2.1,0)], t), su=curva([(0,-2),(.45,4),(1.1,3),(1.3,-12),(1.6,-3),(2.1,-2)], t), giu=0, ciglio=curva([(0,.3),(.5,1.8),(1.3,2.6),(2.1,.3)], t), pupilla=.3)
    elif FA == 'carica': b = batte(f, (2.3,), .2); e = dict(yaw=0, pitch=-.75*dt + 5, su=-5, giu=-5, ciglio=3.2, pupilla=.45)
    else: b = batte(f, (2.6,), .2); e = dict(yaw=(-7 if CHI != 'cinghiale' else 0) + 3*math.sin(2*math.pi*f*.4), pitch=-.7*dt, su=4 if CHI != 'cinghiale' else -3, giu=3 if CHI != 'cinghiale' else -2, ciglio=.2, pupilla=.5)
    e['su'] -= b*(CHIUDE[0]+e['su']); e['giu'] -= b*(CHIUDE[1]+e['giu']); return e
CHIUDE = tuple(VISO['s'][n]['corsa'] for n in ('palpsu', 'palpgiu')); eredita({'viso','chiave_viso','matrici','scrivi','cade'})
def elastico(n, f): return tabella(ELAST[n], NM, f) if n in ELAST else np.zeros(2)
def posa(f):
    G, c = posa_ossa(f); G['_viso'] = espressione(f); G['_muscoli'] = sforzo(f); t = f*TEMPO
    for n in OSSA:
        if n.startswith(SPECIALI): G[n] = G[OSSA[n][3]]
    for n in MOLLI:
        o_ = elastico(n, f)
        if n.startswith(('spina','collo')): o_ = o_ + np.array([0, max(0, -o_[1])*.3])
        G['m_'+n] = [G[n][0] + o_, G[n][1], G[n][2]]
    u = ORE[2]-ORE[0]; L = np.linalg.norm(u); dt = G['testa'][1]; ur = rot(dt, u/L); giro = G['testa'][2] or []
    fermo = {'passo': lambda i: 6 + 7*math.sin(2*math.pi*(f*.37 + .43*i)), 'corsa': lambda i: (34 if CHI != 'cinghiale' else 20) + 4*cos(f-.1), 'carica': lambda i: 40, 'salto': lambda i: curva([(0,2),(.45,-8),(.74,20),(1.24,14),(1.6,4),(2.1,0)], t),
             'allerta': lambda i: curva([(0,14),(.95,14),(1.08,-6),(1.5,-14),(2.9,-14),(3.4,-13),(3.6,22 if i else -12),(4.6,20 if i else -12)], t) + (6*math.exp(-((t-.45)/.05)**2) if i else 0)}[FA]
    for i, s in enumerate('sd'):
        pi = [math.degrees((ur[0]*w[1]-ur[1]*w[0])/L) for w in (elastico(f'orecchio{j}.{s}', f) for j in (1, 2))]; ind = fermo(i); b = OSSA[f'orecchio1.{s}']; a1 = dt + rad(ind + 1.6*pi[0]); q = G['testa'][0] + rot(dt, b[0]-OSSA['testa'][0])
        G[f'orecchio1.{s}'] = [q, a1, giro + [('X', q, b[2], rad(-.25*ind*(1, -1)[i]))]]; G[f'orecchio2.{s}'] = [q + rot(a1, b[1]-b[0]), a1 + rad(.22*ind + 1.8*pi[1]), G[f'orecchio1.{s}'][2]]
    return G, c
def molleggia():
    """Ogni massa molle sente l'accelerazione vera del suo osso, nel tempo vero."""
    g = [posa_ossa(i/NM)[0] for i in range(NM+1)]; h = TEMPO/NM; w_ = max(4, .012/h); r_ = int(w_*2.3); m_ = np.exp(-(np.arange(-r_, r_+1)/w_)**2); m_ /= m_.sum(); parti = {n: (n, P(p), hz, sm, 14*U) for n, (p, hz, sm) in MOLLI.items()}
    for i, s in enumerate('sd'): parti |= {f'orecchio1.{s}': ('testa', ORE[2], (8.5-i)*(1.25 if CHI == 'cinghiale' else 1), .2, 13*U), f'orecchio2.{s}': ('testa', ORE[2], 7-.7*i, .2, 13*U)}
    for n, (osso, p, hz, sm, tetto) in parti.items():
        q = np.array([G[osso][0] + rot(G[osso][1], p-OSSA[osso][0]) for G in g]); liscia = lambda a: np.stack([np.convolve(np.pad(a[:,k], r_, 'wrap' if GIRA else 'edge'), m_, 'valid') for k in (0, 1)], 1)
        if GIRA: v = np.diff(q, axis=0)/h; a = liscia(np.diff(np.concatenate([v[-1:], v]), axis=0)/h); giri_ = 8
        else: v = np.gradient(q, h, axis=0); a = liscia(np.gradient(v, h, axis=0)[:NM]); giri_ = 1
        w = 2*math.pi*hz; x, u = np.zeros(2), np.zeros(2); out = np.zeros((NM+1, 2))
        for _ in range(giri_):
            for i in range(NM): out[i] = x; u = u + h*(-w*w*x - 2*sm*w*u - a[i]); x = x + h*u
        out[NM] = out[0] if GIRA else x; d = np.linalg.norm(out, axis=1, keepdims=True); ELAST[n] = out*np.tanh(d/tetto)*tetto/np.maximum(d, 1e-6)
    print('MOLLE, escursione massima px:', {n: round(float(np.linalg.norm(v, axis=1).max()), 1) for n, v in ELAST.items() if not n.endswith('.d')}, 'su', ALT)
RIP = {b.name: b.matrix_local.copy() for b in arm.bones}
def forme(f):
    t = f*TEMPO; return dict(specchio={'passo': .1, 'corsa': 1}.get(FA, curva([(0,0),(1.3,0),(1.75,1),(4.6,.95)], t)), ritta={'passo': .1, 'corsa': .35}.get(FA, 1))
def applica(f, fot):
    G, c = posa(f); scrivi(matrici(G), fot); chiave_viso(G['_viso'], fot); q = forme(f)
    for n, k in FORME.items(): k.value = q[n]; k.keyframe_insert('value', frame=fot)
    return c['x'], c['z']
r0 = {}                                  # come sta da fermo: i limiti devono contenerlo
for pts, nn in ((D_['ant'][1:], ('gomito','polso')), (D_['post'], ('ginocchio','garretto'))): v = [P(pts[i+1])-P(pts[i]) for i in range(3)]; r0[nn[0]] = round(math.degrees(abs(wrap(ang(v[1])-ang(v[0]))))); r0[nn[1]] = round(math.degrees(wrap(ang(v[2])-ang(v[1]))))
print('DA FERMO, gradi:', r0); cerca(); molleggia()
if GIRA and CORRE or FA == 'salto':
    h = 1/400; voli = []
    for j in range(1, 399):
        ff = [(j-1)*h, j*h, (j+1)*h]
        if not any(a <= q <= b for q in ff for c in contatti for a, b, *_ in c): voli.append((baricentro(ff[0])[1]-2*baricentro(ff[1])[1]+baricentro(ff[2])[1])/(h*TEMPO)**2/GRAV)
    zz = [baricentro(i/200)[1] for i in range(200)]; print('CADE, in volo, gravita\' = -1: media', round(float(np.mean(voli)), 2), 'da', round(min(voli), 2), 'a', round(max(voli), 2), '| in aria', round(len(voli)*h*TEMPO, 3), 's; baricentro sale e scende di cm', round((max(zz)-min(zz))*K*100, 1))
SCARTI.clear(); SOTTO.clear(); PIEGA.clear(); g = [posa(i/400)[0] for i in range(401)]
print('PIEGHE, gradi (sotto zero = al contrario, per il polso sopra zero):', {k: (round(min(v)), round(max(v))) for k, v in PIEGA.items() if not k.startswith('ultimo')})
SCARTI.sort(key=lambda s: -s[0]); print('PIEDE che non arriva, px:', [(round(a,1), b, c) for a, b, c in SCARTI[:5]], 'su', ALT)
if FA != 'salto': SOTTO.sort(); print('SOTTO terra, px:', [(round(float(a),1), b, c) for a, b, c in SOTTO[:4]])
sc_ = sorted(((abs(math.degrees(wrap(g[i+1][n][1]-g[i][n][1])))/(TEMPO/400)/1000, n, i/400) for i in range(400) for n in OSSA), reverse=True); visti = {}
for a, n, t in sc_: visti.setdefault(n.split('.')[0], (round(a, 2), n, t))
print('SCATTI, gradi al millesimo di secondo:', list(visti.values())[:6])
if 'misure' in ALTRO: sys.stdout.flush(); os._exit(0)

# ---------------------------------------------------------------- scena: a velocita' vera, 60 fotogrammi al secondo
sc = bpy.context.scene; cam = sc.camera; sc.render.fps = 60; VIDEO = 'video' in ALTRO or 'scena' in ALTRO; TQ = 'trequarti' in ALTRO; giri = max(1, round(3.0/TEMPO)) if GIRA else 1; N = round(TEMPO*60*giri) if VIDEO else POSE
f_di = lambda i: i/(TEMPO*60) if VIDEO else i/POSE
passo_ = .25/K; verde = [(.20,.24,.13), (.235,.275,.155)]
if FA == 'salto':
    rnd = random.Random(8); pietra = materia('pietra', .95, (.25,.24,.225))
    for x0, x1, z in ((-1.1, .62, 0), (m(2.7)*K-.62, m(2.7)*K+1.2, H_*K)):
        n_ = 9; V_ = []; giu_ = -1.1
        for h, k in ((0,1),(-.05,1.03),(-.35,1.10),(-.8,1.05),(giu_-z,1.2)):
            for j in range(18): a = 2*math.pi*j/18; r_ = k*(1 + (.10*rnd.uniform(-1,1) if h < 0 else 0)); V_.append(((x0+x1)/2 + math.cos(a)*(x1-x0)/2*r_*(1 if abs(math.cos(a)) < .7 else .95), math.sin(a)*.62*r_, z + h + (.0 if h == 0 else rnd.uniform(-.04,.04))))
        o = maglia('roccia', [Vector(q) for q in V_], [(i*18+j, i*18+(j+1)%18, (i+1)*18+(j+1)%18, (i+1)*18+j) for i in range(4) for j in range(18)] + [tuple(range(18))]); o.data.materials.append(pietra)
else:
    for i in range(-20, round(corpo_a(f_di(N))['x']/passo_)+22): o = maglia('suolo', [M3((i*passo_,-1), -5*ALT), M3(((i+1)*passo_,-1), -5*ALT), M3(((i+1)*passo_,-1), 6*ALT), M3((i*passo_,-1), 6*ALT)], [(0,1,2,3)]); o.data.materials.append(bpy.data.materials.get(f's{i%2}') or materia(f's{i%2}', 1, verde[i%2]))
cam.data.type = 'ORTHO'; LARGO, ALZATA = (6.3, .78) if FA == 'salto' else (3.5, .84) if CHI == 'capriolo' else (2.95, .62); largo = ALT*K*LARGO; cam.data.ortho_scale = largo; giu_ = math.atan(.5/5)
for i in range(N+1):
    x, z = applica(f_di(i), i+1); x = m(1.42) if FA == 'salto' else x; dx = (.10 if FA != 'salto' else 0)
    cam.location = Vector((x*K + dx, 0, ALT*K*ALZATA)) + (Vector((3.6, -3.4, 1.35)) if TQ else Vector((0, -5, .5))); cam.keyframe_insert('location', frame=i+1)
cam.rotation_euler = (math.pi/2 - math.atan(1.35/math.hypot(3.6, 3.4)), 0, math.atan2(3.6, 3.4)) if TQ else (math.pi/2 - giu_, 0, 0)
import bmesh
def volume(o_):
    b = bmesh.new(); b.from_mesh(o_); v = b.calc_volume(signed=False); b.free(); return v
vol = []
for i in range(1, N+1, max(1, N//10)): sc.frame_set(i); e = corpo.evaluated_get(bpy.context.evaluated_depsgraph_get()); vol.append(volume(e.to_mesh())); e.to_mesh_clear()
v0 = volume(corpo.data); print('VOLUME rispetto a fermo: da', round(min(vol)/v0, 3), 'a', round(max(vol)/v0, 3))
sc.view_settings.view_transform = 'Standard'; sc.render.film_transparent = False; nome = f'{CART}/{CHI}-{FA}{"-tq" if TQ else ""}'; sc.frame_start, sc.frame_end = 1, N
if VIDEO:
    sc.render.resolution_x, sc.render.resolution_y = 960, 600
    if 'scena' not in ALTRO:
        sc.eevee.taa_render_samples = 16; sc.render.image_settings.media_type = 'VIDEO'; sc.render.image_settings.file_format = 'FFMPEG'; ff = sc.render.ffmpeg; ff.format, ff.codec, ff.constant_rate_factor = 'MPEG4', 'H264', 'HIGH'; sc.render.filepath = nome + '.mp4'; bpy.ops.render.render(animation=True); sc.render.image_settings.media_type = 'IMAGE'
    bpy.ops.wm.save_as_mainfile(filepath=nome + '.blend')
else:
    w, h = 480, 300; sc.render.resolution_x, sc.render.resolution_y = w, h; pz = []
    for i in range(12):
        sc.frame_set(1 + round(i*POSE/(12 if GIRA else 11))); sc.render.filepath = f'{CART}/tmp-{CHI}-{FA}.png'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(sc.render.filepath); a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); pz.append(a.reshape(h, w, 4)); bpy.data.images.remove(im)
    os.remove(f'{CART}/tmp-{CHI}-{FA}.png'); f = np.concatenate([np.concatenate(pz[i:i+3], 1) for i in (9, 6, 3, 0)], 0); im = bpy.data.images.new('striscia', f.shape[1], f.shape[0]); im.pixels.foreach_set(f.ravel()); im.filepath_raw = nome + '.png'; im.file_format = 'PNG'; im.save()
