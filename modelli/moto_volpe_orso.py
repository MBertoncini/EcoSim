"""Volpe e orso in movimento. Uso: blender -b -P moto_volpe_orso.py -- <cartella dei .blend> volpe <passo|corsa|balzo> [trequarti] [video]
                                                                                             orso  <passo|corsa|ritto> [trequarti] [video]
Ossa, pelle, molle, muscoli, gravita' e limiti delle articolazioni sono quelli di moto.py, che resta com'e': qui se ne cambiano solo misure e andature.
  volpe: trotto leggero; galoppo; ascolta, salta in alto e piomba dall'alto con le zampe davanti e il muso.
  orso: ambio (le due zampe dello stesso lato quasi insieme); galoppo pesante; si alza in piedi, annusa, torna giu'."""
import sys, os
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
CART, CHI, FA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]; AZIONE, ORSO = FA, CHI == 'orso'
testo, resto = open(f'{QUI}/moto.py', encoding='utf8').read().split('cerca()\nif MOLLI: molleggia()')
testo += resto[resto.index('def cade'):resto.index('# -----')]                    # la verifica della caduta sta dopo, ma serve anche qui
def cambia(a, b, quante=1):
    global testo
    assert testo.count(a) == quante, (testo.count(a), a); testo = testo.replace(a, b)
def fra(a, z, b):
    """Sostituisce da `a` fino a prima di `z`."""
    global testo
    i = testo.index(a); j = testo.index(z, i); testo = testo[:i] + b + testo[j:]

# ---------------------------------------------------------------- le misure di ognuno, nei pixel del suo modello
cambia("LUPO = CHI == 'lupo'", "LUPO = True        # tutti e due usano la strada del lupo, con le loro misure")
if ORSO:
    fra("    F, TERRA, CX = Foto(309, 298, 222)", "else:\n    F, TERRA", """    F, TERRA, CX = Foto(232, 298, 222), 298, 222
    SPINA = [(124,112),(162,100),(200,96),(242,99),(286,97),(330,98)]; PIEGHE = (1, .72, .22, -.28, -.55)
    CATENE = {'collo': [(330,98),(358,104),(387,106)], 'testa': [(387,106),(475,150)], 'coda': [(126,126),(121,132),(117,138),(113,145),(110,152),(108,158)]}
    ANT = [(298,86),(330,146),(305,190),(317,262),(331,285),(355,294)]; POST = [(134,128),(160,190),(120,270),(152,288),(171,294)]
    LATO = (28, 27.5); ORECCHIE = None
""")
    cambia("P((385,98)), P((470,136)); av", "P((387,106)), P((475,150)); av"); cambia("(o+av*34-su*8, o+av*88-su*12, 0, 'testa')", "(o+av*35-su*12, o+av*94-su*17.4, 0, 'testa')")
    cambia("[capo2(7,28), capo2(5,42), capo2(2,60)]", "[capo2(10.5,34.5), capo2(8.5,45), capo2(6,60)]"); cambia("q*(20, 24)[j]", "q*(37, 41)[j]")
    # grasso e pelle: masse grandi e lente, dalla gobba al ventre
    fra("    MOLLI = {'spina1'", "    for n in MOLLI: OSSA", """    MOLLI = {'spina1': ((140,160),4.4,.28), 'spina2': ((180,168),4.2,.27), 'spina3': ((220,172),4.0,.26), 'spina4': ((262,176),4.1,.27), 'spina5': ((304,166),4.5,.28), 'collo1': ((344,150),4.0,.25), 'collo2': ((370,140),4.3,.26), 'testa': ((396,136),5.4,.3)}
    for q in 'sd': MOLLI |= {f'scapola.{q}': ((308,120),5,.28), f'omero.{q}': ((318,170),5.4,.3), f'femore.{q}': ((144,160),4.8,.28), f'tibia.{q}': ((134,218),6,.33)}
    for i in range(5): MOLLI[f'coda{i+1}'] = ([(123,129),(119,135),(115,141),(111,148),(109,155)][i], 6, .3)
""")
    fra("        MUSCOLI |= {", "    for n, (p, rg, l, pa, g) in MUSCOLI", """        MUSCOLI |= {f'mus_gluteo.{z}': ((142,122),(32,34),25*q,f'femore.{z}',.20), f'mus_coscia.{z}': ((150,164),(32,36),26*q,f'femore.{z}',.24), f'mus_polpaccio.{z}': ((136,218),(20,26),27*q,f'tibia.{z}',.20),
                    f'mus_spalla.{z}': ((306,110),(28,42),25*q,f'scapola.{z}',.26), f'mus_tricipite.{z}': ((304,166),(24,30),28*q,f'omero.{z}',.28), f'mus_braccio.{z}': ((313,218),(18,24),28*q,f'avambraccio.{z}',.18)}
""")
    fra("    g = .16 + .5*ss(120, 165, z)", "def molle(w, g)", """    g = .20 + .26*ss(120, 175, z)*ss(120, 150, x) + .24*ss(312, 345, x)*ss(90, 140, z) + .18*ss(34, 10, abs(x-300))*ss(120, 80, z)
    return min(.6, g)*ss(222, 190, z)*ss(414, 390, x)
""")
    cambia("ss(425, 395, p.x/K+CX)", "ss(415, 388, p.x/K+CX)")
else:
    fra("    F, TERRA, CX = Foto(309, 298, 222)", "else:\n    F, TERRA", """    F, TERRA, CX = Foto(580, 298, 222), 298, 222
    SPINA = [(138,94),(170,85),(206,83),(244,86),(281,87),(318,87)]; PIEGHE = (1, .72, .22, -.28, -.55)
    CATENE = {'collo': [(318,87),(346,84),(372,76)], 'testa': [(372,76),(454,111)], 'coda': [(128,90),(105,107),(84,135),(64,170),(43,206),(20,243)]}
    ANT = [(310,82),(328,140),(315,180),(326,238),(332,268),(349,293)]; POST = [(142,110),(162,172),(119,234),(126,268),(144,293)]
    LATO = (20, 18); ORECCHIE = None
""")
    cambia("P((385,98)), P((470,136)); av", "P((372,76)), P((454,111)); av"); cambia("(o+av*34-su*8, o+av*88-su*12, 0, 'testa')", "(o+av*33-su*7.7, o+av*83.6-su*12, 0, 'testa')")
    cambia("[capo2(7,28), capo2(5,42), capo2(2,60)]", "[capo2(5.5,25.5), capo2(1,45), capo2(-5.5,69)]"); cambia("q*(20, 24)[j]", "q*(20.5, 25.5)[j]")
    cambia("([(107,113),(92,141),(79,172),(65,200),(51,218)][i], 5.2-.3*i, .3)", "([(117,98),(95,120),(74,152),(54,188),(32,224)][i], 4.6-.3*i, .24)")
    for a, b in (("((138,120),(26,26),17*q","((150,114),(24,26),14*q"), ("((146,150),(22,30),17*q","((158,142),(21,28),15*q"), ("((130,196),(13,22),17*q","((141,192),(13,22),18*q"), ("((314,112),(22,34),18*q","((312,106),(21,32),15*q"), ("((312,150),(17,24),19*q","((309,146),(16,24),18*q"), ("((324,196),(11,18),20*q","((320,196),(11,18),20*q")): cambia(a, b)     # la coda pesa e ondeggia
# la pelle del ventre e del petto e' del tronco: le zampe si portano dietro solo la pelle che hanno addosso. Senza, al passo il petto cola verso terra e l'animale sembra grasso.
FONDO, ALTO = (196, 138) if ORSO else (166, 108); RAG = dict(omero=34, avambraccio=26, femore=46, tibia=32, scapola=46) if ORSO else dict(omero=24, avambraccio=16, femore=34, tibia=22, scapola=38)
def STRETTA(corpo, W):
    SP_ = [n for n in OSSA if n.startswith('spina')]; out = []
    for v, w in zip(corpo.data.vertices, W):
        p = np.array([v.co.x/K, v.co.z/K]); y, z = v.co.y/K, TERRA - v.co.z/K; tieni, via = [], 0
        for n, k in w:
            b = n.split('.')[0]
            if b in RAG and n[0] != 'm':
                a_, d_ = OSSA[n][0], OSSA[n][1]-OSSA[n][0]; t = min(1, max(0, float(np.dot(p-a_, d_)/np.dot(d_, d_)))); d = float(np.linalg.norm(p-a_-d_*t)); l = OSSA[n][2]; fuori_ = y*(1 if l > 0 else -1)/abs(l)
                q = max(ss(FONDO-4, FONDO+22, z), ss(ALTO+34, ALTO, z), ss(RAG[b]*1.55, RAG[b]*.75, d)*ss(.15, .7, fuori_)); via += k*(1-q); k *= q
            if k > .01: tieni.append((n, k))
        if via > .01:
            s_ = sorted((abs((OSSA[n][0][0]+OSSA[n][1][0])/2 - p[0]), n) for n in SP_)[:2]; a, b = s_[0][0]+1, s_[1][0]+1; tieni += [(s_[0][1], via*b/(a+b)), (s_[1][1], via*a/(a+b))]
        out.append(tieni)
    # fra coscia e fianco il passaggio si stempera sui vicini: dove cambia di colpo la pelle si piega e le ciocche affondano
    no = sorted({n for w in out for n, _ in w}); ix = {n: i for i, n in enumerate(no)}; A_ = np.zeros((len(out), len(no)))
    for i, w in enumerate(out):
        for n, k in w: A_[i, ix[n]] += k
    e = np.empty(len(corpo.data.edges)*2, int); corpo.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); gr = np.maximum(1, np.bincount(e.ravel(), minlength=len(out)))[:, None]
    lento = np.array([.5*ss(262 if ORSO else 215, 225 if ORSO else 180, TERRA - v.co.z/K)*ss(400, 380, v.co.x/K+CX) for v in corpo.data.vertices])[:, None]
    for _ in range(110 if ORSO else 40):
        m = np.zeros_like(A_)
        for j in range(len(no)): m[:, j] = np.bincount(e[:, 0], A_[e[:, 1], j], len(out)) + np.bincount(e[:, 1], A_[e[:, 0], j], len(out))
        A_ += lento*(m/gr - A_)
    A_ /= np.maximum(1e-9, A_.sum(1, keepdims=True)); return [[(no[j], float(w[j])) for j in np.flatnonzero(w > .01)] for w in A_]
# appigli: dove l'andatura del lupo era scritta a mano, qui si puo' dire la propria
cambia("(212,197,187,182,180)[i] - (14,23,31,37,42)[i]*", "CODA_A[i] - CODA_B[i]*", 2)
cambia("            else: d = -rad(curva([(0,0),(.2,-6)", "            else: d = coda_(i, f) if coda_ else -rad(curva([(0,0),(.2,-6)")
cambia("    if LUPO:\n        apre = 9 if FA == 'corsa'", "    if collo_: collo_(G, metti, f)\n    if LUPO:\n        apre = apre_(f) if apre_ else 9 if FA == 'corsa'")
cambia("    indietro = 22 + 7*cos(f-.1) if FA == 'corsa'", "    indietro = orecchie_(f) if orecchie_ else 22 + 7*cos(f-.1) if FA == 'corsa'")
cambia("else 'mandibola' if sotto else 'testa'; lega", "else f'dita_{o.name[7]}.{o.name[9]}' if o.name.startswith('unghia') else 'mandibola' if sotto else 'testa'; lega")
cambia("max(0, corpo_a(f)['z'])*math.sin(math.pi*e)**.5*(FA == 'balzo')", "max(0, corpo_a(f)['z'] - (1-e)*corpo_a(a)['z'] - e*corpo_a(b)['z'])*(FA == 'balzo')")     # in volo la zampa cade insieme al corpo
CODA_A, CODA_B = (212,199,190,185,182), (10,17,24,30,36)
if ORSO: CODA_A, CODA_B = (229,229,234,241,247), (3,4,5,6,7)
coda_ = collo_ = apre_ = orecchie_ = None
CICLO = AZIONE in ('passo', 'corsa'); FA = 'corsa' if CICLO else 'balzo'
sys.argv = ['x', '--', CART, CHI, FA] + ALTRO                # moto.py rilegge da se' gli argomenti
exec(compile(testo, 'moto.py', 'exec'))

# ---------------------------------------------------------------- andature: S = quanta strada in una falcata (pixel), T = secondi, TOCCA = quando tocca e per quanto ogni piede (davanti s, d, dietro s, d)
def cammina(S_, T_, tocca, corpo, davanti=.58):
    global S, T, TEMPO, TOCCA, ZF, PF, CARICO, corpo_a, contatti
    S, T, TEMPO, TOCCA = S_, T_, T_, tocca; ZF, PF, CARICO = fisica(TOCCA, T, davanti); corpo_a = pareggia(corpo, True)
    contatti = [[(c+a, c+a+d, S*(c+a+d/2)) for c in range(-3, 18)] for a, d in TOCCA]
collo_su = lambda c1, c2, te: (lambda G, metti, f: [metti(n, G[n][1] + rad(v(f) if callable(v) else v)) for n, v in (('collo1', c1), ('collo2', c2), ('testa', te))])
if ORSO:
    # il piede dietro poggia intero: il tallone si stacca solo alla fine della spinta
    ROLL_P = [(0,66),(.12,60),(.55,58),(.82,34),(1,-6),(1.22,-44),(1.5,-24),(1.8,50),(1.93,66)]; ROLL_A = [(0,34),(.12,29),(.55,27),(.82,-2),(1,-38),(1.25,-88),(1.5,-74),(1.8,2),(1.93,32)]
    LIMITI |= dict(tallone=(20, 134), polso=(-105, 48), ginocchio=(12, 130), gomito=(14, 118), anca=(-70, 60)); DITA = (90, 34, 14)
    MASSE = dict(spina1=.19, spina2=.15, spina3=.15, spina4=.16, spina5=.18, collo1=.05, collo2=.05, testa=.07)
if AZIONE == 'passo' and not ORSO:
    # trotto: la diagonale insieme, un attimo in aria fra un appoggio e l'altro; la testa resta ferma, la coda bilancia
    SPOSTA, ALZA = (-12, 8), (40, 34); corre = lambda f: .30; CODA_A, CODA_B = (222,212,207,206,208), (3,4.5,6,7.5,9)
    ROLL_A = [(0,22),(.3,28),(.6,12),(.85,-16),(1,-44),(1.25,-104),(1.5,-86),(1.75,-14),(1.92,18)]; ROLL_P = [(0,26),(.4,16),(.8,-8),(1,-34),(1.25,-60),(1.55,-34),(1.85,18)]
    cammina(392, .385, [(0,.42),(.5,.42),(.51,.41),(.01,.41)], lambda f: dict(x=S*f, z=-7 + ZF(f)*.8, p=rad(-.5) + PF(f)*.5, f=rad(3 + 3*cos(2*f-.35))))
    collo_ = collo_su(-3, 0, lambda f: -4 + 1.4*cos(2*f-.2)); apre_ = lambda f: -7; orecchie_ = lambda f: 1 + 2.5*cos(2*f)
elif AZIONE == 'corsa' and not ORSO:
    SPOSTA, ALZA = (-13, 10), (70, 58)
    ARCO_ = lambda f: ARCO(f)*1.02
    cammina(900, .33, [(.475,.19),(.58,.19),(-.01,.20),(.08,.20)], lambda f: dict(x=S*f, z=-11 + ZF(f), p=rad(-1) + PF(f), f=rad(ARCO_(f)))); apre_ = lambda f: 2 + 3*cos(f-.4)
elif AZIONE == 'passo':
    # ambio: prima il piede dietro, subito dopo la mano dello stesso lato; il corpo dondola e la testa va su e giu'
    SPOSTA, ALZA = (-8, 6), (26, 24); corre = lambda f: .12
    cammina(236, 1.06, [(.15,.60),(.65,.60),(0,.63),(.5,.63)], lambda f: dict(x=S*f, z=-1 + 2.6*cos(2*f-.42), p=rad(-1 + 1.3*cos(2*f-.18)), f=rad(4 + 2.5*cos(2*f-.1))), .55)
    collo_ = collo_su(lambda f: -7 + 2.5*cos(2*f-.30), lambda f: -6 + 2.5*cos(2*f-.36), lambda f: 2 + 2*cos(2*f-.42)); apre_ = lambda f: -5; orecchie_ = lambda f: 4 + 3*cos(2*f-.3)
elif AZIONE == 'corsa':
    # galoppo pesante: poca aria, tanto cedere sulle spalle, la groppa che scavalca
    SPOSTA, ALZA = (-14, 6), (54, 46)
    ROLL_P = [(0,62),(.2,56),(.5,44),(.8,8),(1,-30),(1.22,-62),(1.45,-46),(1.75,34),(1.92,62)]
    cammina(600, .52, [(.47,.26),(.60,.26),(-.01,.27),(.11,.27)], lambda f: dict(x=S*f, z=-5 + ZF(f), p=rad(-1.5) + PF(f)*.9, f=rad(.82*ARCO(f))), .56)
    collo_ = collo_su(-2, 0, 0); apre_ = lambda f: 5 + 4*cos(f-.6); orecchie_ = lambda f: 26 + 8*cos(f-.1)
elif AZIONE == 'balzo':
    # Ascolta con la testa china e le orecchie avanti; si raccoglie; sale quasi in verticale, si piega in aria e scende a perpendicolo: prima le mani, col muso in mezzo, poi il resto.
    D, T = 1000, 2.5; TEMPO = T; POSE = 33; SPOSTA, ALZA = (0, 0), (30, 26); STACCO, ARRIVO = .36, .63; VOLO = (ARRIVO-STACCO)*T
    X0, X1, Z0, Z1 = 58, D+26, 50, 2; VX = (X1-X0)/VOLO; VZ = (Z1-Z0)/VOLO + GRAV*VOLO/2; VG = VZ - GRAV*VOLO
    def lega_(t, a, b, xa, xb, va, vb): h = (b-a)*T; e = min(1, max(0, (t-a)/(b-a))); return (2*e**3-3*e*e+1)*xa + (e**3-2*e*e+e)*h*va + (-2*e**3+3*e*e)*xb + (e**3-e*e)*h*vb
    cx = lambda f: lega_(f, .12, .27, 0, -20, 0, 0) if f < .27 else lega_(f, .27, STACCO, -20, X0, 0, VX) if f < STACCO else X0 + VX*(f-STACCO)*T if f < ARRIVO else lega_(f, ARRIVO, .84, X1, D+4, VX*.35, 0)
    def cz(f):
        t = (f-STACCO)*T
        return lega_(f, .10, .27, -6, -52, 0, 0) if f < .27 else lega_(f, .27, STACCO, -52, Z0, 0, VZ) if f < STACCO else Z0 + VZ*t - GRAV*t*t/2 if f < ARRIVO else lega_(f, ARRIVO, .76, Z1, -30, VG*.42, 0) if f < .76 else lega_(f, .76, .92, -30, -20, 0, 0)
    CP = [(0,-2),(.15,-4),(.27,4),(.335,34),(.38,46),(.45,26),(.54,-24),(.61,-50),(.65,-52),(.72,-34),(.80,-15),(.9,-10),(1,-11)]; CF = [(0,4),(.15,6),(.27,18),(.345,-6),(.38,-16),(.46,4),(.54,24),(.62,26),(.70,20),(.80,12),(1,8)]
    corpo_a = pareggia(lambda f: dict(x=cx(f), z=cz(f), p=rad(curva(CP, f)), f=rad(curva(CF, f)))); corre = lambda f: 0
    contatti = [[(-9,.300,0),(ARRIVO-.004,9,D)], [(-9,.312,0),(ARRIVO+.004,9,D+12)], [(-9,STACCO-.004,0),(.765,9,D+18)], [(-9,STACCO,0),(.785,9,D+4)]]
    C1 = [(0,-14),(.2,-20),(.3,2),(.38,14),(.46,-12),(.55,-42),(.63,-58),(.70,-62),(.8,-50),(.9,-46),(1,-48)]; C2 = [(0,-20),(.2,-26),(.3,-8),(.38,2),(.46,-26),(.55,-54),(.63,-66),(.70,-72),(.8,-64),(.9,-60),(1,-63)]; CT = [(0,-26),(.1,-22),(.2,-30),(.3,-18),(.38,-20),(.46,-44),(.55,-62),(.63,-62),(.70,-56),(.8,-52),(.88,-44),(.94,-54),(1,-50)]
    def collo_(G, metti, f):
        for n, v in (('collo1', C1), ('collo2', C2), ('testa', CT)): metti(n, rad(curva(v, f)))
    apre_ = lambda f: curva([(0,-7),(.50,-7),(.60,20),(.645,26),(.69,4),(.8,-3),(1,-4)], f)
    orecchie_ = lambda f: curva([(0,-7),(.25,-9),(.36,16),(.5,18),(.62,8),(.72,14),(.9,-2),(1,-4)], f)
    # la coda: bassa mentre ascolta, in volo si alza e fa da contrappeso, quando il muso e' giu' resta su come una bandiera
    coda_ = lambda i, f: rad(curva([(0,0),(.12,-6),(.27,-24),(.33,-20),(.38,-14),(.46,-42),(.56,-88),(.65,-104),(.74,-92),(.84,-64),(1,-46)], max(0, f-.018*i))*(.62,.84,1,1.1,1.16)[i] + 7*math.sin(2*math.pi*(3.1*f-.13*i))*ss(.74, .84, f)*(.3+.2*i))
else:
    # ---- in piedi: si siede sulle anche, si raddrizza sulle gambe, annusa girando il muso, torna giu' e il peso ricade sulle mani
    T = TEMPO = 6.4; POSE = 33; FA = 'ritto'; SPOSTA, ALZA = (0, 0), (30, 20); fa = lambda f: f; corre = lambda f: 0; affonda = lambda i, f: -6*ss(.10,.24,f)*ss(.92,.80,f)
    HIP0 = P((134, 128)); k_ = lambda v: (lambda f: curva(v, f)); LIMITI |= dict(anca=(-150, 60), ginocchio=(6, 130), spalla=(-120, 90), gomito=(14, 130), polso=(-105, 70))
    PI = k_([(0,-1),(.05,-3),(.10,2),(.13,12),(.20,42),(.27,69),(.33,78),(.45,76),(.58,79),(.70,75),(.77,60),(.83,30),(.88,4),(.92,-5),(.96,-1),(1,-1)]); PF_ = k_([(0,2),(.10,8),(.2,14),(.32,-7),(.6,-8),(.74,6),(.85,14),(.92,0),(1,2)])
    HX = k_([(0,0),(.10,-14),(.20,-22),(.32,-17),(.45,-20),(.58,-15),(.70,-19),(.80,-20),(.9,-2),(1,0)]); HZ = k_([(0,-4),(.08,-18),(.16,-26),(.26,-2),(.34,9),(.7,8),(.80,-14),(.90,-14),(1,-4)])
    def corpo_a(f):
        p, a = rad(PI(f)), rad(PF_(f)); q = np.zeros(2); pt = [q]
        for n, k in zip(SP, PIEGHE): q = q + rot(p + a*k, OSSA[n][1]-OSSA[n][0]); pt.append(q)
        anca = pt[0] + rot(p + a*PIEGHE[0], HIP0 - OSSA['spina1'][0]) - (pt[0]+pt[-1])/2; c = HIP0 + np.array([HX(f), HZ(f)]) - MEZZO - anca; return dict(x=c[0], z=c[1], p=p, f=a)
    SU, GIU_ = .100, .895
    contatti = [[(-9,SU,0),(GIU_,9,0)], [(-9,SU+.012,0),(GIU_+.012,9,0)], [(-9,9,0)], [(-9,9,0)]]
    piede_ = piede
    def piede(i, f, casa):
        """Le mani, quando non reggono piu', pendono piegate davanti al petto e si muovono col respiro."""
        if i > 1: return np.array([casa[0], casa[1]]), .4
        a, b = contatti[i][0][1], contatti[i][1][0]
        if f <= a or f >= b: return np.array([casa[0], casa[1]]), .4
        G, su, _, dp = busto(f); sp = su(SP[-1], OSSA['omero.s'][0]); o_ = 2.5*math.sin(2*math.pi*(5*f+.3*i))
        t = sp + np.array([40 + 8*(i == 0) + o_, -160 - 5*(i == 0) + .6*o_]); e = ss(a, a+.11, f)*ss(b, b-.09, f)
        return np.array(casa)*(1-e) + t*e + np.array([26*math.sin(math.pi*e), 14*math.sin(math.pi*e)]), 1 + .5*ss(a, a+.08, f) + .5*ss(b-.08, b, f)
    ROLL_A = [(0,34),(.12,29),(.55,27),(.82,20),(1,10),(1.25,0),(1.5,4),(1.8,14),(1.93,30)]; ROLL_P = [(0,60),(.4,58),(1,58)]
    N1 = k_([(0,-2),(.12,8),(.26,30),(.38,42),(.5,52),(.6,44),(.72,48),(.83,24),(.92,-6),(1,-2)]); N3 = k_([(0,0),(.12,10),(.26,24),(.36,20),(.44,34),(.50,26),(.56,38),(.62,24),(.68,34),(.76,22),(.86,4),(.93,-8),(1,0)])
    GIRA = k_([(0,0),(.30,0),(.38,24),(.47,26),(.56,-22),(.66,-24),(.74,0),(1,0)])
    def collo_(G, metti, f):
        metti('collo1', rad(N1(f))); metti('collo2', rad(N1(f)*.92)); metti('testa', rad(N3(f) + 1.6*math.sin(2*math.pi*13*f)*ss(.34,.38,f)*ss(.72,.68,f)))      # le narici lavorano: piccoli scatti
        g = GIRA(f); c1, c2, te = (G[n][0] for n in ('collo1', 'collo2', 'testa')); z1, z2, z3 = ('Z', c1, 0, rad(.25*g)), ('Z', c2, 0, rad(.3*g)), ('Z', te, 0, rad(.6*g)); G['collo1'][2] = [z1]; G['collo2'][2] = [z1, z2]; G['testa'][2] = [z1, z2, z3]
    apre_ = lambda f: -5 + 5*ss(.34,.40,f)*ss(.74,.68,f); orecchie_ = lambda f: curva([(0,6),(.3,-4),(.7,-6),(.9,14),(1,6)], f); coda_ = lambda i, f: 0
    def espressione(f):
        b = batte(f*T, (1.0, 3.35, 5.4), .16); e = dict(yaw=curva([(0,0),(.31,0),(.345,14),(.40,2),(.50,0),(.525,-16),(.58,-2),(1,0)], f), pitch=-10*ss(.2,.35,f)*ss(.8,.7,f), su=2, giu=1, ciglio=.6 - 1.6*ss(.3,.38,f)*ss(.75,.7,f), pupilla=.15 + .3*ss(.3,.4,f)*ss(.8,.7,f))
        e['su'] -= b*(CHIUDE[0]+e['su']); e['giu'] -= b*(CHIUDE[1]+e['giu']); return e
if ORSO and not CICLO or AZIONE == 'ritto':
    _busto = busto
    def busto(f, tutto=False):
        r = _busto(f, tutto)
        if tutto: r[0]['mandibola'][2] = r[0]['testa'][2]
        return r
if CICLO: POSE = 24
cerca(); molleggia()
if AZIONE != 'ritto' and not (ORSO and AZIONE == 'passo'): cade()       # in piedi e all'ambio un piede a terra c'e' sempre: niente volo da verificare

# ---------------------------------------------------------------- scena
sc = bpy.context.scene; cam = sc.camera; ALT = 232; VIDEO, TRE = 'video' in ALTRO, 'trequarti' in ALTRO; sc.render.fps = 60 if VIDEO else 24
giri = round((3.6 if AZIONE == 'corsa' else 4)/TEMPO) if CICLO else 1; lento = 1      # tutto a velocita' vera
N = round(TEMPO*giri*60*lento) if VIDEO else POSE; f_di = (lambda i: i/N*giri) if VIDEO else (lambda i: i/POSE)
for i in range(-60, 90):
    m = bpy.data.materials.get(f's{i%2}') or materia(f's{i%2}', 1, (.20,.24,.13) if i % 2 else (.235,.275,.155)); x0, x1 = i*.5*ALT, (i+1)*.5*ALT
    o = maglia('suolo', [M3((x0,-1), -30*ALT), M3((x1,-1), -30*ALT), M3((x1,-1), 30*ALT), M3((x0,-1), 30*ALT)], [(0,1,2,3)]); o.data.materials.append(m)
if CICLO: largo, alto = 2.45, .66; dove_ = lambda f: S*f
elif AZIONE == 'balzo': largo, alto = 5.3, 1.36; dove_ = lambda f: D*ss(.22, .74, f)*.96 + 10
else: largo, alto = 4.3, 1.10; dove_ = lambda f: -20
lontano = 5*max(1, ALT*K); v = Vector((.72, -.64, .26))*lontano if TRE else Vector((0, -1, .10))*lontano
for i in range(N+1):
    f = f_di(i); applica(f, i+1); cam.location = Vector((dove_(f)*K, 0, ALT*K*alto)) + v; cam.keyframe_insert('location', frame=i+1)
cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = ALT*K*largo; cam.data.clip_end = 100
PIEGA.clear(); SCARTI.clear(); SOTTO.clear()
for i in range(401): posa(i/400)
print('PIEGHE, gradi (0 = dritta, sotto zero = al contrario):', {k: (round(min(v)), round(max(v))) for k, v in PIEGA.items()})
SCARTI.sort(key=lambda s: -s[0]); print('PIEDE che non arriva, px:', [(round(float(a),1), b, c) for a, b, c in SCARTI[:6]], 'su', ALT)
SOTTO.sort(); print('SOTTO terra, px:', [(round(float(a),1), b, c) for a, b, c in SOTTO[:4]])
A_ = [matrici(posa(i/400)[0]) for i in range(0, 401)]; OSSI = [n for n in OSSA if not n.startswith(('m_', 'mus_', 'occhio', 'palp', 'ciglio'))]
sca = sorted(((round(math.degrees((A_[i+1][n].to_3x3() @ A_[i][n].to_3x3().transposed()).to_quaternion().angle), 1), n, round(i/400, 2)) for i in range(400) for n in OSSI), reverse=True); print('SCATTI, gradi in un quattrocentesimo di giro:', sca[:5])
sc.frame_start, sc.frame_end = 1, N; sc.view_settings.view_transform = 'Standard'; sc.render.engine = 'BLENDER_EEVEE'
nome = f'{CART}/{CHI}-{AZIONE}' + ('-tq' if TRE else ''); w, h = (960, 540) if VIDEO else (480, 300); sc.render.resolution_x, sc.render.resolution_y = w, h
if VIDEO:
    r = sc.render.image_settings
    if hasattr(r, 'media_type'): r.media_type = 'VIDEO'
    r.file_format = 'FFMPEG'; g = sc.render.ffmpeg; g.format, g.codec, g.constant_rate_factor = 'MPEG4', 'H264', 'HIGH'; sc.render.filepath = nome + '.mp4'; bpy.ops.render.render(animation=True); bpy.ops.wm.save_as_mainfile(filepath=nome + '.blend')
else:
    pz = []
    for i in range(12):
        sc.frame_set(1 + round(i*POSE/(12 if CICLO else 11))); sc.render.filepath = f'{CART}/tmp-{CHI}-{AZIONE}.png'; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath); a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); pz.append(a.reshape(h, w, 4)); bpy.data.images.remove(im)
    f = np.concatenate([np.concatenate(pz[i:i+3], 1) for i in (9, 6, 3, 0)], 0); im = bpy.data.images.new('striscia', f.shape[1], f.shape[0]); im.pixels.foreach_set(f.ravel()); im.filepath_raw = nome + '.png'; im.file_format = 'PNG'; im.save()
