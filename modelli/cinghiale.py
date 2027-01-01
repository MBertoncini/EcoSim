"""Il cinghiale, un maschio. Le misure vengono da un profilo con i piedi scoperti, su terra nuda (Wikimedia Commons, rapporto 1920 della New York Zoological Society, specchiato), controllate su «Wildpark Pforzheim» e «Wildschwein01». Altezza alle spalle 82 cm."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zoccoli import *
FUORI = sys.argv[sys.argv.index('--') + 1]; vuota()
B = Bestia('cinghiale', 690, 640, 430, (676,174), (892,383), (1.17,1.12,1.06)); K, p, capo = B.K, B.p, B.capo
# ---- a cuneo: spalle alte e petto profondo fra i gomiti, groppa piu' bassa e stretta, ventre che sale verso l'inguine. Le misure sono della pelle: il pelo aggiunge il resto.
B.tronco([(76,168,240,12,0),(86,142,290,32,0),(106,120,318,48,0),(136,106,332,58,0),(176,98,338,62,0),(222,93,339,62,0),(268,90,342,62,0),(318,87,356,70,0),(370,85,373,79,.02),(420,83,388,86,.05),(470,81,399,88,.05),(520,80,405,85,.03),(565,84,402,78,0),(605,94,392,70,0),(645,109,380,62,0),(688,130,362,54,0),(726,156,338,42,0),(750,184,310,26,0)])
B.pezzi.append(arto('collo', [(590,236,138,70,0),(650,243,126,66,0),(700,246,106,60,0),(735,250,84,52,0)], B.F, 1))
B.testa([(-24,56,110,50,0),(0,82,124,60,0),(24,90,124,65,.04),(46,88,118,62,.10),(66,79,110,56,.12),(86,69,100,49.5,.10),(106,60,88,45,.05),(122,54,72,41,0),(140,48.5,54,38,0),(162,43,43,34.5,0),(186,38,38,31,0),(208,34,36,29,0),(228,31.5,33,27.5,0),(243,30,31,26.5,0)])
B.arti([(566,200,50,22,46),(584,290,62,34,52),(560,372,54,38,56),(547,425,42,31,57),(543,472,32,25.5,53),(544,508,24.5,22.5,51),(546,532,23.5,21.5,50),(546,552,18.8,18,49),(546,578,16.4,15.8,48),(548,600,18.8,17.4,48),(554,613,16,16.5,48),(561,626,15,17.5,48)],
       [(138,205,58,24,34),(154,285,76,42,42),(178,352,64,44,49),(177,404,47,35,50),(157,448,35,27,49),(133,486,30,22.5,48),(118,512,26.5,20,48),(114,532,21.5,18.5,47.5),(118,558,17.8,16.4,47),(123,586,17.2,16.4,47),(127,602,17.8,17,47),(133,613,15.8,16.5,47),(141,626,15,17.5,47)])
B.muscoli([(588,214,58,(40,24,84),-.22),(604,312,58,(36,24,50),.45),(560,345,60,(42,24,50),.25),(150,238,46,(58,30,78),.25),(150,318,52,(50,28,60),-.25),(196,338,52,(30,24,54),-.35),(110,508,48,(10,11,20),.3),(540,412,58,(18,22,38),0)])
for q in (1, -1): B.pezzi += [B.pal(capo(74,52,41*q), (22,12,9), .6), B.pal(capo(70,-28,50*q), (40,14,40), .4), B.pal(capo(128,-14,31*q), (30,9,14), .55)]
B.pezzi.append(arto('coda', [(92,160,13,11,0),(74,184,9.5,9,0),(64,216,7.5,7,0),(58,255,6.5,6.5,0),(56,290,5.5,5.5,0),(56,312,3,3,0)], B.F, 1))
B.fondi(.0060, 7, [(40,-34,-118,36),(70,-32,-110,38),(98,-28,-103,37),(124,-26,-91,34),(150,-25,-78,30),(180,-24,-67,26.5),(204,-24,-58,23),(222,-26,-49,15)])
B.orecchie((8,66,48), (-10,122,66), (.66,.70,.1), [(-.14,18,12),(.06,23,14),(.25,27,14),(.45,27.5,12),(.65,24,9),(.82,17,6),(.94,9,3.5),(1,3,1.2)], (.16,.115,.085), (.055,.040,.032), (.02,.016,.014))
B.zoccoli([('a',570,48,(532,603)),('p',150,47,(111,604))], 43, 12.5, 28, 12, 14)

NERICCIO, BRUNO, GRIGIO, PAGLIA, SCURO = (.030,.022,.018), (.078,.050,.033), (.125,.095,.072), (.33,.25,.17), (.014,.012,.011)
PELLE_ = (.115,.072,.060)
def pelo(q, n):
    x, y, z = B.px(q); t, u = B.tu(q); f = B.rumore(q)
    c = mix(BRUNO, GRIGIO, .35 + .8*f); c = mix(c, NERICCIO, max(ss(150, 88, z + f*24)*.6, ss(285, 400, z + f*34)*.8))
    c = mix(c, NERICCIO, ss(24, 8, y + f*6)*ss(190, 110, z)*ss(150, 330, x)*.85)
    if x < 96 and z < 360: c = mix(c, NERICCIO, .45)
    if z > 380: c = mix(c, mix(SCURO, NERICCIO, .4 + .5*f), ss(385, 440, z))
    e = mix(BRUNO, GRIGIO, .4 + .7*f); e = mix(e, PAGLIA, max(ss(-10, -45, u + f*18)*ss(30, 60, t)*ss(150, 118, t)*.6, ss(12, 5, abs(u - (4 - (t-90)*.28)) + f*3)*ss(80, 100, t)*ss(168, 140, t)*.5))
    e = mix(e, NERICCIO, ss(30, 14, math.hypot((t-86)*.8, u-30) + f*4)*.7)
    e = mix(e, mix(NERICCIO, PELLE_, .35 + .4*f), ss(150, 190, t + f*10)); e = mix(e, PELLE_, ss(226, 238, t)*.9)
    e = mix(e, SCURO, ss(-28, -33, u)*ss(112, 124, t)*.8)
    return mix(c, e, ss(-10, 30, t + f*14)*ss(-140, -108, u + f*10))
def sotto(q, n):
    t, u = B.tu(q); return mix(mix(mix(BRUNO, PAGLIA, .28), mix(NERICCIO, PELLE_, .3), ss(96, 150, t + B.rumore(q)*10)), (.20,.045,.045), ss(.5, .85, n.dot(B.SU))*ss(108, 118, t)*ss(15, 11, abs(q.y)/K))
B.tinge(pelo, sotto)
OC = (84, 34, 43)
def contorno(q, verso, fi, x): return mix(NERO, NERICCIO, ss(8, 26, fi))
B.occhi(OC, (.50,.84,.10), 9.6, ((.060,.026,.012), (.018,.008,.006), (.05,.03,.025)), contorno, apre=(33,26), inclina=6, iride=58, pupilla=20, colmo=0)
# ---- il grugno: un disco di cartilagine, che si muove da solo
g = B.pezzi = []; r = []
for t, a, b, w in ((224,29,32,25.5),(232,31,33,27.5),(240,34,34,30),(247,35,34.5,31),(251,33,32,29),(252.5,26,26,23),(252,12,13,11)): r.append(sezione(capo(t+0, (a-b)/2), B.SU, Y, (a+b)/2*K*B.cu, (a+b)/2*K*B.cu, w*K*B.cl, 2.3))
grugno = tubo('grugno', r); liscio(grugno); grugno.data.materials.append(materia('grugno', .5, (.075,.047,.042)))
for q in (1, -1): o = B.sfera(capo(251.5,1,12*q), (2,6.5,8.5), (.004,.003,.003), .9, 'narice', .77)
# ---- zanne: quelle di sotto escono dal labbro e si incurvano in su, quelle di sopra le affilano
AVORIO = materia('dente', .32, (.80,.74,.60)); zs, zg = [], []
for q in (1, -1):
    zg.append(B.corno('zanne_giu', [(capo(178,-38,18*q), 5*K), (capo(182,-29,25*q), 4.7*K), (capo(182,-19,30*q), 4*K), (capo(176,-9,33*q), 2.7*K), (capo(167,-3,34*q), .6*K)], AVORIO, n=10))
    zs.append(B.corno('zanne_su', [(capo(164,-24,23*q), 5*K), (capo(165,-29,28*q), 4.8*K), (capo(165,-26,31.5*q), 3.6*K), (capo(163,-20,33*q), 1*K)], AVORIO, n=10))
B.insieme('zanne_giu', zg); B.insieme('zanne_su', zs)

def verso(q, n):
    x, y, z = B.px(q); t, u = B.tu(q)
    if t > 20 and x > 700:
        if t > 224 or (t > 130 and u < -30): return None
        k = math.hypot(t-OC[0], u-OC[1])
        if k < 24 and y > 22: return None if k < 11 else (7 + .3*(k-11), (q - capo(OC[0]+3, OC[1]-1, OC[2]*(1 if q.y > 0 else -1))) - B.AV*.006, .08, .16)
        if t > 146: return 9 - 4*ss(150, 215, t), -B.AV, .06, .2
        g = ss(0, -55, u); return 17 + 20*g, -B.AV - B.SU*(.3 + .7*g), .13 + .12*g, .24
    if x > 640 and z > 110 and y > 20: return 27, Vector((-.85, 0, -.7)), .10, .24
    if x < 92: return (24 if z > 260 else 17), Vector((-.3, 0, -1)), .10, .2
    if z > 415: return None if z > 612 else (11 + 6*ss(470, 420, z), Vector((-.15, 0, -1)), .05, .18)
    if n.z < -.55: return 13, Vector((-1, 0, -.1)), .03, .2                        # sotto il ventre il pelo e' corto e aderente
    return 31 - 12*ss(310, 390, z), Vector((-1, 0, -.30 - .6*ss(180, 360, z))), .07 - .03*ss(330, 390, z), .24
B.pelliccia(43000, verso, 1300, .5)
# ---- la cresta: setole lunghe e ritte dalla fronte a meta' schiena, su un pezzo a parte che si puo' alzare
rnd = random.Random(3); V, FF, C = [], [], []; sup = [(v.co.x/K+B.cx, v.co.z) for v in B.corpo.data.vertices if abs(v.co.y) < 6*K and v.normal.z > .2]
def dorso(x): return max((z for a, z in sup if abs(a-x) < 5), default=None)
for _ in range(1500):
    x = rnd.uniform(225, 742); z = dorso(x)
    if z is None: continue
    y = rnd.gauss(0, 11); l = (15 + 21*ss(230, 360, x)*ss(760, 690, x))*(.7+.5*rnd.random()); inc = rnd.uniform(.55, 1.0); b_ = Vector(((x-B.cx)*K, y*K, z - 7*K - abs(y)*.12*K)); d = Vector((-inc, y*.012, .85)).normalized(); la = Vector((-d.z*.25, 1, 0)).normalized() if rnd.random() < .5 else Vector((d.z, .3, inc)).normalized(); h = l*.055*K; q0 = len(V)
    V += [b_ - la*h, b_ + la*h, b_ + d*l*.55*K - la*h*.8, b_ + d*l*.55*K + la*h*.8, b_ + (d + Vector((-.22,0,-.10)))*l*K]; FF += [(q0,q0+1,q0+3,q0+2),(q0+2,q0+3,q0+4)]
    c = mix(SCURO, NERICCIO, rnd.random()); C += [c, c, c, c, mix(c, PAGLIA, .28*rnd.random())]
me = bpy.data.meshes.new('cresta'); me.from_pydata([tuple(q) for q in V], [], FF); me.update(); o = bpy.data.objects.new('cresta', me); bpy.context.collection.objects.link(o)
at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for j, q in enumerate(C): at.data[j].color = (*q, 1)
liscio(o); me.normals_split_custom_set_from_vertices([(0, .3*(1 if q[1] > 0 else -1), .95) for q in V]); me.materials.append(B.pelo)
if __name__ == '__main__':
    luci(); H = tuple(capo(118, 4)); C = (.03, 0, .42)
    viste(FUORI, 'cinghiale', C, 1.55, {'lato':(-math.pi/2,0,1,None),'trequarti':(-.85,.25,1,None),'dietro':(-2.35,.25,1,None),'fronte':(0,.03,.8,None),'testa':(-math.pi/2,0,.42,H),'muso':(-.62,.10,.42,H)})
    B.salva(FUORI)
