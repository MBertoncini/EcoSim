"""Attrezzi comuni a cinciallegra, pettirosso, topino, cuculo e gruccione, sopra quelli di `uccelli.py`.
Le misure si danno in millimetri veri. Si scolpisce ingranditi di `S` volte, fino alla taglia di un allocco, cosi' penne e pelle hanno la stessa
finezza in un uccello da 14 cm e in uno da 33; il file .blend torna a grandezza naturale.
Una specie e' un dizionario: sezioni del corpo e del capo, ossa, penne, e le funzioni che dicono di che colore e' ogni punto."""
import sys, os, math, contextlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelli import *
from mathutils import noise
import piumaggio
macchia = lambda *v: noise.noise(Vector(v))
scala = lambda c, k: tuple(min(1, max(0, v*k)) for v in c)

def misure(S, collo_base, collo, bacino, coda_base, cerniera, timoniere, anca, gamba, palmo, dita, ala, riposo=None):
    """Da millimetri veri alle unita' di lavoro, nella forma che vuole `Uccello`."""
    k = .001*S; q = lambda t: tuple(v*k for v in t); t = timoniere; a = ala
    return dict(collo_base=q(collo_base), collo=q(collo), collo_riposo=riposo or (8,)*len(collo), bacino=q(bacino), coda_base=q(coda_base), cerniera=q(cerniera), dolce_bacino=.03,
        timoniere=dict(n=t['n'], l=t['l']*k, largo=t.get('largo', 3)*k, tonda=0, tetto=t.get('tetto', .016)), zampa=dict(anca=q(anca), ossa=q(gamba), palmo=palmo*k, dita=[(z, a_*k, b*k, c*k) for z, a_, b, c in dita]),
        ala=dict(spalla=q(a['spalla']), spalla_chiusa=q(a['chiusa_a']), converge=a.get('converge', 3), ossa=q(a['ossa']), aperta=a.get('aperta', (-20,22,-6)), chiusa=a.get('chiusa', (-88,60,-90)), centro=a.get('centro', -38), fianco=a.get('fianco', -84),
            orlo=a['orlo']*k, spesso=a['spesso']*k, strato=.0005, strato_chiuso=a.get('strati', .0009), alula=a['alula']*k,
            remiganti=remiganti(*[[(t_, ap, ch, l*k, mo) for t_, ap, ch, l, mo in g] for g in (a['ter'], a['sec'], a['pri'])])))
def secondarie(n, l0, l1, a0=-95, a1=-90, c0=-90, c1=-97): return [(.03 + .95*i/(n-1), lerp(a0, a1, i/(n-1)), lerp(c0, c1, i/(n-1)), lerp(l0, l1, i/(n-1)), .6) for i in range(n)]
def primarie(lunghe, a0=-80, a1=2, c0=-94, c1=-97.5):
    """`lunghe`: dalla piu' interna alla piu' esterna, in millimetri."""
    n = len(lunghe); return [(.03 + .97*(i/(n-1))**1.05, lerp(a0, a1, (i/(n-1))**1.08), lerp(c0, c1, i/(n-1)), l, lerp(.8, 1.9, i/(n-1))) for i, l in enumerate(lunghe)]

def a_triangolo(ossa, aperta, spalla, n, fondo, punta, arco=4, c0=-92, c1=-93.5):
    """Le primarie di un'ala a triangolo: angolo e lunghezza di ognuna perche' le punte stiano sulla linea che va da `fondo` a `punta` (fuori, avanti, in mm dal centro del corpo)."""
    p = [(spalla[1], spalla[0])]
    for l, a in zip(ossa, aperta): p.append((p[-1][0] + l*math.cos(rad(a)), p[-1][1] + l*math.sin(rad(a))))
    W, M = p[2:]; r = []
    for i in range(n):
        t = .03 + .97*(i/(n-1))**1.05; s = ((i+.6)/(n-.4))**.92; b = [lerp(W[j], M[j], t) for j in (0, 1)]; q = (lerp(fondo[0], punta[0], s), lerp(fondo[1], punta[1], s) - arco*math.sin(math.pi*s)); d = (q[0]-b[0], q[1]-b[1])
        r.append((t, math.degrees(math.atan2(d[1], d[0])), lerp(c0, c1, i/(n-1)), math.hypot(*d), lerp(.8, 1.9, i/(n-1))))
    return r
def timoniere(u, k, tinta, mat, lunga, largo, punta, sopra, sotto, copre):
    """La coda, con ogni penna della sua lunghezza: `lunga(j)` e `punta(j)` con j = distanza dal centro, 0..1. Cosi' puo' essere forcuta, tonda o con due fili."""
    m = u.m['timoniere']; n = m['n']; mu = Mucchio()
    for i in range(n):
        j = (i-(n-1)/2)/((n-1)/2); a = (abs(i-(n-1)/2)-.5)/((n-2)/2) if n > 2 else 0; p = punta(a); fu, de = largo(a); s, da = p[1:] if len(p) > 2 else (0, .5)
        penna(mu, Matrix.Translation(Z*(-(abs(j)**1.6)*lunga(0)*k*m.get('tetto', .016))) @ u.R[f'tim{i}'] @ Matrix.Rotation((1 if j < 0 else -1)*abs(j)*rad(38), 4, 'Y'), lunga(a)*k, fu*k, de*k, 1 if j < 0 else -1, lambda _, i=i: [(f'tim{i}', 1)], tinta(i, n, a), nu=22, punta=p[0], stringe=s, da=da, bombata=.07, curva_=-.012)
    for lato, L in ((0, sopra), (1, sotto)):
        for fila in range(3 - lato):
            for i in range(2*n-1):
                j = (i/2-(n-1)/2)/((n-1)/2); i0 = min(n-1, int(round(i/2))); M0 = u.R[f'tim{i0}']; nn = M0.to_3x3() @ Z*(1 if lato == 0 else -1)
                M = telaio(M0.translation + nn*((.0035, .0015)[lato] + .0030*fila) + X*(.016*fila), M0.to_3x3() @ Y, nn)
                penna(mu, M, L*k*(1-.24*fila)*(1-.15*abs(j)), largo(.5)[1]*k*.8, largo(.5)[1]*k*.8, 1, lambda _, i=i0: [(f'tim{i}', .5), ('coda', .5)], (lambda s_, u_, v_, lato=lato: copre(lato, u_, v_)), nu=5, punta=.55, bombata=(.3, .15)[lato], curva_=-.01, due=False)
    o = mu.oggetto('coda', mat); u.pelli.append((o, mu.W)); return o

def spalline(u, k, file, tinta, mat, cima, largo, quante, cala):
    """Le scapolari: dalla spina alla spalla, sdraiate sul dorso com'e' fatto, e oltre l'orlo del corpo scendono a coprire l'attacco dell'ala chiusa."""
    mu = Mucchio(); rnd = random.Random(17); base_ = file; file = [(x + o_, L, w) for x, L, w in base_ for o_ in (0, (base_[1][0]-base_[0][0])/2)]
    for z, q in LATI:
        for j, (x, L, w) in enumerate(file):
            for i in range(quante):
                x = file[j][0] + rnd.gauss(0, .07*L); L = file[j][1]*rnd.uniform(.85, 1.15); w = file[j][2]*rnd.uniform(.6, .95); t = min(1, max(0, (i + .5*(j % 2) + rnd.gauss(0, .2))/(quante-1))); fi = t*rad(72); x1 = x + 2.5*t
                if t > .5 and x > base_[-1][0] - .6*L: continue                              # davanti alla spalla, di fianco, l'ala chiusa le girerebbe in fuori
                h = lambda x_: (cima(x_)*math.cos(fi)**.9, largo(x_)*1.02*math.sin(fi)); (z0, y0), (z1, y1) = h(x1), h(x1-L*.8)
                d = Vector((-L*.8, (y1-y0)*.55*q, lerp(z1-z0, -L*cala, t*.6)*.9)); n = Vector((-.05, math.sin(fi)*q, math.cos(fi)))
                M = telaio(Vector((x1, y0*q, z0))*k + n*(.0008*(len(file)-j) + .0015), d + Vector((0, rnd.gauss(0, .07)*L, 0)), n); a = lerp(0, .10, t); ti = tinta(j//2, i, quante)
                penna(mu, M, L*k, w*.5*k, w*.5*k, q, lambda _, a=a, z=z: [('petto', 1-a), (f'omero.{z}', a)], ti, nu=7, punta=.45, bombata=.25, curva_=-.03)
    o = mu.oggetto('scapolari', mat); u.pelli.append((o, mu.W)); return o

def costruisci(D):
    """`fine`: il piumaggio sfrangiato di `piumaggio.py`; `mozza`: remiganti tagliate in modo che il bordo d'uscita dell'ala sia una linea sola."""
    with (piumaggio.veste(globals(), .001*D['S'], D.get('mozza')) if D.get('fine') else contextlib.nullcontext()): return costruisci_(D)
def costruisci_(D):
    vuota(); S = D['S']; K = .001*S; u = Uccello(D['misure']); u.S, u.pelli, u.D = S, [], D; O = u.R['testa'].translation; capo = lambda t, a, l=0.0: O + Vector((t, l, a))*K
    T, C = D['tronco'], D['capo']
    pezzi = [tubo('tronco', [sezione(Vector((x,0,(t+b)/2))*K, Z, Y, (t-b)/2*K, (t-b)/2*K, w*K, 2.05, q) for x,t,b,w,q in infittisci(T, 6)]),
             tubo('capo', [sezione(capo(t,(a-b)/2), Z, Y, (a+b)/2*K, (a+b)/2*K, w*K, 2.05) for t,a,b,w in infittisci(C, 6)])]
    for q in (1, -1): pezzi += [palla(Vector((c[0], c[1]*q, c[2]))*K, r, K, g) for c, r, g in D.get('muscoli', ())]
    corpo = unisci(pezzi, D.get('voxel', .0017), 7); corpo.name = D['nome']
    def dove(p): d = (p-O)/K; return p.x/K, abs(p.y)/K, p.z/K, d.x, d.z
    fondo = lambda x: float(np.interp(x, [s[0] for s in T], [s[2] for s in T])); cima = lambda x: float(np.interp(x, [s[0] for s in T], [s[1] for s in T]))
    def pelo(p, n):
        x, y, z, t, a = dove(p); f = macchia(p.x*70, p.y*100, p.z*100)*.6 + macchia(p.x*190, p.y*230, p.z*230)*.5; b, h = D['colore_corpo'](x, y, z, f, n), D['colore_capo'](t, y, a, f, n)
        g = D['confine']; return mix(b, h, ss(g[0], g[1], t))
    colora(corpo, pelo); m = pelame(); corpo.data.materials.clear(); corpo.data.materials.append(m); mp = piumaggio.materia_piuma() if D.get('fine') else m; pc = pesi_corpo(u, D.get('dolce', .018)); u.pelli.append((corpo, [pc(v.co) for v in corpo.data.vertices]))
    def verso(p, n):
        x, y, z, t, a = dove(p); e_ = D['occhio']; c_ = e_['centro']
        via = math.hypot(t-c_[0], a-c_[2]); fine = D.get('fine'); r_ = e_['raggio']*(.84 if fine else 1.12)
        if via < r_ and y > c_[1]*.6: return None                                                                # niente penne sull'occhio
        if n.x < -.72 and x < D['misure']['coda_base'][0]/K + 9: return None                                       # in fondo al tronco la penna non avrebbe dove sdraiarsi: la' coprono le copritrici della coda
        e = D['penne'](x, y, z, t, a, n)
        if not e: return None
        l, largo, su, tono, orlo = e[:5]
        if fine and y > c_[1]*.6 and via < r_*2.4:                                                               # attorno all'occhio penne minute, e quelle davanti si fermano al bordo
            l = min(l, lerp(1.3, 2.6, ss(r_, r_*2.4, via))); l = min(l, max(.35, t - c_[0] - math.sqrt(r_*r_ - (a-c_[2])**2))) if t > c_[0] and abs(a-c_[2]) < r_ else l
        v = e[5] if len(e) > 5 else (-X + Z*.05 if t > D['confine'][0] else -X)
        return l*K, largo, v, su, tono, orlo
    if D.get('fine'): corpo.visible_shadow = False                                                            # le penne la sfiorano: la sua ombra le macchierebbe
    o, w = piume(corpo, D.get('quante', 15000), verso, pc, mp); u.pelli.append((o, w))
    # ---- ali
    A = D['ali']; veste_ali(u, D['tinta_ala'], mp, lambda i: scala2(A['larga'](i), K), [(g, L*K, w_*K, n_, s_, t_) for g, L, w_, n_, s_, t_ in A['file']], A.get('fessura', lambda j: (0, .5)))
    braccio(u, m, A['pelle'])
    spalline(u, K, A['scapolari'], D['tinta_scapolari'], mp, cima, lambda x: float(np.interp(x, [s[0] for s in T], [s[3] for s in T])), A.get('quante_scapolari', 9), A.get('cala', .30))
    c = D['coda']; timoniere(u, K, c['tinta'], mp, c['lunga'], c['largo'], c['punta'], c['sopra'], c['sotto'], c['copre'])
    # ---- zampe: nude, a scudetti, con le unghie sottili
    g = D['zampe']; pelle = materia('pelle', .55); unghia = materia('unghia', .3, g.get('unghia_colore', (.03,.025,.022))); ra = g['raggi']
    def scudetti(p):
        r = (p - u.R['piede.s' if p.y > 0 else 'piede.d'].translation).length/K; passo = g.get('scudo', 2.0); return mix(g['colore'], scala(g['colore'], .5), ss(.16, .02, abs((r/passo) % 1 - .5))*.8 + .25*macchia(p.x*300, p.y*300, p.z*300))
    zampe(u, pelle, unghia, scudetti, False, dict(tarso=ra[0]*K, dito=ra[1]*K, unghia=ra[2]*K))
    coscia(u, mp if D.get('fine') else m, g['coscia_colore'], [(t, a*K, b*K) for t, a, b in g['coscia']], g.get('quante', 700), lambda p, n: (g['piuma']*K, .42, Vector((-.35,0,-1)), .08, .12, None))
    # ---- becco
    b = D['becco']; osso = materia('becco', .32)
    for nome, pt, padre in (('becco', b['su'], 'testa'), ('becco_giu', b['giu'], 'mandibola')):
        o = lungo(nome, [(capo(t, a), h*K, w_*K, Z) for t, a, h, w_ in infittisci(pt, 5)], 20, b.get('spigolo', 1.8)); colora(o, lambda p, n, nome=nome: b['colore'](nome, (p.x-O.x)/K, (p.z-O.z)/K)); o.data.materials.append(osso); segui(u, o, padre)
    if 'setole' in D:
        mu = Mucchio(); rnd = random.Random(3); (t0, a0, l0), lu, col = D['setole']
        for q in (1, -1):
            for i in range(26):
                s = capo(t0 + rnd.uniform(-.8, .5), a0 + rnd.uniform(-.9, .9), q*l0*rnd.uniform(.5, 1.05)); d = Vector((1, .35*q*rnd.uniform(.2, 1.5), rnd.uniform(-.55, .15)))
                penna(mu, telaio(s, d, X*.2 + Z), lu*K*rnd.uniform(.6, 1.1), .10*K, .10*K, 1, lambda _: [('testa', 1)], lambda s_, a_, b_: col, nu=4, punta=.6, curva_=-.1, due=False)
        o = mu.oggetto('setole', mp); u.pelli.append((o, mu.W))
    e = D['occhio']; occhi(u, m, K, tuple(v*K for v in e['centro']), e['guarda'], e['raggio']*K, e['colori'], e['contorno'], **{**dict(apre=(50, 48), angolo=62, inclina=4, pupilla=30, iride=52, colmo=.0), **e.get('altro', {})})
    u.armatura(); return u
def scala2(t, k): return tuple(v*k for v in t)

def posato(u, P, h=0., **p):
    """In piedi: `P` e' la posa di casa della specie, in millimetri e gradi; i piedi stanno a quota `h`."""
    K = .001*u.S; q = {k: v for k, v in P.items() if k not in ('alto', 'piedi', 'avanti')}; q['pos'] = (P.get('avanti', 0)*K, 0, P['alto']*K + h)
    for z, s in LATI: q[f'zampa_{z}'] = dict(posto=(P['piedi'][0]*K, P['piedi'][1]*s*K, P['piedi'][2]*K + h))
    for k, v in p.items(): q[k] = {**q[k], **v} if isinstance(v, dict) and isinstance(q.get(k), dict) else v
    return q
VOLO = dict(collo=(6,)*6, testa=0, coda=dict(apri=16), ala=dict(alza=6, polso=3, carico=6, apri=.95), zampa=dict(femore=-20, tibia=-172, tarso=-196, piede=165, stringe=.9))

def salva(u, cartella, nome):
    """Il .blend ha le misure vere dell'animale; per le viste si torna ingranditi."""
    u.A.scale = (1/u.S,)*3; bpy.ops.wm.save_as_mainfile(filepath=f'{cartella}/{nome}.blend'); u.A.scale = (1, 1, 1); bpy.context.view_layer.update()
def ramo(r, k, a=(-.35, .35), pend=0, colore=((.10,.08,.06), (.22,.19,.14)), sotto=True):
    """Un ramo di traverso, sotto i piedi: `r` raggio in mm."""
    P = [(Vector((.004*math.sin(i*1.3), lerp(*a, i/14), -r*k + .002*math.sin(i*1.9) + pend*lerp(*a, i/14))), r*k*(1 + .08*math.sin(i*2.1)), r*k, Z) for i in range(15)]
    o = lungo('ramo', P, 20); colora(o, lambda p, n: mix(*colore, .5 + macchia(p.x*90, p.y*14, p.z*90))); o.data.materials.append(materia('ramo', .95)); return o
def giro(u, mod, cartella, nome, largo, aperta, alto, nomi=None):
    """Le viste di controllo di ogni specie: profilo, tre quarti, dietro, davanti, ali aperte sopra e sotto, testa."""
    G = -math.pi/2; K = .001*u.S; pc = (-.02, 0, alto*K); L = largo*K; su = lambda **k: (lambda: u.metti(mod.posato(u, **k))); giu = lambda: u.metti(mod.VOLO)
    u.metti(mod.posato(u)); H = tuple(u.A.pose.bones['testa'].matrix.translation + Vector((u.D['becco']['su'][-1][0]*.28*K, 0, 0))); t = mod.TESTA*K
    if getattr(mod, 'RAMO', 0): RA = ramo(mod.RAMO, K); su0, giu0 = su, giu; su = lambda **k: (lambda: (setattr(RA, 'hide_render', False), su0(**k)())); giu = lambda: (setattr(RA, 'hide_render', True), giu0())
    D = {'lato':(G,0,L,pc,su()),'trequarti':(-.75,.12,L,pc,su()),'dietro':(-2.5,.25,L,pc,su()),'davanti':(-.02,.03,L,pc,su()),'sopra':(G+.001,1.45,1,(mod.CENTRO*K,0,0),giu),'sotto':(G-.001,-1.45,1,(mod.CENTRO*K,0,0),giu),'testa':(G,0,t,H,su()),'muso':(-.7,.08,t,H,su()),'vololato':(G,.02,L*1.1,(mod.CENTRO*K,0,0),giu)}
    viste(cartella, nome, pc, aperta*K, D, 620)
def motore():
    """EEVEE si chiama in un altro modo nelle versioni nuove di Blender."""
    s = bpy.context.scene; s.render.engine = next(e for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE') if prova_motore(s, e)); s.view_settings.view_transform = 'Standard'; s.eevee.taa_render_samples = 24; return s
def prova_motore(s, e):
    try: s.render.engine = e; return True
    except TypeError: return False
def pixel(im): a = np.empty(im.size[0]*im.size[1]*4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def macchina():
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); bpy.context.scene.camera = cam; cam.data.type = 'ORTHO'; return cam
def scrivi(a, dove):
    im = bpy.data.images.new('f', a.shape[1], a.shape[0]); im.pixels.foreach_set(a.ravel()); im.filepath_raw = dove; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
def scatta(s, dove): s.render.filepath = dove; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(dove, check_existing=False); a = pixel(im); bpy.data.images.remove(im); return a
def viste(cartella, nome, centro, largo, quali, px=640):
    """Come `base.viste`: dopo la cartella si possono nominare solo le viste che servono."""
    scelte = sys.argv[sys.argv.index('--') + 2:]; quali = {q: v for q, v in quali.items() if not scelte or q in scelte}; s = motore(); s.render.resolution_x = s.render.resolution_y = px; cam = macchina(); pz = []
    for q, (giro_, alza, zoom, c, *prima) in quali.items():
        if prima: prima[0]()
        d = Vector((math.cos(alza)*math.cos(giro_), math.cos(alza)*math.sin(giro_), math.sin(alza))); cam.data.ortho_scale = largo*zoom; cam.location = Vector(c or centro) + d*5; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); pz.append(scatta(s, f'{cartella}/{nome}-{q}.png'))
    while len(pz) % 3: pz.append(np.ones((px, px, 4), np.float32))
    scrivi(np.concatenate([np.concatenate(pz[i:i+3], 1) for i in range(0, len(pz), 3)][::-1], 0), f'{cartella}/{nome}-foglio.png')
def principale(mod, nome, largo, aperta, alto):
    F = sys.argv[sys.argv.index('--') + 1]; u = mod.costruisci(); luci(); salva(u, F, nome); giro(u, mod, F, nome, largo, aperta, alto)
