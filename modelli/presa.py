"""La presa. Uso: blender -b -P presa.py -- <cartella dei .blend> [prova]   (salva presa.blend; i fotogrammi li disegna gira.py)
Il lupo insegue, la lepre scarta in aria e viene presa di traverso sulla schiena. Dal morso in poi il tratto di schiena fra i denti
e' un pezzo solo con la testa del lupo: i denti non possono scivolare. Il resto della lepre pende da li', come una catena di ossa."""
import sys, os, math
QUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, QUI)
from base import *
from mathutils import Matrix, Quaternion
from mathutils.bvhtree import BVHTree
CART = sys.argv[sys.argv.index('--') + 1]; ALTRO_ = sys.argv[sys.argv.index('--') + 2:]
MOTO = open(f'{QUI}/moto.py', encoding='utf8').read().split('# ---------------------------------------------------------------- scena')[0]
def carica(chi, fa, **extra):
    sys.argv = ['x', '--', CART, chi, fa]; N = dict(__name__='moto', __file__=f'{QUI}/moto.py', DENTRO=True, **extra); exec(compile(MOTO, 'moto.py', 'exec'), N); return N

# ---------------------------------------------------------------- i due animali
bpy.ops.wm.open_mainfile(filepath=f'{CART}/lupo.blend')
L = carica('lupo', 'presa'); L['cade']()
for o in bpy.data.objects: o.name = 'L_' + o.name
with bpy.data.libraries.load(f'{CART}/lepre.blend') as (da, a): a.objects = [n for n in da.objects]
for o in a.objects:
    if o.type == 'MESH': bpy.context.collection.objects.link(o)
    else: bpy.data.objects.remove(o)
bpy.context.view_layer.update()
KH = 1/1300; PRESA_X, FONDO = 345, 14                      # dove morde: a meta' schiena, a questa profondita' (pixel della foto della lepre)
gx = lambda x: abs(x - PRESA_X)
def STRETTA(corpo, W):
    out = []
    for v, w in zip(corpo.data.vertices, W):
        x, y = v.co.x/KH+440, 548-v.co.z/KH; s = (1-ss(70, 140, gx(x)))*(1-ss(230, 330, y))
        out.append([(n, k*(1-s)) for n, k in w if k*(1-s) > .01] + [('spina2', s)] if s > .01 else w)
    tutti = range(len(W))
    for g in corpo.vertex_groups: g.remove(list(tutti))
    lega_dopo.append(out); return out
lega_dopo = []
H = carica('lepre', 'corsa', STRETTA=STRETTA)
# La carne cede fra le mascelle: una forma in piu', che si accende al morso.
def schiaccia(o):
    o.shape_key_add(name='fermo'); k = o.shape_key_add(name='morso')
    for i, v in enumerate(o.data.vertices):
        x, y = v.co.x/KH+440, 548-v.co.z/KH; g = math.exp(-(gx(x)/44)**2)*(1-ss(150, 260, y))
        if g > .01: k.data[i].co = v.co + Vector((0, -v.co.y*.42*g, -.004*g*ss(130, 80, y)))
    return k
lep = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith('L_')]
chiavi = [schiaccia(o) for o in (H['corpo'], bpy.data.objects['ciocche'])]

# ---------------------------------------------------------------- il gancio: la schiena della lepre nel sistema della testa del lupo
KL = L['K']; lupo_o, naso = L['P']((385,98)), L['P']((470,136)); av = (naso-lupo_o)/np.linalg.norm(naso-lupo_o); su = np.array([-av[1], av[0]])
v3 = lambda q: Vector((q[0], 0, q[1])); AV, SU, YY = v3(av), v3(su), Vector((0, 1, 0))
BOCCA = v3(lupo_o + av*78 - su*10)*KL                       # punto fra le mascelle, poco dietro i canini
SCHIENA = Vector(((PRESA_X-440)*KH, 0, (548-79-FONDO)*KH))
GIRO = Matrix((-YY, SU, -AV)).transposed()                  # lepre: avanti -> verso chi guarda, fianco -> palato, dorso -> gola
def aggancio(giu): return Matrix.Translation(BOCCA - SU*giu*KL) @ GIRO.to_4x4() @ Matrix.Translation(-SCHIENA)
AGG = aggancio(0)

# Quanto resta aperta la bocca: finche' i denti di sotto entrano nella pelle, non di piu'.
def mesh_riposo(o, forma):
    v = [Vector(q.co) for q in o.data.shape_keys.key_blocks[forma].data]; return BVHTree.FromPolygons(v, [p.vertices[:] for p in o.data.polygons])
B = mesh_riposo(H['corpo'], 'morso')
def dentro(p):
    q, n, _, d = B.find_nearest(p); return (d if (p-q).dot(n) < 0 else -d)*1000      # millimetri, positivo = dentro la carne
denti = []
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('dente'):
        c = sum((v.co for v in o.data.vertices), Vector())/len(o.data.vertices); p = max((v.co for v in o.data.vertices), key=lambda q: (q-c).length)
        denti.append((p.copy(), 'mandibola' in o.vertex_groups))
CAR = L['OSSA']['mandibola'][0]; c0 = v3(CAR)*KL
def mand(g): return Matrix.Translation(c0) @ Matrix.Rotation(rad(g), 4, 'Y') @ Matrix.Translation(-c0)
rad = math.radians
sotto = lambda g: sorted((dentro(inv @ (mand(g) @ p)) for p, m in denti if m), reverse=True)
# Prima il corpo scende dal palato finche' i denti di sopra entrano solo per pochi millimetri, poi si chiude la mandibola.
sopra = lambda: sorted((dentro(inv @ p) for p, m in denti if not m), reverse=True)
for giu in np.arange(0, 50, .5):
    AGG = aggancio(giu); inv = AGG.inverted()
    if sum(sopra()[:4])/4 < 9: break
STRETTO = next((g/2 for g in range(80, 0, -1) if sum(sotto(g/2)[:4])/4 > 7), 10)
print('DENTI', len(denti), 'corpo sotto il palato di px', giu, 'bocca chiusa sulla presa a gradi', STRETTO, '| mm nella carne: sotto', [round(x) for x in sotto(STRETTO)[:6]], 'sopra', [round(x) for x in sopra()[:6]])
L['GOLA_'][:] = [(-.42,9),(-.22,24),(-.08,max(40, STRETTO+16)),(-.03,max(40, STRETTO+15)),(.035,STRETTO),(2.8,STRETTO)]

# ---------------------------------------------------------------- tempo
TOT, TB = L['TOT'], L['MORSO']; TESTA_L = lambda t: L['matrici'](L['posa'](t/TOT)[0])
SALTO = .21; FL = 1.93; IN = .69                            # la lepre stacca le zampe davanti, resta in aria e viene presa
giri_h = 5
def fase_h(t): return giri_h + (FL-1) - (TB-t)*(FL-1-IN)/SALTO if t > TB-SALTO else giri_h + IN - (TB-SALTO-t)/H['TEMPO']
gancio = lambda D: D['testa'] @ AGG
FIN = gancio(TESTA_L(TB)); piana = H['matrici'](H['posa'](fase_h(TB))[0]); RAD_FIN = FIN @ piana['spina2'].inverted()
qf = RAD_FIN.to_quaternion(); arr = FIN @ SCHIENA; base0 = piana['spina2'] @ SCHIENA; off = Vector((arr.x-base0.x, .16, 0))
print('TEMPI morso a s', round(TB, 2), 'altezza m', round(arr.z, 3), 'muso verso il basso di gradi', round(math.degrees(math.asin(-(TESTA_L(TB)['testa'].to_3x3() @ AV).z))))
def lepre_corre(t):
    D = H['matrici'](H['posa'](fase_h(t))[0]); p = D['spina2'] @ SCHIENA; e = ss(TB-SALTO, TB, t); q = Quaternion().slerp(qf, e)
    dove = p + off + Vector((0, -.16*e, (arr.z-base0.z)*math.sin(e*math.pi/2)))
    R = Matrix.Translation(dove) @ q.to_matrix().to_4x4() @ Matrix.Translation(-p); return {n: R @ m for n, m in D.items()}

# ---------------------------------------------------------------- dopo il morso: ogni osso pende dal precedente
OH = {n: v for n, v in H['OSSA'].items() if not n.startswith(H['SPECIALI'])}; M3H = H['M3']; GIU = {}
for n, (a, b, l, pa) in OH.items(): GIU[n] = [pa, M3H(a, l), M3H(b, l) - M3H(a, l)]
GIU['spina1'] = ['spina2', M3H(OH['spina2'][0]), M3H(OH['spina1'][0]) - M3H(OH['spina1'][1])]; GIU['spina3'][0] = 'spina2'
ordine = ['spina1', 'spina3', 'spina4']; resto = [n for n in OH if n not in ordine + ['spina2']]
while resto:
    for n in list(resto):
        if GIU[n][0] in ordine: ordine.append(n); resto.remove(n)
CONO = dict(spina1=30, spina3=26, spina4=26, collo1=30, collo2=30, testa=36, coda1=50, coda2=40, orecchio1=45, orecchio2=40, scapola=30, omero=62, avambraccio=60, metacarpo=45, dita_a=30, femore=70, tibia=55, metatarso=45, dita_p=22)
calcio = dict(femore=42, tibia=-50, metatarso=34, omero=26, avambraccio=-34)
def morbida(passo=.001):
    """Pendolo dopo pendolo: gravita', strappi del punto a cui e' appeso, muscoli che prima lottano e poi cedono, limiti delle articolazioni."""
    N = int((TOT-TB)/passo); M0, Mm = lepre_corre(TB), lepre_corre(TB-.004)
    R0 = {n: M0[n].to_3x3() for n in OH}; Q0 = {n: (R0[GIU[n][0]].transposed() @ R0[n]) for n in ordine}; st = {}
    for n in ordine: r_ = GIU[n][2].normalized(); st[n] = [R0[n] @ r_, ((R0[n] @ r_) - (Mm[n].to_3x3() @ r_))/.004*.5]
    perni, vel, out = {}, {}, []
    griglia = np.linspace(TB, TOT, 700); MM = [gancio(TESTA_L(t)) for t in griglia]
    for k in range(N+1):
        t = k*passo; j = min(int((t/(TOT-TB))*699), 698); e = t/(TOT-TB)*699 - j; Ma = MM[j].lerp(MM[j+1], min(1, e))
        R = {'spina2': Ma.to_3x3()}; J = {'spina2': Ma @ GIU['spina2'][1]}; tono = 1-ss(.95, 1.75, t); lotta = ss(.04, .16, t)*(1-ss(1.0, 1.7, t))
        for n in ordine:
            pa, jr, r_ = GIU[n]; s_ = n.split('.')[0]; grosso = s_.startswith(('spina', 'collo', 'testa')); R_p = R[pa]; pj = J[pa] + R_p @ (jr - GIU[pa][1]); J[n] = pj
            vp = (pj - perni[n])/passo if n in perni else None; ap = (vp - vel[n])/passo if vp is not None and n in vel else Vector()
            tetto = 32 if grosso else 60
            if ap.length > tetto: ap *= tetto/ap.length
            if n in perni: vel[n] = vp
            perni[n] = pj.copy()
            Q = Q0[n].to_quaternion().slerp(Quaternion(), ss(0, .5, t)*.7)
            if s_ in calcio: Q = Quaternion((0,1,0), -rad(calcio[s_])*lotta*math.sin(2*math.pi*(4.6*t + (.5 if n.endswith('.d') else 0) + (.25 if s_ in ('omero','avambraccio') else 0)))) @ Q
            if s_ in ('spina3', 'spina4', 'spina1'): Q = Quaternion((0,1,0), -rad(13 if s_ != 'spina1' else -16)*lotta*math.sin(2*math.pi*2.3*t)) @ Q
            if s_ == 'omero': Q = Quaternion((0,1,0), -rad(55)*ss(1.0, 2.0, t)) @ Q                 # zampe davanti molli: si distendono verso la testa
            Rt = R_p @ Q.to_matrix(); vt = Rt @ r_.normalized(); d, w = st[n]; ln = max(.09, r_.length*.8)
            ka = (520 if grosso else 1100)*tono + (22 if grosso else 9)
            acc = (Vector((0, 0, -9.81)) - ap)/ln + (vt-d)*ka - w*(2*.42*math.sqrt(ka) + (6 if grosso else 3.5)); acc -= d*acc.dot(d)
            w = w + acc*passo
            massimo = 11 if grosso else 18
            if w.length > massimo: w *= massimo/w.length
            d = (d + w*passo).normalized(); w -= d*w.dot(d)
            an = d.angle(vt, 0); lim = rad(CONO[s_])
            if an > lim:
                asse = vt.cross(d).normalized(); d = Quaternion(asse, max(lim, an - .03)) @ vt;   # rientra nel limite in fretta, ma senza scatti
                fu = asse.cross(d); q_ = w.dot(fu)
                if q_ > 0: w -= fu*q_*1.15
            gr = .055 if s_.startswith('spina') else .045 if s_ in ('collo1','collo2','testa') else .014; z_ = pj.z + d.z*r_.length     # non entra nel terreno
            if z_ < gr and pj.z > gr+.005: d.z = (gr-pj.z)/r_.length; d.normalize(); w.z = max(0, w.z)
            st[n] = [d, w]; R[n] = vt.rotation_difference(d).to_matrix() @ Rt
        if k % 4 == 0: out.append({n: (J[n].copy(), R[n].to_quaternion()) for n in ordine} | {'spina2': (J['spina2'].copy(), R['spina2'].to_quaternion())})
    return out
FILM = morbida()
salti = sorted(((math.degrees(FILM[i][n][1].rotation_difference(FILM[i+2][n][1]).angle), n, round(i*.004, 2)) for n in ordine for i in range(0, len(FILM)-2, 2)), reverse=True)
salti = [(min(a, 360-a), n, t) for a, n, t in salti]; print('SCATTI lepre, gradi in 8 ms:', [(round(a), n, t) for a, n, t in sorted(salti, reverse=True)[:6]])
def faccia(t):
    """Gli occhi della lepre dopo il morso: sbarrati dal terrore, poi persi, poi le palpebre calano."""
    u = t - TB; k = lambda v: H['curva'](v, u); trema = math.sin(2*math.pi*7*u)*ss(1.5, 1.0, u)
    return dict(yaw=k([(0,10),(.12,16),(.6,4),(1.2,12),(1.9,2)]) + 2.5*trema, pitch=k([(0,2),(.2,12),(.9,8),(1.9,-4)]), su=k([(0,6),(.05,-20),(.16,11),(1.1,8),(1.9,-16),(2.5,-31)]), giu=k([(0,5),(.05,-12),(.16,9),(1.1,6),(1.9,-3),(2.5,-7)]), ciglio=k([(0,-1.5),(.05,1.5),(.2,-2.5),(1.5,-1),(2.3,.6)]), pupilla=k([(0,.45),(.2,1),(1.6,.9),(2.5,1)]))
def lepre(t):
    if t <= TB: return lepre_corre(t)
    x = min((t-TB)/.004, len(FILM)-1.001); j = int(x); D = {}
    for n in FILM[j]:
        (p0, q0), (p1, q1) = FILM[j][n], FILM[j+1][n]; D[n] = Matrix.Translation(p0.lerp(p1, x-j)) @ q0.slerp(q1, x-j).to_matrix().to_4x4() @ Matrix.Translation(-GIU[n][1])
    D['spina2'] = gancio(TESTA_L(t)); return D | H['viso'](D['testa'], faccia(t))

# ---------------------------------------------------------------- scena
sc = bpy.context.scene; cam = sc.camera; sc.render.fps = 60; LENTO = 2 if 'vicino' in ALTRO_ else 1; N = round(TOT*60*LENTO)      # intera a velocita' vera, il primo piano rallentato 2
for i in range(-10, 40):
    m = bpy.data.materials.get(f's{i%2}') or materia(f's{i%2}', 1, (.20,.24,.13) if i % 2 else (.235,.275,.155)); x = i*.4
    o = maglia('suolo', [Vector((x,-6,-.003)), Vector((x+.4,-6,-.003)), Vector((x+.4,6,-.003)), Vector((x,6,-.003))], [(0,1,2,3)]); o.data.materials.append(m)
VISTE = {'tq': (Vector((2.6, -4.2, 1.25)), 2.05), 'lato': (Vector((0, -5, .55)), 2.3), 'vicino': (Vector((2.6, -4.2, .9)), .8), 'dietro': (Vector((2.6, 4.2, .9)), .8)}
def camera(vista, t, fr):
    v, scala = VISTE[vista]; f = t/TOT; bocca = L['matrici'](L['posa'](f)[0])['testa'] @ BOCCA
    lontano = 1-ss(.65, TB+.02, t); scala *= 1 + .55*lontano*(vista not in ('vicino', 'dietro')); x = L['strada'](f)*KL + .42 + .62*lontano; c = Vector((x, 0, .42))
    if vista in ('vicino', 'dietro'): c = bocca + Vector((0, 0, -.06))
    cam.location = c + v; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = scala; cam.data.keyframe_insert('ortho_scale', frame=fr)
    cam.keyframe_insert('location', frame=fr); cam.keyframe_insert('rotation_euler', frame=fr)
sc['scala'] = 1; VISTA = next((v for v in VISTE if v in ALTRO_), 'tq')
for i in range(N+1):
    t = i/N*TOT; L['applica'](min(t/TOT, 1), i+1); H['scrivi'](lepre(t), i+1); H['chiave_viso'](faccia(t) if t > TB else H['espressione'](fase_h(t)), i+1); camera(VISTA, t, i+1)
    for k in chiavi: k.value = ss(TB-.02, TB+.05, t); k.keyframe_insert('value', frame=i+1)
sc.frame_start, sc.frame_end = 1, N; sc.view_settings.view_transform = 'Standard'; sc['morso'] = TB/TOT*N + 1; sc['secondi'] = TOT

# ---------------------------------------------------------------- misure sul modello vero, fotogramma per fotogramma
L['SCARTI'].sort(key=lambda s: -s[0]); print('LUPO piede che non arriva, px:', [(round(a,1), b, round(c*TOT-TB, 2)) for a, b, c in L['SCARTI'][:5]], 'su 232')
corpo = H['corpo']; dg = bpy.context.evaluated_depsgraph_get(); pelle = [i for i, v in enumerate(corpo.data.vertices) if gx(v.co.x/KH+440) < 30 and 548-v.co.z/KH < 190]
rif, peggio, quote, urti = None, 0, [], []; lontani = [i for i, v in enumerate(corpo.data.vertices) if gx(v.co.x/KH+440) > 130][::9]; tb_f = math.ceil(sc['morso'] + .055/TOT*N)     # a carne gia' schiacciata
for fr in [int(sc['morso'])-k for k in (12, 8, 4, 1)] + list(range(tb_f, N+1, 4)) + [N]:
    sc.frame_set(fr); dg = bpy.context.evaluated_depsgraph_get(); e = corpo.evaluated_get(dg).data
    M = L['A'].matrix_world @ L['A'].pose.bones['testa'].matrix @ L['RIP']['testa'].inverted(); Mi = M.inverted()
    q = np.array([(Mi @ (corpo.matrix_world @ e.vertices[i].co))[:] for i in pelle]); rif = q if rif is None and fr >= tb_f else rif
    if rif is not None: peggio = max(peggio, float(np.linalg.norm(q-rif, axis=1).max())*1000)
    b_ = min((corpo.matrix_world @ v.co).z for v in e.vertices); quote.append((round((fr-sc['morso'])/N*TOT, 2), round(b_, 3)))
    if fr >= tb_f:                        # la lepre attraversa il corpo del lupo, lontano dalla bocca?
        lu = L['corpo'].evaluated_get(dg).data; BL = BVHTree.FromPolygons([v.co for v in lu.vertices], [p.vertices[:] for p in lu.polygons]); fondo = 0
        for i in lontani:
            p_ = e.vertices[i].co; q_, n_, _, d_ = BL.find_nearest(p_, .08)
            if q_ and (p_-q_).dot(n_) < 0: fondo = max(fondo, d_*1000)
        urti.append((round((fr-sc['morso'])/N*TOT, 2), round(fondo)))
print('URTI, mm di lepre dentro il lupo:', [u for u in urti if u[1] > 4])
print('PRESA: la pelle fra i denti si sposta rispetto alla testa del lupo di mm', round(peggio, 2), 'su', len(pelle), 'punti; punto piu\' basso della lepre, m:', quote)
bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/presa' + ('' if VISTA == 'tq' else '-'+VISTA) + '.blend')
