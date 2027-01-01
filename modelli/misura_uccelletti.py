"""Le proporzioni della sagoma finale, penne comprese e zampe escluse, lette sul modello come si leggono sulla foto di profilo.
Uso: blender -b --factory-startup -P misura_uccelletti.py -- <specie>
spessore = la parte piu' grossa del tronco, di traverso alla linea punta del becco - punta della coda; testa = altezza del capo all'occhio, di traverso al becco (sotto si prende il tratto piu' corto, perche' a collo raccolto il mento tocca il petto);
tutto diviso per la lunghezza punta del becco - punta della coda. I numeri della foto sono presi a mano su quella indicata."""
import sys, os, math, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelletti import *
#              foto di profilo, spessore, testa
FOTO = dict(cinciallegra=('cincia-profilo', .36, .17), pettirosso=('pettirosso-profilo', .33, .16), rondine=('topino-profilo', .32, .125), cuculo=('cuculo-profilo', .225, .11), gruccione=('gruccione-profilo', .235, .125))
CHI = sys.argv[sys.argv.index('--') + 1]; mod = importlib.import_module(CHI); u = mod.costruisci(); luci(); s = motore(); cam = macchina(); K = .001*u.S
foto, sp, te = FOTO[CHI]; posa = {k: v for k, v in mod.FOTO[foto][1].items() if k != 'vola'}; u.metti(mod.posato(u, **posa)); L = 420*K; N = 1400
for o in bpy.data.objects:
    if o.type == 'MESH' and any(m and m.name.startswith(('pelle', 'unghia')) for m in o.data.materials): o.hide_render = True
c = Vector((-.05, 0, .03)); s.render.resolution_x = s.render.resolution_y = N; cam.data.ortho_scale = L; cam.location = c - Y*5; cam.rotation_euler = (math.pi/2, 0, 0)
s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; a = scatta(s, os.path.join(bpy.app.tempdir, 'misura.png')); M = a[..., 3] > .5; mm = L/K/N; s.render.film_transparent = False
px = lambda v: np.array([(v.x-c.x)/L*N + N/2, (v.z-c.z)/L*N + N/2])
T = u.A.pose.bones['testa'].matrix; e = u.D['occhio']['centro']; b = u.D['becco']['su'][-1]; R = T.translation; G = u.posa(mod.posato(u, **posa))['testa']
def sul_capo(t, z): return px(G.translation + u.capo @ Vector((t*K, 0, z*K)))
def corsa(p, d, versi=(1, -1)):
    """Quanto e' lungo il tratto pieno che parte da `p`, in direzione `d`."""
    n = 0
    for q in versi:
        v = p.copy()
        while M[int(round(v[1])), int(round(v[0]))]: v += d*q*.5; n += .5
    return n*mm
punta = sul_capo(b[0], b[1]); ys, xs = np.nonzero(M); P = np.stack([xs, ys], 1).astype(float); i = np.argmax(((P - punta)**2).sum(1)); coda = P[i]; asse = coda - punta; lung = np.linalg.norm(asse); asse /= lung; tr = np.array([-asse[1], asse[0]])
q = (P - punta) @ asse; w = (P - punta) @ tr; grosso = max((w[abs(q - lung*f) < 1].max() - w[abs(q - lung*f) < 1].min() for f in np.arange(.22, .55, .01)))*mm; lung *= mm
d = sul_capo(e[0], e[2] + 10) - sul_capo(e[0], e[2]); d /= np.linalg.norm(d); o = sul_capo(e[0], e[2])
sotto = min(corsa(o, np.array([d[0]*math.cos(r) - d[1]*math.sin(r), d[0]*math.sin(r) + d[1]*math.cos(r)]), (-1,)) for r in np.radians(range(-40, 41, 5))); testa = corsa(o, d, (1,)) + sotto
print(f'MISURA {CHI}: lunghezza {lung:.0f} mm; spessore {grosso:.1f} mm = {grosso/lung:.3f} (foto {sp}); testa {testa:.1f} mm = {testa/lung:.3f} (foto {te}); pixel di {mm:.2f} mm')
