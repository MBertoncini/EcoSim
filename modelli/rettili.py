"""Attrezzi per rana, lucertola, biscia e vipera: pelle che si piega su una catena di ossa, squame una per una, arti molli con le dita, occhi con la pupilla giusta.
Al contrario degli insetti qui niente e' rigido: ogni punto della pelle segue due ossa vicine, in parti che cambiano poco a poco.
Misure: il corpo (coda compresa per i serpenti, esclusa per la lucertola) e' lungo 1; x avanti, y a sinistra, z in alto; terra a z = 0."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from insetti import *

def punto_sezione(c, su, la, al, ba, lg, e, a, peso=0.0):
    """Un punto sull'ovale di `sezione`, all'angolo `a` (90 gradi e' il dorso)."""
    ca, sa = math.cos(a), math.sin(a); k = (abs(ca)**e + abs(sa)**e)**(-1/e); return c + su*(sa*k*(al if sa > 0 else ba)) + la*(ca*k*lg*(1 - peso*sa))
def celle(p, scala, stira=(1, 1, 1)):
    """Un mosaico di scaglie irregolari: quanto si e' dentro una cella (0 sul solco, 1 in mezzo) e un numero che la distingue."""
    d, q = noise.voronoi(Vector((p.x*stira[0], p.y*stira[1], p.z*stira[2]))*scala); return ss(.02, .30, d[1]-d[0]), noise.cell(q[0]*7.13)
def segmento(p, a, b):
    """Distanza nel piano da un tratto: serve per i solchi fra le placche."""
    ax, ay, bx, by = *a, *b; dx, dy = bx-ax, by-ay; t = min(1, max(0, ((p[0]-ax)*dx+(p[1]-ay)*dy)/max(1e-12, dx*dx+dy*dy))); return math.hypot(p[0]-ax-t*dx, p[1]-ay-t*dy)

class Bestia(Insetto):
    MATERIE = ('corpo', 'occhio', 'membrana', 'squama', 'bocca')
    def __init__(s, nome, seme=3, lucida=.5):
        super().__init__(nome, seme); s.lucida = lucida
    # ---- la catena: `assi[i]` e' la giuntura i; l'osso i va da i a i+1
    def catena(s, nome, punti, padre=None):
        s.cat = getattr(s, 'cat', {}); s.cat[nome] = ([f'{nome}{i+1:02d}' for i in range(len(punti)-1)], [Vector(p) for p in punti])
        for i, n in enumerate(s.cat[nome][0]): s.osso(n, punti[i], punti[i+1], s.cat[nome][0][i-1] if i else padre)
        return s.cat[nome][0]
    def peso(s, nome, x):
        """Le due ossa di un punto che sta a quota `x` lungo una catena distesa: a meta' osso e' tutto suo, alla giuntura e' mezzo e mezzo."""
        n, p = s.cat[nome]; xs = [q.x for q in p]
        if x >= xs[0]: return [(n[0], 1)]
        if x <= xs[-1]: return [(n[-1], 1)]
        i = next(j for j in range(len(n)) if x >= xs[j+1]); t = (xs[i]-x)/(xs[i]-xs[i+1])
        if t < .5: return [(n[i], .5+t), (n[i-1], .5-t)] if i else [(n[0], 1)]
        return [(n[i], 1.5-t), (n[i+1], t-.5)] if i < len(n)-1 else [(n[i], 1)]
    def pelle(s, forma, xs, colore, pesi, n=32, rilievo=None, materia='corpo'):
        """Il tubo del corpo. `forma(x)`: z del centro, alto, basso, largo, esponente, peso. `rilievo(p, a, x)`: quanto sporge li' la pelle."""
        v, c, w, m = [], [], [], len(xs)
        for x in xs:
            z, al, ba, lg, e, pe = forma(x); cc = V(x, 0, z)
            for j in range(n):
                a = 2*math.pi*j/n; p = punto_sezione(cc, Z, Y, al, ba, lg, e, a, pe)
                if rilievo: r = (p-cc); p = p + r.normalized()*rilievo(p, a, x) if r.length > 1e-6 else p
                v.append(p); c.append(colore(p, a, x)); w.append(pesi(x))
        f = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m-1) for j in range(n)]
        for i in (0, m-1): q = len(v); v.append(sum(v[i*n:i*n+n], Vector())/n); c.append(c[i*n]); w.append(w[i*n]); f += [(i*n+j, i*n+(j+1)%n, q) for j in range(n)]
        s.metti(v, f, c, w, materia)
    def squame(s, forma, xs, file, arco, colore, pesi, chiglia=.18, alza=.10, lunga=1.62, larga=1.30, orlo=.55, salta=None, sfalsa=.5):
        """Squame embricate, una per una: `file` lungo il giro, sfalsate di mezza, la punta indietro che copre la successiva. `colore(x, a, i, j)`. `arco`: gradi coperti."""
        a0, a1 = (math.radians(z) for z in arco); da = (a1-a0)/file
        LA = [(-.5, 0, .0, 0), (-.28, .36, .1, 0), (.06, .5, .35, 0), (.36, .30, .8, 0), (.5, 0, 1, .4), (-.15, 0, .45, 1), (.22, 0, .8, 1)]         # lungo, largo, quanto alta, chiglia
        PT = LA + [(l, -b, h, k) for l, b, h, k in LA[1:4]]; FA = [(0,5,1), (1,5,6,2), (2,6,3), (3,6,4), (0,7,5), (7,8,6,5), (8,9,6), (9,4,6)]; v, f, c, w = [], [], [], []
        for i in range(len(xs)-1):
            for j in range(file):
                x0, x1 = xs[i], xs[i+1]; passo = x0-x1; xc = (x0+x1)/2 - passo*(sfalsa if j % 2 else 0); ac = a0 + da*(j+.5)
                if salta and salta(xc, ac): continue
                col = colore(xc, ac, i, j)
                if col is None: continue
                k = len(v); sc = col if len(col) == 3 else col[:3]
                for l, b, h, ch in PT:
                    x = min(max(xc - l*passo*lunga, xs[-1]), xs[0]); z, al, ba, lg, e, pe = forma(x); a = ac + b*da*larga; cc = V(x, 0, z); p = punto_sezione(cc, Z, Y, al, ba, lg, e, a, pe)
                    q = punto_sezione(cc, Z, Y, al, ba, lg, e, a+.02, pe) - punto_sezione(cc, Z, Y, al, ba, lg, e, a-.02, pe); nn = X.cross(q); nn = nn.normalized() if nn.length > 1e-12 else Z; nn = -nn if nn.dot(p-cc) < 0 else nn
                    v.append(p + nn*passo*(alza*h + chiglia*ch*.5 + .01)); g = (1-orlo) + orlo*(1 if abs(b) < .1 and -.4 < l < .45 else ss(.0, 1, h)*.5); c.append(tuple(min(1, t*g*(1+.16*ch)) for t in sc)); w.append(pesi(x))
                f += [tuple(t+k for t in q) for q in FA]
        # il verso delle facce: fuori
        out = []
        for q in f: p = [v[t] for t in q[:3]]; n_ = (p[1]-p[0]).cross(p[2]-p[0]); z = forma(p[0].x)[0]; out.append(q if n_.dot(p[0]-V(p[0].x, 0, z)) > 0 else q[::-1])
        s.metti(v, out, c, w, 'squama'); s.nsquame = getattr(s, 'nsquame', 0) + len(v)//10
    def piastre(s, forma, xs, arco, colore, pesi, alza=.10, n=9, lunga=1.25):
        """Le piastre larghe del ventre, una per vertebra: e' con queste che un serpente cammina."""
        a0, a1 = (math.radians(z) for z in arco); v, f, c, w = [], [], [], []
        for i in range(len(xs)-1):
            k = len(v); passo = xs[i]-xs[i+1]
            for h, l in enumerate((0, .6, lunga)):
                x = max(xs[i] - passo*l, xs[-1]); z, al, ba, lg, e, pe = forma(x); cc = V(x, 0, z)
                for j in range(n):
                    a = a0+(a1-a0)*j/(n-1); p = punto_sezione(cc, Z, Y, al, ba, lg, e, a, pe); v.append(p + (p-cc).normalized()*passo*(.02+alza*h/2)); col = colore(x, a, i, j); c.append(mix(col, (0,0,0), .32 if h == 2 else 0)); w.append(pesi(x))
            f += [(k+h*n+j, k+(h+1)*n+j, k+(h+1)*n+j+1, k+h*n+j+1) for h in range(2) for j in range(n-1)]
        p = [v[t] for t in f[0][:3]]; f = f if (p[1]-p[0]).cross(p[2]-p[0]).z < 0 else [q[::-1] for q in f]; s.metti(v, f, c, w, 'squama')
    # ---- teste
    def scolpito(s, osso, stazioni, colore, rilievo=None, n=72, fitto=8, materia='corpo'):
        """Come `guscio`, con sei o otto numeri: x, z, alto, basso, largo, esponente, peso. Il rilievo sposta i punti in fuori: placche, solchi, scaglie."""
        st = [(*q, *((2.0, 0.0)[len(q)-5:])) if len(q) < 7 else q for q in stazioni]; a = infittisci(st, fitto); v, c = [], []
        for x, z, al, ba, lg, e, pe in a:
            cc = V(x, 0, z)
            for j in range(n):
                t = 2*math.pi*j/n; p = punto_sezione(cc, Z, Y, max(al, 1e-4), max(ba, 1e-4), max(lg, 1e-4), e, t, pe); r = (p-cc).normalized()
                if rilievo: p = p + r*rilievo(p, r)
                v.append(p); c.append(colore(p, r))
        m = len(a); f = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(m-1) for j in range(n)]
        for i in (0, m-1): q = len(v); v.append(sum(v[i*n:i*n+n], Vector())/n); c.append(c[i*n]); f += [(i*n+j, i*n+(j+1)%n, q) for j in range(n)]
        s.metti(v, f, c, osso if isinstance(osso, str) else [osso(p) for p in v], materia)
    def bulbo(s, nome, centro, r, guarda, su, pupilla, iride, colori, padre='testa', giri=56):
        """Un occhio liscio. `pupilla`: mezzi assi in gradi (largo, alto). `iride`: gradi. `colori(h, b)`: tinta dell'iride dal bordo della pupilla (0) al suo orlo (1)."""
        d = Vector(guarda).normalized(); u = (Vector(su)-d*Vector(su).dot(d)).normalized(); l = u.cross(d); AN = [0, 1.5] + list(np.arange(3, iride+4, 1.7)) + [iride+9, iride+20, 80, 100, 125]; v, c = [], []
        pw, ph = pupilla
        for g in AN:
            for j in range(giri):
                b = 2*math.pi*j/giri; x, y = g*math.cos(b), g*math.sin(b); t = math.radians(g); rr = r*(1 + .09*max(0, 1-(g/iride)**2)); v.append(centro + (d*math.cos(t) + (l*math.cos(b)+u*math.sin(b))*math.sin(t))*rr)
                # una fessura finisce a punta: due archi, non un ovale
                dentro = (abs(x)/pw + (y/ph)**2) if ph > 2*pw else math.hypot(x/pw, y/ph); bordo = math.hypot(pw*math.cos(b), ph*math.sin(b)); h = min(1, max(0, (g-bordo)/max(1, iride-bordo)))
                c.append((.003,.003,.004) if dentro < 1 else mix(colori(h, b), (.01,.008,.006), ss(iride-2.5, iride+1, g)))
        m = len(AN); f = [(i*giri+j, i*giri+(j+1)%giri, (i+1)*giri+(j+1)%giri, (i+1)*giri+j) for i in range(m-1) for j in range(giri)]; s.osso(nome, centro, centro+d*r, padre); s.metti(v, f, c, nome, 'occhio')
    def palpebra(s, osso, centro, r, guarda, su, colore, apre=(48, 40), spessa=.10, fino=135, n=48):
        """Un guscio di pelle attorno all'occhio, aperto davanti: `apre` in gradi, in largo e in alto. Il bordo e' un cordoncino."""
        d = Vector(guarda).normalized(); u = (Vector(su)-d*Vector(su).dot(d)).normalized(); l = u.cross(d); v, c = [], []; K = [(0, .97), (1, 1+spessa*.9), (5, 1+spessa*1.25), (11, 1+spessa), (24, 1+spessa*.8), (45, 1+spessa*.6), (70, 1.0), (fino-45, .9)]
        for h, k in K:
            for j in range(n): b = 2*math.pi*j/n; t = math.radians(math.hypot(apre[0]*math.cos(b), apre[1]*math.sin(b)) + h); p = centro + (d*math.cos(t) + (l*math.cos(b)+u*math.sin(b))*math.sin(t))*r*k; v.append(p); c.append(colore(p, h))
        f = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(len(K)-1) for j in range(n)]; s.metti(v, f, c, osso)
    # ---- arti
    def arto(s, ossa, punti, raggi, colore, piano, n=18, molle=1.0, padre=None, fitto=7):
        """Un arto intero in una pelle sola. `punti`: le giunture; `raggi`: per ogni tratto una lista di (t, nel piano in cui si piega, di traverso). `piano`: normale al piano della piega.
        Alla giuntura la pelle passa da un osso all'altro in un tratto lungo `molle` raggi: fuori si tende, dentro fa la piega."""
        punti = [Vector(p) for p in punti]; v, c, w = [], [], []; pi_ = Vector(piano).normalized(); m = len(ossa); R = []
        for i, o in enumerate(ossa):
            if o not in s.ossa: s.osso(o, punti[i], punti[i+1], padre if i == 0 else ossa[i-1])
            a, b = punti[i], punti[i+1]; L = (b-a).length; r = infittisci(raggi[i], fitto)
            for t, x, y in r[(1 if i else 0):]: R.append((i, float(t), float(x), float(y), L))
        tot = len(R)
        for h, (i, t, x, y, L) in enumerate(R):
            a, b = punti[i], punti[i+1]; d = (b-a).normalized(); z = max(x, y)*molle; da, db = t*L, (1-t)*L; pw = [(ossa[i], 1)]; dd = d
            if db < z and i < m-1: k = .5*(1-db/z); pw = [(ossa[i], 1-k), (ossa[i+1], k)]; dd = d.lerp((punti[i+2]-b).normalized(), k)
            elif da < z and i > 0: k = .5*(1-da/z); pw = [(ossa[i], 1-k), (ossa[i-1], k)]; dd = d.lerp((a-punti[i-1]).normalized(), k)
            elif da < z and padre and i == 0: k = .35*(1-da/z); pw = [(ossa[i], 1-k), (padre, k)]
            dd = dd.normalized(); la = (pi_ - dd*pi_.dot(dd)).normalized(); su = la.cross(dd); cc = a.lerp(b, t)
            for j in range(n): g = 2*math.pi*j/n; p = cc + su*(math.sin(g)*x) + la*(math.cos(g)*y); v.append(p); c.append(colore(p, i, t, g)); w.append(pw)
        f = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j) for i in range(tot-1) for j in range(n)]
        for i in (0, tot-1):
            q = len(v); fuori = (punti[0]-punti[1] if i == 0 else punti[-1]-punti[-2]).normalized()*min(R[i][2], R[i][3])*.7; v.append(sum(v[i*n:i*n+n], Vector())/n + fuori); c.append(c[i*n]); w.append(w[i*n]); f += [(i*n+j, i*n+(j+1)%n, q) for j in range(n)]
        s.metti(v, f, c, w)
    def dito(s, nome, padre, punti, raggi, colore, unghia=0.0, n=8, polpa=0.0):
        """Un dito con le sue nocche: si assottiglia, ha un cuscinetto in punta (`polpa`) oppure un'unghia curva."""
        punti = [Vector(p) for p in punti]; s.osso(nome, punti[0], punti[-1], padre); s.stelo(nome, punti, raggi, colore, n, fitto=4)
        d = (punti[-1]-punti[-2]).normalized(); r = raggi[-1]
        for p, q in zip(punti[1:-1], raggi[1:-1]): s.palla(nome, p, (q*1.15, q*1.12, q*1.08), lambda P, u, a: colore(P, .5, a), n=8, m=6)
        if polpa: s.palla(nome, punti[-1]+d*r*.4, (r*polpa, r*polpa, r*polpa*.8), lambda P, u, a: colore(P, 1, a), n=10, m=7)
        if unghia: s.stelo(nome, [punti[-1]-d*r*.4, punti[-1]+d*unghia*.5+Z*unghia*.16, punti[-1]+d*unghia-Z*unghia*.30], [r*.85, r*.55, r*.10], lambda P, u, a: mix((.10,.075,.05), (.02,.015,.01), u), 7)
    def velo(s, dita, colore, quanto, n=9, m=6):
        """La membrana fra dita vicine: un foglio teso che si ritira in un arco. `dita`: (osso, punti); `quanto`: fin dove arriva lungo il dito, 0..1."""
        for (o1, p1), (o2, p2) in zip(dita, dita[1:]):
            v, c, w = [], [], []; P = lambda p, t: (lambda L: next((a.lerp(b, (t*L[-1]-l0)/max(1e-9, l1-l0)) for a, b, l0, l1 in zip(p, p[1:], L, L[1:]) if t*L[-1] <= l1+1e-9), p[-1]))(list(np.cumsum([0]+[(b-a).length for a, b in zip(p, p[1:])])))
            p1, p2 = [Vector(z) for z in p1], [Vector(z) for z in p2]
            for i in range(n):
                for j in range(m): k = j/(m-1); arco = 1-.34*math.sin(math.pi*k); t = quanto*i/(n-1)*arco; p = P(p1, t).lerp(P(p2, t), k) - Z*.0006; v.append(p); c.append(colore(i/(n-1), k)); w.append([(o1, 1-k), (o2, k)] if 0 < k < 1 else [(o1 if k == 0 else o2, 1)])
            s.metti(v, [(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j) for i in range(n-1) for j in range(m-1)], c, w, 'membrana')
    def finisci(s, ruvido=.55):
        for n, r, sp in (('corpo', ruvido, .3), ('occhio', .07, .6), ('squama', s.lucida, .34), ('bocca', .28, .5)):
            m = materia(n, r); m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = sp
        return super().finisci(ruvido)

def motore(px, campioni=10):
    """EEVEE ha cambiato nome due volte: si prova quello che c'e'."""
    s = bpy.context.scene
    for n in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try: s.render.engine = n; break
        except TypeError: pass
    s.render.resolution_x, s.render.resolution_y = px; s.view_settings.view_transform = 'Standard'; s.eevee.taa_render_samples = campioni; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam; return s, cam
def leggi(f): im = bpy.data.images.load(f); w, h = im.size; a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)
def scrivi(f, a, q=88):
    im = bpy.data.images.new('f', a.shape[1], a.shape[0]); im.pixels.foreach_set(a.astype(np.float32).ravel()); im.filepath_raw = f; im.file_format = 'JPEG' if f.endswith('jpg') else 'PNG'; im.save(quality=q) if f.endswith('jpg') else im.save()
def tavola(pezzi, colonne):
    while len(pezzi) % colonne: pezzi.append(np.ones_like(pezzi[0]))
    return np.concatenate([np.concatenate(pezzi[i:i+colonne], 1) for i in range(0, len(pezzi), colonne)][::-1], 0)
def foto_viste(cartella, nome, quali, px=440):
    """Come `viste` di base.py: giro, alza, quanto e' largo il quadro, dove guarda."""
    scelte = sys.argv[sys.argv.index('--') + 2:]; quali = {q: v for q, v in quali.items() if not scelte or q in scelte}; fondo((.40,.44,.47)); s, cam = motore((px, px)); cam.data.type = 'ORTHO'; pezzi = []; cam.data.clip_start = .01
    for q, (giro, alza, largo, c) in quali.items():
        d = Vector((math.cos(alza)*math.cos(giro), math.cos(alza)*math.sin(giro), math.sin(alza))); cam.data.ortho_scale = largo; cam.location = Vector(c) + d*3; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{cartella}/{nome}-{q}.png'; bpy.ops.render.render(write_still=True); pezzi.append(leggi(s.render.filepath))
    if pezzi: scrivi(f'{cartella}/{nome}-foglio.png', tavola(pezzi, 3))
R_ = math.radians

# ==== i serpenti ======================================================================================================================================
def profilo(tab):
    """Da una tabella (x, alto, basso, largo) alla forma del corpo, col ventre sempre a terra."""
    a = infittisci(tab, 8); x = a[::-1, 0]
    def forma(q): al, ba, lg = (float(np.interp(q, x, a[::-1, i])) for i in (1, 2, 3)); return ba, al, ba, lg, 2.15, .10
    return forma
def serpente(g, forma, collo, vent, ossa, ventrali, caudali, file, colore, ventre, fondo_, arco=(-30, 210), chiglia=.18):
    """Il corpo dal collo alla punta della coda: pelle scura sotto, squame sopra, piastre sul ventre. Tante ossa quante ne servono per curvarsi senza spigoli."""
    xc = [collo + (-.5-collo)*i/ossa for i in range(ossa+1)]; g.catena('c', [V(x, 0, forma(x)[0]) for x in xc]); p = lambda x: g.peso('c', x)
    g.osso('testa', V(collo, 0, forma(collo)[0]), V(.5, 0, forma(collo)[0]), 'c01')
    xs = [collo+.004 + (vent-collo-.004)*i/ventrali for i in range(ventrali)] + [vent + (-.4985-vent)*(i/caudali)**.97 for i in range(caudali+1)]
    g.pelle(forma, xs[::2] + [-.5], lambda P, a, x: fondo_, p, 24)
    g.squame(forma, xs, file, arco, colore, p, chiglia); g.piastre(forma, xs, (arco[1], arco[0]+360), ventre, p); return xs
def lingua(g, base, lunga, r, colore=(.02,.006,.008)):
    """Nera e forcuta; a riposo sta tutta in bocca. Due ossa per il fusto e una per ogni punta."""
    b = Vector(base); g.osso('lingua1', b, b+X*lunga*.35, 'testa'); g.osso('lingua2', b+X*lunga*.35, b+X*lunga*.66, 'lingua1')
    g.stelo('lingua1', [b, b+X*lunga*.35], [r, r*.9], lambda p, u, a: colore, 8, materia='bocca'); g.stelo('lingua2', [b+X*lunga*.34, b+X*lunga*.66], [r*.9, r*.8], lambda p, u, a: colore, 8, materia='bocca')
    for l, q in LATI: a = b+X*lunga*.65; o = g.osso(f'forca.{l}', a, a+V(.33*lunga, .07*lunga*q, 0), 'lingua2'); g.stelo(o, [a, a+V(.17*lunga, .02*lunga*q, 0), a+V(.34*lunga, .09*lunga*q, .02*lunga)], [r*.6, r*.42, r*.10], lambda p, u, a: colore, 6, materia='bocca')
