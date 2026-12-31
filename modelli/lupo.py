"""Il lupo. Le misure vengono da foto vere: profilo in cammino sulla neve, fronte e tre quarti (Wikimedia Commons)."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
from mathutils import noise
# La neve della foto nasconde le zampe dal polso in giù: il terreno vero sta più in basso.
TERRA = 298
F = Foto(309, TERRA, 222)
R = lambda y: y if y < 182 else 182 + (y-182)*(TERRA-182)/88
K = F.k; X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
FUORI = sys.argv[sys.argv.index('--') + 1]
vuota(); pezzi = []

# ---- tronco e collo: x, dorso, ventre, mezza larghezza
# Il ventre sta apposta piu' in alto che nella foto (pelo d'inverno): petto profondo, vita rientrata, come nei cani al galoppo di Muybridge.
TRONCO = [(97,112,146,8,0),(101,102,156,14,0),(110,90,166,19,0),(124,80,167,21.5,0),(142,73,163,21.5,0),(162,69,157,19,0),(182,67.5,154,18,.02),(202,67.5,157,20,.06),(224,67,163,24,.08),(248,66.5,170,27.5,.1),(272,65.5,176,29,.1),(294,64.5,178,29,.06),(314,66.5,176,27.5,.02),(332,71,171,26,0),(350,73,166,27,.05),(366,71.5,163,29,.08),(380,69,159,28,.1),(394,71,148,21,.05)]
r = []
for x, t, b, w, q in infittisci(TRONCO, 5):
    m = (t + b) / 2; h = (b - t) / 2
    r.append(sezione(F.p(x, m), Z, Y, h*K, h*K, w*K, 2.1, q))
pezzi.append(tubo('tronco', r))

# ---- testa: lungo l'asse dalla nuca al naso
O, N = F.p(385, 98), F.p(470, 136)
AV = (N - O).normalized(); SU = AV.cross(Y).normalized(); SU = SU if SU.z > 0 else -SU
capo = lambda t, u, l=0.0: O + AV*(t*K) + SU*(u*K) + Y*(l*K)
TESTA = [(-14,31,42,26,0),(-2,37,46,31,.05),(12,40.5,47,33,.12),(25,38.5,44,32.5,.14),(35,34,34.5,28.5,.1),(43,29,26.5,23,.05),(49,24.5,19,20,0),(54,21,14.6,18,0),(60,18,13.6,16.4,0),(70,14,13.2,15,0),(80,10.5,13,14,0),(87,8,12.4,12,0),(92,4.5,9,7.8,0)]
LABBRO = -12.4
pezzi.append(tubo('testa', [sezione(capo(t,(u-d)/2), SU, Y, (u+d)/2*K, (u+d)/2*K, w*K, 2.2, q) for t,u,d,w,q in infittisci(TESTA, 5)]))

pal = lambda c, r, giro=0.0: palla(c, r, K, giro)
for q in (1, -1):
    # ---- muscoli: scapola, braccio, coscia; arcata sopra l'occhio e zigomo
    pezzi += [pal(F.p(312,108,19*q),(19,11.5,40),-.3), pal(F.p(326,150,20*q),(17,12,24),.35), pal(F.p(137,122,17*q),(32,12.5,40),.25), pal(F.p(142,156,19*q),(22,11,26),-.35),
              pal(F.p(152,128,20.5*q),(13,11,33),-.30), pal(F.p(126,150,18.5*q),(10,12.5,33),.10), pal(F.p(306,146,21*q),(11,12.5,25),.75), pal(F.p(333,132,19.5*q),(10,13.5,20),-.2), pal(F.p(131,197,17.5*q),(9.5,10,19),.35)]
    pezzi += [pal(capo(43,24.4,14.6*q),(8.5,5.5,4.2),.75), pal(capo(43,8.5,18.5*q),(9,6,4),.5)]
    # ---- zampe: x, y, mezzo spessore da davanti a dietro, di lato, distanza dal centro
    for st in ([(326,118,22,9,17),(324,142,25,12,19),(322,163,22,12.5,20),(320,182,15,10.5,20.5),(322,200,11.5,9.5,20),(324,218,9.4,8,19.5),(325,231,9,8.2,19.5),(327,244,7.8,7.6,19.5),(330,256,8.2,8.2,20),(332,264,7,7,20)],
               [(124,104,20,9,12),(130,130,31,14,14),(136,154,31,15,16),(140,176,24,13,17.5),(136,193,17,10.5,18),(125,209,13,9.5,18),(114,222,10,7.8,18),(107,232,9,7.2,18),(109,244,7.4,6.8,18),(112,256,7.8,7.6,18.5),(114,264,6.5,6.5,18.5)]):
        pezzi.append(tubo('zampa', [sezione(F.p(x, R(y), l*q), X, Y, a*K, a*K, b*K, 2.1) for x,y,a,b,l in infittisci(st, 4)]))
    # ---- piedi: il palmo e quattro dita
    for x, l in ((336, 20), (118, 18.5)):
        pezzi.append(pal(F.p(x-1, 291, l*q), (10, 8.5, 6.5)))
        for i, (dx, dl) in enumerate(((5,-6),(9.5,-2.2),(9.5,2.2),(5,6))): pezzi.append(pal(F.p(x+dx, 293, (l+dl)*q), (6.5, 3.1, 5)))

# ---- coda: folta in mezzo, sottile all'attacco
CODA = [(130,92,9),(118,97,11.5),(107,108,13),(98,124,14),(90,143,16),(82,163,17.5),(73,183,17),(63,201,14),(53,215,9),(45,224,3)]
c = infittisci(CODA, 4); r = []
for i, (x, y, a) in enumerate(c):
    d = c[min(i+1, len(c)-1)] - c[max(i-1, 0)]; d = Vector((d[0], 0, -d[1])).normalized()
    r.append(sezione(F.p(x, y), Y.cross(d), Y, a*K, a*K, a*K*0.92))
pezzi.append(tubo('coda', r))
corpo = unisci(pezzi, 0.0052, 13)
# ---- mandibola: un pezzo a parte, che ruota attorno al suo cardine
MAND = [(26,-7,-25,11),(38,-2,-26,15),(48,-2.8,-24.5,16.6),(56,-5.4,-22.5,15.8),(66,-8.4,-21,13.8),(76,-10,-20,12.4),(83,-10.6,-19.2,10.8),(88,-12,-17.5,6.5)]
mandibola = unisci([tubo('mandibola', [sezione(capo(t,(a+b)/2), SU, Y, (a-b)/2*K, (a-b)/2*K, w*K, 2.5) for t,a,b,w in infittisci(MAND, 5)])], 0.003, 5)
corpo.name = 'lupo'

# ---- orecchie: una conca, con lo spessore del pelo
def orecchio(q):
    base, cima = capo(7, 28, 20*q), capo(2, 60, 28.5*q)
    asse = (cima - base).normalized(); av = (AV*0.75 + Y*0.62*q); av = (av - asse*av.dot(asse)).normalized(); lato = asse.cross(av)
    ST = [(-.35,15,9),(-.12,15.5,8.5),(.1,15.5,7),(.3,15,6),(.5,13.3,4.8),(.7,10.4,3.4),(.87,6.4,2),(.96,3.2,1),(1,1.2,.5)]
    r = []
    for s, w, cc in infittisci(ST, 4):
        p = base + (cima - base)*s; es, inn = [], []
        for j in range(13):
            a = -1 + j/6; g = cc*(1 - a*a)
            es.append(p + lato*(a*w*K) - av*((g + 2.2)*K)); inn.append(p + lato*(a*w*0.9*K) - av*(g*K))
        r.append(es + inn[::-1])
    o = tubo('orecchio', r); liscio(o); return o
orecchie = [orecchio(q) for q in (1, -1)]

GOLA, NERO = (.20,.045,.045), (.014,.011,.011)
FULVO, GRIGIO, SCURO, CHIARO = (.30,.175,.085), (.215,.165,.115), (.02,.017,.016), (.66,.56,.43)
def pelo(p, n):
    x, y, z = p.x/K+222, abs(p.y)/K, TERRA-p.z/K   # di nuovo nei pixel della foto
    d = p - O; t, u = d.dot(AV)/K, d.dot(SU)/K
    f = noise.noise(Vector((p.x*16, p.y*45, p.z*45)))*.6 + noise.noise(Vector((p.x*45, p.y*120, p.z*110)))*.5
    # tronco: sella scura, fianchi fulvi, ventre chiaro, una mezzaluna chiara dietro la spalla
    c = mix(GRIGIO, FULVO, ss(120, 185, z + f*24)*.75)
    c = mix(c, SCURO, ss(128, 76, z + f*30)*(.72 + .5*f))
    c = mix(c, CHIARO, max(ss(168, 190, z + f*10)*.6, ss(352, 372, x)*ss(125, 160, z + f*10)*.6))
    luna = abs(math.hypot((x-326)*.9, (z-128)*.55) - 34)
    c = mix(c, CHIARO, ss(12, 0, luna + f*9)*ss(314, 298, x)*ss(150, 110, z)*.1)
    c = mix(c, SCURO, ss(7, 0, abs(x-(312+.25*(z-100))) + f*7)*ss(70, 90, z)*ss(142, 118, z)*.14)
    # solchi fra i muscoli, appena piu' scuri; il colmo prende luce
    def solco(pts, l): return max(ss(l, l*.2, abs(x - (a[0]+(b[0]-a[0])*w)) + f*2.5)*math.sin(math.pi*min(1, max(0, (z-pts[0][1])/(pts[-1][1]-pts[0][1]))))**.5 if a[1] <= z <= b[1] else 0 for a, b in zip(pts, pts[1:]) for w in [(z-a[1])/(b[1]-a[1])])
    c = mix(c, SCURO, max(solco([(150,84),(171,118),(172,150),(160,178)], 6), solco([(296,84),(290,112),(297,142),(300,172)], 6), solco([(330,112),(338,134),(336,166)], 4.5)*.8, solco([(128,112),(136,140),(133,182)], 4)*.6)*.55)
    c = mix(c, CHIARO, max(ss(17, 3, math.hypot((x-150)*1.1, (z-130)*.55)), ss(16, 3, math.hypot((x-313)*1.1, (z-128)*.6)))*.13)
    # zampe
    g = ss(172, 200, z + f*8)*(0 if x < 104 and abs(x - 106 + (z-106)*.47) < 24 else 1)
    c2 = mix(FULVO, CHIARO, max(ss(205, 285, z)*.6, ss(19, 13, y)*.6))
    if x > 260: c2 = mix(c2, SCURO, ss(3.2, .8, abs(x-333))*ss(205, 220, z)*ss(268, 252, z)*.6)
    c = mix(c, c2, g)
    # coda
    if x < 104 and z < 236 and abs(x - 106 + (z-106)*.47) < 24: c = mix(c, SCURO, max(ss(206, 214, z), ss(8, -6, (x-100)*.9 + (z-112)*.42 + f*10)*.15))
    # testa, sfumata nel collo
    e = mix(GRIGIO, SCURO, .3 + .45*f)
    e = mix(e, FULVO, max(ss(40, 58, t)*ss(-4, 5, u)*(.55 + .5*f), ss(24, 34, t)*ss(30, 22, u)*ss(0, 8, u)*.45))
    guancia = ss(1, -9, u + f*5 - max(0, t-52)*.17)*ss(16, 28, t)
    e = mix(e, CHIARO, max(guancia, ss(5.5, 1, math.hypot(t-40, (u-25)*1.4))*.4))
    e = mix(e, SCURO, ss(5, 1, abs(u - (6 + (t-46)*-.35)) + f*2)*ss(10, 26, t)*ss(45, 38, t)*.45)
    # la maschera: righe scure agli angoli dell'occhio, chiaro sotto e sopra, canna del naso piu' scura al centro
    def riga(a, b, l):
        w = max(0, min(1, ((t-a[0])*(b[0]-a[0]) + (u-a[1])*(b[1]-a[1]))/((b[0]-a[0])**2 + (b[1]-a[1])**2))); return ss(l, l*.35, math.hypot(t-a[0]-w*(b[0]-a[0]), u-a[1]-w*(b[1]-a[1])) + f*.8)*(1-.55*w)
    if y > 5:
        e = mix(e, CHIARO, max(ss(7, 2, math.hypot((t-47)*.6, u-7.5) + f*2)*.55, ss(4.6, 1.5, math.hypot(t-44, (u-25.5)*1.3) + f)*.5))
        e = mix(e, NERO, max(riga((52,13.6), (61,7), 2.6), riga((43,19), (31,16), 2.8))*.88)
    e = mix(e, SCURO, ss(6, 1.5, y + f*2)*ss(28, 44, t)*ss(84, 66, t)*ss(4, 9, u)*.42)
    # labbra nere, palato e fondo della bocca
    e = mix(e, NERO, ss(LABBRO+2.2, LABBRO+.9, u)*ss(LABBRO-3.6, LABBRO-2.4, u)*ss(45, 51, t))
    if t > 46 and u < LABBRO + 3 and y < 17: e = mix(e, GOLA, max(ss(-.5, -.85, n.dot(SU))*ss(LABBRO-2.5, LABBRO+.5, u)*ss(0, 3, (17-ss(50,92,t)*9) - y), ss(.45, .8, n.dot(AV))*ss(56, 52, t)))
    return mix(c, e, ss(-6, 14, t + f*8 + ss(0, -40, u)*-6))
colora(corpo, pelo)
for o in orecchie: colora(o, lambda p, n: mix((.30,.18,.09), (.62,.49,.36), ss(.1, .6, n.dot(AV))))
def pelo_mandibola(p, n):
    d = p - O; t, u = d.dot(AV)/K, d.dot(SU)/K
    return mix(mix(CHIARO, NERO, ss(-14, -12.6, u)), GOLA, ss(.5, .85, n.dot(SU))*ss(2, 4, (16-ss(50,90,t)*9) - abs(p.y)/K + 2))
colora(mandibola, pelo_mandibola)
m = pelame()
for o in [corpo, mandibola] + orecchie: o.data.materials.clear(); o.data.materials.append(m)

# ---- occhi e naso
def sfera(c, r, col, ruvido, nome):
    o = pal(c, r); liscio(o); o.data.materials.append(materia(nome, ruvido, col)); return o
# Mandorla inclinata, orlo nero spesso che continua verso il naso, iride chiara orlata di scuro (foto: lupo europeo di fronte e di profilo).
OCCHIO = (48, 16.2, 13.6)
def contorno(p, verso, fi, x):
    nero = 11 + 9*ss(.55, 1, abs(x)) if verso > 0 else 8 + 9*ss(.5, 1, abs(x))
    return mix(NERO, mix(SCURO, FULVO, .55) if verso > 0 else mix(FULVO, CHIARO, .35), ss(nero, nero+14, fi))
import base
for q in (1, -1): base.occhio(q, capo(OCCHIO[0], OCCHIO[1], OCCHIO[2]*q), AV*.85 + Y*(.52*q) + SU*.08, 5.6, AV, SU, K, m, ((.80,.53,.10), (.10,.045,.012), (.10,.07,.055)), contorno, apre=(25, 19), inclina=27)
# ---- naso: tartufo largo in alto, con le narici
sfera(capo(90.2, 4.4), (4.2, 6.6, 3.6), NERO, .38, 'naso'); sfera(capo(90.6, 1), (3.6, 4.2, 4.4), NERO, .38, 'naso')
for q in (1, -1): sfera(capo(93, 2.6, 3.4*q), (1.7, 1.7, 1.3), (.001,.001,.001), .9, 'narice')
# ---- denti e lingua
AVORIO = materia('dente', .35, (.80,.74,.60)); sotto, sopra = [], []
def dente(lista, t, u, l, lungo, r, indietro=0):
    o = cono(capo(t, u, l), capo(t-indietro, u+lungo, l*.96), r*K); o.data.materials.append(AVORIO); lista.append(o)
for q in (1, -1):
    dente(sopra, 82.5, -9.5, 7.4*q, -6.6, 1.9, 1); dente(sotto, 84, -12.5, 6.4*q, 9, 1.8, 1)
    for i, t in enumerate((74, 69, 64, 58.5, 53)): dente(sopra, t, -10, (10.6+.55*i)*q, -(3.2+.8*(i==3)), 1.9); dente(sotto, t-2, (-11.4,-10.6,-9.4,-7.8,-6)[i], (9.4+.7*i)*q, 3.4+1.2*(i>2), 1.9)
    for i in range(3): dente(sopra, 88.5-i*.9, -9.5, (1.3+2.3*i)*q, -3, 1.1); dente(sotto, 87-i*.8, -12, (1+1.8*i)*q, 2.6, .9)
LING = [(40,-3,5,1.5),(50,-2.8,7.2,2),(62,-6.2,7.4,1.9),(74,-9.2,6.6,1.5),(81,-9.8,4.6,1),(84,-10.2,1.5,.5)]
lingua = tubo('lingua', [sezione(capo(t,u), SU, Y, h*K, h*K, w*K, 2.3) for t,u,w,h in infittisci(LING, 5)]); liscio(lingua); lingua.data.materials.append(materia('lingua', .4, (.50,.13,.13)))
from mathutils import Matrix
CARDINE = capo(34, -8)
CHIUSA = -5.5
def bocca(gradi):
    """Apre la bocca: mandibola, denti di sotto e lingua ruotano insieme."""
    M = Matrix.Translation(CARDINE) @ Matrix.Rotation(math.radians(gradi), 4, 'Y') @ Matrix.Translation(-CARDINE)
    for o in [mandibola, lingua] + sotto: o.matrix_world = M
    bpy.context.view_layer.update()

# ---- ciocche: il pelo come pennellate, stese nel verso in cui cresce
def verso(p, n):
    x, y, z = p.x/K+222, abs(p.y)/K, TERRA-p.z/K; d = p - O; t, u = d.dot(AV)/K, d.dot(SU)/K
    if t > 58 and x > 380: return None if t > 87 or u < -7.5 else (3.6 - 1.2*ss(60, 85, t), -AV + SU*.05, .035, .13)     # muso: pelo raso
    if x > 385 and t > 6:   # faccia: corto, verso la nuca; sulle guance si allunga
        if t > 44 and u < -6: return None
        k_ = math.hypot(t-OCCHIO[0], u-OCCHIO[1])
        if k_ < 14 and abs(p.y)/K > 7: return None if k_ < 6 else (3.4 + .3*(k_-6), (p - capo(OCCHIO[0]+3, OCCHIO[1]-1, OCCHIO[2]*(1 if p.y > 0 else -1))) - AV*.004, .07, .13)     # attorno all'occhio, a raggiera
        g = ss(4, -14, u)*ss(44, 22, t); return 4.5 + 13*g, -AV - SU*(.25+.5*g), .10 + .2*g, .16
    if x > 338 and z < 178: return 11 + 8*ss(95, 150, z), Vector((-1, 0, -.75 - ss(110, 160, z))), .24, .17
    if z < 240 and abs(x - 106 + (z-106)*.47) < 26 and x < 122:   # dalla groppa alla coda il pelo gira a poco a poco
        g = ss(122, 98, x); return 11 + 4*g, Vector((-1 + .55*g, 0, -.35 - .6*g)), .16 + .12*g, .18
    if z > 196: return None if z > 278 else (6 if z > 225 else 8, Vector((-.2, 0, -1)), .05, .13)
    return 11 - 2*ss(90, 150, z), Vector((-1, 0, -.22 - .6*ss(80, 180, z))), .15 + .12*ss(175, 190, z), .2
ciocche(corpo, 29000, verso, m, K)
for q, o in zip((1, -1), orecchie):
    base, cima = capo(7, 28, 20*q), capo(2, 60, 28.5*q); su = (cima-base).normalized(); av = AV*.75 + Y*.62*q
    def conca(p, n):
        h = (p-base).dot(su)/(33*K)
        if n.dot(av) < 0: return 5, su, .1, .15
        return (11 - 7*h, su + av*.2, .2, .14) if h < .55 else (4, su, .06, .1)
    ciocche(o, 900, conca, m, K)

bpy.context.view_layer.update()
# ---- confronto con la foto: dorso, ventre, testa
FOTO = {120:(86,0),132:(75,0),144:(69,0),156:(66,0),180:(64,178),204:(66,0),222:(64,192),240:(66,193),258:(65,190),276:(66,187),294:(68,0),312:(68,0),330:(71,0),342:(73,0),354:(74,163),366:(71,164),378:(0,160),390:(0,153),402:(0,148),414:(0,138),426:(74,140),438:(85,145),444:(93,147),456:(114,147),462:(124,143)}
bocca(CHIUSA)
P = np.array([(q.x/K+222, TERRA-q.z/K) for o in (corpo, mandibola) for q in (o.matrix_world @ v.co for v in o.data.vertices)]); err = []
for x, (a, b) in FOTO.items():
    q = P[abs(P[:,0]-x) < 2.2][:,1]
    if a: err.append((x, 'su', round(q.min()-a, 1)))
    if b: err.append((x, 'giu', round(q.max()-b, 1)))
print('SCARTO medio px, dorso', round(np.mean([abs(e[2]) for e in err if e[1] == 'su']), 2), 'ventre e gola', round(np.mean([abs(e[2]) for e in err if e[1] == 'giu']), 2), 'su 232 al garrese;', [e for e in err if abs(e[2]) > 3])
print('VERTICI', len(corpo.data.vertices))
luci(); C = (0.05, 0, .41); H = tuple(capo(40, 0))
viste(FUORI, 'lupo', C, 1.75, {'lato':(-math.pi/2,0,.93,None),'trequarti':(-.85,.28,.95,None),'fronte':(0,.03,.62,None),'dietro':(-2.45,.3,.95,None),'testa':(-math.pi/2,0,.28,H),'muso':(-.62,.12,.28,H),'occhio':(-.75,.1,.11,tuple(capo(48,16,14))),'sguardo':(0,-.32,.26,H),'morso':(-math.pi/2,0,.28,H,lambda: bocca(34)),'ringhio':(-.62,.02,.28,H,lambda: bocca(34)),'fauci':(-.1,-.05,.25,H,lambda: bocca(34))})
bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/lupo.blend')
