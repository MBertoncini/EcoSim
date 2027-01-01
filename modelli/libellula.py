"""La libellula (Aeshna cyanea, maschio) e la sua ninfa. Misure dalle foto in volo di fianco e di fronte, dal ritratto della testa e dalle ninfe sul fondo (Wikimedia Commons).
Uso: blender -b -P libellula.py -- <cartella> [viste]   |   viste della ninfa: n-alto, n-fianco, ..."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from insetti import *
NERO, BRUNO, VERDE, AZZURRO, GIALLO = (.012,.009,.008), (.060,.032,.018), (.36,.56,.035), (.13,.42,.72), (.62,.60,.06)

def macchia(x, y, cx, cy, rx, ry, orlo=.25):
    """1 dentro un ovale, 0 fuori, col bordo appena sfumato come un tocco di pennello."""
    d = math.hypot((x-cx)/rx, (y-cy)/ry); return ss(1+orlo, 1-orlo*.4, d)

# ---- adulto ------------------------------------------------------------------------------------------------------------------------------------------
# Le ali sono distese di lato: e' la posa da ferma. (attacco, lunghezza, profilo davanti, profilo dietro, quanto punta indietro)
ALI = {1: (V(.322,.026,.060), .665, [(0,.010),(.25,.018),(.5,.016),(.75,.014),(.9,.006),(.97,-.012),(1,-.040)], [(0,-.024),(.08,-.060),(.22,-.100),(.45,-.128),(.65,-.130),(.82,-.112),(.92,-.092),(.975,-.066),(1,-.040)], -.05),
       2: (V(.252,.026,.055), .640, [(0,.010),(.25,.020),(.45,.018),(.75,.010),(.9,-.002),(.97,-.022),(1,-.046)], [(0,-.040),(.05,-.112),(.16,-.158),(.35,-.172),(.58,-.160),(.80,-.130),(.92,-.098),(.975,-.072),(1,-.046)], .17)}
def adulto():
    g = Insetto('libellula', 5); asse = lambda x: .012*ss(.2, -.1, x) - .016*ss(-.1, -.5, x)          # l'addome scende appena verso la coda
    g.osso('petto', V(.23,0,.0), V(.39,0,.0)); g.osso('testa', V(.408,0,.004), V(.50,0,-.006), 'petto')
    # ---- torace: una scatola storta, piena di muscoli, col dorso inclinato all'indietro
    def torace(p, u, a):
        s = math.sin(a); lato = abs(math.cos(a)); t = p.x + .42*p.z; c = mix(BRUNO, NERO, .45 + tinta(p, 26, .5)); tono = 1 + tinta(p, 34, .25)
        ver = ss(.62, .50, s)*ss(-.86, -.70, s)*ss(.205, .222, t)*ss(.392, .380, t); ver *= max(ss(.010, .016, abs(t-.332)), 0)*max(ss(.004, .008, abs(t-.272 + .010*math.sin(p.z*70))), .0)
        spalla = macchia(p.x, math.degrees(math.acos(max(-1, min(1, lato)))), .366, 60, .026, 15)       # i due ovali sul davanti
        return mix(c, tuple(z*tono for z in mix(VERDE, GIALLO, .25*ss(-.3, -.8, s))), max(ver, spalla))
    g.guscio('petto', [(.196,.006,.022,.026,.024),(.215,.006,.038,.046,.040),(.245,.005,.052,.062,.049),(.285,.002,.063,.070,.055),(.325,-.002,.064,.068,.056),(.360,-.004,.056,.058,.052),(.388,-.002,.040,.042,.042),(.405,.002,.022,.024,.026)], torace, 72, 9, 2.25)
    g.stelo('petto', [V(.390,0,.002), V(.415,0,.002)], (.027,.024), lambda p, u, a: NERO, 16)
    # ---- testa: due occhi enormi che si toccano in cima, la fronte gialla con la T nera, la bocca forte
    def occhi(q):
        def f(p): c = mix((.30,.34,.050), (.150,.210,.085), ss(-.5, .25, p.z)); c = mix(c, (.075,.170,.185), ss(.35, .95, p.z)*.75); return mix(c, (.004,.006,.010), .85*macchia(p.y*q, p.z, .80, -.02, .20, .22, .6))
        return f
    for l, q in LATI: g.occhio(f'occhio.{l}', V(.434,.0305*q,.009), (.045,.0385,.050), occhi(q), giro=Matrix.Rotation(-.30*q, 3, 'X') @ Matrix.Rotation(.22*q, 3, 'Z'), fine=4, rilievo=.008)
    g.palla('testa', V(.428,0,-.010), (.028,.040,.040), lambda p, u, a: mix(NERO, GIALLO, .5*ss(-.01, -.035, p.z)))
    def faccia(p, u, a):
        c = tuple(z*(1+tinta(p, 60, .18)) for z in GIALLO); nero = max(macchia(p.y, p.x, 0, .488, .021, .0075)*ss(.008, .016, p.z), ss(.0045, .0015, abs(p.y))*ss(.482, .474, p.x)*ss(.01, .02, p.z), ss(.0028, .0010, abs(p.z+.006))*ss(.45, .47, p.x)*.9)
        return mix(c, NERO, nero)
    g.palla('testa', V(.476,0,.004), (.030,.040,.027), faccia, n=48, m=30); g.palla('testa', V(.480,0,-.022), (.023,.036,.019), lambda p, u, a: mix(mix(GIALLO, VERDE, .35), NERO, ss(-.029, -.034, p.z)*.8), n=32, m=20)
    g.osso('bocca', V(.462,0,-.030), V(.488,0,-.040), 'testa'); g.palla('bocca', V(.470,0,-.037), (.020,.023,.010), lambda p, u, a: mix(NERO, GIALLO, .25*ss(.02, .0, abs(p.y))), n=24)
    for l, q in LATI: g.antenna(l, [V(.470,.014,.026), V(.480,.022,.038), V(.500,.038,.052)], (.0014,.0009,.0003), lambda i, u: NERO)
    g.palla('testa', V(.463,0,.031), (.006,.007,.006), lambda p, u, a: mix(GIALLO, NERO, ss(.034, .036, p.z)), n=12, m=8)
    # ---- addome: dieci segmenti rigidi in fila, due per osso
    X0 = [.215, .185, .135, .060, -.020, -.100, -.178, -.256, -.332, -.394, -.445]
    for k in range(5): g.osso(f'addome{k+1}', V(X0[2*k],0,asse(X0[2*k])), V(X0[2*k+2],0,asse(X0[2*k+2])), 'petto' if k == 0 else f'addome{k}')
    largo = lambda x: float(np.interp(-x, [-.215,-.185,-.150,-.120,-.085,-.030,.15,.30,.40,.445], [.030,.031,.025,.017,.0165,.020,.0225,.0215,.0195,.015]))
    for k in range(10):
        a, b = X0[k], X0[k+1]; n = 7; st = []
        for i in range(n+1): t = i/n; x = a + (b-a)*t; r = largo(x)*(1 - .05*ss(.10, 0, t) - .06*ss(.92, 1, t)); st.append((x + (.004 if i == 0 else 0), asse(x), r*.94, r*.98, r))
        def seg(p, u, w, k=k):
            g_ = math.degrees(math.asin(max(-1, min(1, math.sin(w))))); c = mix(BRUNO, NERO, .55 + tinta(p, 40, .4)); tono = 1 + tinta(p, 50, .22); colla = ss(.985, .95, u)
            if k < 2: v = max(macchia(u, g_, .55, 5, .5, 38), macchia(u, g_, .5, 78, .22, 26)); return mix(c, tuple(z*tono for z in mix(VERDE, AZZURRO, ss(25, -5, g_) if k else .15)), v*colla)
            dorso = macchia(u, g_, .82, 52, .13, 19) if k < 7 else macchia(u, g_, .62, 55, .30, 26); mezzo = macchia(u, g_, .42, 58, .05, 20)*(k < 7); fianco = max(macchia(u, g_, .15, 0, .10, 15), macchia(u, g_, .76, -20, .13, 14))
            c = mix(c, tuple(z*tono for z in (VERDE if k < 7 else AZZURRO)), max(dorso, mezzo)*colla); return mix(c, tuple(z*tono for z in AZZURRO), fianco*colla)
        g.guscio(f'addome{k//2+1}', st, seg, 48, 5)
    for l, q in LATI: g.stelo('addome5', [V(-.440,.008*q,asse(-.44)+.006), V(-.470,.012*q,asse(-.47)+.008), V(-.502,.008*q,asse(-.5)+.002)], (.0045,.0062,.0020), lambda p, u, a: NERO, 10, .5)
    g.stelo('addome5', [V(-.440,0,asse(-.44)-.006), V(-.470,0,asse(-.47)-.004)], (.0055,.0025), lambda p, u, a: NERO, 8)
    # ---- zampe: portate tutte in avanti, irte di spine; insieme fanno il cestello
    def gamba(i, u, a): return mix(NERO, BRUNO, (.7, .9*(1-u), .15, 0)[i])
    for l, q in LATI:
        g.zampa(1, l, 'petto', [V(.384,.020,-.040), V(.390,.026,-.056), V(.440,.060,-.082), V(.448,.058,-.148), V(.470,.062,-.178)], (.0100,.0085,.0056,.0036,.0024), gamba, 5, .012)
        g.zampa(2, l, 'petto', [V(.350,.026,-.052), V(.352,.034,-.070), V(.395,.090,-.098), V(.385,.108,-.176), V(.405,.120,-.210)], (.0105,.0090,.0060,.0038,.0024), gamba, 6, .013)
        g.zampa(3, l, 'petto', [V(.310,.028,-.056), V(.305,.036,-.074), V(.265,.110,-.128), V(.215,.140,-.232), V(.190,.155,-.272)], (.0110,.0095,.0064,.0040,.0024), gamba, 7, .014)
    # ---- ali: due coppie, le posteriori piu' larghe alla base; la prima nervatura e' giallina, la macchia vicino alla punta bruna
    for c, (b, lu, da, di, gi) in ALI.items():
        for l, q in LATI: g.ala(c, l, 'petto', b, lu, da, di, lambda t, k: mix((.62,.66,.60), (.50,.40,.20), .6*ss(.10, .0, t)), (.030,.020,.012), gi, .5 if c == 1 else .42, (.845,.905), 9, 20, .03, .0021, .17)
        for l, q in LATI: g.palla('petto', specchia(b - V(0,.006,.004), q), (.016,.012,.007), lambda p, u, a: mix(BRUNO, GIALLO, .3), n=12, m=8)
    g.pennellate(3200, .013, .0009, lambda p, n, c: (V(-1, 0, .25*p.z*10), .20, .10) if .20 < p.x < .39 else ((V(-1, 0, 0), .16, .0) if p.x < .20 and abs(p.y) < .04 else None))
    return g

# ---- ninfa -------------------------------------------------------------------------------------------------------------------------------------------
def ninfa():
    """Tozza e color del fondo. Sotto la testa tiene ripiegato il labbro: due pezzi articolati e due uncini, la maschera."""
    g = Insetto('ninfa', 9); H = .088; FANGO, SCURO, OLIVA, PAGLIA = (.120,.080,.030), (.022,.015,.008), (.100,.092,.026), (.30,.22,.090)
    def pelle(p, u, a, k=.0):
        c = mix(mix(FANGO, OLIVA, .5 + tinta(p, 9, .9)), SCURO, .32 + tinta(p, 30, .55) + k); s = math.sin(a); c = mix(c, PAGLIA, .35*ss(-.2, -.8, s)); return mix(c, PAGLIA, max(0, tinta(p, 55, .6)-.18)*.8)
    g.osso('petto', V(.12,0,H), V(.34,0,H+.004)); g.osso('testa', V(.365,0,H+.006), V(.50,0,H-.002), 'petto')
    g.guscio('petto', [(.085,H,.040,.044,.058),(.13,H+.002,.047,.052,.062),(.20,H+.004,.050,.055,.060),(.265,H+.004,.045,.050,.052),(.295,H+.004,.036,.042,.044)], lambda p, u, a: mix(pelle(p, u, a), SCURO, .5*ss(.008, .0, abs(p.y))*ss(.5, 1, math.sin(a))), 48, 6)
    g.guscio('petto', [(.285,H+.004,.034,.038,.045),(.315,H+.005,.040,.040,.053),(.345,H+.006,.038,.036,.050),(.368,H+.006,.026,.028,.036)], lambda p, u, a: mix(pelle(p, u, a), PAGLIA, .7*ss(.05, .4, math.cos(a)**2)*ss(.012, .004, abs(p.x-.318))), 48, 6)
    # ---- testa larga, gli occhi negli angoli davanti
    def capo(p, u, a): return mix(mix(pelle(p, u, a, .05), PAGLIA, .55*macchia(p.x, abs(p.y), .405, .036, .012, .020)), SCURO, .5*macchia(p.x, p.y, .46, 0, .018, .022))
    g.guscio('testa', [(.360,H+.006,.018,.020,.034),(.378,H+.008,.031,.030,.057),(.405,H+.008,.036,.032,.061),(.435,H+.006,.034,.031,.056),(.462,H+.002,.027,.028,.041),(.486,H-.004,.018,.022,.028),(.500,H-.008,.007,.010,.013)], capo, 48, 6, 2.3)
    for l, q in LATI:
        g.occhio(f'occhio.{l}', V(.432,.047*q,H+.010), (.036,.021,.027), lambda p: mix(mix((.022,.017,.008), (.050,.042,.016), .5+.5*math.sin(p.y*11+p.z*8)), (.008,.006,.004), .5*ss(.2, .9, p.z)), giro=Matrix.Rotation(-.62*q, 3, 'Z'), fine=3, rilievo=.010)
        g.antenna(l, [V(.474,.020,H+.012), V(.500,.028,H+.020), V(.555,.044,H+.026)], (.0030,.0020,.0006), lambda i, u: mix(FANGO, SCURO, .4))
    # ---- la maschera a riposo: indietro fino fra le zampe, poi di nuovo avanti sotto la bocca
    g.osso('maschera1', V(.392,0,H-.036), V(.262,0,H-.062), 'testa'); g.osso('maschera2', V(.262,0,H-.062), V(.488,0,H-.040), 'maschera1')
    g.stelo('maschera1', [V(.392,0,H-.034), V(.33,0,H-.047), V(.262,0,H-.060)], (.017,.014,.015), lambda p, u, a: mix(PAGLIA, FANGO, .5), 14)
    d = (V(.488,0,H-.040)-V(.262,0,H-.062)); r = []
    for t, la, al in infittisci([(0,.013,.008),(.25,.015,.007),(.55,.024,.007),(.85,.038,.008),(1,.036,.006)], 5): r.append(sezione(V(.262,0,H-.062)+d*t, d.cross(Y).normalized()*-1, Y, al, al, la, 2.6, 0, 28))
    g.tubo(r, lambda p, u, a: mix(mix(PAGLIA, FANGO, .35+tinta(p, 40, .3)), SCURO, .3*ss(.9, 1, u)), 'maschera2')
    for l, q in LATI:
        a, b, c = V(.480,.030*q,H-.040), V(.502,.022*q,H-.034), V(.508,.002*q,H-.032); g.osso(f'uncino.{l}', a, c, 'maschera2'); g.stelo(f'uncino.{l}', [a, b, c], (.0070,.0055,.0012), lambda p, u, a: mix(FANGO, SCURO, .3+.6*u), 8)
    # ---- addome: dieci anelli, largo nel mezzo, con uno spigolo di lato che finisce in piccole spine; in fondo la piramide di punte
    X0 = [.095, .055, .010, -.040, -.095, -.150, -.205, -.260, -.312, -.360, -.402]; largo = lambda x: float(np.interp(-x, [-.095,-.01,.095,.205,.312,.402], [.058,.068,.075,.073,.057,.030]))
    for k in range(3): g.osso(f'addome{k+1}', V(X0[[0,4,7][k]],0,H-.004*k), V(X0[[4,7,10][k]],0,H-.004*(k+1)), 'petto' if k == 0 else f'addome{k}')
    di = lambda k: f'addome{1 if k < 4 else 2 if k < 7 else 3}'
    for k in range(10):
        a, b = X0[k], X0[k+1]; st = []
        for i in range(6): t = i/5; x = a + (b-a)*t; w = largo(x)*(1 - .035*ss(.15, 0, t) + .012*t); st.append((x + (.005 if i == 0 else 0), H-.010*ss(.1, -.4, x), w*.60, w*.52, w))
        def anello(p, u, w, k=k):
            c = pelle(p, u, w); s = math.sin(w); y = abs(p.y)/largo(p.x); c = mix(c, SCURO, .75*ss(.90, 1, u)*ss(-.1, .2, s)); c = mix(c, SCURO, .6*macchia(u, y, .45, .55, .22, .10)*(s > 0)); c = mix(c, PAGLIA, .45*ss(.10, .03, y)*ss(.3, .6, s)); return mix(c, PAGLIA, .4*ss(.9, 1, y)*(1-u))
        g.guscio(di(k), st, anello, 48, 3, 1.75)
        if k in (5, 6, 7, 8):
            for l, q in LATI: z = H-.012; w = largo(b); g.stelo(di(k), [V(b+.014, w*.93*q, z), V(b-.010, w*1.06*q, z)], (.0045,.0006), lambda p, u, a: mix(PAGLIA, SCURO, .3+.4*u), 6)
    for y, z, lu, r in ((0,.012,.085,.009),(.016,-.004,.098,.010),(-.016,-.004,.098,.010),(.012,.006,.050,.006),(-.012,.006,.050,.006)): g.stelo('addome3', [V(-.392,y,H-.010+z), V(-.392-lu*.5,y*1.2,H-.010+z*.9), V(-.392-lu,y*1.35,H-.010+z*.5)], (r, r*.75, r*.08), lambda p, u, a: mix(FANGO, SCURO, .3+.5*u), 8)
    # ---- astucci delle ali: quattro linguette accostate sul dorso
    for c, (x0, lu, y0, sol) in {1: (.215,.250,.030,.012), 2: (.170,.235,.018,.017)}.items():
        for l, q in LATI:
            v, co, m = [], [], 9
            for i in range(17):
                t = i/16; x = x0 - lu*t; w = .034*(1-.25*t)*math.sqrt(max(0, 1-t**5))*(.25+.75*ss(-.05, .22, t)) + .001; cy = y0*(1-.45*t) + .002
                for j in range(m): k = j/(m-1)*2-1; p = V(x, (cy+w*k*.9)*q, H + .047 + sol*(1-t*.5)*ss(-.02, .2, t) - .012*ss(.12, 0, t) - .004*k*k - .012*max(0, k)**2 + .0016*math.cos(k*9)); v.append(p); co.append(mix(mix(mix(FANGO, SCURO, .45+tinta(p, 30, .4)), PAGLIA, .35*ss(.75, 1, math.cos(k*9))), PAGLIA, .3*ss(.8, 1, abs(k))))
            g.metti(v, [(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j) for i in range(16) for j in range(m-1)], co, 'petto' if True else '')
    # Nelle foto dall'alto testa e addome sono larghi un quinto della lunghezza: si allarga tutto insieme, prima di attaccare le zampe
    LARGA = 1.32
    for p in g.v: p.y *= LARGA
    for a, b, _ in g.ossa.values(): a.y *= LARGA; b.y *= LARGA
    # ---- zampe a fasce chiare e scure, piantate sul fondo
    def gamba(i, u, a): f = .5+.5*math.sin((u*2.4+.2)*2*math.pi) if i in (1, 2) else .3; return mix(PAGLIA, SCURO, .25 + .55*ss(.45, .75, f))
    for l, q in LATI:
        g.zampa(1, l, 'petto', [V(.322,.040,H-.028), V(.330,.062,H-.036), V(.400,.155,H+.012), V(.500,.196,.012), V(.560,.214,.0)], (.0125,.0105,.0072,.0050,.0030), gamba)
        g.zampa(2, l, 'petto', [V(.240,.048,H-.034), V(.238,.074,H-.040), V(.215,.208,H+.030), V(.190,.330,.012), V(.215,.392,.0)], (.0130,.0110,.0074,.0050,.0030), gamba)
        g.zampa(3, l, 'petto', [V(.160,.052,H-.034), V(.152,.078,H-.040), V(.020,.195,H+.040), V(-.105,.255,.012), V(-.180,.272,.0)], (.0135,.0115,.0076,.0052,.0030), gamba)
    g.pennellate(3000, .020, .0030, lambda p, n, c: (V(-1, 0, 0), .20, .0) if abs(p.y) < .105 and p.z > H-.02 and p.x < .36 and n.z > .1 else None)
    return g

if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; R = math.radians; scelte = sys.argv[sys.argv.index('--') + 2:]
    if not scelte or any(not q.startswith('n-') for q in scelte):
        vuota(); g = adulto(); g.finisci(.5); fondo(); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/libellula.blend')
        viste(FUORI, 'libellula', (0,0,0), 1.5, {'alto': (R(-90), R(89.9), 1, (.0,0,0)), 'fianco': (R(-80), R(8), .74, (.0,0,0)), 'davanti': (R(8), R(48), .95, (.12,0,0)), 'testa': (R(180), R(72), .125, (.447,0,0)), 'petto': (R(-62), R(12), .24, (.36,0,-.02)), 'ala': (R(-90), R(80), .5, (.25,-.36,0))}, 560)
    if not scelte or any(q.startswith('n-') for q in scelte):
        vuota(); g = ninfa(); g.finisci(.42, .38); fondo(); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/ninfa.blend')
        viste(FUORI, 'ninfa', (0,0,.06), 1.2, {'n-alto': (R(180), R(89), 1, (.02,0,.06)), 'n-fianco': (R(90), R(30), .95, (.02,0,.06)), 'n-trequarti': (R(-60), R(35), .9, (.05,0,.06)), 'n-muso': (R(35), R(28), .42, (.40,0,.08)), 'n-sotto': (R(-60), R(-35), .5, (.35,0,.06)), 'n-dorso': (R(180), R(62), .55, (.1,0,.08))}, 560)
