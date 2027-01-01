"""L'allocco. Misure da foto vere (Wikimedia Commons): il volo di fronte e di lato, l'atterraggio ad ali alte, il posato sul ramo.
Uso: blender -b -P allocco.py -- <cartella> [viste...]   -> allocco.blend e le viste di controllo"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelli import *
from mathutils import noise
K = .001

# ---- scheletro: un metro scarso d'ala, larga e tonda; il collo ha piu' ossa, perche' la testa gira quasi tutta indietro
SEC = [(.02 + .96*i/10, -94 + 10*i/10, -91 - .6*i, .150 + .012*math.sin(.3 + i/10*2.4), .6) for i in range(11)]
PRI = [(t, a, c, l, mo) for t, a, c, l, mo in zip([.03,.12,.22,.32,.42,.52,.64,.76,.88,1.0], [-78,-69.5,-61,-52.5,-44,-35,-26,-16.5,-7,3], [-94,-94.3,-94.6,-95,-95.3,-95.6,-96,-96.3,-96.6,-97], [.158,.166,.176,.188,.200,.208,.209,.200,.178,.140], [.8,.9,1,1.1,1.25,1.4,1.6,1.8,2,2.1])]
TER = [(.45, -100, -86, .112, .5), (.68, -98, -88, .130, .5), (.88, -96, -90, .143, .5)]
MISURE = dict(collo_base=(.066,0,.010), collo=(.014,.014,.014,.014,.014), collo_riposo=(6,4,2,0,0), bacino=(-.025,0,.004), coda_base=(-.088,0,.004), cerniera=(.026,0,-.014), dolce_bacino=.03,
    timoniere=dict(n=12, l=.168, largo=.009, tonda=.10), zampa=dict(anca=(-.020,.030,-.022), ossa=(.046,.074,.046), palmo=.005, dita=[(16,.015,.012,.015),(-22,.017,.012,.016),(105,.013,.010,.013),(188,.010,.009,.013)]),
    ala=dict(spalla=(.044,.036,.020), spalla_chiusa=(.034,.034,.016), converge=3, ossa=(.082,.094,.050), aperta=(-20,22,-6), chiusa=(-88,60,-90), centro=-38, fianco=-85, orlo=.022, spesso=.014, strato=.0006, strato_chiuso=.0010, alula=.055, remiganti=remiganti(TER, SEC, PRI)))
SCURO, BRUNO, RUGGINE, CAMOSCIO, PANNA = (.036,.023,.014), (.105,.062,.034), (.215,.118,.056), (.42,.28,.155), (.74,.63,.48)
macchia = lambda *v: noise.noise(Vector(v))

def costruisci():
    vuota(); u = Uccello(MISURE); u.pelli = []; O = u.R['testa'].translation; capo = lambda t, a, l=0.0: O + Vector((t, l, a))*K
    T = [(-108,11,-3,8,0),(-94,20,-16,16,0),(-70,32,-32,30,0),(-40,42,-50,45,.05),(-5,47,-59,53,.06),(30,47,-61,55,.04),(58,45,-54,51,0),(80,43,-46,47,0),(100,43,-40,45,0),(120,43,-38,45,0),(136,43,-37,45,0)]
    pezzi = [tubo('tronco', [sezione(Vector((x,0,(t+b)/2))*K, Z, Y, (t-b)/2*K, (t-b)/2*K, w*K, 2.05, q) for x,t,b,w,q in infittisci(T, 5)])]
    for q in (1, -1): pezzi += [palla(Vector((42, 26*q, 14))*K, (32, 20, 24), K, .2), palla(Vector((24, 20*q, -30))*K, (44, 26, 24), K, .12)]
    # ---- capo: una palla grande quasi quanto il petto, col viso piatto
    C = [(-46,38,33,41),(-30,45,38,47),(-10,49,41,50.5),(8,47,40,49.5),(20,42,36.5,45.5),(28,35,31,39.5),(33,27,25,31),(36,15,15,18)]
    pezzi.append(tubo('capo', [sezione(capo(t,(a-b)/2), Z, Y, (a+b)/2*K, (a+b)/2*K, w*K, 2.05) for t,a,b,w in infittisci(C, 5)]))
    corpo = unisci(pezzi, .0022, 6); corpo.name = 'allocco'
    def dove(p): d = (p-O)/K; return p.x/K, abs(p.y)/K, p.z/K, d.x, d.z
    def disco(t, y, a): return math.hypot((y-17)/24.5, (a+1 - 3*ss(0, 30, y))/31)                      # due conchiglie attorno agli occhi: 1 sull'orlo
    def viso(t, y, a, f):
        r = disco(t, y, a); c = mix(mix(CAMOSCIO, RUGGINE, .45 + .35*f), PANNA, .18)
        g = math.hypot((y-18.5), (a-5)); c = mix(c, RUGGINE, ss(17, 10, g)*.55); c = mix(c, PANNA, max(ss(4, 1.2, abs(y - 4.5 - .13*abs(a-4)**1.15))*ss(-20, -8, a)*ss(34, 16, a)*.95, ss(10, 4, y)*ss(-6, -14, a)*ss(-32, -20, a)*.7))   # la X chiara fra gli occhi
        c = mix(c, BRUNO, ss(5, 1.5, y)*ss(4, 14, a)*.75)
        return c, r
    def pelo(p, n):
        x, y, z, t, a = dove(p); f = macchia(p.x*60, p.y*90, p.z*90)*.6 + macchia(p.x*160, p.y*200, p.z*200)*.5
        c = mix(RUGGINE, BRUNO, ss(-5, 25, z)*.6 + .3*f); c = mix(c, mix(PANNA, CAMOSCIO, .4 + .4*f), ss(4, -26, z + f*8)*.9)
        e = mix(mix(BRUNO, RUGGINE, .45 + .5*f), SCURO, .25); e = mix(e, PANNA, ss(3.2, 1, abs(y - 11 - .16*(20-t)))*ss(26, 38, a)*.6)
        if t > 2:
            d, r = viso(t, y, a, f); orlo = mix(SCURO, BRUNO, .2 + .4*f); d = mix(d, RUGGINE, .5*ss(.55, .9, r)); e = mix(d, orlo, ss(.86, .94, r)); e = mix(e, mix(BRUNO, RUGGINE, .5), ss(1.10, 1.26, r))
        return mix(c, e, ss(-44, -18, t))
    colora(corpo, pelo); m = pelame(); corpo.data.materials.clear(); corpo.data.materials.append(m); pc = pesi_corpo(u, .012); u.pelli.append((corpo, [pc(v.co) for v in corpo.data.vertices]))
    def verso(p, n):
        x, y, z, t, a = dove(p)
        if t > 2:
            r = disco(t, y, a); via = Vector((-.15, (1 if p.y > 0 else -1)*(y-18), a-4)) if y > 4 or a < 0 else Vector((0, 0, 1))
            if math.hypot(y-18.5, a-5) < 12.5 or (y < 6 and -26 < a < -3): return None
            if r < .88: return 12*K, .15, via, .02, .14, None                                            # raggi sottili, che partono dall'occhio
            if r < 1.12: return 9*K, .55, via, .20, .3, ((.50,.33,.17), .35 if int(y*3+a*5) % 3 else 0)
        if t > -42: return 13*K, .50, -X + Z*.1, .05, .30, (PANNA, .4 if macchia(p.x*300, p.y*300, p.z*300) > .15 else .05)
        if z < 6: return 25*K, .50, -X, .04, .12, (SCURO, .0)
        return 24*K, .58, -X, .04, .25, (mix(PANNA, CAMOSCIO, .4), .5 if macchia(p.x*150, p.y*150, p.z*150) > .12 else .08)
    o, w = piume(corpo, 13000, verso, pc, m); u.pelli.append((o, w))
    # ---- sul petto ogni penna ha una riga scura lungo il rachide, con qualche traversa
    mu = Mucchio(); rnd = random.Random(5); me = corpo.data; vs = [v for v in me.vertices if v.co.x/K < 82 and v.co.x/K > -70 and v.co.z/K < -6]; rnd.shuffle(vs)
    for v in vs[:250]:
        n = v.normal; d = (-X - n*(-X).dot(n)).normalized(); M = telaio(v.co + n*.0026, d, n); L = 26*K*rnd.uniform(.8, 1.2); c = mix(SCURO, BRUNO, rnd.uniform(.1, .6))
        penna(mu, M, L, 1.7*K, 1.7*K, 1, lambda _, p=pc(v.co): p, lambda s_, a, b, c=c: c, nu=4, punta=.7, bombata=.1, curva_=.02, due=False, normale=n)
        for h in (.35, .62): penna(mu, telaio(v.co + n*.0027 + d*L*h - d.cross(n)*4.5*K, (d.cross(n) + d*.3), n), 9*K, .9*K, .9*K, 1, lambda _, p=pc(v.co): p, lambda s_, a, b, c=c: mix(c, CAMOSCIO, .35), nu=3, punta=.5, bombata=.1, curva_=.0, due=False, normale=n)
    o = mu.oggetto('fiamme', m); u.pelli.append((o, mu.W))
    # ---- ali: barrate, morbide, con l'orlo sfrangiato
    def tinta(fila, i, n):
        tono = 1 + .3*macchia(i*7.3 + (fila if isinstance(fila, int) else 5)*3.7, 1.3, 2.2)
        def f(sotto, u_, v):
            if fila in ('rem', 'alula'):
                b = ss(.10, .0, abs((u_*6.3 + .10*math.sin(v*2.4+i) + .08*abs(v)) % 1 - .5) - .17); ch = mix(CAMOSCIO, PANNA, .55 if sotto else .1*(1+v)); sc = mix(BRUNO, SCURO, .3)
                if sotto: sc = mix(sc, CAMOSCIO, .30); c = mix(ch, sc, b*ss(.10, .32, u_ + .12*(v > 0)))
                else: c = mix(mix(RUGGINE, CAMOSCIO, .45 + .3*ss(0, 1, v)), sc, max(b, .25))
                c = mix(c, sc, ss(.90, 1, u_)*.6); return tuple(k*tono*(.65 if abs(v) < .1 else 1) for k in c)
            j = fila
            if sotto: return tuple(k*tono for k in mix(mix(PANNA, CAMOSCIO, .35), BRUNO, (.75*ss(.55, .9, u_) if j == 0 else .25*ss(.6, .9, u_))*(1 if abs(v) < .7 else .5)))
            c = mix(mix(RUGGINE, BRUNO, .5 + .35*macchia(i*2.3, j*9.1, 4)), SCURO, .55*ss(.10, .0, abs((u_*2.6 + .2*abs(v)) % 1 - .5) - .12))
            if j in (0, 1) and v > .2 and int(i*1.7 + j) % 3 == 0: c = mix(c, PANNA, ss(.45, .62, u_)*ss(1.05, .9, u_)*.45)
            c = mix(c, CAMOSCIO, ss(.8, 1, max(u_, abs(v)*.9))*.35); return tuple(k*tono*(.6 if abs(v) < .1 else 1) for k in c)
        return f
    fila = [(.0,.074,.023,28,1,1),(.22,.054,.021,30,1,1),(.40,.042,.018,34,1,1),(.56,.034,.016,38,1,1),(.70,.027,.014,42,1,1),(.83,.021,.012,46,1,1),(.95,.015,.009,54,1,1)]
    veste_ali(u, tinta, m, lambda i: (.012, .021) if i < 14 else (.0125, .023), fila, lambda j: (.26*ss(4.5, 7, j), lerp(.72, .55, ss(4, 9, j))))
    braccio(u, m, BRUNO)
    def scap(j, i, n):
        t = 1 + .5*macchia(i*3.3, j*5.1, 7)
        def f(sotto, u_, v):
            c = mix(mix(RUGGINE, BRUNO, .55), SCURO, max(.6*ss(.35, 0, abs(v)), .4*ss(.10, 0, abs((u_*3) % 1 - .5) - .1)))
            if i >= n-3 and v > .1: c = mix(c, (.86,.78,.64), ss(.35, .5, u_)*ss(1.05, .9, u_)*.95)                    # la fila di macchie bianche sulla spalla
            return tuple(k*t for k in c)
        return f
    scapolari(u, scap, m, [((-.030,.006,.050,.070,.026),(-.006,.047,.040,.080,.027)),((-.006,.006,.052,.062,.026),(.018,.050,.040,.070,.027)),((.018,.006,.052,.050,.024),(.040,.049,.038,.062,.025)),((.040,.006,.050,.044,.022),(.056,.044,.034,.050,.023))])
    def coda(i, n):
        def f(sotto, u_, v):
            centro = abs(i-(n-1)/2) < 1; b = ss(.10, 0, abs((u_*6 + .1*abs(v)) % 1 - .5) - .15); c = mix(CAMOSCIO, PANNA, .5) if sotto else mix(RUGGINE, CAMOSCIO, .25)
            c = mix(c, mix(BRUNO, SCURO, .2), b*(.35 if centro else .85)*(.8 if sotto else 1)); c = mix(c, PANNA, ss(.94, 1, u_)*.5); return tuple(k*(.65 if abs(v) < .1 else 1) for k in c)
        return f
    veste_coda(u, coda, m, .019, (.055, .085, lambda s_, u_, v: mix(mix(PANNA, CAMOSCIO, .4) if s_ else mix(RUGGINE, BRUNO, .5), BRUNO, .5*ss(.25, 0, abs(v)))), punta=.22)
    # ---- zampe: piume fin sulle dita, unghie nere sottili
    PELLE = (.50,.40,.27); pelle = materia('pelle', .9); unghia = materia('unghia', .3, (.02,.017,.015))
    zampe(u, pelle, unghia, lambda p: mix(PANNA, PELLE, .5 + macchia(p.x*400, p.y*400, p.z*400)), True, dict(tarso=.0070, dito=.0046, unghia=.0024))
    coscia(u, m, lambda p, n: mix(PANNA, CAMOSCIO, .45 + .5*macchia(p.x*70, p.y*70, p.z*70)), [(0,.026,.016),(.45,.031,.022),(.95,.029,.021),(1.35,.023,.018),(1.7,.0165,.0135),(2.0,.012,.011),(2.5,.0100,.0095),(3.0,.0092,.0092)], 900, lambda p, n: (14*K, .42, Vector((-.3,0,-1)), .10, .15, (CAMOSCIO, .3)))
    # ---- becco: corto, stretto, giallo spento, mezzo nascosto dalle setole
    osso = materia('becco', .42)
    def becco(nome, pt, padre):
        o = lungo(nome, [(capo(t, a), h*K, w*K, Z) for t, a, h, w in infittisci(pt, 5)], 20, 1.9); colora(o, lambda p, n: mix((.62,.47,.19), (.42,.36,.18), ss(32, 44, (p.x-O.x)/K))); o.data.materials.append(osso); segui(u, o, padre)
    becco('becco', [(26,-6,6,5.4),(34,-7,6,4.8),(39.5,-10.5,5.2,3.9),(43,-15.5,3.7,2.8),(44.6,-20.5,2.0,1.6),(45,-25,.6,.5)], 'testa'); becco('becco_giu', [(26,-15.5,3,4.6),(34,-16.5,2.8,3.8),(39,-18.5,2,2.7),(42,-20,.7,1.1)], 'mandibola')
    for q in (1, -1):
        mu = Mucchio()
        for i in range(46):
            a = rnd.uniform(-4, 14); s = capo(33.5 - .10*abs(a-4), a, 3.5*q); d = Vector((.75, .42*q*rnd.uniform(.3, 1.6), -.9*rnd.uniform(.5, 1.2))); penna(mu, telaio(s, d, X + Z*.4), 14*K*rnd.uniform(.7, 1.1), .8*K, .8*K, 1, lambda _: [('testa', 1)], lambda s_, a_, b_: mix(PANNA, CAMOSCIO, .5*a_), nu=4, punta=.6, curva_=-.2, due=False)
        o = mu.oggetto('setole', m); u.pelli.append((o, mu.W))
    # ---- occhi neri, grandi, rivolti in avanti; la palpebra di sopra e' rosata e coperta di piumino
    def contorno(p, verso_, fi, x): return mix((.085,.045,.035), mix(CAMOSCIO, RUGGINE, .5), ss(8, 20, fi))
    occhi(u, m, K, (.0262, .0178, .0050), (.92, .39, .0), .0130, ((.055,.026,.013), (.022,.011,.007), (.05,.03,.025)), contorno, apre=(52, 50), angolo=74, inclina=3, pupilla=36, iride=62, colmo=.0)
    u.armatura(); return u

def posato(u, h=0., **p):
    """Dritto sul ramo, il corpo a sessantacinque gradi, la testa affondata nelle spalle."""
    q = dict(pos=(0,0,.112+h), collo_lungo=.72, becc=62, schiena=8, collo=(64,60,58,58,56), testa=0, coda=dict(apri=3, alza=2), ala=dict(piega=1, carico=0), zampa=dict(tarso=-84, stringe=.55, apre=3, femore=-8))
    for z, s in LATI: q[f'zampa_{z}'] = dict(posto=(.016, .027*s, .006+h))
    q.update(p); return q
VOLO = dict(collo=(4,4,4,2,0), testa=-3, coda=dict(apri=24), ala=dict(alza=5, polso=2, carico=8, apri=.92), zampa=dict(femore=-12, tibia=-177, tarso=179, piede=172, stringe=.8))
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; u = costruisci(); luci(); G = -math.pi/2; su = lambda **k: (lambda: u.metti(posato(u, **k))); giu = lambda: u.metti(VOLO)
    bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/allocco.blend'); pc = (-.02, 0, .085); L = .42
    u.metti(posato(u)); H = tuple(u.A.pose.bones['testa'].matrix.translation + Vector((.0, 0, .004)))
    D = {'lato':(G,.05,L,pc,su()),'trequarti':(-.7,.12,L,pc,su()),'dietro':(-2.4,.2,L,pc,su(gira=-150)),'davanti':(-.02,.05,L,pc,su()),'sotto':(G-.001,-1.45,1,(-.01,0,0),giu),'sopra':(G+.001,1.45,1,(-.01,0,0),giu),'testa':(G,0,.155,H,su()),'muso':(-.6,.05,.155,H,su()),'viso':(-.02,0,.155,H,su())}
    viste(FUORI, 'allocco', pc, 1.04, D, 620)
