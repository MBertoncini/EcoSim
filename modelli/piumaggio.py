"""Il piumaggio fine degli uccelli piccoli: penne con le barbe e l'orlo sfrangiato, disegnati dal materiale e non dalla maglia.
Ogni punto di una penna sa dove sta (`posto`: di lato -1..1, lungo il rachide 0..1, un numero a caso della penna) e quanto e' grande (`taglia`: lunga e larga in mm,
quanto si sfrangia, e 1 se la forma la ritaglia il materiale). Le funzioni hanno la stessa firma di quelle di `uccelli.py`: `veste` le mette al loro posto
solo mentre si costruisce una specie che le chiede, e chi non le chiede resta com'era."""
import contextlib
import uccelli
from uccelli import *
from mathutils import kdtree
MM = [.0026]                                                                     # un millimetro nelle unita' di lavoro: lo dice `veste`
MOZZA = [None]                                                                   # remiganti col bordo d'uscita continuo: (quanto e' corta la punta dentro, fuori)

class Ricco(Mucchio):
    """Un mucchio che tiene anche `posto` e `taglia` di ogni punto."""
    def __init__(s): super().__init__(); s.P, s.T = [], []
    def oggetto(s, nome, mat):
        o = super().oggetto(nome, mat)
        for n, d in (('posto', s.P), ('taglia', s.T)):
            k = 3 if n == 'posto' else 4; a = o.data.attributes.new(n, 'FLOAT_VECTOR' if k == 3 else 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('vector' if k == 3 else 'color', np.array(d, np.float32).ravel())
        return o
VS = (-1, -.94, -.84, -.5, -.07, .07, .45, .70, .82, .92, 1)
def penna(mu, M, L, fuori, dentro, verso, pesi, tinta, nu=12, punta=.2, stringe=0, da=.5, bombata=.12, curva_=-.02, spessa=.0006, due=True, normale=None):
    """Come `uccelli.penna`, con piu' punti di lato: l'orlo di una remigante ha un bordo netto invece di una sfumatura."""
    grande = nu >= 16; us = [i/nu for i in range(nu)] + [.985 if punta < .3 else .99, 1.0]; rnd = random.random(); mz = MOZZA[0] if nu == 18 else None; mz = mz(L/MM[0]) if callable(mz) else mz
    for sotto in ((0, 1) if due else (0,)):
        P, C, W = [], [], []
        for u in us:
            w = sagoma(u, punta, stringe=stringe, da=da); wd, wf = (w, w) if not mz else (sagoma(u, mz[0], stringe=stringe*.5, da=da), sagoma(u, mz[1], stringe=stringe, da=da)); r, c = [], []
            for v in VS:
                x = verso*v*(fuori*wf if v > 0 else dentro*wd); la = (fuori if v > 0 else dentro)*w; z = -bombata*la*v*v + curva_*L*u*u + (.0008 if abs(v) < .1 else 0)*(1-u) - (spessa if sotto else 0)
                r.append(M @ Vector((x, u*L, z))); c.append(tinta(sotto, u, v)); mu.P.append((v, u, rnd)); mu.T.append((L/MM[0], (fuori+dentro)*.5/MM[0], .05 if grande else .30, 0))
            P.append(r); C.append(c); W.append(pesi(u))
        mu.griglia(P, C, W, None, gira_=(verso < 0) != bool(sotto))
def piume(corpo, quante, regola, pesi, mat, seme=7, nome='piume'):
    """Le penne del corpo: lunghe, sottili e sfrangiate, una sull'altra. Il colore lo prendono poco lontano da dove nascono, cosi' due tinte si intrecciano al confine."""
    rnd = random.Random(seme); me = corpo.data; me.calc_loop_triangles(); tri = me.loop_triangles; aree = np.cumsum([t.area for t in tri]); col = me.color_attributes['Col'].data; mu = Ricco()
    kd = kdtree.KDTree(len(me.vertices)); [kd.insert(v.co, v.index) for v in me.vertices]; kd.balance(); sp = MM[0]
    for _ in range(quante):
        i = tri[int(np.searchsorted(aree, rnd.random()*aree[-1]))].vertices; a, b = rnd.random(), rnd.random()
        if a+b > 1: a, b = 1-a, 1-b
        w = (1-a-b, a, b); p = sum((me.vertices[j].co*q for j, q in zip(i, w)), Vector()); n = sum((me.vertices[j].normal*q for j, q in zip(i, w)), Vector()).normalized(); e = regola(p, n)
        if not e: continue
        l, largo, v, su, tono, orlo = e; l *= .8 + .4*rnd.random(); c = col[kd.find(p + Vector([rnd.gauss(0, sp*min(1, l/MM[0]/9)) for _ in 'xyz']))[1]].color[:3]
        v = v.normalized() + Vector([rnd.gauss(0, .09) for _ in 'xyz']); v = (v - n*v.dot(n)).normalized(); la = n.cross(v); t = max(.3, 1 + rnd.gauss(0, tono)); c = [min(1, k*t) for k in c]
        P, C, NN = [], [], []; h = l*largo*.5; r0 = p + n*(l*.010 + .0003); s_ = rnd.random(); ta = (l/MM[0], h/MM[0], 0, 1)                            # la punta e' nella maglia: con decine di penne trasparenti una sull'altra EEVEE lascia pixel neri
        for u, w in ((0, .6), (.35, 1), (.68, .80), (.88, .42), (1, .04)):
            al = n*(l*su*(u**1.3)); cc = tuple(k*lerp(.70, 1.05, ss(0, .6, u)) for k in c); cc = mix(cc, orlo[0], orlo[1]*ss(.55, .95, u)) if orlo else cc; q0 = r0 + v*(l*u) + al
            P.append([q0 - la*(h*w) - n*(h*w*.12), q0, q0 + la*(h*w) - n*(h*w*.12)]); C.append([cc]*3); NN.append([(n - la*.18).normalized(), n, (n + la*.18).normalized()]); mu.P += [(x, u, s_) for x in (-1, 0, 1)]; mu.T += [ta]*3
        mu.griglia(P, C, [pesi(p)]*5, NN)
    o = mu.oggetto(nome, mat); o.visible_shadow = False; return o, mu.W                       # un'ombra per ogni penna farebbe solo puntini neri
def materia_piuma():
    """Le barbe salgono dal rachide verso la punta: si vedono come righe sottili, in tinta e in rilievo, e all'orlo si separano."""
    m = materia('piuma', .8); nt = m.node_tree; N = nt.nodes; B = N['Principled BSDF']
    def nodo(k, **p):
        n = N.new('ShaderNode' + k); [setattr(n, a, b) for a, b in p.items()]; return n
    def conto(op, *v):
        n = nodo('Math', operation=op)
        for i, x in enumerate(v): (nt.links.new(x, n.inputs[i]) if hasattr(x, 'is_output') else setattr(n.inputs[i], 'default_value', x))
        return n.outputs[0]
    def campo(x, a, b, c=0., d=1., liscio_='LINEAR'):
        n = nodo('MapRange', interpolation_type=liscio_); nt.links.new(x, n.inputs['Value'])
        for k, v in (('From Min', a), ('From Max', b), ('To Min', c), ('To Max', d)): n.inputs[k].default_value = v
        return n.outputs['Result']
    po, ta = (nodo('Attribute', attribute_name=n) for n in ('posto', 'taglia')); a, b = nodo('SeparateXYZ'), nodo('SeparateColor'); nt.links.new(po.outputs['Vector'], a.inputs[0]); nt.links.new(ta.outputs['Color'], b.inputs[0])
    v, u, r = a.outputs; lu, la, sf = b.outputs[0], b.outputs[1], b.outputs[2]; rit = ta.outputs['Alpha']; av = conto('ABSOLUTE', v)
    barba = conto('DIVIDE', conto('SUBTRACT', conto('MULTIPLY', u, lu), conto('MULTIPLY', conto('MULTIPLY', av, la), 1.5)), .55); c = nodo('CombineXYZ'); nt.links.new(barba, c.inputs[0]); nt.links.new(conto('MULTIPLY', v, .9), c.inputs[1]); nt.links.new(conto('MULTIPLY', r, 91), c.inputs[2])
    # sulle penne del corpo le barbe corrono quasi lungo la penna: righe di lato invece che di traverso
    c2 = nodo('CombineXYZ'); nt.links.new(conto('DIVIDE', conto('MULTIPLY', conto('MULTIPLY', v, la), conto('SUBTRACT', 1.25, conto('MULTIPLY', u, .45))), .20), c2.inputs[0]); nt.links.new(conto('MULTIPLY', u, 1.3), c2.inputs[1]); nt.links.new(conto('MULTIPLY', r, 91), c2.inputs[2])
    mi = nodo('Mix', data_type='VECTOR'); nt.links.new(rit, mi.inputs['Factor']); nt.links.new(c.outputs[0], mi.inputs[4]); nt.links.new(c2.outputs[0], mi.inputs[5])
    no = nodo('TexNoise', noise_dimensions='3D'); no.inputs['Scale'].default_value = 1.0; no.inputs['Detail'].default_value = 1.5; nt.links.new(mi.outputs[1], no.inputs['Vector']); riga = campo(no.outputs[0], .3, .7)
    # quanto manca all'orlo: per le penne del corpo l'ovale lo disegna qui
    x = conto('MAXIMUM', 0, conto('DIVIDE', conto('SUBTRACT', u, .35), .65)); ov = conto('MULTIPLY', conto('SQRT', conto('MAXIMUM', 0, conto('SUBTRACT', 1, conto('MULTIPLY', x, x)))), campo(u, 0, .35, .6, 1))
    bordo = conto('ADD', conto('MULTIPLY', rit, ov), conto('SUBTRACT', 1, rit)); manca = conto('MINIMUM', conto('SUBTRACT', bordo, av), conto('MULTIPLY', conto('SUBTRACT', 1, u), 3)); alfa = campo(conto('SUBTRACT', manca, conto('MULTIPLY', sf, riga)), -.02, .05)
    nt.links.new(conto('MAXIMUM', alfa, conto('LESS_THAN', sf, .02)), B.inputs['Alpha']); m.surface_render_method = 'DITHERED'
    col = N['Color Attribute'] if 'Color Attribute' in N else next(n for n in N if n.type == 'VERTEX_COLOR'); hs = nodo('HueSaturation'); nt.links.new(col.outputs[0], hs.inputs['Color']); nt.links.new(campo(riga, 0, 1, .80, 1.12), hs.inputs['Value']); nt.links.new(hs.outputs[0], B.inputs['Base Color'])
    ge, ve, di = nodo('NewGeometry'), nodo('VectorMath', operation='SCALE'), campo; f = conto('MULTIPLY_ADD', ge.outputs['Backfacing'], -2, 1); nt.links.new(ge.outputs['Normal'], ve.inputs[0]); nt.links.new(f, ve.inputs['Scale'])
    bu = nodo('Bump'); nt.links.new(conto('MULTIPLY', conto('SUBTRACT', 1, rit), .35), bu.inputs['Strength']); bu.inputs['Distance'].default_value = .0006; nt.links.new(riga, bu.inputs['Height']); nt.links.new(ve.outputs[0], bu.inputs['Normal']); nt.links.new(bu.outputs[0], B.inputs['Normal'])
    return m
@contextlib.contextmanager
def veste(mod, mm, mozza=None):
    """Mentre si costruisce, le funzioni di `uccelli` e di `mod` usano queste penne."""
    nuove = dict(penna=penna, piume=piume, Mucchio=Ricco); prima = [(g, {k: g[k] for k in nuove}) for g in (vars(uccelli), mod)]; MM[0] = mm; MOZZA[0] = mozza; random.seed(5)
    for g, _ in prima: g.update(nuove)
    try: yield
    finally:
        for g, v in prima: g.update(v)
