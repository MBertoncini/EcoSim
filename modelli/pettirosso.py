"""Il pettirosso (Erithacus rubecula): 14 cm, 16 g, ala chiusa 72 mm, coda 58, tarso 25 e sottile, becco fine da insetti. Sta dritto, col petto in fuori
e le gambe in vista.   Uso: blender -b -P pettirosso.py -- <cartella> [viste...]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uccelletti as C
from uccelletti import *
S = 2.6; TESTA, CENTRO = 50, -24
BRUNO, CALDO, ARANCIO, CENERE, PANNA, CAMOSCIO, SCURO, NERO = (.180,.134,.072), (.275,.168,.076), (.86,.235,.030), (.27,.30,.33), (.74,.70,.62), (.46,.33,.19), (.062,.044,.028), (.016,.013,.011)
PRI = primarie([43,44,46,49,52,54,54.5,52,45,26], a0=-82, a1=6, c0=-98, c1=-101); SEC = secondarie(6, 44, 43)
MISURE = misure(S, collo_base=(11,0,2), collo=(3.3,3.3,3.3), bacino=(-9,0,1), coda_base=(-31,0,1.5), cerniera=(5,0,-2.2), timoniere=dict(n=12, l=58, largo=3.4), anca=(-7,6,-5), gamba=(17,26.5,25.5), palmo=1.5,
    dita=[(4,7.5,6,3.6),(-26,5.5,4.5,3.2),(32,6,5,3.2),(180,5.5,4,4.6)], ala=dict(spalla=(11,8.6,5), chiusa_a=(4.5,8.2,5.2), ossa=(15,18,16), chiusa=(-92,61,-92), orlo=5.5, spesso=4, alula=12,
    ter=[(.5,-101,-85,30,.4),(.72,-98,-87,36,.4),(.92,-97,-89,41,.5)], sec=SEC, pri=PRI))
def corpo_(x, y, z, f, n):
    c = mix(BRUNO, CALDO, ss(-14, -30, x)*.8); g = mix(PANNA, CAMOSCIO, ss(6, 13, y + 2*f)*.75*ss(8, -4, x) + .1*f); g = mix(g, CAMOSCIO, ss(-16, -30, x)*.35)
    c = mix(c, g, ss(3.5, -2.0, z + 1.8*f)); o = ss(1.0, 4.2, x + 1.6*f - .16*max(0, y-5) + .10*min(0, z+6)); lato = y*.9 + max(0, z+2)*1.0                      # il petto arancio finisce tondo sullo sterno
    c = mix(c, CENERE, ss(-1.5, 2.5, x + 1.5*f)*ss(7, 3, z)*ss(8.0, 10.5, lato)*.85)                                                                           # l'orlo grigio fra arancio e bruno
    return mix(c, mix(ARANCIO, scala(ARANCIO, .8), .5+f), o*ss(13.2, 11.6, lato + .8*f))
def capo_(t, y, a, f, n):
    c = mix(BRUNO, CENERE, .12); r = t*1.0 + 9.5 - .25*max(0, a)*0                                                                                       # dietro l'occhio l'arancio lascia posto al grigio
    faccia = ss(-4.2, -2.0, t - .22*max(0, a) + .30*min(0, a+2)*-1*0 + .8*f)*ss(7.3, 5.9, a + max(0, 6-t)*.33); gola = ss(-1.5, -3.5, a + .28*(t+6))*ss(-18, -14, t)
    w = max(faccia, gola); c = mix(c, CENERE, ss(-9, -4, t)*ss(8.6, 6.6, a)*.7); return mix(c, mix(ARANCIO, scala(ARANCIO, .84), .5+f), w)
def penne_(x, y, z, t, a, n):
    if t > 8.4: return 2.0, .55, .03, .07, None
    if t > 1: return 3.0, .5, .03, .07, None
    if t > -9: return 4.6, .46, .03, .06, None
    return (7.4, .40, .03, .05, None) if z < 3 else (7.5, .45, .03, .07, None)
def ala_(fila, i, n):
    tono = 1 + .12*macchia(i*7.3, (fila if isinstance(fila, int) else 5)*3.7, 2.2)
    def f(sotto, u, v):
        rach = .72 if abs(v) < .1 else 1
        if sotto: return scala(mix((.24,.20,.16), (.60,.50,.38), ss(-.2, -.9, v) if fila in ('rem', 'alula') else .7), tono*rach)
        if fila in ('rem', 'alula'):
            ter = fila == 'rem' and i < 3; w = abs(v) if ter else v; return scala(mix(mix(SCURO, BRUNO, .45 if ter else .25), CALDO, ss(.45, .9, w)*.85), tono*rach)
        c = mix(BRUNO, SCURO, .12); c = mix(c, CALDO, .35*ss(.5, 1, max(u, abs(v))))
        if fila == 0 and i > 8: c = mix(c, (.60,.40,.20), ss(.90, .95, u)*ss(.5, .1, abs(v))*.8)                                            # i puntini camoscio in cima alle grandi copritrici
        return scala(c, tono*rach)
    return f
def scap_(j, i, n):
    t = 1 + .16*macchia(i*3.3, j*5.1, 7); return lambda sotto, u, v: scala(mix(BRUNO, CALDO, .3*ss(.3, 1, u)), t*(.9 if abs(v) < .1 else 1))
def coda_(i, n, a):
    def f(sotto, u, v): c = mix(mix(SCURO, BRUNO, .7), CALDO, ss(.35, .95, v)*.8 + .25*(a < .1)); return scala(mix(c, CAMOSCIO, .35) if sotto else c, .72 if abs(v) < .08 else 1)
    return f
SPECIE = dict(nome='pettirosso', S=S, misure=MISURE, confine=(-13, -9), quante=22000,
    tronco=[(-37,4.37,-1.58,3.3,0),(-32,6.45,-5.78,5.97,0),(-25,9.15,-11.76,9.79,0),(-15,12.27,-17.64,13.8,0.05),(-3,14.14,-20.58,16.07,0.06),(7,14.56,-20.58,16.17,0.05),(15,13.73,-18.27,14.42,0.02),(21,12.48,-14.7,12.36,0),(27,10.4,-10.71,10.09,0)],
    capo=[(-14.98,9.37,12.64,10.68),(-9.63,11.77,13.4,11.77),(-2.68,12.86,12.64,11.99),(3.71,11.88,10.01,10.79),(8.24,8.72,7.04,7.98),(10.92,5.67,5.15,5.25),(12.77,3.15,3.36,3.04)], muscoli=[((9,5.6,1.5),(12,7,8.5),.15)],
    colore_corpo=corpo_, colore_capo=capo_, penne=penne_,
    ali=dict(larga=lambda i: (3.0, 5.2) if i < 3 else (2.8, 6.8) if i < 9 else (2.3, 6.6), file=[(.0,18,7.0,22,1,1),(.28,10.5,6,24,1,1),(.46,8.5,5,27,1,1),(.62,7,4.4,30,1,1),(.77,6,4,34,1,1),(.90,4.5,3.2,38,1,1)], fessura=lambda j: (.12*ss(4.5, 7, j), .62), pelle=BRUNO, scapolari=[(-14,15,7),(-9,15,7),(-4,14,7),(1,13,6.5),(6,12,6.5),(11,11,6)]),
    tinta_ala=ala_, tinta_scapolari=scap_, coda=dict(tinta=coda_, lunga=lambda a: 58 - 1.5*(1-a) - 2*a, largo=lambda a: (lerp(4.0, 2.4, a), 5.0), punta=lambda a: (.16,), sopra=19, sotto=25, copre=lambda s, u, v: mix(PANNA, CAMOSCIO, .35) if s else CALDO),
    zampe=dict(raggi=(.66,.50,.34), colore=(.155,.075,.045), scudo=2.6, piuma=3.2, coscia=[(0,2.6,2.2),(0.5,3.2,2.6),(1,3.7,2.9),(1.3,3,2.4),(1.6,1.8,1.6),(1.86,0.88,0.8),(2,0.68,0.64)], coscia_colore=lambda p, n: mix(CAMOSCIO, BRUNO, .5 + .4*macchia(p.x*80, p.y*80, p.z*80))),
    becco=dict(su=[(9.4,-.6,1.5,1.9),(13,-.7,1.25,1.3),(17,-1.0,.95,.8),(20,-1.5,.55,.45),(21.6,-2.0,.15,.12)], giu=[(9.4,-2.5,.95,1.6),(13,-2.3,.8,1.1),(17,-2.15,.6,.65),(20.6,-2.1,.15,.15)], colore=lambda n, t, a: mix((.030,.022,.018), (.20,.13,.08), ss(14, 9, t)*(.7 if n != 'becco' else .2))),
    setole=((10.2,.5,2.8), 4.4, NERO), occhio=dict(centro=(4.8,7.35,2.1), guarda=(.32,.94,.08), raggio=3.25, colori=((.030,.016,.010), (.010,.006,.005), (.02,.015,.012)), contorno=lambda p, v, fi, x: mix((.030,.018,.012), (.30,.12,.05), ss(4, 16, fi)), altro=dict(pupilla=33, iride=56, apre=(54, 52), angolo=64)))
def costruisci(): return C.costruisci(SPECIE)
CASA = dict(alto=44, piedi=(2,8,1.2), becc=40, schiena=4, collo=(60,52,45), testa=2, coda=dict(apri=4, alza=8), ala=dict(piega=1, carico=0), zampa=dict(tarso=-76, stringe=.12, apre=3))
def posato(u, h=0., **p): return C.posato(u, CASA, h, **p)
VOLO = dict(C.VOLO, zampa=dict(femore=-8, tibia=-172, tarso=-6, piede=0, stringe=.95))
FOTO = {'pettirosso-profilo': ((.37,.36,.76,.77), dict(becc=34, testa=2), (88, 2), 0, 142, (-16,0,38)), 'pettirosso-legno': ((.20,.02,.98,.99), dict(becc=42, gira=8, testa=-2), (78, 4), 0, 150, (-22,0,36)),
        'pettirosso-terra': ((.28,.06,.95,.84), dict(becc=36, testa=6, coda=dict(alza=10)), (80, 2), 0, 168, (-24,0,36))}
if __name__ == '__main__': principale(sys.modules['__main__'], 'pettirosso', 170, 245, 36)
