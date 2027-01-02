"""La lucertola muraiola (Podarcis muralis), bruna con la fascia scura sul fianco. Misure dalle foto di Wikimedia Commons elencate in fonti-rettili.md.
Piatta e snella: il tronco e' piu' largo che alto, la testa appiattita, le dita lunghissime; la coda e' una volta e sette decimi il corpo e ha un punto in cui si spezza.
Lunga 1 dal muso all'attacco della coda. Uso: blender -b -P lucertola.py -- <cartella> [viste]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rettili import *
BRUNO, SABBIA, SCURO, CREMA, VENTRE, CARNE, ROSA = (.165,.088,.045), (.315,.205,.118), (.032,.020,.014), (.50,.42,.30), (.55,.44,.32), (.42,.05,.04), (.50,.18,.16)
COLLO, VENT, ROTTURA, PUNTA = .262, -.50, -.74, -2.20
TAB = infittisci([(.290,.092,.043,.036,.054),(.262,.090,.044,.038,.055),(.215,.088,.048,.046,.062),(.14,.088,.054,.052,.073),(.02,.088,.058,.054,.083),(-.14,.088,.058,.054,.084),(-.30,.088,.054,.050,.075),(-.42,.086,.049,.045,.062),(-.50,.081,.044,.041,.050),(-.60,.071,.040,.038,.042),(-.74,.055,.035,.034,.036),(-1.00,.036,.029,.028,.029),(-1.40,.022,.020,.019,.020),(-1.80,.013,.012,.011,.012),(-2.10,.006,.0055,.005,.0055),(-2.20,.002,.0015,.0015,.0015)], 8)
def FORMA(x): z, al, ba, lg = (float(np.interp(x, TAB[::-1,0], TAB[::-1,i])) for i in (1,2,3,4)); return z, al, ba, lg, 2.2, .06

def disegno(x, a, i, j):
    """Dorso bruno con due file di puntini, una riga chiara spezzata, la fascia scura del fianco, un'altra riga chiara, poi il fianco marezzato."""
    g = math.degrees(a); h = abs(((g+90) % 360)-180); lato = 1 if g < 90 else -1; n = noise.noise(V(x*22, h*.09, lato*3)); m = noise.noise(V(x*55, h*.16, lato*7)); c = mix(BRUNO, SABBIA, .42+.5*n)
    if x > -.56:
        c = mix(c, SCURO, .92*ss(.06, .20, m)*(ss(10, 6, h)+ss(11, 6, abs(h-26)))); c = mix(c, CREMA, .75*ss(6, 2.5, abs(h-47+3*n))*ss(-.35, -.1, m+.1)); fa = ss(52, 56, h+3*n)*ss(86, 81, h+3*n); c = mix(c, mix(SCURO, BRUNO, .10+.9*max(0, m)), fa*.96)
        c = mix(c, CREMA, .8*ss(6, 2.5, abs(h-91+3*n))); c = mix(c, mix(VENTRE, SCURO, ss(.05, .22, m)*.7), ss(95, 101, h))
    else:                          # coda: ad anelli, piu' chiara sotto
        c = mix(c, SCURO, .55*ss(.0, .5, math.sin(x*2*math.pi/.062))*ss(50, 60, h)*ss(120, 100, h)); c = mix(c, CREMA, .5*ss(.55, .9, math.sin(x*2*math.pi/.062+2))*ss(50, 60, h)*ss(120, 100, h)); c = mix(c, VENTRE, ss(110, 135, h)*.8)
    return tuple(z*(1+.20*noise.noise(V(i*3.1, j*5.7, 0))) for z in c)
SOLCHI = [((.478,0),(.478,.018)),((.452,0),(.452,.026)),((.497,0),(.452,0)),((.452,.014),(.392,.011)),((.392,.011),(.381,0)),((.392,.011),(.386,.036)),((.381,0),(.305,0)),((.355,.014),(.305,.012)),((.386,.030),(.318,.041)),((.318,.041),(.305,0)),((.440,.020),(.398,.034))]
LABBRI = (.486, .468, .449, .428, .404, .378, .352, .326)

def costruisci():
    g = Bestia('lucertola', 5, .60)
    xc = [COLLO, .165, .035, -.10, -.235, -.37, -.50, -.62, ROTTURA]; xk = [ROTTURA + (PUNTA-ROTTURA)*i/14 for i in range(15)]
    g.catena('c', [V(x, 0, FORMA(x)[0]) for x in xc]); g.catena('k', [V(x, 0, FORMA(x)[0]) for x in xk], 'c08'); pc, pk = (lambda x: g.peso('c', x)), (lambda x: g.peso('k', x)); g.osso('testa', V(COLLO,0,.092), V(.5,0,.088), 'c01')
    sotto_ = lambda P, a, x: mix((.10,.065,.04), VENTRE, ss(-.3, -.8, math.sin(a))*(x > -.6))
    davanti = [COLLO+.02 - .0123*i for i in range(66)]; davanti = [x for x in davanti if x > -.505]; co1 = [-.505-.0235*i for i in range(11)]; co1 = [x for x in co1 if x > ROTTURA+.008]+[ROTTURA]; co2 = [ROTTURA+(PUNTA-ROTTURA)*(i/72)**.96 for i in range(73)]
    g.pelle(FORMA, davanti[::2]+co1+[ROTTURA-.001], sotto_, pc, 30); g.pelle(lambda x: tuple(q*(.97 if 0 < h < 4 else 1) for h, q in enumerate(FORMA(x))), [ROTTURA+.004]+co2[1:], sotto_, pk, 22)
    g.squame(FORMA, davanti, 56, (-18, 198), disegno, pc, .06, .16, 1.22, 1.16, .62); g.piastre(FORMA, davanti[::2], (198, 342), lambda x, a, i, j: mix(VENTRE, (.62,.55,.44), .5+.6*noise.noise(V(i, j, 2))), pc, .06)
    for xs, p in ((co1, pc), (co2, pk)): g.squame(FORMA, xs, 22, (-90, 270), disegno, p, .22, .10, 1.25, 1.06, .5, None, 0)
    # dove la coda si spezza ci sono gia' i due monconi, chiusi uno sull'altro: muscoli a spicchi attorno all'osso
    for x, o, verso in ((ROTTURA-.0005, 'c08', -1), (ROTTURA+.0035, 'k01', 1)):
        z, al, ba, lg, e, pe = FORMA(x); cc = V(x, 0, z); v, c = [cc + X*verso*(.016 if verso > 0 else -.004)], [(.62,.52,.44)]
        for k in (.25, .55, .96):
            for j in range(32): t = 2*math.pi*j/32; p = punto_sezione(cc, Z, Y, al*k*.97, ba*k*.97, lg*k*.97, 2.2, t, pe); v.append(p + X*verso*(1-k)*(.012 if verso > 0 else -.008)*(1+.5*math.cos(4*t))); c.append(mix((.60,.34,.28) if k < .5 else CARNE, (.24,.02,.02), .5*max(0, math.cos(4*t))))
        f = [(0, 1+j, 1+(j+1)%32) for j in range(32)] + [(1+h*32+j, 1+h*32+(j+1)%32, 33+h*32+(j+1)%32, 33+h*32+j) for h in range(2) for j in range(32)]; g.metti(v, f, c, o, 'bocca')
    # ---- testa piatta a placche
    g.osso('mandibola', V(.315,0,.078), V(.495,0,.079), 'testa'); OC = V(.398, .0445, .107); ORE = V(.290, .0585, .092)
    def sopra(p, r):
        y = abs(p.y); n = tinta(p, 34, .8); c = mix(BRUNO, SABBIA, .55+.5*n); alto = r.z > .5
        if r.z < -.70 and .32 < p.x < .487: return ROSA
        if alto: c = mix(c, SCURO, .7*ss(.28, .5, abs(tinta(p, 70, 1))+.1)); d = min(segmento((p.x, y), *s_) for s_ in SOLCHI); c = mix(c, (.05,.03,.02), .92*ss(.0027, .0009, d))
        else:
            k, m = celle(p, 52); c = mix(c, SCURO, .9*ss(.0115, .0070, abs(p.z-.101-.02*(.4-p.x)))*ss(.392, .376, p.x)); c = mix(c, CREMA, .7*ss(.0035, .0015, abs(p.z-.1165-.02*(.4-p.x)))*ss(.385, .37, p.x)); c = mix(c, SCURO, .7*ss(.006, .003, abs(p.z-.103+.06*(p.x-.41)))*ss(.405, .415, p.x)); c = mix(c, CREMA, .8*ss(.092, .087, p.z)); c = mix(c, SCURO, .85*ss(.0045, .0022, min(abs(p.x-q-.2*(p.z-.085)) for q in LABBRI))*ss(.096, .090, p.z)*ss(.31, .33, p.x)); c = tuple(z*(.5+.5*k) for z in c) if p.x < .375 else tuple(z*(.55+.45*celle(p, 34)[0]) for z in c)
        c = mix(c, (.016,.010,.008), ss(1.12, .88, (V((p.x-ORE.x)/.0095, 0, (p.z-ORE.z)/.0155)).length)*(r.z < .6)); return mix(c, (.01,.008,.006), ss(.0040, .0024, (V(p.x, y, p.z)-V(.487,.0135,.092)).length))
    def rilievo(p, r):
        y = abs(p.y); e = -.006*ss(.030, .012, (V(p.x, y, p.z)-OC).length) + .0045*ss(.010, .003, abs(y-.036))*ss(.030, .012, abs(p.x-.402))*(r.z > .3); ot = (V((p.x-ORE.x)/.0095, 0, (p.z-ORE.z)/.0155)).length
        if r.z < .6: e -= .006*ss(1.05, .7, ot); e += (.0016*celle(p, 52)[0] if p.x < .375 else .0012*celle(p, 34)[0]) if ot > 1 else 0
        else: e -= .0019*ss(.0030, 0, min(segmento((p.x, y), *s_) for s_ in SOLCHI))
        return e
    g.scolpito(lambda p: [('testa', 1)] if p.x > .31 else [('testa', ss(.245, .31, p.x)), ('c01', 1-ss(.245, .31, p.x))],
        [(.238,.090,.046,.034,.0565,2.2,.05),(.265,.091,.047,.032,.0575,2.3,.05),(.300,.094,.048,.022,.0640,2.5,.04),(.345,.096,.046,.018,.0620,2.8,.03),(.395,.096,.042,.016,.0520,2.9,.0),(.440,.094,.032,.015,.0385,2.8,.0),(.474,.091,.021,.013,.0265,2.5,.0),(.492,.088,.0125,.010,.0165,2.3,.0),(.500,.086,.0055,.005,.0075,2.1,.0)], sopra, rilievo, 88, 9)
    def sotto(p, r):
        if r.z > .62: return ROSA
        k, m = celle(p, 40, (.8,1,1)); c = mix(CREMA, VENTRE, .5+.5*(m-.5)); c = mix(c, SCURO, .8*ss(.0042, .0020, min(abs(p.x-q+.006) for q in LABBRI))*(-.45 < r.z)); return tuple(z*(.6+.4*k) for z in c)
    g.scolpito(lambda p: [('mandibola', ss(.285, .33, p.x)), ('c01', 1-ss(.285, .33, p.x))], [(.225,.080,.020,.036,.054,2.2,0),(.262,.079,.012,.032,.0565,2.2,0),(.305,.0775,.006,.025,.0615,2.4,0),(.350,.0775,.004,.021,.0585,2.5,0),(.400,.078,.004,.018,.0475,2.5,0),(.445,.0785,.004,.014,.0335,2.4,0),(.478,.079,.003,.009,.0205,2.2,0),(.494,.080,.002,.004,.0095,2,0)], sotto, lambda p, r: .0009*celle(p, 40, (.8,1,1))[0]*(r.z < .5), 72, 8)
    for l, q in LATI:
        c = specchia(OC, q); d = V(.22, .97*q, .10).normalized(); g.bulbo(f'occhio.{l}', c-d*.004, .0140, d, Z, (31, 31), 60, lambda h, b: mix((.34,.13,.045), (.07,.028,.014), ss(.05, .6, h)))
        g.palpebra('testa', c-d*.004, .0140, d, Z, lambda p, h: tuple(z*(.6+.4*celle(p, 110)[0]) for z in mix(BRUNO, CREMA, .30 if h > 4 else .75)), (52, 33), .10)
        # ---- zampe: mosse da tre ossa, con cinque dita lunghe e nodose
        def pelle(p, i, t, a, sot=-.5): k, n = celle(p, 62); m = noise.noise(p*48); c = mix(BRUNO, SABBIA, .45+.5*(n-.5)); c = mix(c, SCURO, .7*ss(.10, .3, m)); c = mix(c, CREMA, .7*ss(-.16, -.34, m)); return tuple(z*(.5+.5*k) for z in c)
        S_ = lambda *p: specchia(V(*p), q); dt = lambda P, u, a: tuple(z*(.72+.28*abs(math.sin(u*26))) for z in mix(BRUNO, SABBIA, .55))
        O = [S_(.190,.045,.078), S_(.150,.140,.100), S_(.222,.196,.022), S_(.262,.216,.011)]
        g.arto([f'omero.{l}', f'avambraccio.{l}', f'mano.{l}'], O, [[(0,.030,.026),(.35,.0235,.021),(.8,.0165,.016),(1,.0165,.0155)], [(0,.0165,.0155),(.3,.0185,.0165),(.8,.0105,.0115),(1,.0090,.0115)], [(0,.0090,.0115),(.6,.0075,.0170),(1,.0055,.0150)]], pelle, S_(-.5,-.35,-.9), 18, 1.25, 'c02')
        for h, (an, lu) in enumerate(((-38,.048),(-12,.072),(8,.088),(28,.085),(62,.060))):
            an2 = 26-an; d = S_(math.cos(R_(an2)), math.sin(R_(an2)), 0); b = O[3]+(-.006 if h in (0, 4) else .002)*(O[3]-O[2]).normalized() + d*.004 + S_(0,0,-.002); la = d.cross(Z)
            g.dito(f'ditoA{h+1}.{l}', f'mano.{l}', [b, b+d*lu*.33+Z*.006, b+d*lu*.68+Z*.0035, b+d*lu-Z*.004], [.0050,.0044,.0037,.0030], dt, .016)
        P_ = [S_(-.425,.038,.076), S_(-.345,.163,.108), S_(-.455,.246,.026), S_(-.405,.290,.011)]
        g.arto([f'femore.{l}', f'tibia.{l}', f'piede.{l}'], P_, [[(0,.040,.034),(.3,.0345,.030),(.75,.0225,.021),(1,.0205,.0185)], [(0,.0205,.0185),(.3,.0235,.0205),(.8,.0125,.0135),(1,.0105,.0130)], [(0,.0105,.0130),(.6,.0085,.0165),(1,.0060,.0150)]], pelle, S_(.55,.5,-.9), 20, 1.2, 'c06')
        for h, (an, lu) in enumerate(((-8,.052),(14,.090),(28,.128),(42,.158),(84,.082))):
            d = S_(math.cos(R_(an+4)), math.sin(R_(an+4)), 0); b = P_[3]+(-.012 if h == 4 else .002)*(P_[3]-P_[2]).normalized()+d*.004+S_(0,0,-.002)
            g.dito(f'ditoP{h+1}.{l}', f'piede.{l}', [b, b+d*lu*.25+Z*.009, b+d*lu*.52+Z*.0035, b+d*lu*.78+Z*.0055, b+d*lu-Z*.004], [.0056,.0050,.0044,.0038,.0030], dt, .018)
    lingua(g, V(.35, 0, .0835), .105, .0042, (.16,.05,.05)); return g

if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; vuota(); g = costruisci(); o, A = g.finisci(); print('SQUAME', g.nsquame); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/lucertola.blend')
    foto_viste(FUORI, 'lucertola', {'alto': (R_(-90), R_(89.9), 2.85, (-.85,0,.05)), 'corpo': (R_(-90), R_(70), 1.15, (0,0,.05)), 'testa': (R_(-72), R_(12), .36, (.36,0,.085)), 'fianco': (R_(-90), R_(5), 1.25, (-.05,0,.08)), 'trequarti': (R_(-42), R_(24), .85, (.15,0,.07)), 'mano': (R_(-60), R_(50), .36, (.25,-.18,.03))})
