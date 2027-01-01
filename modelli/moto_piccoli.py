"""Il moto dei piccoli mammiferi: blender -b -P modelli/moto_piccoli.py -- <cartella> <specie> [azione...]   (con `conti` al posto della cartella controlla senza disegnare)
Ogni andatura dice solo quando un piede tocca, dove, e che cosa fa la schiena; il resto lo mettono le ossa. In appoggio il piede sta fermo sul terreno: il corpo gli passa sopra.
Prima di disegnare si contano gli errori: quanti millimetri mancano a una zampa per arrivare dove deve, quanto scivola un piede in appoggio, quanto affonda."""
import sys, os, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piccoli import *
pi2 = 2*math.pi; PIEDI = ('davanti_s', 'davanti_d', 'dietro_s', 'dietro_d')

def mescola(a, b, t):
    """Fra due pose: numeri, coppie e dizionari insieme."""
    if isinstance(a, dict): return {k: mescola(a[k], b[k], t) if k in a and k in b else a.get(k, b.get(k)) for k in {**a, **b}}
    if isinstance(a, (tuple, list)): return tuple(mescola(x, y, t) for x, y in zip(a, b))
    return a + (b-a)*t if isinstance(a, (int, float)) else a
def chiavi(K, t):
    """Pose a tempi dati, unite senza scatti."""
    if t <= K[0][0]: return K[0][1]
    for (a, p), (c, q) in zip(K, K[1:]):
        if t <= c: return mescola(p, q, ss(0, 1, (t-a)/(c-a)))
    return K[-1][1]
def piena(b, p):
    """La stessa posa con tutto scritto, i piedi dove cadono nel mondo: cosi' due pose qualsiasi si possono mescolare."""
    G = b.posa({k: v for k, v in p.items() if k != 'mondo'}); q = {'ang': tuple(b.ang), 'storta': (0,)*5, 'rotta': 0, 'bocca': 0, 'orecchie': (0, 0), 'palpebre': 0, 'codaY': (0,)*len(b.cl), **p}; q.setdefault('pos', tuple(b.q[0]/b.k)); q.setdefault('coda', tuple(x - (q['ang'][0]-b.ang[0]) for x in b.ca))
    for n in PIEDI:
        o, z = n.split('_'); c = {**p.get(o, {}), **p.get(n, {})}; d = G[f"{'mano' if o == 'davanti' else 'piede'}.{z}"].to_3x3() @ Y; F = G[f"{'dita' if o == 'davanti' else 'ditap'}.{z}"]; e = F.to_3x3() @ Y; su = lambda v: math.degrees(math.atan2(v.z, math.hypot(v.x, v.y)))
        q[n] = dict(posto=tuple(F.translation/b.k), piede=c.get('piede', su(d)), dita=c.get('dita', su(e)-su(d)), fuori=c.get('fuori', b.P[f'fuori_{o}']), punta=c.get('punta', 0), scap=c.get('scap', 0)); q.pop(o, None)
    return q

class Andatura:
    """Un ciclo su un tappeto: `tocca` piede -> (inizio, durata) in frazioni di ciclo; `dove` piede -> (x a meta' appoggio, y); `alto` quanto si alza; `terra(x, y)` la quota del suolo."""
    def __init__(s, falcata, tocca, dove, alto, corpo, tallone=(-8, -46, -25), suolo=5, terra=None): s.__dict__.update(falcata=falcata, tocca=tocca, dove=dove, alto=alto, corpo=corpo, tallone=tallone, suolo=suolo, terra=terra or (lambda x, y: 0))
    def piede(s, n, f):
        a, d = s.tocca[n]; x, y = s.dove[n]; u = (f-a) % 1; L = s.falcata*d; z0 = s.suolo[n.split('_')[0]] if isinstance(s.suolo, dict) else s.suolo; P0, P1, P2 = s.tallone
        if u < d: v = u/d; X_ = x + L*(.5-v); return X_, z0, lerp(P0, P1, ss(.55, 1, v)), lerp(0, .9, ss(.55, 1, v)), True
        v = (u-d)/(1-d); w = ss(0, 1, v); h = s.alto[n.split('_')[0]] if isinstance(s.alto, dict) else s.alto
        return x + L*(-.5+w), z0 + h*math.sin(math.pi*v**.85), lerp(lerp(P1, P2, ss(0, .5, v)), P0, ss(.5, 1, v)), .9*(1-ss(.1, .7, v)) - .35*math.sin(math.pi*v), False
    def posa(s, f):
        p = dict(s.corpo(f % 1))
        for n in PIEDI: x, z, a, di, _ = s.piede(n, f); y = s.dove[n][1]; q = 1 if y > 0 else -1; p[n] = dict(posto=(x, y, z + s.terra(x, y)), piede=a, dita=-a*di, **p.pop('scap_' + n, {}))
        return p

# ---------------------------------------------------------------- balzi: dietro insieme, volo disteso, davanti uno dopo l'altro, volo raccolto
def balzi(b, falcata, z0, su, raccolta, distesa, dietro, davanti, alto, suolo, coda, y=(8, 8), appoggio=.20, tallone=(-6, -44, -14), spinta=5):
    """Il galoppo a balzi dei roditori: la schiena e' la molla. `raccolta` e `distesa` sono gli angoli della schiena ai due estremi."""
    def corpo(f):
        k = .5 + .5*math.cos(pi2*(f-.93)); ang = list(mescola(distesa, raccolta, k)); z = z0 + su*(.5-.5*math.cos(2*pi2*(f-.14))) + spinta*math.exp(-((f-.29)/.13)**2); n = len(b.cl)
        return dict(pos=(-6*k*b.P.get('grande', 1), 0, z), ang=tuple(ang), coda=tuple(coda[i] + 9*math.sin(pi2*(f - .05*i) + 1.2) for i in range(n)), orecchie=(-26 - 8*k, 0), scap_davanti_s=dict(scap=24*math.cos(pi2*(f-.50))), scap_davanti_d=dict(scap=24*math.cos(pi2*(f-.56))))
    return Andatura(falcata, dict(dietro_s=(.02, .24), dietro_d=(.0, .24), davanti_s=(.50, appoggio), davanti_d=(.56, appoggio)), dict(dietro_s=(dietro, y[1]), dietro_d=(dietro-2, -y[1]), davanti_s=(davanti, y[0]), davanti_d=(davanti+5, -y[0])), alto, corpo, tallone, suolo)

def azioni(specie, b):
    """Nome -> (durata in secondi, posa(t), quanti quadri, colonne, vista, suolo): la vista e' (giro, alza, centro, largo)."""
    A = {}
    if specie == 'topo':
        g = balzi(b, 165, 20.5, 6.5, (46, 18, -24, 2, -12), (8, 4, 2, 14, -6), 12, 41, dict(davanti=9, dietro=7), dict(davanti=1.6, dietro=1.9), (14, 10, 6, 3, 0, -2, -4, -4, -3, -2), (6.5, 9.5))
        A['balzi'] = (.13, lambda t: g.posa(t/.13), 8, 4, (-90, 5, (30, 0, 27), 185), ('tappeto', 165/.13)), g
    if specie == 'riccio':
        def corpo(f): o = pi2*f; return dict(pos=(0, 2.5*math.sin(o), 63 + 1.6*math.sin(2*o)), ang=(20 + 2*math.sin(2*o), 4, -16, -20, -24 + 4*math.sin(o)), storta=(3*math.sin(o), 1.5*math.sin(o), -3*math.sin(o), 0, 5*math.sin(o+.6)), rollio=2.5*math.cos(o), scap_davanti_s=dict(scap=18*math.cos(pi2*(f-.26))), scap_davanti_d=dict(scap=18*math.cos(pi2*(f-.76))))
        g = Andatura(84, dict(dietro_s=(0, .62), davanti_s=(.24, .60), dietro_d=(.5, .62), davanti_d=(.74, .60)), dict(dietro_s=(26, 24), dietro_d=(26, -24), davanti_s=(92, 24), davanti_d=(92, -24)), dict(davanti=17, dietro=14), corpo, (-6, -38, -22), 5)
        A['passo'] = (.44, lambda t: g.posa(t/.44), 8, 4, (-62, 8, (75, 0, 58), 300), ('tappeto', 84/.44)), g
        import riccio as M; SU = piena(b, dict(M.FOTO, palla=0, dove=(50, 0, 66), rotola=10)); GIU_ = piena(b, dict(M.FOTO, pos=(6, 0, 58), ang=(32, 6, -22, -40, -62), palla=.16, dove=(46, 0, 66), rotola=14)); ME = piena(b, dict(M.MEZZO, rotola=18, dove=(40, 0, 53))); CH = piena(b, dict(M.CHIUSO, rotola=24)); NA = piena(b, dict(M.MEZZO, palla=.62, rotola=20, dove=(40, 0, 57), ang=(40, 12, -30, -52, -40)))
        K = [(0, SU), (.18, GIU_), (.45, ME), (.8, CH), (2.2, CH), (2.9, NA), (3.5, mescola(NA, ME, .6)), (4.2, SU)]; A['palla'] = (4.2, lambda t: chiavi(K, t), 8, 4, (-52, 12, (62, 0, 60), 290), ('fermo', 0)), None
    if specie == 'scoiattolo':
        R = 150; su_tronco = lambda x, y: math.sqrt(R*R - y*y) - R
        def corpo(f): k = .5+.5*math.cos(pi2*(f-.9)); return dict(pos=(-10*k, 0, 42 + 8*k), ang=mescola((2, 0, 0, 10, 6), (30, 12, -20, -6, 4), k), coda=tuple(6 - 3*i + 8*math.sin(pi2*(f-.06*i)) for i in range(11)), scap_davanti_s=dict(scap=20*math.cos(pi2*(f-.46))), scap_davanti_d=dict(scap=20*math.cos(pi2*(f-.52))))
        g = Andatura(150, dict(dietro_s=(.02, .46), dietro_d=(.0, .46), davanti_s=(.46, .46), davanti_d=(.52, .46)), dict(dietro_s=(14, 36), dietro_d=(14, -36), davanti_s=(134, 30), davanti_d=(138, -30)), dict(davanti=16, dietro=15), corpo, (-4, -34, -10), 4.5, su_tronco)
        W = Matrix.Rotation(rad(-90), 4, 'Y'); A['tronco'] = (.34, lambda t: dict(g.posa(t/.34), mondo=W), 8, 8, (128, 6, (-80, 0, 40), 430), ('tronco', 150/.34)), g
        import scoiattolo as M; due = M.due; L, H, T = 620, 120, .36; z0 = 74
        def aria(u, ang, **c):
            x = 60 + (L-60)*u; z = z0 + 26 + 4*H*u*(1-u) - 40*u; return piena(b, dict(pos=(x, 0, z), ang=ang, **c))
        ST = piena(b, dict(M.FOTO, pos=(0, 0, 56), ang=(36, 12, -14, 8, -4), **due('dietro', 26, 23, 4.5, piede=-6), **due('davanti', 92, 17, 4.5, piede=-16))); AC = piena(b, dict(ST, pos=(-16, 0, 44), ang=(26, 2, -14, 10, 8), coda=(8, 20, 34, 40, 36, 26, 14, 4, -6, -14, -20), **due('dietro', 26, 23, 4.5, piede=-4), **due('davanti', 84, 17, 4.5, piede=-12)))
        SP = piena(b, dict(pos=(56, 0, 92), ang=(38, 30, 22, 16, 0), coda=(-34, -30, -26, -20, -14, -8, -4, 0, 2, 4, 6), **due('dietro', 30, 23, 9, piede=-72, dita=62), davanti_s=dict(rel=(8, 0, 34), piede=-70), davanti_d=dict(rel=(8, 0, 34), piede=-70)))
        V1 = aria(.25, (16, 16, 14, 12, 0), coda=(-16, -12, -8, -4, -2, 0, 2, 4, 5, 6, 7), davanti_s=dict(rel=(58, 8, 42), piede=-10), davanti_d=dict(rel=(62, 8, 42), piede=-10), dietro_s=dict(rel=(-62, 5, 24), piede=-150, dita=-20), dietro_d=dict(rel=(-62, 5, 24), piede=-150, dita=-20)); V2 = aria(.62, (-4, 0, 2, 12, 2), coda=(10, 14, 16, 16, 14, 10, 8, 6, 4, 2, 0), davanti_s=dict(rel=(60, 10, 46), piede=4), davanti_d=dict(rel=(60, 10, 46), piede=4), dietro_s=dict(rel=(-34, 8, 30), piede=-110), dietro_d=dict(rel=(-34, 8, 30), piede=-110))
        AT = piena(b, dict(pos=(L-84, 0, 104), ang=(-22, -18, -16, 4, 2), coda=(44, 46, 42, 34, 24, 14, 6, 0, -6, -10, -14), **due('davanti', L+42, 17, 4.5, piede=-8, scap=10), dietro_s=dict(rel=(36, 4, 26), piede=-40), dietro_d=dict(rel=(36, 4, 26), piede=-40))); FI = piena(b, dict(ST, pos=(L-50, 0, 54), ang=(40, 14, -24, 4, -2), coda=(40, 64, 76, 66, 46, 24, 4, -14, -28, -40, -48), **due('dietro', L-12, 25, 4.5, piede=-6), **due('davanti', L+42, 17, 4.5, piede=-20)))
        K = [(0, ST), (.16, AC), (.25, SP), (.25+T*.25, V1), (.25+T*.62, V2), (.25+T, AT), (.78, FI), (.9, FI)]; A['salto'] = (.80, lambda t: chiavi(K, t), 8, 2, (-90, 6, (L/2+20, 0, 120), 1100), ('fermo', 0)), None
    if specie == 'marmotta':
        import marmotta as M; due = M.due
        g = balzi(b, 560, 92, 18, (40, 12, -32, 4, -6), (0, -6, -14, 20, 4), 18, 210, dict(davanti=44, dietro=22), dict(davanti=8, dietro=9), (-8, -4, 2, 6, 6, 4), (40, 46), .15, (-6, -30, -12), 26)
        A['corsa'] = (.42, lambda t: g.posa(t/.42), 8, 4, (-90, 5, (140, 0, 120), 760), ('tappeto', 560/.42)), g
        PI = piena(b, dict(pos=(0, 0, 118), ang=(22, 8, -10, 14, -6), coda=(-22, -14, 0, 10, 14, 8), **due('dietro', 52, 44, 9, piede=-6), davanti_s=dict(posto=(226, 42, 8), piede=-20), davanti_d=dict(posto=(250, -42, 8), piede=-16))); ME = piena(b, dict(M.RITTA, pos=(-6, 0, 98), ang=(50, 52, 46, 40, 6), davanti_s=dict(rel=(-30, -8, 34), piede=-70, dita=-50), davanti_d=dict(rel=(-22, -8, 30), piede=-70, dita=-50))); RI = piena(b, M.RITTA); GI = dict(RI, storta=(0, 0, 4, 18, 46)); FI = dict(RI, bocca=22, ang=(73, 80, 92, 84, 14), orecchie=(-14, 0)); CH = dict(RI, ang=(74, 83, 85, 74, 2))
        K = [(0, PI), (.35, ME), (.7, RI), (1.3, RI), (1.6, GI), (2.2, GI), (2.5, CH), (2.62, FI), (2.80, FI), (2.92, CH), (3.1, CH), (3.22, FI), (3.4, FI), (3.6, RI)]; A['sentinella'] = ([0, .2, .45, .8, 1.7, 2.45, 2.7, 3.0], lambda t: chiavi(K, t), 8, 4, (-62, 5, (60, 0, 235), 600), ('fermo', 0)), None
        C0 = piena(b, g.posa(.60)); D1 = piena(b, dict(pos=(150, 0, 128), ang=(-14, -22, -32, -36, -40), coda=(18, 14, 10, 6, 2, 0), davanti_s=dict(rel=(40, 0, 20), piede=-30), davanti_d=dict(rel=(56, 0, 20), piede=-30), **due('dietro', 190, 44, 9, piede=-40, dita=36))); D2 = piena(b, dict(pos=(262, 0, 62), ang=(-34, -42, -50, -52, -52), coda=(46, 40, 30, 20, 12, 6), davanti_s=dict(rel=(46, 0, 30), piede=-60), davanti_d=dict(rel=(30, 0, 30), piede=-60), dietro_s=dict(rel=(-30, 0, 12), piede=-60), dietro_d=dict(rel=(-10, 0, 12), piede=-60))); D3 = piena(b, dict(D2, pos=(352, 0, -52), ang=(-46, -50, -52, -52, -52), coda=(56, 50, 40, 30, 20, 12), davanti={}, davanti_s=dict(rel=(30, 0, 30), piede=-60), davanti_d=dict(rel=(46, 0, 30), piede=-60), dietro_s=dict(rel=(-34, 0, 20), piede=-70), dietro_d=dict(rel=(-34, 0, 20), piede=-70)))
        KT = [(0, C0), (.14, D1), (.28, D2), (.44, D3)]; A['tana'] = (.42, lambda t: chiavi(KT, t), 4, 4, (-62, 14, (250, 0, 90), 820), ('buco', 395)), None
    if specie == 'pipistrello':
        import pipistrello as M
        def volo(t):
            f = (t/.10) % 1; g = f/.56*.5 if f < .56 else .5 + (f-.56)/.44*.5; o = pi2*g; giu = math.sin(o); ri = max(0, -giu)   # meta' ciclo e' la battuta, che dura di piu'
            return dict(ang=(7 - 3*giu, 8, 5, 6, -10 + 2*giu), pos=(0, 0, 5*math.cos(o + .9)), coda=(-4 - 5*giu, -2 - 5*giu, -4*giu), gonfia=.15 + .8*giu, orecchie=(6*math.sin(2*o), 0), ala=dict(alza=10 + 46*math.cos(o), porta=7 - 13*math.cos(o + .7), torci=11*giu, piega=.78*ri, mano=-11*giu + 16*ri, arco=5 + 9*max(0, giu)), gamba=dict(alza=5*giu, apri=4*giu))
        A['volo'] = (.10, volo, 8, 4, (-28, 10, (15, 0, 0), 330), ('aria', 0)), None
        AP = dict(M.APPESO); o = lambda v, testa=(0, 4, 4, -18, -58), **c: {**AP, 'ang': testa, 'ala': dict(avvolgi=v, **c), 'pos': (0, 0, 0), 'storta': (0,)*5, 'orecchie': (0, 0)}
        K = [(0, o(.0, (0, -2, -6, -20, -60), alza=22, piega=.9)), (.5, o(.45, (0, 2, 0, -20, -62), alza=8, piega=.9)), (1.0, o(.85)), (1.4, o(1.0)), (2.4, o(1.0)), (2.9, dict(o(.86, (0, 2, -2, -28, -84)), storta=(0, 0, 0, 10, 34), orecchie=(8, 6))), (3.4, dict(o(.86, (0, 2, -2, -28, -84)), storta=(0, 0, 0, -10, -30), orecchie=(-6, -4))), (4.0, o(1.0))]
        A['riposo'] = (4.0, lambda t: dict(chiavi(K, t), mondo=Matrix.Rotation(rad(2.2*math.sin(t*2.1)), 4, 'X') @ M.GIU), 8, 4, (212, 3, (0, 0, -14), 190), ('soffitto', 0)), None
    return A

def conta(b, nome, az, g):
    """I numeri prima dei disegni."""
    dur, fa, *_ = az; T = dur if isinstance(dur, list) else [dur*i/48 for i in range(48)]; peggio = {}; quando = {}; sotto = 0
    for t in T:
        b.dove_manca = {}; p = fa(t); G = b.posa({k: v for k, v in p.items() if k != 'mondo'})
        if b.nome == 'pipistrello': continue
        for n, v in b.dove_manca.items():
            if v > peggio.get(n, -99): peggio[n] = v; quando[n] = round(t/T[-1], 2)
        sotto = min(sotto, min(G[f'{o}.{z}'].translation.z/b.k for o in ('dita', 'ditap', 'mano', 'piede') for z in 'sd'))
    scivola = 0
    if g:
        for n in PIEDI:
            a, d = g.tocca[n]
            for i in range(10): f = a + d*(i+.2)/11; x0, x1 = g.piede(n, f)[0], g.piede(n, f+.004)[0]; scivola = max(scivola, abs((x0-x1)/.004 - g.falcata))
    print(f'  {b.nome} {nome}: manca {peggio} a {quando}, mm, piede piu\' basso {sotto:.1f}, scivola {scivola:.3f} mm per ciclo'); return peggio

def suolo(b, tipo, quanto):
    """Il terreno, con le tacche che scorrono: se un piede scivola si vede."""
    k = b.k; ogg = []; m = materia('terra', .95, (.24,.22,.17)); s_ = materia('tacca', .9, (.10,.09,.07)); S = 6000
    if tipo in ('tappeto', 'fermo', 'buco'):
        v = [(-S*k, -S*k, 0), (S*k, -S*k, 0), (S*k, S*k, 0), (-S*k, S*k, 0)]
        if tipo == 'buco':   # un piano con un foro, e il buio dentro
            n = 40; R, C = 78, quanto; v = [((C + R*math.cos(pi2*i/n))*k, R*math.sin(pi2*i/n)*k, 4*k) for i in range(n)] + [((C + 130*math.cos(pi2*i/n))*k, 130*math.sin(pi2*i/n)*k, 16*k*(1+.4*math.sin(i*2.3))) for i in range(n)] + [((C + 260*math.cos(pi2*i/n))*k, 260*math.sin(pi2*i/n)*k, 0) for i in range(n)] + [((C + S*math.cos(pi2*i/n))*k, S*math.sin(pi2*i/n)*k, 0) for i in range(n)] + [((C+120 + R*math.cos(pi2*i/n))*k, R*math.sin(pi2*i/n)*k, -260*k) for i in range(n)]
            an = lambda a, c: [(a*n+i, a*n+(i+1)%n, c*n+(i+1)%n, c*n+i) for i in range(n)]; o = maglia('terra', v, an(0, 1) + an(1, 2) + an(2, 3)); o.data.materials.append(m); liscio(o); q = maglia('buio', v, an(0, 4) + [tuple(range(4*n, 5*n))]); q.data.materials.append(materia('buio', 1, (.010,.008,.006))); return ogg
        o = maglia('terra', v, [(0, 1, 2, 3)]); o.data.materials.append(m)
        if tipo == 'tappeto':
            L = quanto; lar = 2.2*b.P['schiena'][4][0]
            for i in range(-12, 13): x = i*lar/2.2*.5; t = maglia('tacca', [((x-1.2*lar/100)*k, -lar*k, .0006), ((x+1.2*lar/100)*k, -lar*k, .0006), ((x+1.2*lar/100)*k, lar*k, .0006), ((x-1.2*lar/100)*k, lar*k, .0006)], [(0, 1, 2, 3)]); t.data.materials.append(s_); t['x'] = 0; ogg.append(t)
            ogg[0]['passo'] = lar/2.2*.5
    if tipo == 'tronco':
        n, R = 48, 150; r = random.Random(2); ri = [r.uniform(-4, 1) if i % 3 else -5 for i in range(n)]; v = [((R+ (R+ri[j])*math.cos(pi2*j/n))*k, (R+ri[j])*math.sin(pi2*j/n)*k, (-900 + 45*i)*k) for i in range(50) for j in range(n)]; o = maglia('tronco', v, [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(49) for j in range(n)]); liscio(o); o.data.materials.append(materia('corteccia', .95, (.10,.072,.05)))
    if tipo == 'soffitto':
        r = random.Random(5); n = 30; c = b.posa(dict(gamba=dict(avvolgi=1), ala=dict(avvolgi=1), mondo=Matrix.Rotation(rad(90), 4, 'Y'))); z = max(c[f'ditap.{q}'].translation.z for q in 'sd') + 1.5*k; v = [((-150 + 300*i/n)*k, (-150 + 300*j/n)*k, z + r.uniform(0, 5)*k*(1 if abs(i-n/2) > 2 or abs(j-n/2) > 3 else 0)) for i in range(n+1) for j in range(n+1)]; o = maglia('roccia', v, [(i*(n+1)+j, i*(n+1)+j+1, (i+1)*(n+1)+j+1, (i+1)*(n+1)+j) for i in range(n) for j in range(n)]); liscio(o); o.data.materials.append(materia('roccia', .95, (.20,.17,.14)))
    return ogg

def disegna(cartella, b, nome, az):
    dur, fa, quanti, colonne, (giro, alza, c, largo), (tipo, v) = az; T = dur if isinstance(dur, list) else [dur*i/(quanti if tipo in ('tappeto', 'tronco', 'aria') else quanti-1) for i in range(quanti)]; prima = set(bpy.data.objects); ogg = suolo(b, tipo, v); px = (480, 400)
    s = bpy.context.scene; motore(s); s.render.resolution_x, s.render.resolution_y = px if colonne == 4 else (300, 620) if colonne == 8 else (760, 300); s.view_settings.view_transform = 'Standard'; s.render.film_transparent = False; cam = s.camera or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if not cam.users_collection: bpy.context.collection.objects.link(cam)
    s.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = largo*b.k; d = Vector((math.cos(rad(alza))*math.cos(rad(giro)), math.cos(rad(alza))*math.sin(rad(giro)), math.sin(rad(alza)))); cam.location = Vector(c)*b.k + d*9; cam.data.clip_end = 60; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); pezzi = []; b.prima = {}
    for i, t in enumerate(T):
        b.metti(fa(t))
        if ogg: passo_ = ogg[0]['passo']; [setattr(o.location, 'x', -((v*t) % passo_)*b.k) for o in ogg]
        s.render.filepath = f'{cartella}/moto-{b.nome}-{nome}-{i}.png'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); w, h = im.size; q = np.empty(w*h*4, np.float32); im.pixels.foreach_get(q); pezzi.append(q.reshape(h, w, 4)); bpy.data.images.remove(im)
    h, w = pezzi[0].shape[:2]; righe = math.ceil(len(pezzi)/colonne); F = np.ones((righe*h, colonne*w, 4), np.float32)
    for i, q in enumerate(pezzi): r = righe-1-i//colonne; F[r*h:(r+1)*h, (i % colonne)*w:(i % colonne+1)*w] = q
    im = bpy.data.images.new('foglio', colonne*w, righe*h); im.pixels.foreach_set(F.ravel()); im.filepath_raw = f'{cartella}/moto-{b.nome}-{nome}.png'; im.file_format = 'PNG'; im.save(); tempo(f'moto {nome}')
    for o in set(bpy.data.objects) - prima - {cam}: bpy.data.objects.remove(o)

if __name__ == '__main__':
    FUORI, SPECIE, *QUALI = sys.argv[sys.argv.index('--')+1:]
    if FUORI == 'conti':
        for n in (('topo', 'riccio', 'scoiattolo', 'marmotta', 'pipistrello') if SPECIE == 'tutti' else (SPECIE,)):
            b = importlib.import_module(n).nuovo(); [conta(b, a, *x) for a, x in azioni(n, b).items()]
    else:
        M = importlib.import_module(SPECIE); b = M.costruisci(); luci()
        if not QUALI or 'foglio' in QUALI: M.mostra(FUORI, b)
        for a, x in azioni(SPECIE, b).items():
            if QUALI and a not in QUALI: continue
            conta(b, a, *x); disegna(FUORI, b, a, x[0])
        # il moto vero, un'azione alla volta, resta nel file come fotogrammi chiave
        for a, x in azioni(SPECIE, b).items():
            dur = x[0][0]; dur = dur[-1] if isinstance(dur, list) else dur; n = max(8, min(40, round(dur*24*(4 if dur < .5 else 1)))); b.prima = {}; b.A.animation_data_clear()
            for i in range(n+1): b.metti(x[0][1](dur*i/n), i+1)
            if b.A.animation_data and b.A.animation_data.action: b.A.animation_data.action.name = a; b.A.animation_data.action.use_fake_user = True
        bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/moto-{SPECIE}.blend')
