"""Il camoscio, mantello d'inverno. Corpo e zampe da una foto di profilo (Wikimedia Commons, «Gämse (Juli 2010)», specchiata), testa da «Dsc7009»; altezza alle spalle 77 cm."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zoccoli import *
FUORI = sys.argv[sys.argv.index('--') + 1]; vuota()
# La testa nella foto del corpo guarda il fotografo: le sue proporzioni vengono dall'altra foto, riportate alla stessa scala (lunga 150 pixel, 24 cm).
B = Bestia('camoscio', 625, 666, 440, (714,142), (824,232), (.96,.97,.97)); K, p, capo = B.K, B.p, B.capo
B.tronco([(247,244,306,8,0),(253,231,334,23,0),(268,214,348,36,0),(296,197,358,46,0),(330,188,355,48,.02),(370,187,358,49,.04),(420,190,374,57,.08),(475,194,387,63,.12),(530,196,392,62,.10),(576,195,391,55,.04),(614,197,383,47,0),(648,207,370,39,0),(676,226,352,29,0),(697,250,328,16,0)])
B.pezzi.append(arto('collo', [(600,286,86,45,0),(652,262,76,42,0),(690,222,61,36,0),(714,186,51,32,0),(734,162,44,31,0)], B.F, 1))
B.testa([(-20,22,46,27,0),(-6,36,56,32,0),(12,45,60,35,.03),(30,49,60,36,.05),(46,49,58,35.5,.07),(60,45,53,32.5,.05),(74,39,45,28.5,0),(86,33.5,36,25,0),(96,29.5,28,22,0),(110,24,26,19,0),(124,19,26,17.5,0),(135,14.5,26,16.5,0),(143,10,22,14,0),(149,2,14,7,0)])
B.arti([(614,240,40,14,26),(622,298,54,23,33),(612,350,50,28.5,38),(600,394,38,28,40),(597,430,30,23,39),(596,464,23.5,18.5,38),(598,494,20,18,37),(599,515,19.2,17.4,37),(600,540,14.8,14,36.5),(601,574,13.4,12.6,36),(602,606,16.6,15,36),(608,626,14.2,14.2,36),(617,652,13,15,36)],
       [(308,254,50,25,26),(322,300,66,41,33),(334,344,58,39,38),(330,384,46,32,39),(312,420,38,26,38.5),(286,450,29.5,20.5,37.5),(260,476,24.5,17.5,37),(248,498,23,17,37),(249,523,18.5,15.4,36.5),(253,560,15,13.8,36),(258,602,17,15.2,36),(266,624,14.6,14.6,36),(275,652,13,15,36)])
B.muscoli([(622,264,34,(30,17,68),-.28),(638,326,34,(31,19,38),.45),(604,356,38,(30,18,46),.25),(330,278,35,(54,23,60),.3),(318,334,41,(42,19,50),-.3),(362,346,39,(24,15,46),-.35),(238,490,37,(9,9.5,20),.25),(598,418,40,(15,18,34),0),(310,416,40,(20,18,38),.7)])
for q in (1, -1): B.pezzi += [B.pal(capo(52,30,27*q), (15,8,8), .5), B.pal(capo(62,2,25*q), (20,8,9), .3), B.pal(capo(26,-26,27*q), (22,10,28), .2)]
# la coda, corta e bruna
B.pezzi.append(arto('coda', [(262,232,12,9,0),(244,244,11,9,0),(228,260,10,8,0),(214,276,7,6,0),(206,288,3,3,0)], B.F, 1))
B.fondi(.0044, 6, [(38,-18,-58,17),(58,-18,-54,18.5),(76,-17,-46.5,17.5),(92,-15,-40,15.5),(108,-15,-37,13.6),(122,-15,-37,12.2),(135,-17,-34,8)])
B.orecchie((4,32,26), (-14,98,56), (.6,.78,.05), [(-.12,11,9),(.06,14,11),(.25,17,11),(.45,17.5,9),(.65,14.5,6.5),(.82,9.5,4),(.94,5,2),(1,1.6,.8)], (.66,.56,.42), (.17,.10,.055), (.03,.02,.016))
B.zoccoli([('a',628,36,(591,620)),('p',286,36,(247,618))], 40, 10, 29, 9.5, 11)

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
    if n.z < -.5 and z < 400 and x < 680: return 9, Vector((-1, 0, -.1)), .02, .15          # sotto il ventre corto e aderente
    if x > 668 and z < 330: return 12, Vector((-.7, 0, -.9)), .06, .13
    if y < 13 and z < 236 and x < 690: return 20, Vector((-1, 0, .22)), .20, .12            # la barba: pelo lungo e ritto lungo la schiena
    if z > 408: return None if z > 636 else (6 if z > 470 else 9, Vector((0, 0, -1)), .02, .12)
    return 15 - 4*ss(330, 380, z), Vector((-1, 0, -.35 - .7*ss(230, 360, z))), .06, .15
B.pelliccia(31000, verso)
if __name__ == '__main__':
    luci(); H = tuple(capo(58, 14)); C = (0, 0, .50)
    viste(FUORI, 'camoscio', C, 1.5, {'lato':(-math.pi/2,0,1,None),'trequarti':(-.85,.25,1,None),'dietro':(-2.35,.25,1,None),'fronte':(0,.03,.8,None),'testa':(-math.pi/2,0,.36,H),'muso':(-.62,.10,.36,H)})
    B.salva(FUORI)
