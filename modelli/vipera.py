"""La vipera comune (Vipera aspis), maschio grigio a barre nere. Misure dalle foto di Wikimedia Commons elencate in fonti-rettili.md.
Corpo tozzo ma non un salsicciotto: ventiquattro volte piu' lungo che largo, collo stretto, testa a triangolo col muso all'insu', coda corta.
Uso: blender -b -P vipera.py -- <cartella> [viste]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rettili import *
GRIGIO, CHIARO, NERO, LABBRO, AMBRA, ROSA = (.175,.128,.080), (.32,.245,.162), (.012,.010,.009), (.56,.50,.41), (.46,.20,.055), (.50,.20,.17)
COLLO, VENT = .4555, -.385
FORMA = profilo([(.470,.0075,.0052,.0084),(.4555,.0072,.0056,.0078),(.435,.0076,.0059,.0082),(.40,.0097,.0070,.0108),(.36,.0118,.0081,.0138),(.28,.0141,.0094,.0168),(.12,.0156,.0102,.0187),(-.08,.0158,.0103,.0189),(-.22,.0143,.0095,.0170),(-.32,.0115,.0079,.0133),(-.385,.0089,.0063,.0098),(-.42,.0066,.0049,.0072),(-.46,.0044,.0034,.0048),(-.49,.0021,.0017,.0022),(-.5,.0006,.0006,.0006)])
PASSO = .0212                                                                  # una barra per lato ogni quattro squame: la sinistra cade fra due destre
def barra(x, a):
    """Quanto nero c'e' li': barre di traverso che partono dal dorso, sfalsate fra i due lati; qualcuna si salda in mezzo e fa lo zigzag."""
    g = math.degrees(a); lato = 1 if g < 90 else -1; h = abs(g-90); k = x/PASSO + .18*noise.noise(V(x*30, lato*3, 1)) + (.5 if lato > 0 else 0); n = math.floor(k); f = abs(k-n-.5)*2
    lungo = 76 + 9*noise.noise(V(n*1.7, lato*5, 2)); dorso = ss(lungo+6, lungo-5, h)*ss(.42, .30, f)*(1 if h > 4 else .9)
    fianco = ss(.42, .28, abs((k+.5) % 1 - .5)*2)*ss(86, 91, h)*ss(108, 100, h)*.7
    return max(dorso, fianco)
def squama(x, a, i, j):
    t = tinta(V(x, math.cos(a)*.02, 0), 60, .5); c = mix(mix(GRIGIO, CHIARO, .35+.5*t), CHIARO, .35*ss(.35, -.2, math.sin(a))); b = barra(x, a) ; b = b*ss(-.47, -.40, x) + .35*(1-ss(-.47, -.40, x))
    c = mix(c, NERO, b); return tuple(z*(1 + .16*noise.noise(V(i*3.1, j*5.7, 0))) for z in c)
def ventre(x, a, i, j): return mix((.11,.10,.095), (.30,.28,.25), max(0, .35+.9*noise.noise(V(i*1.3, a*4, 2)))) if x > -.47 else mix((.11,.10,.095), (.55,.40,.10), .7)

def costruisci():
    g = Bestia('vipera', 5, .56); serpente(g, FORMA, COLLO, VENT, 40, 148, 42, 21, squama, ventre, (.055,.046,.036))
    # ---- testa: triangolo largo dietro, dove stanno le ghiandole; spigolo netto fra cima e fianco; muso che punta in su
    H = .0108; g.osso('mandibola', V(.460,0,.0070), V(.4975,0,.0062), 'testa'); OC = V(.4838, .0094, H+.0042)
    def scaglie(p): return celle(p, 430 if p.x < .490 else 360, (.8, 1, .9))
    def sopra(p, r):
        k, n = scaglie(p); y = abs(p.y); c = mix(GRIGIO, CHIARO, .45+.5*(n-.5)); v = ss(.0022, .0015, abs(y-.0018-.30*max(0, .478-p.x)))*ss(.4785, .475, p.x)*ss(.455, .459, p.x); c = mix(c, NERO, v*(r.z > .3))
        # una banda scura dall'occhio al collo, e sotto il labbro chiaro
        riga = H+.0042 - .06*(OC.x-p.x); b = ss(.0019, .0013, abs(p.z-riga))*ss(.484, .480, p.x)*(r.z < .75); c = mix(c, NERO, b); c = mix(c, LABBRO, ss(riga-.0016, riga-.0026, p.z)); c = mix(c, GRIGIO, .5*ss(.494, .499, p.x)*(r.z > -.1))
        if r.z < -.72 and .458 < p.x < .4945: return ROSA
        c = tuple(z*(.34+.66*k) for z in c); return mix(c, NERO, ss(.0011, .0006, (V(p.x, y, p.z)-V(.4948,.0062,H+.0026)).length))
    def rilievo(p, r): k, n = scaglie(p); return .00042*k*(1 if r.z > -.6 else .2) + .0010*ss(.005, .0015, abs(abs(p.y)-.0086))*ss(.0045, .002, abs(p.x-.4838))*(r.z > .35)
    g.scolpito(lambda p: [('testa', 1)] if p.x > .461 else [('testa', ss(.452, .461, p.x)), ('c01', 1-ss(.452, .461, p.x))],
        [(.4480,H-.0005,.0052,.0042,.0070,2.1,.1),(.4535,H,.0068,.0044,.0094,2.2,.12),(.4590,H,.0072,.0042,.0134,2.4,.14),(.4640,H,.0074,.0040,.0150,2.6,.12),(.4700,H,.0075,.0038,.0145,2.7,.08),(.4770,H,.0076,.0036,.0122,2.9,.05),(.4838,H+.0001,.0073,.0034,.0098,3.0,.02),(.4900,H+.0004,.0068,.0034,.0078,3.0,.0),(.4955,H+.0010,.0062,.0036,.0062,2.9,.0),(.4985,H+.0014,.0055,.0036,.0050,2.7,.0),(.5002,H+.0018,.0044,.0030,.0036,2.4,.0),(.5010,H+.0021,.0020,.0015,.0016,2.1,.0)], sopra, rilievo, 84, 9)
    def sotto(p, r): k, n = celle(p, 300, (.7, 1, 1)); return ROSA if r.z > .62 else tuple(z*(.45+.55*k) for z in mix(LABBRO, CHIARO, .3+.6*(n-.5)+.5*ss(.0, -.9, r.z)))
    g.scolpito(lambda p: [('mandibola', ss(.455, .464, p.x)), ('c01', 1-ss(.455, .464, p.x))], [(.4460,.0066,.0030,.0068,.0078,2.2,0),(.4540,.0067,.0018,.0066,.0104,2.3,0),(.4590,.0069,.0014,.0056,.0130,2.4,0),(.4640,.0070,.0012,.0046,.0138,2.5,0),(.4740,.0071,.0011,.0042,.0122,2.6,0),(.4840,.0071,.0011,.0038,.0092,2.6,0),(.4920,.0073,.0011,.0034,.0066,2.5,0),(.4968,.0076,.0010,.0026,.0042,2.3,0),(.4985,.0078,.0006,.0012,.0018,2.0,0)], sotto, lambda p, r: .0003*celle(p, 300, (.7, 1, 1))[0]*(r.z < .5), 64, 8)
    for l, q in LATI:
        # occhio color ambra, pupilla a fessura diritta; sopra sporge il sopracciglio che le da' l'aria severa
        c = specchia(OC, q); d = V(.30, .95*q, .10); g.bulbo(f'occhio.{l}', c-d.normalized()*.0011, .0029, d, Z, (9, 36), 56, lambda h, b: mix(mix(AMBRA, (.70,.42,.16), ss(.30, .0, h)), (.16,.06,.02), .55*ss(.55, 1, h)))
        g.palpebra('testa', c-d.normalized()*.0011, .0029, d, V(.05, -.25*q, 1), lambda p, h: tuple(z*(.5+.5*celle(p, 620)[0]) for z in mix(GRIGIO, CHIARO, .5)) if h > 2 else (.03,.024,.018), (56, 47), .15)
        # i denti del veleno: a riposo piegati contro il palato
        a = V(.4875, .0044*q, H-.0030); g.osso(f'dente.{l}', a, a+V(-.0085, 0, -.0006), 'testa'); g.stelo(f'dente.{l}', [a, a+V(-.0045,0,-.0009), a+V(-.0088,0,.0002)], [.00062,.00046,.00008], lambda p, u, t: (.78,.72,.60), 8, materia='bocca')
    lingua(g, V(.4700, 0, H-.0036), .0240, .00052); return g

if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; vuota(); g = costruisci(); o, A = g.finisci(); print('SQUAME', g.nsquame); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/vipera.blend')
    foto_viste(FUORI, 'vipera', {'alto': (R_(-90), R_(89.9), 1.06, (0,0,.01)), 'dorso': (R_(-90), R_(60), .16, (.08,0,.02)), 'testa': (R_(-62), R_(16), .062, (.478,0,.011)), 'cima': (R_(-90), R_(89.9), .066, (.472,0,.01)), 'muso': (R_(-22), R_(14), .052, (.485,0,.011)), 'fianco': (R_(-90), R_(3), .24, (.40,0,.02))})
