"""Il camoscio, mantello d'inverno. Corpo e zampe da una foto di profilo (Wikimedia Commons, «Gämse (Juli 2010)», specchiata), testa da «Dsc7009»; altezza alle spalle 77 cm."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zoccoli import *
FUORI = sys.argv[sys.argv.index('--') + 1]; vuota()
# La testa nella foto del corpo guarda il fotografo: le sue proporzioni vengono dall'altra foto, riportate alla stessa scala (lunga 150 pixel, 24 cm).
B = Bestia('camoscio', 625, 666, 440, (712,142), (822,232)); K, p, capo = B.K, B.p, B.capo
B.tronco([(244,240,318,9,0),(250,226,345,28,0),(266,208,362,45,0),(296,190,374,58,0),(330,181,380,65,.03),(370,180,386,69,.08),(420,184,394,73,.12),(475,188,400,76,.14),(530,191,402,74,.10),(580,192,403,67,.04),(622,194,402,58,0),(655,203,394,47,0),(680,222,372,36,0),(700,246,338,19,0)])
B.pezzi.append(arto('collo', [(606,292,98,58,0),(664,262,80,50,0),(702,216,64,41,0),(722,180,54,36,0),(738,160,46,33,0)], B.F, 1))
B.testa([(-20,22,46,27,0),(-6,36,56,32,0),(12,45,60,35,.03),(30,49,60,36,.05),(46,49,58,35.5,.07),(60,45,53,32.5,.05),(74,39,45,28.5,0),(86,33.5,36,25,0),(96,29.5,28,22,0),(110,24,26,19,0),(124,19,26,17.5,0),(135,14.5,26,16.5,0),(143,10,22,14,0),(149,2,14,7,0)])
B.arti([(616,250,42,14,30),(616,305,54,23,38),(610,352,50,28,42),(600,392,36,27,44),(594,425,28,21,43),(594,462,21,17,42),(597,495,18,16.5,41.5),(599,515,17.5,16,41.5),(599,540,13.5,12.8,41),(600,574,12.5,11.6,41),(601,606,15.5,14,41),(607,626,13.5,13.5,41),(616,652,12.5,14.5,41)],
       [(306,248,52,26,30),(318,292,64,42,38),(330,338,58,40,43),(326,380,45,32,44),(306,416,36,25,43),(280,446,27,19,42),(254,472,22,16,42),(241,496,21,15.5,42),(242,522,17,14,42),(247,560,13.6,12.6,42),(252,602,15.8,14,42),(260,624,13.6,13.8,42),(270,652,12.5,14.5,42)])
B.muscoli([(622,262,42,(34,13,66),-.3),(642,322,40,(26,16,36),.4),(600,348,43,(30,16,46),.25),(332,272,42,(56,18,62),.3),(314,326,46,(44,17,50),-.3),(352,336,46,(27,16,52),-.35),(230,488,42,(9,8.5,19),.25),(596,408,44,(12,14,30),0),(302,412,44,(18,16,38),.7)])
for q in (1, -1): B.pezzi += [B.pal(capo(52,30,27*q), (15,8,8), .5), B.pal(capo(62,2,25*q), (20,8,9), .3), B.pal(capo(26,-26,27*q), (22,10,28), .2)]
# la coda, corta e bruna
B.pezzi.append(arto('coda', [(262,232,12,9,0),(244,244,11,9,0),(228,260,10,8,0),(214,276,7,6,0),(206,288,3,3,0)], B.F, 1))
B.fondi(.0046, 9, [(38,-18,-58,17),(58,-18,-54,18.5),(76,-17,-46.5,17.5),(92,-15,-40,15.5),(108,-15,-37,13.6),(122,-15,-37,12.2),(135,-17,-34,8)])
B.orecchie((4,32,26), (-14,98,56), (.6,.78,.05), [(-.12,11,9),(.06,14,11),(.25,17,11),(.45,17.5,9),(.65,14.5,6.5),(.82,9.5,4),(.94,5,2),(1,1.6,.8)], (.66,.56,.42), (.17,.10,.055), (.03,.02,.016))
B.zoccoli([('a',627,41,(590,620)),('p',281,42,(242,618))], 40, 10, 29, 9.5, 11)

BRUNO, SCURO, SELLA, FULVO, CREMA, BIANCO = (.060,.030,.017), (.018,.011,.009), (.012,.009,.009), (.165,.083,.038), (.66,.50,.30), (.84,.77,.62)
def pelo(q, n):
    x, y, z = B.px(q); t, u = B.tu(q); f = B.rumore(q)
    c = mix(BRUNO, FULVO, (.18 + .5*f)*ss(330, 230, z)); c = mix(c, SCURO, ss(300, 400, z + f*22)*.8)
    c = mix(c, SCURO, ss(640, 700, x + f*14)*ss(205, 275, z)*.75)                                    # gola e petto scuri
    c = mix(c, SELLA, ss(16, 5, y + f*4)*ss(262, 214, z)*ss(236, 300, x))                             # la riga nera sulla schiena
    c = mix(c, FULVO, ss(385, 402, z + f*8)*ss(340, 380, x)*ss(590, 540, x)*ss(38, 14, y)*.85)
    c = mix(c, CREMA, ss(1.05, .7, math.hypot((y-9)/22, (z-288)/38) + f*.12)*ss(272, 252, x)*.85)     # specchio piccolo
    if x < 252 and 226 < z < 300 and y < 16: c = mix(c, SELLA, ss(254, 240, x)*ss(30, 12, abs((z-244) - (244-x)*.95))*.9)
    if z > 395:
        g = mix(SCURO, BRUNO, .35 + .5*f); g = mix(g, FULVO, ss(590, 650, z)*.55); c = mix(c, g, ss(395, 440, z))
    # la maschera: faccia chiara, una fascia nera dall'orecchio all'occhio al naso, fronte bianca
    e = mix(CREMA, BIANCO, ss(20, 90, t)*.6 + .15*f)
    if y > 6: e = mix(e, SCURO, max(riga(t, u, (6,26), (46,20), 15, f*2.5), riga(t, u, (46,19), (92,4), 13.5, f*2), riga(t, u, (92,4), (132,-6), 10, f*2)*.95))
    e = mix(e, SCURO, ss(30, 40, u - max(0, t-46)*-.25 + f*3)*ss(66, 50, t)*.9)
    e = mix(e, FULVO, ss(8, 3, math.hypot(t-66, u-30) + f)*.5)
    e = mix(e, SELLA, max(ss(137, 143, t + f*1.5)*ss(-14, -7, u), 0))
    e = mix(e, NERO, ss(86, 94, t)*ss(-20.5, -23.5, u + f)*.8)
    return mix(c, e, ss(-2, 16, t + f*7 - ss(-10, -60, u)*6)*ss(-34, -14, t - u*.12)*ss(-82, -64, u + f*8))
def sotto(q, n):
    t, u = B.tu(q); return mix(mix(CREMA, BIANCO, ss(60, 100, t)), (.18,.04,.04), ss(.5, .85, n.dot(B.SU))*ss(84, 94, t)*ss(12, 9, abs(q.y)/K))
B.tinge(pelo, sotto)
OC = (52, 19.5, 29)
def contorno(q, verso, fi, x): return mix(NERO, SCURO, ss(8, 24, fi))
B.occhi(OC, (.36,.91,.06), 11.6, ((.075,.036,.014), (.020,.010,.007), (.05,.035,.03)), contorno, apre=(38,30), inclina=2, iride=66, pupilla=22, colmo=.05)
B.sfera(capo(143,-1), (6.5,11.5,8.5), (.010,.009,.009), .36, 'naso')
for q in (1, -1): B.sfera(capo(148.4,0,6.6*q), (2.8,3.2,2.6), (.001,.001,.001), .9, 'narice')
# ---- le corna: diritte su dalla fronte, poi l'uncino all'indietro
NERA = materia('corna', .38, (.016,.013,.012))
def anelli(h, a): return .05*math.sin(h*95)*(1-h)**1.5
corna = [B.corno('corna', [(capo(42,38,10*q), 9.2*K), (capo(43,58,12*q), 8.6*K), (capo(43,82,15*q), 7.2*K), (capo(41,104,18*q), 6*K), (capo(34,121,21*q), 5*K), (capo(21,129,23.5*q), 4*K), (capo(8,123,25*q), 2.9*K), (capo(1,110,26*q), 1.7*K), (capo(-1,99,26.5*q), .5*K)], NERA, anelli) for q in (1, -1)]
B.insieme('corna', corna)

def verso(q, n):
    x, y, z = B.px(q); t, u = B.tu(q)
    if t > 4 and x > 700:
        if t > 128 or (t > 86 and u < -18): return None
        k = math.hypot(t-OC[0], u-OC[1])
        if k < 24 and y > 16: return None if k < 12 else (5 + .2*(k-12), (q - capo(OC[0]+3, OC[1]-1, OC[2]*(1 if q.y > 0 else -1))) - B.AV*.006, .05, .10)
        if math.hypot(t-46, u-44) < 12 and y < 24: return None
        return 7 - 2.5*ss(50, 118, t) + 6*ss(-20, -52, u)*ss(66, 20, t), -B.AV - B.SU*.15, .07, .10
    if x < 256 and z > 226: return 17, Vector((-.75, 0, -.7)), .22, .10
    if x > 668 and z < 330: return 15, Vector((-.8, 0, -.8)), .12, .13
    if y < 13 and z < 236 and x < 690: return 25, Vector((-1, 0, .30)), .30, .12            # la barba: pelo lungo e ritto lungo la schiena
    if z > 408: return None if z > 636 else (6 if z > 470 else 10, Vector((0, 0, -1)), .02, .12)
    return 17 + 10*ss(330, 400, z), Vector((-1, 0, -.35 - .9*ss(230, 370, z))), .12 + .10*ss(340, 400, z), .15
B.pelliccia(31000, verso)
B.scarto({260:(216,0),300:(190,0),350:(178,0),400:(181,388),450:(186,396),500:(189,400),550:(190,400),600:(192,0),640:(196,0),690:(0,350)})
if __name__ == '__main__':
    luci(); H = tuple(capo(58, 14)); C = (0, 0, .50)
    viste(FUORI, 'camoscio', C, 1.5, {'lato':(-math.pi/2,0,1,None),'trequarti':(-.85,.25,1,None),'dietro':(-2.35,.25,1,None),'fronte':(0,.03,.8,None),'testa':(-math.pi/2,0,.36,H),'muso':(-.62,.10,.36,H)})
    B.salva(FUORI)
