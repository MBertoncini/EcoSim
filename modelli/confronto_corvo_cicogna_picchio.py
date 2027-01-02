"""Mette accanto a ogni foto il modello, nella stessa posa e dalla stessa parte, e confronta le proporzioni della sagoma con quelle lette sulle foto di profilo.
blender -b -P confronto_corvo_cicogna_picchio.py -- <cartella foto> <uscita.jpg> <corvo|cicogna|picchio>
Le foto non stanno nel progetto: nomi, autori e licenze in giri/FONTI-corvo-cicogna-picchio.md."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
from uccelli_grandi import *
from moto_corvo_cicogna_picchio import punta
FOTO, OUT, CHI = sys.argv[sys.argv.index('--') + 1:][:3]; mod = importlib.import_module(CHI); u = mod.costruisci(); luci(); cam = Camera(); V = mod.VOLO; tr = mod.corteccia(-.4, .4) if CHI == 'picchio' else None
T = lambda a: lambda: centra_testa(u, a)
# foto, ritaglio (x0, y0, x1, y1 in frazioni, dall'alto), posa, da dove si guarda (giro, alza), rotazione dell'immagine, lato lungo in metri, centro
CASI = {
 'corvo': [('co03', (.13,.06,1,.94), 'posato', dict(becc=31, collo=(62,66,44), testa=-2), ('<', 90, 2), 0, .585, (-.05,0,.165)),
           ('co04', (.12,.08,1,.98), 'posato', dict(collo=(62,66,44), testa=-2), ('<', 84, 0), 0, .205, T(-.012)),
           ('cv04', (.24,0,.96,.93), None, dict(V, ala=dict(alza=16, polso=8, piega=.22, torci=4, carico=8, apri=.9)), (52, -58), -36, 1.06, (-.03,0,0)),
           ('cv08', (.08,.02,.66,.82), None, dict(V, becc=8, coda=dict(apri=26, alza=-14), ala=dict(alza=58, polso=8, piega=.05, torci=10, carico=8, apri=1.05), zampa=dict(femore=-16, tibia=-160, tarso=-20, piede=-60, stringe=.7)), (-78, 2), 0, .74, (-.03,0,.15))],
 'cicogna': [('ca08', (.13,.03,.60,.96), 'ritta', dict(becc=40, testa=-30, gira=150), (-90, -4), 0, 1.10, (.0,0,.50)),
           ('ca14', (.10,.07,.84,.96), 'ritta', dict(becc=22, testa=-32, zampa_s=dict(posto=(-.09, .040, .030), tarso=-62, piede=-30), zampa_d=dict(posto=(.08, -.040, .0062), tarso=-88)), (-90, 6), 0, 1.10, (.04,0,.47)),
           ('ci03', (.30,.15,.94,.98), None, dict(V, zampa=dict(femore=-24, tibia=-170, tarso=-172, piede=176, stringe=.25, apre=0)), (90, -74), 36, 2.0, (0,0,0)),
           ('ci01', (.14,.15,.70,.90), None, dict(V, becc=6, rollio=-16, ala=dict(alza=20, polso=2, torci=14, carico=9, apri=1.0)), (-80, -38), -16, 1.65, (.0,0,.1))],
 'picchio': [('pi08', (.16,.24,.86,.93), 'aggrappato', dict(pos=(-.016,0,0), becc=117, testa=8, collo=(122,100,76), coda=dict(apri=5, alza=16)), ('<', 90, 3), 0, .235, (-.008,0,-.015)),
           ('pi07', (.06,.15,.82,.94), 'aggrappato', {}, (158, 2), 0, .235, (-.005,0,-.015)),
           ('pi06', (.18,.07,.76,.56), 'aggrappato', {}, (-118, 2), 0, .15, (-.02,0,.03)),
           ('pi02', (.20,.28,.68,.82), None, dict(V, ala=dict(alza=-48, polso=-10, piega=.08, torci=-4, carico=4, apri=1.0)), (-82, 12), 0, .29, (0,0,-.03))]}[CHI]
H = 560; pz = []
for nome, (x0, y0, x1, y1), ferma, q, (*sp, giro, alza), ruota, largo, c in CASI:
    a = pixel(bpy.data.images.load(f'{FOTO}/{nome}.jpg')); h, w = a.shape[:2]; a = ridimensiona(a[int(h*(1-y1)):int(h*(1-y0)), int(w*x0):int(w*x1)], H)
    u.metti(getattr(mod, ferma)(u, **q) if ferma else q)
    if tr: tr.hide_render = ferma is None
    # '<': la foto guarda a sinistra. Il modello si ritrae dall'altro fianco, dove batte la luce, e si specchia
    b = cam.scatta(c() if callable(c) else c, -giro if sp else giro, alza, largo, a.shape[1], H, ruota); b = b[:, ::-1] if sp else b; pz.append(np.concatenate([a, b, np.ones((H, 14, 4), np.float32)], 1))
righe = [np.concatenate(pz[i:i+2], 1) for i in (0, 2)]; L = max(r.shape[1] for r in righe)
salva(np.concatenate([np.concatenate([r, np.ones((H, L-r.shape[1], 4), np.float32)], 1) for r in righe[::-1]], 0), OUT, 84)
# ---- le misure: punti letti a occhio sulle foto di profilo (pixel), e le stesse distanze sulla sagoma del modello
ferma = {'corvo': mod.__dict__.get('posato'), 'cicogna': mod.__dict__.get('ritta'), 'picchio': mod.__dict__.get('aggrappato')}[CHI](); u.metti(ferma); G = u.posa(ferma)
if tr: tr.hide_render = True
cam.sc.render.film_transparent = True; cam.sc.render.image_settings.file_format = 'PNG'; cam.sc.render.image_settings.color_mode = 'RGBA'; N = 1000; LARGO = dict(corvo=.70, cicogna=1.15, picchio=.28)[CHI]; C0 = Vector(dict(corvo=(-.05,0,.17), cicogna=(.0,0,.50), picchio=(-.01,0,-.01))[CHI])
M = cam.scatta(C0, -90, 0, LARGO, N, N)[:, :, 3] > .5; k = LARGO/N; riga = lambda p: (int((p.x-C0.x)/k + N/2), int((p.z-C0.z)/k + N/2))
def corda(p, d):
    """Quanto e' larga la sagoma lungo d, passando per p."""
    f = lambda s: next((i for i in range(1, 900) if not M[min(N-1, max(0, int(round((p.z-C0.z)/k + N/2 + s*d.z*i)))), min(N-1, max(0, int(round((p.x-C0.x)/k + N/2 + s*d.x*i))))]), 900)
    return (f(1) + f(-1))*k
ys, xs = np.nonzero(M); mondo = lambda i: Vector(((xs[i]-N/2)*k + C0.x, 0, (ys[i]-N/2)*k + C0.z))
becco = punta(u, CHI, ferma); becco.y = 0; occhio = G['occhio.s'].translation.copy(); occhio.y = 0; coda = mondo(np.argmax((xs*k + C0.x - N/2*k - becco.x)**2 + (ys*k + C0.z - N/2*k - becco.z)**2)) if CHI != 'cicogna' else None
petto, cd = G['petto'].translation.copy(), G['coda'].translation.copy(); petto.y = cd.y = 0
def spessore(a, b, asse):
    d = Vector((asse.z, 0, -asse.x)).normalized(); c = sorted(corda(a.lerp(b, i/12), d) for i in range(13)); return c[-1] if c[-1] < 1.2*c[-2] else c[-2]   # una corda sola molto piu' lunga e' passata dentro la coscia
if CHI == 'cicogna':
    tutto = (ys.max() - ys.min())*k; terra = mondo(np.argmin(ys)).z; largh = {y: int(M[y].sum()) for y in range(ys.min(), ys.max())}
    fuori = next(y for y in range(ys.min() + 40, N) if largh[y]*k > .075); collo = G['collo.4'].translation if 'collo.4' in G else petto.lerp(occhio, .7); collo = Vector((collo.x, 0, collo.z))
    R = {'becco-occhio / altezza': ((becco-occhio).length/tutto, 179/788), 'spessore del corpo / altezza (media di due foto, .254 e .301)': (spessore(petto, petto.lerp(cd, .6), petto-cd)/tutto, (200/788 + 109/362)/2), 'zampa fuori dalle piume / altezza': ((fuori - ys.min())*k/tutto, 285/788), 'collo / altezza': (min(corda(collo.lerp(occhio, i/8*.7), Vector((1,0,0))) for i in range(9))/tutto, 43/788)}
else:
    L_ = (becco-coda).length; n_ = (1224, 360, 174) if CHI == 'corvo' else (916, 315, 184)
    R = {'spessore del corpo / becco-coda': (spessore(petto, petto.lerp(cd, .6), petto-cd)/L_, n_[1]/n_[0]), 'becco-occhio / becco-coda': ((becco-occhio).length/L_, n_[2]/n_[0])}

for n, (m, f) in R.items(): print(f'MISURA {CHI} {n}: modello {m:.3f}, foto {f:.3f} ({(m/f-1)*100:+.0f}%)')
