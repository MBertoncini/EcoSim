"""Lo scoiattolo rosso (Sciurus vulgaris): corpo affusolato, cosce da saltatore, dita lunghe con unghie a uncino, ciuffi alle orecchie, coda a piuma lunga quasi quanto il corpo.
Misure vere: testa e corpo 215 mm, coda 180, piede 58, orecchio 28 piu' il ciuffo. Da «-4838- Squirrel (36949634230)» di profilo e «Red Squirrel, Rode eekhoorn» ritto: vedi giri/FONTI-piccoli.md."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piccoli import *

P = dict(schiena=[(0,76), (36,88), (76,90), (116,86), (138,92)], naso=(185,83), grande=1.05,
         coda=[(-24,77)] + [(-24-16*i, 77+1.0*i) for i in range(1, 12)],
         davanti=[(90,10,94), (116,16,70), (96,20,46), (103,17,15), (114,17,4), (128,17,2.4)],
         dietro=[(2,15,74), (34,25,50), (-10,21,24), (22,21,4.5), (46,21,2.6)], fuori_davanti=14, fuori_dietro=14, chiude=(58, 44))
def nuovo():
    b = Bestia('scoiattolo', dict(P), .0045)
    b.P.update(orecchio=(tuple(b.capo(4, 14, 11.5)), tuple(b.capo(-1.5, 41, 17))), occhio=tuple(b.capo(26, 7.0, 14.0)), guarda=(.34, .92, .16), cardine=tuple(b.capo(18, -9)), mento=tuple(b.capo(41, -8))); b.R = b.posa({}); return b

ROSSO, VIVO, BRUNO, BIANCO, GRIGIO, NERO = (.27,.072,.020), (.42,.125,.032), (.115,.038,.016), (.78,.72,.62), (.20,.13,.080), (.035,.018,.012)
def tinte(b, p):
    t, u, l = b.nel_capo(p*b.k); f = rum(p, .09)*.6 + rum(p, .23)*.5; a = abs(p.y)
    linea = lerp(60, 66, ss(10, 70, p.x)); linea = lerp(linea, 74, ss(96, 126, p.x)); fuori = max(ss(12, 20, a)*ss(-40, -24, p.x)*ss(44, 30, p.x), ss(11, 17, a)*ss(80, 92, p.x)*ss(132, 122, p.x)); linea = lerp(linea, 2, fuori)
    if p.x > 118 and a < 12: linea = lerp(linea, 82, ss(118, 128, p.x))
    alto = ss(linea-3, linea+4, p.z + f*6); c = mix(VIVO, ROSSO, ss(66, 92, p.z + f*12)); c = mix(c, BRUNO, ss(92, 108, p.z + f*9)*.45); c = mix(BIANCO, c, alto); c = mix(c, mix(ROSSO, BRUNO, .5), ss(22, 8, p.z)*fuori)
    m = mix(mix(GRIGIO, ROSSO, .35), mix(ROSSO, BRUNO, .45), ss(4, 15, u + f*6)); m = mix(mix(BIANCO, GRIGIO, .35), m, ss(-11, -4, u + f*3 - max(0, t-34)*.12)); r = math.hypot(t-26, (u-7)*1.1); m = mix(m, (.46,.27,.14), ss(10.5, 7.5, r)*.55*ss(5, 7, r))
    return mix(c, m, ss(-6, 10, t)), lerp(alto, 1, ss(-6, 10, t)*ss(-10, -4, u))

def costruisci():
    vuota(); b = nuovo(); k = b.k; pz = []
    pz.append(b.tronco([(-29,80,68,5), (-23,88,58,13), (-10,97,50,20), (6,103,48,23), (26,106,51,22.5), (48,107,54,21), (70,107,54,20), (92,106,55,19.5), (110,104,58,17.5), (126,106,66,15.5), (142,110,74,14)]))
    pz.append(b.testa([(-14,14,18,13), (-3,18.8,20,16.4), (9,21,19,19), (20,21,16.6,18.8), (28,19.2,13.8,16), (35,15.6,11.6,13), (41,11.6,9.4,10.2), (45.4,6.8,6.0,6.8), (47.6,2.6,2.8,3.0)]))
    for q in (1, -1):
        pz += [b.pal((8,15*q,70), (25,11,25), .55), b.pal((26,20*q,58), (15,8.5,17), .8), b.pal((106,14*q,76), (15,8.5,21), .35), b.pal(b.capo(17, -4, 12*q), (9,5.5,7.5)), b.pal(b.capo(41, -2.4, 4.8*q), (5.4,4.2,4.4))]
        pz.append(b.zampa('dietro', q, [(0,17,9), (.4,17.5,10.5), (.8,15,9.5), (1.1,11.5,8), (1.45,8.4,6.4), (1.8,5.6,4.9), (2,4.8,4.4), (2.3,4.0,4.6), (2.6,3.4,4.6)]))
        pz.append(b.zampa('davanti', q, [(1,12,8), (1.35,11,7.5), (1.75,8.6,6.6), (2.1,7.2,5.7), (2.5,5.0,4.5), (2.9,3.7,3.9), (3.2,3.2,3.9)]))
    pelle = pulita(pz, 1.0*k, 8); pelle.name = 'scoiattolo'
    mand = pulita([b.testa([(16,-6.4,16.4,12.2), (25,-6.4,15,11.6), (32,-5.4,13,9.6), (37.5,-4.8,10.8,7.4), (42,-4.4,8.6,4.9), (44.2,-4.6,7.0,1.9)], nome='mandibola')], .8*k, 4); mand.name = 'mandibola'
    coda = b.codino([(0,8.5), (.06,6.6), (.25,5.2), (.6,4.0), (.9,2.4), (1,.5)]); liscio(coda)
    b.scheletro(); W = b.pesa(pelle); nomi = list(b.R); Wc = b.pesa(coda, tuple(n for n in nomi if not n.startswith('coda')))
    H = b.base_(4)
    colora(pelle, lambda p, n: tuple(.5*z for z in tinte(b, p/k)[0]) if b.nel_capo(p)[0] < 44.6 else (.085,.045,.036))
    colora(mand, lambda p, n: mix((.50,.42,.34), (.40,.15,.13), ss(.3, .8, n.dot(H @ Z))*ss(7, 4, abs(p.y)/k))); colora(coda, lambda p, n: tuple(z*.5 for z in ROSSO))
    mp = pelame(); ms = materia('pelle', .5)
    for o in (pelle, mand, coda): o.data.materials.append(mp)
    b.rigido(mand, 'mandibola'); mu = Mucchio(); scura = lambda u, t: mix((.115,.060,.042), (.20,.115,.085), max(0, -math.sin(t))); un = lambda u: mix((.07,.05,.04), (.20,.16,.13), u)
    for z, q in LATI:
        piede(mu, b, 'dietro', z, [(-6.0,-24,13,1.9), (-3.2,-9,20,2.0), (.2,0,22,2.05), (3.6,9,20,2.0), (6.2,26,14,1.85)], scura, un, (4.2,5.4), 7.5, 1, (.24,.13,.10), 1.0, .62)
        piede(mu, b, 'davanti', z, [(-4.2,-22,11,1.65), (-1.5,-7,15.5,1.7), (1.5,6,15.5,1.7), (4.2,24,12,1.65)], scura, un, (3.6,4.4), 7.0, 1, (.24,.13,.10), .8, .7)
        ori = orecchio(mu, b, z, [(-.1,7.5), (.05,9.2), (.25,10), (.5,8.9), (.72,6.4), (.88,3.8), (.97,1.9), (1,1.0)], 4.6, lambda h, a: mix((.30,.17,.13), (.17,.075,.045), ss(.3, .9, h)), lambda h, a: mix(ROSSO, BRUNO, h), .9, 14, 14, (.62,.78))
    occhi(b, 5.5, mu, lambda vs, fi: mix((.40,.24,.13), (.24,.11,.05), ss(14, 50, fi)), apre=(56, 46))
    for q in (1, -1):
        mu.filo([b.capo(44.0, 1.8, 1.5*q)*k, b.capo(46.9, 1.2, 2.0*q)*k, b.capo(48.5, -.4, 1.3*q)*k], [2.3*k, 2.5*k, 1.2*k], lambda u, t: (.055,.028,.024), 'testa', 10); mu.filo([b.capo(47.3, .3, 2.9*q)*k, b.capo(48.3, -.3, 3.7*q)*k, b.capo(47.9, -1.3, 4.1*q)*k], [.7*k, .75*k, .3*k], lambda u, t: (.008,.004,.004), 'testa', 7)
        mu.filo([b.capo(42.0, -4.0, 1.15*q)*k, b.capo(42.6, -6.0, 1.15*q)*k, b.capo(41.8, -7.6, 1.1*q)*k], [1.1*k, 1.05*k, .4*k], lambda u, t: (.60,.34,.09), 'testa', 6); mu.filo([b.capo(40.4, -7.6, 1.0*q)*k, b.capo(41.4, -5.2, 1.0*q)*k], [1.0*k, .5*k], lambda u, t: (.66,.46,.20), 'mandibola', 6)
    baffi(mu, b, 15, (36.5, 43, -3.4, 2.4, 8.4), (30, 62), (.02,.014,.012), .14); cose = mu.oggetto(b, 'cose', ms)
    # ---- pelo
    nudo = [nomi.index(n) for n in nomi if n.startswith(('piede', 'mano'))]
    def regola(p, n, i):
        c, alto = tinte(b, p); t, u, l = b.nel_capo(p*k); q = 1 if p.y > 0 else -1; e = ss(-8, 8, t); z_ = float(W[i, nudo].sum())
        if t > 45.4 or p.z < 3: return None
        if t > 12 and math.hypot(t-26, (u-7)*1.05) < 5.7 and abs(l) > 7: return None
        L = lerp(11.5, 9, ss(0, 100, p.x)); L = lerp(L, lerp(7, 2, ss(8, 42, t)), e); L *= 1 - .72*ss(44, 16, p.z)*(1-e)*ss(8, 14, abs(p.y)); L *= 1-.35*z_
        v = Vector((-1, 0, -.28 - .5*ss(84, 50, p.z))); v = v.lerp(H @ Vector((-1, .25*q, .10 - .3*ss(0, -10, u))), e); v = v.lerp(Vector((-.3, 0, -1)), ss(46, 26, p.z)*(1-e)); v = v.lerp(Vector((1, 0, -.25)), ss(.6, .95, z_)*ss(20, 10, p.z))
        return L, v, .18 + .08*(1-e), mix(c, mix(BRUNO, GRIGIO, .4), .45*alto+.12), mix(c, (.62,.25,.07), .35*alto*ss(.2, .8, .5+rum(p, .7))), .19
    pelliccia(b, pelle, W, 75000, regola, mp, largo=.026, ombra=.45)
    def reg_m(p, n, i): t, u, l = b.nel_capo(p*k); return None if n.dot(H @ Z) > .35 or t > 43.4 else (4.6 - .06*t, H @ Vector((-1, 0, -.25)), .2, (.34,.27,.20), (.62,.54,.44), .1)
    solo = lambda n, o: np.eye(len(nomi), dtype=np.float32)[[nomi.index(n)]*len(o.data.vertices)]; pelliccia(b, mand, solo('mandibola', mand), 4500, reg_m, mp, largo=.045)
    # la coda e' una piuma: i peli escono di lato e si aprono, corti alla radice, lunghissimi a meta'; la riga in mezzo resta scura
    def reg_c(p, n, i):
        u = (-24-p.x)/176; L = 12 + 42*ss(.02, .30, u) - 14*ss(.75, 1, u); lato = abs(n.y); d = Vector((-1.0, n.y*1.35, n.z*.42)); c1 = mix(BRUNO, NERO, .4*(1-lato)); c2 = mix(mix(ROSSO, BRUNO, .5*(1-lato)), VIVO, lato*.9)
        return L*(.72+.28*lato), d, .30 + .22*lato, c1, c2, .16
    pelliccia(b, coda, Wc, 42000, reg_c, mp, largo=.0080, ruga=.14, ombra=.6, nodi=4, seme=5)
    # i ciuffi: pennelli scuri in cima alle orecchie, e pelo corto dietro
    oi = [i for i, w in enumerate(mu.w) if isinstance(w, dict) and any(x.startswith('orecchio') for x in w)]
    def reg_o(p, n, i):
        w = mu.w[i]; z = 's' if p.y > 0 else 'd'
        if not isinstance(w, dict) or f'orecchio.{z}' not in w: return None
        M = b.R[f'orecchio.{z}']; d = M.to_3x3() @ Y; h = (p*k - M.translation).dot(d)/b.lunghe[f'orecchio.{z}']
        return (4.5 + 14*ss(.62, 1.0, h), d + Z*.15 - X*.18, .10 + .12*(1-ss(.6, 1, h)), mix(BRUNO, NERO, ss(.3, .9, h)*.8), mix(ROSSO, mix(NERO, BRUNO, .35), ss(.35, .9, h)), .15)
    pelliccia(b, cose, mu.W, 6500, reg_o, mp, largo=.019, ruga=.10, seme=9)
    print('SCOIATTOLO punti', sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')); return b

def due(n, x, y, z, **c): return {n+'_s': dict(c, posto=(x, y, z)), n+'_d': dict(c, posto=(x, -y, z))}
# ---- le pose delle foto: a quattro zampe (0,245 mm a pixel) e ritto (0,30)
FOTO = dict(pos=(4, 0, 50), ang=(60, 30, -24, 12, -10), coda=(16, 48, 74, 72, 50, 26, 4, -16, -34, -48, -58), **due('dietro', 24, 23, 4.5, piede=-8), davanti_s=dict(posto=(88, 18, 5), piede=-20, scap=0), davanti_d=dict(posto=(97, -16, 12), piede=-24, scap=12))
RITTO = dict(pos=(-4, 0, 44), ang=(50, 68, 90, 70, -4), coda=(-24, -18, -10, -5, -2, 0, 2, 3, 3, 2, 0), **due('dietro', 30, 19, 4.5, piede=-6), davanti_s=dict(rel=(-34, -14, 40), piede=-16, dita=-64), davanti_d=dict(rel=(-34, -14, 40), piede=-16, dita=-64))

def mostra(FUORI, b):
    """Il foglio di confronto."""
    b.metti(FOTO); print('MANCA mm', b.dove_manca); scatta(FUORI, 'scoiattolo-foto', 1280, 854, .34, (36, 0, 95), b.k); b.metti(RITTO); print('MANCA mm', b.dove_manca); scatta(FUORI, 'scoiattolo-ritto', 1280, 854, .31, (-3, 0, 85), b.k, -75, 4)
    foglio(FUORI, 'scoiattolo', b, [({}, -90, 0, (0, 0, 75), 430), (FOTO, -42, 14, (40, 0, 72), 300), (RITTO, -90, 3, (-60, 0, 110), 330), (RITTO, -38, 5, (10, 0, 105), 240), (FOTO, -66, 6, (140, 0, 100), 112), (FOTO, -140, 25, (0, 0, 80), 330)])
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--')+1]; b = costruisci(); luci(); mostra(FUORI, b)
    b.metti({}); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/scoiattolo.blend')
