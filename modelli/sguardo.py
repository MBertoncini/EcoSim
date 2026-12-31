"""Le espressioni: testa in primo piano, corpo fermo. blender -b -P sguardo.py -- <cartella dei .blend> <lupo|lepre>   -> <animale>-sguardo.blend"""
import sys, os, math
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
CART, CHI = sys.argv[sys.argv.index('--') + 1:]
M = open(f'{QUI}/moto.py', encoding='utf8').read().split('cerca()\nif MOLLI: molleggia()')[0]
sys.argv = ['x', '--', CART, CHI, 'corsa']; exec(compile(M, 'moto.py', 'exec'))
# secondi: testa di lato (gira), su e giu (alza), occhi, palpebre, ciglio, pupilla, bocca, orecchie indietro
if LUPO:
    DURA = 9.5; BATTE = (1.05, 2.62, 4.55, 8.9)
    C = dict(gira=[(0,0),(1.5,0),(1.85,-20),(2.5,-20),(2.95,14),(4.2,14),(4.7,0),(9.5,0)], alza=[(0,0),(1.6,0),(2.0,5),(3.0,3),(4.7,-5),(6,-9),(7.6,-8),(8.5,0),(9.5,0)],
             yaw=[(0,0),(.6,0),(.66,9),(1.2,9),(1.27,0),(1.42,0),(1.5,-26),(1.9,-6),(2.45,-6),(2.55,26),(3.0,4),(3.4,4),(3.46,-5),(4.1,-5),(4.2,-14),(4.75,0),(9.5,0)], pitch=[(0,0),(1.5,0),(1.6,7),(2.2,0),(4.8,3),(6,7),(7.6,6),(8.4,0),(9.5,0)],
             su=[(0,-3),(1.42,-3),(1.52,7),(3.3,5),(4.5,0),(5.2,-7),(6.0,-10),(7.6,-9),(8.3,-5),(9.5,-5)], giu=[(0,-2),(1.5,3),(3.4,1),(5.2,-4),(6,-8),(7.6,-7),(8.4,-2),(9.5,-2)], ciglio=[(0,0),(1.4,0),(1.55,-2.2),(3.2,-1.4),(4.5,.5),(5.3,2.6),(6,4),(7.6,3.8),(8.4,.3),(9.5,0)],
             pupilla=[(0,.1),(1.45,.1),(1.8,.75),(3.4,.5),(5,.1),(6,0),(7.6,0),(8.6,.2),(9.5,.1)], bocca=[(0,-5.5),(5.4,-5.5),(6.0,9),(6.5,6),(7.0,11),(7.6,8),(8.2,-5.5),(9.5,-5.5)], orecchie=[(0,8),(1.4,8),(1.6,-8),(3.4,-6),(5,10),(6,46),(7.6,44),(8.4,10),(9.5,8)])
else:
    DURA = 7.5; BATTE = (.8, 6.6)
    C = dict(gira=[(0,0),(2.0,0),(2.25,16),(3.4,16),(3.7,-10),(5.0,-10),(5.5,0),(7.5,0)], alza=[(0,0),(1.6,0),(1.9,9),(4.8,9),(5.6,0),(7.5,0)], yaw=[(0,0),(1.55,0),(1.62,13),(2.6,13),(2.68,-6),(3.3,-6),(3.38,15),(4.6,12),(5.4,0),(7.5,0)], pitch=[(0,0),(1.6,0),(1.7,8),(4.4,4),(5.5,0),(7.5,0)],
             su=[(0,-12),(1.5,-12),(1.62,9),(4.8,8),(5.8,-9),(7.5,-13)], giu=[(0,-6),(1.5,-6),(1.62,8),(4.8,7),(5.8,-4),(7.5,-6)], ciglio=[(0,.6),(1.5,.6),(1.65,-2.4),(4.8,-2),(5.8,.4),(7.5,.6)], pupilla=[(0,.0),(1.55,0),(1.8,.95),(4.6,.8),(6,.15),(7.5,0)], orecchie=[(0,34),(1.5,34),(1.7,-4),(4.8,-2),(5.8,30),(7.5,34)])
sc = bpy.context.scene; cam = sc.camera; sc.render.fps = 24; N = round(DURA*24); COLLI = ('collo1', 'collo2', 'testa'); vai = lambda n, t: curva(C[n], t)
FIGLI = lambda r: [n for n in OSSA if n == r or (OSSA[n][3] and n in _disc[r])]
_disc = {r: set() for r in COLLI}
for n in OSSA:
    p = OSSA[n][3]
    while p:
        if p in _disc: _disc[p].add(n)
        p = OSSA[p][3]
def giro(p, l, asse, g): c0 = M3(p, l); return Matrix.Translation(c0) @ Matrix.Rotation(rad(g), 4, asse) @ Matrix.Translation(-c0)
for i in range(N+1):
    t = i/24; D = {n: Matrix.Identity(4) for n in OSSA}
    for r_, q in zip(COLLI, (.25, .30, .45)):
        R = giro(OSSA[r_][0], 0, 'Z', vai('gira', t)*q) @ giro(OSSA[r_][0], 0, 'Y', -vai('alza', t)*q + .5*q*math.sin(2*math.pi*t/2.6)); qui = D[r_]
        for n in {r_} | _disc[r_]: D[n] = D[n] @ R
    if LUPO: D['mandibola'] = D['testa'] @ giro(OSSA['mandibola'][0], 0, 'Y', vai('bocca', t))
    for s in 'sd':
        g = vai('orecchie', t) + (5*math.exp(-((t-3.9)/.12)**2) if s == 's' else 0); a = OSSA[f'orecchio1.{s}']; k = 1 if s == 's' else -1
        D[f'orecchio1.{s}'] = D['testa'] @ giro(a[0], a[2], 'Y', -g) @ giro(a[0], a[2], 'X', -g*.35*k); D[f'orecchio2.{s}'] = D[f'orecchio1.{s}'] @ giro(OSSA[f'orecchio2.{s}'][0], OSSA[f'orecchio2.{s}'][2], 'Y', -g*.3)
    b = max(ss(q-.05, q, t)*ss(q+.12, q+.03, t) for q in BATTE); e = {n: vai(n, t) for n in ('yaw','pitch','su','giu','ciglio','pupilla')}; e['su'] -= b*(CHIUDE[0]+e['su']); e['giu'] -= b*(CHIUDE[1]+e['giu']); e['ciglio'] += b*.5
    D |= viso(D['testa'], e)
    for n in MUSCOLI: D[n] = D[OSSA[n][3]]
    scrivi(D, i+1); chiave_viso(e, i+1)
h = M3(P((428,112)) if LUPO else P((800,-15))); v = Vector((3.2, -3.4, .55)) if LUPO else Vector((2.0, -4.4, .5)); cam.location = h + v; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = .74 if LUPO else .50
sc.frame_start, sc.frame_end = 1, N; sc.view_settings.view_transform = 'Standard'
print('FINE', N); bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{CHI}-sguardo.blend')
