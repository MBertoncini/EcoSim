"""La rana verde (Pelophylax esculentus). Misure dalle foto di Wikimedia Commons elencate in fonti-rettili.md.
Asciutta ma non scheletrica: muso corto e tondo, vita stretta, le due creste del bacino e la gobba dell'osso sacro che si vedono sotto la pelle, cosce lunghe meta' del corpo e muscolose, gambe altrettanto lunghe.
A riposo nel file sta distesa con le zampe aperte a meta' piega; seduta, in salto e in acqua la mette moto_rettili.py. Lunga 1 dal muso in fondo al tronco.
Uso: blender -b -P rana.py -- <cartella> [viste]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rettili import *
VERDE, PRATO, LIMONE, ORO, PIEGA, NERO, BRUNO, CREMA, GRIGIO, ROSA = (.095,.185,.026), (.185,.300,.050), (.38,.45,.14), (.34,.205,.070), (.50,.43,.15), (.012,.013,.008), (.155,.098,.040), (.62,.58,.46), (.24,.25,.19), (.55,.22,.20)
MACCHIE = [(.155,.050,.021),(.120,-.062,.024),(.045,.092,.026),(.015,-.030,.022),(-.050,-.098,.030),(-.075,.045,.025),(-.165,.088,.030),(-.185,-.040,.024),(-.275,.030,.021),(-.290,-.082,.026),(-.360,.066,.020),(-.395,-.028,.017),(.225,.018,.011),(.205,-.085,.014)]
STAZ = [(-.500,.158,.014,.016,.030,2.0,0),(-.470,.165,.036,.044,.064,2.1,0),(-.400,.177,.058,.070,.100,2.3,.02),(-.300,.188,.077,.092,.130,2.4,.04),(-.190,.196,.089,.110,.160,2.3,.08),(-.060,.196,.085,.118,.184,2.2,.10),(.060,.196,.083,.108,.178,2.2,.10),(.160,.199,.084,.070,.176,2.3,.10),(.240,.203,.082,.026,.172,2.4,.10),(.320,.205,.076,.016,.160,2.5,.08),(.400,.204,.066,.014,.136,2.5,.05),(.450,.202,.056,.012,.108,2.4,.02),(.480,.199,.043,.010,.077,2.3,0),(.494,.196,.027,.008,.046,2.2,0),(.500,.194,.008,.005,.016,2.0,0)]
OC, TIM = V(.345, .094, .256), V(.240, .160, .207)

def costruisci():
    g = Bestia('rana', 5, .4); g.catena('c', [V(.14,0,.196), V(-.18,0,.200), V(-.50,0,.160)]); g.osso('testa', V(.14,0,.196), V(.50,0,.196), 'c01'); g.osso('mandibola', V(.185,0,.182), V(.49,0,.190), 'testa')
    def verso(p): return math.degrees(math.atan2(p.z-.196, abs(p.y)))
    def piega(p): return .110 + .034*ss(-.05, -.20, p.x) - .060*ss(-.18, -.42, p.x) + .020*ss(.10, .2, p.x)          # dove corre la plica dorata, da dietro l'occhio al bacino
    def dorso(p, r):
        y = abs(p.y); k, m = celle(p, 46); n = tinta(p, 13, .8); c = mix(VERDE, PRATO, .5+.55*n); alto = ss(.06, .22, r.z); c = mix(c, LIMONE, .8*ss(.013, .006, y)*ss(.43, .36, p.x)*alto)
        d = y - piega(p); lungo = ss(.235, .20, p.x)*ss(-.45, -.38, p.x)*(r.z > .1); c = mix(c, BRUNO, .85*ss(.024, .018, abs(d-.006))*lungo); c = mix(c, PIEGA, .95*ss(.0125, .0095, abs(d))*lungo)      # la plica chiara, orlata di bruno
        for x, yy, R in MACCHIE: c = mix(c, NERO, .96*ss(1.05, .97, math.hypot((p.x-x)/1.15, p.y-yy)/R + .22*noise.noise(p*38))*alto)
        fianco = ss(.0, .03, d)*ss(.60, .30, r.z)*ss(.17, .12, p.x); c = mix(c, LIMONE, .45*fianco); c = mix(c, NERO, .92*fianco*ss(.06, .10, noise.noise(V(p.x*13, p.z*17, 3*(p.y > 0)))))
        ventre = ss(-.10, -.42, r.z + .18*n); c = mix(c, mix(CREMA, GRIGIO, ss(.05, .25, noise.noise(p*20))*.7), ventre)
        # muso: una riga scura dalla narice all'occhio, il labbro chiaro; dietro l'occhio la maschera bruna col timpano
        if p.x > .33: c = mix(c, BRUNO, .9*ss(.011, .006, abs(p.z-.226-.20*(.42-p.x)))*ss(.49, .47, p.x)*(r.z < .75)*(y > .02))
        if p.x > .17: c = mix(c, LIMONE, .7*ss(.212, .203, p.z)*(r.z < .4)); c = mix(c, NERO, .8*ss(.0045, .002, abs(p.z-.200+.03*max(0, .33-p.x)))*(r.z < .4)*ss(.17, .22, p.x))
        if p.x < .30: c = mix(c, BRUNO, .80*ss(.052, .047, math.hypot(p.x-.262, (p.z-.222)*1.25))*(y > .12)*(p.z > .190))
        t = math.hypot(p.x-TIM.x, p.z-TIM.z-.007); c = mix(c, mix((.27,.19,.055), (.17,.11,.035), ss(.012, .007, t)), ss(.030, .0275, t)*(y > .10)); c = mix(c, NERO, .9*ss(.0040, .0026, abs(t-.0305))*(y > .10))      # il timpano: un disco teso con l'orlo scuro
        if r.z < -.60 and p.x > .225: return ROSA
        return mix(tuple(z*(.66+.34*k)*(.97+.08*m) for z in c), NERO, ss(.0075, .0045, (V(p.x, y, p.z)-V(.466,.040,.238)).length))
    def rilievo(p, r):
        y = abs(p.y); e = .0030*celle(p, 46)[0]*ss(-.3, .1, r.z); d = y - piega(p); e += .0100*ss(.015, .002, abs(d))*ss(.24, .18, p.x)*ss(-.47, -.38, p.x)*(r.z > .1)
        # le creste del bacino e, fra loro, la schiena che scende: la parte ossuta
        cr = .050 + .035*ss(-.45, -.20, p.x); e += .011*ss(.026, .0, abs(y-cr))*ss(-.16, -.22, p.x)*ss(-.49, -.40, p.x)*(r.z > .3); e += .010*ss(.055, .0, math.hypot(p.x+.190, y-.03))*(r.z > .5); e -= .007*ss(.020, .0, y)*ss(-.21, -.27, p.x)*(r.z > .5)
        e -= .010*ss(.10, .0, math.hypot(p.x+.27, p.z-.19))*(abs(r.z) < .6); t = math.hypot(p.x-TIM.x, p.z-TIM.z-.007); e += (.0022*ss(.005, .0, abs(t-.0305)) - .006*ss(.029, .022, t))*(y > .10); e += .004*ss(.016, .0, abs(y-.052))*ss(.34, .40, p.x)*ss(.48, .44, p.x)*(r.z > .2); return e
    def pesi(p):
        if p.x > .20: return [('testa', 1)]
        if p.x > .06: k = ss(.06, .20, p.x); return [('testa', k), ('c01', 1-k)] if 0 < k < 1 else [('c01', 1)]
        k = ss(-.10, -.26, p.x); return [('c02', k), ('c01', 1-k)] if 0 < k < 1 else [('c02' if k else 'c01', 1)]
    g.scolpito(pesi, STAZ, dorso, rilievo, 208, 20)
    def gola(p, r): return ROSA if r.z > .55 and p.x > .2 else mix(mix(CREMA, GRIGIO, ss(.0, .25, noise.noise(p*24))*.6), LIMONE, .7*ss(-.55, -.15, r.z))
    def pg(p): k = ss(.10, .235, p.x); return [('mandibola', k), ('c01', 1-k)] if 0 < k < 1 else [('mandibola' if k else 'c01', 1)]
    g.scolpito(pg, [(.040,.170,.020,.078,.142,2.1,0),(.110,.178,.014,.078,.164,2.2,0),(.180,.184,.006,.066,.172,2.3,0),(.240,.188,.004,.054,.166,2.4,0),(.320,.190,.003,.046,.155,2.4,0),(.400,.191,.003,.038,.131,2.4,0),(.448,.191,.003,.028,.102,2.3,0),(.477,.191,.002,.017,.069,2.2,0),(.490,.191,.001,.008,.038,2,0),(.495,.191,.001,.003,.012,2,0)], gola, lambda p, r: .0010*celle(p, 40)[0]*(r.z < .3), 80, 8)
    for l, q in LATI:
        S_ = lambda *p: specchia(V(*p), q); c = specchia(OC, q); d = V(.30, .90*q, .22).normalized(); rnd = random.Random(7+q); oro = lambda h, b: mix(mix((.72,.50,.10), (.50,.32,.05), h), (.03,.022,.01), .85*ss(.05, .25, noise.noise(V(math.cos(b)*3.2*(1+h), math.sin(b)*3.2*(1+h), q*4)))*ss(.10, .22, h))
        g.bulbo(f'occhio.{l}', c, .0425, d, Z, (27, 19), 60, oro); g.palpebra('testa', c, .0425, d, V(0,0,1), lambda p, h: mix(mix(VERDE, PRATO, .5+tinta(p, 30, .6)), LIMONE, .6 if h < 3 else 0) if p.z > c.z-.02 else mix(VERDE, BRUNO, .4), (64, 50), .10, 128)
        # sacchi vocali: sgonfi stanno dentro, all'angolo della bocca
        b = S_(.190,.140,.186); g.osso(f'sacco.{l}', b, b+S_(0,.02,0), 'mandibola'); g.palla(f'sacco.{l}', b, (.011,.011,.011), lambda p, u, a: (.42,.41,.40), 'bocca', n=28, m=18)
        def pelle(p, i, t, a):
            k, m = celle(p, 46); n = tinta(p, 14, .8); su = math.cos(a)*(1 if q > 0 else 1); c = mix(VERDE, PRATO, .55+.5*n); c = mix(c, mix(BRUNO, LIMONE, .45+.5*noise.noise(p*21)), .42)
            f = (i + t)*2.6 + .95*noise.noise(p*8); c = mix(c, NERO, .93*ss(.47, .40, abs(f % 1 - .5)*2 + .34*noise.noise(p*27))*ss(-.55, -.40, su)); c = mix(c, NERO, .8*ss(.34, .39, noise.noise(p*33))*ss(-.5, -.3, su))
            return tuple(z*(.52+.48*k)*(.95+.12*m) for z in mix(c, mix(LIMONE, CREMA, .45), .85*ss(-.60, -.85, su)))
        O = [S_(.095,.105,.150), S_(.020,.232,.108), S_(.128,.322,.026), S_(.172,.338,.013)]
        g.arto([f'omero.{l}', f'avambraccio.{l}', f'mano.{l}'], O, [[(0,.052,.050),(.4,.044,.043),(1,.033,.033)], [(0,.033,.033),(.3,.044,.041),(.8,.024,.025),(1,.019,.022)], [(0,.017,.020),(1,.011,.027)]], lambda p, i, t, a: pelle(p, i*.8+.1, t*.8, a), S_(-.25,-.10,1), 36, 1.1, 'c01', 16)
        ver = lambda P, u, a: mix(mix(PRATO, BRUNO, .45), CREMA, .25+.25*math.sin(u*19))
        for h, (an, lu) in enumerate(((-52,.080),(-16,.075),(14,.108),(48,.078))):
            d = (rot_z(q*(20-an)) @ X); b = O[3] - S_(.006,0,.002) + d*.010; g.dito(f'ditoA{h+1}.{l}', f'mano.{l}', [b, b+d*lu*.4+Z*.007, b+d*lu*.72+Z*.002, b+d*lu-Z*.005], [.0115,.0090,.0078,.0062], ver, 0, 10, 1.35)
        P_ = [S_(-.395,.050,.158), S_(-.215,.485,.150), S_(-.600,.780,.110), S_(-.430,.955,.050), S_(-.505,1.070,.016)]
        g.arto([f'femore.{l}', f'tibia.{l}', f'tarso.{l}', f'piede.{l}'], P_, [[(0,.082,.074),(.28,.104,.094),(.62,.086,.080),(.88,.058,.058),(1,.049,.050)], [(0,.049,.050),(.14,.058,.058),(.36,.074,.069),(.72,.042,.042),(1,.030,.031)], [(0,.030,.031),(.45,.023,.024),(1,.024,.021)], [(0,.024,.021),(.5,.026,.016),(1,.036,.012)]], pelle, S_(.02,-.02,1), 48, 1.15, 'c02', 18)
        di = []; f0 = (P_[4]-P_[3]); f0.z = 0; f0.normalize(); la = Z.cross(f0)*(-q)
        for h, (an, lu) in enumerate(((50,.100),(29,.170),(12,.255),(-4,.350),(-24,.245))):
            d = (rot_z(-q*an) @ f0); b = P_[4] + la*(.024-.012*h) - f0*.010*(abs(h-2)) + Z*.001; p = [b, b+d*lu*.36+Z*.008, b+d*lu*.70+Z*.002, b+d*lu-Z*.007]; di.append((f'ditoP{h+1}.{l}', p)); g.dito(di[-1][0], f'piede.{l}', p, [.0120,.0092,.0074,.0052], ver, 0, 10, 1.3)
        g.velo(di, lambda t, k: (*mix(mix((.20,.22,.08), BRUNO, .4), (.05,.05,.03), .5*(.5+.5*math.sin(t*23+k*9))*ss(.1, .5, k*(1-k)*4)), .80), .86)
    # la lingua e' attaccata davanti, sul bordo della mandibola, e a riposo guarda indietro
    g.osso('lingua1', V(.452,0,.198), V(.375,0,.199), 'mandibola'); g.osso('lingua2', V(.375,0,.199), V(.290,0,.199), 'lingua1')
    g.metti(*foglio_lingua(), 'bocca'); return g
def rot_z(g): return Matrix.Rotation(math.radians(g), 3, 'Z')
def foglio_lingua(n=16, m=14):
    v, c, w = [], [], []
    for i in range(n):
        u = i/(n-1); x = .455-.168*u; lg = .024 + .020*ss(.3, .85, u) - .034*ss(.86, 1, u); z = .1985
        for j in range(m): a = 2*math.pi*j/m; v.append(V(x, math.cos(a)*lg, z + math.sin(a)*(.0045+.0025*ss(.5, .9, u)))); c.append(mix(ROSA, (.66,.34,.30), .5+.5*noise.noise(V(x*60, a, 1)))); k = ss(.30, .66, u); w.append([('lingua1', 1-k), ('lingua2', k)] if 0 < k < 1 else [('lingua2' if k else 'lingua1', 1)])
    f = [(i*m+j, i*m+(j+1)%m, (i+1)*m+(j+1)%m, (i+1)*m+j) for i in range(n-1) for j in range(m)]
    for i in (0, n-1): q = len(v); v.append(sum(v[i*m:i*m+m], Vector())/m); c.append(c[i*m]); w.append(w[i*m]); f += [(i*m+j, i*m+(j+1)%m, q) for j in range(m)]
    return v, f, c, w

if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; vuota(); g = costruisci(); o, A = g.finisci(.42); bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/rana.blend')
    foto_viste(FUORI, 'rana', {'alto': (R_(-90), R_(89.9), 2.5, (-.1,0,.05)), 'dorso': (R_(-90), R_(89.9), 1.12, (0,0,.05)), 'testa': (R_(-65), R_(14), .56, (.28,0,.20)), 'fianco': (R_(-90), R_(5), 1.2, (0,0,.17)), 'muso': (R_(-12), R_(18), .62, (.3,0,.2)), 'dietro': (R_(-140), R_(38), 1.5, (-.3,-.1,.1))})
