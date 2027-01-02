"""Il corvo imperiale. Misure da foto vere (Wikimedia Commons): il posato di profilo, il passo sulla neve, il volo da sotto e di lato, la testa.
Uso: blender -b -P corvo.py -- <cartella> [viste...]   -> corvo.blend e corvo-viste.png"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelli_grandi import *

# ---- scheletro: un metro e venticinque d'ala per sessantaquattro centimetri, becco e coda a cuneo compresi
SEC = [(.03 + .95*i/8, -95 + 11*i/8, -91 - .6*i, .182 + .014*math.sin(.3 + i/8*2.4), .5) for i in range(9)]
PRI = [(t, a, c, l, mo) for t, a, c, l, mo in zip([.03,.12,.22,.32,.42,.53,.65,.77,.89,1.0], [-79,-70,-61,-52,-43,-34,-25,-16,-7,3], [-94,-94.3,-94.6,-95,-95.3,-95.6,-96,-96.3,-96.6,-97], [.196,.203,.215,.235,.262,.292,.312,.315,.285,.200], [.7,.8,.9,1,1.15,1.35,1.6,1.8,2,2.1])]
TER = [(.45, -101, -86, .125, .4), (.66, -99, -88, .150, .4), (.86, -97, -90, .170, .4)]
MISURE = dict(collo_base=(.088,0,.010), collo=(.033,.033,.033), collo_riposo=(9,4,0), bacino=(-.030,0,.006), coda_base=(-.112,0,.007), cerniera=(.016,0,-.013), dolce_bacino=.03,
    timoniere=dict(n=12, l=.240, largo=.009), zampa=dict(anca=(-.032,.030,-.016), ossa=(.062,.100,.066), palmo=.007, dita=[(3,.024,.021,.018),(-24,.019,.015,.015),(27,.018,.015,.015),(180,.017,.012,.022)]),
    ala=dict(spalla=(.058,.036,.024), spalla_chiusa=(.040,.039,.016), converge=8, ossa=(.086,.106,.060), aperta=(-20,24,-8), chiusa=(-88,70,-91), centro=-38, fianco=-99, orlo=.024, spesso=.014, strato=.0006, strato_chiuso=.0010, alula=.075, remiganti=remiganti(TER, SEC, PRI)))
NERO, FUMO, VIOLA, BLU = (.0050,.0048,.0056), (.016,.0145,.015), (.013,.0105,.020), (.0075,.010,.018)
schiara = lambda c, k: tuple(v*k for v in c)

def costruisci():
    vuota(); u = Uccello(MISURE); u.pelli = []; O = u.R['testa'].translation; capo = lambda t, a, l=0.0: O + Vector((t, l, a))*K; rnd = random.Random(9)
    # ---- tronco: x, dorso, ventre, mezza larghezza (millimetri). Petto alto e ventre che risale: niente palla
    T = [(-136,13,0,8,0),(-118,21,-13,17,0),(-94,29,-31,27,0),(-62,41,-60,40,.05),(-26,51,-79,49,.08),(12,57,-92,55,.06),(48,57,-95,55,0),(80,54,-87,50,0),(104,50,-76,44.5,0),(128,46,-63,38.5,0),(150,42.5,-45,31.5,0),(172,40,-26,26,0),(192,40.5,-12.5,23.7,0)]
    pezzi = [tubo('tronco', [sezione(Vector((x,0,(t+b)/2))*K, Z, Y, (t-b)/2*K, (t-b)/2*K, w*K, 2.1, q) for x,t,b,w,q in infittisci(T, 5)])]
    for q in (1, -1): pezzi += [palla(Vector((56, 27*q, 16))*K, (36, 18, 25), K, .2), palla(Vector((34, 18*q, -28))*K, (48, 24, 21), K, .12)]
    # ---- capo: lungo e basso, la fronte scende dritta nel becco, la gola e' piena
    C = [(-30,19,20,19),(-20,22.5,21,21.5),(-8,24.5,21.5,22.5),(5,24.8,21,21.5),(17,22.8,19.5,19),(27,19.8,17.8,15.8),(36,16.6,16,12.6),(43,13.5,14,9.8)]
    pezzi.append(tubo('capo', [sezione(capo(t,(a-b)/2), Z, Y, (a+b)/2*K, (a+b)/2*K, w*K, 2.2, .04) for t,a,b,w in infittisci(C, 5)]))
    for q in (1, -1): pezzi += [palla(capo(17, 11, 15*q), (14, 5.5, 4), K, .22), palla(capo(8, -7, 16*q), (16, 7.5, 10), K)]
    corpo = unisci(pezzi, .0024, 6); corpo.name = 'corvo'
    def dove(p): d = (p-O)/K; return p.x/K, abs(p.y)/K, p.z/K, d.x, d.z
    def pelo(p, n):
        x, y, z, t, a = dove(p); f = macchia(p.x*60, p.y*80, p.z*80)*.6 + macchia(p.x*160, p.y*190, p.z*190)*.4
        c = mix(NERO, FUMO, .35 + .4*f); c = mix(c, VIOLA, ss(75, 130, x)*.55*(1 - ss(-4, 10, t))); c = mix(c, BLU, ss(0, 30, z)*ss(90, 20, x)*.5); return mix(c, NERO, ss(-12, 6, t)*.5)
    colora(corpo, pelo); m = piumaggio('piume', .42, .5, (.90,.89,1)); corpo.data.materials.clear(); corpo.data.materials.append(m); pc = pesi_corpo(u, .018); u.pelli.append((corpo, [pc(v.co) for v in corpo.data.vertices]))
    # ---- le penne del corpo: corte e fitte sul capo, tonde sul ventre
    def verso(p, n):
        x, y, z, t, a = dove(p)
        if t > 41 or math.hypot(t-17, a-4) < 7 and y > 12: return None
        if t > -18: return (9.5 - 4*ss(0, 34, t))*K, .36, -X - Z*.15, .03, .22, None
        if x > 112: return 20*K, .34, -X - Z*.2*(1 if z < 8 else .1), .05, .22, (schiara(VIOLA, 1.7), .35)
        if x > 66: return 24*K, .50, -X - Z*.1, .04, .2, (schiara(VIOLA, 1.6), .35)
        return (26 if x > -90 else 30)*K, .55, -X, .02, .2, (schiara(FUMO, 1.5), .35)
    o, w = piume(corpo, 11000, verso, pc, m); u.pelli.append((o, w))
    # ---- la gola ispida: penne lunghe, a lancia, che pendono staccate una dall'altra
    lancia = piumaggio('gola', .36, .6, (.88,.86,1)); mu = Mucchio()
    for fila in range(8):
        for i in range(15):
            g = fila/7; x = lerp(208, 128, g) + rnd.uniform(-4, 4); al = lerp(-1, 1, (i + .5*(fila % 2))/14)*(62 + 10*g) + rnd.uniform(-3, 3); s_ = math.sin(rad(al)); c_ = math.cos(rad(al))
            h, zc = corpo.closest_point_on_mesh(Vector((x*K, s_*.06, .012 - c_*.06)))[1:3]; n = zc.normalized(); d = (Vector((-.92, .10*s_, -.34*c_ - .10)) + Vector([rnd.gauss(0, .06) for _ in 'xyz'])); d = (d - n*min(0, d.dot(n) - .17)).normalized()
            L = (26 + 10*math.sin(math.pi*min(1, .25 + g)))*K*rnd.uniform(.85, 1.15); tono = rnd.uniform(.75, 1.35)
            penna(mu, telaio(h + n*.0016, d, n), L, L*.085, L*.085, 1, (lambda u_, p=pc(h): p), lambda s2, a, b, tono=tono: schiara(mix(mix(NERO, VIOLA, .55), schiara(VIOLA, 2.0), ss(.55, 1, a)*.7 + .25*(abs(b) < .1)), tono), nu=7, punta=.75, bombata=.35, curva_=.05, due=False)
    o = mu.oggetto('gola', lancia); u.pelli.append((o, mu.W))
    # ---- ali e coda: lucide, blu sul braccio, brune e opache sotto
    def tinta(fila, i, n):
        tono = 1 + .3*macchia(i*7.3 + (fila if isinstance(fila, int) else 5)*3.7, 1.3, 2.2)
        def f(sotto, u_, v):
            if fila == 'rem': c = mix((.030,.026,.024), (.016,.014,.014), ss(.55, .9, u_)) if sotto else mix(mix(NERO, BLU, .55), FUMO, .25*ss(n-8, n-3, i) + .2*ss(.7, 1, u_)); c = schiara(c, 1 + .30*ss(.75, 1, v))
            elif fila == 'alula': c = mix(NERO, BLU, .4)
            elif sotto: c = schiara(NERO, 1.25)
            else: c = mix(mix(NERO, BLU, .45), VIOLA, (.1,.25,.4,.5,.6,.6,.5)[fila]); c = mix(c, schiara(VIOLA, 1.9), ss(.78, 1, max(u_, abs(v)*.92))*.55)
            return schiara(c, tono*(1.7 if abs(v) < .1 and fila in ('rem', 0) else 1))
        return f
    fila = [(.0,.086,.024,26,1,1),(.22,.062,.022,28,1,1),(.40,.046,.019,32,1,1),(.56,.037,.016,36,1,1),(.70,.030,.014,40,1,1),(.83,.023,.012,46,1,1),(.95,.016,.009,52,1,1)]
    veste_ali(u, tinta, m, lambda i: (.011, .0225) if i < 12 else (.0115, .0245), fila, lambda j: (.42*ss(3.5, 5.5, j), lerp(.66, .42, ss(4, 9, j))))
    braccio(u, m, NERO)
    def scap(j, i, n):
        t = 1 + .4*macchia(i*3.3, j*5.1, 7); return lambda sotto, u_, v: schiara(mix(mix(NERO, BLU, .4), schiara(VIOLA, 1.6), ss(.74, 1, max(u_, abs(v)*.92))*.5), t*(1.5 if abs(v) < .1 else 1))
    scapolari(u, scap, piumaggio('scapolari', .62, .16, (.88,.86,1)), [((-.036,.008,.050,.090,.032),(-.006,.050,.039,.100,.032)),((-.008,.008,.053,.080,.031),(.022,.053,.039,.090,.031)),((.020,.008,.053,.064,.028),(.046,.052,.037,.076,.028)),((.044,.008,.050,.052,.026),(.064,.047,.033,.060,.026))])
    def coda(i, n): return lambda sotto, u_, v: schiara(mix(mix(NERO, BLU, .35), (.020,.018,.017), .8 if sotto else .1 + .2*u_), 1.7 if abs(v) < .1 else 1 + .2*ss(.7, 1, v))
    coda_a_misura(u, coda, m, .021, lambda k: 1 - .26*k**1.15, (.085, .090, lambda s_, u_, v: mix(NERO, BLU, .3*(1-s_) + .3*ss(.7, 1, u_))), punta=.17)
    # ---- zampe nere a scudetti, dita grosse con cuscinetti, calzoni corti
    pelle = materia('pelle', .42); unghia = materia('unghia', .25, (.010,.010,.011))
    zampe_squame(u, pelle, unghia, lambda p, s_: mix(mix((.020,.019,.021), (.050,.047,.048), .5 + .5*macchia(p.x*300, p.y*300, p.z*300)), (.15,.145,.14), .55*s_), .0042, .0040, .0027, scudi=9)
    coscia(u, m, lambda p, n: mix(NERO, FUMO, .4), [(0,.029,.017),(.45,.032,.022),(.95,.027,.020),(1.3,.021,.016),(1.65,.0135,.012),(1.9,.0092,.0088),(2.06,.0058,.0056)], 620, lambda p, n: (17*K, .36, Vector((-.35,0,-1)), .08, .2, (schiara(FUMO, 1.5), .3)))
    # ---- becco: alto quanto mezza testa, il culmine curvo, il gancio in punta; le setole ne coprono la radice
    osso = materia_cornea('becco', .40); corn = lambda d, n: mix(mix((.016,.015,.017), (.045,.043,.046), ss(.2, .9, n.z)*.7), (.075,.070,.066), .35*max(0, macchia(d.x*.16, d.y*.5, d.z*.6)) + .25*ss(86, 97, d.x))
    corno(u, 'becco', [(28,1.5,12.4,11.6),(40,1.2,12.5,10.4),(52,.2,11.9,9.0),(64,-1.9,10.6,7.5),(74,-4.5,8.9,6.0),(83,-7.8,6.7,4.5),(90,-11.4,4.5,3.1),(95,-15.2,2.5,1.8),(97.4,-18.8,.7,.6)], corn, 'testa', capo, osso, 1.85)
    corno(u, 'becco_giu', [(16,-14.0,3.8,13),(30,-14.9,5.0,10.4),(44,-15.7,5.4,8.4),(58,-16.3,5.1,6.6),(70,-16.8,4.2,4.9),(80,-17.0,3.0,3.4),(88,-16.7,1.4,1.8)], corn, 'mandibola', capo, osso, 1.9)
    setole(u, 'setole', 90, lambda r, q: (lambda a: (capo(33 + r.uniform(0, 8), a, q*(11.9*math.sqrt(max(.02, 1-((a-1.4)/13.4)**2)))), Vector((1, -.13*q + r.gauss(0, .04), -.10 + .012*(a-4) + r.gauss(0, .05))), Vector((0, q*math.sqrt(max(.02, 1-((a-1.4)/13.4)**2)), (a-1.4)/13.4 + .1))))(r.uniform(-5, 14.2)), .024, .0010, lambda a: mix(NERO, schiara(FUMO, 1.6), .6*a), m, curva_=-.05)
    # ---- occhi bruni, piccoli e vicini al becco
    def contorno(p, verso_, fi, x): return mix((.016,.015,.017), NERO, ss(8, 18, fi))
    occhi(u, m, K, (.0165, .0143, .0042), (.34, .94, .03), .0061, ((.085,.050,.030), (.030,.018,.012), (.035,.03,.03)), contorno, apre=(40, 42), angolo=70, inclina=-3, pupilla=31, iride=62, colmo=-.05)
    u.armatura(); return u

# ---- le pose
TERRA = -.0
def posato(u=None, h=0., **p):
    """In piedi: il corpo a trentotto gradi, i tarsi inclinati, la coda in linea col dorso."""
    q = dict(pos=(0,0,.152+h), becc=38, schiena=4, collo=(66,60,36), testa=-4, coda=dict(apri=2.2, alza=6), ala=dict(piega=1, carico=0), zampa=dict(tarso=-54, stringe=.04, apre=2, femore=-12), palpebre=0)
    for z, s in LATI: q[f'zampa_{z}'] = dict(posto=(.036, .027*s, .0045+h))
    q.update(p); return q
VOLO = dict(collo=(9,5,1), testa=-4, coda=dict(apri=15), ala=dict(alza=6, polso=4, carico=9, apri=1.0), zampa=dict(femore=-14, tibia=-176, tarso=178, piede=172, stringe=.7))
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; u = costruisci(); luci(); cam = Camera()
    if len(sys.argv) - sys.argv.index('--') == 2: bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/corvo.blend')
    c = (-.05, 0, .16); H = lambda: centra_testa(u, .026); P = posato()
    viste_(u, cam, f'{FUORI}/corvo-viste.png', dict(lato=(-90,3,.66,c,P), trequarti=(-42,12,.62,c,P), dietro=(-145,18,.62,c,P), davanti=(-4,4,.5,(0,0,.17),P), sotto=(-90.1,-85,1.3,(-.02,0,0),VOLO), sopra=(-90.1,85,1.3,(-.02,0,0),VOLO), testa=(-90,0,.19,H,P), muso=(-40,6,.19,H,P)))
