"""Il riccio (Erinaceus europaeus): novemila aculei veri, a fasce chiare e scure e a ciuffi, faccia larga e pelosa che si stringe solo in fondo, orecchio tondo mezzo nascosto, zampe corte sotto la frangia dei fianchi.
Misure vere: testa e corpo 235 mm, aculei 21, piede 42. Da «Egel drinkt», in piedi di profilo, e «Braunbrustigel»: vedi giri/FONTI-piccoli.md.
Il mantello degli aculei e' una superficie a parte, tesa sulla schiena come una cuffia: quando il riccio si chiude il muscolo che ne fa l'orlo si stringe come il laccio
di un sacco, e lui resta dentro. `palla` da 0 a 1 dice quanto e' chiuso; gli aculei, distesi all'indietro, si drizzano e si incrociano."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piccoli import *

P = dict(schiena=[(0,70), (34,84), (72,85), (108,72), (124,68)], naso=(184,50),
         coda=[(-33,50), (-39,44), (-44,37), (-47,31)],
         davanti=[(88,13,84), (106,23,60), (86,27,38), (95,26,13), (104,26,5), (115,26,2.5)],
         dietro=[(0,18,62), (22,27,40), (-6,25,15), (13,25,5), (26,25,2.5)], fuori_davanti=16, fuori_dietro=18, chiude=(58, 44))
CP, RP = Vector((38, 0, 74)), 56                           # la palla: centro e raggio della pelle, nella posa di partenza
class Riccio(Bestia):
    def posa(s, p):
        """Con `palla` il corpo si raccoglie e il mantello smette di seguire la schiena: diventa una sfera posata a terra."""
        G = super().posa(p); c = ss(0, 1, p.get('palla', 0)); k = s.k; R0 = getattr(s, 'R', None) or G; C = CP*k
        B = Matrix.Translation(Vector(p.get('dove', (40, 0, 68)))*k) @ Matrix.Rotation(rad(p.get('rotta', 0)), 4, 'Z') @ Matrix.Rotation(rad(p.get('rotola', 24)), 4, 'Y') @ Matrix.Translation(-C); mio = [n for n in G if not n.startswith('manto')]
        if c > 0:
            D = Vector(p.get('dove', (40, 0, 68)))*k; S = Matrix.Translation(D) @ Matrix.Scale(1-.42*c, 4) @ Matrix.Translation(-D)
            for n in mio: G[n] = S @ G[n]
        for i, n in enumerate(SPINA):
            a = G[n]; b = B @ R0[n] if c > 0 else a; q = a.to_quaternion().slerp(b.to_quaternion(), c); G['manto%d' % i] = Matrix.Translation(a.translation.lerp(b.translation, c)) @ q.to_matrix().to_4x4(); s.padri['manto%d' % i] = None; s.lunghe['manto%d' % i] = s.lu[i]
        return G
    def metti(s, p, fot=None):
        G = super().metti(p, fot); c = p.get('palla', 0)
        for o in s.manto:
            for i, kb in enumerate(o.data.shape_keys.key_blocks[1:]): kb.value = max(0, 1-abs(c*3-(i+1))); fot is not None and kb.keyframe_insert('value', frame=fot)
        return G
def nuovo():
    b = Riccio('riccio', dict(P), .004)
    b.P.update(orecchio=(tuple(b.capo(7, 2, 28)), tuple(b.capo(0, 23, 36.5))), occhio=tuple(b.capo(31, 6.8, 18.2)), guarda=(.45, .86, .22), cardine=tuple(b.capo(20, -10)), mento=tuple(b.capo(58, -7))); b.R = None; b.R = b.posa({}); return b

TABACCO, SABBIA, SCURO, MUSO, CREMA = (.250,.105,.036), (.64,.315,.100), (.060,.025,.013), (.040,.023,.018), (.88,.60,.30)
# ---- il mantello: x, centro, alto, mezza larghezza, fin dove scende (gradi dal dorso)
STAZ = [(-39,60,10,9,98), (-37,62,23,23,102), (-28,66,35,37,106), (-8,70,42.5,46,108), (20,73,46.5,49.5,108), (50,73,47.5,50,108), (80,70,45.5,47,107), (104,66,41.5,42,100), (120,66,36.5,37,80), (131,67,32.5,33,52), (142,67,27.5,28,40), (149,67,23,22,34)]
TAB = infittisci(STAZ, 8)
def manto(u, v, c=0.0):
    """Un punto del mantello: u dalla groppa (0) alla fronte (1), v da un fianco (-1) all'altro. c: quanto e' chiuso."""
    i = u*(len(TAB)-1); j = min(int(i), len(TAB)-2); x, z, rz, ry, A = TAB[j] + (TAB[j+1]-TAB[j])*(i-j); a = rad(A*v); p = Vector((x, ry*math.sin(a), z + rz*math.cos(a)))
    if c <= 0: return p
    a, w = 2*u-1, v; r = (abs(a)**2.6 + abs(w)**2.6)**(1/2.6); t = rad(168)*min(1, r); az = math.atan2(w, a); q = CP + Vector((math.sin(t)*math.cos(az), math.sin(t)*math.sin(az), math.cos(t)))*RP
    return p.lerp(q, c)
def telaio_manto(u, v, c):
    e = .012; p = manto(u, v, c); du = manto(min(1, u+e), v, c) - manto(max(0, u-e), v, c); dv = manto(u, min(1, v+e), c) - manto(u, max(-1, v-e), c); n = du.cross(dv)
    if n.length < 1e-6: n = p - CP
    n.normalize(); return p, n, (du - n*du.dot(n)).normalized()
CHIUSURE = (1/3, 2/3, 1)

def costruisci():
    vuota(); b = nuovo(); k = b.k; pz = []; nomi = list(b.R)
    pz.append(b.tronco([(-38,66,46,7), (-31,84,34,23), (-12,101,29,36), (16,111,26,41), (48,112,26,42), (78,107,28,39), (102,98,33,34), (120,94,37,31), (134,90,42,27)]))
    pz.append(b.testa([(-12,24,27,28), (3,27.5,27,29.5), (14,27,25,28.5), (24,24.5,22.5,25.5), (33,20,19.5,20.5), (41,15.4,16.6,16), (48,11.8,14,12.8), (54,9.6,11.2,10.8), (60,7.8,8.2,8.8), (64,5.2,5,5.6), (66,1.7,1.6,2)]))
    for q in (1, -1):
        pz += [b.pal((4,20*q,62), (21,13,22), .5), b.pal((98,19*q,66), (14,11,22), .3), b.pal(b.capo(19, -7, 19*q), (14,11,9.5))]
        pz.append(b.zampa('dietro', q, [(0,16,11), (.5,15,11), (.9,13,10.5), (1.2,11,9.5), (1.6,8.2,7.8), (1.95,6.4,6.8), (2.3,5.8,7), (2.7,4.8,7.2)]))
        pz.append(b.zampa('davanti', q, [(1,14,11), (1.4,12.5,10), (1.9,9.8,8.8), (2.3,8,7.6), (2.7,6.4,6.6), (3,5.6,6.8), (3.2,5,7)]))
    pelle = pulita(pz, 1.25*k, 8); pelle.name = 'riccio'
    mand = pulita([b.testa([(18,-9,24.5,19), (28,-8.8,22,17), (38,-8.4,18.4,14.5), (46,-8.2,15.4,12.4), (53,-7.4,12.2,9), (57,-6.8,9.4,4.8)], nome='mandibola')], .9*k, 4); mand.name = 'mandibola'
    coda = b.codino([(0,4.4), (.4,3.0), (.9,1.6), (1,.6)]); liscio(coda); b.scheletro(); W = b.pesa(pelle, ('mandibola', 'orecchio', 'bulbo', 'palp', 'dita', 'manto')); b.rigido(mand, 'mandibola'); b.rigido(coda, 'coda1'); H = b.base_(4)
    def faccia(p):
        """Maschera scura attorno all'occhio e sul muso, guancia e fronte color sabbia."""
        t, u, l = b.nel_capo(p*k); f = rum(p, .09)*.6 + rum(p, .25)*.5; c = mix(SABBIA, TABACCO, .18 + .35*f); s_ = max(ss(37, 50, t - .75*max(0, u-2) + f*6), ss(15, 6, math.hypot((t-36)*.62, u-4.5) + f*4)*.88); return mix(mix(c, SABBIA, .45*ss(8, 18, t)*ss(44, 34, t)), MUSO, s_*.90), t
    def fianco(p):
        f = rum(p, .06)*.7 + rum(p, .2)*.4; c = mix(mix(TABACCO, SABBIA, .55 + .4*f), TABACCO, ss(40, 24, p.z)*.6); return mix(c, SCURO, ss(30, 14, p.z + f*8))
    def sotto(p, n): q = p/k; c, t = faccia(q); return tuple(.55*z for z in mix(fianco(q), c, ss(-4, 10, t))) if t < 62 else (.03,.022,.02)
    colora(pelle, sotto); colora(mand, lambda p, n: mix((.16,.10,.07), (.42,.17,.15), ss(.3, .8, n.dot(H @ Z))*ss(9, 6, abs(p.y)/k))); colora(coda, lambda p, n: (.07,.045,.035)); mp = pelame(); ms = materia('pelle', .5)
    for o in (pelle, mand, coda): o.data.materials.append(mp)
    # ---- il mantello e i suoi aculei, con le tre forme intermedie della chiusura
    nu, nv = 56, 46; V = [manto(i/nu, -1+2*j/nv)*k for i in range(nu+1) for j in range(nv+1)]; cu = maglia('cuffia', V, [(i*(nv+1)+j, i*(nv+1)+j+1, (i+1)*(nv+1)+j+1, (i+1)*(nv+1)+j) for i in range(nu) for j in range(nv)]); liscio(cu); colora(cu, lambda p, n: (.055,.036,.026)); cu.data.materials.append(mp)
    def pesi(x):
        g = [(-8, 22), (22, 52), (58, 92), (104, 118), (126, 140)]; w = np.zeros(len(nomi), np.float32); h = [0]*5; t = [0, 34, 72, 108, 126]
        for i in range(5): h[i] = math.exp(-((x - (t[i] + (t[i+1] if i < 4 else 160))/2)/20)**2)
        for i in range(5): w[nomi.index('manto%d' % i)] = h[i]/sum(h)
        return w
    b.attacca(cu, np.array([pesi(v.co.x/k) for v in cu.data.vertices])); cu.shape_key_add(name='disteso')
    for h in CHIUSURE:
        kb = cu.shape_key_add(name='palla%d' % round(h*3)); kb.value = 0
        kb.data.foreach_set('co', np.array([tuple(manto(i/nu, -1+2*j/nv, h)*k) for i in range(nu+1) for j in range(nv+1)], np.float32).ravel())
    rnd = random.Random(4); QU = 9000; forme = [[] for _ in range(4)]; C, WQ = [], []; lato_ = 4; AVORIO = (.90,.68,.37); tinta = [CREMA, CREMA, AVORIO, (.30,.085,.018), (.050,.016,.007), (.040,.014,.007), (.34,.11,.026), AVORIO, AVORIO]; grossi = (.55, 1, 1, 1, 1, .92, .85, .76, .08); n = 0
    while n < QU:
        u, v = rnd.random(), rnd.uniform(-1, 1); i = u*(len(TAB)-1); j = min(int(i), len(TAB)-2); g = TAB[j] + (TAB[j+1]-TAB[j])*(i-j)
        passo_ = np.linalg.norm(TAB[j+1]-TAB[j]) if 0 else max(.2, math.hypot(*(TAB[j+1][[0, 2]]-TAB[j][[0, 2]])))
        if rnd.random() > passo_*(g[2]+g[3])*g[4]/(6.5*100*106)*(1 + 1.2*ss(.84, 1, u)): continue
        n += 1; fr = ss(.80, 1, u); orlo = ss(.72, 1, abs(v)); L = (21.5 - 6*fr - 4*orlo)*rnd.uniform(.78, 1.14); r = .53*(1-.25*fr)*rnd.uniform(.85, 1.15); m0 = manto(u, v)
        # a ciuffi: i vicini pendono insieme, il ciuffo accanto va da un'altra parte; e ognuno ha la sua fascia scura
        gi, ra = 75*rum(m0, .075) + 45*rum(m0 + Vector((90, 0, 0)), .20) + rnd.gauss(0, 17), 34*rum(m0 + Vector((0, 0, 70)), .11) + rnd.gauss(0, 10); scu = rnd.uniform(.78, 1.15); g0, g1 = rnd.uniform(.26, .42), rnd.uniform(.68, .87); chiaro = rnd.random() < .04
        anelli = [0, .10, g0-.06, g0, g0+.05, g1-.06, g1, g1+.05, 1]; tinte_ = [AVORIO]*9 if chiaro else tinta
        w = pesi(manto(u, v).x); cr = (rnd.gauss(0, 20), rnd.gauss(0, 20))
        for h, c in enumerate((0, *CHIUSURE)):
            p, N, du = telaio_manto(u, v, c); al = lerp(max(12, 32 + 22*fr + ra), 78, ss(0, .6, c)); d = gira(-du, N, rad(gi)); d = (d*math.cos(rad(al)) + N*math.sin(rad(al))); d = (d + (du*math.tan(rad(cr[0])) + N.cross(du)*math.tan(rad(cr[1])))*ss(0, .6, c)).normalized(); la = d.cross(N if abs(d.dot(N)) < .97 else du).normalized(); su = la.cross(d)
            for t, gr in zip(anelli, grossi):
                for m in range(lato_): a = math.pi/2*m + .6; forme[h].append((p - N*1.2 + d*(L*t) + (la*math.cos(a) + su*math.sin(a))*(r*gr))*k)
        for ti in tinte_: C += [tuple(z*scu for z in ti)]*lato_
        WQ += [w]*(len(anelli)*lato_)
    A = np.array([[tuple(p) for p in f] for f in forme], np.float32); m = len(anelli); ba = (np.arange(QU)*m*lato_)[:, None]; quad = np.concatenate([ba + np.array([[i*4+j, i*4+(j+1)%4, (i+1)*4+(j+1)%4, (i+1)*4+j]]) for i in range(m-1) for j in range(4)])
    mq = materia('aculeo', .38); mq.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .35; ac = maglia_np('aculei', A[0], quad, np.zeros((0, 3), np.int32), np.array(C), mq); b.attacca(ac, np.array(WQ)); ac.shape_key_add(name='disteso')
    for h in range(3): kb = ac.shape_key_add(name='palla%d' % (h+1)); kb.value = 0; kb.data.foreach_set('co', A[h+1].ravel())
    b.manto = [cu, ac]
    # ---- piedi scuri e nudi con unghie da scavo, orecchie corte, tartufo bagnato
    mu = Mucchio(); scura = lambda u, t: mix((.050,.028,.021), (.10,.060,.048), max(0, -math.sin(t))); un = lambda u: mix((.050,.036,.030), (.17,.125,.095), u)
    for z, q in LATI:
        piede(mu, b, 'dietro', z, [(-6.2,-24,6,2.3), (-3.3,-9,8.4,2.5), (0,0,9,2.5), (3.4,9,8.2,2.4), (6.2,28,5.6,2.1)], scura, un, (6.2,7.4), 6.5, 1, (.15,.09,.075), 1.3, .62)
        piede(mu, b, 'davanti', z, [(-6.0,-30,5.8,2.2), (-3.1,-12,8,2.4), (0,0,8.6,2.5), (3.1,12,8,2.4), (6.0,32,5.8,2.1)], scura, un, (5.8,7.2), 7.5, 1, (.15,.09,.075), .9, .68)
        orecchio(mu, b, z, [(-.1,8), (.05,9.6), (.3,10.2), (.55,10.3), (.72,9.6), (.85,8.2), (.94,6.0), (.98,4.4), (1,3.2)], 3.6, lambda h, a: mix((.30,.18,.145), (.17,.108,.086), h), lambda h, a: (.13,.082,.062), 1.1, 16, 26, (.45,.89))
    occhi(b, 4.3, mu, lambda vs, fi: mix(MUSO, TABACCO, ss(30, 76, fi)), apre=(54, 44), orlo=(.010,.008,.008))
    for q in (1, -1):
        mu.filo([b.capo(61, 2.4, 1.8*q)*k, b.capo(66, 2.2, 2.4*q)*k, b.capo(69, .6, 1.6*q)*k], [3.9*k, 4.1*k, 2.2*k], lambda u, t: (.012,.010,.010), 'testa', 12); mu.filo([b.capo(66.6, 1.4, 4.4*q)*k, b.capo(68.4, .8, 5.0*q)*k, b.capo(68.2, -.6, 5.2*q)*k], [1.0*k, 1.1*k, .5*k], lambda u, t: (.002,.002,.002), 'testa', 8)
        for i, t in enumerate((59, 53, 48, 43, 38)): mu.filo([b.capo(t, -4.6, (2.2+1.1*i)*q)*k, b.capo(t+.5, -7.2+.3*i, (2.2+1.1*i)*q)*k], [1.1*k, .25*k], lambda u, t_: (.78,.72,.60), 'testa', 6)
        for i, t in enumerate((58, 52, 46, 41)): mu.filo([b.capo(t, -6.4, (1.8+1.2*i)*q)*k, b.capo(t+.4, -3.2, (1.8+1.2*i)*q)*k], [1.0*k, .25*k], lambda u, t_: (.78,.72,.60), 'mandibola', 6)
    baffi(mu, b, 13, (46, 60, -4, 3, 7.5), (16, 40), (.03,.022,.02), .13); cose = mu.oggetto(b, 'cose', ms)
    # ---- il pelo: ruvido e lungo sui fianchi, corto sul muso, quasi niente sulle zampe
    nudo = [nomi.index(n) for n in nomi if n.startswith(('piede', 'mano'))]; gambe = [nomi.index(n) for n in nomi if n.startswith(('tibia', 'radio', 'piede', 'mano'))]
    def regola(p, n, i):
        t, u, l = b.nel_capo(p*k); q = 1 if p.y > 0 else -1; e = ss(-4, 12, t); z_ = float(W[i, nudo].sum()); g_ = float(W[i, gambe].sum())
        if t > 62.5 or p.z < 5 or z_ > .93: return None
        if math.hypot(t-31, (u-6.8)*1.05) < 4.5 and abs(l) > 7: return None
        if t < 7 and t > -7 and -1 < u < 27 and abs(l) > 16: return None   # dietro l'orecchio
        # sotto la cuffia il pelo non serve
        g = [float(np.interp(p.x, TAB[:, 0], TAB[:, m])) for m in (1, 4)]
        if p.x < 149 and math.degrees(math.atan2(abs(p.y), p.z - g[0])) < g[1] - 9: return None
        cf, _ = faccia(p); c = mix(fianco(p), cf, e); L = lerp(lerp(20, 17, ss(46, 32, p.z)), lerp(lerp(17, 10, ss(4, 30, t)), 3.0, ss(32, 53, t)), e); L = L*(1-.70*ss(10, 4, math.hypot((t-34)*.8, u-6.3))*e)*(1-.52*ss(22, 10, t)*ss(-4, 5, u)*e); L = lerp(L, lerp(4, 8.5, ss(12, 30, p.z)), ss(.3, .8, g_)*(1-e))
        v = Vector((-.75, .10*q, -.75)).lerp(H @ Vector((-1, .35*q, -.10 - .45*ss(2, -14, u) + .30*ss(6, 18, u))), e).lerp(Vector((-.25, 0, -1)), ss(.3, .8, g_)*(1-e))
        return L, v, .20 + .22*e*ss(54, 40, t), mix(c, SCURO, .40), mix(c, CREMA, .42*(1-ss(40, 52, t))*(1-.8*ss(.3, .8, g_))), .26
    pelliccia(b, pelle, W, 56000, regola, mp, largo=.021, ombra=.45, ruga=.2)
    def reg_m(p, n, i): t, u, l = b.nel_capo(p*k); return None if n.dot(H @ Z) > .35 or t > 58 else (9 - .13*t, H @ Vector((-1, 0, -.4)), .22, mix((.10,.065,.045), SABBIA, .3), mix(SABBIA, MUSO, ss(30, 50, t)), .2)
    solo = lambda n_, o: np.eye(len(nomi), dtype=np.float32)[[nomi.index(n_)]*len(o.data.vertices)]; pelliccia(b, mand, solo('mandibola', mand), 3000, reg_m, mp, largo=.05)
    print('RICCIO aculei', QU, 'punti', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')); return b

def due(n, x, y, z, **c): return {n+'_s': dict(c, posto=(x, y, z)), n+'_d': dict(c, posto=(x, -y, z))}
FOTO = dict(pos=(8, 0, 55), ang=(24, 4, -14, 14, -27), davanti_s=dict(posto=(97, 26, 5), piede=-8), davanti_d=dict(posto=(114, -26, 5), piede=-10, scap=12), dietro_s=dict(posto=(28, 26, 5), piede=-5), dietro_d=dict(posto=(44, -26, 5), piede=-5))
CHIUSO = dict(pos=(10, 0, 60), ang=(70, 20, -40, -95, -140), palla=1, **due('dietro', 50, 18, 30, piede=20), **due('davanti', 70, 14, 40, piede=-20))
MEZZO = dict(pos=(4, 0, 52), ang=(36, 10, -26, -46, -52), palla=.42, dove=(40, 0, 66), **due('dietro', 30, 24, 5, piede=-4), **due('davanti', 88, 20, 5, piede=-10))

def mostra(FUORI, b):
    """Il foglio di confronto."""
    b.metti(FOTO); print('MANCA mm', b.dove_manca); scatta(FUORI, 'riccio-foto', 1280, 960, .205, (78, 0, 84), b.k); b.metti(dict(FOTO, ang=(16, 4, -10, -16, -24))); scatta(FUORI, 'riccio-muso', 900, 700, .16, (150, 0, 72), b.k, -70, 5)
    foglio(FUORI, 'riccio', b, [({}, -90, 0, (70, 0, 62), 290), (FOTO, -40, 14, (70, 0, 64), 270), (FOTO, 0, 6, (70, 0, 70), 190), (MEZZO, -50, 14, (50, 0, 60), 230), (CHIUSO, -60, 16, (40, 0, 66), 210), (FOTO, -72, 6, (150, 0, 72), 125)])
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--')+1]; b = costruisci(); luci(); mostra(FUORI, b)
    b.metti({}); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/riccio.blend')
