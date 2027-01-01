"""Il riccio (Erinaceus europaeus): cinquemila aculei veri, a fasce chiare e scure, muso a punta, frangia di pelo ruvido sui fianchi e zampe piu' lunghe di quanto si creda.
Misure vere: testa e corpo 235 mm, aculei 21, piede 42. Da «Egel drinkt», in piedi di profilo, e «Braunbrustigel»: vedi giri/FONTI-piccoli.md.
Il mantello degli aculei e' una superficie a parte, tesa sulla schiena come una cuffia: quando il riccio si chiude il muscolo che ne fa l'orlo si stringe come il laccio
di un sacco, e lui resta dentro. `palla` da 0 a 1 dice quanto e' chiuso; gli aculei, distesi all'indietro, si drizzano e si incrociano."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piccoli import *

P = dict(schiena=[(0,70), (34,84), (72,85), (108,72), (124,68)], naso=(184,50),
         coda=[(-34,54), (-42,50), (-50,45), (-57,40)],
         davanti=[(88,13,84), (106,23,60), (86,27,38), (95,26,13), (105,26,5), (121,26,2.5)],
         dietro=[(0,18,62), (22,27,40), (-8,25,16), (14,25,5), (34,25,2.5)], fuori_davanti=16, fuori_dietro=18, chiude=(58, 44))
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
    b.P.update(orecchio=(tuple(b.capo(13, 13, 21)), tuple(b.capo(7, 36, 32))), occhio=tuple(b.capo(33, 7.2, 13.2)), guarda=(.45, .86, .22), cardine=tuple(b.capo(20, -10)), mento=tuple(b.capo(58, -6))); b.R = None; b.R = b.posa({}); return b

TABACCO, SABBIA, SCURO, MUSO, CREMA = (.215,.105,.046), (.50,.315,.165), (.060,.027,.015), (.042,.027,.022), (.60,.42,.23)
# ---- il mantello: x, centro, alto, mezza larghezza, fin dove scende (gradi dal dorso)
STAZ = [(-39,62,9,8,96), (-37,64,20,22,100), (-28,68,31,37,104), (-8,71,38,46,106), (20,73,42.5,49.5,106), (50,73,43.5,50,106), (80,70,42,47,105), (104,66,38.5,41,100), (120,66,34.5,35,80), (131,67,30,30,50), (142,69,24,24,37), (149,70,19,17,30)]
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
    pz.append(b.tronco([(-38,64,50,7), (-31,82,40,23), (-12,98,37,36), (16,108,35,41), (48,109,34,42), (78,104,36,39), (102,96,40,33), (120,92,43,29), (136,88,50,23)]))
    pz.append(b.testa([(-12,20,23,24), (3,22,23,25), (16,21.5,20.5,23.5), (27,17.8,16,19), (37,15.4,13,16), (46,12.4,10.2,12.4), (54,9.8,8,9.6), (60,7.6,6.2,7.4), (64,4.6,4,4.8), (66,1.5,1.4,1.7)]))
    for q in (1, -1):
        pz += [b.pal((4,20*q,62), (21,13,22), .5), b.pal((98,19*q,66), (14,11,22), .3), b.pal(b.capo(22, -7, 14*q), (12,8,9))]
        pz.append(b.zampa('dietro', q, [(0,16,11), (.5,15,11), (.9,13,10.5), (1.2,11,9.5), (1.6,8.8,8.2), (1.95,7.2,7.4), (2.3,6,7.4), (2.7,4.6,7.2)]))
        pz.append(b.zampa('davanti', q, [(1,14,11), (1.4,12.5,10), (1.9,10.5,9.2), (2.3,9,8.4), (2.7,7.4,7.4), (3,5.8,7), (3.2,5,7)]))
    pelle = pulita(pz, 1.25*k, 8); pelle.name = 'riccio'
    mand = pulita([b.testa([(18,-8,20,15), (28,-7.6,17.5,12), (38,-6.4,13.4,10.2), (46,-5.4,11.6,8), (53,-4.8,9.6,6), (57,-4.8,7.6,3.2)], nome='mandibola')], .9*k, 4); mand.name = 'mandibola'
    coda = b.codino([(0,4.4), (.4,3.0), (.9,1.6), (1,.6)]); liscio(coda); b.scheletro(); W = b.pesa(pelle, ('mandibola', 'orecchio', 'bulbo', 'palp', 'dita', 'manto')); b.rigido(mand, 'mandibola'); b.rigido(coda, 'coda1'); H = b.base_(4)
    def faccia(p):
        """Maschera scura attorno all'occhio e sul muso, guancia e fronte color sabbia."""
        t, u, l = b.nel_capo(p*k); f = rum(p, .09)*.6 + rum(p, .25)*.5; c = mix(SABBIA, TABACCO, .18 + .35*f); s_ = max(ss(38, 50, t + f*6), ss(13, 6, math.hypot(t-34, (u-6)*.9) + f*4)*.72); return mix(mix(c, SABBIA, .45*ss(8, 18, t)*ss(44, 34, t)), MUSO, s_*.90), t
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
    rnd = random.Random(4); QU = 6400; forme = [[] for _ in range(4)]; C, WQ = [], []; lato_ = 4; anelli = [(0, .55), (.10, 1), (.26, 1), (.36, 1), (.73, .9), (.82, .78), (.94, .46), (1, .08)]; tinta = [CREMA, CREMA, CREMA, (.070,.028,.013), (.060,.024,.012), (.56,.34,.155), (.72,.50,.26), (.74,.55,.32)]; n = 0
    while n < QU:
        u, v = rnd.random(), rnd.uniform(-1, 1); i = u*(len(TAB)-1); j = min(int(i), len(TAB)-2); g = TAB[j] + (TAB[j+1]-TAB[j])*(i-j)
        passo_ = np.linalg.norm(TAB[j+1]-TAB[j]) if 0 else max(.2, math.hypot(*(TAB[j+1][[0, 2]]-TAB[j][[0, 2]])))
        if rnd.random() > passo_*(g[2]+g[3])*g[4]/(6.5*100*106)*(1 + 1.2*ss(.84, 1, u)): continue
        n += 1; fr = ss(.80, 1, u); orlo = ss(.72, 1, abs(v)); L = (21.5 - 6*fr - 4*orlo)*rnd.uniform(.82, 1.12); r = .62*(1-.25*fr)*rnd.uniform(.9, 1.1); gi, ra = rnd.gauss(0, 27), rnd.gauss(0, 9); scu = rnd.uniform(.72, 1.15); w = pesi(manto(u, v).x); cr = (rnd.gauss(0, 20), rnd.gauss(0, 20))
        for h, c in enumerate((0, *CHIUSURE)):
            p, N, du = telaio_manto(u, v, c); al = lerp(34 + 22*fr + ra, 78, ss(0, .6, c)); d = gira(-du, N, rad(gi)); d = (d*math.cos(rad(al)) + N*math.sin(rad(al))); d = (d + (du*math.tan(rad(cr[0])) + N.cross(du)*math.tan(rad(cr[1])))*ss(0, .6, c)).normalized(); la = d.cross(N if abs(d.dot(N)) < .97 else du).normalized(); su = la.cross(d)
            for t, gr in anelli:
                for m in range(lato_): a = math.pi/2*m + .6; forme[h].append((p - N*1.2 + d*(L*t) + (la*math.cos(a) + su*math.sin(a))*(r*gr))*k)
        for t, ti in zip(anelli, tinta): C += [tuple(z*scu for z in ti)]*lato_
        WQ += [w]*(len(anelli)*lato_)
    A = np.array([[tuple(p) for p in f] for f in forme], np.float32); m = len(anelli); ba = (np.arange(QU)*m*lato_)[:, None]; quad = np.concatenate([ba + np.array([[i*4+j, i*4+(j+1)%4, (i+1)*4+(j+1)%4, (i+1)*4+j]]) for i in range(m-1) for j in range(4)])
    mq = materia('aculeo', .38); mq.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .35; ac = maglia_np('aculei', A[0], quad, np.zeros((0, 3), np.int32), np.array(C), mq); b.attacca(ac, np.array(WQ)); ac.shape_key_add(name='disteso')
    for h in range(3): kb = ac.shape_key_add(name='palla%d' % (h+1)); kb.value = 0; kb.data.foreach_set('co', A[h+1].ravel())
    b.manto = [cu, ac]
    # ---- piedi scuri e nudi con unghie da scavo, orecchie corte, tartufo bagnato
    mu = Mucchio(); scura = lambda u, t: mix((.075,.045,.036), (.13,.082,.068), max(0, -math.sin(t))); un = lambda u: mix((.050,.036,.030), (.17,.125,.095), u)
    for z, q in LATI:
        piede(mu, b, 'dietro', z, [(-6.4,-20,9,2.3), (-3.4,-8,12.5,2.4), (0,0,13,2.4), (3.5,8,12,2.3), (6.4,24,8,2.1)], scura, un, (6.2,7.4), 7.5, 1, (.15,.09,.075), 1.3, .62)
        piede(mu, b, 'davanti', z, [(-6.0,-26,7.5,2.2), (-3.1,-10,10.5,2.4), (0,0,11.5,2.4), (3.1,10,10.5,2.4), (6.0,28,7.5,2.1)], scura, un, (5.8,7.2), 9.5, 1, (.15,.09,.075), .9, .68)
        orecchio(mu, b, z, [(-.1,8), (.05,10.4), (.3,12.4), (.55,12.2), (.75,10.2), (.9,7), (.97,4.2), (1,2.4)], 4.6, lambda h, a: mix((.21,.135,.11), (.12,.078,.062), h), lambda h, a: (.10,.062,.048), 1.0, 14, 12, (.74,.67))
    occhi(b, 4.3, mu, lambda vs, fi: mix(MUSO, TABACCO, ss(30, 76, fi)), apre=(54, 44), orlo=(.010,.008,.008))
    for q in (1, -1):
        mu.filo([b.capo(61, 2.4, 1.8*q)*k, b.capo(66, 2.2, 2.4*q)*k, b.capo(69, .6, 1.6*q)*k], [3.9*k, 4.1*k, 2.1*k], lambda u, t: (.012,.010,.010), 'testa', 12); mu.filo([b.capo(66.6, 1.4, 4.4*q)*k, b.capo(68.4, .8, 5.0*q)*k, b.capo(68.2, -.6, 5.2*q)*k], [1.0*k, 1.1*k, .5*k], lambda u, t: (.002,.002,.002), 'testa', 8)
        for i, t in enumerate((59, 53, 48, 43, 38)): mu.filo([b.capo(t, -4.6, (2.2+1.1*i)*q)*k, b.capo(t+.5, -7.2+.3*i, (2.2+1.1*i)*q)*k], [1.1*k, .25*k], lambda u, t_: (.78,.72,.60), 'testa', 6)
        for i, t in enumerate((58, 52, 46, 41)): mu.filo([b.capo(t, -6.4, (1.8+1.2*i)*q)*k, b.capo(t+.4, -3.2, (1.8+1.2*i)*q)*k], [1.0*k, .25*k], lambda u, t_: (.78,.72,.60), 'mandibola', 6)
    baffi(mu, b, 13, (46, 60, -4, 3, 6.2), (16, 40), (.03,.022,.02), .13); cose = mu.oggetto(b, 'cose', ms)
    # ---- il pelo: ruvido e lungo sui fianchi, corto sul muso, quasi niente sulle zampe
    nudo = [nomi.index(n) for n in nomi if n.startswith(('piede', 'mano'))]; gambe = [nomi.index(n) for n in nomi if n.startswith(('tibia', 'radio', 'piede', 'mano'))]
    def regola(p, n, i):
        t, u, l = b.nel_capo(p*k); q = 1 if p.y > 0 else -1; e = ss(-4, 12, t); z_ = float(W[i, nudo].sum()); g_ = float(W[i, gambe].sum())
        if t > 63 or p.z < 4 or z_ > .85: return None
        if math.hypot(t-33, (u-7.2)*1.05) < 4.6 and abs(l) > 7: return None
        # sotto la cuffia il pelo non serve
        g = [float(np.interp(p.x, TAB[:, 0], TAB[:, m])) for m in (1, 4)]
        if p.x < 149 and math.degrees(math.atan2(abs(p.y), p.z - g[0])) < g[1] - 9: return None
        cf, _ = faccia(p); c = mix(fianco(p), cf, e); L = lerp(lerp(19, 10, ss(46, 32, p.z)), lerp(14, 2.6, ss(12, 50, t)), e); L = lerp(L, 5.5, ss(.3, .8, g_)*(1-e))
        v = Vector((-.75, .10*q, -.75)).lerp(H @ Vector((-1, .35*q, -.15 - .3*ss(2, -12, u))), e).lerp(Vector((-.25, 0, -1)), ss(.3, .8, g_)*(1-e))
        return L, v, .20 + .05*e, mix(c, SCURO, .45), mix(c, CREMA, .30*(1-ss(38, 48, t))*(1-.8*ss(.3, .8, g_))), .26
    pelliccia(b, pelle, W, 42000, regola, mp, largo=.022, ombra=.45, ruga=.2)
    def reg_m(p, n, i): t, u, l = b.nel_capo(p*k); return None if n.dot(H @ Z) > .35 or t > 58 else (5.5 - .07*t, H @ Vector((-1, 0, -.3)), .22, mix((.10,.065,.045), SABBIA, .3), mix(SABBIA, MUSO, ss(30, 50, t)), .2)
    solo = lambda n_, o: np.eye(len(nomi), dtype=np.float32)[[nomi.index(n_)]*len(o.data.vertices)]; pelliccia(b, mand, solo('mandibola', mand), 3000, reg_m, mp, largo=.05)
    print('RICCIO aculei', QU, 'punti', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')); return b

def due(n, x, y, z, **c): return {n+'_s': dict(c, posto=(x, y, z)), n+'_d': dict(c, posto=(x, -y, z))}
FOTO = dict(pos=(6, 0, 78), ang=(40, 12, -18, -28, -26), davanti_s=dict(posto=(82, 26, 5), piede=-14), davanti_d=dict(posto=(128, -26, 5), piede=-16, scap=16), dietro_s=dict(posto=(36, 26, 5), piede=-6), dietro_d=dict(posto=(52, -26, 5), piede=-10))
CHIUSO = dict(pos=(10, 0, 60), ang=(70, 20, -40, -95, -140), palla=1, **due('dietro', 50, 18, 30, piede=20), **due('davanti', 70, 14, 40, piede=-20))
MEZZO = dict(pos=(4, 0, 52), ang=(36, 10, -26, -46, -52), palla=.42, dove=(40, 0, 66), **due('dietro', 30, 24, 5, piede=-4), **due('davanti', 88, 20, 5, piede=-10))

def mostra(FUORI, b):
    """Il foglio di confronto."""
    b.metti(FOTO); print('MANCA mm', b.dove_manca); scatta(FUORI, 'riccio-foto', 1280, 960, .205, (66, 0, 84), b.k); b.metti(dict(FOTO, ang=(16, 4, -10, -16, -24))); scatta(FUORI, 'riccio-muso', 900, 700, .16, (150, 0, 72), b.k, -70, 5)
    foglio(FUORI, 'riccio', b, [({}, -90, 0, (70, 0, 62), 290), (FOTO, -40, 14, (70, 0, 64), 270), (FOTO, 0, 6, (70, 0, 70), 190), (MEZZO, -50, 14, (50, 0, 60), 230), (CHIUSO, -60, 16, (40, 0, 66), 210), (FOTO, -72, 6, (150, 0, 72), 125)])
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--')+1]; b = costruisci(); luci(); mostra(FUORI, b)
    b.metti({}); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/riccio.blend')
