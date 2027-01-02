"""La marmotta (Marmota marmota) com'e' a inizio estate, appena uscita dal lungo sonno: asciutta, la vita che si vede, il pelo che cade diritto sui fianchi.
Misure vere: testa e corpo 480 mm, coda 160, piede 88. Da «Alpenmarmot - alpine marmot 3» di profilo a quattro zampe e «2 marmots» ritta: vedi giri/FONTI-piccoli.md."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piccoli import *

P = dict(schiena=[(0,128), (78,150), (164,152), (250,146), (296,154)], naso=(380,142), grande=.87,
         coda=[(-60,126)] + [(-60-27*i, 126-9*i) for i in range(1, 7)],
         davanti=[(212,26,172), (252,42,122), (214,48,80), (226,42,26), (246,42,8), (272,42,4)],
         dietro=[(4,32,118), (60,50,76), (-18,46,36), (28,46,9), (64,46,4.5)], fuori_davanti=14, fuori_dietro=16, chiude=(56, 42))
def nuovo():
    b = Bestia('marmotta', dict(P), .002)
    b.P.update(orecchio=(tuple(b.capo(12, 27, 30)), tuple(b.capo(3, 50, 42))), occhio=tuple(b.capo(46, 23.5, 26.5)), guarda=(.34, .90, .26), cardine=tuple(b.capo(28, -16)), mento=tuple(b.capo(84, -17))); b.R = b.posa({}); return b

BRUNO, GRIGIO, FULVO, SABBIA, NERO, CENERE = (.090,.056,.035), (.130,.102,.074), (.235,.130,.060), (.40,.29,.175), (.022,.016,.014), (.150,.122,.098)
def tinte(b, p):
    """Testa grigia col muso chiaro, collo e spalle scuri, fianco grigio-sabbia, ventre, cosce e zampe fulvi, coda che finisce nera."""
    t, u, l = b.nel_capo(p*b.k); f = rum(p, .035)*.6 + rum(p, .1)*.5; a = abs(p.y)
    c = mix(mix(GRIGIO, SABBIA, .25), mix(BRUNO, GRIGIO, .25), ss(140, 196, p.z + f*26)); c = mix(c, BRUNO, ss(190, 236, p.x + f*16)*ss(300, 262, p.x)*ss(120, 168, p.z + f*12)*.75)
    c = mix(c, FULVO, ss(126, 84, p.z + f*22)*.8); c = mix(c, SABBIA, ss(266, 300, p.x)*ss(160, 120, p.z + f*16)*.7); c = mix(c, mix(FULVO, SABBIA, .4), ss(36, 12, a)*ss(108, 92, p.z)*.8); c = mix(c, BRUNO, ss(40, 14, p.z)*.55)
    m = mix(CENERE, mix(BRUNO, NERO, .35), ss(12, 28, u + f*8)*ss(60, 30, t)); m = mix(m, mix(SABBIA, (.60,.54,.45), .5), max(ss(76, 90, t + f*8), ss(60, 72, t)*ss(12, 20, u)*.6)*.8); m = mix(m, mix(SABBIA, CENERE, .4), ss(-8, -22, u + f*8)*.8)
    m = mix(m, NERO, ss(94, 99, t)*.85); return mix(c, m, ss(-14, 16, t + f*8))

def costruisci():
    vuota(); b = nuovo(); k = b.k; pz = []
    pz.append(b.tronco([(-68,136,114,10), (-58,156,94,26), (-34,180,80,43), (6,198,71,51), (56,206,73,52), (110,208,74,51), (164,205,74,50), (210,199,79,48.5), (252,192,94,45), (288,190,114,39), (316,190,130,34)]))
    pz.append(b.testa([(-28,38,46,42), (-6,39,46,43), (18,38,42,43), (40,40,37,41), (57,38.5,32,36.5), (72,35.5,28,32.5), (85,31,23.5,28), (94,23,17.5,21), (100.4,13,11,13), (102,2.5,2.5,3)]))
    for q in (1, -1):
        pz += [b.pal((8,31*q,122), (42,20,42), .5), b.pal((50,40*q,96), (26,14,28), .7), b.pal((232,34*q,138), (30,16,40), .35), b.pal(b.capo(38, -10, 26*q), (20,12,16)), b.pal(b.capo(86, -7, 9.5*q), (12,9,9))]
        pz.append(b.zampa('dietro', q, [(0,28,18), (.4,29,20), (.85,24,18), (1.15,19,16), (1.5,15.5,14), (1.85,12,12), (2.2,9.5,12), (2.6,7.5,12)]))
        pz.append(b.zampa('davanti', q, [(1,25,18), (1.4,23,17.5), (1.85,18.5,15.5), (2.2,15.5,13.8), (2.6,12,12), (2.95,9.5,11.5), (3.2,7.5,11.5)]))
    pelle = pulita(pz, 2.5*k, 8); pelle.name = 'marmotta'
    mand = pulita([b.testa([(26,-15,39,28), (42,-17,37,28), (58,-16.5,33,25), (72,-17,28.5,24), (84,-16,24.5,19), (90,-15.5,19.5,11)], nome='mandibola')], 1.9*k, 4); mand.name = 'mandibola'
    coda = b.codino([(0,15), (.12,12), (.5,9), (.85,5.5), (1,1.5)]); liscio(coda); b.scheletro(); W = b.pesa(pelle); nomi = list(b.R); Wc = b.pesa(coda, tuple(n for n in nomi if not n.startswith('coda'))); b.rigido(mand, 'mandibola'); H = b.base_(4)
    colora(pelle, lambda p, n: tuple(.5*z for z in tinte(b, p/k)) if b.nel_capo(p)[0] < 97 or math.hypot(b.nel_capo(p)[1]-2, b.nel_capo(p)[2]) > 9 else (.02,.015,.014)); colora(mand, lambda p, n: mix((.22,.17,.13), (.40,.16,.15), ss(.3, .8, n.dot(H @ Z))*ss(14, 9, abs(p.y)/k))); colora(coda, lambda p, n: BRUNO)
    mp = pelame(); ms = materia('pelle', .5)
    for o in (pelle, mand, coda): o.data.materials.append(mp)
    mu = Mucchio(); scura = lambda u, t: mix((.060,.042,.034), (.13,.085,.070), max(0, -math.sin(t))); un = lambda u: mix((.035,.027,.022), (.16,.12,.09), u)
    for z, q in LATI:
        piede(mu, b, 'dietro', z, [(-12,-20,20,4.3), (-6.4,-8,28,4.6), (0,0,30,4.7), (6.4,8,28,4.6), (12,23,20,4.2)], scura, un, (11.5,14), 14, 1, (.15,.095,.08), 1.1, .62)
        piede(mu, b, 'davanti', z, [(-9.6,-20,19,4.4), (-3.3,-6,25,4.7), (3.3,6,25,4.7), (9.6,22,19,4.3)], scura, un, (10.5,13), 17, 1, (.15,.095,.08), .9, .7)
        orecchio(mu, b, z, [(-.1,10), (.05,13), (.3,14.5), (.55,13.5), (.78,10.5), (.92,6.8), (1,3)], 6, lambda h, a: mix((.22,.14,.11), (.13,.09,.07), h), lambda h, a: mix(GRIGIO, BRUNO, .5), 2.0, 14, 12, (.58,.81))
    occhi(b, 6.9, mu, lambda vs, fi: mix((.05,.036,.028), (.17,.13,.10), ss(18, 60, fi)), apre=(50, 40))
    for q in (1, -1):
        mu.filo([b.capo(96, 5, 3.4*q)*k, b.capo(102, 4.4, 5*q)*k, b.capo(106, .5, 3.4*q)*k], [6*k, 7*k, 3.6*k], lambda u, t: (.018,.013,.013), 'testa', 12); mu.filo([b.capo(103.2, 1.8, 7.6*q)*k, b.capo(105.4, .6, 9*q)*k, b.capo(104.8, -2, 9.6*q)*k], [1.7*k, 1.8*k, .7*k], lambda u, t: (.002,.002,.002), 'testa', 8)
        mu.filo([b.capo(89, -13, 2.7*q)*k, b.capo(92, -18.5, 2.7*q)*k, b.capo(90.5, -24, 2.6*q)*k], [2.6*k, 2.5*k, 1.1*k], lambda u, t: (.72,.38,.09), 'testa', 8); mu.filo([b.capo(83, -20, 2.3*q)*k, b.capo(88, -11, 2.3*q)*k], [2.4*k, 1.1*k], lambda u, t: (.74,.48,.18), 'mandibola', 8)
    baffi(mu, b, 14, (80, 94, -8, 4, 15), (36, 78), (.02,.016,.014), .30); cose = mu.oggetto(b, 'cose', ms)
    nudo = [nomi.index(n) for n in nomi if n.startswith(('piede', 'mano'))]; gambe = [nomi.index(n) for n in nomi if n.startswith(('tibia', 'radio', 'piede', 'mano'))]
    def regola(p, n, i):
        t, u, l = b.nel_capo(p*k); q = 1 if p.y > 0 else -1; e = ss(-20, 16, t); z_ = float(W[i, nudo].sum()); g_ = float(W[i, gambe].sum())
        if t > 97 or p.z < 7 or z_ > .9: return None
        r = math.hypot(t-46, (u-23.5)*1.05)
        if r < 7.5 and abs(l) > 14: return None
        c = tinte(b, p); L = lerp(lerp(25, 30, ss(140, 90, p.z)), lerp(17, 4, ss(14, 84, t)), e); L = lerp(L, 10, ss(.25, .8, g_)*(1-e)); L = min(L, 3 + max(0, r-7)*.7) if e > .5 else L
        v = Vector((-1, 0, -.42 - .7*ss(180, 110, p.z))).lerp(H @ Vector((-1, .25*q, .05 - .3*ss(0, -20, u))), e).lerp(Vector((-.25, 0, -1)), ss(.25, .8, g_)*(1-e))
        chiara = mix(c, mix(SABBIA, (.70,.58,.42), .5), .36*ss(.1, .8, .5+rum(p, .25))*(1-ss(150, 200, p.z)*.35)); return L, v, .17 + .05*(1-e), mix(c, BRUNO, .5), chiara, .24
    pelliccia(b, pelle, W, 78000, regola, mp, largo=.022, ombra=.45, ruga=.17)
    def reg_m(p, n, i): t, u, l = b.nel_capo(p*k); return None if n.dot(H @ Z) > .35 or t > 88 else (10 - .08*t, H @ Vector((-1, 0, -.25)), .2, (.17,.13,.10), mix(SABBIA, CENERE, .5), .15)
    solo = lambda n_, o: np.eye(len(nomi), dtype=np.float32)[[nomi.index(n_)]*len(o.data.vertices)]; pelliccia(b, mand, solo('mandibola', mand), 4500, reg_m, mp, largo=.04)
    def reg_c(p, n, i):
        u = (-60-p.x)/162; nera = ss(.45, .72, u + rum(p, .08)*.15); c = mix(mix(BRUNO, FULVO, .3), NERO, nera); return 20 + 14*ss(.1, .5, u) - 6*ss(.85, 1, u), Vector((-1, n.y*.55, n.z*.45 - .1)), .26, mix(c, NERO, .4), c, .2
    pelliccia(b, coda, Wc, 11000, reg_c, mp, largo=.020, seme=5)
    def reg_o(p, n, i):
        w = mu.w[i]; z = 's' if p.y > 0 else 'd'
        if not isinstance(w, dict) or f'orecchio.{z}' not in w: return None
        d = b.R[f'orecchio.{z}'].to_3x3() @ Y; return 6, d - X*.3, .2, BRUNO, GRIGIO, .2
    pelliccia(b, cose, mu.W, 2200, reg_o, mp, largo=.04, seme=9)
    print('MARMOTTA punti', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')); return b

def due(n, x, y, z, **c): return {n+'_s': dict(c, posto=(x, y, z)), n+'_d': dict(c, posto=(x, -y, z))}
FOTO = dict(pos=(0, 0, 122), ang=(20, 8, -6, 26, 0), coda=(-22, -14, 0, 10, 14, 8), dietro_s=dict(posto=(10, 46, 9), piede=-30, dita=20), dietro_d=dict(posto=(60, -46, 9), piede=-10), davanti_s=dict(posto=(204, 42, 8), piede=-50, dita=30), davanti_d=dict(posto=(268, -42, 8), piede=-24, scap=12))
RITTA = dict(pos=(0, 0, 100), ang=(74, 82, 88, 78, 4), coda=(-34, -20, -6, 2, 4, 4), codaY=(10, 22, 30, 34, 36, 36), **due('dietro', 52, 42, 9, piede=-4), davanti_s=dict(rel=(-96, -16, 52), piede=-84, dita=-70), davanti_d=dict(rel=(-96, -16, 52), piede=-84, dita=-70))

def mostra(FUORI, b):
    """Il foglio di confronto."""
    b.metti(FOTO); print('MANCA mm', b.dove_manca); scatta(FUORI, 'marmotta-foto', 1280, 930, .895, (187, 0, 198), b.k); b.metti(RITTA); print('MANCA mm', b.dove_manca); scatta(FUORI, 'marmotta-ritta', 1128, 1408, .56, (54, 0, 166), b.k, riduci=.75)
    foglio(FUORI, 'marmotta', b, [({}, -90, 0, (150, 0, 110), 640), (FOTO, -40, 12, (150, 0, 105), 560), (FOTO, 0, 5, (150, 0, 120), 400), (RITTA, -35, 5, (40, 0, 250), 560), (dict(RITTA, bocca=20), -70, 4, (90, 0, 440), 230), (FOTO, -150, 24, (100, 0, 110), 640)])
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--')+1]; b = costruisci(); luci(); mostra(FUORI, b)
    b.metti({}); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/marmotta.blend')
