"""Il cuculo (Cuculus canorus): 33 cm, 110 g, ala chiusa 220 mm e a punta, coda 165 lunga e graduata con le macchie bianche, tarso 21, due dita avanti e due indietro.
Posato tiene le ali cadenti sotto la coda.   Uso: blender -b -P cuculo.py -- <cartella> [viste...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uccelletti as C
from uccelletti import *
S = 1.12; TESTA, CENTRO = 98, -60
GRIGIO, CHIARO, SCURO, BIANCO, NERO, OCRA = (.190,.200,.225), (.33,.345,.37), (.050,.050,.060), (.80,.79,.75), (.018,.018,.020), (.78,.40,.035)
PRI = primarie([112,117,125,136,149,163,175,180,166,112], a0=-83, a1=-18, c0=-96, c1=-98.5); SEC = secondarie(9, 104, 104, c0=-91, c1=-96.5)
MISURE = misure(S, collo_base=(30,0,4), collo=(8,8,8,8), bacino=(-22,0,2), coda_base=(-76,0,3), cerniera=(10,0,-5), timoniere=dict(n=10, l=165, largo=7), anca=(-18,14,-13), gamba=(29,39,21), palmo=3,
    dita=[(10,12,11,7),(-14,9,7,6),(166,11,9,6.5),(196,7,5,5)], ala=dict(spalla=(27,19,11), chiusa_a=(25,19,6), ossa=(33,37,40), aperta=(-18,20,-7), chiusa=(-92,64,-92), converge=.6, orlo=11, spesso=8, alula=34, strati=.0009,
    ter=[(.5,-101,-86,66,.4),(.72,-98,-88,80,.4),(.92,-97,-90,92,.5)], sec=SEC, pri=PRI))
def corpo_(x, y, z, f, n):
    r = .5+.5*math.sin(2*math.pi*((x + .22*z + 1.0*f)/6.6)); g = mix(BIANCO, (.045,.045,.050), ss(.66, .88, r)*ss(-70, -52, x)*.95); g = mix(g, (.70,.62,.46), ss(-46, -66, x)*.30)     # barre scure sottili su bianco
    c = mix(mix(GRIGIO, SCURO, .12), CHIARO, .22*f + .15*ss(-40, -70, x)); c = mix(c, g, ss(7, 1, z + 2.5*f)); return mix(c, CHIARO, ss(15, 20, x + 3*f + .12*z)*ss(16, 6, z))                                  # gola e petto grigi, tagliati netti
def capo_(t, y, a, f, n): return mix(mix(GRIGIO, CHIARO, .18 + .1*f), CHIARO, ss(6, -5, a)*.95)
def penne_(x, y, z, t, a, n):
    if t > 13: return 4, .5, .02, .05, None
    if t > -4: return 7, .45, .02, .05, None
    if t > -28: return 8.5, .42, .025, .05, None
    return (5.2, .80, .015, .02, None) if z < 6 else (17, .50, .025, .06, (CHIARO, .16))
def ala_(fila, i, n):
    tono = 1 + .10*macchia(i*7.3, (fila if isinstance(fila, int) else 5)*3.7, 2.2)
    def f(sotto, u, v):
        rach = .74 if abs(v) < .09 else 1; bar = ss(.60, .78, .5+.5*math.sin(2*math.pi*(u*8.5 - .1*abs(v))))
        if sotto:
            if fila in ('rem', 'alula'): return scala(mix((.17,.17,.18), BIANCO, (bar*.85 if v < 0 else .12*bar)*ss(.80, .62, u)), tono*rach)
            return scala(mix(BIANCO, (.10,.10,.11), ss(.62, .85, .5+.5*math.sin(2*math.pi*u*2.6))*.75), tono*rach)
        if fila in ('rem', 'alula'): ter = fila == 'rem' and i < 3; return scala(mix(mix(SCURO, GRIGIO, .55 if ter else .28), CHIARO, (ss(.8, 1, max(abs(v), u if ter else 0))*.35)), tono*rach)
        return scala(mix(mix(GRIGIO, SCURO, .28), CHIARO, .32*ss(.82, 1, max(u, abs(v)*.96))), tono*rach)
    return f
def scap_(j, i, n):
    t = 1 + .12*macchia(i*3.3, j*5.1, 7); return lambda sotto, u, v: scala(mix(mix(GRIGIO, SCURO, .22), CHIARO, .30*ss(.82, 1, max(u, abs(v)*.95))), t*(.86 if abs(v) < .1 else 1))
def coda_(i, n, a):
    def f(sotto, u, v):
        c = mix(SCURO, GRIGIO, .30); mc = ss(.20, .10, abs(((u*8) % 1) - .5))*ss(.25, .12, abs(v - (-.0 if a < .1 else .0)))*ss(.15, .25, u); mc = max(mc, ss(.20, .10, abs(((u*8) % 1) - .5))*ss(-.55, -.8, v)*(a > .1)*ss(.2, .3, u))
        c = mix(c, BIANCO, mc*.92); c = mix(c, BIANCO, ss(.955, .972, u)*.95); return scala(mix(c, CHIARO, .25) if sotto else c, 1)
    return f
SPECIE = dict(nome='cuculo', S=S, misure=MISURE, confine=(-32, -22), quante=32000, voxel=.0016, dolce=.016,
    tronco=[(-90,7.36,-1.84,5.52,0),(-78,11.04,-8.28,10.12,0),(-60,14.72,-18.4,16.1,0),(-38,18.86,-27.6,22.54,0.05),(-12,21.62,-32.2,25.76,0.06),(12,22.08,-30.36,25.3,0.05),(30,20.24,-23.92,22.08,0.02),(44,18.4,-17.02,18.4,0),(60,16.56,-11.96,15.64,0)],
    capo=[(-37.8,17.36,18.48,19.04),(-23.1,18.14,17.47,18.37),(-8.4,19.04,16.8,18.14),(2.1,19.04,15.68,17.47),(11.55,15.9,12.88,14.56),(18.38,11.2,9.63,10.98),(23.1,6.5,6.72,6.94)], muscoli=[((22,12,3),(26,14,18),.14)],
    colore_corpo=corpo_, colore_capo=capo_, penne=penne_,
    ali=dict(larga=lambda i: (6.5, 12) if i < 3 else (6, 15) if i < 12 else (5, 15.5), file=[(.0,42,15,26,1,1),(.28,25,13,28,1,1),(.46,19,11,31,1,1),(.62,15,9.5,34,1,1),(.77,12,8,38,1,1),(.90,9,6.5,42,1,1)], fessura=lambda j: (.18*ss(5.5, 8, j), .62), pelle=GRIGIO, scapolari=[(-34,34,15),(-22,34,15),(-10,31,15),(2,28,14),(14,25,13),(25,22,12)]),
    tinta_ala=ala_, tinta_scapolari=scap_, coda=dict(tinta=coda_, lunga=lambda a: 168 - 44*a**1.4, largo=lambda a: (lerp(9.5, 6.5, a), 12), punta=lambda a: (.14,), sopra=62, sotto=52, copre=lambda s, u, v: mix(BIANCO, (.06,.06,.065), ss(.7, .9, .5+.5*math.sin(2*math.pi*(u*3))) *.8) if s else mix(mix(GRIGIO, SCURO, .1), CHIARO, .3*u)),
    zampe=dict(raggi=(1.75,1.45,1.0), colore=(.74,.42,.045), unghia_colore=(.13,.085,.035), scudo=4, piuma=6.8, quante=900, coscia=[(0,5.6,4.8),(0.5,6.8,5.6),(1,8.4,6.8),(1.5,7.2,6),(1.9,4,3.7),(2.1,2.9,2.6),(2.45,1.8,1.7)], coscia_colore=lambda p, n: mix(BIANCO, (.06,.06,.065), ss(.72, .9, .5+.5*math.sin(p.z/.001/S*2*math.pi/6.5))*.85)),
    becco=dict(su=[(17,-2,3.22,4.56),(24,-2,2.4,3.23),(31,-2.4,1.92,2.38),(37,-3.7,1.52,1.44),(41.5,-5.8,0.4,0.34)], giu=[(17,-6.3,2.12,4.37),(24,-5.9,1.6,2.98),(31,-5.5,1.2,1.87),(38.5,-5.4,0.28,0.34)], colore=lambda n, t, a: mix((.022,.022,.025), (.66,.40,.06), ss(26, 19, t)*ss(-3.0, -4.6, a))),
    occhio=dict(centro=(7.56,12.43,2.91), guarda=(.36,.93,.05), raggio=5.0, colori=((.80,.42,.03), (.42,.18,.015), (.05,.03,.02)), contorno=lambda p, v, fi, x: mix((.82,.56,.05), CHIARO, ss(15, 20, fi)), altro=dict(pupilla=26, iride=50, apre=(50, 46), angolo=62)))
def costruisci(): return C.costruisci(SPECIE)
CASA = dict(alto=50, piedi=(-2,14,3.2), becc=22, schiena=2, collo=(56,52,44,34), testa=2, coda=dict(apri=4, alza=10), ala=dict(piega=1, carico=0, torci=0), zampa=dict(tarso=-48, stringe=.5, apre=3))
def posato(u, h=0., **p): return C.posato(u, CASA, h, **p)
VOLO = dict(C.VOLO, zampa=dict(femore=14, tibia=-176, tarso=-4, piede=0, stringe=.95), collo=(8,6,4,2), coda=dict(apri=10), ala=dict(alza=-4, polso=-10, carico=7, apri=.96))
RAMO = 9
FOTO = {'cuculo-profilo': ((.05,.16,.90,.96), dict(becc=42, collo=(72,66,56,44)), (-88, 2), 0, 330, (-62,0,20)), 'cuculo-ramo': ((0,.28,.80,1), dict(becc=6, collo=(30,26,22,18), testa=0, coda=dict(alza=14)), (-84, 0), -16, 270, (-8,0,40)),
        'cuculo-volo': ((.14,.02,.78,.52), dict(vola=True, becc=2, ala=dict(alza=48, polso=6, carico=3)), (-92, -14), 0, 420, (-70,0,40)), 'cuculo-sotto': ((.08,.05,.95,.72), dict(vola=True, coda=dict(apri=42), ala=dict(alza=14, polso=6)), (70, -62), 30, 560, (-60,0,0))}
if __name__ == '__main__': principale(sys.modules['__main__'], 'cuculo', 400, 610, 30)
