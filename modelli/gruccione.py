"""Il gruccione (Merops apiaster): 27 cm coi due fili della coda, 55 g, ala chiusa 150 mm, becco curvo di 38, tarso cortissimo. Ali a triangolo, timoniere centrali
allungate.   Uso: blender -b -P gruccione.py -- <cartella> [viste...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uccelletti as C
from uccelletti import *
S = 1.4; TESTA, CENTRO = 100, -30
CASTANO, RUGGINE, ORO, TURCHESE, VERDE, GIALLO, NERO, BIANCO, BLU = (.215,.060,.022), (.40,.150,.040), (.62,.47,.17), (.185,.40,.355), (.085,.235,.165), (.86,.57,.045), (.012,.012,.014), (.80,.82,.76), (.055,.205,.245)
OSSA, APERTA, SPALLA = (27,33,29), (-18,20,-6), (18,15,9); PRI = a_triangolo(OSSA, APERTA, SPALLA, 9, (76,-41), (221,-8)); SEC = secondarie(9, 53, 61, a0=-95, a1=-87, c0=-90.5, c1=-92)
MISURE = misure(S, collo_base=(20,0,3), collo=(5.5,5.5,5.5), bacino=(-14,0,1), coda_base=(-50,0,2), cerniera=(9,0,-3.5), timoniere=dict(n=12, l=92, largo=4.0, tetto=.025), anca=(-12,8,-9), gamba=(16,18,11), palmo=1.6,
    dita=[(2,7,6,4.5),(-14,5.5,4.5,3.8),(18,5,4,3.6),(180,5,3.5,4)], ala=dict(spalla=SPALLA, chiusa_a=(14,15.8,4.6), ossa=OSSA, aperta=APERTA, chiusa=(-92,64,-92), converge=.6, orlo=7.5, spesso=5.5, alula=22, strati=.0008,
    ter=[(.5,-101,-86,44,.4),(.72,-98,-88,49,.4),(.92,-97,-90,53,.5)], sec=SEC, pri=PRI))
def corpo_(x, y, z, f, n):
    dorso = mix(mix(ORO, RUGGINE, .25 + .3*f), CASTANO, ss(8, 24, x + 4*f)); dorso = mix(dorso, mix(VERDE, TURCHESE, .4), ss(-30, -44, x)); return mix(dorso, mix(mix(TURCHESE, (.42,.56,.47), .6*ss(12, -38, x)), scala(TURCHESE, 1.35), .3 + .3*f), ss(6.5, 1.5, z + 1.8*f))
def capo_(t, y, a, f, n):
    c = mix(CASTANO, TURCHESE, ss(-3, -6, a)*ss(-10, -14, t)); g = a + .16*(t-6)
    gola = ss(-1.2, -2.4, g + .2*f)*ss(-7.1, -6.3, t + .5*f + .25*max(0, -a-7)); c = mix(c, GIALLO, gola); coll = ss(3.2, 2.6, abs(t + 9.6 + .25*max(0, -a-7)))*ss(-2, -4, a); c = mix(c, NERO, coll)                       # la gola gialla chiusa dalla collana nera
    fr = ss(4.5, 8, t - .25*max(0, a-4)); c = mix(c, mix(TURCHESE, BIANCO, .35), fr*ss(0, 2, a)); c = mix(c, BIANCO, ss(10.5, 13, t)*ss(0, 2, a)*.9)
    c = mix(c, mix(TURCHESE, BIANCO, .25), ss(1.1, .5, abs(a - 5.0 + .04*abs(t-4)))*ss(-4, 1, t)*ss(4, 6, y)*.9)                                                              # il sopracciglio celeste
    return mix(c, NERO, ss(2.5, 1.7, abs(a - 1.1 + .13*(t-4)))*ss(-12, -9, t))
def penne_(x, y, z, t, a, n):
    if t > 9: return 2.9, .46, .03, .06, None
    if t > -2: return 4.6, .38, .03, .06, None
    if t > -16: return 7.5, .34, .03, .06, None
    return (13, .30, .028, .06, None) if z < 5 else (13, .34, .028, .08, None)
def nero_(i, u, v):
    """L'orlo nero lungo il bordo d'uscita: largo 9 mm sul braccio, piu' stretto verso la punta; sulle primarie gira anche sul vessillo interno, che e' quello che si vede."""
    if not isinstance(i, int): return 0
    k = ss(11, 19, i); m = (1-u)*(71 if i < 12 else lerp(71, 122, (i-12)/8)); return max(ss(lerp(10.5, 8, k), lerp(9, 6, k), m), ss(-.80, -.95, v)*ss(45, 25, m)*k)
def ala_(fila, i, n):
    tono = 1 + .12*macchia(i*7.3, (fila if isinstance(fila, int) else 5)*3.7, 2.2); ca = 1 - ss(.48, .66, i/n)                                                                 # castano sul braccio, verde azzurro sulla mano
    def f(sotto, u, v):
        rach = .74 if abs(v) < .09 else 1
        if sotto:
            if fila in ('rem', 'alula'): return scala(mix(mix((.80,.30,.065), (.42,.27,.13), ss(10, 19, i) if isinstance(i, int) else 1), (.045,.040,.040), nero_(i, u, v)), tono*rach)                                                   # sotto: rame chiaro con l'orlo nero
            return scala(mix((.70,.40,.15), (.76,.52,.28), u), tono*rach)
        if fila in ('rem', 'alula'):
            ter = fila == 'rem' and i < 3; c = mix(mix(VERDE, BLU, .85), TURCHESE, ss(.5, .95, v)*.35); c = mix(c, RUGGINE, ca*(0 if ter else .75)*ss(.86, .76, u)); return scala(mix(c, NERO, nero_(i, u, v)*(.25 if ter else .9)), tono*rach)
        if fila >= 4: return scala(mix(VERDE, TURCHESE, .25 + .3*u), tono*rach)
        return scala(mix(mix(VERDE, BLU, .4), mix(RUGGINE, CASTANO, .25 + .3*(1-u)), ca), tono*rach)
    return f
def scap_(j, i, n):
    t = 1 + .15*macchia(i*3.3, j*5.1, 7); k = i/n; return lambda sotto, u, v: scala(mix(mix(CASTANO, RUGGINE, .5 + .5*ss(0, 1, u)), mix(ORO, VERDE, .12), ss(.35, .62, k + .08*(3-j))), t*(.86 if abs(v) < .1 else 1))
def coda_(i, n, a):
    def f(sotto, u, v): c = mix(mix(VERDE, BLU, .5), TURCHESE, ss(.3, 1, v)*.4); c = mix(c, NERO, ss(.78, .86, u)*.6*(a < .05)); return scala(mix(c, (.30,.33,.31), .65) if sotto else c, .72 if abs(v) < .08 else 1)
    return f
SPECIE = dict(nome='gruccione', S=S, fine=True, mozza=lambda l: (.05, .35) if l < 62 else (lerp(.14, .34, ss(62, 115, l)), .5), misure=MISURE, confine=(-19, -13), quante=30000, voxel=.0016, dolce=.016,
    tronco=[(-58,6.2,-2.48,4.96,0),(-50,9.3,-8.68,9.3,0),(-38,13.02,-17.36,14.88,0),(-22,16.86,-24.8,20.34,0.05),(-4,19.1,-27.9,22.82,0.06),(11,19.34,-26.54,22.57,0.05),(20,18.2,-21.0,19.9,0.02),(27,15.8,-15.2,16,0),(33,12.5,-9.8,12.6,0),(37,10,-6.8,10.4,0)],
    capo=[(-22,11.76,12.6,12.81),(-13,12.81,12.18,13.02),(-4,13.23,11.34,12.81),(3,12.18,9.87,11.55),(9,9.66,7.77,9.24),(13.5,6.72,5.88,6.72),(16.5,4.3,4.62,4.73)], muscoli=[((15,8,2),(18,9.5,11.5),.14)],
    colore_corpo=corpo_, colore_capo=capo_, penne=penne_,
    ali=dict(larga=lambda i: (4.4, 7.5) if i < 3 else (4.2, 12) if i < 12 else (3.4, 17), file=[(.0,28,10,26,1,1),(.28,17,9,28,1,1),(.46,13,7.5,31,1,1),(.62,10,6.5,34,1,1),(.77,8.5,5.5,38,1,1),(.90,6.5,4.5,42,1,1)], pelle=RUGGINE, fessura=lambda j: (.0, .9), scapolari=[(-24,27,10),(-16,27,10),(-8,25,10),(0,22,9.5),(8,19,9),(16,16,8)], quante_scapolari=10),
    tinta_ala=ala_, tinta_scapolari=scap_, coda=dict(tinta=coda_, lunga=lambda a: 114 if a < .05 else 91 - 3*a, largo=lambda a: (5.2, 5.8) if a < .05 else (lerp(5.5, 3.6, a), 7.6), punta=lambda a: (.05, .66, .82) if a < .05 else (.10,), sopra=34, sotto=42, copre=lambda s, u, v: mix(TURCHESE, BIANCO, .15) if s else mix(VERDE, TURCHESE, .5)),
    zampe=dict(raggi=(1.0,.85,.5), colore=(.16,.095,.075), scudo=2.4, piuma=6, quante=500, coscia=[(0,4,3.6),(.5,4.8,4),(1,5.6,4.6),(1.5,4.6,4),(1.9,2,1.9),(2.0,1.3,1.3)], coscia_colore=lambda p, n: scala(TURCHESE, 1.15)),
    becco=dict(spigolo=1.75, su=[(13,.1,2.3,2.7),(20,.1,1.85,2.0),(29,-.4,1.45,1.45),(38,-1.9,1.1,1.0),(46,-4.1,.7,.6),(53,-6.7,.15,.12)], giu=[(13,-2.5,1.5,2.4),(20,-2.1,1.15,1.7),(29,-2.3,.9,1.2),(38,-3.4,.7,.8),(46,-5.2,.4,.45),(51.5,-6.8,.1,.1)], colore=lambda n, t, a: mix((.020,.018,.019), (.07,.062,.060), .35*ss(-.5, -3, a))),
    occhio=dict(centro=(5.0,8.55,1.2), guarda=(.36,.93,.04), raggio=3.3, colori=((.36,.030,.014), (.13,.012,.008), (.02,.015,.012)), contorno=lambda p, v, fi, x: mix((.02,.017,.016), NERO, .5), altro=dict(pupilla=25, iride=53, apre=(50, 46))))
def costruisci(): return C.costruisci(SPECIE)
CASA = dict(alto=29, piedi=(0,9,1.8), becc=46, schiena=3, collo=(44,35,22), testa=6, coda=dict(apri=2.5, alza=3), ala=dict(piega=1, carico=0), zampa=dict(tarso=-50, stringe=.5, apre=3))
def posato(u, h=0., **p): return C.posato(u, CASA, h, **p)
VOLO = dict(C.VOLO, collo=(8,6,4), coda=dict(apri=14), ala=dict(alza=7, polso=1, carico=7, apri=1.0))
RAMO = 4.5
FOTO = {'gruccione-profilo': ((.06,.04,.80,.86), dict(becc=46, testa=2), (88, 2), 0, 250, (-34,0,16)), 'gruccione-filo': ((.22,.10,.94,.98), dict(becc=52, testa=3), (76, 4), 0, 240, (-34,0,8)),
        'gruccione-volo': ((.08,.02,.56,.94), dict(vola=True, coda=dict(apri=26), ala=dict(alza=4)), (-90, -74), 0, 330, (-20,0,0)), 'gruccione-sotto': ((.04,.12,.92,.92), dict(vola=True, coda=dict(apri=9)), (0.001, -80), 180, 430, (-20,0,0))}
if __name__ == '__main__': principale(sys.modules['__main__'], 'gruccione', 300, 440, 14)
