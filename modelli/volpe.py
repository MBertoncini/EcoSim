"""La volpe rossa. Misure da foto vere di Wikimedia Commons con i piedi in vista: profilo al passo (Ezo red fox, July 2020), ferma sulla neve (Лисиця), davanti (Tatshenshini-Alsek Park 1199).
Lo spazio e' lo stesso del lupo (garrese a 232 pixel da terra), cosi' il movimento si puo' riusare; cambia la scala, che e' quella vera: 40 cm."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from corpo import *
TERRA, CX = 298, 222
F = Foto(580, TERRA, CX); K = F.k; FUORI = sys.argv[sys.argv.index('--') + 1]
vuota(); pezzi = []
pal = lambda c, r, giro=0.0: palla(c, r, K, giro)

# ---- tronco: x, dorso, ventre, mezza larghezza. Schiena appena arcuata, petto stretto e profondo, vita su.
TRONCO = [(113,108,130,7,0),(117,98,138,11,0),(126,88,143,15,0),(140,78,143,17,0),(158,71,143.5,16,0),(178,67.5,146,15.5,0),(198,67,150.5,16.5,.02),(220,68.5,156,18.5,.05),(244,70.5,161,20.5,.08),(268,71.5,166,21.5,.08),(290,70.5,167.5,21.5,.05),(310,69,164,21,0),(328,67,157,20.5,0),(344,64,147,20.5,0),(358,59.5,136,20.5,0),(372,55,124,20,0)]
pezzi.append(tronco(F, TRONCO))
capo = Capo(F, (372, 76), (446, 108), 1.1); AV, SU, O = capo.AV, capo.SU, capo.O
TESTA = [(-14,23,34,20,0),(-3,27.5,37,25,.05),(8,31,38,29.5,.10),(18,31,36.5,31,.15),(26,28.5,31,28.5,.16),(33,25,24.5,23.6,.08),(39,20.5,19,18.5,0),(45,15.5,15,14.4,0),(52,11.6,12.6,11.6,0),(60,9.3,11.4,10,0),(68,7.3,10.6,8.8,0),(75,5,9.2,7.2,0),(79.5,2.4,6.4,4.6,0)]
pezzi.append(capo.cranio(TESTA)); LABBRO = -10.2
for q in (1, -1):
    # ---- muscoli: scapola, braccio, coscia; sotto il pelo si indovinano appena
    pezzi += [pal(F.p(310,104,15*q),(16,9,35),-.3), pal(F.p(323,142,17.5*q),(14,10,23),.35), pal(F.p(149,116,13*q),(27,10.5,33),.25), pal(F.p(155,146,15*q),(20,9.5,24),-.35),
              pal(F.p(305,142,18*q),(10,9,23),.75), pal(F.p(141,192,17.5*q),(8.5,8,18),.45), pal(F.p(114,234,18.5*q),(7,6,8),.5)]
    pezzi += [pal(capo(35,20.4,12.4*q),(7,4.6,3.6),.7), pal(capo(32,1,19*q),(9,7,6),.4)]
    # ---- zampe sottili, quasi asciutte dal gomito in giu'
    pezzi.append(zampa(F, [(319,104,17,8,14),(322,126,20.5,9.5,16.5),(320,148,20.5,10.5,18.5),(317,167,18,10,19.5),(317,184,15.4,8.6,20),(319,202,13.2,7.5,20),(322,220,11.4,6.4,19.5),(325,238,10.2,6,19.5),(327,252,10.3,6.6,19.5),(330,266,10.2,6.6,20),(332,279,8.8,6.1,20),(334,291,9,6.6,20)], q))
    pezzi.append(zampa(F, [(138,102,18,8,10),(146,126,27,11.5,12.5),(152,148,27,11.5,14.5),(153,166,22,10.5,16.5),(148,184,17,9.6,17.5),(138,202,13.4,8.6,18),(127,219,11.8,7.2,18),(121,233,11.2,6.7,18),(121,246,10,6.2,18),(124,260,9.4,6.1,18.5),(127,274,9.2,6.2,18.5),(130,290,9,6.6,18.5)], q))
    for x, l in ((337, 20), (133, 18.5)):
        pezzi.append(pal(F.p(x-1, 290.5, l*q), (10.5, 7.6, 7)))
        for dx, dl in ((6.5,-7.4),(12.5,-2.9),(12.5,2.9),(6.5,7.4)): pezzi.append(pal(F.p(x+dx, 292.6, (l+dl)*q), (7.6, 2.6, 5.2)))
# ---- coda: quasi lunga quanto il corpo, grossa come una zampa intera, piu' grossa verso la fine
CODA = [(140,84,6),(127,90,6.5),(113,99,7.5),(99,113,10.5),(86,132,15),(73,154,19.5),(60,177,21.5),(47,199,20.5),(36,218,16),(27,233,10),(20,243,4)]
pezzi.append(coda(F, CODA, .95))
corpo = unisci(pezzi, 1.9*K, 11); corpo.name = 'volpe'
mandibola = capo.mandibola([(24,-7,-24,9.5),(34,-2.6,-23,13),(42,-3.4,-19.6,13.4),(49,-6,-17.6,11.6),(57,-8,-16.6,9.6),(65,-8.8,-16,8.4),(72,-9.4,-15.2,7),(76,-10.4,-14,4.4)])
# ---- orecchie: grandi, a punta, nere dietro
ST = [(-.32,17,9),(-.12,19,9),(.1,19.4,7.8),(.3,18.2,6.4),(.5,15.2,5),(.7,10.8,3.4),(.87,6,1.9),(.96,2.8,.9),(1,1,.4)]
OB, OC = (5, 24, 18.5), (-5, 63, 28)
orecchie = [capo.orecchio(OB, OC, q, ST, (.62, .72)) for q in (1, -1)]

ROSSO, RUGGINE, SCURO, CHIARO, SABBIA = (.42,.140,.034), (.27,.075,.018), (.016,.012,.011), (.74,.69,.60), (.50,.27,.11)
def asse_coda(x, z):
    """Quanto dista dall'asse della coda, e a che punto della coda."""
    best = (1e9, 0)
    for i, (a, b) in enumerate(zip(CODA, CODA[1:])):
        dx, dz = b[0]-a[0], b[1]-a[1]; w = max(0, min(1, ((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))); d = math.hypot(x-a[0]-w*dx, z-a[1]-w*dz)
        if d < best[0]: best = (d, (i+w)/(len(CODA)-1))
    return best
def dove(p): return p.x/K+CX, abs(p.y)/K, TERRA-p.z/K, *capo.tu(p)
def in_coda(x, y, z):
    if x > 124 or z < 84: return None
    d, h = asse_coda(x, z); r = 30 if h > .4 else 12
    return h if d < r and h > .12 and not (x > 100 and z > 140) else None
def pelo(p, n):
    x, y, z, t, u = dove(p); f = rumore(p); h = in_coda(x, y, z)
    # schiena ruggine con le punte scure, fianchi rosso vivo, cosce sabbia; sotto il mento, petto e ventre bianchi
    c = mix(RUGGINE, ROSSO, ss(84, 128, z + f*26)); c = mix(c, SCURO, ss(92, 66, z + f*16)*.32)
    c = mix(c, SABBIA, max(ss(26, 6, math.hypot((x-160)*.8, (z-122)*.6) + f*12)*.55, ss(24, 8, math.hypot(x-130, (z-112)*.6) + f*8)*.4))
    c = mix(c, CHIARO, max(ss(142, 156, z + f*8)*ss(17, 9, y)*ss(140, 156, x)*.9, ss(322, 356, x + f*8)*ss(118, 142, z + f*12 + max(0, 344-x)*.6)*ss(26, 15, y + max(0, 330-x)*.4)))
    c = mix(c, SCURO, max(solco(x, z, f, [(294,82),(288,112),(295,142),(302,166)], 6), solco(x, z, f, [(160,82),(178,110),(179,134),(168,158)], 6), solco(x, z, f, [(326,100),(337,124),(333,152)], 5)*.7)*.42)
    c = mix(c, SABBIA, ss(17, 4, math.hypot((x-313)*1.1, (z-112)*.6))*.5)
    # zampe: rosse sopra, calze nere davanti fin quasi al gomito, dietro dal garretto in giu' con la faccia interna chiara
    if z > 150 and h is None:
        g = ss(156, 178, z + f*8)
        if x > 250: k = mix(ROSSO, SCURO, ss(188, 214, z + f*16)*.96); k = mix(k, SABBIA, ss(11, 7, y)*ss(262, 200, z)*.5)
        else: k = mix(ROSSO, SCURO, max(ss(248, 266, z + f*10)*.94, ss(212, 236, z)*ss(3, 9, x - (126 + max(0, 228-z)*.65))*.75)); k = mix(k, CHIARO, ss(12, 8, y)*ss(250, 205, z)*.6)
        c = mix(c, k, g)
    if h is not None:
        k = mix(ROSSO, SABBIA, ss(.15, .5, h + f*.1)*.55); k = mix(k, SCURO, min(.62, .30*ss(.2, .6, h) + max(0, f)*.75)); k = mix(k, CHIARO, ss(.775, .84, h + f*.05)); c = mix(c, k, ss(.10, .24, h))
    # testa: fronte e guance rosse, bianco sotto lo zigomo e sulle labbra, riga scura dall'occhio al naso
    e = mix(ROSSO, RUGGINE, ss(.0, .5, f)*.45); e = mix(e, SABBIA, ss(24, 34, t)*ss(12, 22, u)*ss(4, 12, y)*.3)
    bianco = ss(1.5, -5, u + f*4 - max(0, t-40)*.20 + ss(24, 8, t)*7); e = mix(e, CHIARO, bianco*ss(0, 9, t + f*4))
    if y > 3: e = mix(e, SCURO, max(ss(4.4, 1.2, abs(u - (3.4 + (62-t)*.10)) + f*2)*ss(48, 55, t)*ss(72, 64, t)*.72, ss(4.6, 1.2, abs(u - (12.5 + (39-t)*.55)) + f)*ss(47, 43, t)*ss(37, 41, t)*.8))
    e = mix(e, NERO, ss(LABBRO+1.7, LABBRO+.7, u)*ss(LABBRO-3, LABBRO-2, u)*ss(40, 46, t))
    if t > 41 and u < LABBRO+2.5 and y < 13: e = mix(e, GOLA, max(ss(-.5, -.85, n.dot(SU))*ss(LABBRO-2.2, LABBRO+.5, u)*ss(0, 2.4, (13-ss(44,80,t)*7) - y), ss(.45, .8, n.dot(AV))*ss(50, 46, t)))
    return mix(c, e, ss(-8, 10, t + f*8 + ss(0, -40, u)*-8)*ss(-66, -48, u))
colora(corpo, pelo)
for o, b, c, av in orecchie:
    su = (c-b); lungo = su.length; su = su.normalized()
    colora(o, lambda p, n: mix(mix(ROSSO, SCURO, ss(.02, .26, (p-b).dot(su)/lungo)), mix(CHIARO, (.42,.25,.17), ss(.5, .1, (p-b).dot(su)/lungo)*.6), ss(.1, .5, n.dot(av))))
def pelo_mandibola(p, n):
    t, u = capo.tu(p); return mix(mix(CHIARO, NERO, ss(-11.6, -10.4, u)), GOLA, ss(.5, .85, n.dot(SU))*ss(1.5, 3, (12-ss(44,78,t)*7) - abs(p.y)/K + 1.5))
colora(mandibola, pelo_mandibola)
m = pelame()
for o in [corpo, mandibola] + [q[0] for q in orecchie]: o.data.materials.clear(); o.data.materials.append(m)

# ---- occhi d'ambra, obliqui, orlati di nero; tartufo nero; baffi
OCCHIO = (39.5, 14.6, 11.6)
def contorno(p, verso, fi, x):
    nero = 10 + 10*ss(.5, 1, abs(x)); return mix(NERO, mix(ROSSO, RUGGINE, .4) if verso > 0 else mix(ROSSO, SABBIA, .45), ss(nero, nero+12, fi))
for q in (1, -1): base.occhio(q, capo(OCCHIO[0], OCCHIO[1], OCCHIO[2]*q), AV*.84 + Y*(.54*q) + SU*.10, 5.0, AV, SU, K, m, ((.86,.42,.06), (.14,.045,.010), (.10,.06,.04)), contorno, apre=(29, 20), inclina=24)
capo.sfera(capo(78.6, 2.2), (3.5, 5.0, 3.1), NERO, .36, 'naso'); capo.sfera(capo(79, -.8), (3, 3.4, 3.6), NERO, .36, 'naso')
for q in (1, -1): capo.sfera(capo(81.2, .8, 2.6*q), (1.3, 1.3, 1.0), (.001,.001,.001), .9, 'narice')
D = Denti(capo)
for q in (1, -1):
    D(0, 71.5, -7.6, 5.2*q, -6.2, 1.3, 1); D(1, 73, -10, 4.4*q, 7, 1.25, 1)
    for i, t in enumerate((64, 59.5, 55, 50.5, 46)): D(0, t, -8, (7.3+.5*i)*q, -(2.4+.6*(i==3)), 1.35); D(1, t-2, (-9.4,-8.8,-8,-6.8,-5.4)[i], (6.4+.6*i)*q, 2.5+.8*(i>2), 1.35)
    for i in range(3): D(0, 76-i*.8, -7.6, (.9+1.6*i)*q, -2.1, .8); D(1, 75-i*.7, -9.8, (.7+1.3*i)*q, 1.9, .65)
lingua = tubo('lingua', [sezione(capo(t,u), SU, Y, h*K, h*K, w*K, 2.3) for t,u,w,h in infittisci([(35,-3.4,4,1.2),(43,-4,5.4,1.5),(53,-6.6,5.2,1.4),(63,-8,4.6,1.1),(69,-8.4,3.2,.8),(72,-8.8,1.1,.4)], 5)]); liscio(lingua); lingua.data.materials.append(materia('lingua', .4, (.50,.13,.13)))
BAF = materia('baffo', .5, (.05,.04,.035)); rnd = random.Random(3)
for q in (1, -1):
    for i in range(9):
        a = capo(rnd.uniform(60,72), rnd.uniform(-6,0), 8.2*q); o = cono(a, a + (Y*q*1.1 - AV*rnd.uniform(.2,1) - Z*rnd.uniform(-.1,.6)).normalized()*(rnd.uniform(16,27)*K), .22*K); o.data.materials.append(BAF)

# ---- ciocche: fitte e lunghe sul corpo, enormi sulla coda, rase su muso e zampe
def verso(p, n):
    x, y, z, t, u = dove(p); h = in_coda(x, y, z)
    if t > 46 and x > 380: return None if t > 75 or u < -6 else (2.8 - .8*ss(50, 72, t), -AV + SU*.05, .03, .12)
    if x > 372 and t > 4:
        if t > 37 and u < -5: return None
        k_ = math.hypot(t-OCCHIO[0], u-OCCHIO[1])
        if k_ < 12 and y > 6: return None if k_ < 5 else (3 + .3*(k_-5), (p - capo(OCCHIO[0]+3, OCCHIO[1]-1, OCCHIO[2]*(1 if p.y > 0 else -1))) - AV*.004, .06, .12)
        g = ss(5, -12, u)*ss(38, 18, t); return 4 + 10*g, -AV*(1-.3*g) - SU*(.2+.6*g) + Y*(.35*g*(1 if p.y > 0 else -1)), .10 + .16*g, .13
    if x > 332 and z < 166: return 8 + 5*ss(95, 145, z), Vector((-1, 0, -.75 - ss(110, 155, z))), .22, .13
    if h is not None:
        i = min(len(CODA)-2, int(h*(len(CODA)-1))); d = Vector((CODA[i+1][0]-CODA[i][0], 0, CODA[i][1]-CODA[i+1][1])).normalized(); return 7 + 15*ss(.2, .6, h) - 4*ss(.85, 1, h), d, .10 + .08*ss(.2, .6, h), .15
    if z > 172: return None if z > 284 else (4.5 if z > 225 else 6, Vector((-.2, 0, -1)), .05, .12)
    ventre = ss(136, 150, z); return 9 - 2.5*ventre, Vector((-1, 0, -.22 - .6*ss(80, 170, z)*(1-.8*ventre))), .11 - .05*ventre, .14
ciocche(corpo, 40000, verso, m, K)
for q, (o, b, c, av) in zip((1, -1), orecchie):
    su = (c-b).normalized(); L = (c-b).length
    ciocche(o, 1000, lambda p, n: (3.6, su, .06, .13) if n.dot(av) < 0 else ((9.5 - 6*(p-b).dot(su)/L, su + av*.2, .2, .1) if (p-b).dot(su)/L < .55 else (3, su, .05, .1)), m, K)

bpy.context.view_layer.update()
capo.bocca((30, -7), [mandibola, lingua] + D.sotto, -6.8)
# profilo della foto, riportato qui (garrese 232): dorso e ventre del tronco
print('VERTICI', len(corpo.data.vertices))
luci(); C = (-.02, 0, .235); H = tuple(capo(30, 6)); G = -math.pi/2
viste(FUORI, 'volpe', C, 1.0, {'lato':(G,0,.95,None),'trequarti':(-.85,.25,.93,None),'fronte':(0,.03,.6,None),'dietro':(-2.45,.3,.95,None),'testa':(G,0,.30,H),'muso':(-.62,.1,.30,H)})
bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/volpe.blend')
