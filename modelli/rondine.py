"""La rondine riparia, o topino (Riparia riparia): 12,5 cm, 14 g, ala chiusa 105 mm, coda 51 poco forcuta, tarso 11. Bruna sopra, bianca sotto, con la banda
bruna sul petto; ali lunghe a falce e becco corto e largo.   Uso: blender -b -P rondine.py -- <cartella> [viste...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uccelletti as C
from uccelletti import *
S = 2.5; TESTA, CENTRO = 42, -18
BRUNO, SABBIA, SCURO, BIANCO, NERO = (.170,.111,.070), (.34,.245,.165), (.046,.034,.026), (.78,.75,.70), (.018,.014,.012)
PRI = primarie([37,40,45,52,61,70,79,86,87], a0=-84, a1=-26, c0=-92, c1=-92.5); SEC = secondarie(6, 37, 37, c0=-90, c1=-92)
MISURE = misure(S, collo_base=(10,0,1), collo=(3.7,3.7,3.7), bacino=(-8,0,.5), coda_base=(-30,0,1), cerniera=(4,0,-1.8), timoniere=dict(n=12, l=48, largo=2.2, tetto=.03), anca=(-7,5,-5), gamba=(9,15,11), palmo=1.2,
    dita=[(3,4.5,3.5,3.6),(-26,3.6,3,3.2),(32,3.8,3.2,3.2),(178,3.6,2.6,3.8)], ala=dict(spalla=(10,8,4), chiusa_a=(6.5,8.8,3.4), ossa=(13,19,17), aperta=(-18,24,-10), chiusa=(-90,64,-91), converge=1.5, orlo=4.5, spesso=3.2, alula=13, strati=.0008,
    ter=[(.5,-101,-86,19,.4),(.72,-98,-88,24,.4),(.92,-97,-90,30,.5)], sec=SEC, pri=PRI))
def corpo_(x, y, z, f, n):
    g = mix(BIANCO, scala(SABBIA, 1.6), ss(7, 13, y)*.35 + .08*f); c = mix(BRUNO, g, ss(3.0, -1.4, z + 1.6*f + 6*ss(3, 11, x))); b = ss(4.6, 6.2, x + 1.2*f - .35*max(0, 4-y))*ss(14.4, 13.0, x + 1.0*f - .25*max(0, 4-y))
    return mix(c, mix(BRUNO, SABBIA, .25), b*ss(7, 4, z))                                                                         # la banda sul petto
def capo_(t, y, a, f, n):
    c = mix(BRUNO, SCURO, .18 + .35*ss(5, 10, t)*ss(-2, 1, a)); c = mix(c, scala(SABBIA, .95), ss(1.5, -3, a)*ss(-10, 0, t)*.45)          # guancia un po' piu' chiara
    return mix(c, BIANCO, ss(-3.6, -4.8, a + .38*max(0, -t-3) + .5*f)*ss(-12, -10, t))
def penne_(x, y, z, t, a, n):
    if t > 7: return 1.9, .5, .04, .07, None
    if t > 0: return 2.9, .42, .04, .07, None
    if t > -8: return 4.6, .36, .035, .06, None
    return (8.5, .30, .03, .05, None) if z < 2 else (7.5, .44, .03, .08, (SABBIA, .55))
def ala_(fila, i, n):
    tono = 1 + .12*macchia(i*7.3, (fila if isinstance(fila, int) else 5)*3.7, 2.2)
    def f(sotto, u, v):
        rach = .72 if abs(v) < .1 else 1
        if sotto: return scala(mix((.17,.145,.125), (.30,.255,.22), ss(0, -.9, v)) if fila in ('rem', 'alula') else mix(BRUNO, SABBIA, .15), tono*rach)
        if fila in ('rem', 'alula'): ter = fila == 'rem' and i < 3; return scala(mix(mix(SCURO, BRUNO, .5 if ter else .12), SABBIA, (ss(.6, 1, max(abs(v), 0 if not ter else ss(.9, 1, u)))*.45 if ter else ss(.7, 1, v)*.25)), tono*rach)
        return scala(mix(mix(BRUNO, SCURO, .30), scala(SABBIA, 1.5), .95*ss(.80, .95, max(u, abs(v)*.95))), tono*rach)
    return f
def scap_(j, i, n):
    t = 1 + .16*macchia(i*3.3, j*5.1, 7); return lambda sotto, u, v: scala(mix(BRUNO, scala(SABBIA, 1.4), .9*ss(.80, .95, max(u, abs(v)*.9))), t*(.88 if abs(v) < .1 else 1))
def coda_(i, n, a):
    def f(sotto, u, v): c = mix(mix(SCURO, BRUNO, .35), SABBIA, ss(.7, 1, v)*.35); return scala(mix(c, SABBIA, .35) if sotto else c, .72 if abs(v) < .08 else 1)
    return f
SPECIE = dict(nome='rondine', S=S, fine=True, mozza=(.30, .45), misure=MISURE, confine=(-7.5, -4), quante=28000, voxel=.0015,
    tronco=[(-39,3.0,-.5,2.2,0),(-34,4.3,-3,4.0,0),(-28,6.0,-6.6,6.4,0),(-21,7.84,-10.75,9.41,0),(-12,10.42,-15.01,12.99,0.04),(-2,12.1,-17.25,15.01,0.05),(7,12.54,-17.02,15.12,0.04),(13,11.9,-14.4,13.6,0.02),(19,10.7,-11.4,11.3,0),(24,8.2,-7.6,8.8,0)],
    capo=[(-12.99,10.2,12.2,11.2),(-7.91,11.1,11.9,11.6),(-2.26,11.35,9.59,11.58),(3.39,10.06,7.96,10.53),(7.46,7.49,6.2,8.42),(9.94,4.91,4.56,6.08),(11.53,2.81,3.28,4.21)], muscoli=[((9,5,1),(11,6.5,7.5),.12)],
    colore_corpo=corpo_, colore_capo=capo_, penne=penne_,
    ali=dict(larga=lambda i: (2.6, 4.6) if i < 3 else (2.6, 7.6) if i < 9 else (2.3, 11), file=[(.0,15,6.4,24,1,1),(.28,9.5,5.4,26,1,1),(.46,7.5,4.6,29,1,1),(.62,6,4,32,1,1),(.77,5,3.5,36,1,1),(.90,3.8,2.8,40,1,1)], pelle=BRUNO, fessura=lambda j: (.10, .85), scapolari=[(-14,13,6.5),(-9,13,6.5),(-4,12,6.5),(1,11,6),(6,10,6),(10,9,5.5)]),
    tinta_ala=ala_, tinta_scapolari=scap_, coda=dict(tinta=coda_, lunga=lambda a: 47 + 8*a**1.5, largo=lambda a: (lerp(4, 2.2, a), 5.4), punta=lambda a: (lerp(.10, .24, a),), sopra=16, sotto=26, copre=lambda s, u, v: BIANCO if s else mix(BRUNO, SABBIA, .3*u)),
    zampe=dict(raggi=(.60,.48,.34), colore=(.085,.055,.042), scudo=1.8, piuma=4, quante=450, coscia=[(0,2.6,2.3),(.5,3,2.6),(1,3.4,2.8),(1.5,2.6,2.2),(1.9,1.2,1.1),(2.0,.9,.8)], coscia_colore=lambda p, n: mix(BIANCO, SABBIA, .3)),
    becco=dict(spigolo=1.9, su=[(8,-.7,1.2,3.4),(11,-.8,1.05,2.6),(13.4,-1.0,.8,1.6),(15.4,-1.45,.45,.7),(16.4,-1.9,.12,.15)], giu=[(8,-2.3,.7,3.1),(11,-2.1,.6,2.3),(13.4,-1.95,.45,1.3),(15.8,-1.95,.12,.2)], colore=lambda n, t, a: mix(NERO, (.06,.045,.035), .4)),
    setole=((9.6,.2,2.6), 1.6, NERO), occhio=dict(centro=(3.7,7.3,1.5), guarda=(.40,.91,.06), raggio=3.5, colori=((.028,.016,.011), (.010,.006,.005), (.02,.015,.012)), contorno=lambda p, v, fi, x: mix(NERO, scala(BRUNO, .6), ss(4, 16, fi)), altro=dict(pupilla=33, iride=56, apre=(52, 48))))
def costruisci(): return C.costruisci(SPECIE)
CASA = dict(alto=19, piedi=(1,5.5,.9), becc=34, schiena=2, collo=(32,26,18), testa=0, coda=dict(apri=2, alza=4), ala=dict(piega=1, carico=0), zampa=dict(tarso=-42, stringe=.45, apre=3))
def posato(u, h=0., **p): return C.posato(u, CASA, h, **p)
VOLO = dict(C.VOLO, coda=dict(apri=12), ala=dict(alza=4, polso=-4, carico=7, apri=1))
RAMO = 3
FOTO = {'topino-profilo': ((.28,.20,.90,.78), dict(becc=27, collo=(26,21,14)), (90, 2), 0, 150, (-28,0,17)), 'topino-ramo': ((.42,.36,.98,.90), dict(becc=38), (82, 2), 0, 130, (-20,0,18)),
        'topino-volo': ((.28,.25,.75,.68), dict(vola=True, becc=-4, rollio=-18, ala=dict(alza=34, polso=10, carico=4, piega=.10)), (-70, -8), 0, 190, (-10,0,18)), 'topino-sotto': ((.10,.02,.72,.98), dict(vola=True), (-88, -78), -14, 250, (-14,0,0))}
if __name__ == '__main__': principale(sys.modules['__main__'], 'rondine', 150, 300, 18)
