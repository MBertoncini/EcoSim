"""Il capriolo, un maschio. Le misure vengono da un profilo con i piedi scoperti, in cammino (Wikimedia Commons, «Chevreuil(brocard)-HAYE sylvain»); altezza alle spalle 70 cm."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zoccoli import *
FUORI = sys.argv[sys.argv.index('--') + 1]; vuota()
B = Bestia('capriolo', 646, 638, 420, (764,76), (888,139)); K, p, capo = B.K, B.p, B.capo
# ---- petto profondo fra i gomiti, ventre che sale verso l'inguine, fianco stretto davanti alla coscia; il collo si stacca alto dal petto. Il pelo sta fuori da queste misure.
B.tronco([(184,256,318,8,0),(189,243,344,22,0),(202,232,356,33,0),(226,222,360,41,0),(258,216,356,44,0),(296,212,355,43,0),(336,210,360,45,.02),(380,209,370,51,.06),(424,207,385,57,.10),(470,204,396,59,.12),(516,200,401,58,.10),(556,194,400,53,.05),(592,191,391,46,0),(624,196,376,40,0),(654,212,362,33,0),(680,240,344,23,0),(698,270,324,12,0)])
B.pezzi.append(arto('collo', [(596,278,84,42,0),(640,262,80,39,0),(680,226,66,33,0),(709,184,52,29,0),(733,142,44,27.5,0),(752,106,41,28,0),(768,82,36,27,0)], B.F, 1))
B.testa([(-22,22,46,26,0),(-6,38,57,31,0),(12,49,59,34,.03),(30,53,58,35,.06),(45,54,55,34.5,.08),(57,51.5,49,31.5,.05),(70,45,41,27.5,0),(80,38.5,33,24,0),(88,33,25.5,21,0),(104,22.8,24.5,17.5,0),(118,15,25.5,16.4,0),(130,10.5,25,15.8,0),(138,8,22,14,0),(144,1.5,15,7.5,0)])
B.arti([(590,226,36,12,23),(608,282,50,21,30),(594,340,48,26,35),(580,386,35,25,37),(577,424,25.5,20,37),(577,458,20.5,16.5,36),(578,487,17.2,16,35),(579,506,16.6,15.2,35),(580,528,12.6,11.8,34.5),(581,558,11.2,10.4,34),(582,581,14,12.2,34),(588,598,11.6,11.6,34),(597,624,10.5,12.5,34)],
       [(244,256,46,22,24),(260,302,62,37,30),(272,348,54,34,34),(266,388,41,27,35),(246,422,31,21,35),(222,452,24,16.5,34.5),(203,474,20.5,14.5,34),(194,494,20,14,34),(195,516,16,13,34),(200,548,13,11.8,33.5),(205,579,14.2,12.8,33.5),(212,597,12,11.8,33.5),(221,624,10.5,12.5,33.5)])
B.muscoli([(610,258,30,(26,16,62),-.30),(620,322,31,(29,18,36),.45),(592,350,35,(26,17,40),.25),(262,280,33,(50,22,58),.3),(254,332,38,(38,18,48),-.3),(296,344,36,(22,14,44),-.35),(186,486,34,(8,8.5,18),.25),(576,412,37,(13,16,32),0),(250,402,36,(17,16,36),.6)])
# arcate sopra gli occhi, zigomi
for q in (1, -1): B.pezzi += [B.pal(capo(47,33,26*q), (15,8,8), .5), B.pal(capo(56,4,24*q), (20,8,9), .3), B.pal(capo(24,-26,25*q), (20,10,26), .2)]
B.fondi(.0040, 6, [(36,-16,-57,16),(56,-16,-52,18),(76,-15,-44.5,17),(90,-14,-38,14.5),(105,-14,-35.5,12.6),(118,-15,-36,11.4),(129,-17,-33,7)])
B.orecchie((6,34,27), (-34,112,50), (.55,.8,.1), [(-.12,12,9),(.06,16,12),(.25,20.5,12),(.45,22,10),(.65,19.5,7),(.82,13.5,4.5),(.94,7,2.5),(1,2,1)], (.62,.55,.46), (.30,.19,.12), (.09,.06,.045))
B.zoccoli([('a',605,34,(576,592)),('p',229,33.5,(200,591))], 36, 9.2, 26, 8.6, 9.5)

ROSSO, BRUNO, SCURO, CREMA, GRIGIO, BIANCO = (.40,.165,.060), (.27,.115,.048), (.075,.045,.030), (.60,.42,.25), (.30,.235,.18), (.86,.82,.74)
def pelo(q, n):
    x, y, z = B.px(q); t, u = B.tu(q); f = B.rumore(q)
    c = mix(ROSSO, BRUNO, ss(262, 196, z + f*30)*.8 + .12*f)
    c = mix(c, CREMA, max(ss(345, 390, z + f*16)*ss(570, 530, x)*ss(300, 335, x)*.6, ss(310, 355, z + f*20)*ss(330, 285, x)*ss(30, 18, y)*.8, ss(300, 350, z + f*16)*ss(600, 640, x)*ss(24, 10, y)*.5))
    c = mix(c, BIANCO, ss(372, 392, z + f*8)*ss(540, 480, x)*ss(320, 350, x)*ss(30, 10, y)*.6)
    c = mix(c, SCURO, max(ss(13, 2, abs(x - (306 - (z-300)*.10)) + f*6)*ss(236, 270, z)*ss(372, 345, z)*.30, ss(12, 2, abs(x - (556 + (z-300)*.10)) + f*6)*ss(216, 250, z)*ss(385, 350, z)*.26))        # i solchi davanti alla coscia e dietro la scapola
    # lo specchio anale: due lobi bianchi sotto la groppa
    k = math.hypot((y-9)/22, (z-284)/42); c = mix(c, BIANCO, ss(1.10, .85, k + f*.12)*ss(230, 213, x + (z-284)*.08))
    # zampe: rossicce, piu' chiare dentro, una macchia scura sotto il garretto
    if z > 385:
        g = mix(ROSSO, CREMA, ss(36, 26, y)*.6 + .1*f); g = mix(g, BRUNO, ss(560, 610, z)*.4); c = mix(c, g, ss(385, 430, z))
        if x < 330: c = mix(c, SCURO, ss(15, 6, math.hypot((x-189)*1.0, (z-528)*.6) + f*3)*.65)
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
    C = lambda x, y, l: p(x + 12, y - 129, l*q)
    oss += [B.corno('palco', [(C(794,192,14), 9*K), (C(798,162,16), 9.5*K), (C(800,152,16.5), 14.5*K), (C(800,146,17), 13*K), (C(801,136,18), 9.6*K), (C(802,112,22), 8.4*K), (C(799,90,26), 7.2*K), (C(792,66,28), 6*K), (C(784,42,27), 4.2*K), (C(779,20,25), 1*K)], OSSO, perle),
            B.corno('palco', [(C(801,97,25), 6*K), (C(809,89,27), 5*K), (C(818,80,29), 3.2*K), (C(824,71,30), .8*K)], OSSO),
            B.corno('palco', [(C(790,66,28), 5.4*K), (C(777,62,29), 4.6*K), (C(765,59,30), 3*K), (C(755,54,30), .8*K)], OSSO)]
palco = B.insieme('palco', oss); palco.data.materials.clear()
colora(palco, lambda q, n: mix((.085,.045,.026), (.60,.47,.32), ss(-34, -89, B.px(q)[2]))); m = materia('palco', .55); palco.data.materials.append(m)

def verso(q, n):
    x, y, z = B.px(q); t, u = B.tu(q)
    if t > 0 and x > 745 and z < 190:
        if t > 118 or (t > 78 and u < -18): return None
        k = math.hypot(t-OC[0], u-OC[1])
        if k < 24 and y > 16: return None if k < 12 else (5 + .2*(k-12), (q - capo(OC[0]+3, OC[1]-1, OC[2]*(1 if q.y > 0 else -1))) - B.AV*.006, .05, .10)
        if abs(z-31) < 14 and abs(x-810) < 18: return None
        return 7 - 2.5*ss(50, 110, t) + 5*ss(-20, -50, u)*ss(60, 20, t), -B.AV - B.SU*.15, .07, .12
    if x > 655 and z < 335: return 11, Vector((-.55, 0, -1)), .06, .13
    if math.hypot((y-9)/27, (z-284)/48) < 1 and x < 234: return 16, Vector((-.25, .5*(1 if q.y > 0 else -1), -.75)), .15, .06       # lo specchio e' pelo piu' lungo
    if z > 400: return None if z > 606 else (7 if z > 470 else 9, Vector((-.2, 0, -1)), .04, .12)
    if n.z < -.5: return 8, Vector((-1, 0, -.1)), .02, .12                       # sotto il ventre corto e aderente
    return 12 - 3*ss(330, 380, z), Vector((-1, 0, -.25 - .6*ss(230, 360, z))), .055, .13
B.pelliccia(30000, verso)
if __name__ == '__main__':
    luci(); H = tuple(capo(58, 10)); C = (.06, 0, .52)
    viste(FUORI, 'capriolo', C, 1.5, {'lato':(-math.pi/2,0,1,None),'trequarti':(-.85,.25,1,None),'dietro':(-2.35,.25,1,None),'fronte':(0,.03,.8,None),'testa':(-math.pi/2,0,.36,H),'muso':(-.62,.10,.36,H)})
    B.salva(FUORI)
