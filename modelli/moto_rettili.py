"""Il moto di rana, lucertola, biscia e vipera, sulle ossa fatte da rettili.py.
Uso: blender -b -P moto_rettili.py -- <cartella dei .blend> <rana|lucertola|biscia|vipera> <scena> [foglio] [vista=alto|fianco|vicino] [quanti=12; con 1 fa un solo quadro grande, per il confronto con le foto]
Chi striscia segue una traccia: ogni punto del corpo passa dove e' passata la testa, quindi di lato non scivola per costruzione. Chi cammina tiene il piede
fermo dove l'ha posato finche' non lo stacca. Salto e nuoto seguono le forze. Unita': corpi (vedi i modelli) e secondi veri."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from moto_insetti import *
import rettili as RT
from rettili import motore, tavola, leggi, scrivi as scrivi_immagine

class PosaR(Posa):
    """Come `Posa`, con in piu' le catene distese su una curva, gli arti a due o tre ossa e le ossa che si gonfiano."""
    def __init__(s, A):
        super().__init__(A); s.S = {}; s.allunga = 0
        for b in A.data.bones: b.inherit_scale = 'NONE'
    def nuova(s): s.G = {}; s.S = {}
    def metti(s, b, M): s.G[b] = M
    def corpo(s, M): s.G['c01'] = M
    def distesa(s, ossa, f, s0, su=lambda q: Z):
        """Ogni osso comincia dove finisce quello prima e cade sulla curva `f(s)`: la catena non si allunga mai."""
        p, q = f(s0), s0
        for b in ossa:
            L = (s.coda[b]-s.testa_[b]).length; a, c = q + L*.3, q + L*1.02
            while (f(c)-p).length < L and c < q+6*L: c += L*.3
            for _ in range(18): m = (a+c)/2; a, c = (m, c) if (f(m)-p).length < L else (a, m)
            n = f(c); s.allunga = max(s.allunga, abs((n-p).length-L)/L); s.punta_(b, p, n-p, su((q+c)/2), Z); p, q = s.g(b) @ s.coda[b], c
        return p, q
    def testa(s, d, su=Z): s.punta_('testa', s.g('c01') @ s.testa_['testa'], d, su, Z)
    def arto(s, ossa, F, tarso=None, polo=None):
        """Il piede `F` e' dato, le ossa sopra lo raggiungono. `tarso`: verso del terzo osso, per la rana. Il ginocchio resta dalla parte del riposo, o verso `polo` (negli assi dell'animale)."""
        pi = ossa[-1]; s.G[pi] = F; cav = F @ s.testa_[pi]; a, b = ossa[:2]; R3 = s.g(s.padre[a]).to_3x3(); h = s.g(s.padre[a]) @ s.testa_[a]
        if tarso is not None:
            t = ossa[2]; L = (s.coda[t]-s.testa_[t]).length; d = unit(tarso); s.punta_(t, cav-d*L, d, F.to_3x3() @ Z, Z); cav = cav-d*L
        h0, g0, k0 = s.testa_[a], s.coda[a], s.coda[b]; x0 = unit(k0-h0); su0 = unit((g0-h0) - x0*(g0-h0).dot(x0)); D = cav-h; LF, LT = (g0-h0).length, (k0-g0).length; m = (LF+LT)*.9985
        if D.length-m > s.tirato: s.tirato, s.chi_t = D.length-m, f'{a}@{s.quadro}'
        d = min(max(D.length, abs(LF-LT)*1.03+1e-4), m); x = unit(D); su = unit(R3 @ Vector(polo)) if polo else R3 @ su0; su = unit(su - x*su.dot(x)); u = (LF*LF-LT*LT+d*d)/(2*d); gi = h + x*u + su*math.sqrt(max(0, LF*LF-u*u)); n0, n = x0.cross(su0), x.cross(su)
        s.punta_(a, h, gi-h, n, n0); s.punta_(b, gi, (h+x*d)-gi, n, n0)
        if D.length > m: s.G[pi] = Matrix.Translation(h+x*d-cav) @ s.G[pi]; tarso is not None and s.G.__setitem__(ossa[2], Matrix.Translation(h+x*d-cav) @ s.G[ossa[2]])
    def scrivi(s, f):
        s.quadro = f+1; P = {b: s.g(b) @ s.R[b] for b in s.R}
        for b, p in P.items():
            pa = s.padre[b]; B = (s.R[pa].inverted() @ s.R[b]).inverted() @ P[pa].inverted() @ p if pa else s.R[b].inverted() @ p; pb = s.A.pose.bones[b]; q = B.to_quaternion()
            if b in s.vecchi and q.dot(s.vecchi[b]) < 0: q.negate()
            s.vecchi[b] = q; pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=f); t = B.to_translation()
            if t.length > 1e-6 or b in s.S or b in getattr(s, 'mosse', set()) or not pa: s.mosse = getattr(s, 'mosse', set()) | {b}; pb.location = t; pb.keyframe_insert('location', frame=f)
            if b in s.S or b in getattr(s, 'gonfie', set()): s.gonfie = getattr(s, 'gonfie', set()) | {b}; k = s.S.get(b, 1); pb.scale = k if isinstance(k, tuple) else (k, 1, k); pb.keyframe_insert('scale', frame=f)
DRITTO = Matrix.Identity(4)
trasl = Matrix.Translation
def giro(z=0, y=0, x=0): return (rot('Z', z) @ rot('Y', -y) @ rot('X', x)).to_4x4()

# ==== scene ===========================================================================================================================================
def suolo(x, y, passo, colori=((.20,.155,.105), (.33,.27,.19)), alto=lambda x, y: 0, grana=1.0, nome='terra'):
    X_, Y_ = np.meshgrid(np.arange(*x, passo), np.arange(*y, passo), indexing='ij'); F_ = np.vectorize(alto); o = griglia(nome, X_, Y_, F_(X_, Y_).astype(float), materia(nome, .95)); colora(o, lambda p, n: mix(*colori, .5+.9*noise.noise(Vector(p)*9*grana)+.5*noise.noise(Vector(p)*31*grana))); return o
def lago(x, y, passo, z=lambda x, y: 0, alfa=.55):
    X_, Y_ = np.meshgrid(np.arange(*x, passo), np.arange(*y, passo), indexing='ij'); m = materia_semplice('acqua', (.045,.085,.075), .10, alfa, .6); o = griglia('acqua', X_, Y_, X_*0, m); return o, X_, Y_
def aggiungi(chi, scala):
    """Un altro degli animali del gruppo, come preda."""
    prima = set(bpy.data.objects)
    with bpy.data.libraries.load(f'{CART}/{chi}.blend') as (da, a): a.objects = [n for n in da.objects if n in (chi, 'ossa')]
    nuovi = [o for o in a.objects if o]; [bpy.context.collection.objects.link(o) for o in nuovi if o.name not in bpy.context.collection.objects]; A = next(o for o in nuovi if o.type == 'ARMATURE'); A.scale = (scala,)*3; return A

# ---- chi striscia
class Traccia:
    """Una linea a terra, misurata lungo se stessa. `verso(s)`: dove guarda, in radianti."""
    def __init__(s, verso, lunga, da=(0, 0), passo=.0015):
        n = int(lunga/passo)+2; s.q = np.arange(n)*passo; a = np.array([verso(q) for q in s.q]); s.x = da[0] + np.concatenate([[0], np.cumsum(np.cos(a[:-1]))])*passo; s.y = da[1] + np.concatenate([[0], np.cumsum(np.sin(a[:-1]))])*passo
    def __call__(s, q): return V(float(np.interp(q, s.q, s.x)), float(np.interp(q, s.q, s.y)), 0)
    def distanza(s, p): return float(np.sqrt((s.x-p.x)**2+(s.y-p.y)**2).min())
def assaggia(P, t, ogni=.9, scala=1.0, avvio=.15):
    """La lingua esce, vibra due o tre volte e rientra."""
    u = (t-avvio) % ogni; k = ss(0, .06, u)*ss(.34, .26, u); v = math.sin(u*2*math.pi*9); L = (P.coda['lingua1']-P.testa_['lingua1']).length/.35*scala; P.S['lingua1'] = (1, 1, 1)
    P.G['lingua1'] = P.g('testa') @ trasl(V(L*.95*k, 0, 0)); P.ruota('lingua2', rot('Y', -26*v*k))
    for l, q in LATI: P.ruota(f'forca.{l}', rot('Z', 14*q*k) @ rot('Y', -16*v*k))
def scena_striscia(chi, vel, onda, ampio, N, fps, alza):
    import importlib; M = importlib.import_module(chi); P = PosaR(bpy.data.objects['ossa']); ossa = [b for b in P.R if b[0] == 'c']; Lc = M.COLLO+.5; ts = Traccia(lambda q: rad(ampio)*math.cos(2*math.pi*q/onda)*(1+.18*math.sin(q*3.1)), 1.35+vel*N/fps+.3)
    f0 = 1.02; via = []; peggio = 0; scorre = 0; prima = None
    quota = lambda s_: M.FORMA(M.COLLO-min(s_, Lc))[0] if s_ > 0 else M.FORMA(M.COLLO)[0]
    for i in range(N):
        t = i/fps; S = f0 + vel*t; P.nuova(); su = lambda s_: alza*ss(.085, .0, s_)
        f = lambda s_: ts(S-s_) + V(0, 0, quota(s_) + su(s_)); P.distesa(ossa, f, 0); d = ts(S+.03)-ts(S-.01); P.testa(V(d.x, d.y, -.10*(alza > 0)*d.length)); assaggia(P, t, .75)
        pti = [P.g(b) @ P.testa_[b] for b in ossa]; peggio = max([peggio]+[ts.distanza(p) for p in pti])
        if prima:          # quanto di lato si e' mosso ogni pezzo, rispetto a dove guarda
            for a, b, c in zip(prima, pti, pti[1:]): dd = b-a; tt = unit(V(b.x-c.x, b.y-c.y, 0)); scorre = max(scorre, abs(dd.x*-tt.y + dd.y*tt.x)/max(1e-9, dd.length))
        prima = pti; P.scrivi(i); via.append(ts(S-.42))
    print(f'{chi.upper()} striscia: {vel:.2f} corpi/s; il punto piu lontano dalla traccia {peggio*100:.3f} centesimi di corpo; di lato al massimo {scorre*100:.1f}% dello spostamento (le curve), catena allungata {P.allunga*100:.3f}%')
    suolo((-1.2, 2.4), (-.9, .9), .02, grana=3); return P, N, fps, via, {'alto': (-90, 62, .98), 'fianco': (-80, 14, .8), 'vicino': (-50, 22, .34)}, None, V(0,0,0)
def scena_nuota(N=36, fps=24):
    import biscia as M; P = PosaR(bpy.data.objects['ossa']); ossa = [b for b in P.R if b[0] == 'c']; FR, ON = 1.5, .62; onda_v = FR*ON; vel = .72*onda_v; via = []; lat = lambda s_: .012 + .060*ss(0, .8, s_)
    # l'onda corre verso la coda piu' in fretta di quanto lui avanza: la differenza e' l'acqua che spinge indietro
    def y(s_, t): return lat(s_)*math.sin(2*math.pi*(FR*t - s_/ON))
    o, X_, Y_ = lago((-1.5, 2.3), (-1.0, 1.0), .016); S = []
    for i in range(N):
        t = i/fps; P.nuova(); x0 = vel*t; f = lambda s_: V(x0-s_, y(s_, t), .0085*ss(.13, .0, s_) - .0055 - .012*ss(.35, .9, s_)); P.distesa(ossa, f, 0); P.testa(V(1, .5*(y(0, t)-y(.05, t))/.05, .06)); assaggia(P, t, .8); P.scrivi(i); via.append(V(x0-.40, 0, 0)); S.append((x0, t))
    def prima(i):
        x0, t = S[i]; X1, Y1 = X_-x0-.03, Y_; die = np.maximum(-X1, 0); fr = np.abs(np.abs(Y1)-.30*die); z = .0032*np.cos(fr*95)*np.exp(-fr*16)*np.exp(-die*1.1)*(X1 < .02); z += .0011*np.sin(X_*21+Y_*13+t*3)*np.sin(Y_*17-t*2)
        s_ = np.clip(-X1-.03, 0, .955); cor = np.array(.012 + .060*np.clip(s_/.8, 0, 1)**2*(3-2*np.clip(s_/.8, 0, 1)))*np.sin(2*np.pi*(FR*t-s_/ON)); z += -.0022*np.exp(-((Y_-cor)/.018)**2)*(X1 < 0)*(X1 > -.9); c = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', c); c[2::3] = z.ravel(); o.data.vertices.foreach_set('co', c); o.data.update()
    print(f'BISCIA nuota: onda {onda_v:.2f} corpi/s verso la coda, avanza {vel:.2f}: scivola del {100*(1-vel/onda_v):.0f}%, valore scelto e non misurato; catena allungata {P.allunga*100:.3f}%'); return P, N, fps, via, {'alto': (-90, 55, .95), 'fianco': (-70, 16, .7), 'vicino': (-50, 20, .32)}, prima, V(0,0,0)
def scena_ingoia(N=72, fps=6):
    """Dalle zampe, come nella foto: prima un lato della mandibola, poi l'altro, e la rana sparisce a piccoli tratti."""
    import biscia as M; P = PosaR(bpy.data.objects['ossa']); ossa = [b for b in P.R if b[0] == 'c']; SC = .066; RA = aggiungi('rana', SC); Q = PosaR(RA); S = 1.02; ts = Traccia(lambda q: (1.25*math.sin(q*6.2)+.25)*ss(S-.16, S-.30, q), 1.6); via = []; T = N/fps; ix = [M.COLLO - P.testa_[b].x for b in ossa]
    boc = ts(S)+V(0,0,.0); d = unit(ts(S+.02)-ts(S-.02)); ang = math.degrees(math.atan2(d.y, d.x)); quota = lambda s_: M.FORMA(M.COLLO-max(0, min(s_, .969)))[0]
    for i in range(N):
        t = i/fps; k = curva(t, [(.5, 0), (T*.72, 1)]); passo_ = math.sin(t*2*math.pi*.9); dentro = .058 + .108*(k*(1 + .0) + .018*passo_*(0 < k < 1)); fine = ss(T*.72, T*.84, t); P.nuova(); testa_su = (.010 + .016*ss(0, 1, k))*(1-.3*fine)
        f = lambda s_: ts(S-s_) + V(0, 0, quota(s_) + testa_su*ss(.10, .0, s_)); P.distesa(ossa, f, 0); apre = 1-fine
        for b, s_ in zip(ossa, ix): r_ = dentro-.095 + .16*fine; g_ = (1.30*math.exp(-((s_-r_)/.046)**4) + .75*math.exp(-((s_-r_-.075)/.045)**2) + .85*math.exp(-((s_-r_+.050)/.022)**2)*(1-fine))*ss(0, .2, t+.2)*(.35+.65*ss(.0, .045, s_)); g_ = max(g_, .30*ss(.05, .0, s_)*apre); P.S[b] = 1 + g_
        P.testa(unit(d + V(0,0,.05 + .30*apre + .05*passo_*apre))); P.ruota('mandibola', rot('Y', (30 + 4*passo_)*apre + .0) @ rot('Z', 5*math.cos(t*2*math.pi*.9)*apre)); P.S['mandibola'] = (1+.75*apre, 1, 1); P.S['testa'] = (1+.32*apre, 1, 1+.16*apre); P.scrivi(i)
        # la rana: zampe dietro distese gia' dentro, il corpo scende lungo la gola
        R0 = trasl(ts(S-dentro+.100) + V(0, 0, quota(0)+testa_su*.9*ss(.10, .0, max(0, dentro-.10))-.0015)) @ giro(ang, 0); RA.matrix_world = R0 @ Matrix.Scale(SC, 4) @ trasl(V(0,0,-.19)); RA.rotation_mode = 'QUATERNION'; RA.keyframe_insert('location', frame=i); RA.keyframe_insert('rotation_quaternion', frame=i); Q.nuova(); Q.corpo(DRITTO)
        for l, q in LATI:
            dd = lambda y_, z_: unit(V(-1, y_*q, z_)); b = [f'femore.{l}', f'tibia.{l}', f'tarso.{l}', f'piede.{l}']; p = Q.g('c02') @ Q.testa_[b[0]]
            for b_, v_ in zip(b, (dd(.10,.02), dd(-.06,0), dd(-.02,0), dd(0,0))): Q.punta_(b_, p, v_, Z, Z); p = Q.g(b_) @ Q.coda[b_]
            for h in range(1, 6): bb = f'ditoP{h}.{l}'; Q.punta_(bb, p, dd(.03*(3-h), 0), Z, Z)
            sbr = 10*math.sin(t*5+q)*(1-k); Q.ruota(f'omero.{l}', rot('Z', q*(18+sbr)) @ rot('X', -q*8)); Q.ruota(f'avambraccio.{l}', rot('Z', q*(25+sbr)))
        for b in Q.R:                                                             # cio' che e' gia' in gola e' stretto contro il corpo
            if b.startswith(('omero', 'avambraccio', 'mano', 'ditoA')): Q.S[b] = 1 - .96*ss(.55, .68, k)
            elif b.startswith(('femore', 'tibia', 'tarso', 'piede', 'ditoP')): Q.S[b] = .05
            else: Q.S[b] = 1 - (.52 if b[0] == 'c' else .80)*ss(-.012, .022, dentro-.100-Q.testa_[b].x*SC)      # ogni pezzo si stringe quando passa le mascelle
        Q.scrivi(i); via.append(boc - d*.05)
    RA.hide_render = False; suolo((-1, 2), (-1, 1), .02, grana=3)
    def prima(i): bpy.data.objects['rana'].hide_render = curva(i/fps, [(.5, 0), (T*.72, 1)]) > .80      # anche il muso ha passato le mascelle: da qui la si indovina solo dal rigonfiamento
    print(f'BISCIA ingoia: rana di {SC:.3f} corpi, larga {.356*SC:.4f} contro una testa di {.0142:.4f}: la bocca si allarga del {75}%'); return P, N, fps, via, {'vicino': (ang-62, 24, .24), 'alto': (-90, 60, .7)}, prima, V(0,0,.01)

# ---- la vipera: spire e morso
def spire(r1=.100, r0=.036, passo=.0435, verso=0.0, n=900):
    """Una spirale: dalla punta della coda, fuori, al principio del collo, dentro. Torna i punti dal centro in fuori e dove guarda la fine interna."""
    giri = (r1-r0)/passo; a = np.linspace(0, giri*2*math.pi, n); r = r0 + passo*a/(2*math.pi); a0 = verso - math.pi/2; return np.stack([r*np.cos(a0-a), r*np.sin(a0-a)], 1)
def scena_vipera(cosa):
    import vipera as M; P = PosaR(bpy.data.objects['ossa']); ossa = [b for b in P.R if b[0] == 'c']; NC = 14; L = (P.coda['c05']-P.testa_['c05']).length; D = 0.0; c = spire(verso=D); seg = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(c, axis=0).T))]); fuori = ossa[NC:]; quota = lambda s_: M.FORMA(M.COLLO-s_)[0]
    def giu(s_): p = s_-NC*L; r = min(p, seg[-1]); x, y = (float(np.interp(r, seg, c[:,j])) for j in (0, 1)); e = max(0, p-seg[-1]); t1 = c[-1]-c[-20]; t1 = t1/np.hypot(*t1); return V(x+t1[0]*e*.8, y+t1[1]*e*.8, quota(s_) + .030*ss(.07, 0, p))
    anc = giu(NC*L); morso = cosa == 'morso'; fps, N = (240, 72) if morso else (12, 48); TG = .130; via = []; vmax = 0; prec = None; punte = []
    if morso: LA = aggiungi('lucertola', .105); W = PosaR(LA)
    def carica(t): return curva(t, [(.015,1),(TG,0),(TG+.035,.02),(TG+.20,.80),(.5,.86)]) if morso else 1 + .012*math.sin(t*1.3)
    def collo(k, t):
        """k = 1: il collo a S, carico sopra le spire; k = 0: disteso sulla preda. Le due pose si mescolano negli angoli, cosi' la lunghezza resta quella."""
        p = anc.copy(); pti = [p.copy()]
        for j in range(NC):
            u = (j+.5)/NC; yaw = D + rad(8 + 117*k)*math.sin(2*math.pi*u)*(1 if k > .0 else 1); bec = rad(24*k*ss(0, .3, u)*ss(.75, .45, u) - 6*k*ss(.7, 1, u)) + (1-k)*rad(16*ss(.35, .0, u) - 15*ss(.25, .9, u)); p = p + V(math.cos(yaw)*math.cos(bec), math.sin(yaw)*math.cos(bec), math.sin(bec))*L; pti.append(p.copy())
        return pti[::-1]
    fin = collo(0, 0)[0]
    if morso: LA.location = V(fin.x+.050, fin.y+.006, 0); LA.rotation_euler = (0, 0, rad(100))
    for i in range(N):
        t = i/fps; k = carica(t); P.nuova(); pti = collo(k, t); p = pti[0]
        for j in range(NC): b = ossa[j]; P.punta_(b, pti[j], pti[j+1]-pti[j], Z, Z)
        P.distesa(fuori, giu, NC*L); dt_ = unit(pti[0]-pti[1]); apri_ = curva(t, [(TG-.060,0),(TG-.018,1),(TG+.012,1),(TG+.022,.50),(TG+.055,.55),(TG+.13,0)]) if morso else 0
        gira_ = 0 if morso else 5*math.sin(t*.8); P.testa(rot('Z', gira_) @ unit(V(1, 0, -.10*(1-k)) + dt_*.25) if True else dt_); P.ruota('testa', (P.g('testa').to_3x3().transposed() @ Matrix.Identity(3) @ P.g('testa').to_3x3())) if False else None
        if morso: P.G['testa'] = P.g('testa') @ trasl(P.testa_['testa']) @ rot('Y', -46*apri_).to_4x4() @ trasl(-P.testa_['testa']); P.ruota('mandibola', rot('Y', 78*apri_)); [P.ruota(f'dente.{l}', rot('Y', -98*apri_)) for l in 'sd']
        else: assaggia(P, t, 1.6, 1, .3)
        te = P.g('testa') @ V(.5, 0, .011)
        if prec is not None: vmax = max(vmax, (te-prec).length*fps)
        prec = te; P.scrivi(i); via.append(V(.13, 0, .02) if morso else V(0,.03,.015))
        if morso:            # la lucertola sobbalza quando i denti entrano
            W.nuova(); colpo = ss(TG, TG+.02, t)*ss(TG+.16, TG+.05, t); f = ss(TG+.05, TG+.2, t); W.corpo(trasl(V(f*.9, .10*colpo, .03*colpo)) @ giro(14*colpo*math.sin(t*90))); W.scrivi(i)
    lung = sum((P.coda[b]-P.testa_[b]).length for b in ossa); print(f'VIPERA {cosa}: spire larghe {2*.1:.2f} corpi, collo carico {NC*L:.2f}' + (f'; colpo lungo {(fin-collo(1,0)[0]).length:.2f} corpi in {(TG-.015)*1000:.0f} ms, punta a {vmax:.1f} corpi/s ({vmax*.65:.1f} m/s per 65 cm)' if morso else ''))
    suolo((-.6, .9), (-.6, .6), .012, grana=4); return P, N, fps, via, {'alto': (-90, 60, .46 if not morso else .62), 'fianco': (-80, 16, .58), 'vicino': (-70, 30, .30)}, None, V(0,0,0)

# ---- la lucertola
class Passo:
    """Zampe in diagonale, tronco che si piega a C da un lato e dall'altro, coda che porta indietro l'onda. Tutto e' detto su un terreno steso: `T(u, y)` lo avvolge su quello vero."""
    AV = [(f'omero.{l}', f'avambraccio.{l}', f'mano.{l}') for l in 'sd']; DI = [(f'femore.{l}', f'tibia.{l}', f'piede.{l}') for l in 'sd']
    def __init__(s, P, strada, T=None, lungo=lambda v: .42+.030*v, tiene=lambda v: max(.30, .62-.022*v), fine=3.0, piega=.085):
        import lucertola as M; s.M, s.P = M, P; s.T = T or (lambda u, y: trasl(V(u, y, 0))); n = 4000; s.t = np.linspace(0, fine, n); s.u = np.array([strada(t) for t in s.t]); v = np.gradient(s.u, s.t); s.v = v; fa = np.concatenate([[0], np.cumsum((v/np.array([lungo(z) for z in v]))[:-1]*np.diff(s.t))]); s.fa, s.tiene, s.piega = fa, tiene, piega; s.scivola = 0; s.fermi = {}; s.mezzo = tiene(v.max())/2
        s.zampe = {f'{k}{l}': (n_[j], (0 if (k == 'A') == (l == 's') else .5)) for k, n_ in (('A', s.AV), ('P', s.DI)) for j, l in enumerate('sd')}
    def a(s, arr, t): return float(np.interp(t, s.t, arr))
    def quando(s, f): return float(np.interp(f, s.fa + np.arange(len(s.fa))*1e-9, s.t))
    def curva(s, t):
        u, f, v = s.a(s.u, t), s.a(s.fa, t), s.a(s.v, t); D = s.tiene(v); w = 2*math.pi*(f - D/2 + .25); B = s.piega*ss(0, 1.5, v); cw = lambda d: math.cos(w - math.pi/2 - d)
        def y(x):
            if x > -.42: return B*cw(0)*math.cos(3.49*(x+.11))*1.0
            k = ss(-.42, -1.1, x); return B*(cw(0)*math.cos(3.49*(x+.11))*(1-k)*math.exp((x+.42)*1.2) + 1.9*k*cw((x+.42)*-3.3)*(1-.35*ss(-1.2, -2.2, x)))
        def punto(q): x = s.M.COLLO-q; p = s.T(u+x, y(x)); return p @ V(0, 0, s.M.FORMA(max(x, -2.2))[0]-.004*ss(2, 10, v))
        return punto, u
    def posa(s, t, coda=True, guarda=0):
        P = s.P; f_, u = s.curva(t); P.nuova(); ossa = [b for b in P.R if b[0] == 'c'] + ([b for b in P.R if b[0] == 'k'] if coda else []); su = lambda q: s.T(u+s.M.COLLO-q, 0).to_3x3() @ Z; P.distesa(ossa, f_, 0, su); N_ = s.T(u+s.M.COLLO, 0); P.testa(rot('Z', guarda) @ unit(unit(f_(-.02)-f_(.10))*.6 + N_.to_3x3() @ X*.4 - su(0)*.05), su(0))
        fase, v = s.a(s.fa, t), s.a(s.v, t); D = s.tiene(v)
        for n, (z, of) in s.zampe.items():
            r = P.coda[z[2]].copy(); g = fase + of; c = math.floor(g); h = g-c; q = 1 if n[1] == 's' else -1; av = n[0] == 'A'; larga = r.y*(1-.10*ss(3, 12, s.v.max()))
            posto = lambda k: s.a(s.u, s.quando(k + s.mezzo - of)) + r.x + (-.05 if av else .05)
            alza = rulla = 0.0
            if h < D or v < .05 and h < D+.02: uu = posto(c); rulla = (0 if av else 55)*ss(D*.55, D, h) + (30 if av else 0)*ss(D*.7, D, h)
            else: k = (h-D)/(1-D); uu = posto(c) + (posto(c+1)-posto(c))*ss(0, 1, k); alza = (.050 if av else .060)*math.sin(math.pi*k); rulla = (55 if not av else 30)*(1-ss(0, .55, k)) - 14*ss(.55, .9, k)*ss(1, .9, k)
            F = s.T(uu, larga) @ trasl(V(0, 0, alza + r.z)) @ giro(0 if av else -q*10*ss(2, 10, v), -rulla) @ trasl(-r); P.arto(z, F)
            if h < D:
                w_ = s.T(uu, larga).to_translation()
                if s.fermi.get(n, (None,))[0] == c: s.scivola = max(s.scivola, (w_-s.fermi[n][1]).length)
                s.fermi[n] = (c, w_)
            for j in range(1, 6): P.ruota(f'dito{"A" if av else "P"}{j}.{n[1]}', rot('Y', -rulla*.92 + 22*(alza > .005)))
        return u
def roccia(x, y):
    """Un masso coi fianchi ripidi: si sale, si passa sopra."""
    return 1.15*ss(.55, 1.45, x) + .035*noise.noise(V(x*2.1, y*1.2, 3)) + .010*noise.noise(V(x*8, y*8, 1))
def scena_lucertola(cosa):
    P = PosaR(bpy.data.objects['ossa']); via = []; T = None; prima = None
    if cosa == 'passo': fps, N, strada = 60, 48, lambda t: 2.1*t
    elif cosa == 'scatto': fps, N, strada = 240, 60, lambda t: 0 if t < .03 else (.5*190*(t-.03)**2 if t < .115 else .5*190*.085**2 + 16.15*(t-.115))
    elif cosa == 'pietra':
        fps, N, strada = 30, 60, lambda t: 1.15*t; xs = np.linspace(-4, 5, 1800); zs = np.array([1.15*ss(.55, 1.45, x) for x in xs]); sl = np.concatenate([[0], np.cumsum(np.hypot(np.diff(xs), np.diff(zs)))]); sl -= np.interp(0, xs, sl)
        def T(u, y):
            x = float(np.interp(u, sl, xs)); e = .16; a, b = float(np.interp(u-e, sl, xs)), float(np.interp(u+e, sl, xs)); za, zb = 1.15*ss(.55, 1.45, a), 1.15*ss(.55, 1.45, b); d = unit(V(b-a, 0, zb-za)); M = telaio(d, Z); return trasl(V(x, y, roccia(x, y))) @ M.to_4x4()
    else: fps, N, strada = 120, 72, lambda t: 0 if t < .14 else (.5*150*(t-.14)**2 if t < .22 else .5*150*.08**2 + 12*(t-.22))
    w = Passo(P, strada, T, fine=N/fps+.6)
    if cosa == 'coda':
        # qualcuno la tiene per la coda: lei contrae l'anello, si stacca e corre; il pezzo lasciato si contorce e attira l'attenzione
        TG = .15; k = [b for b in P.R if b[0] == 'k']; L = [(P.coda[b]-P.testa_[b]).length for b in k]; ferma = None
    for i in range(N):
        t = i/fps; u = w.posa(t, cosa != 'coda' or t < TG, 10*math.sin(t*3) if cosa == 'passo' else 0)
        if cosa == 'coda':
            if t < TG: ferma = [P.g(b) @ P.testa_[b] for b in k] + [P.g(k[-1]) @ P.coda[k[-1]]]
            else:
                e = t-TG; base = 5; am = ss(0, .05, e); p0 = ferma[base]; a0 = math.atan2(ferma[base].y-ferma[base+1].y, ferma[base].x-ferma[base+1].x); ang = [a0 + rad(am*(62*math.sin(e*46 - j*.85) + 26*math.sin(e*19+j*.3))) for j in range(len(k))]; salto = .10*abs(math.sin(e*23))*am; pt = {base: p0 + V(0, 0, salto)}
                for j in range(base-1, -1, -1): pt[j] = pt[j+1] + V(math.cos(ang[j]), math.sin(ang[j]), .25*math.sin(e*31+j)*am)*L[j]/math.sqrt(1+(.25*math.sin(e*31+j)*am)**2)
                for j in range(base, len(k)): pt[j+1] = pt[j] - V(math.cos(ang[j]), math.sin(ang[j]), 0)*L[j]
                for j, b in enumerate(k): z = w.M.FORMA(P.testa_[b].x)[0]*.9; P.punta_(b, V(pt[j].x, pt[j].y, max(pt[j].z, z)), pt[j+1]-pt[j], Z, Z)
        P.scrivi(i); via.append((T(u-.25, 0).to_translation() if T else V(u-.25, 0, 0)) if cosa != 'coda' else V(-.62, 0, 0))
    if cosa == 'pietra': suolo((-2.6, 4.2), (-1.3, 1.3), .045, ((.20,.19,.175), (.42,.40,.36)), roccia, .8, 'pietra')
    else: suolo((-3.5, 7), (-1.6, 1.6), .05, grana=1.0)
    print(f'LUCERTOLA {cosa}: fino a {max(w.v[:int(4000*N/fps/(N/fps+.6))]):.1f} corpi/s ({max(w.v[:int(4000*N/fps/(N/fps+.6))])*.065:.2f} m/s), passi al secondo {np.gradient(w.fa, w.t).max():.1f}, piede fermo che scivola {w.scivola:.5f} corpi, catena allungata {P.allunga*100:.3f}%')
    return P, N, fps, via, {'alto': (-90, 50, 2.9 if cosa != 'coda' else 3.4), 'fianco': (-90, 7, 2.6), 'vicino': (-52, 24, 1.5) if cosa != 'pietra' else (-122, 34, 2.3)}, prima, V(0,0,.05)

# ---- la rana
class Rana:
    """Le pose si dicono con pochi numeri; le zampe le trovano da sole. Piede: dove sta la base delle dita, verso (gradi in fuori), quanto e' alzato il tallone."""
    G = 9.81/.070                                                                  # un corpo sono sette centimetri
    def __init__(s, P): s.P = P; s.f0 = math.degrees(math.atan2(P.coda['piede.s'].y-P.testa_['piede.s'].y, P.coda['piede.s'].x-P.testa_['piede.s'].x))
    def posa(s, corpo_, schiena, testa, piedi, mani, gola=0, dita=0, bocca=0):
        """`corpo_`: matrice del bacino. `piedi`: per lato (punto, verso, tallone, verso del tarso) in mondo; `mani`: (punto, verso, polso) o angoli liberi."""
        P = s.P; P.nuova(); h = P.testa_['c02']; P.G['c01'] = corpo_; P.ruota('c02', rot('Y', schiena)); P.ruota('testa', rot('Y', -testa)); P.ruota('mandibola', rot('Y', bocca)); P.S['mandibola'] = (1+.02*gola, 1, 1+.10*gola)
        for l, q in LATI:
            o = (f'femore.{l}', f'tibia.{l}', f'tarso.{l}', f'piede.{l}'); p, ver, tal, tar, polo = piedi[l]; b = P.coda[o[3]]; F = trasl(Vector(p)) @ giro((ver - s.f0)*q) ; asse = F.to_3x3() @ rot('Z', s.f0*q) @ Y; F = trasl(Vector(p)) @ Matrix.Rotation(rad(tal), 4, asse) @ giro((ver - s.f0)*q) @ trasl(-b); P.arto(o, F, Vector(tar), polo)
            for j in range(1, 6): P.ruota(f'ditoP{j}.{l}', Matrix.Rotation(rad(-tal*.95), 3, rot('Z', s.f0*q) @ Y) @ rot('Z', q*(j-3)*dita))
            o = (f'omero.{l}', f'avambraccio.{l}', f'mano.{l}'); p, ver, tal, polo = mani[l]; b = P.coda[o[2]]; a0 = math.degrees(math.atan2(b.y-P.testa_[o[2]].y, b.x-P.testa_[o[2]].x))*q; F = trasl(Vector(p)) @ giro(q*(ver-a0)) ; asse = F.to_3x3() @ rot('Z', a0*q) @ Y; F = trasl(Vector(p)) @ Matrix.Rotation(rad(tal), 4, asse) @ giro(q*(ver-a0)) @ trasl(-b); P.arto(o, F, None, polo)
            for j in range(1, 5): P.ruota(f'ditoA{j}.{l}', Matrix.Rotation(rad(-tal*.9), 3, rot('Z', a0*q) @ Y))
    @staticmethod
    def bacino(x, z, bec, y=0):
        """Il punto fermo e' il fondo del tronco."""
        return trasl(V(x, y, z)) @ giro(0, bec) @ trasl(V(.47, 0, -.150))
    # seduta: ventre a un dito da terra, cosce piegate contro i fianchi col dorso in su, tallone accanto al fondo del corpo, piede sotto la gamba
    SED = dict(x=-.36, z=.032, bec=10, schiena=-5, testa=-3)
    def seduta(s, x0=0, **k):
        d = dict(s.SED, **k); piedi = {l: (V(x0+.000, .375*q, .016), 20, 0, V(.93, .10*q, -.06), (.85, .45*q, .02)) for l, q in LATI}; mani = {l: (V(x0+.235, .205*q, .012), -38, 0, (-.5, .8*q, .1)) for l, q in LATI}; return s.bacino(x0+d['x'], d['z'], d['bec']), d['schiena'], d['testa'], piedi, mani
def mescola(a, b, k):
    """Da una posa all'altra."""
    if k <= 0: return a
    if k >= 1: return b
    M = trasl(a[0].to_translation().lerp(b[0].to_translation(), k)) @ a[0].to_quaternion().slerp(b[0].to_quaternion(), k).to_matrix().to_4x4(); li = lambda p, q: p.lerp(q, k) if isinstance(p, Vector) else (tuple(u+(v-u)*k for u, v in zip(p, q)) if isinstance(p, tuple) else p+(q-p)*k)
    return M, li(a[1], b[1]), li(a[2], b[2]), *({l: tuple(li(p, q) for p, q in zip(a[h][l], b[h][l])) for l in 'sd'} for h in (3, 4))
def scena_rana(cosa):
    P = PosaR(bpy.data.objects['ossa']); r = Rana(P); via = []; prima = None
    occhi = lambda k: [P.G.__setitem__(f'occhio.{l}', P.g('testa') @ trasl(V(0, -.010*q*k, -.030*k))) for l, q in LATI]
    if cosa in ('seduta', 'lingua'):
        fps, N = (12, 24) if cosa == 'seduta' else (240, 60); TG = .075; A = r.seduta(); S0 = r.seduta(.07, x=-.34, z=.055, bec=13, schiena=-4, testa=-2); S0 = (S0[0], S0[1], S0[2], A[3], A[4])
        if cosa == 'lingua': po, pA = preda(); pA.scale = (.9,)*3
        for i in range(N):
            t = i/fps; k = curva(t, [(.02,0),(.065,1),(.10,1),(.22,0)]) if cosa == 'lingua' else 0; p = mescola(A, S0, k); ap = curva(t, [(.035,0),(.062,1),(.105,1),(.135,0)]) if k or cosa == 'lingua' else 0
            r.posa(*p, gola=math.sin(t*2*math.pi*1.9)*(1-ap), bocca=34*ap); P.ruota('testa', rot('Y', -p[2]-17*ap)) if ap else None
            if ap: P.G.pop('mandibola', None); P.ruota('mandibola', rot('Y', 36*ap)); [P.G.pop(b, None) for b in list(P.G) if b.startswith(('lingua', 'sacco', 'occhio'))]
            if cosa == 'lingua':
                e = curva(t, [(.055,0),(TG,1),(.084,1),(.108,0)]); P.ruota('lingua1', rot('Y', 168*ss(0, .55, e))); P.ruota('lingua2', rot('Y', 10*math.sin(math.pi*e))); st = 1+2.1*e; P.S['lingua1'] = (1-.25*e, st, 1); P.S['lingua2'] = (1-.1*e, st, 1)
                a = P.g('lingua1') @ P.testa_['lingua1']; d1 = P.g('lingua1').to_3x3() @ (P.coda['lingua1']-P.testa_['lingua1']); g1 = a + d1*st; P.G['lingua2'] = trasl(g1 - P.g('lingua2') @ P.testa_['lingua2']) @ P.g('lingua2'); punta_l = g1 + P.g('lingua2').to_3x3() @ (P.coda['lingua2']-P.testa_['lingua2'])*st
                if t <= TG: meta = punta_l
                P.pr = getattr(P, 'pr', []) + [punta_l.copy()]; occhi(ss(.13, .17, t)*ss(.24, .20, t))
            else: occhi(ss(1.15, 1.25, t)*ss(1.5, 1.35, t))
            P.scrivi(i); via.append(V(.05 if cosa == 'seduta' else .42, 0, .18))
        if cosa == 'lingua':
            qm = next(i for i in range(N) if i/fps >= TG)
            for i in range(N): pA.location = P.pr[qm] + V(.02,0,.0) + V(0, .004*math.sin(i*2.1), .006*math.sin(i*1.7)) if i <= qm else P.pr[i]; pA.scale = (.9,)*3 if i/fps < .112 else (.001,)*3; pA.keyframe_insert('location', frame=i); pA.keyframe_insert('scale', frame=i)
            te = P.pr; print(f'RANA lingua: esce in {(TG-.055)*1000:.0f} ms, punta a {max((b-a).length for a, b in zip(te, te[1:]))*fps*.07:.1f} m/s')
        suolo((-1.5, 1.8), (-1.3, 1.3), .04, grana=.8)
    elif cosa == 'salto':
        fps, N = 120, 66; A = r.seduta(); T0 = .06; ANG = rad(40); VV = 27.0; d_sp = .80; TS = 2*d_sp/VV; dirv = V(math.cos(ANG), 0, math.sin(ANG)); c0 = A[0].to_translation(); gv = r.G; B = r.seduta(0, z=.030, bec=9, schiena=-7, testa=-1); zs = c0.z
        # dove torna a terra: il corpo scende alla quota da cui le mani toccano
        c1 = c0 + dirv*d_sp; zt = c0.z+.10; tv = (VV*math.sin(ANG) + math.sqrt((VV*math.sin(ANG))**2 + 2*gv*(c1.z-zt)))/gv; xa = c1.x + VV*math.cos(ANG)*tv - c0.x; TL = T0+TS+tv; Z_ = r.seduta(xa+.10); piede0 = A[3]; mani0 = A[4]
        def volo(t):
            e = t-T0-TS; p = c1 + dirv*VV*e - Z*(.5*gv*e*e); u = e/tv; bec = 40 - 62*ss(.15, 1, u); M = trasl(p) @ giro(0, bec) @ trasl(V(0,0,0)); M = trasl(p) @ giro(0, bec); M.translation = p; R3 = M.to_3x3(); fuori = ss(.42, .95, u); dist_ = 1-fuori
            pe, ma = {}, {}
            for l, q in LATI:
                hip = M @ V(-.395,.05*q,.158); ta = unit(R3 @ V(-1,.10*q,-.05)).lerp(unit(R3 @ V(.75,.45*q,-.35)), fuori); d1 = R3 @ V(-1.26,.10*q,-.06); d2 = R3 @ V(.36,.34*q,-.20); pu = hip + d1.lerp(d2, fuori) + R3 @ V(0,.20*q*math.sin(math.pi*fuori),.0); pe[l] = (pu, 176-150*fuori, 30*dist_*0 + 62*dist_, ta, (.55, .9*q, .05))
                sp = M @ V(.095,.105*q,.150); a1 = R3 @ V(-.30,.13*q,-.05); a2 = R3 @ V(.20,.10*q,-.235); kk = ss(.35, .85, u); ma[l] = (sp + a1.lerp(a2, kk), 176-206*kk, 20*(1-kk), (-.4, .9*q, .1 if kk > .5 else .5))
            return M, 0-8*fuori, -4 - 8*ss(.6, 1, u), pe, ma
        vmax = 0
        for i in range(N):
            t = i/fps; dita = 0
            if t < T0: p = mescola(A, B, ss(0, T0*.9, t))
            elif t < T0+TS:          # i piedi restano dove sono, il corpo accelera lungo la spinta
                e = t-T0; s_ = .5*VV*VV/(2*d_sp)*e*e; k = s_/d_sp; b0 = B[0].to_translation(); pos = b0.lerp(c0, ss(0, .25, k)) + dirv*s_; M = trasl(pos) @ giro(0, 10+30*ss(0, .8, k)); M.translation = pos; pe = {}
                for l, q in LATI: pun, ver, _, tar, polo = piede0[l]; tal = 78*ss(.25, 1, k); tv_ = unit(Vector(tar)).lerp(unit(V(.62,.10*q,.75)), ss(.05, .85, k)); pe[l] = (pun + V(0,0,.05*ss(.6,1,k)), ver, tal, tv_, polo)
                m2 = volo(T0+TS)[4]; kk = ss(.12, .7, k); ma = {l: tuple((a.lerp(b, kk) if isinstance(a, Vector) else (tuple(x+(y-x)*kk for x, y in zip(a, b)) if isinstance(a, tuple) else a+(b-a)*kk)) for a, b in zip(mani0[l], m2[l])) for l in 'sd'}; p = (M, -11+11*ss(0, .6, k), -4, pe, ma)
            elif t < TL: p = volo(t); k = ss(T0+TS, T0+TS+.03, t); p0 = None
            else: p = mescola(volo(TL), Z_, ss(0, .10, t-TL))
            if T0+TS <= t < T0+TS+.022:       # lo stacco: la posa di spinta si scioglie in quella di volo
                k = ss(0, .022, t-T0-TS); pv = volo(t); pu = {l: tuple((a.lerp(b, k) if isinstance(a, Vector) else (b if isinstance(a, tuple) else a+(b-a)*k)) for a, b in zip((piede0[l][0]+V(.0,0,.05)+V(1,0,.8)*(t-T0-TS)*20, piede0[l][1], 78.0, unit(V(.62,.10*q,.75)), (.80,.55*q,.20)), pv[3][l])) for l, q in LATI}; p = (*pv[:3], pu, pv[4])
            dita = -7*ss(T0+TS, T0+TS+.05, t)*ss(TL, TL-.05, t); r.posa(*p, dita=dita); occhi(.55*ss(T0, T0+.02, t)*ss(T0+TS+.06, T0+TS+.02, t) + .8*ss(TL-.02, TL+.02, t)*ss(TL+.12, TL+.06, t)); P.scrivi(i); q_ = P.g('c01').to_translation(); via.append(V(q_.x+.1, 0, max(.35, q_.z*.92)))
        alto = (VV*math.sin(ANG))**2/2/gv+c1.z; print(f'RANA salto: spinta di {TS*1000:.0f} ms su {d_sp:.2f} corpi, stacco a {VV*.07:.1f} m/s ({VV*VV/(2*d_sp)/gv:.1f} g), {xa:.1f} corpi lontano ({xa*7:.0f} cm) e {alto:.1f} in alto, in aria {tv*1000:.0f} ms'); suolo((-2.6, 9.5), (-2.5, 2.5), .09, grana=.5)
    else:            # nuoto: raccoglie piano, calcia in un decimo di secondo, scivola distesa
        fps, N, T_ = 30, 36, .60; x = 0; v = 5.0; X0 = []
        def ciclo(t): f = (t % T_)/T_; return ss(0, .42, f)*ss(.64, .44, f) if f < .64 else 0, f      # 1 = raccolta, 0 = distesa
        for i in range(N*20):
            t = i/fps/20; k, f = ciclo(t); k2 = ciclo(t+1/fps/20)[0]; spinta = max(0, (k-k2))*fps*20*6.0; v += (spinta*3.0 - .55*v*v*.55 - .6*v)/fps/20; x += v/fps/20
            if i % 20 == 0: X0.append((t, x, v, k, f))
        for i, (t, x, v, k, f) in enumerate(X0):
            bec = 7+3*math.sin(2*math.pi*f); M = trasl(V(x, 0, -.215)) @ giro(0, bec); R3 = M.to_3x3(); pe, ma = {}, {}
            for l, q in LATI: hip = M @ V(-.395,.05*q,.158); ap = math.sin(math.pi*min(1, max(0, (f-.44)/.20))) if .44 < f < .64 else 0; d1, d2 = V(-1.24,.14*q,-.05), V(-.42,.52*q,-.07); pe[l] = (hip + R3 @ (d1.lerp(d2, k) + V(.0,.28*q*ap,0)), 172-62*k-30*ap, 8, R3 @ unit(V(-1,.06*q,0)).lerp(unit(V(-.80,.60*q,0)), k), (.45,.9*q,.05)); ma[l] = (M @ V(-.20-.02*k,(.235+.03*k)*q,.120), 172, 5, (-.1,.9*q,.3))
            r.posa(M, 0, -6, pe, ma, dita=-9+13*(.44 < f < .66)); P.scrivi(i); via.append(V(x-.45, 0, 0))
        o, X_, Y_ = lago((-4, X0[-1][1]+3.5), (-3, 3), .05, alfa=.34); suolo((-4.5, X0[-1][1]+4), (-3.5, 3.5), .12, ((.07,.085,.05), (.15,.16,.09)), lambda x, y: -1.1+.12*noise.noise(V(x, y, 0)), .5)
        def prima(i): t, x, v, k, f = X0[i]; d = np.hypot(X_-x-.3, (Y_)*1.0); z = .022*np.sin(d*9-t*16)*np.exp(-d*1.0) + .008*np.sin(X_*3+t*2)*np.sin(Y_*4-t); c = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', c); c[2::3] = z.ravel(); o.data.vertices.foreach_set('co', c); o.data.update()
        print(f'RANA nuoto: da {min(z[2] for z in X0[6:]):.1f} a {max(z[2] for z in X0[6:]):.1f} corpi/s, {X0[-1][1]/X0[-1][0]*.07:.2f} m/s in media')
    largo = {'seduta': 1.25, 'lingua': 1.7, 'salto': 3.3, 'nuoto': 2.9}[cosa]; return P, N, fps, via, {'fianco': (-90, 7 if cosa != 'nuoto' else 20, largo), 'alto': (-90, 62, largo), 'vicino': (-48, 22, largo*.95)}, prima, V(0,0,0)

SCENE = {'rana': (('seduta', 'vicino'), ('salto', 'fianco'), ('nuoto', 'alto'), ('lingua', 'fianco')), 'lucertola': (('passo', 'alto'), ('scatto', 'alto'), ('pietra', 'vicino'), ('coda', 'alto')), 'biscia': (('striscia', 'alto'), ('nuoto', 'alto'), ('ingoia', 'vicino')), 'vipera': (('spire', 'alto'), ('striscia', 'alto'), ('morso', 'alto'))}
def scena(chi, cosa):
    if cosa == 'striscia': return scena_striscia(chi, *((.55, .52, 46, 36, 24, .020) if chi == 'biscia' else (.13, .46, 52, 36, 12, .010)))
    return {'rana': scena_rana, 'lucertola': scena_lucertola, 'vipera': scena_vipera}[chi](cosa) if chi != 'biscia' else {'nuoto': scena_nuota, 'ingoia': scena_ingoia}[cosa]()
def gira_r(chi, cosa, foglio, vista, quanti=12, px=(400, 250)):
    bpy.ops.wm.open_mainfile(filepath=f'{CART}/{chi}.blend'); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type in ('LIGHT', 'CAMERA')]; fondo((.52,.60,.66)); P, N, fps, via, viste_, prima, av = scena(chi, cosa); s = bpy.context.scene; s.frame_start, s.frame_end = 0, N-1; s.render.fps = 24
    print(f'CONTROLLI {chi} {cosa}: zampa oltre la sua lunghezza {max(0, P.tirato):.4f} ({getattr(P, "chi_t", "")})'); nome = f'{chi}-{cosa}'; bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{nome}.blend', copy=True)
    if not foglio: return
    vista = vista or dict(SCENE[chi])[cosa]; g, a, largo = viste_[vista]; s, cam = motore(px, 8); cam.data.lens = 70; cam.data.clip_start = .005; d = Vector((math.cos(rad(a))*math.cos(rad(g)), math.cos(rad(a))*math.sin(rad(g)), math.sin(rad(a)))); cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); pz = []
    for i in ([round(j*(N-1)/(quanti-1)) for j in range(quanti)] if quanti > 1 else [0]):
        s.frame_set(i); prima and prima(i); cam.location = via[i] + av + d*largo*70/36; s.render.filepath = f'{CART}/q-{nome}-{i:03d}.png'; bpy.ops.render.render(write_still=True); pz.append(leggi(s.render.filepath)); os.remove(s.render.filepath)
    scrivi_immagine(f'{CART}/{nome}{"" if quanti > 1 else "-uno-" + vista}.jpg', tavola(pz, 4) if quanti > 1 else pz[0])

if __name__ == '__main__':
    CART, CHI, COSA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]; V_ = next((z[6:] for z in ALTRO if z.startswith('vista=')), None); QN = next((int(z[7:]) for z in ALTRO if z.startswith('quanti=')), 12)
    for cosa, _ in (SCENE[CHI] if COSA == 'tutte' else ((COSA, 0),)): gira_r(CHI, cosa, 'foglio' in ALTRO, V_, QN, (400, 250) if QN > 1 else (720, 450))
