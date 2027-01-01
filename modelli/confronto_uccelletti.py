"""Mette accanto a ogni foto il modello, nella stessa posa e dalla stessa parte. Le foto non stanno nel progetto: autori e licenze in foto-uccelletti.md.
Uso: blender -b -P confronto_uccelletti.py -- <cartella foto> <uscita.png> <specie> [foto...]
I casi li dice la specie in FOTO: nome -> (ritaglio x0,y0,x1,y1 in frazioni; posa; da dove si guarda: giro, alza; rotazione; larghezza in mm; centro in mm)."""
import sys, os, math, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelletti import *
CART, OUT, CHI, *SOLO = sys.argv[sys.argv.index('--') + 1:]; mod = importlib.import_module(CHI); u = mod.costruisci(); luci(); s = motore(); cam = macchina(); K = .001*u.S; H = 560; pz = []
if getattr(mod, 'RAMO', 0): RA = ramo(mod.RAMO, K)
for nome, (r, posa, (giro_, alza), ruota, largo, c) in mod.FOTO.items():
    if SOLO and nome not in SOLO: continue
    im = bpy.data.images.load(f'{CART}/{nome}.jpg'); a = pixel(im); h, w = a.shape[:2]; a = a[int(h*(1-r[3])):int(h*(1-r[1])), int(w*r[0]):int(w*r[2])]; W = max(8, int(a.shape[1]*H/a.shape[0])); a = a[(np.arange(H)*a.shape[0]/H).astype(int)][:, (np.arange(W)*a.shape[1]/W).astype(int)]
    vola = posa.pop('vola', False); q = {**mod.VOLO, **posa} if vola else mod.posato(u, **posa); u.metti(q); g, e = rad(giro_), rad(alza); d = Vector((math.cos(e)*math.cos(g), math.cos(e)*math.sin(g), math.sin(e))); c = Vector(c)*K
    if getattr(mod, 'RAMO', 0): RA.hide_render = bool(vola)
    s.render.resolution_x, s.render.resolution_y = W, H; cam.data.ortho_scale = largo*K*(1 if W >= H else H/W); cam.location = c + d*5; cam.rotation_euler = ((-d).to_track_quat('-Z', 'Y').to_matrix() @ Matrix.Rotation(rad(ruota), 3, 'Z')).to_euler()
    pz.append(np.concatenate([a, scatta(s, OUT[:-4] + '-tmp.png'), np.ones((H, 12, 4), np.float32)], 1))
L = max(max(p.shape[1] for p in pz), 2000); R, riga, n = [], [], 0
def chiudi(r): f = np.concatenate(r, 1); return np.concatenate([f, np.ones((H, L-f.shape[1], 4), np.float32)], 1)
for p in pz:
    if n + p.shape[1] > L: R.insert(0, chiudi(riga)); riga, n = [], 0
    riga.append(p); n += p.shape[1]
R.insert(0, chiudi(riga)); scrivi(np.concatenate(R, 0), OUT); os.remove(OUT[:-4] + '-tmp.png')
