"""La biscia dal collare (Natrix helvetica). Misure dalle foto di Wikimedia Commons elencate in fonti-rettili.md.
Lunga e sottile: quaranta volte piu' lunga che larga, la coda e' un quinto, la testa si allarga appena sul collo e porta grandi placche lisce.
Uso: blender -b -P biscia.py -- <cartella> [viste]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rettili import *
OLIVA, SCURO, NERO, CREMA, GIALLO, ROSA = (.150,.140,.098), (.060,.056,.046), (.012,.012,.013), (.56,.53,.37), (.68,.56,.22), (.52,.24,.21)
COLLO, VENT = .4690, -.300
FORMA = profilo([(.475,.0054,.0040,.0056),(.469,.0052,.0041,.0053),(.455,.0051,.0042,.0050),(.435,.0052,.0042,.0051),(.40,.0063,.0047,.0066),(.34,.0074,.0053,.0079),(.20,.0086,.0060,.0093),(.05,.0089,.0062,.0096),(-.10,.0084,.0059,.0090),(-.22,.0070,.0051,.0075),(-.30,.0055,.0042,.0058),(-.36,.0043,.0034,.0045),(-.43,.0029,.0023,.0030),(-.485,.0013,.0011,.0013),(-.5,.0004,.0004,.0004)])
PASSO = .0165
def squama(x, a, i, j):
    g = math.degrees(a); h = abs(g-90); lato = 1 if g < 90 else -1; t = noise.noise(V(x*40, math.cos(a)*1.5, 3)); c = mix(OLIVA, (.215,.205,.150), .5+.6*t); c = mix(c, (.30,.29,.215), ss(75, 112, h)*.75)
    k = x/PASSO + .25*noise.noise(V(x*25, lato*3, 1)); f = lambda s: abs((k+s) % 1 - .5)*2      # sul fianco barre strette e diritte, sul dorso due file di macchie piccole
    c = mix(c, NERO, .92*ss(.34, .20, f(.0))*ss(46, 56, h)*(1-.5*ss(104, 114, h))); c = mix(c, SCURO, .8*ss(.34, .22, f(.5))*ss(26, 20, abs(h-27)))
    # il collare: crema dietro la testa, aperto in cima, e dietro un mezzo anello nero
    u = x - .0045*ss(70, 0, h); c = mix(c, NERO, ss(.4500, .4535, u)*ss(.4640, .4615, u)*ss(112, 98, h)*(1-.0*h)); c = mix(c, GIALLO, ss(.4610, .4632, x)*ss(.4720, .4705, x)*ss(13, 20, h)); return tuple(z*(1+.12*noise.noise(V(i*3.1, j*5.7, 0))) for z in c)
def ventre(x, a, i, j):
    nero = ss(.45, .12, x)*.95 + .1; n = noise.noise(V(i*.9, a*3.3, 2)); return mix((.60,.59,.50), (.022,.024,.030), ss(-.12, .12, n + (nero-.5)*1.3))
SOLCHI = [((.4955,0),(.4955,.0034)),((.4927,0),(.4927,.0042)),((.4998,0),(.4927,0)),((.4927,.0021),(.4850,.0017)),((.4850,.0017),(.4833,0)),((.4833,0),(.4752,0)),((.4850,.0017),(.4846,.0060)),((.4846,.0048),(.4745,.0036)),((.4745,.0036),(.4752,0)),((.4800,.0044),(.4795,.0070))]
LABBRI = (.4970,.4944,.4916,.4886,.4848,.4806,.4758)

def costruisci():
    g = Bestia('biscia', 5, .40); serpente(g, FORMA, COLLO, VENT, 52, 168, 62, 19, squama, ventre, (.040,.040,.034))
    H = .0079; g.osso('mandibola', V(.4730,0,.0050), V(.4985,0,.0046), 'testa'); OC = V(.4893, .0050, H+.0022)
    def sopra(p, r):
        y = abs(p.y); c = mix((.110,.104,.078), (.165,.155,.115), .5+tinta(p, 300, .8)); alto = r.z > .42
        if r.z < -.70 and .4735 < p.x < .4965: return ROSA
        if alto: d = min(segmento((p.x, y), *s_) for s_ in SOLCHI); c = mix(c, (.03,.03,.024), .75*ss(.00026, .00008, d))
        labbro = ss(H+.0012+.0016*ss(.486, .476, p.x), H+.0004+.0016*ss(.486, .476, p.x), p.z); c = mix(c, CREMA, labbro*(1-alto))
        if not alto: d = min(abs(p.x - q - .25*(p.z-H)) for q in LABBRI); c = mix(c, NERO, ss(.00050, .00022, d)*ss(H+.0026, H+.0014, p.z))
        c = mix(c, GIALLO, ss(.4735, .4715, p.x)*ss(.0010, .0024, y)); c = tuple(z*(1-.5*ss(.4760,.4740,p.x)*(1-celle(p, 420, (.6,1,1))[0])) for z in c); return mix(c, (.004,.004,.004), ss(.0006, .0003, (V(p.x, y, p.z)-V(.4966,.0031,H+.0012)).length))
    def rilievo(p, r):
        if p.x < .4745: return .00022*celle(p, 420, (.6,1,1))[0]
        if r.z > .42: return -.00016*ss(.00030, .0, min(segmento((p.x, abs(p.y)), *s_) for s_ in SOLCHI))
        return -.00012*ss(.0003, 0, min(abs(p.x-q) for q in LABBRI)) - .0006*ss(.0036, .0012, (V(p.x, abs(p.y), p.z)-OC).length)
    g.scolpito(lambda p: [('testa', 1)] if p.x > .476 else [('testa', ss(.466, .476, p.x)), ('c01', 1-ss(.466, .476, p.x))],
        [(.4560,H-.0032,.0026,.0024,.0040,2.1,.1),(.4605,H-.0016,.0034,.0028,.0046,2.1,.1),(.4655,H-.0003,.0044,.0030,.0052,2.1,.1),(.4700,H,.0049,.0030,.0058,2.2,.1),(.4760,H,.0054,.0028,.0071,2.4,.08),(.4820,H,.0055,.0026,.0070,2.6,.04),(.4880,H,.0051,.0025,.0060,2.8,.0),(.4930,H-.0001,.0042,.0025,.0048,2.7,.0),(.4970,H-.0004,.0031,.0022,.0036,2.4,.0),(.4993,H-.0008,.0020,.0017,.0022,2.2,.0),(.5002,H-.0011,.0009,.0009,.0010,2.0,.0)], sopra, rilievo, 88, 11)
    def sotto(p, r):
        if r.z > .62: return ROSA
        d = min(abs(p.x - q + .0006) for q in LABBRI); return mix(mix(CREMA, (.66,.64,.52), ss(0, -.8, r.z)), NERO, .9*ss(.00042, .00018, d)*(-.25 < r.z))
    g.scolpito(lambda p: [('mandibola', ss(.468, .477, p.x)), ('c01', 1-ss(.468, .477, p.x))], [(.4560,.0044,.0018,.0036,.0042,2.1,0),(.4620,.0046,.0019,.0042,.0050,2.1,0),(.4680,.0048,.0016,.0046,.0057,2.2,0),(.4730,.0050,.0012,.0041,.0064,2.3,0),(.4800,.0050,.0008,.0033,.0066,2.5,0),(.4880,.0050,.0008,.0029,.0056,2.6,0),(.4940,.0050,.0008,.0024,.0042,2.4,0),(.4980,.0052,.0006,.0015,.0024,2.1,0),(.4992,.0053,.0003,.0006,.0010,2,0)], sotto, lambda p, r: 0, 64, 8)
    for l, q in LATI:
        # pupilla tonda e un anello d'oro sottile: lo sguardo mite di chi non ha veleno
        c = specchia(OC, q); d = V(.26, .95*q, .12); g.bulbo(f'occhio.{l}', c-d.normalized()*.0009, .0026, d, Z, (27, 27), 56, lambda h, b: mix((.55,.40,.13), (.075,.045,.022), ss(.06, .22, h)))
        g.palpebra('testa', c-d.normalized()*.0009, .0026, d, Z, lambda p, h: (.11,.10,.075) if p.z > OC.z-.0012 else mix(CREMA, OLIVA, .25), (60, 58), .07)
    lingua(g, V(.4790, 0, H-.0025), .0190, .00036); return g

if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; vuota(); g = costruisci(); o, A = g.finisci(); print('SQUAME', g.nsquame); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/biscia.blend')
    foto_viste(FUORI, 'biscia', {'alto': (R_(-90), R_(89.9), 1.06, (0,0,.01)), 'dorso': (R_(-90), R_(35), .12, (.12,0,.01)), 'testa': (R_(-70), R_(12), .052, (.480,0,.008)), 'cima': (R_(-90), R_(89.9), .050, (.479,0,.008)), 'muso': (R_(-25), R_(16), .036, (.488,0,.008)), 'sotto': (R_(-90), R_(-60), .12, (.42,0,.008))})
