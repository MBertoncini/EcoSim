"""La cicogna bianca. Misure da foto vere (Wikimedia Commons): il passo nel campo arato, la ferma in piedi, il volo da sotto e di lato a collo teso.
Uso: blender -b -P cicogna.py -- <cartella> [viste...]   -> cicogna.blend e cicogna-viste.png"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelli_grandi import *

# ---- scheletro: un metro e cinque dal becco alla coda, due metri d'ala. Collo di sette pezzi, tarso lungo quanto la gamba
SEC = [(.02 + .96*i/16, -95 + 11*i/16, -91 - .6*i*.6, .250 + .016*math.sin(.3 + i/16*2.4), .5) for i in range(17)]
PRI = [(t, a, c, l, mo) for t, a, c, l, mo in zip([.02,.11,.20,.29,.38,.48,.58,.69,.80,.90,1.0], [-80,-72.5,-65,-57,-49,-41,-32,-23,-14,-5,4], [-95,-95.4,-95.8,-96.2,-96.6,-97,-97.4,-97.8,-98.2,-98.6,-99], [.268,.284,.306,.334,.366,.398,.425,.438,.434,.408,.345], [.7,.8,.9,1,1.15,1.3,1.5,1.7,1.9,2.1,2.2])]
TER = [(.38, -101, -85, .21, .4), (.55, -100, -86, .25, .4), (.72, -99, -88, .275, .4), (.88, -97, -90, .275, .4)]
MISURE = dict(collo_base=(.160,0,.022), collo=(.041,)*7, collo_riposo=(3,1,0,0,0,0,0), bacino=(-.050,0,.008), coda_base=(-.172,0,.010), cerniera=(.030,0,-.012), dolce_bacino=.05,
    timoniere=dict(n=12, l=.215, largo=.014), zampa=dict(anca=(-.035,.043,-.038), ossa=(.088,.245,.222), palmo=.006, dita=[(2,.037,.030,.010),(-27,.031,.024,.009),(30,.032,.026,.009),(182,.016,.012,.009)]),
    ala=dict(spalla=(.098,.062,.044), spalla_chiusa=(.085,.066,.046), converge=8, ossa=(.185,.225,.112), aperta=(-18,20,-7), chiusa=(-88,72,-92), centro=-38, fianco=-96, orlo=.040, spesso=.024, strato=.0007, strato_chiuso=.0013, alula=.12, remiganti=remiganti(TER, SEC, PRI)))
BIANCO, CREMA, NERO, GRIGIO, ROSSO = (.80,.79,.755), (.66,.60,.50), (.011,.011,.013), (.060,.058,.056), (.50,.045,.020)
schiara = lambda c, k: tuple(min(1, v*k) for v in c)

def costruisci():
    vuota(); u = Uccello(MISURE); u.pelli = []; O = u.R['testa'].translation; capo = lambda t, a, l=0.0: O + Vector((t, l, a))*K; rnd = random.Random(4)
    # ---- tronco e collo in un pezzo solo: x, dorso, ventre, mezza larghezza (millimetri)
    T = [(-205,17,3,9,0),(-178,33,-16,26,0),(-142,53,-42,43,0),(-95,72,-65,58,.05),(-40,85,-81,69,.07),(18,91,-89,75,.06),(66,89,-87,74,0),(106,82,-74,66,0),(140,71,-52,53,0),(168,60,-32,40,0),(198,51,-13,31,0),(235,47,-3,25.5,0),(285,46,1,23,0),(340,46,2.5,22,0),(395,46.5,3.5,21.5,0),(440,48,3,22.5,0)]
    pezzi = [tubo('tronco', [sezione(Vector((x,0,(t+b)/2))*K, Z, Y, (t-b)/2*K, (t-b)/2*K, w*K, 2.1, q) for x,t,b,w,q in infittisci(T, 6)])]
    for q in (1, -1): pezzi += [palla(Vector((92, 42*q, 34))*K, (54, 30, 38), K, .2), palla(Vector((58, 30*q, -44))*K, (72, 38, 36), K, .12)]
    C = [(-38,21,20,20.5),(-26,27.5,25,25.5),(-10,32,28,28.5),(8,32.5,28,28),(24,29,26,24.5),(38,22.5,22.5,19.5),(50,16.5,18,14.8),(60,12.5,15,11.6)]
    pezzi.append(tubo('capo', [sezione(capo(t,(a-b)/2), Z, Y, (a+b)/2*K, (a+b)/2*K, w*K, 2.15, .03) for t,a,b,w in infittisci(C, 5)]))
    corpo = unisci(pezzi, .0038, 6); corpo.name = 'cicogna'
    def dove(p): d = (p-O)/K; return p.x/K, abs(p.y)/K, p.z/K, d.x, d.z
    def pelo(p, n):
        x, y, z, t, a = dove(p); f = macchia(p.x*22, p.y*30, p.z*30)*.6 + macchia(p.x*70, p.y*90, p.z*90)*.4
        c = mix(BIANCO, CREMA, .10 + .30*max(0, f) + .18*ss(-20, -70, z))
        if t > -10:
            # la pelle nuda e nera attorno all'occhio, a punta verso il becco
            e = math.hypot((t-24)/(15 if t > 24 else 10.5), (a-6.5 + .10*(t-24))/5.6); c = mix(c, NERO, ss(1.15, .85, e)); c = mix(c, (.05,.03,.025), ss(50, 58, t)*.8)
        return c
    colora(corpo, pelo); m = piumaggio('piume', .85, .15); corpo.data.materials.clear(); corpo.data.materials.append(m); pc = pesi_corpo(u, .024); u.pelli.append((corpo, [pc(v.co) for v in corpo.data.vertices]))
    def verso(p, n):
        x, y, z, t, a = dove(p); g = (schiara(CREMA, .62), .16)
        if t > 52 or math.hypot((t-23)/1.25, a-6.5) < 9.5 and y > 12: return None
        if t > -36: return (13 - 7*ss(-10, 46, t))*K, .30, -X - Z*.10, .03, .07, None
        if x > 215: return 21*K, .30, -X - Z*.10, .05, .07, g
        if x > 130: return 34*K, .36, -X - Z*.2*(1 if z < 10 else .1), .06, .07, g
        return (48 if x > -120 else 42)*K, .50, -X, .02, .07, g
    o, w = piume(corpo, 11000, verso, pc, m); u.pelli.append((o, w))
    # ---- la gala del petto: penne lunghe e sciolte che pendono alla base del collo
    mu = Mucchio()
    for fila in range(7):
        for i in range(13):
            g = fila/6; x = lerp(232, 146, g) + rnd.uniform(-6, 6); al = lerp(-1, 1, (i + .5*(fila % 2))/12)*(66 + 8*g) + rnd.uniform(-4, 4); s_, c_ = math.sin(rad(al)), math.cos(rad(al))
            h, n = corpo.closest_point_on_mesh(Vector((x*K, s_*.15, .020 - c_*.15)))[1:3]; n = n.normalized(); d = Vector((-.90, .12*s_, -.36*c_ - .08)) + Vector([rnd.gauss(0, .07) for _ in 'xyz']); d = (d - n*min(0, d.dot(n) - .14)).normalized()
            L = (66 + 34*math.sin(math.pi*min(1, .2 + g)))*K*rnd.uniform(.8, 1.2); tono = rnd.uniform(.90, 1.04)
            penna(mu, telaio(h + n*.003, d, n), L, L*.070, L*.070, 1, (lambda u_, p=pc(h): p), lambda s2, a, b, tono=tono: schiara(mix(BIANCO, CREMA, .25*(1-a) + .30*(abs(b) < .1)), tono), nu=9, punta=.72, bombata=.35, curva_=-.06, due=False)
    o = mu.oggetto('gala', m); u.pelli.append((o, mu.W))
    # i fianchi: le penne del petto che si chiudono sopra la piega dell'ala
    mu = Mucchio()
    for z, q in LATI:
        for fila in range(7):
            for i in range(15):
                x = lerp(150, 30, fila/6) + rnd.uniform(-4, 4); al = lerp(34, 106, (i + .5*(fila % 2))/14); h, n = corpo.closest_point_on_mesh(Vector((x*K, q*math.sin(rad(al))*.15, .004 - math.cos(rad(al))*.15)))[1:3]; n = n.normalized()
                d = Vector((-1, 0, -.20)); d = (d - n*(d.dot(n) - .16)).normalized(); L = lerp(74, 62, fila/6)*K*rnd.uniform(.85, 1.15); tono = rnd.uniform(.94, 1.03)
                penna(mu, telaio(h + n*.0075, d, n), L, L*.21, L*.21, 1, (lambda u_, p=pc(h): p), lambda s2, a, b, tono=tono: schiara(mix(BIANCO, CREMA, .12 + .25*(abs(b) < .1)), tono), nu=6, punta=.5, bombata=.3, curva_=-.09, due=False)
    o = mu.oggetto('fianchi', m); u.pelli.append((o, mu.W))
    # ---- ali: remiganti e grandi copritrici nere, il resto bianco; sotto le copritrici sono tutte bianche
    scure = piumaggio('remiganti', .50, .35, (.9,.95,1)); nR = len(MISURE['ala']['remiganti'])
    def tinta(fila, i, n):
        tono = 1 + .18*macchia(i*7.3 + (fila if isinstance(fila, int) else 5)*3.7, 1.3, 2.2); mano = ss(n-12.5, n-10.5, i)
        def f(sotto, u_, v):
            if fila == 'rem': c = mix(NERO, GRIGIO, (.45 if v > 0 else .15)*ss(.15, .45, u_)*ss(.95, .6, u_)*(0 if sotto else .9)) if not sotto else schiara(NERO, 1.7)
            elif fila == 'alula': c = NERO
            elif sotto: c = mix(mix(BIANCO, CREMA, .18), NERO, .95*ss(.5, .62, u_)*ss(n-5.5, n-3, i) if fila == 0 else 0)
            else: nero = 1 if fila == 0 else max(mano, 0 if fila > 1 else .0); c = mix(mix(BIANCO, CREMA, .12), NERO, nero)
            return schiara(c, tono*((1.8 if fila == 'rem' else .8) if abs(v) < .1 else 1))
        return f
    fila = [(.0,.125,.034,34,1,1),(.20,.100,.034,36,1,1),(.38,.078,.030,40,1,1),(.54,.062,.027,44,1,1),(.68,.050,.024,48,1,1),(.82,.038,.020,54,1,1),(.95,.026,.016,62,1,1)]
    veste_ali(u, tinta, scure, lambda i: (.014, .0265) if i < nR-11 else (.0155, .0325), fila, lambda j: (.48*ss(3.2, 5.2, j), lerp(.64, .38, ss(3.5, 10, j))))
    braccio(u, m, BIANCO)
    def scap(j, i, n):
        t = 1 + .10*macchia(i*3.3, j*5.1, 7); return lambda sotto, u_, v: schiara(mix(BIANCO, CREMA, .14 + .2*ss(.8, 1, max(u_, abs(v)*.9))), t*(.86 if abs(v) < .1 else 1))
    scapolari(u, scap, m, [((-.062,.012,.094,.14,.052),(-.010,.090,.068,.17,.054)),((-.016,.012,.099,.13,.050),(.038,.094,.070,.155,.052)),((.030,.012,.099,.115,.048),(.080,.092,.066,.135,.048)),((.074,.012,.094,.095,.044),(.114,.082,.060,.11,.044))], 9)
    coda_a_misura(u, lambda i, n: lambda s_, u_, v: schiara(mix(BIANCO, CREMA, .15 + .15*s_), .85 if abs(v) < .1 else 1), m, .031, lambda k: 1 - .10*k*k, (.10, .12, lambda s_, u_, v: mix(BIANCO, CREMA, .15 + .2*ss(.7, 1, u_))), punta=.16)
    # ---- zampe: lunghe, sottili, rosse, a scudetti; calzoni corti e mezza gamba nuda
    def pelle(p, s_): c = mix(ROSSO, (.50,.10,.06), .5 + .6*macchia(p.x*120, p.y*120, p.z*60)); return mix(c, (.70,.42,.36), .5*s_)
    zampe_squame(u, materia('pelle', .5), materia('unghia', .4, (.055,.035,.030)), pelle, .0058, .0052, .0036, scudi=26, nuda=(.34, .0082, .0060), uncino=34, schiaccia=.80, grossa=1.5)
    for z, q in LATI:
        # la pelle fra le dita davanti: poca, solo alla radice
        R = u.R; F = R[f'piede.{z}'].translation; A, B, C_ = (R[f'dito{j}a.{z}'] for j in (0, 1, 2)); V = []; su = R[f'piede.{z}'].to_3x3() @ Z
        for P1 in (B, C_):
            a, b = A @ Vector((0, .020, 0)), P1 @ Vector((0, .018, 0)); o = maglia('membrana', [F + X*.004 + su*.0012, a + su*.0012, (a+b)/2 - X*.005 + su*.0005, b + su*.0012, F + X*.004 - su*.0012, a - su*.0012, (a+b)/2 - X*.005 - su*.0012, b - su*.0012], [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
            colora(o, lambda p, n: schiara(ROSSO, .8)); o.data.materials.append(materia('membrana', .5)); u.pelli.append((o, [[(f'piede.{z}', 1)]]*len(o.data.vertices)))
    coscia(u, m, lambda p, n: mix(BIANCO, CREMA, .2), [(0,.050,.032),(.45,.054,.038),(.95,.046,.034),(1.10,.036,.028),(1.22,.025,.021),(1.33,.0155,.014),(1.42,.0088,.0085)], 800, lambda p, n: (34*K, .34, Vector((-.3,0,-1)), .07, .07, (schiara(CREMA, .7), .15)))
    # ---- becco: un pugnale rosso, dritto, piu' lungo del capo
    osso = materia_cornea('becco', .38)
    def rosso(d, n): f = macchia(d.x*.05, d.y*.2, d.z*.25); c = mix((.52,.050,.020), (.36,.028,.015), .5 + .8*f); c = mix(c, (.16,.030,.020), ss(8, 2, abs(d.z + .05*(d.x-60) - 6))*ss(64, 78, d.x)*ss(112, 92, d.x)*.5*(n.y*n.y > .5)); return mix(c, (.70,.24,.085), ss(196, 232, d.x))
    corno(u, 'becco', [(44,2.5,12.6,12.0),(62,1.2,11.8,10.4),(86,-.8,10.2,8.8),(116,-3.2,8.2,7.1),(150,-6.0,6.1,5.4),(184,-8.7,4.1,3.9),(212,-10.7,2.4,2.5),(228,-11.7,1.2,1.4),(234,-12.0,.5,.6)], rosso, 'testa', capo, osso, 1.8, 28, 6)
    corno(u, 'becco_giu', [(34,-12.2,4.6,13.6),(58,-12.4,6.4,10.2),(86,-12.3,6.2,8.1),(116,-12.1,5.3,6.5),(150,-12.2,4.2,4.9),(184,-12.5,2.9,3.5),(212,-12.7,1.7,2.2),(226,-12.6,.9,1.2),(231,-12.5,.4,.5)], rosso, 'mandibola', capo, osso, 1.9, 28, 6)
    for q in (1, -1):
        o = lungo('narice', [(capo(t, a, l*q), h*K, .9*K, Z) for t, a, l, h in ((72,5.2,7.6,.3),(77,4.6,7.6,1.0),(85,3.6,7.2,1.1),(92,2.7,6.9,.3))], 10); o.data.materials.append(materia('narice', .9, (.03,.006,.005))); segui(u, o, 'testa')
    occhi(u, m, K, (.0235, .0178, .0065), (.30, .95, .02), .0074, ((.050,.032,.022), (.020,.014,.011), (.03,.025,.025)), lambda p, verso_, fi, x: mix(NERO, (.018,.017,.018), ss(8, 18, fi)), apre=(42, 42), angolo=72, inclina=-4, pupilla=33, iride=63, colmo=-.05)
    u.armatura(); return u

# ---- le pose
def ritta(u=None, h=0., **p):
    """In piedi, il collo a esse, il becco un po' in giu'."""
    q = dict(pos=(0,0,.478+h), becc=30, schiena=2, collo=(40,66,92,101,97,86,62), testa=-24, coda=dict(apri=2.4, alza=3), ala=dict(piega=1, carico=0), zampa=dict(tarso=-88, stringe=-.02, apre=1, femore=-12), palpebre=0)
    for z, s in LATI: q[f'zampa_{z}'] = dict(posto=(.016, .040*s, .0062+h))
    q.update(p); return q
VOLO = dict(collo=(4,1,-2,-3,-3,-3,-2), testa=-3, coda=dict(apri=17), ala=dict(alza=5, polso=5, carico=10, apri=1.0), zampa=dict(femore=-24, tibia=-177, tarso=-178, piede=176, stringe=.25, apre=0))
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; u = costruisci(); luci(); cam = Camera()
    if len(sys.argv) - sys.argv.index('--') == 2: bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/cicogna.blend')
    c = (.02, 0, .47); H = lambda: centra_testa(u, .075); P = ritta(); P2 = ritta(becc=17, zampa_s=dict(posto=(.17, .040, .0062), tarso=-62), zampa_d=dict(posto=(-.13, -.040, .03), tarso=-128, piede=-50))
    viste_(u, cam, f'{FUORI}/cicogna-viste.png', dict(lato=(-90,2,1.08,c,P), trequarti=(-42,10,1.08,c,P), davanti=(-4,3,1.08,c,P), passo=(-90,2,1.08,c,P2), sotto=(-90.1,-85,2.15,(.05,0,0),VOLO), sopra=(-90.1,85,2.15,(.05,0,0),VOLO), fianco=(-90,0,1.3,(.1,0,0),VOLO), testa=(-90,0,.36,H,P)))
