"""L'orso bruno. Misure da foto vere di Wikimedia Commons: profilo (2 Brown Bear), muso (Kamtschatkabaer), galoppo (Brown bear running), in cammino nella torbiera (Bear and Wolf meet at the swamp).
Gobba a 232 pixel da terra, come il garrese del lupo; la scala e' quella vera, un metro. Cammina sul piede intero: il tallone tocca terra."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corpo import *
TERRA, CX = 298, 222
F = Foto(232, TERRA, CX); K = F.k; FUORI = sys.argv[sys.argv.index('--') + 1]
vuota(); pezzi = []
pal = lambda c, r, giro=0.0: palla(c, r, K, giro)

# ---- tronco: la gobba sulle spalle, una sella, la groppa tonda e piu' bassa; grasso sul ventre
TRONCO = [(70,126,186,12,.05),(77,111,202,25,.08),(90,99,212,36,.1),(107,89,216,43,.1),(130,81,210,48,.1),(157,75.5,212,51,.12),(186,73,217,54,.14),(221,74.5,223,56,.15),(250,76.5,224,55,.13),(268,73,220,52,.1),(289,66.5,214,48,.06),(312,68,210,45,.04),(335,74,202,42,0),(352,78,192,40,0),(366,81,182,38,0),(378,84,172,36,0)]
pezzi.append(tronco(F, TRONCO))
capo = Capo(F, (376, 112), (456, 157)); AV, SU, O = capo.AV, capo.SU, capo.O
TESTA = [(-16,34,46,37,0),(-2,40,52,44,.05),(12,43,53,48,.1),(26,42,49,47,.1),(37,37,41,41.5,.08),(45,30.5,32,34,.05),(52,24.5,26,27,0),(59,20.3,22.5,22.3,0),(67,18,20.8,19.6,0),(75,16.6,19.6,18.2,0),(82,15.2,18,17.2,0),(88,12,15,14.6,0),(92.5,6.5,10,9.6,0)]
pezzi.append(capo.cranio(TESTA)); LABBRO = -14.5
for q in (1, -1):
    # ---- spalle e cosce enormi
    pezzi += [pal(F.p(304,112,30*q),(27,17,48),-.25), pal(F.p(318,156,32*q),(24,17,34),.3), pal(F.p(118,142,29*q),(38,23,46),.2), pal(F.p(128,178,31*q),(30,19,32),-.35), pal(F.p(300,182,33*q),(17,14,28),.5)]
    pezzi += [pal(capo(43,28,20*q),(11,8,6.5),.6), pal(capo(30,-4,33*q),(15,11,12),.4)]
    pezzi.append(zampa(F, [(314,118,34,20,27),(313,154,36,22,31),(310,188,30,21,32.5),(311,216,23.5,18.5,32),(315,242,19.5,16.8,31),(319,262,17.6,16,31),(321,278,17,16,31),(323,290,16,15,31)], q))
    pezzi.append(zampa(F, [(106,116,28,20,22),(111,148,44,28,26),(119,180,43,28,28.5),(117,206,36,25,30),(108,228,28,21,30),(99,250,21.5,18,30),(94,270,16.5,15.5,30),(97,287,15,14.5,30)], q))
    # ---- mani e piedi: palmo largo; il piede dietro poggia dal tallone alle dita, come il nostro
    pezzi += [pal(F.p(331,289,31*q),(18,15,8.5)), pal(F.p(104,289,30*q),(17,12.5,8.5)), pal(F.p(122,289.5,31*q),(19,15,8))]
    for x, l in ((345, 31), (139, 31)):
        for i in range(5): dl = (i-2)*5.9; pezzi.append(pal(F.p(x - .11*dl*dl*.35, 291, (l+dl)*q),(8.5,4.0,6)))
CODA = [(88,116,9),(82,122,9.5),(77,129,9.5),(73,136,8.5),(70,143,6.5),(68,150,2.5)]
pezzi.append(coda(F, CODA))
corpo = unisci(pezzi, 2.5*K, 11); corpo.name = 'orso'
mandibola = capo.mandibola([(24,-10,-33,15),(36,-5,-32.5,21),(46,-6,-29,21),(54,-9,-27,19),(63,-12,-26,17.2),(72,-13.4,-25,15.8),(80,-14,-24,14),(86,-15.5,-21.5,8.5)])
# ---- orecchie: piccole, tonde, larghe
ST = [(-.5,14,8),(-.12,16,8),(.12,17,7.6),(.35,17.4,7),(.55,16.6,6),(.73,14.6,4.8),(.88,11,3.2),(.96,7,1.9),(1,3.6,.9)]
OB, OC = (9, 31, 34), (4, 49.5, 43)
orecchie = [capo.orecchio(OB, OC, q, ST, (.72, .55), 3.2) for q in (1, -1)]

BRUNO, SCURO, ORO, ROSSICCIO, MUSO = (.108,.055,.026), (.024,.015,.011), (.30,.180,.085), (.155,.068,.026), (.235,.140,.078)
def dove(p): return p.x/K+CX, abs(p.y)/K, TERRA-p.z/K, *capo.tu(p)
def pelo(p, n):
    x, y, z, t, u = dove(p); f = rumore(p, .45)
    # punte dorate su schiena e fianchi, piu' scuro in basso, zampe quasi nere; una banda piu' scura dietro la spalla
    c = mix(BRUNO, ORO, ss(176, 80, z + f*60)*.40); c = mix(c, ROSSICCIO, ss(120, 180, z + f*30)*.45)
    c = mix(c, SCURO, max(ss(140, 262, z + f*30)*.90, ss(16, 3, abs(x-(262+.22*(z-80))) + f*12)*ss(74, 100, z)*ss(190, 150, z)*.42, ss(26, 6, math.hypot(x-292, (z-72)*1.2) + f*12)*.40))
    # testa: guance e fronte piu' chiare, muso color cuoio, un'ombra scura attorno agli occhi e fra gli occhi e il naso
    e = mix(BRUNO, ORO, .34 + .4*f); e = mix(e, ROSSICCIO, ss(8, -18, u)*.55)
    e = mix(e, MUSO, ss(50, 62, t + f*4)*.8)
    if y > 6: e = mix(e, SCURO, ss(15, 3, math.hypot((t-49)*.75, u-17.5) + f*4)*.72)
    e = mix(e, NERO, ss(LABBRO+3, LABBRO+1.2, u)*ss(LABBRO-5, LABBRO-3.4, u)*ss(44, 52, t))
    if t > 53 and u < LABBRO+3.4 and y < 21: e = mix(e, GOLA, max(ss(-.5, -.85, n.dot(SU))*ss(LABBRO-3.4, LABBRO+.6, u)*ss(0, 3.4, (21-ss(50,92,t)*8) - y), ss(.45, .8, n.dot(AV))*ss(57, 52, t)))
    return mix(c, e, ss(-10, 14, t + f*8)*ss(-74, -50, u))
colora(corpo, pelo)
for o, b, c, av in orecchie: colora(o, lambda p, n: mix(mix(BRUNO, SCURO, .45), (.24,.15,.085), ss(.1, .6, n.dot(av))))
def pelo_mandibola(p, n):
    t, u = capo.tu(p); return mix(mix(mix(MUSO, BRUNO, .4), NERO, ss(-18.6, -16.4, u)), GOLA, ss(.5, .85, n.dot(SU))*ss(2, 4, (19-ss(50,90,t)*8) - abs(p.y)/K + 2))
colora(mandibola, pelo_mandibola)
m = pelame()
for o in [corpo, mandibola] + [q[0] for q in orecchie]: o.data.materials.clear(); o.data.materials.append(m)

# ---- occhi piccoli, vicini, castani; naso grande e bagnato; unghie lunghe e chiare
OCCHIO = (50.5, 18.6, 18.4)
def contorno(p, verso, fi, x):
    nero = 16 + 12*ss(.5, 1, abs(x)); return mix(NERO, mix(SCURO, BRUNO, .4 if verso > 0 else .55), ss(nero, nero+16, fi))
for q in (1, -1): base.occhio(q, capo(OCCHIO[0], OCCHIO[1], OCCHIO[2]*q), AV*.86 + Y*(.50*q) + SU*.06, 5.0, AV, SU, K, m, ((.30,.105,.025), (.05,.018,.008), (.10,.07,.055)), contorno, apre=(30, 22), inclina=14, pupilla=19)
capo.sfera(capo(90, 7.2), (4.6, 10.6, 6.4), (.020,.018,.019), .3, 'naso'); capo.sfera(capo(91, 1), (3.8, 7.2, 7), (.020,.018,.019), .3, 'naso')
for q in (1, -1): capo.sfera(capo(93.4, 4.4, 5.2*q), (2.4, 2.8, 2.3), (.001,.001,.001), .9, 'narice')
OSSO = materia('unghia', .45, (.17,.125,.085))
for q in (1, -1):
    for x, l, lu in ((345, 31, 15), (139, 31, 9)):
        for i in range(5):
            dl = (i-2)*5.9; x_ = x - .11*dl*dl*.35; a = F.p(x_+5, 289.6, (l+dl)*q); b_ = F.p(x_+7+lu, 296.4, (l+dl*1.06)*q); o = cono(a, b_, 1.9*K); o.data.materials.append(OSSO); o.name = f"unghia_{'a' if x > 222 else 'p'}.{'s' if q > 0 else 'd'}"
D = Denti(capo)
for q in (1, -1):
    D(0, 81.5, -11, 10.4*q, -7, 2.4, 1.5); D(1, 83, -15.5, 8.6*q, 8.5, 2.4, 1)
    for i, t in enumerate((72, 66, 60, 54, 49)): D(0, t, -11.5, (13.2+.8*i)*q, -(3.4+.7*(i>1)), 2.7); D(1, t-2, (-14.6,-13.6,-12,-10,-8.4)[i], (11.6+.8*i)*q, 3.6+.8*(i>1), 2.7)
    for i in range(3): D(0, 88-i*.9, -11.5, (1.6+2.8*i)*q, -3.4, 1.4); D(1, 86-i*.8, -16, (1.2+2.3*i)*q, 3, 1.2)
lingua = tubo('lingua', [sezione(capo(t,u), SU, Y, h*K, h*K, w*K, 2.3) for t,u,w,h in infittisci([(38,-7,7,2),(48,-7.6,9.4,2.6),(60,-11,9.6,2.5),(72,-13,8.8,2),(80,-13.6,6.2,1.4),(83,-14.2,2,.7)], 5)]); liscio(lingua); lingua.data.materials.append(materia('lingua', .4, (.42,.12,.13)))

# ---- ciocche: lunghe e disordinate, piu' lunghe su gobba, gola e ventre
def verso(p, n):
    x, y, z, t, u = dove(p)
    if t > 54 and x > 385 and u > -40: return None if t > 86 or u < -11 else (3.6 - 1*ss(58, 82, t), -AV + SU*.05, .035, .12)
    if x > 372 and t > 4 and u > -52:
        if t > 46 and u < -9: return None
        k_ = math.hypot(t-OCCHIO[0], u-OCCHIO[1])
        if k_ < 13 and y > 9: return None if k_ < 5.5 else (3.6 + .35*(k_-5.5), (p - capo(OCCHIO[0]+3, OCCHIO[1]-1, OCCHIO[2]*(1 if p.y > 0 else -1))) - AV*.004, .06, .12)
        g = ss(20, -14, u)*ss(50, 20, t); return 5 + 13*g, -AV - SU*(.15+.6*g) + Y*(.3*g*(1 if p.y > 0 else -1)), .12 + .16*g, .20
    if x > 330 and z < 206: return 17 + 7*ss(100, 170, z), Vector((-.9, 0, -.75 - ss(110, 165, z))), .24, .22
    if z > 214: return None if z > 283 else (13 - 6*ss(222, 270, z), Vector((-.3, 0, -1)), .12, .18)
    gobba = ss(34, 8, abs(x-298))*ss(110, 78, z); return 15 + 3*gobba - 1.5*ss(190, 214, z), Vector((-1, 0, -.25 - .9*ss(84, 180, z))), .17 - .04*ss(190, 214, z) - .06*gobba, .25
ciocche(corpo, 34000, verso, m, K)
for q, (o, b, c, av) in zip((1, -1), orecchie):
    su = (c-b).normalized(); L = (c-b).length
    ciocche(o, 1100, lambda p, n: (6, su, .16, .18) if n.dot(av) < 0 else (7 - 3*(p-b).dot(su)/L, su + av*.2, .2, .16), m, K)

bpy.context.view_layer.update()
capo.bocca((32, -11), [mandibola, lingua] + D.sotto, -7.5)
confronta([corpo], F, TERRA, CX, {107:(89.5,0),129:(82,0),157:(74.5,213),186:(72,218),221:(74.5,222),250:(77,0),271:(72,0),289:(66.5,0),314:(68,0)}, 'orso')
print('VERTICI', len(corpo.data.vertices))
luci(); C = (.05, 0, .54); H = tuple(capo(36, 2)); G = -math.pi/2
viste(FUORI, 'orso', C, 2.35, {'lato':(G,0,.9,None),'trequarti':(-.85,.22,.9,None),'fronte':(0,.03,.6,None),'dietro':(-2.45,.3,.92,None),'testa':(G,0,.34,H),'muso':(-.62,.1,.36,H)})
bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/orso.blend')
