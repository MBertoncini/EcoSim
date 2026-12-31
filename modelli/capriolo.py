"""Il capriolo, un maschio. Le misure vengono da una foto di profilo in cammino (Wikimedia Commons, «Capreolus (js)09»); altezza alla groppa 72 cm."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zoccoli import *
FUORI = sys.argv[sys.argv.index('--') + 1]; vuota()
B = Bestia('capriolo', 646, 638, 420, (752,205), (876,268)); K, p, capo = B.K, B.p, B.capo
# ---- tronco: groppa piu' alta delle spalle, ventre che risale verso i fianchi
B.tronco([(176,238,292,9,0),(181,226,318,27,0),(196,211,334,41,0),(226,195,346,53,0),(262,182,355,59,0),(300,176,362,60,.03),(345,174,371,62,.08),(395,176,379,65,.12),(445,181,386,67,.12),(495,186,392,65,.08),(545,190,398,60,.03),(590,198,399,53,0),(622,208,388,46,0),(650,222,364,37,0),(674,240,336,22,0)])
B.pezzi.append(arto('collo', [(585,290,94,54,0),(640,275,72,48,0),(696,250,55,37,0),(742,230,52,34,0),(770,220,46,32,0)], B.F, 1))
B.testa([(-22,22,46,26,0),(-6,38,57,31,0),(12,49,59,34,.03),(30,53,58,35,.06),(45,54,55,34.5,.08),(57,51.5,49,31.5,.05),(70,45,41,27.5,0),(80,38.5,33,24,0),(88,33,25.5,21,0),(104,22.8,24.5,17.5,0),(118,15,25,16,0),(130,10.5,25,15.5,0),(138,8,22,14,0),(144,1.5,15,7.5,0)])
B.arti([(604,255,38,12,25),(605,300,48,20,33),(600,345,44,25,38),(591,385,32,24,41),(586,420,24,18,40),(585,455,17.5,14,39.5),(586,488,14.6,13.6,39),(587,506,14.2,13,39),(588,528,11,10.4,39),(589,558,9.8,9.2,39),(590,581,12.6,11,39),(596,598,10.4,10.6,39),(605,624,9.5,11.5,39)],
       [(236,245,48,24,28),(250,290,60,39,35),(262,335,52,35,39),(262,375,40,27,40),(246,410,31,21,40),(223,440,23.5,16,40),(201,465,19,13.4,40),(189,487,19,13,40),(190,510,15,11.8,40),(195,545,11.4,10.4,40),(200,578,12.8,11.4,40),(207,596,10.8,10.8,40),(216,624,9.5,11.5,40)])
B.muscoli([(608,262,36,(30,12,60),-.32),(628,315,34,(26,15,34),.4),(588,342,38,(28,15,42),.25),(262,268,42,(56,20,62),.3),(246,322,46,(42,17,50),-.3),(287,330,45,(26,16,52),-.35),(180,478,40,(8,7.5,17),.25),(585,400,42,(11,13,28),0),(238,405,42,(15,14,36),.7)])
# arcate sopra gli occhi, zigomi
for q in (1, -1): B.pezzi += [B.pal(capo(47,33,26*q), (15,8,8), .5), B.pal(capo(56,4,24*q), (20,8,9), .3), B.pal(capo(24,-26,25*q), (20,10,26), .2)]
B.fondi(.0042, 9, [(36,-16,-57,16),(56,-16,-52,18),(76,-15,-44.5,17),(90,-14,-38,14.5),(105,-14,-35.5,12.6),(118,-15,-36,11.4),(129,-17,-33,7)])
B.orecchie((6,34,27), (-34,112,50), (.55,.8,.1), [(-.12,12,9),(.06,16,12),(.25,20.5,12),(.45,22,10),(.65,19.5,7),(.82,13.5,4.5),(.94,7,2.5),(1,2,1)], (.62,.55,.46), (.30,.19,.12), (.09,.06,.045))
B.zoccoli([('a',613,39,(586,592)),('p',224,40,(197,589))], 34, 8.6, 25, 8.2, 9)

ROSSO, BRUNO, SCURO, CREMA, GRIGIO, BIANCO = (.40,.165,.060), (.27,.115,.048), (.075,.045,.030), (.60,.42,.25), (.30,.235,.18), (.86,.82,.74)
def pelo(q, n):
    x, y, z = B.px(q); t, u = B.tu(q); f = B.rumore(q)
    c = mix(ROSSO, BRUNO, ss(228, 172, z + f*30)*.8 + .12*f)
    c = mix(c, CREMA, max(ss(338, 392, z + f*16)*ss(560, 520, x)*ss(300, 335, x)*.75, ss(300, 345, z + f*20)*ss(330, 285, x)*ss(36, 22, y)*.8, ss(300, 350, z + f*16)*ss(600, 640, x)*ss(30, 12, y)*.5))
    c = mix(c, BIANCO, ss(372, 392, z + f*8)*ss(540, 480, x)*ss(320, 350, x)*ss(38, 12, y)*.7)
    # lo specchio anale: due lobi bianchi sotto la groppa
    k = math.hypot((y-10)/25, (z-268)/43); c = mix(c, BIANCO, ss(1.10, .85, k + f*.12)*ss(226, 208, x + (z-268)*.08))
    # zampe: rossicce, piu' chiare dentro, una macchia scura sotto il garretto
    if z > 385:
        g = mix(ROSSO, CREMA, ss(36, 26, y)*.6 + .1*f); g = mix(g, BRUNO, ss(560, 610, z)*.4); c = mix(c, g, ss(385, 430, z))
        if x < 330: c = mix(c, SCURO, ss(15, 6, math.hypot((x-184)*1.0, (z-522)*.6) + f*3)*.65)
    # testa: grigia sulla fronte, muso scuro, mento e labbro bianchi
    e = mix(ROSSO, GRIGIO, .45 + .25*f); e = mix(e, CREMA, ss(8, -30, u + f*8)*.55)
    e = mix(e, SCURO, ss(20, 34, u - max(0, 70-t)*.35 + f*5)*ss(28, 52, t)*ss(24, 6, y)*.75)
    e = mix(e, GRIGIO, ss(80, 100, t)*ss(0, 8, u)*.8)
    e = mix(e, CREMA, ss(20, 13, math.hypot((t-50)*.8, u-21) + f*2)*ss(14, 22, y)*.65)
    e = mix(e, NERO, max(ss(119, 126, t + f*2)*ss(-17, -9, u), ss(12, 5, math.hypot(t-118, (u+18)*1.0) + f*2)*ss(8, 12, y)*.9))
    e = mix(e, BIANCO, ss(124, 134, t)*ss(-15, -20, u)*.9)
    e = mix(e, NERO, ss(82, 90, t)*ss(-19.5, -22.5, u + f)*.8)                       # la riga della bocca
    return mix(c, e, ss(-4, 22, t + f*8 - ss(0, -60, u)*10)*ss(-84, -66, u))
def sotto(q, n):
    t, u = B.tu(q); c = mix((.52,.36,.23), BIANCO, ss(84, 112, t)); return mix(c, (.20,.045,.045), ss(.5, .85, n.dot(B.SU))*ss(80, 90, t)*ss(12, 9, abs(q.y)/K))
B.tinge(pelo, sotto)
OC = (50, 20.5, 27.5)
def contorno(q, verso, fi, x):
    nero = 6 + 8*ss(.5, 1, abs(x)); return mix(NERO, mix(CREMA, GRIGIO, .55 if verso > 0 else .2), ss(nero, nero+16, fi))
B.occhi(OC, (.34,.92,.06), 12.2, ((.060,.028,.013), (.018,.009,.006), (.05,.035,.03)), contorno, apre=(40,31), inclina=2, iride=64, pupilla=24, colmo=.05)
# ---- naso: umido e nero
B.sfera(capo(137,-3), (8.5,12.5,11), (.011,.010,.011), .34, 'naso')
for q in (1, -1): B.sfera(capo(143.6,-1.5,6.8*q), (3,3,2.6), (.001,.001,.001), .9, 'narice')
# ---- palco: due stanghe perlate con tre punte, rose alla base
OSSO = materia('Col'); oss = []
def perle(h, a): return .13*math.sin(a*5 + h*40)*math.sin(h*70 + a*2)*(1-h)
for q in (1, -1):
    C = lambda x, y, l: p(x, y, l*q)
    oss += [B.corno('palco', [(C(794,192,14), 9*K), (C(798,162,16), 9.5*K), (C(800,152,16.5), 14.5*K), (C(800,146,17), 13*K), (C(801,136,18), 9.6*K), (C(802,112,22), 8.4*K), (C(799,90,26), 7.2*K), (C(792,66,28), 6*K), (C(784,42,27), 4.2*K), (C(779,20,25), 1*K)], OSSO, perle),
            B.corno('palco', [(C(801,97,25), 6*K), (C(809,89,27), 5*K), (C(818,80,29), 3.2*K), (C(824,71,30), .8*K)], OSSO),
            B.corno('palco', [(C(790,66,28), 5.4*K), (C(777,62,29), 4.6*K), (C(765,59,30), 3*K), (C(755,54,30), .8*K)], OSSO)]
palco = B.insieme('palco', oss); palco.data.materials.clear()
colora(palco, lambda q, n: mix((.085,.045,.026), (.60,.47,.32), ss(95, 40, B.px(q)[2]))); m = materia('palco', .55); palco.data.materials.append(m)

def verso(q, n):
    x, y, z = B.px(q); t, u = B.tu(q)
    if t > 0 and x > 735:
        if t > 118 or (t > 78 and u < -18): return None
        k = math.hypot(t-OC[0], u-OC[1])
        if k < 24 and y > 16: return None if k < 12 else (5 + .2*(k-12), (q - capo(OC[0]+3, OC[1]-1, OC[2]*(1 if q.y > 0 else -1))) - B.AV*.006, .05, .10)
        if abs(z-160) < 14 and abs(x-798) < 18: return None
        return 7 - 2.5*ss(50, 110, t) + 5*ss(-20, -50, u)*ss(60, 20, t), -B.AV - B.SU*.15, .07, .12
    if x > 640 and z < 345: return 13, Vector((-1, 0, -.55)), .10, .13
    if math.hypot((y-10)/30, (z-268)/50) < 1 and x < 230: return 19, Vector((-.25, .5*(1 if q.y > 0 else -1), -.75)), .22, .06       # lo specchio e' pelo piu' lungo
    if z > 400: return None if z > 606 else (7 if z > 470 else 9, Vector((-.2, 0, -1)), .05, .12)
    return 14 + 4*ss(340, 390, z), Vector((-1, 0, -.25 - .7*ss(230, 370, z))), .09 + .06*ss(350, 390, z), .13
B.pelliccia(30000, verso)
B.scarto({190:(214,0),220:(198,0),260:(182,0),300:(175,365),350:(174,376),400:(175,380),450:(180,385),500:(185,0),550:(189,0),600:(202,0),620:(209,0),660:(208,342),700:(192,310),740:(176,287),770:(0,279),800:(0,281),825:(180,284),840:(205,293),855:(232,0),868:(250,0)})
if __name__ == '__main__':
    luci(); H = tuple(capo(58, 10)); C = (0, 0, .47)
    viste(FUORI, 'capriolo', C, 1.5, {'lato':(-math.pi/2,0,1,None),'trequarti':(-.85,.25,1,None),'dietro':(-2.35,.25,1,None),'fronte':(0,.03,.8,None),'testa':(-math.pi/2,0,.36,H),'muso':(-.62,.10,.36,H)})
    B.salva(FUORI)
