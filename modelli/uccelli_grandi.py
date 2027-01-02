"""Cio' che serve in piu' a corvo, cicogna e picchio, sopra uccelli.py (che resta com'e'): zampe a squame, penne lucide, becchi, setole, viste.
Le misure seguono le stesse convenzioni: metri, x avanti, y a sinistra, z in alto."""
from uccelli import *
import os, sys, tempfile
from mathutils import noise
K = .001
macchia = lambda *v: noise.noise(Vector(v))

def piumaggio(nome, ruvido=.9, lucido=.12, riflesso=None):
    """Il materiale delle penne. `riflesso`: il colore con cui luccicano (il viola e il blu del corvo non sono pigmento, sono riflessi).
    La normale e' sempre quella dalla parte di chi guarda: una penna lucida vista da sotto altrimenti rispecchia il cielo intero."""
    m = materia(nome, .9); nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = ruvido; b.inputs['Specular IOR Level'].default_value = lucido
    ge, dot, seg, sc = (nt.nodes.new(k) for k in ('ShaderNodeNewGeometry', 'ShaderNodeVectorMath', 'ShaderNodeMath', 'ShaderNodeVectorMath')); dot.operation = 'DOT_PRODUCT'; seg.operation = 'SIGN'; sc.operation = 'SCALE'
    nt.links.new(ge.outputs['Normal'], dot.inputs[0]); nt.links.new(ge.outputs['Incoming'], dot.inputs[1]); nt.links.new(dot.outputs['Value'], seg.inputs[0]); nt.links.new(ge.outputs['Normal'], sc.inputs[0]); nt.links.new(seg.outputs[0], sc.inputs['Scale']); nt.links.new(sc.outputs[0], b.inputs['Normal'])
    if riflesso: b.inputs['Specular Tint'].default_value = (*riflesso, 1)
    return m

def coda_a_misura(u, tinta, mat, larga, corta, sottocoda, punta=.14, curva_=-.015):
    """Come veste_coda, ma ogni timoniera ha la sua lunghezza: `corta(k)` con k da 0 (in mezzo) a 1 (di fuori). Cosi' nascono la coda a cuneo e quella a punte."""
    m = u.m['timoniere']; mu = Mucchio(); n = m['n']; la, lb, ti = sottocoda
    for i in range(n):
        k = (i-(n-1)/2)/((n-1)/2); ver = 1 if k < 0 else -1
        penna(mu, u.R[f'tim{i}'], m['l']*corta(abs(k)), larga*lerp(1, .6, abs(k)), larga*lerp(1, .85, abs(k)), ver, lambda _, i=i: [(f'tim{i}', 1)], tinta(i, n), nu=20, punta=punta, bombata=.06, curva_=curva_)
    for lato, L in ((0, la), (1, lb)):
        for fila in range(3):
            for i in range(n-1):
                j = i + .5*(fila % 2); k = (j-(n-1)/2)/((n-1)/2); i0 = min(n-1, int(round(j))); M0 = u.R[f'tim{i0}']; nn = M0.to_3x3() @ Z*(1 if lato == 0 else -1); lu = larga/.02
                M = telaio(M0.translation + nn*(.004 + .0028*fila)*lu + X*(.016*fila*lu), M0.to_3x3() @ Y, nn); penna(mu, M, L*(1-.2*fila)*(1-.2*abs(k)), larga*.62, larga*.62, 1, lambda _, i=i0: [(f'tim{i}', .6), ('coda', .4)], (lambda s_, u_, v_, lato=lato: ti(lato, u_, v_)), nu=5, punta=.5, bombata=.3, curva_=-.05, due=False)
    o = mu.oggetto('coda', mat); u.pelli.append((o, mu.W)); return o

def tubo_vivo(u, nome, punti, pesi, colore, mat, facce=14, e=2.0):
    """Un tubo che segue le ossa. `punti`: (posto, su, lato, asse in su); `pesi(i)`: le ossa dell'anello i."""
    o = lungo(nome, punti, facce, e); n = facce; N = len(punti); colora(o, colore); o.data.materials.append(mat)
    w = [pesi(min(N-1, v//n) if v < n*N else (0 if v == n*N else N-1)) for v in range(len(o.data.vertices))]; u.pelli.append((o, w)); return o

def zampe_squame(u, mat, mat_unghia, pelle, r_tarso, r_dito, r_unghia, scudi=11, nuda=None, uncino=78, schiaccia=.82, grossa=1.0):
    """Tarsi e dita a scudetti: ogni squama e' un gradino, chiaro sul bordo e scuro nella piega. `nuda` = (da, raggio in alto, raggio in basso):
    il pezzo di gamba senza penne sopra il tallone, per chi ce l'ha (la cicogna). Le dita hanno un cuscinetto sotto ogni giuntura."""
    m = u.m['zampa']
    def scudo(t, n): k = (t*n) % 1; return .93 + .10*ss(0, .25, k)*ss(1.0, .80, k), ss(.16, 0, min(k, 1-k))
    for z, q in LATI:
        R = u.R; J, H, F = (R[f'{k}.{z}'].translation for k in ('tibia', 'tarso', 'piede')); d = F-H; P, piega = [], []; N = scudi*5
        for i in range(N+1):
            t = -.03 + 1.05*i/N; g, _ = scudo(max(0, t), scudi); w = 1 + .42*math.exp(-((t-.01)/.055)**2)*grossa + .34*ss(.84, 1, t) - .10*math.sin(math.pi*min(1, max(0, t)))
            P.append((H + d*t, r_tarso*w*g, r_tarso*w*schiaccia*g, X))
        def c_t(p, n, H=H, d=d): t = (p-H).dot(d)/d.length_squared; _, sc = scudo(max(0, min(.999, t)), scudi); return pelle(p, sc*max(0, n.dot(X)*.7 + .3))
        tubo_vivo(u, 'tarso', P, lambda i, z=z: [(f'tarso.{z}', 1)], c_t, mat, 16)
        if nuda:
            da, r0, r1 = nuda; P = []; l = H-J
            for i in range(17): t = da + (1.0-da)*i/16; k = i/16; P.append((J + l*t, lerp(r0, r1, k)*(1 + .20*math.exp(-((t-1)/.05)**2)), lerp(r0, r1, k)*.92, X))
            tubo_vivo(u, 'gamba', P, lambda i, z=z: [(f'tibia.{z}', 1)], lambda p, n: pelle(p, .25*max(0, math.sin(p.z*900))), mat, 16)
        for j, (az, l1, l2, un) in enumerate(m['dita']):
            A, B, C = (R[f'dito{j}{n}.{z}'] for n in 'abu'); su = R[f'piede.{z}'].to_3x3() @ Z; a, b, c = A.translation, B.translation, C.translation; P, w, sc = [], [], []; n1, n2 = 14, 14
            for i in range(n1):
                t = i/n1; g, s_ = scudo(t, 4); gb = .18*math.exp(-((t-1)/.14)**2) + .10*math.exp(-((t-.45)/.10)**2); P.append((a.lerp(b, t) - su*r_dito*gb*.5, r_dito*(1.12-.10*t)*g*(1+gb), r_dito*(1.05-.08*t)*g, su)); w.append(t*.5); sc.append(s_)
            for i in range(n2+1):
                t = .02 + 1.02*i/n2; g, s_ = scudo(t, 4); gb = .18*math.exp(-((t-.02)/.12)**2) + .12*math.exp(-((t-.55)/.10)**2); P.append((b.lerp(c, t) - su*r_dito*gb*.5, r_dito*(1.02-.26*t)*g*(1+gb), r_dito*(.97-.24*t)*g, su)); w.append(.5+t*.5); sc.append(s_)
            P[0] = (F.lerp(a, .1), r_dito*1.35, r_dito*1.25, su); pw = lambda i, j=j, z=z, w=w: [(f'dito{j}a.{z}', 1-ss(.38, .62, w[i])), (f'dito{j}b.{z}', ss(.38, .62, w[i]))]
            centri = [tuple(p[0]) for p in P]; arr = np.array(centri)
            tubo_vivo(u, 'dito', P, pw, lambda p, n, arr=arr, sc=sc, su=su: pelle(p, sc[int(np.argmin(((arr-np.array(p))**2).sum(1)))]*max(0, .25 + .75*n.dot(su))), mat, 12)
            U = []; g = C.to_3x3(); p = C.translation - g @ Y*un*.14; N_ = 12; asse = g @ X
            for i in range(N_+1):
                t = i/N_; an = uncino*t; dd = gira(g @ Y, asse, -rad(an-16)); k = (1.02-t)**.75; U.append((p.copy(), r_unghia*k*1.1, r_unghia*.72*k, gira(g @ Z, asse, -rad(an-16)))); p = p + dd*(un*1.2/N_)
            o = lungo('unghia', U, 10); o.data.materials.append(mat_unghia); u.pelli.append((o, [[(f'dito{j}u.{z}', 1)]]*len(o.data.vertices)))

def corno(u, nome, pt, colore, osso, capo, mat, e=2.0, facce=28, fitte=7):
    """Un pezzo di becco per sezioni (t avanti, a in su, mezza altezza, mezza larghezza), in millimetri dal capo."""
    O = u.R['testa'].translation; o = lungo(nome, [(capo(t, a), h*K, w*K, Z) for t, a, h, w in infittisci(pt, fitte)], facce, e)
    colora(o, lambda p, n: colore((p-O)/K, n)); o.data.materials.append(mat); segui(u, o, osso); return o

def setole(u, nome, quante, dove, lunga, larga, tinta, mat, osso='testa', seme=3, nu=5, curva_=-.12, punta=.7):
    """Penne sottili come peli: `dove(r, q)` da' (radice, verso, normale) per il lato q; `r` e' il caso."""
    rnd = random.Random(seme); mu = Mucchio()
    for q in (1, -1):
        for _ in range(quante):
            s, d, n = dove(rnd, q); penna(mu, telaio(s, d, n), lunga*rnd.uniform(.7, 1.15), larga, larga, 1, lambda _: [(osso, 1)] if isinstance(osso, str) else osso, lambda s_, a, b: tinta(a), nu=nu, punta=punta, curva_=curva_, due=False)
    o = mu.oggetto(nome, mat); u.pelli.append((o, mu.W)); return o

def materia_cornea(nome, ruvido=.3): return materia(nome, ruvido)

def centra_testa(u, avanti=0.0): return tuple(u.A.pose.bones['testa'].matrix.translation + Vector((avanti, 0, 0)))

# ---------------------------------------------------------------- fogli ridotti
def pixel(im): a = np.empty(im.size[0]*im.size[1]*4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def ridimensiona(a, H, W=None):
    """Riduce per medie: niente scalette nelle foto rimpicciolite."""
    h, w = a.shape[:2]; W = W or max(8, round(w*H/h)); n = max(1, int(min(h/H, w/W))); h2, w2 = h//n*n, w//n*n
    a = a[:h2, :w2].reshape(h2//n, n, w2//n, n, 4).mean((1, 3)); return a[(np.arange(H)*a.shape[0]/H).astype(int)][:, (np.arange(W)*a.shape[1]/W).astype(int)]
def salva(f, via, qualita=82):
    im = bpy.data.images.new('foglio', f.shape[1], f.shape[0]); im.pixels.foreach_set(np.ascontiguousarray(f, np.float32).ravel()); im.filepath_raw = via
    s = bpy.context.scene.render.image_settings; im.file_format = 'JPEG' if via.endswith('.jpg') else 'PNG'
    if via.endswith('.jpg'): s.file_format = 'JPEG'; s.quality = qualita; s.color_mode = 'RGB'; im.save_render(via)
    else: im.save()
class Camera:
    def __init__(s, campioni=16):
        sc = s.sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE_NEXT' if (4, 2) <= bpy.app.version < (5, 0) else 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = campioni; sc.view_settings.view_transform = 'Standard'
        s.cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(s.cam); sc.camera = s.cam; s.cam.data.type = 'ORTHO'
    def scatta(s, centro, giro, alza, largo, W, H, ruota=0):
        """`largo`: metri nel lato piu' lungo dell'immagine."""
        g, e = rad(giro), rad(alza); d = Vector((math.cos(e)*math.cos(g), math.cos(e)*math.sin(g), math.sin(e))); s.sc.render.resolution_x, s.sc.render.resolution_y = W, H; s.sc.render.resolution_percentage = 100
        s.cam.data.ortho_scale = largo; s.cam.location = Vector(centro) + d*6; s.cam.rotation_euler = ((-d).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(rad(ruota), 3, 'Z')).to_euler()
        via = os.path.join(tempfile.gettempdir(), f'uccelli{os.getpid()}.png'); s.sc.render.image_settings.file_format = 'PNG'; s.sc.render.filepath = via; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(via, check_existing=False); a = pixel(im); bpy.data.images.remove(im); os.remove(via); return a
def viste_(u, cam, via, casi, px=560, col=4, bordo=6):
    """`casi`: nome -> (giro, alza, largo, centro | funzione, posa). Un foglio solo."""
    a_ = sys.argv[sys.argv.index('--') + 2:]; casi = {k: v for k, v in casi.items() if not a_ or k in a_}; pz = []
    for giro, alza, largo, c, posa in casi.values(): u.metti(posa); pz.append(cam.scatta(c() if callable(c) else c, giro, alza, largo, px, px))
    while len(pz) % col and len(pz) > col: pz.append(np.ones((px, px, 4), np.float32))
    salva(np.concatenate([np.concatenate(pz[i:i+col], 1) for i in range(0, len(pz), col)][::-1], 0), via)
