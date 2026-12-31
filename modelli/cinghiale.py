"""Il cinghiale, un maschio. Le misure vengono da una foto di profilo (Wikimedia Commons, «Locha», specchiata); le zampe, nell'erba, da «Sus scrofa, Lodz (js)03». Altezza alle spalle 82 cm."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zoccoli import *
FUORI = sys.argv[sys.argv.index('--') + 1]; vuota()
B = Bestia('cinghiale', 690, 640, 430, (700,190), (936,322)); K, p, capo = B.K, B.p, B.capo
# ---- a cuneo: spalle alte e profonde, groppa stretta e bassa. Le misure sono della pelle: le setole aggiungono il resto.
B.tronco([(80,205,345,16,0),(92,172,388,48,0),(118,140,405,72,0),(155,116,412,88,0),(205,98,424,99,.03),(260,90,440,108,.08),(320,86,452,115,.12),(380,82,462,119,.12),(440,78,468,120,.10),(500,76,470,116,.06),(560,78,462,108,.03),(615,84,440,97,0),(665,96,408,84,0),(710,116,372,66,0),(740,150,340,40,0)])
B.pezzi.append(arto('collo', [(600,268,168,96,0),(660,250,140,84,0),(704,238,118,72,0),(736,236,98,60,0)], B.F, 1))
B.testa([(-24,56,110,54,0),(0,82,124,64,0),(24,90,124,67,.04),(46,87,118,63,.10),(66,76,110,56,.12),(86,64,100,49,.10),(106,54,82,43,.05),(122,47,60,38,0),(140,41,45,34.5,0),(162,35,38,30,0),(186,30,36,26.5,0),(208,26.5,33,25,0),(228,25,30,24.5,0),(243,24.5,28,23.5,0)])
B.arti([(590,270,58,24,44),(590,345,68,36,58),(584,405,52,38,64),(572,450,36,31,65),(568,485,27,24,63),(570,515,21.5,20,61),(571,538,20.5,19.5,60),(571,562,16,15.6,60),(572,585,17.5,16.5,60),(578,602,15.5,16,60),(585,624,14.5,17,60)],
       [(140,235,58,32,42),(158,300,76,52,54),(172,360,66,50,62),(166,410,48,40,64),(145,450,35,29,63),(118,486,27,21.5,62),(102,512,23,19,61),(102,534,19,17.5,61),(108,562,15.6,15,61),(113,585,17.4,16.4,61),(120,603,15.4,16,61),(129,624,14.5,17,61)])
B.muscoli([(596,220,72,(52,22,92),-.25),(618,330,66,(40,24,54),.4),(572,380,68,(40,22,52),.2),(172,250,70,(66,26,80),.25),(156,330,70,(54,24,62),-.25),(208,345,72,(32,22,58),-.35),(92,505,61,(10,10,22),.3)])
for q in (1, -1): B.pezzi += [B.pal(capo(74,52,41*q), (22,12,9), .6), B.pal(capo(70,-28,50*q), (40,14,40), .4), B.pal(capo(128,-14,31*q), (30,9,14), .55)]
B.pezzi.append(arto('coda', [(88,200,13,11,0),(72,222,10,9,0),(62,255,8,7.5,0),(56,295,7,7,0),(54,330,6,6,0),(54,352,3,3,0)], B.F, 1))
B.fondi(.0064, 10, [(40,-34,-118,36),(70,-32,-108,38),(98,-28,-92,34),(124,-26,-74,29),(150,-25,-60,24.5),(180,-24,-51,21.5),(204,-24,-46,18),(220,-26,-40,11)])
B.orecchie((8,66,48), (0,150,74), (.72,.62,.1), [(-.12,18,12),(.06,24,15),(.25,28,15),(.45,28,12),(.65,23,9),(.82,15,5.5),(.94,8,3),(1,2.5,1)], (.16,.115,.085), (.055,.040,.032), (.02,.016,.014))
B.zoccoli([('a',594,60,(556,604)),('p',138,61,(98,605))], 42, 12, 27, 11.5, 15)

NERICCIO, BRUNO, GRIGIO, PAGLIA, SCURO = (.030,.022,.018), (.078,.050,.033), (.125,.095,.072), (.33,.25,.17), (.014,.012,.011)
PELLE_ = (.20,.125,.105)
def pelo(q, n):
    x, y, z = B.px(q); t, u = B.tu(q); f = B.rumore(q)
    c = mix(BRUNO, GRIGIO, .35 + .8*f); c = mix(c, NERICCIO, max(ss(150, 88, z + f*24)*.6, ss(390, 455, z + f*30)*.75))
    c = mix(c, NERICCIO, ss(24, 8, y + f*6)*ss(190, 110, z)*ss(150, 330, x)*.85)
    if x < 96 and z < 360: c = mix(c, NERICCIO, .45)
    if z > 425: c = mix(c, mix(SCURO, NERICCIO, .4 + .5*f), ss(425, 480, z))
    e = mix(BRUNO, GRIGIO, .4 + .7*f); e = mix(e, PAGLIA, max(ss(-10, -45, u + f*18)*ss(30, 60, t)*ss(150, 118, t)*.6, ss(12, 5, abs(u - (4 - (t-90)*.28)) + f*3)*ss(80, 100, t)*ss(168, 140, t)*.5))
    e = mix(e, NERICCIO, ss(30, 14, math.hypot((t-86)*.8, u-30) + f*4)*.7)
    e = mix(e, mix(NERICCIO, PELLE_, .35 + .4*f), ss(150, 190, t + f*10)); e = mix(e, PELLE_, ss(226, 238, t)*.9)
    e = mix(e, SCURO, ss(-28, -33, u)*ss(112, 124, t)*.8)
    return mix(c, e, ss(-10, 30, t + f*14)*ss(-140, -108, u + f*10))
def sotto(q, n):
    t, u = B.tu(q); return mix(mix(BRUNO, NERICCIO, ss(110, 150, t)), (.20,.045,.045), ss(.5, .85, n.dot(B.SU))*ss(108, 118, t)*ss(15, 11, abs(q.y)/K))
B.tinge(pelo, sotto)
OC = (84, 34, 43)
def contorno(q, verso, fi, x): return mix(NERO, NERICCIO, ss(8, 26, fi))
B.occhi(OC, (.50,.84,.10), 9.6, ((.060,.026,.012), (.018,.008,.006), (.05,.03,.025)), contorno, apre=(33,26), inclina=6, iride=58, pupilla=20, colmo=0)
# ---- il grugno: un disco di cartilagine, che si muove da solo
g = B.pezzi = []; r = []
for t, a, b, w in ((224,23,28,22),(232,27,30,25),(240,31,33,28.5),(247,32,34,29.5),(251,30,32,28),(252.5,23,26,21),(252,10,12,9)): r.append(sezione(capo(t+0, (a-b)/2), B.SU, Y, (a+b)/2*K, (a+b)/2*K, w*K, 2.3))
grugno = tubo('grugno', r); liscio(grugno); grugno.data.materials.append(materia('grugno', .5, (.115,.070,.062)))
for q in (1, -1): o = B.sfera(capo(251.5,-1,10.5*q), (3.2,6,9), (.004,.003,.003), .9, 'narice')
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
    if x > 640 and z > 110 and y > 20: return 30, Vector((-.85, 0, -.7)), .14, .24
    if x < 92: return (26 if z > 300 else 20), Vector((-.3, 0, -1)), .16, .2
    if z > 470: return None if z > 612 else (11, Vector((-.15, 0, -1)), .07, .18)
    return 36 + 16*ss(330, 450, z), Vector((-1, 0, -.35 - .9*ss(180, 400, z))), .11 + .10*ss(400, 460, z), .24
B.pelliccia(43000, verso, 1300, .5)
# ---- la cresta: setole lunghe e ritte dalla fronte a meta' schiena, su un pezzo a parte che si puo' alzare
rnd = random.Random(3); V, FF, C = [], [], []; sup = [(v.co.x/K+B.cx, v.co.z) for v in B.corpo.data.vertices if abs(v.co.y) < 6*K and v.normal.z > .2]
def dorso(x): return max((z for a, z in sup if abs(a-x) < 5), default=None)
for _ in range(1500):
    x = rnd.uniform(225, 742); z = dorso(x)
    if z is None: continue
    y = rnd.gauss(0, 11); l = (20 + 24*ss(230, 360, x)*ss(760, 690, x))*(.7+.5*rnd.random()); inc = rnd.uniform(.55, 1.0); b_ = Vector(((x-B.cx)*K, y*K, z - 7*K - abs(y)*.12*K)); d = Vector((-inc, y*.012, .85)).normalized(); la = Vector((-d.z*.25, 1, 0)).normalized() if rnd.random() < .5 else Vector((d.z, .3, inc)).normalized(); h = l*.055*K; q0 = len(V)
    V += [b_ - la*h, b_ + la*h, b_ + d*l*.55*K - la*h*.8, b_ + d*l*.55*K + la*h*.8, b_ + (d + Vector((-.22,0,-.10)))*l*K]; FF += [(q0,q0+1,q0+3,q0+2),(q0+2,q0+3,q0+4)]
    c = mix(SCURO, NERICCIO, rnd.random()); C += [c, c, c, c, mix(c, PAGLIA, .28*rnd.random())]
me = bpy.data.meshes.new('cresta'); me.from_pydata([tuple(q) for q in V], [], FF); me.update(); o = bpy.data.objects.new('cresta', me); bpy.context.collection.objects.link(o)
at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for j, q in enumerate(C): at.data[j].color = (*q, 1)
liscio(o); me.normals_split_custom_set_from_vertices([(0, .3*(1 if q[1] > 0 else -1), .95) for q in V]); me.materials.append(B.pelo)
B.scarto({100:(158,0),150:(116,0),200:(97,0),260:(90,440),320:(86,452),380:(82,462),440:(78,468),500:(76,0),560:(78,0),620:(86,0),800:(196,345),850:(236,344),880:(262,342)}, 3.5)
if __name__ == '__main__':
    luci(); H = tuple(capo(118, 14)); C = (0, 0, .42)
    viste(FUORI, 'cinghiale', C, 1.55, {'lato':(-math.pi/2,0,1,None),'trequarti':(-.85,.25,1,None),'dietro':(-2.35,.25,1,None),'fronte':(0,.03,.8,None),'testa':(-math.pi/2,0,.42,H),'muso':(-.62,.10,.42,H)})
    B.salva(FUORI)
