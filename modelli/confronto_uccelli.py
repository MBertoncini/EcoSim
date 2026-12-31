"""Mette accanto a una foto il modello, nella stessa posa e dalla stessa inquadratura. Le foto non stanno nel progetto: si danno in una cartella.
blender -b -P confronto_uccelli.py -- <cartella foto> <uscita.png> <aquila|allocco>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
from uccelli import *
FOTO, OUT, CHI = sys.argv[sys.argv.index('--') + 1:]; mod = importlib.import_module(CHI); u = mod.costruisci(); luci(); V = mod.VOLO; AQ = CHI == 'aquila'
ferma = mod.posata if AQ else mod.posato
# foto, ritaglio (x0, y0, x1, y1 in frazioni, dall'alto), posa, da dove si guarda (giro, alza), rotazione dell'immagine, larghezza inquadrata, centro
CASI = [('volo4', (.10,.03,.92,.88), dict(V, becc=2, rollio=0, gira=0, testa=-6, ala=dict(alza=9, polso=7, carico=15, apri=1.0)), (-92, -62), -8, 2.1, (-.03,0,0)),
        ('posa3', (.18,.10,.72,.66), ferma(u, gira=-62, testa=-6), (-112, -6), 0, .80, (-.04,0,.22)),
        ('volo2', (.35,.02,.95,.85), dict(V, pos=(0,0,0), becc=24, testa=-8, collo=(14,8,2), coda=dict(apri=20, alza=-6), ala=dict(alza=30, polso=10, piega=.12, torci=12, carico=10, apri=1.05, porta=6), zampa=dict(femore=-60, tibia=-118, tarso=-104, piede=-20, stringe=.2)), (118, -4), 0, 1.45, (0,0,.05)),
        ('testa1', (0,0,.85,1), ferma(u), (-82, 0), 0, .150, 'testa'), ('testa2', (0,0,1,1), ferma(u), (-88, 0), 0, .20, 'testa')] if AQ else [
        ('fl2', (.08,.12,.72,.70), dict(V, becc=6, ala=dict(alza=-26, polso=-20, carico=4, apri=1, piega=.12, torci=-6)), (-8, 4), 0, 1.02, (0,0,-.05)),
        ('al1', (.15,.15,.85,.9), dict(ferma(u), ala=dict(alza=38, polso=6, piega=.05, torci=22, porta=14, apri=1.05, carico=6), coda=dict(apri=46, alza=-12), testa=-38, becc=58), (28, 0), 0, .92, (0,0,.15)),
        ('alp1', (.05,.03,.98,.99), ferma(u, gira=-120, becc=52), (-120, 6), 0, .44, (-.03,0,.07)),
        ('alp3', (.10,.02,.95,.98), ferma(u), (12, -4), 0, .42, (0,0,.08)),
        ('al2', (.05,.25,.98,.85), dict(V, becc=8, ala=dict(alza=-10, polso=-14, carico=6, apri=.95, piega=.08)), (-62, 4), 0, 1.0, (0,0,0))]
sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.view_settings.view_transform = 'Standard'; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; H = 520; pz = []
def pixel(im): a = np.empty(im.size[0]*im.size[1]*4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
for nome, (x0, y0, x1, y1), posa, (giro, alza), ruota, largo, c in CASI:
    a = pixel(bpy.data.images.load(f'{FOTO}/{nome}.jpg')); h, w = a.shape[:2]; a = a[int(h*(1-y1)):int(h*(1-y0)), int(w*x0):int(w*x1)]; W = max(8, int(a.shape[1]*H/a.shape[0])); a = a[(np.arange(H)*a.shape[0]/H).astype(int)][:, (np.arange(W)*a.shape[1]/W).astype(int)]
    u.metti(posa); c = u.A.pose.bones['testa'].matrix.translation + Vector((.022, 0, 0)) if c == 'testa' else Vector(c); g, e = rad(giro), rad(alza); d = Vector((math.cos(e)*math.cos(g), math.cos(e)*math.sin(g), math.sin(e)))
    sc.render.resolution_x, sc.render.resolution_y = W, H; cam.data.ortho_scale = largo; cam.location = c + d*5; cam.rotation_euler = ((-d).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(rad(ruota), 3, 'Z')).to_euler()
    sc.render.filepath = OUT[:-4] + '-tmp.png'; bpy.ops.render.render(write_still=True); b = pixel(bpy.data.images.load(sc.render.filepath, check_existing=False)); pz.append(np.concatenate([a, b, np.ones((H, 12, 4), np.float32)], 1))
L = max(max(p.shape[1] for p in pz), 1900); R = []; riga = []; n = 0
def chiudi(r): f = np.concatenate(r, 1); return np.concatenate([f, np.ones((H, L-f.shape[1], 4), np.float32)], 1)
for p in pz:
    if n + p.shape[1] > L: R.insert(0, chiudi(riga)); riga, n = [], 0
    riga.append(p); n += p.shape[1]
R.insert(0, chiudi(riga)); f = np.concatenate(R, 0); im = bpy.data.images.new('f', f.shape[1], f.shape[0]); im.pixels.foreach_set(f.ravel()); im.filepath_raw = OUT; im.file_format = 'PNG'; im.save(); os.remove(OUT[:-4] + '-tmp.png')
