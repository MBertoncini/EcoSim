"""L'orso bruno. Misure da foto vere di Wikimedia Commons con i piedi in vista: profilo su una strada (2020 New Bears Monitored), adulto sulla ghiaia (Brown Bear 20139681559), davanti (200 series bears 2022), in piedi (Standing Alaskan Coastal Brown bear).
Gobba a 232 pixel da terra, come il garrese del lupo; la scala e' quella vera, un metro. Cammina sul piede intero: il tallone tocca terra."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corpo import *
TERRA, CX = 298, 222
F = Foto(232, TERRA, CX); K = F.k; FUORI = sys.argv[sys.argv.index('--') + 1]
vuota(); pezzi = []
pal = lambda c, r, giro=0.0: palla(c, r, K, giro)

# ---- tronco: la gobba sulle spalle, una sella, la groppa tonda e piu' bassa; grasso sul ventre
TRONCO = [(110,138,164,14,.05),(116,121,178,27,.06),(127,105,186,36,.06),(147,89,188,42,.06),(173,79.5,188,43,.08),(204,80,192.5,43.5,.1),(236,84,198,44.5,.12),(262,84,200.5,45,.1),(282,75.5,199,44,.06),(299,70,195,42,.02),(317,72,189,39,-.04),(337,76,179,37,-.04),(356,75,166,35.5,0),(374,74,155,34.5,0),(394,77,147,33,0)]
pezzi.append(tronco(F, TRONCO))
capo = Capo(F, (387, 106), (475, 150), 1.09); AV, SU, O = capo.AV, capo.SU, capo.O
TESTA = [(-16,33,38,34,0),(-2,39,42,40,.0),(12,42.5,43,44,.04),(26,41.5,41,44,.06),(37,37,36.5,39.5,.06),(45,30.5,30,33,.05),(52,24.5,25.5,26.5,0),(59,20.3,22.5,22.3,0),(67,18,20.8,19.6,0),(75,16.6,19.6,18.2,0),(82,15.2,18,17.2,0),(88,12,15,14.6,0),(92.5,6.5,10,9.6,0)]
pezzi.append(capo.cranio(TESTA)); LABBRO = -14.5
pezzi.append(pal(F.p(301,92), (30,20,25), .1))          # la gobba: una sola, di muscolo, fra le scapole
for q in (1, -1):
    # ---- spalle e cosce enormi
    pezzi += [pal(F.p(305,122,24*q),(24,18,41),-.25), pal(F.p(322,150,27*q),(23,17,34),.3), pal(F.p(144,140,24*q),(37,21,44),.2), pal(F.p(152,172,26*q),(28,18,30),-.35), pal(F.p(303,178,28*q),(16,13,27),.5)]
    pezzi += [pal(capo(43,28,20*q),(11,8,6.5),.6), pal(capo(30,-4,33*q),(15,11,12),.4)]
    pezzi.append(zampa(F, [(316,112,31,19,24),(321,140,33,22,26.5),(318,165,31,21.5,27.5),(312,188,27.5,19.8,28),(310,208,23.5,17.5,28),(312,228,20,16,28),(315,246,16.8,14.6,27.5),(319,262,15.8,14.5,27.5),(323,278,15.6,15,27.5),(326,290,15,14.5,27.5)], q))
    pezzi.append(zampa(F, [(133,120,28,19,20),(141,146,39,25.5,23),(147,170,40,25.5,25),(146,192,34.5,23,26),(138,212,27.5,19.5,27),(128,232,21.5,17,27.5),(121,250,17.6,15.2,27.5),(119,268,15.6,14.5,27.5),(122,285,15,14.5,27.5)], q))
    # ---- mani e piedi: palmo largo; il piede dietro poggia dal tallone alle dita, come il nostro
    pezzi += [pal(F.p(334,287.5,27.5*q),(18,15,10)), pal(F.p(128,288,27*q),(17,12.5,9.5)), pal(F.p(147,288.5,28*q),(20,15,9))]
    for x, l in ((348, 28), (164, 28)):
        for i in range(5): dl = (i-2)*5.9; pezzi.append(pal(F.p(x - .11*dl*dl*.35, 291, (l+dl)*q),(8.5,4.0,6)))
CODA = [(126,126,7),(121,132,7),(117,138,7),(113,145,6.5),(110,152,5),(108,158,2.5)]
pezzi.append(coda(F, CODA))
corpo = unisci(pezzi, 2.5*K, 11); corpo.name = 'orso'
mandibola = capo.mandibola([(24,-10,-33,15),(36,-5,-32.5,21),(46,-6,-29,21),(54,-9,-27,19),(63,-12,-26,17.2),(72,-13.4,-25,15.8),(80,-14,-24,14),(86,-15.5,-21.5,8.5)])
# ---- orecchie: piccole, tonde, larghe
ST = [(-.5,14,8),(-.12,16,8),(.12,17,7.6),(.35,17.4,7),(.55,16.6,6),(.73,14.6,4.8),(.88,11,3.2),(.96,7,1.9),(1,3.6,.9)]
OB, OC = (9, 31, 34), (5, 47.5, 41.5)
orecchie = [capo.orecchio(OB, OC, q, ST, (.72, .55), 3.2) for q in (1, -1)]

BRUNO, SCURO, ORO, ROSSICCIO, MUSO = (.108,.055,.026), (.024,.015,.011), (.30,.180,.085), (.155,.068,.026), (.235,.140,.078)
def dove(p): return p.x/K+CX, abs(p.y)/K, TERRA-p.z/K, *capo.tu(p)
def pelo(p, n):
    x, y, z, t, u = dove(p); f = rumore(p, .45)
    # punte dorate su schiena e fianchi, piu' scuro in basso, zampe quasi nere; una banda piu' scura dietro la spalla
    c = mix(BRUNO, ORO, ss(176, 80, z + f*60)*.40); c = mix(c, ROSSICCIO, ss(120, 180, z + f*30)*.45)
    c = mix(c, SCURO, max(ss(140, 262, z + f*30)*.90, ss(16, 3, abs(x-(270+.22*(z-80))) + f*12)*ss(74, 100, z)*ss(190, 150, z)*.42, ss(26, 6, math.hypot(x-292, (z-72)*1.2) + f*12)*.40))
    c = mix(c, SCURO, max(solco(x, z, f, [(279,92),(271,128),(279,166),(287,196)], 11)*.45, solco(x, z, f, [(168,90),(189,124),(190,160),(180,192)], 11), solco(x, z, f, [(331,108),(344,140),(338,178)], 8)*.8)*.30)
    c = mix(c, ORO, max(ss(30, 6, math.hypot((x-311)*1.1, (z-128)*.6)), ss(34, 6, math.hypot((x-146)*1.0, (z-136)*.7)))*.16)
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
    for x, l, lu in ((348, 28, 15), (164, 28, 9)):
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
    if t > 54 and x > 396 and u > -40: return None if t > 86 or u < -11 else (3.6 - 1*ss(58, 82, t), -AV + SU*.05, .035, .12)
    if x > 380 and t > 4 and u > -52:
        if t > 46 and u < -9: return None
        k_ = math.hypot(t-OCCHIO[0], u-OCCHIO[1])
        if k_ < 13 and y > 9: return None if k_ < 5.5 else (3.6 + .35*(k_-5.5), (p - capo(OCCHIO[0]+3, OCCHIO[1]-1, OCCHIO[2]*(1 if p.y > 0 else -1))) - AV*.004, .06, .12)
        g = ss(20, -14, u)*ss(50, 20, t); return 5 + 8*g, -AV - SU*(.15+.6*g) + Y*(.3*g*(1 if p.y > 0 else -1)), .12 + .16*g, .20
    if x > 342 and z < 190: return 11 + 2*ss(100, 170, z), Vector((-.9, 0, -.75 - ss(110, 165, z))), .17, .2
    if z > 196: return None if z > 281 else (9 - 3.5*ss(215, 270, z), Vector((-.3, 0, -1)), .09, .16)
    ventre = ss(168, 184, z); return 11.5 - 3*ventre, Vector((-1, 0, -.25 - .9*ss(84, 180, z)*(1-.7*ventre))), .13 - .06*ventre, .2
ciocche(corpo, 42000, verso, m, K)
for q, (o, b, c, av) in zip((1, -1), orecchie):
    su = (c-b).normalized(); L = (c-b).length
    ciocche(o, 1100, lambda p, n: (6, su, .16, .18) if n.dot(av) < 0 else (7 - 3*(p-b).dot(su)/L, su + av*.2, .2, .16), m, K)

bpy.context.view_layer.update()
capo.bocca((32, -11), [mandibola, lingua] + D.sotto, -7.5)
print('VERTICI', len(corpo.data.vertices))
luci(); C = (.09, 0, .54); H = tuple(capo(36, 2)); G = -math.pi/2
viste(FUORI, 'orso', C, 2.35, {'lato':(G,0,.9,None),'trequarti':(-.85,.22,.9,None),'fronte':(0,.03,.6,None),'dietro':(-2.45,.3,.92,None),'testa':(G,0,.34,H),'muso':(-.62,.1,.36,H)})
bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/orso.blend')
