"""La lepre. Misure da foto vere: il profilo in corsa sul prato falciato e la veduta di fronte (Wikimedia Commons)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
from mathutils import noise
TERRA, CX = 548, 440
F = Foto(1300, TERRA, CX); K = F.k
Y, Z = Vector((0,1,0)), Vector((0,0,1))
FUORI = sys.argv[sys.argv.index('--') + 1]
vuota(); pezzi = []
pal = lambda c, r, giro=0.0: palla(c, r, K, giro)

# ---- tronco: x, dorso, ventre, mezza larghezza, peso
TRONCO = [(122,214,300,24,0),(133,176,330,46,0),(151,142,342,65,0),(182,110,335,78,0),(222,89,322,81,0),(272,79,309,76,0),(330,79,303,70,.04),(400,84,309,70,.08),(470,89,319,76,.1),(540,78,321,80,.1),(600,68,317,79,.06),(650,62,308,72,.02),(692,62,295,62,0),(727,72,268,51,0),(755,95,238,39,0),(773,125,200,22,0)]
pezzi.append(tubo('tronco', [sezione(F.p(x,(t+b)/2), Z, Y, (b-t)/2*K, (b-t)/2*K, w*K, 2.1, q) for x,t,b,w,q in infittisci(TRONCO, 5)]))
pezzi.append(arto('collo', [(672,158,86,64,0),(706,118,74,56,0),(735,84,63,48,0),(760,54,56,43,0),(778,38,50,40,0)], F, 0))

# ---- testa: lungo l'asse dalla nuca al naso
O, N = F.p(755, 20), F.p(900, 85)
AV = (N - O).normalized(); SU = AV.cross(Y).normalized(); SU = SU if SU.z > 0 else -SU
capo = lambda t, u, l=0.0: O + AV*(t*K) + SU*(u*K) + Y*(l*K)
TESTA = [(-26,38,34,30,0),(-4,51,42,39,0),(22,60,50,43,.04),(48,61,55,44.5,.08),(70,55.5,57,42,.08),(90,49,58,37,.06),(110,41.5,56.5,32,.03),(128,33.5,53,28.5,0),(142,26,46,25.5,0),(153,16,34,20,0),(160,6,20,11,0)]
pezzi.append(tubo('testa', [sezione(capo(t,(u-d)/2), SU, Y, (u+d)/2*K, (u+d)/2*K, w*K, 2.15, q) for t,u,d,w,q in infittisci(TESTA, 5)]))
for q in (1, -1):
    pezzi += [pal(capo(50,51,27*q),(24,10,7),.2), pal(capo(60,4,34*q),(26,13,18)), pal(capo(136,-14,15*q),(20,15,20))]   # arcata, guancia, cuscinetto dei baffi
    # ---- muscoli e zampe
    pezzi += [pal(F.p(668,165,46*q),(46,24,80),-.35), pal(F.p(232,232,46*q),(98,36,104),.2)]
    pezzi.append(arto('davanti', [(676,150,44,26,46),(696,215,46,28,47),(700,268,34,23,46),(692,308,23,17,45),(700,350,18.5,15.5,43),(710,400,16,14,42),(717,450,14.5,13,42),(721,490,14.5,13.5,42),(728,522,14,14,42)], F, q))
    pezzi.append(arto('coscia', [(205,180,74,28,42),(232,238,94,38,49),(268,293,86,38,53),(300,336,60,33,55),(312,362,42,27,55)], F, q))
    pezzi.append(arto('gamba', [(322,338,42,27,55),(292,364,50,28,55),(245,392,41,24,55),(200,416,29,19,55),(163,437,20,16,55),(140,452,16,14.5,55)], F, q))
    pezzi.append(arto('piede', [(128,437,13,13,55),(142,449,19,16,55),(174,470,18,17.5,55),(208,492,18,19.5,55),(242,514,18.5,21.5,55),(270,530,16,20,55)], F, q))
    for x, l, a in ((738,42,.8),(284,55,1.25)):
        for i, (dx, dl) in enumerate(((0,-12),(10,-4.5),(10,4.5),(0,12))): pezzi.append(pal(F.p(x+dx*a, 536, (l+dl*a)*q), (19*a+3, 6.4*a+1, 11)))
# ---- coda: corta, bianca sotto e nera sopra
pezzi.append(arto('coda', [(150,250,17,15,0),(127,276,22,20,0),(105,302,24,22,0),(86,326,20,18,0),(72,344,11,10,0),(66,352,4,4,0)], F, 0))
corpo = unisci(pezzi, 0.0031, 9); corpo.name = 'lepre'

# ---- orecchie: lunghe quanto la testa, a cartoccio in basso, aperte in alto
def orecchio(q):
    base, cima = F.p(757, -6, 17*q), F.p(748, -188, 47*q)
    asse = (cima - base).normalized(); av = Vector((.72, .62*q, 0)); av = (av - asse*av.dot(asse)).normalized(); lato = asse.cross(av)
    r = []
    for s, w, cc in infittisci([(-.2,15,12),(0,15,14),(.12,16,16),(.28,20,17),(.45,25,15),(.62,27.5,12),(.78,26,9),(.9,19,6),(.97,11,3),(1,3,1)], 4):
        p = base + (cima - base)*s - av*(8*math.sin(max(0,s)*math.pi)*K); es, inn = [], []
        for j in range(15):
            a = -1 + j/7; g = cc*(1 - a*a)
            es.append(p + lato*(a*w*K) - av*((g + 3)*K)); inn.append(p + lato*(a*w*.9*K) - av*(g*K))
        r.append(es + inn[::-1])
    o = tubo('orecchio', r); liscio(o); return o, base, cima, av
orecchie = [orecchio(q) for q in (1, -1)]

FULVO, BRUNO, NERO, BIANCO, GRIGIO = (.34,.185,.085), (.235,.15,.085), (.022,.017,.014), (.78,.74,.67), (.30,.245,.19)
def dove(p): 
    d = p - O; return p.x/K+CX, abs(p.y)/K, TERRA-p.z/K, d.dot(AV)/K, d.dot(SU)/K
def pelo(p, n):
    x, y, z, t, u = dove(p)
    f = noise.noise(Vector((p.x*30, p.y*70, p.z*70)))*.6 + noise.noise(Vector((p.x*80, p.y*160, p.z*160)))*.5
    c = mix(BRUNO, FULVO, ss(190, 275, z + f*50))
    c = mix(c, NERO, ss(200, 90, z + f*60)*(.42 + .5*f))
    c = mix(c, GRIGIO, ss(300, 170, x + f*50)*ss(130, 200, z)*.45)            # anche piu' grigie
    c = mix(c, FULVO, ss(690, 750, x)*ss(90, 150, z)*.8)                       # petto e collo fulvi
    if z > 262 and x < 655: c = mix(c, BIANCO, ss(296, 312, z + f*14 + ss(40, 10, y)*14)*ss(352, 385, x)*ss(66, 52, y))
    if x > 655 and z > 280: c = mix(FULVO, BIANCO, ss(38, 30, y)*.5)
    if x < 350 and z > 330: c = mix(mix(GRIGIO, FULVO, .65), BIANCO, max(ss(48, 40, y)*.7, ss(510, 540, z)*.25))
    if x < 152 and 240 < z < 385 and y < 32 and x < 150 - (z-250)*.1:
        k = ss(-6, 7, (x-106)*-.72 + (300-z)*.62 + f*8); c = mix(BIANCO, NERO, k*ss(20, 12, y))
    # testa
    e = mix(mix(BRUNO, GRIGIO, .45), NERO, .22 + .5*f)
    e = mix(e, FULVO, ss(100, 135, t)*.5 + ss(30, 50, u)*ss(120, 60, t)*.3)
    e = mix(e, GRIGIO, ss(-10, -35, u + f*14)*.6)
    e = mix(e, BIANCO, max(ss(-42, -54, u + f*8)*.5, ss(32, 22, math.hypot(t-60, (u-29)*1.15))*.32, ss(20, 6, abs(u-2-(t-120)*-.4))*ss(100, 118, t)*ss(150, 138, t)*.35))
    e = mix(e, NERO, ss(4.5, 1.5, abs(u + 21 - (t-140)*-.28))*ss(116, 126, t)*.85)          # il taglio della bocca
    if t > 148: e = mix(e, NERO, ss(4, 1.2, y)*ss(4, -2, u)*ss(-26, -20, u)*.8)
    return mix(c, e, ss(-14, 14, t + f*14)*ss(-58, -46, u - f*4))
colora(corpo, pelo); m = pelame(); corpo.data.materials.clear(); corpo.data.materials.append(m)
for o, base, cima, av in orecchie:
    L = (cima-base).length
    def conca(p, n):
        s = (p-base).dot((cima-base).normalized())/L; dentro = ss(.1, .5, n.dot(av))
        return mix(mix(mix(GRIGIO, FULVO, .4), (.50,.36,.27), dentro), NERO, ss(.70, .80, s)*(1 - .35*dentro))
    colora(o, conca); o.data.materials.append(m)

# ---- occhi grandi, di lato, quasi tondi: anello ambra attorno a una pupilla enorme, orlo nero, pelo chiaro attorno; naso a V
def contorno(p, verso, fi, x):
    nero = 6 + 9*ss(.6, 1, abs(x)); return mix((.01,.008,.007), mix(GRIGIO, BIANCO, .22 if verso > 0 else .14), ss(nero, nero+10, fi))
import base
for q in (1, -1): base.occhio(q, capo(60, 29, 30*q), AV*.40 + Y*(.90*q) + SU*.10, 17.5, AV, SU, K, m, ((.66,.30,.05), (.12,.045,.012), (.16,.11,.085)), contorno, apre=(45, 38), angolo=66, inclina=10, pupilla=31, iride=55, colmo=-.1)
o = pal(capo(158, 1), (6.5, 10, 7)); liscio(o); o.data.materials.append(materia('naso', .5, (.12,.05,.04)))
for q in (1, -1): o = pal(capo(163, 1, 5.5*q), (2.6, 3, 2)); o.data.materials.append(materia('narice', .9, (.002,.002,.002)))
# ---- baffi
B = materia('baffo', .5, (.85,.83,.78)); import random as R; R.seed(3)
for q in (1, -1):
    for i in range(11):
        a = capo(R.uniform(126,146), R.uniform(-26,-6), 25*q); o = cono(a, a + (Y*q*1.1 - Z*R.uniform(.2,1.1) + AV*R.uniform(-.7,.4)).normalized()*(R.uniform(50,85)*K), .55*K); o.data.materials.append(B)

def verso(p, n):
    x, y, z, t, u = dove(p)
    if t > 10 and u > -52 and x > 750:
        if math.hypot(t-60, u-29) < 23 or t > 138: return None
        return 11 + 8*ss(40, 0, t), -AV - SU*.25, .06, .22
    if x < 150 and 240 < z < 390 and y < 36: return 30, Vector((-.6, 0, -.75)), .26, .1
    if z > 325: return None if z > 520 else (13, Vector((-.45, 0, -1)) if x > 500 else Vector((-1, 0, -.6)), .05, .12)
    if x > 690: return 24, Vector((-.6, 0, -1)), .15, .18
    schiena = ss(240, 120, z)
    return 27 - 5*ss(150, 280, z), Vector((-1, 0, -.15 - .6*ss(100, 300, z))), .11 + .06*ss(280, 320, z), .16 + .34*schiena
ciocche(corpo, 30000, verso, m, K)
for o, base, cima, av in orecchie:
    su = (cima-base).normalized(); L = (cima-base).length
    ciocche(o, 1300, lambda p, n: (12 if (p-base).dot(su)/L < .5 else 8, su + (av*.12 if n.dot(av) > 0 else av*0), .05, .1), m, K)

FOTO = {135:(190,0),160:(156,0),200:(124,0),250:(107,0),300:(97,0),350:(92,0),400:(90,318),450:(90,320),500:(85,322),550:(73,320),600:(66,318),650:(61,0),700:(48,0),775:(-28,0),800:(-24,0),815:(-22,108),840:(-3,118),865:(20,121),880:(35,112),895:(55,100)}
P = np.array([(v.co.x/K+CX, TERRA-v.co.z/K) for v in corpo.data.vertices]); err = []
for x, (a, b) in FOTO.items():
    q = P[abs(P[:,0]-x) < 3][:,1]
    if a: err.append((x, 'su', round(q.min()-a)))
    if b and x > 700: q = q[q < 200]
    if b: err.append((x, 'giu', round(q.max()-b)))
print('SCARTO medio px', round(np.mean([abs(e[2]) for e in err]), 1), '(groppa alzata apposta)', 'su 480 al garrese;', [e for e in err if abs(e[2]) > 6])
luci(); C = (.03, 0, .245); H = tuple(capo(62, 30)); G = -math.pi/2
viste(FUORI, 'lepre', C, .84, {'lato':(G,0,1,None),'trequarti':(-.85,.25,.95,None),'fronte':(0,.03,.8,None),'dietro':(-2.45,.3,.95,None),'testa':(G,0,.36,H),'muso':(-.62,.1,.38,H),'occhio':(-1.2,.1,.16,tuple(capo(60,29,30)))})
bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/lepre.blend')
