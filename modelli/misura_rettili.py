"""Le proporzioni di rana, lucertola, biscia e vipera, lette sulla superficie finita (squame comprese) e messe accanto a quelle delle foto.
Uso: blender -b --factory-startup -P misura_rettili.py -- <cartella dei .blend>
Nelle foto i punti sono presi a occhio su una griglia (nomi in fonti-rettili.md): lungo la mezzeria per i serpenti, in linea retta per gli altri. L'errore e' di circa un decimo."""
import bpy, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
CART = sys.argv[sys.argv.index('--')+1]
def leggi_(chi):
    """Punti della pelle, divisi per osso che li comanda di piu'."""
    bpy.ops.wm.open_mainfile(filepath=f'{CART}/{chi}.blend'); o = bpy.data.objects[chi]; A = bpy.data.objects['ossa']; n = {g.index: g.name for g in o.vertex_groups}; P = np.array([v.co[:] for v in o.data.vertices]); G = np.array([n[max(v.groups, key=lambda g: g.weight).group] if v.groups else '' for v in o.data.vertices]); return P, G, {b.name: (np.array(b.head_local), np.array(b.tail_local)) for b in A.data.bones}
def fetta(P, x, asse, m=.006):
    s = P[abs(P[:,0]-x) < m, asse]; return float(s.max()-s.min()) if len(s) else 0
def riga(chi, che, mod, foto): print(f'MISURA {chi:10s}{che:44s} modello {mod:6.3f}   foto {foto if isinstance(foto, str) else format(foto, ".3f")}')
for chi, (diam, testa, coda) in dict(biscia=(49.3, .035, .215), vipera=(25.3, .050, None)).items():
    import importlib; M = importlib.import_module(chi); P, G, B = leggi_(chi); tronco = P[np.char.startswith(G, 'c')]; L = P[:,0].max()-P[:,0].min(); d = [fetta(tronco, x, 1) for x in np.arange(-.3, .4, .02)]; te = P[G == 'testa']
    riga(chi, 'lunghezza su diametro piu largo', L/max(d), diam); riga(chi, 'altezza su larghezza nel punto piu largo', fetta(tronco, np.arange(-.3, .4, .02)[int(np.argmax(d))], 2)/max(d), 'da sopra non si vede'); riga(chi, 'testa su lunghezza', (P[:,0].max()-M.COLLO)/L, testa); riga(chi, 'coda su lunghezza', (M.VENT-P[:,0].min())/L, coda or 'attacco non visibile'); riga(chi, 'testa larga su collo', (te[:,1].max()-te[:,1].min())/fetta(tronco, M.COLLO-.02, 1), '1.3' if chi == 'biscia' else '1.6')
import lucertola as M
P, G, B = leggi_('lucertola'); tronco = P[np.char.startswith(G, 'c') | (G == 'testa')]; muso = P[:,0].max(); S = muso-M.VENT; lung = lambda *b: sum(np.linalg.norm(B[k][1]-B[k][0]) for k in b); d = max(fetta(tronco, x, 1) for x in np.arange(-.4, .15, .02)); a = max(fetta(tronco, x, 2) for x in np.arange(-.4, .15, .02))
riga('lucertola', 'larghezza del tronco su muso-cloaca', d/S, .19); riga('lucertola', 'altezza su larghezza del tronco', a/d, 'piatta, sotto 1'); riga('lucertola', 'testa su muso-cloaca', (muso-M.COLLO)/S, .25); riga('lucertola', 'coda su muso-cloaca', (M.VENT-P[:,0].min())/S, 'mai intera e distesa'); riga('lucertola', 'zampa dietro su muso-cloaca', lung('femore.s', 'tibia.s', 'piede.s', 'ditoP4.s')/S, 'non distesa')
P, G, B = leggi_('rana'); tronco = P[np.isin(G, ['c01', 'c02'])]; co = P[np.isin(G, ['c01', 'c02', 'testa'])]; S = co[:,0].max()-co[:,0].min(); te = P[G == 'testa']
riga('rana', 'larghezza del tronco su muso-fondo', max(fetta(tronco, x, 1) for x in np.arange(-.3, .1, .03))/S, .40); riga('rana', 'vita su torace', fetta(tronco, -.33, 1)/max(fetta(tronco, x, 1) for x in np.arange(-.2, .1, .03)), 'piu stretta, sotto 1'); riga('rana', 'testa larga su muso-fondo', (te[:,1].max()-te[:,1].min())/S, .35); riga('rana', 'coscia su muso-fondo', lung('femore.s')/S, .53); riga('rana', 'zampa dietro distesa su muso-fondo', lung('femore.s', 'tibia.s', 'tarso.s', 'piede.s', 'ditoP4.s')/S, 'non distesa')
