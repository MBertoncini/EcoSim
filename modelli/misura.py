"""Le proporzioni che fanno sembrare grasso o asciutto un animale, prese sulla sagoma finale, pelo compreso, come si prenderebbero su una foto di profilo.
blender -b <animale.blend> -P misura.py -- <scala> <terra> <centro> <nuca x,y> <naso x,y>        (nei pixel della foto del modello)"""
import bpy, sys, os, math, tempfile, numpy as np
sc_, terra, cx, nuca, naso = sys.argv[sys.argv.index('--')+1:][:5]; sc_, terra, cx = map(float, (sc_, terra, cx)); nuca, naso = (np.array([float(v) for v in q.split(',')]) for q in (nuca, naso)); k = 1/sc_
s = bpy.context.scene; cam = s.camera; W, H = 1100, 900; cam.data.type = 'ORTHO'; cam.data.ortho_scale = W*k; s.render.resolution_x, s.render.resolution_y = W, H; s.render.resolution_percentage = 100
cam.rotation_euler = (math.pi/2, 0, 0); SU = 160                     # righe lasciate sopra lo zero della foto
cam.location = ((W/2-60-cx)*k, -5, (terra-(H/2-SU))*k); s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.filepath = os.path.join(tempfile.gettempdir(), f'sagoma{os.getpid()}.png')
for o in bpy.data.objects:
    if o.name.startswith(('corna','palco','zanne')): o.hide_render = True
bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); a = np.empty(W*H*4, np.float32); im.pixels.foreach_get(a); A = a.reshape(H, W, 4)[::-1, :, 3] > .5; os.remove(s.render.filepath)
c = lambda x, y: bool(A[int(round(y+SU)), int(round(x+60))]) if 0 <= y+SU < H and 0 <= x+60 < W else False
def sotto(x): i = np.nonzero(A[:, int(round(x+60))])[0]; return (i[0]-SU, i[-1]-SU) if len(i) else None
# tratto di ventre libero fra le zampe: dal mezzo si va avanti e indietro finche' la sagoma non scende di colpo
MEZZO = 400; b = lambda x: np.median([sotto(x+d)[1] for d in (-1, 0, 1)])
def fine(d):
    x = MEZZO
    while b(x+4*d) - b(x) < 9: x += d
    return x - 3*d
ing, gom = fine(-1), fine(1); yi, yg = b(ing), b(gom); yt = sotto(gom+30)[0]; alto = terra-yt
def zampa(y, da, a):                                                    # il tratto pieno piu' largo di quella riga, nell'intervallo
    best = n = 0
    for x in range(int(da), int(a)): n = n+1 if c(x, y) else 0; best = max(best, n)
    return best
fa, ga = zampa(yg+.25*(terra-yg), gom-60, gom+200), zampa(yi+.25*(terra-yi), 0, ing+40)
v = naso-nuca; L = np.linalg.norm(v); v = v/L; n_ = np.array([v[1], -v[0]]); p = nuca + v*L*.72; su = gi = 0
while c(*(p+n_*su)): su += .5
while c(*(p-n_*gi)): gi += .5
P = np.array([(o.matrix_world @ q.co)[:] for o in bpy.data.objects if o.name in ('capriolo','camoscio','cinghiale','ciocche') for q in o.data.vertices]); x = P[:,0]/k+cx; y = np.abs(P[:,1])/k; z = terra-P[:,2]/k; t = (x > ing+20) & (x < gom-12) & (z < yg-10)
larg = 2*np.percentile(y[t], 99.5)
print('MISURE', os.path.basename(bpy.data.filepath), {q: round(float(w), 3) for q, w in dict(petto_altezza=(yg-yt)/alto, zampa_libera=(terra-yg)/alto, ventre_sale=(yg-yi)/alto, fianco_petto=(yi-sotto(ing)[0])/(yg-yt), larghezza_profondita=larg/(yg-yt), larghezza_altezza=larg/alto, testa_altezza=L/alto, muso_testa=(su+gi)/L, avambraccio_altezza=fa/alto, gamba_altezza=ga/alto).items()}, 'colonne', ing, gom, 'garrese', yt)
