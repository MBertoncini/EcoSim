"""Il gerride (Gerris lacustris, maschio con le ali). Misure dalle foto dall'alto sull'acqua grigia e di fianco sul vetro (Wikimedia Commons).
Uso: blender -b -P gerride.py -- <cartella> [viste]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from insetti import *
BRUNO, NERO, ARGENTO, RAME, CREMA = (.040,.027,.014), (.010,.008,.007), (.46,.46,.44), (.130,.062,.026), (.40,.30,.17)

def costruisci():
    """In posa di riposo, con le punte delle zampe a quota zero. Il muso e' a x = .5, la coda a -.5."""
    g = Insetto('gerride'); H = .105                                  # quanto sta alto il petto sull'acqua
    # Sopra velluto bruno, un filo dorato sul fianco, sotto un pelo d'argento che tiene l'aria e non si bagna.
    def pelle(p, u, a, chiaro=0.0):
        s = math.sin(a); c = mix(BRUNO, NERO, .45 + tinta(p, 16, .6, (.6, 1.5, 1))); c = mix(c, CREMA, .30*ss(.12, .03, abs(s-.16))*ss(-.52, -.3, p.x)); c = mix(c, ARGENTO, ss(.04, -.30, s)*(.8+tinta(p, 30, .35))); return mix(c, CREMA, chiaro)
    g.osso('petto', V(.02,0,H), V(.30,0,H+.012)); g.osso('testa', V(.375,0,H+.018), V(.50,0,H+.006), 'petto'); g.osso('addome', V(-.03,0,H), V(-.28,0,H-.008), 'petto'); g.osso('coda', V(-.28,0,H-.008), V(-.5,0,H-.012), 'addome')
    g.guscio('petto', [(-.10,H+.004,.012,.030,.060),(-.05,H+.006,.030,.050,.082),(.03,H+.010,.050,.058,.090),(.11,H+.014,.056,.052,.088),(.19,H+.016,.050,.044,.074),(.28,H+.018,.042,.037,.056),(.35,H+.018,.036,.032,.045),(.385,H+.018,.026,.024,.034)], lambda p, u, a: mix(pelle(p, u, a), CREMA, .55*ss(.010, .003, abs(p.y))*ss(.6, .95, math.sin(a))*ss(.12, .3, p.x)))
    g.guscio('testa', [(.360,H+.018,.018,.018,.024),(.385,H+.018,.030,.026,.036),(.415,H+.019,.034,.029,.041),(.445,H+.015,.030,.027,.036),(.475,H+.009,.021,.021,.024),(.498,H+.003,.010,.012,.013)], lambda p, u, a: mix(pelle(p, u, a), RAME, .5*ss(.44, .5, p.x)))
    g.guscio('addome', [(-.02,H-.004,.020,.036,.066),(-.10,H-.004,.022,.038,.071),(-.20,H-.006,.022,.036,.068),(-.29,H-.008,.020,.031,.060)], lambda p, u, a: mix(pelle(p, u, a), NERO, .35*ss(.22, .02, abs((p.x*11) % 1 - .5))*ss(0, -.5, math.sin(a))))
    g.guscio('coda', [(-.27,H-.008,.020,.031,.061),(-.36,H-.009,.018,.027,.052),(-.44,H-.011,.015,.020,.038),(-.485,H-.012,.011,.013,.022),(-.505,H-.012,.005,.006,.009)], lambda p, u, a: mix(pelle(p, u, a), NERO, .35*ss(.22, .02, abs((p.x*11) % 1 - .5))*ss(0, -.5, math.sin(a))))
    # ---- le ali dure, chiuse una sull'altra: due falde con le nervature in rilievo
    for l, q in LATI:
        r = []
        for i in range(41):
            t = i/40; x = .06 - .545*t; largo = .082*(1 - .18*t - .56*t**5) + .002; z = H + .047 - .030*t**.7 - .004*q*0
            r.append((x, largo, z))
        v, c, m = [], [], 33
        for x, la, z in r:
            for j in range(m):
                k = j/(m-1); y = la*(k*1.06 - .06); tt = (.06-x)/.545; nerv = max(ss(.075, .0, abs(k-(.20+.25*math.sin(tt*3)))), ss(.075, .0, abs(k-(.66-.10*tt))), ss(.06, .0, abs(k-1)), .8*ss(.06, .0, abs(k-(1.9-1.9*tt))), .8*ss(.06, .0, abs(k-(2.6*tt-.9)))); p = V(x, y*q, z - .022*k**2.2 + .0025*nerv + (.0012 if q > 0 else 0)); v.append(p)
                c.append(mix(mix(BRUNO, NERO, .35 + tinta(p, 22, .6, (.5, 2, 1))), CREMA, .28*nerv*(.12+.88*ss(.02, -.3, x)) + .16*ss(.05, .02, abs(x+.27))*ss(.2, .1, abs(k-.45)) + .07*ss(-.2, -.4, x)))
        gr = [[('petto', 1)] if x > .0 else [('addome', 1)] if x > -.26 else [('coda', ss(-.26, -.34, x)), ('addome', 1-ss(-.26, -.34, x))] for x, *_ in r for _ in range(m)]; gr = [[z for z in w if z[1] > 0] for w in gr]
        g.metti(v, [(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j) for i in range(40) for j in range(m-1)], c, gr)
    # ---- testa: occhi a sfera che sporgono di lato, antenne in quattro pezzi, il rostro piegato sotto il petto
    for l, q in LATI:
        g.occhio(f'occhio.{l}', V(.404, .040*q, H+.022), (.030,.025,.027), lambda p: mix((.012,.007,.006), (.060,.026,.016), .5+.5*p.z), giro=Matrix.Rotation(.35*q, 3, 'Z'), fine=3)
        g.antenna(l, [V(.468,.020,H+.018), V(.565,.042,H+.050), V(.635,.066,H+.066), V(.700,.090,H+.070), V(.775,.112,H+.058)], (.0068,.0058,.0052,.0052,.0036), lambda i, u: mix(mix(RAME, NERO, .35+.4*u), CREMA, .75 if i > 2 else 0))
    g.osso('rostro1', V(.492,0,H-.004), V(.448,0,H-.030), 'testa'); g.osso('rostro2', V(.448,0,H-.030), V(.330,0,H-.024), 'rostro1')
    g.stelo('rostro1', [V(.492,0,H-.002), V(.448,0,H-.030)], (.0095,.0085), lambda p, u, a: mix(RAME, NERO, .5)); g.stelo('rostro2', [V(.448,0,H-.030), V(.330,0,H-.024)], (.0085,.003), lambda p, u, a: mix(RAME, NERO, .4+.5*u))
    # ---- zampe: corte e forti davanti, lunghissime le medie, quasi altrettanto le ultime
    def gamba(i, u, a): return mix(mix(RAME, CREMA, .28*ss(-.3, -.9, math.sin(a))), NERO, (.30, .18+.45*u, .45+.3*u, .85)[i])
    for l, q in LATI:
        g.zampa(1, l, 'petto', [V(.285,.036,H-.012), V(.320,.052,H-.030), V(.552,.070,H-.008), V(.606,.172,.020), V(.590,.208,.0)], (.0165,.0165,.0115,.0085,.0060), gamba, 0, pieno=1.12)
        g.zampa(2, l, 'petto', [V(-.005,.062,H-.018), V(-.030,.100,H-.022), V(.330,.520,H+.045), V(.665,.930,.004), V(.800,1.090,.0)], (.0140,.0108,.0068,.0044,.0024), gamba)
        g.zampa(3, l, 'petto', [V(-.085,.058,H-.018), V(-.125,.085,H-.022), V(-.500,.375,H+.040), V(-.820,.560,.004), V(-.985,.635,.0)], (.0130,.0096,.0062,.0041,.0023), gamba)
    # ---- velluto: tocchi corti lungo il corpo, sotto piu' chiari
    g.pennellate(9000, .015, .0026, lambda p, n, c: (V(-1, 0, -.1), .32, .05) if .02 < p.x < .47 and abs(p.y) < (.092 if p.x < .26 else .046) and p.z > H-.01 else ((V(-1, 0, 0), .14, .0) if n.z < .35 and p.z > H-.03 and -.5 < p.x <= .02 and abs(p.y) < .092 else None))
    return g

if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; vuota(); g = costruisci(); o, A = g.finisci(); fondo(); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/gerride.blend')
    c = (0, 0, .08); R = math.radians
    viste(FUORI, 'gerride', c, 2.4, {'alto': (R(-90), R(89.9), 1, (.0,0,.08)), 'foto': (R(80), R(62), .95, (.06,0,.08)), 'fianco': (R(-90), R(4), .72, (.1,0,.1)), 'trequarti': (R(-38), R(24), .9, (.05,0,.05)), 'muso': (R(-25), R(20), .20, (.42,0,.10)), 'corpo': (R(-90), R(60), .48, (.05,0,.1))}, 560)
