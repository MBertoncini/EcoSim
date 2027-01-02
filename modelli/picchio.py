"""Il picchio rosso maggiore, maschio. Misure da foto vere (Wikimedia Commons): aggrappato di profilo e di schiena, il dritto sul palo, il volo, la coda aperta.
Uso: blender -b -P picchio.py -- <cartella> [viste...]   -> picchio.blend e picchio-viste.png"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelli_grandi import *

# ---- scheletro: ventitre centimetri, trentotto d'ala. Il piede ha due dita avanti, uno di lato che si gira indietro e uno piccolo dietro
SEC = [(.03 + .95*i/7, -95 + 11*i/7, -91 - .6*i, .064 + .006*math.sin(.3 + i/7*2.4), .5) for i in range(8)]
PRI = [(t, a, c, l, mo) for t, a, c, l, mo in zip([.03,.12,.22,.32,.42,.53,.65,.77,.89,1.0], [-79,-70,-61,-52,-43,-34,-25,-16,-7,4], [-90,-89.6,-89.2,-88.8,-88.4,-88,-87.6,-87.2,-86.8,-86.4], [.066,.069,.074,.080,.087,.093,.096,.093,.080,.034], [.6,.7,.8,.9,1,1.1,1.3,1.4,1.5,1.5])]
TER = [(.50, -101, -86, .044, .4), (.72, -99, -88, .052, .4), (.90, -97, -90, .060, .4)]
MISURE = dict(collo_base=(.036,0,.004), collo=(.0125,.0125,.0125), collo_riposo=(8,4,0), bacino=(-.008,0,.002), coda_base=(-.038,0,.002), cerniera=(.006,0,-.0052), dolce_bacino=.014,
    timoniere=dict(n=12, l=.090, largo=.0042), zampa=dict(anca=(-.012,.013,-.007), ossa=(.023,.036,.0225), palmo=.0022, dita=[(-13,.0105,.0085,.0085),(15,.0115,.0095,.0090),(132,.0115,.0095,.0090),(196,.0055,.0040,.0060)]),
    ala=dict(spalla=(.024,.016,.009), spalla_chiusa=(.021,.0185,.008), converge=8, ossa=(.028,.034,.0185), aperta=(-20,24,-8), chiusa=(-88,70,-89), centro=-38, fianco=-96, orlo=.0088, spesso=.0062, strato=.00028, strato_chiuso=.00045, alula=.026, remiganti=remiganti(TER, SEC, PRI)))
NERO, BIANCO, CAMOSCIO, ROSSO, BRUNO = (.0068,.0072,.0095), (.74,.71,.65), (.50,.38,.25), (.52,.016,.010), (.030,.024,.020)
schiara = lambda c, k: tuple(v*k for v in c)

def costruisci(maschio=True):
    vuota(); u = Uccello(MISURE); u.pelli = []; O = u.R['testa'].translation; capo = lambda t, a, l=0.0: O + Vector((t, l, a))*K
    # ---- tronco: x, dorso, ventre, mezza larghezza (millimetri): stretto, piu' alto che largo solo sul petto
    T = [(-47,6,0,3.5,0),(-39,9,-7,8,0),(-28,14,-16.5,13.5,0),(-12,19,-25,18.5,.05),(6,21,-28.5,20.5,.06),(23,20.5,-28.5,20,0),(37,18.5,-24,17.3,0),(49,15.3,-16,13.8,0),(60,15.5,-11.5,12.2,0),(72,16.5,-7.5,11.6,0)]
    pezzi = [tubo('tronco', [sezione(Vector((x,0,(t+b)/2))*K, Z, Y, (t-b)/2*K, (t-b)/2*K, w*K, 2.1, q) for x,t,b,w,q in infittisci(T, 5)])]
    for q in (1, -1): pezzi += [palla(Vector((23, 11*q, 6))*K, (14, 7.5, 10), K, .2)]
    # ---- capo: cranio tondo dietro, fronte che scende dritta nello scalpello
    C = [(-16,9.5,10,9.5),(-11,12.4,11.6,12),(-4,13.6,12,13),(3,13.3,11.4,12.4),(9,11.6,10,10.6),(14,8.8,8.3,8.1),(18,6.3,6.8,5.7),(21,4.6,5.6,4.2)]
    pezzi.append(tubo('capo', [sezione(capo(t,(a-b)/2), Z, Y, (a+b)/2*K, (a+b)/2*K, w*K, 2.15, .02) for t,a,b,w in infittisci(C, 5)]))
    for q in (1, -1): pezzi += [palla(capo(-1, -3.5, 8.5*q), (8.5, 4.6, 6), K)]
    corpo = unisci(pezzi, .00115, 6); corpo.name = 'picchio'
    def dove(p): d = (p-O)/K; return p.x/K, abs(p.y)/K, p.z/K, d.x, d.z
    def pelo(p, n):
        """La maschera: vertice nero, guancia bianca chiusa da una briglia nera che va dal becco alla nuca e scende sul petto; nuca rossa al maschio."""
        x, y, z, t, a = dove(p); f = macchia(p.x*260, p.y*300, p.z*300); j = f*1.1
        ventre = mix(mix(BIANCO, CAMOSCIO, .22 + .2*f), ROSSO, ss(-9, -20, x + j*2)*ss(6, 0, z)); dorso = NERO
        # sul tronco: nero sopra, chiaro sotto; il rosso e' solo fra le zampe e sotto la coda
        c = mix(ventre, dorso, ss(4.0, 7.0, z + j))
        if x > 40:
            k = ss(40, 48, x); col = c
            collare = ss(4.2, 2.4, abs((x - 53) + (z + 3)*.55 + j)) if z < 9 else 0                  # il ramo nero che dalla guancia scende verso il petto
            lato = BIANCO if z > -4 else mix(BIANCO, CAMOSCIO, .3); col = mix(col, lato, k*ss(12, 9, z + j)); col = mix(col, NERO, collare*ss(3, 6, y)*ss(-9, -6, z))
            c = mix(c, col, k)
        if t > -19:
            e = BIANCO                                                                                   # guancia
            e = mix(e, NERO, ss(4.2, 5.6, a + .10*t + j*.5))                                             # vertice
            bri = ss(2.0, 1.1, abs(a + 7.4 - .10*(t+4) + j*.3) - .5)*ss(17, 14, -t + 3); e = mix(e, NERO, bri)   # briglia dal becco
            e = mix(e, BIANCO if t < 4 else mix(BIANCO, CAMOSCIO, .35), ss(-9.4, -10.6, a - .10*(t+4)))           # gola
            e = mix(e, NERO, ss(-9.8, -11.6, t + j*.6)*ss(13.5, 10, a*0 + abs(a)))                       # il nero che chiude la guancia dietro
            e = mix(e, mix(BIANCO, CAMOSCIO, .55), ss(15.2, 16.8, t + a*.35)*ss(-4.5, -2.5, a))              # fronte camoscio
            if maschio: e = mix(e, ROSSO, ss(-9.2, -11, t + j*.5)*ss(2.0, 4.0, a + j*.5)*ss(13.2, 11.6, a + j*.3))
            c = mix(c, e, ss(-19, -15.5, t + j*.5))
        return c
    colora(corpo, pelo); m = piumaggio('piume', .55, .32, (.92,.94,1)); corpo.data.materials.clear(); corpo.data.materials.append(m); pc = pesi_corpo(u, .0075); u.pelli.append((corpo, [pc(v.co) for v in corpo.data.vertices]))
    def verso(p, n):
        x, y, z, t, a = dove(p)
        if t > 20 or math.hypot(t-8.2, a-1.8) < 3.9 and y > 6: return None
        if t > -12: return (5.2 - 2.4*ss(-4, 17, t))*K, .36, -X - Z*.12, .03, .10, None
        return (8.5 if x > 30 else 11.5)*K, .50, -X - Z*.06, .025, .10, None
    o, w = piume(corpo, 9000, verso, pc, m); u.pelli.append((o, w))
    # ---- ali: nere, con file di macchie bianche sui vessilli che chiuse fanno le barre
    fila = [(.0,.030,.0088,24,1,1),(.22,.022,.0078,26,1,1),(.40,.0165,.0068,30,1,1),(.56,.0135,.0058,34,1,1),(.70,.011,.0050,38,1,1),(.83,.0085,.0042,42,1,1),(.95,.006,.0034,48,1,1)]
    def tinta(f_, i, n):
        tono = 1 + .25*macchia(i*7.3 + (f_ if isinstance(f_, int) else 5)*3.7, 1.3, 2.2)
        def f(sotto, u_, v):
            if f_ == 'rem':
                c = mix(NERO, BRUNO, .35*ss(.5, 1, u_)) if not sotto else (.060,.055,.052); passo_ = 4.6 if i >= n-10 else 3.4; u2 = u_*passo_ + .18
                mac = ss(.17, .12, abs(u2 % 1 - .5))*ss(.16, .22, abs(v))*(ss(1.02, .9, abs(v)) if v > 0 else ss(.95, .8, abs(v)))*ss(.97, .9, u_)*ss(.12, .2, u_); c = mix(c, BIANCO, mac*(.95 if not sotto else .75))
            elif f_ == 'alula': c = NERO
            elif sotto: c = mix(BIANCO, NERO, .25*ss(.5, .9, u_) if f_ else .35)
            else:
                c = NERO
                if f_ == 0 and 2 < i < n-5 and int(i*1.3) % 3 == 0: c = mix(c, BIANCO, ss(.62, .70, u_)*ss(1, .93, u_)*ss(.85, .7, abs(v)))
            return schiara(c, tono*(1.5 if abs(v) < .1 and f_ == 'rem' and not sotto else 1))
        return f
    veste_ali(u, tinta, m, lambda i: (.0040, .0082) if i < 11 else (.0040, .0080), fila, lambda j: (.34*ss(4.5, 6.5, j), lerp(.66, .5, ss(4, 9, j))))
    braccio(u, m, NERO)
    def scap(j, i, n):
        t = 1 + .12*macchia(i*3.3, j*5.1, 7); b = i >= 3
        return lambda sotto, u_, v: schiara(mix(BIANCO if b else NERO, CAMOSCIO, .12*ss(.5, 1, u_) if b else 0), t)              # la grande macchia bianca sulla spalla
    scapolari(u, scap, m, [((-.010,.003,.0180,.024,.0115),(-.002,.0200,.0140,.029,.0120)),((-.002,.003,.0195,.023,.0115),(.007,.0212,.0145,.027,.0120)),((.008,.003,.0200,.021,.0110),(.016,.0210,.0140,.024,.0115)),((.018,.003,.0190,.018,.0100),(.025,.0190,.0130,.020,.0105))])
    # ---- coda: dodici penne dure, appuntite; le quattro di mezzo nere, quelle di fuori bianche a barre
    def coda(i, n):
        k = abs(i-(n-1)/2); fuori = ss(1.8, 2.8, k)
        def f(sotto, u_, v): c = mix(NERO, BIANCO, fuori*ss(.38 - .05*(k-2), .46 - .05*(k-2), u_)*(1 - .95*ss(.20, .14, abs((u_*6.0) % 1 - .5)))); return schiara(c, 2.2 if abs(v) < .1 and u_ < .9 else 1)
        return f
    coda_a_misura(u, coda, piumaggio('coda', .42, .4), .0076, lambda k: 1 - .10*k - .46*k**4, (.026, .034, lambda s_, u_, v: mix(ROSSO, (.60,.05,.03), ss(.5, 1, u_)) if s_ else NERO), punta=.55, curva_=-.055)
    # ---- zampe grigie, corte e forti, unghie a uncino
    zampe_squame(u, materia('pelle', .5), materia('unghia', .28, (.030,.028,.028)), lambda p, s_: mix(mix((.085,.085,.078), (.16,.155,.14), .5 + .5*macchia(p.x*900, p.y*900, p.z*900)), (.28,.27,.25), .5*s_), .00165, .00150, .00125, scudi=8, uncino=92)
    coscia(u, m, lambda p, n: mix(BIANCO, CAMOSCIO, .45), [(0,.0095,.0065),(.45,.0100,.0075),(.95,.0085,.0066),(1.3,.0066,.0052),(1.65,.0046,.0040),(1.9,.0032,.0030),(2.05,.0022,.0021)], 320, lambda p, n: (4.6*K, .42, Vector((-.35,0,-1)), .015, .10, None))
    # ---- becco: uno scalpello. Dritto, largo alla base, tagliato in punta
    osso = materia_cornea('becco', .36); corn = lambda d, n: mix(mix((.060,.062,.068), (.125,.125,.13), ss(.2, .9, n.z)*.5), (.20,.19,.17), ss(34, 20, d.x)*.4*ss(-2, -5, d.z) + .15*max(0, macchia(d.x*.4, d.y, d.z)))
    corno(u, 'becco', [(13,-.6,3.9,5.6),(19,-1.0,3.75,4.7),(26,-1.5,3.1,3.6),(33,-2.0,2.35,2.7),(39,-2.5,1.65,2.0),(44,-2.9,1.0,1.45),(47,-3.15,.45,1.05)], corn, 'testa', capo, osso, 1.55)
    corno(u, 'becco_giu', [(8,-5.6,1.7,5.4),(18,-5.5,1.9,4.1),(26,-5.1,1.65,3.1),(34,-4.6,1.25,2.3),(40,-4.25,.85,1.65),(45,-3.9,.4,1.05)], corn, 'mandibola', capo, osso, 1.7)
    setole(u, 'narici', 46, lambda r, q: (capo(17.5 + r.uniform(0, 3), r.uniform(-2, 3.0), q*r.uniform(1.5, 5.4)), Vector((1, -.10*q, -.22 + r.gauss(0, .05))), Vector((0, .6*q, .8))), .0078, .00042, lambda a: mix(mix(CAMOSCIO, BIANCO, .3), NERO, .5*a), m, curva_=-.05)
    def contorno(p, verso_, fi, x): return mix((.04,.036,.034), BIANCO, ss(10, 20, fi)) if p.z < O.z + .0036 else mix((.03,.028,.028), NERO, ss(6, 14, fi))
    occhi(u, m, K, (.0082, .0090, .0018), (.24, .97, .02), .0031, ((.090,.022,.014), (.040,.012,.010), (.04,.03,.03)), contorno, apre=(44, 44), angolo=74, inclina=-2, pupilla=32, iride=64, colmo=.0)
    u.armatura(); return u

# ---- le pose. Il tronco dell'albero sta davanti, a x = TRONCO
TRONCO = .031
def aggrappato(u=None, h=0., **p):
    """Il corpo si scosta dal tronco in alto, la coda ci si appoggia in basso: tre punti fermi, due piedi e la coda."""
    q = dict(pos=(-.008,0,h), becc=109, schiena=6, collo=(112,86,58), testa=18, coda=dict(apri=9, alza=7), ala=dict(piega=1, carico=0), zampa=dict(tarso=48, piede=90, stringe=.34, apre=6, femore=-12), palpebre=0)
    for z, s in LATI: q[f'zampa_{z}'] = dict(posto=(TRONCO + .0012, .0175*s, .023 + h - .004*s))
    q.update(p); return q
VOLO = dict(collo=(8,4,0), testa=-3, coda=dict(apri=13), ala=dict(alza=6, polso=4, carico=7, apri=1.0), zampa=dict(femore=-12, tibia=-176, tarso=178, piede=172, stringe=.7))
def corteccia(h0=-.22, h1=.22, raggio=.085, nome='corteccia'):
    """Un pezzo di tronco a placche, con la faccia a x = TRONCO."""
    V, nz, na = [], 230, 200
    for i in range(nz):
        for j in range(na):
            a = 2*math.pi*j/na; z = lerp(h0, h1, i/(nz-1)); p = Vector((math.cos(a)*3.4, math.sin(a)*3.4, z*22)); s_ = noise.noise_vector(p*.9)*.30; cella = noise.voronoi(Vector((p.x*1.5, p.y*1.5, p.z*.42)) + s_)[0]; solco = ss(.0, .22, cella[1]-cella[0])
            r = raggio - .0042*(1-solco) + (.0012*noise.noise(p*2.3) + .0006*noise.noise(p*7))*solco; V.append(Vector((TRONCO + raggio - .0006 + math.cos(a)*r, math.sin(a)*r, z)))
    o = maglia(nome, V, [(i*na+j, i*na+(j+1) % na, (i+1)*na+(j+1) % na, (i+1)*na+j) for i in range(nz-1) for j in range(na)]); liscio(o); c = Vector((TRONCO + raggio, 0, 0))
    def tinta(p, n): r = math.hypot(p.x-c.x, p.y); k = ss(raggio-.0052, raggio-.0005, r); return mix((.030,.022,.017), mix((.15,.12,.095), (.25,.235,.21), .5 + .7*noise.noise(Vector((p.x*40, p.y*40, p.z*22)))), k)
    colora(o, tinta); m = materia(nome, .95); N, Lk = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    g = N.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 420; g.inputs['Detail'].default_value = 6; r = N.new('ShaderNodeBump'); r.inputs['Strength'].default_value = .55; r.inputs['Distance'].default_value = .0012
    Lk.new(N.new('ShaderNodeNewGeometry').outputs['Position'], g.inputs['Vector']); Lk.new(g.outputs[0], r.inputs['Height']); Lk.new(r.outputs[0], b.inputs['Normal'])
    o.data.materials.append(m); return o
if __name__ == '__main__':
    FUORI = sys.argv[sys.argv.index('--') + 1]; u = costruisci(); luci(); cam = Camera()
    if len(sys.argv) - sys.argv.index('--') == 2: bpy.ops.wm.save_as_mainfile(filepath=f'{FUORI}/picchio.blend')
    c = (.0, 0, .0); H = lambda: (setattr(tr, 'hide_render', False), centra_testa(u, .014))[1]; via = lambda: (setattr(tr, 'hide_render', True), Vector((0,0,0)))[1]; P = aggrappato(); tr = corteccia()
    viste_(u, cam, f'{FUORI}/picchio-viste.png', dict(lato=(-90,2,.27,c,P), trequarti=(-140,12,.27,c,P), schiena=(-172,8,.27,c,P), piede=(-78,4,.085,(.030,0,.005),P), sotto=(-90.1,-85,.42,via,VOLO), sopra=(-90.1,85,.42,via,VOLO), testa=(-90,0,.085,H,P), muso=(-140,10,.085,H,P)))
