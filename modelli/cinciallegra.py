"""La cinciallegra (Parus major): 14 cm, 18 g, ala chiusa 75 mm, coda 62, tarso 20, becco 11. Misure da manuale, proporzioni da foto di profilo
con le piume aderenti (vedi foto-uccelletti.md).   Uso: blender -b -P cinciallegra.py -- <cartella> [viste...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uccelletti as C
from uccelletti import *
S = 2.6; TESTA, CENTRO = 52, -26
NERO, BIANCO, GIALLO, MUSCHIO, ARDESIA, AZZURRO, SCURO = (.010,.012,.018), (.80,.81,.79), (.60,.50,.145), (.165,.165,.066), (.115,.150,.185), (.27,.36,.43), (.028,.032,.040)
PRI = primarie([45,46,48,50,53,55.5,57,56.5,52,33], a0=-82, a1=6, c0=-91.5, c1=-93); SEC = secondarie(6, 46, 45, c0=-90, c1=-90)
MISURE = misure(S, collo_base=(11,0,1.5), collo=(3.2,3.2,3.2), bacino=(-9,0,1), coda_base=(-30,0,1), cerniera=(5,0,-2.6), timoniere=dict(n=12, l=57, largo=3.0, tetto=.05), anca=(-8,6.5,-5), gamba=(14,25,19.5), palmo=1.6,
    dita=[(4,7,6,5),(-28,5,4.5,4),(34,6,5,4),(180,5.5,4,6.5)], ala=dict(spalla=(11,9,5), chiusa_a=(3.5,9.2,3.6), ossa=(15,18.5,17), chiusa=(-92,61,-92), orlo=5.5, spesso=4, alula=13,
    ter=[(.5,-101,-84,31,.4),(.72,-98,-87,37,.4),(.92,-97,-89,42,.5)], sec=SEC, pri=PRI))

def corpo_(x, y, z, f, n):
    c = mix(ARDESIA, MUSCHIO, ss(-26, -12, x)); c = mix(c, scala(GIALLO, 1.25), ss(13, 19, x)*ss(2, 6, z)*.5)                        # dorso verde, groppone azzurro, nuca chiara
    g = mix(GIALLO, scala(GIALLO, .78), .5 + .6*f); g = mix(g, (.66,.63,.46), ss(-16, -27, x))                                        # ventre giallo, bianco sporco in fondo
    c = mix(c, g, ss(4.5, -.5, z + 1.6*f)); w = lerp(3.0, 5.6, ss(4, -14, x)) if x < 8 else lerp(3.0, 4.2, ss(4, 14, x))                                # la cravatta nera: stretta sullo sterno, larga fra le zampe
    return mix(c, NERO, ss(w+.8, w-.8, y + f)*ss(-2, -5, z)*ss(-30, -25, x))
GUANCIA = [(9.8,-2.3),(6.5,-1.3),(3.2,-1.1),(.6,.6),(-4,3.0),(-9,4.2),(-11.6,3.2),(-12.2,-1.5),(-11.4,-6.4),(-8.5,-9.4),(-4.5,-9.2),(3,-6.0)]
def dentro_(P, x, y):
    """Quanto si e' dentro un contorno, in mm: meno di zero fuori."""
    d, s = 1e9, False
    for (x0, y0), (x1, y1) in zip(P, P[1:] + P[:1]):
        k = min(1, max(0, ((x-x0)*(x1-x0) + (y-y0)*(y1-y0))/((x1-x0)**2 + (y1-y0)**2))); d = min(d, math.hypot(x-x0-k*(x1-x0), y-y0-k*(y1-y0))); s ^= (y0 > y) != (y1 > y) and x < (x1-x0)*(y-y0)/(y1-y0) + x0
    return d if s else -d
def capo_(t, y, a, f, n):
    c = NERO; w = lerp(8.5, 4.2, ss(2, -9, t)); c = mix(c, GIALLO, ss(w-.6, w+.8, y + f)*ss(-12.2, -13.4, a)*ss(3, -1, t)); c = mix(c, BIANCO, ss(-.35, .35, dentro_(GUANCIA, t, a) + .5*f)*ss(3.0, 5.0, y))                                 # la guancia bianca: un triangolo dalla bocca alla nuca
    return mix(c, scala(GIALLO, 1.15), ss(-9, -12.5, t)*ss(2, 5, a)*ss(4.5, 2, y)*.75)
def penne_(x, y, z, t, a, n):
    if t > 9.2: return 2.2, .5, .04, .10, None
    if t > 2: return 3.2, .42, .04, .10, None
    if t > -12: return 3.4, .42, .035, .07, None
    return (9.5, .30, .03, .06, None) if z < 3 else (8.5, .34, .03, .08, None)
def ala_(fila, i, n):
    tono = 1 + .12*macchia(i*7.3, (fila if isinstance(fila, int) else 5)*3.7, 2.2)
    def f(sotto, u, v):
        rach = .7 if abs(v) < .1 else 1
        if sotto: return scala(mix((.30,.32,.33), (.62,.63,.60), ss(-.2, -.9, v) if fila in ('rem', 'alula') else .7), tono*rach)
        if fila in ('rem', 'alula'):
            ter = fila == 'rem' and i < 3; v = abs(v) if ter else v; c = mix(SCURO, ARDESIA, .2); orlo = BIANCO if ter else mix(AZZURRO, BIANCO, .15 + .5*(i > 9 and u > .55))
            return scala(mix(c, orlo, ss(.88 if ter else .84, .95, v)*.85*ss(1.0, .9, u*(0 if ter else 1)) + (.7*ss(.982, 1, u) if ter else 0)), tono*rach)
        if fila == 0: return scala(mix(mix(ARDESIA, SCURO, .35), BIANCO, ss(.70, .78, u)), 1)                                             # la barra bianca: le punte delle grandi copritrici
        return scala(mix(mix(ARDESIA, SCURO, .25), AZZURRO, .55*ss(.6, .95, max(u, abs(v)))), tono*rach)
    return f
def scap_(j, i, n):
    t = 1 + .2*macchia(i*3.3, j*5.1, 7); return lambda sotto, u, v: scala(mix(MUSCHIO, mix(ARDESIA, MUSCHIO, .55), ss(.4, 1, u)*(j < 1)), t*(.85 if abs(v) < .1 else 1))
def coda_(i, n, a):
    def f(sotto, u, v):
        c = mix(SCURO, ARDESIA, .45 if a < .1 else .2); c = mix(c, AZZURRO, ss(.55, .95, v)*.8); c = mix(c, BIANCO, ss(.25, .5, v) if a > .95 else ss(.94, .98, u)*ss(.8, .9, a)*.9); return scala(mix(c, (.3,.33,.35), .45) if sotto else c, .7 if abs(v) < .08 else 1)
    return f
SPECIE = dict(nome='cinciallegra', S=S, fine=True, mozza=(.34, .45), misure=MISURE, confine=(-16.5, -13.5), quante=30000,
    tronco=[(-46,3.5,-.4,2.5,0),(-40,5.2,-3,4.6,0),(-34,7.1,-7.4,7.3,0),(-26,9.5,-12.9,10.4,0),(-15,12.3,-18.5,14,.05),(-3,14.2,-21.0,16.2,.06),(7,14.6,-20.4,16.2,.05),(14,13.9,-18.0,14.3,.02),(19.5,11.8,-13.4,12,0),(24,8.5,-8.8,9.2,0)],
    capo=[(-14.5,9.6,14.6,11),(-9,11.6,14.2,11.8),(-2.5,12.4,12.0,11.7),(4,11.5,9.4,10.5),(8.6,9.0,7.5,8.2),(11.4,6.0,5.4,5.5),(13.4,3.4,3.7,3.3)], muscoli=[((9,6,2),(12,7,8.5),.15)],
    colore_corpo=corpo_, colore_capo=capo_, penne=penne_,
    ali=dict(larga=lambda i: (3.0, 5.2) if i < 3 else (3.0, 7.0) if i < 9 else (2.3, 7.0), file=[(.0,18,7.0,22,1,1),(.28,10.5,6,24,1,1),(.46,8.5,5,27,1,1),(.62,7,4.4,30,1,1),(.77,6,4,34,1,1),(.90,4.5,3.2,38,1,1)], fessura=lambda j: (.12*ss(4.5, 7, j), .62), pelle=ARDESIA, cala=.16, scapolari=[(-11,13,6),(-6,13,6),(-1,12,6),(4,11,6),(9,10,5.5)]),
    tinta_ala=ala_, tinta_scapolari=scap_, coda=dict(tinta=coda_, lunga=lambda a: 57 - 2.5*(1-a) - 1.5*a, largo=lambda a: (lerp(4.2, 2.4, a), 5.2), punta=lambda a: (.18,), sopra=26, sotto=33, copre=lambda s, u, v: mix((.62,.62,.52), BIANCO, .5) if s else mix(ARDESIA, AZZURRO, .3*u)),
    zampe=dict(raggi=(.82,.62,.42), colore=(.135,.165,.20), scudo=2.2, piuma=5, coscia=[(0,3.2,2.7),(.5,4,3.3),(1,4.8,3.9),(1.4,4.2,3.4),(1.75,2.6,2.2),(1.98,1.3,1.2),(2.05,1,1)], coscia_colore=lambda p, n: mix((.60,.57,.40), NERO, .15 + .3*macchia(p.x*80, p.y*80, p.z*80))),
    becco=dict(su=[(10.5,-.9,2.3,2.3),(14,-1.0,2.0,1.75),(17.3,-1.35,1.45,1.15),(19.7,-1.9,.85,.6),(21.2,-2.5,.2,.15)], giu=[(10.5,-3.5,1.35,2.0),(14,-3.3,1.2,1.5),(17.3,-3.0,.85,.9),(20.3,-2.7,.2,.2)], colore=lambda n, t, a: mix((.022,.024,.030), (.16,.18,.21), ss(-1.6, -2.3, a)*.5 if n == 'becco' else .25)),
    setole=((11.6,.6,2.8), 3.4, NERO), occhio=dict(centro=(5.2,7.3,1.9), guarda=(.28,.95,.10), raggio=3.35, colori=((.035,.020,.014), (.012,.008,.007), (.02,.015,.012)), contorno=lambda p, v, fi, x: mix((.010,.010,.012), NERO, ss(0, 10, fi)), altro=dict(pupilla=32, iride=54)))
def costruisci(): return C.costruisci(SPECIE)
CASA = dict(alto=31, piedi=(4,7.5,1.3), becc=24, schiena=2, collo=(26,23,16), testa=0, coda=dict(apri=8, alza=6), ala=dict(piega=1, carico=0), zampa=dict(tarso=-62, stringe=.35, apre=3))
def posato(u, h=0., **p): return C.posato(u, CASA, h, **p)
VOLO = dict(C.VOLO, zampa=dict(femore=-8, tibia=-172, tarso=-6, piede=0, stringe=.95))
RAMO = 5
FOTO = {'cincia-profilo': ((.22,.28,1,.90), dict(becc=10, piedi=(2,7.5,1.3), alto=32, coda=dict(alza=16, apri=6), testa=-6, collo=(12,9,4)), (88, 7), 0, 160, (-27,0,31)),
        'cincia-ramo': ((.38,.28,.96,.86), dict(becc=32, testa=-2, coda=dict(alza=2), gira=6), (80, 2), 0, 148, (-22,0,27)),
        'cincia-appesa': ((.30,.05,.75,.72), dict(becc=-112, pos=(.003*S,0,-.045*S), testa=-84, collo=(-98,-92,-88), zampa=dict(tarso=100)), (-60, 0), 0, 125, (0,0,-28))}
if __name__ == '__main__': principale(sys.modules['__main__'], 'cinciallegra', 175, 262, 30)
