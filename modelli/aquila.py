"""L'aquila reale. Misure da foto vere (Wikimedia Commons): il volteggio visto da sotto, l'atterraggio, la posata sulla roccia, la testa di profilo.
Uso: blender -b -P aquila.py -- <cartella> [viste...]   -> aquila.blend e le viste di controllo"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelli import *
from mathutils import noise
K = .001                                                   # le forme del capo si danno in millimetri

# ---- scheletro: due metri e dieci d'ala per ottantacinque centimetri di corpo
SEC = [(.02 + .96*i/12, -95 + 11*i/12, -91 - .6*i, .262 + .036*math.sin(.25 + i/12*2.3), .5) for i in range(13)]
PRI = [(t, a, c, l, mo) for t, a, c, l, mo in zip([.03,.12,.21,.30,.40,.50,.62,.74,.87,1.0], [-79,-71,-63,-55,-46,-37,-27.5,-18,-8,2], [-94,-94.3,-94.6,-95,-95.3,-95.6,-96,-96.3,-96.6,-97], [.288,.300,.322,.358,.415,.472,.505,.505,.472,.392], [.7,.8,.9,1,1.15,1.35,1.6,1.8,2,2.2])]
TER = [(.45, -100, -86, .20, .4), (.66, -99, -88, .235, .4), (.86, -97, -90, .265, .4)]
MISURE = dict(collo_base=(.150,0,.020), collo=(.042,.042,.042), collo_riposo=(10,4,0), bacino=(-.05,0,.01), coda_base=(-.185,0,.012), cerniera=(.026,0,-.013),
    timoniere=dict(n=12, l=.315, largo=.016), zampa=dict(anca=(-.055,.050,-.030), ossa=(.095,.145,.100), palmo=.012, dita=[(4,.030,.028,.030),(-34,.028,.022,.032),(40,.027,.020,.024),(180,.018,.018,.038)]),
    ala=dict(spalla=(.095,.062,.040), spalla_chiusa=(.076,.080,.034), converge=8, ossa=(.175,.205,.105), aperta=(-20,24,-8), chiusa=(-88,60,-90), centro=-38, fianco=-78, orlo=.040, spesso=.024, strato=.0009, strato_chiuso=.0017, alula=.125, remiganti=remiganti(TER, SEC, PRI)))
SCURO, BRUNO, CUOIO, ORO, GRIGIO, CHIARO = (.030,.018,.012), (.062,.034,.019), (.150,.082,.040), (.43,.205,.060), (.23,.19,.155), (.62,.55,.46)
macchia = lambda *v: noise.noise(Vector(v))

def costruisci():
    vuota(); u = Uccello(MISURE); u.pelli = []; O = u.R['testa'].translation; capo = lambda t, a, l=0.0: O + Vector((t, l, a))*K
    # ---- tronco: x, dorso, ventre, mezza larghezza (millimetri)
    T = [(-222,24,-8,14,0),(-200,36,-26,28,0),(-165,52,-52,46,0),(-115,66,-80,66,.05),(-55,76,-98,82,.08),(10,82,-106,92,.06),(70,82,-104,95,0),(118,76,-88,86,0),(150,68,-66,72,0),(180,60,-46,56,0),(208,55,-32,45,0),(238,53,-26,40,0),(262,54,-26,39,0)]
    pezzi = [tubo('tronco', [sezione(Vector((x,0,(t+b)/2))*K, Z, Y, (t-b)/2*K, (t-b)/2*K, w*K, 2.1, q) for x,t,b,w,q in infittisci(T, 5)])]
    for q in (1, -1): pezzi += [palla(Vector((92, 48*q, 26))*K, (62, 34, 44), K, .2), palla(Vector((55, 38*q, -58))*K, (84, 48, 42), K, .12)]     # spalla e petto: i muscoli che muovono l'ala
    # ---- capo: largo e piatto sopra, l'arcata sporge sull'occhio
    C = [(-52,33,27,35),(-34,38,31,38),(-14,40.5,35,39.5),(6,39.5,33.5,37.5),(24,35.5,30,32.5),(38,29.5,26,26),(50,23.5,22,18.5),(58,20,18,14)]
    pezzi.append(tubo('capo', [sezione(capo(t,(a-b)/2), Z, Y, (a+b)/2*K, (a+b)/2*K, w*K, 2.25, .06) for t,a,b,w in infittisci(C, 5)]))
    for q in (1, -1): pezzi += [palla(capo(20, 20.5, 24.5*q), (25, 11, 6.5), K, .24), palla(capo(8, -12, 27*q), (24, 12, 15), K), palla(capo(43, 5, 14*q), (14, 7, 10), K, .3)]
    corpo = unisci(pezzi, .0036, 6); corpo.name = 'aquila'
    def dove(p): d = (p-O)/K; return p.x/K, abs(p.y)/K, p.z/K, d.x, d.z
    def pelo(p, n):
        x, y, z, t, a = dove(p); f = macchia(p.x*34, p.y*50, p.z*50)*.6 + macchia(p.x*90, p.y*120, p.z*120)*.5
        c = mix(BRUNO, SCURO, ss(20, -60, z + f*30)*.65); c = mix(c, CUOIO, ss(.1, .7, f)*.4*ss(-60, 40, z))
        c = mix(c, (.20,.085,.032), ss(-110, -190, x)*ss(0, -30, z)*.75)                                    # il sottocoda e' fulvo
        nuca = ss(150, 205, x + f*22)*ss(-14, 16, a - (t+30)*.12 + f*12)                                 # oro su nuca e cervice, bruno in faccia e in gola
        c = mix(c, mix(ORO, CUOIO, .25 + .5*max(0, f)), nuca*ss(48, 10, t + f*10)); 
        if t > -60:
            e = mix(mix(BRUNO, CUOIO, .45 + .5*f), mix(ORO, CUOIO, .35), ss(4, 24, a + f*8)*ss(44, 6, t)); e = mix(e, SCURO, ss(-10, -30, a)*.45); e = mix(e, (.13,.10,.08), ss(33, 48, t)*.75)
            e = mix(e, SCURO, ss(17, 9, math.hypot(t-24, (a-9)*1.1))*.6); c = mix(c, e, ss(-48, -8, t + f*10))
        return c
    colora(corpo, pelo); m = pelame(); corpo.data.materials.clear(); corpo.data.materials.append(m); pc = pesi_corpo(u); u.pelli.append((corpo, [pc(v.co) for v in corpo.data.vertices]))
    # ---- le penne del corpo: a lancia sul collo, tonde sul petto
    def verso(p, n):
        x, y, z, t, a = dove(p)
        if t > 52 or math.hypot(t-24, a-8.5) < 13.5 and y > 20: return None
        if t > -30: return (15 - 8*ss(-10, 34, t))*K, .34, -X - Z*.18, .05, .16, None
        x += 60*macchia(p.x*25, p.y*25, p.z*25)
        if x > 140: return 34*K, .28, -X - Z*.25*(1 if z < 0 else .1), .10, .20, (mix((.30,.17,.08), (.62,.36,.13), ss(135, 175, x)), .42*ss(-20, 20, z))
        if x > 95: return 40*K, .46, -X - Z*.1, .05, .18, ((.30,.17,.08), .35)
        return (46 if x > -120 else 38)*K, .62, -X, .02, .18, ((.24,.135,.065), .38)
    o, w = piume(corpo, 12500, verso, pc, m); u.pelli.append((o, w))
    # ---- ali e coda
    def bande(sotto, u_, v, i):
        k = ss(.10, .0, abs((u_*7.5 + .25*math.sin(v*2+i) + .13*macchia(i*3.1, u_*9, v)*4) % 1 - .5) - .16); return k
    def tinta(fila, i, n):
        tono = 1 + .16*macchia(i*7.3 + (fila if isinstance(fila, int) else 5)*3.7, 1.3, 2.2)*2
        def f(sotto, u_, v):
            if fila == 'rem':
                pr = ss(n-10, n-5, i)
                if sotto: c = mix(mix(GRIGIO, CHIARO, .35*ss(.05, .3, u_)*ss(.75, .4, u_)), (.09,.08,.075), bande(1, u_, v, i)*.55*(1-.75*pr)); c = mix(c, SCURO, max(ss(.74, .84, u_), pr*ss(.42, .56, u_))*.9)
                else: c = mix(mix(BRUNO, GRIGIO, .28), SCURO, max(.35*bande(0, u_, v, i), ss(.45, .75, u_)*.75, .7*pr))
                c = tuple(k*(1 + .35*ss(.8, 1, v) - .35*ss(-.6, -1, v)) for k in c); return tuple(k*tono*(.55 if abs(v) < .1 else 1) for k in c)
            if fila == 'alula': return tuple(k*(1 - .3*ss(.4, 1, u_)) for k in mix(BRUNO, SCURO, .5))
            j = fila; c = mix(BRUNO, CUOIO, (.25,.55,.45,.35,.4,.5,.5)[j] + .25*macchia(i*2.3, j*9.1, 4))
            if sotto: c = mix((.085,.047,.026), CUOIO, .25 + .5*macchia(i*1.7, j*4.1, 2)) if j else mix(GRIGIO, BRUNO, .35)
            c = mix(c, SCURO, .45*ss(.6, .1, u_)); c = mix(c, (.40,.27,.16), ss(.72, 1, max(u_, abs(v)*.9))*.42); return tuple(k*tono*(.7 if abs(v) < .1 else 1) for k in c)
        return f
    fila = [(.0,.135,.036,30,1,1),(.22,.098,.034,34,1,1),(.40,.075,.030,38,1,1),(.56,.060,.026,42,1,1),(.70,.048,.023,46,1,1),(.83,.036,.019,52,1,1),(.95,.026,.015,60,1,1)]
    veste_ali(u, tinta, m, lambda i: (.019, .036) if i < 16 else (.021, .040), fila, lambda j: (.46*ss(2.5, 4.5, j), lerp(.62, .36, ss(3, 9, j))))
    braccio(u, m, BRUNO)
    def scap(j, i, n):
        t = 1 + .5*macchia(i*3.3, j*5.1, 7)
        return lambda sotto, u_, v: tuple(k*t*(.65 if abs(v) < .1 else 1) for k in mix(mix(BRUNO, SCURO, .35 + .3*ss(.6, 0, u_)), (.36,.23,.13), ss(.7, 1, max(u_, abs(v)*.92))*.45))
    scapolari(u, scap, m, [((-.055,.012,.088,.15,.050),(.000,.088,.066,.17,.050)),((-.010,.012,.090,.13,.048),(.045,.092,.066,.15,.048)),((.035,.012,.088,.10,.044),(.085,.090,.062,.13,.044)),((.075,.012,.083,.085,.040),(.118,.080,.056,.10,.040))])
    def coda(i, n):
        def f(sotto, u_, v):
            c = mix(GRIGIO, CHIARO, .55*max(0, macchia(i*4, u_*7, v*1.4))*2*ss(.7, .2, u_)) if sotto else mix(BRUNO, GRIGIO, .5); c = mix(c, (.05,.04,.035), .7*ss(.12, .0, abs((u_*6 + .2*macchia(i, u_*8, v)*3) % 1 - .5) - .12)*ss(.15, .4, u_))
            c = mix(c, SCURO, ss(.64, .72, u_ + .05*macchia(i*3, v*2, 0))); return tuple(k*(.6 if abs(v) < .1 else 1 - .3*ss(-.6, -1, v)) for k in c)
        return f
    veste_coda(u, coda, m, .034, (.13, .15, lambda s_, u_, v: mix(mix(BRUNO, (.22,.10,.04), .6 if s_ else .2), (.42,.25,.12), .4*ss(.6, 1, u_))))
    # ---- zampe: calzoni fino alle dita, dita gialle, l'artiglio di dietro e' il piu' lungo
    GIALLO = (.72,.42,.045); pelle = materia('pelle', .55); unghia = materia('unghia', .28, (.012,.011,.012))
    zampe(u, pelle, unghia, lambda p: mix(GIALLO, (.55,.28,.03), .5 + macchia(p.x*400, p.y*400, p.z*400)), True, dict(tarso=.0095, dito=.0080, unghia=.0062))
    coscia(u, m, lambda p, n: mix(BRUNO, (.24,.13,.06), .45 + .6*macchia(p.x*40, p.y*40, p.z*40)), [(0,.056,.034),(.45,.062,.042),(.95,.058,.040),(1.3,.047,.034),(1.65,.032,.026),(2.0,.0205,.019),(2.4,.0175,.0165),(2.85,.0165,.0155)], 900, lambda p, n: (30*K, .42, Vector((-.35,0,-1)), .10, .2, ((.34,.20,.10), .4)))
    # ---- becco: la cera gialla, il corno grigio che si fa nero, l'uncino che scende
    def becco(nome, pt, colore, osso, e=2.0):
        o = lungo(nome, [(capo(t, a), h*K, w*K, Z) for t, a, h, w in infittisci(pt, 5)], 24, e); colora(o, lambda p, n: colore((p-O)/K)); mt = materia(nome, .3); o.data.materials.append(mt); segui(u, o, osso); return o
    corno = lambda d: mix(mix((.80,.52,.05), (.28,.30,.33), ss(61, 66, d.x - d.z*.25)), (.020,.020,.024), ss(71, 86, d.x - d.z*.55))
    becco('becco', [(40,3.0,17.5,15),(54,3.0,16.4,12.6),(62,2.4,14.8,10.9),(70,.6,12.6,9),(77.5,-3.6,9.6,6.8),(83.2,-10,6.6,4.7),(86.6,-17,4.1,2.9),(87.8,-22.5,2.2,1.6),(88,-27.5,.7,.5)], corno, 'testa', 1.8)
    becco('becco_giu', [(24,-13.5,5,17),(40,-14.6,6,13),(56,-14.6,5.6,9.8),(67,-13.6,4.2,7),(75,-12.6,1.6,3.2)], lambda d: mix((.76,.48,.06), (.22,.23,.25), ss(58, 72, d.x)), 'mandibola')
    for q in (1, -1):
        o = lungo('labbro', [(capo(t, a, l*q), r*K, r*K, Z) for t, a, l, r in infittisci([(30,-14.6,24.6,.6),(38,-13.4,21.6,1.3),(46,-12.4,17.3,1.8),(53,-11.5,13.2,1.9),(64,-11.2,10.0,1.3),(74,-11.6,7.6,.7)], 4)], 10); o.data.materials.append(materia('labbro', .45, (.80,.50,.05))); segui(u, o, 'testa')
        o = palla(capo(58.5, 8.5, 11.8*q), (1.7,1.6,3.4), K, .5); o.data.materials.append(materia('narice', .9, (.004,.003,.003))); segui(u, o, 'testa')
    # ---- occhi: ambra, sotto l'arcata
    def contorno(p, verso, fi, x): return mix((.012,.009,.007), mix(SCURO, CUOIO, .35), ss(9, 17, fi))
    occhi(u, m, K, (.0245, .0262, .0090), (.50, .86, .0), .0098, ((.72,.33,.045), (.20,.07,.012), (.10,.08,.06)), contorno, apre=(33, 46), angolo=70, inclina=-7, pupilla=22, iride=58, colmo=-.05)
    # l'arcata: un tetto di penne scure che taglia l'occhio in alto, ed e' cio' che la fa severa
    for q in (1, -1):
        o = lungo('arcata', [(capo(t, a, l*q), h*K, w*K, Z) for t, a, l, h, w in infittisci([(-2,19.5,33.4,1.5,2),(12,20.2,34,3.4,4.8),(25,17.9,31.4,3.6,5.8),(36,14.2,25.4,3.2,4.8),(47,9.4,16.6,1.8,2)], 4)], 14); colora(o, lambda p, n: mix(CUOIO, BRUNO, .35 - .6*n.z)); o.data.materials.append(m); segui(u, o, 'testa')
        o2, w2 = piume(o, 240, lambda p, n: (9*K, .42, -X + Z*.12, .04, .15, None) if n.z > -.3 else None, lambda p: [('testa', 1)], m, 5+q, 'piume_arcata'); u.pelli.append((o2, w2))
    u.armatura(); return u

# ---- le pose di controllo
def posata(u, h=.0, **p):
    """In piedi su un sasso: il corpo a quarantacinque gradi, le ali sul dorso, i piedi sotto il baricentro."""
    q = dict(pos=(0,0,.228+h), becc=43, schiena=4, collo=(68,52,28), testa=-3, coda=dict(apri=3.5, alza=4), ala=dict(piega=1, carico=0), zampa=dict(tarso=-78, stringe=.10, apre=3, femore=-12), palpebre=0)
    for z, s in LATI: q[f'zampa_{z}'] = dict(posto=(.026, .058*s, .0085+h))
    q.update(p); return q
VOLO = dict(collo=(8,4,0), testa=-4, coda=dict(apri=34), ala=dict(alza=7, polso=5, carico=11, apri=1.0), zampa=dict(femore=-14, tibia=-177, tarso=179, piede=172, stringe=.75))
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; u = costruisci(); luci(); G = -math.pi/2; su = lambda **k: (lambda: u.metti(posata(u, **k))); giu = lambda: u.metti(VOLO)
    bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/aquila.blend')
    pc = (-.04, 0, .24); D = {'lato':(G,.05,.40,pc,su()),'trequarti':(-.8,.18,.40,pc,su()),'dietro':(-2.5,.25,.40,pc,su()),'sotto':(G-.001,-1.45,1,(-.02,0,0),giu),'sopra':(G+.001,1.45,1,(-.02,0,0),giu),'fronte':(-.15,-.1,1,(0,0,0),giu),'sopra_posata':(G,1.2,.40,pc,su()),'davanti_posata':(-.05,.1,.40,pc,su())}
    u.metti(posata(u)); H = tuple((u.A.pose.bones['testa'].matrix @ Matrix(((0,0,0,0),(0,0,0,0),(0,0,0,0),(0,0,0,1)))).translation); H = tuple(Vector(H) + Vector((.022,0,.0)))
    D |= {'testa':(G,0,.085,H,su()),'muso':(-.75,.05,.085,H,su()),'davanti':(-.05,0,.085,H,su())}
    viste(FUORI, 'aquila', pc, 2.2, D, 620)
