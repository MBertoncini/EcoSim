"""Il topo selvatico (Apodemus sylvaticus): occhi grandi e sporgenti, orecchie larghe e quasi nude, piede di dietro lungo un quarto del corpo, coda quanto testa e corpo.
Misure vere: testa e corpo 92 mm, coda 92, piede 22, orecchio 16. Proporzioni e posa da «180702-Waldmaus-02» e «Apodemus.sylvaticus.-.lindsey»: vedi giri/FONTI-piccoli.md."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piccoli import *

P = dict(schiena=[(0,31), (14,35.5), (30,36.5), (46,34), (55,36)], naso=(86,31), grande=1.07,
         coda=[(-12,31)] + [(-12-9.2*i, 31-1.2*i) for i in range(1, 11)],
         davanti=[(34,4.5,38), (45,7,27), (36,8.2,18), (41,7.4,5.6), (44.5,7.2,1.6), (49.5,7.2,1.0)],
         dietro=[(0,6.5,30), (11,10,20), (-5,8.6,8.4), (7,8.6,1.9), (15.5,8.6,1.1)], fuori_davanti=14, fuori_dietro=16, chiude=(62, 50))
def nuovo():
    b = Bestia('topo', dict(P), .01)
    b.P.update(orecchio=(tuple(b.capo(3.2, 6.6, 6.2)), tuple(b.capo(-3.6, 20.5, 12.2))), occhio=tuple(b.capo(15.2, 3.1, 6.15)), guarda=(.42, .86, .22), cardine=tuple(b.capo(9, -4.6)), mento=tuple(b.capo(24, -4.2))); b.R = b.posa({}); return b

BRUNO, FULVO, SCHIENA, BIANCO, GRIGIO, ROSA = (.112,.070,.043), (.215,.126,.066), (.066,.043,.030), (.66,.63,.58), (.10,.095,.10), (.62,.33,.28)
def tinte(b, p):
    """Il colore del pelo in un punto: schiena bruna, fianco fulvo, riga netta e ventre bianco."""
    t, u, l = b.nel_capo(p*b.k); f = rum(p, .22)*.6 + rum(p, .55)*.5; testa = ss(-3, 5, t); linea = lerp(24.5, 22.5, ss(0, 30, p.x)); linea = lerp(linea, 28, ss(46, 54, p.x))
    a = abs(p.y); linea = lerp(linea, 12.5, ss(6.6, 9.4, a)*ss(-16, -8, p.x)*ss(20, 12, p.x)); linea = lerp(linea, 15.5, ss(5.6, 8.4, a)*ss(30, 35, p.x)*ss(50, 44, p.x))   # coscia e braccio bruni di fuori, bianchi di dentro
    alto = ss(linea-1.2, linea+1.6, p.z + f*2.4); c = mix(FULVO, BRUNO, ss(29, 37, p.z + f*5)); c = mix(c, SCHIENA, ss(36, 43, p.z + f*4)*.75); c = mix(BIANCO, c, alto)
    m = mix(FULVO, BRUNO, ss(-1, 6, u + f*3)*.8); m = mix(BIANCO, m, ss(-3.2, -.9, u + f*1.2 - max(0, t-17)*.10)); m = mix(m, FULVO, ss(4.6, 3.0, math.hypot(t-15.2, (u-3.1)))*.5*ss(4, 6, l if l > 0 else -l))
    return mix(c, m, testa), alto

def costruisci():
    vuota(); b = nuovo(); k = b.k; pz = []
    pz.append(b.tronco([(-14,33,29,2.2), (-11.5,36,24.5,6), (-6,40.2,20,9.4), (2,43,18,11.3), (12,44.3,17.4,11.4), (22,44.2,17.8,10.8), (32,43,18.6,10.2), (42,42,20.2,9.2), (49,42,22.8,8.0), (57,42.6,27,7.4)]))
    pz.append(b.testa([(-7,6,7,6), (-1,8.2,8.4,7.6), (5,9.2,8.6,8.7), (10,8.9,7.8,8.5), (15,7.6,6.0,7.0), (19,6.3,4.8,5.6), (23,4.9,3.9,4.4), (26.5,3.6,3.0,3.4), (28.8,2.2,1.9,2.2), (29.7,.8,.7,.9)]))
    for q in (1, -1):
        pz += [b.pal((2,8*q,28.5), (9.5,5.2,9), .5), b.pal((40,7.2*q,30), (6.5,3.8,8.5), .3), b.pal(b.capo(9, -1.5, 5.6*q), (4.6,2.6,3.6)), b.pal(b.capo(24.6, -.8, 2.0*q), (2.6,1.7,1.7))]
        pz.append(b.zampa('dietro', q, [(0,7,4), (.35,7,4.6), (.8,5.2,4), (1.05,3.9,3.3), (1.4,2.9,2.5), (1.75,1.9,1.75), (2,1.6,1.5), (2.25,1.3,1.5)]))
        pz.append(b.zampa('davanti', q, [(1,4.6,3.2), (1.4,4,3), (1.8,3.1,2.6), (2.1,2.5,2.2), (2.5,1.7,1.6), (2.9,1.15,1.3), (3.15,1.0,1.3)]))
    pelle = pulita(pz, .42*k, 7); pelle.name = 'topo'
    mand = pulita([b.testa([(7,-2.4,8.0,5.4), (12,-2.5,7.7,5.2), (17,-2.2,6.6,4.2), (21,-2.0,5.4,3.2), (24.1,-2.0,4.2,2.2), (25.3,-2.1,3.4,1.1)], nome='mandibola')], .35*k, 4); mand.name = 'mandibola'
    coda = b.codino([(0,2.9), (.05,2.2), (.2,1.65), (.5,1.25), (.8,.85), (.97,.5), (1,.2)]); liscio(coda)
    b.scheletro(); W = b.pesa(pelle); Wc = b.pesa(coda, tuple(n for n in b.R if not n.startswith('coda')))
    def sotto(p, n): return tuple(.62*z for z in tinte(b, p/k)[0])
    def muso(p, n):
        c = sotto(p, n); t, u, l = b.nel_capo(p); rosa = ss(27.2, 29.2, t + rum(p/k, .8)*.6); return mix(c, (.48,.20,.17), rosa*.85)
    colora(pelle, muso); colora(mand, lambda p, n: mix((.55,.50,.45), (.45,.16,.14), ss(.3, .8, n.dot(b.base_(4) @ Z))*ss(3, 2, abs(p.y)/k)))
    def squame(p, n):
        """Coda a anelli, scura sopra e chiara sotto."""
        u = -p.x/k; return tuple(z*(.82 + .25*(math.sin(u*9) > -.2)) for z in mix((.42,.27,.23), (.13,.085,.070), ss(-.3, .5, n.z)))
    colora(coda, squame); mp = pelame(); ms = materia('pelle', .55); ms.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = .12; ms.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.03,.012,.008)
    pelle.data.materials.append(mp); mand.data.materials.append(mp); coda.data.materials.append(ms); b.rigido(mand, 'mandibola')
    # ---- dita, unghie, orecchie, palpebre, naso, denti, baffi
    mu = Mucchio(); rosa = lambda u, t: mix(mix((.60,.34,.29), (.70,.47,.41), ss(0, 1, u)), (.48,.25,.21), .30*max(0, -math.sin(t))); un = lambda u: mix((.62,.45,.38), (.80,.72,.64), u)
    for z, q in LATI:
        piede(mu, b, 'dietro', z, [(-2.1,-20,4.0,.62), (-1.25,-9,6.8,.66), (-.1,0,7.4,.68), (1.15,9,6.8,.66), (1.9,24,4.2,.60)], rosa, un, (1.45,1.75), 1.5, 1, (.66,.36,.31), 1.1, .62)
        piede(mu, b, 'davanti', z, [(-1.35,-24,3.0,.52), (-.5,-7,4.2,.55), (.45,7,4.2,.55), (1.25,26,3.0,.50)], rosa, un, (1.15,1.35), 1.1, 1, (.66,.36,.31), .8, .7)
        ori = orecchio(mu, b, z, [(-.1,3.6), (.05,4.9), (.25,6.3), (.5,6.9), (.72,6.5), (.87,5.3), (.95,3.9), (.985,2.7), (1,1.7)], 3.0, lambda h, a: mix(mix((.42,.21,.18), (.27,.17,.145), ss(.1, .6, h)), (.16,.10,.085), ss(.75, 1, abs(a))), lambda h, a: mix((.20,.12,.085), (.25,.16,.125), ss(.2, .8, h)), .30, 16, 14, (.80,.66))
        # il tubo dell'orecchio: una piega davanti al foro
        B, as_, L, av = ori; lat = as_.cross(av); mu.filo([B + as_*L*.02 + lat*q*-4.6*k*0 + av*1.2*k, B + as_*L*.16 + av*.9*k, B + as_*L*.30 - av*.2*k], [1.5*k, 1.2*k, .3*k], lambda u, t: (.42,.20,.16), f'orecchio.{z}', 8, .6)
    occhi(b, 3.05, mu, lambda vs, fi: (.17,.10,.055) if vs > 0 else (.36,.25,.16), apre=(66, 58))
    for q in (1, -1):
        mu.filo([b.capo(27.3, .9, .55*q)*k, b.capo(29.1, .5, .75*q)*k, b.capo(30.2, -.1, .55*q)*k], [1.0*k, 1.05*k, .55*k], lambda u, t: (.62,.27,.24), 'testa', 10)
        mu.filo([b.capo(29.4, .1, 1.05*q)*k, b.capo(29.9, -.1, 1.35*q)*k, b.capo(29.8, -.5, 1.5*q)*k], [.28*k, .30*k, .12*k], lambda u, t: (.10,.02,.02), 'testa', 7)
        mu.filo([b.capo(25.6, -2.2, .40*q)*k, b.capo(26.0, -3.2, .40*q)*k, b.capo(25.6, -3.9, .40*q)*k], [.36*k, .34*k, .15*k], lambda u, t: (.62,.42,.16), 'testa', 6); mu.filo([b.capo(24.1, -3.2, .38*q)*k, b.capo(24.9, -1.9, .38*q)*k], [.38*k, .2*k], lambda u, t: (.74,.56,.26), 'mandibola', 6)
    baffi(mu, b, 16, (22.5, 27, -1.6, 1.4, 2.6), (13, 30), (.05,.04,.035), .055); cose = mu.oggetto(b, 'cose', ms)
    # ---- pelo: corto e fitto, piu' lungo dietro, raso sul muso, niente su piedi e coda
    nomi = list(b.R); H = b.base_(4); nudo = {n: nomi.index(n) for n in nomi if n.startswith(('piede', 'mano'))}
    def regola(p, n, i):
        c, alto = tinte(b, p); t, u, l = b.nel_capo(p*k); q = 1 if p.y > 0 else -1; zampa_ = sum(W[i, j] for j in nudo.values())
        if zampa_ > .45 or p.z < 6.5: return None
        e = ss(-4, 4, t)
        if t > 27.3: return None
        if t > 8 and math.hypot((t-15.2), (u-3.1)*1.05) < 2.9 and abs(l) > 4: return None
        L = lerp(5.6, 4.2, ss(10, 40, p.x)); L = lerp(L, lerp(3.0, .9, ss(4, 25, t)), e); L = L*(1 - .75*ss(19, 8, p.z)*(1-e)*ss(4, 7, abs(p.y)))
        v = Vector((-1, 0, -.30 - .5*ss(36, 22, p.z))); v = v.lerp(H @ Vector((-1, .28*q, .10 - .25*ss(0, -5, u))), e); v = v.lerp(Vector((-.25, 0, -1)), ss(20, 12, p.z)*(1-e))
        scuro = mix(c, GRIGIO, .55*alto + .25); punta_ = mix(c, mix(FULVO, (.40,.25,.12), .3), .55*alto*ss(.2, .8, .5+rum(p, 1.7))); return L, v, .24 + .10*(1-e), scuro, punta_, .20
    pelliccia(b, pelle, W, 70000, regola, mp, largo=.030, ombra=.45)
    def reg_m(p, n, i): t, u, l = b.nel_capo(p*k); return None if n.dot(H @ Z) > .35 or t > 24.6 else (1.9 - .05*t, H @ Vector((-1, 0, -.25)), .2, (.45,.42,.38), (.72,.69,.64), .08)
    pelliccia(b, mand, np.eye(len(nomi), dtype=np.float32)[[nomi.index('mandibola')]*len(mand.data.vertices)], 3500, reg_m, mp, largo=.05)
    def reg_c(p, n, i): return 1.3, Vector((-1, 0, .1)), .25, (.12,.08,.07), (.14,.10,.08), .2
    pelliccia(b, coda, Wc, 5000, reg_c, mp, largo=.045)
    print('TOPO punti', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')); return b

# ---- la posa della foto «180702-Waldmaus-02»: 0,105 mm a pixel, piede sinistro a terra, naso all'aria
FOTO = dict(pos=(9, 0, 26), ang=(40, 24, 10, 28, 0), coda=(-4, 2, 4, 3, 2, 2, 2, 2, 2, 2), dietro_s=dict(posto=(16.6, 9, -1), piede=-26, dita=18), dietro_d=dict(posto=(26, -9, 0), piede=-16, dita=12),
            davanti_s=dict(posto=(54, 8, 8), piede=-40, dita=26, scap=8), davanti_d=dict(posto=(63, -8, 14), piede=-26, dita=-10, scap=20))
CROCCHIA = dict(pos=(0, 0, 17.5), ang=(34, 16, -14, -6, -24), coda=(10, 2, -6, -12, -10, -3, 0, 0, 0, 0), codaY=(0, 4, 8, 14, 20, 26, 30, 30, 26, 20), dietro=dict(posto=(13, 9, 1.9), piede=0), davanti=dict(posto=(38, 7, 1.5), piede=-12))
for n in ('dietro', 'davanti'):
    x, y, z = CROCCHIA[n]['posto']; CROCCHIA[n+'_s'] = dict(CROCCHIA[n]); CROCCHIA[n+'_d'] = dict(CROCCHIA[n], posto=(x, -y, z)); del CROCCHIA[n]

def mostra(FUORI, b):
    """Il foglio di confronto."""
    b.metti(FOTO); print('MANCA mm', b.dove_manca); scatta(FUORI, 'topo-foto', 1280, 853, .105, (36, 0, 36.5), b.k)
    C = (36, 0, 24)
    foglio(FUORI, 'topo', b, [({}, -90, 0, C, 120), (CROCCHIA, -50, 18, (34, 0, 20), 105), (FOTO, 20, 8, (40, 0, 34), 80), (CROCCHIA, -140, 25, (20, 0, 20), 120), (FOTO, -62, 6, (68, 0, 54), 46), (FOTO, -78, 4, (10, 0, 6), 46)])
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--')+1]; b = costruisci(); luci(); mostra(FUORI, b)
    b.metti({}); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/topo.blend')
