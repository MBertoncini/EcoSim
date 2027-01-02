"""I moti degli uccelli piccoli. Uso: blender -b -P moto_uccelletti.py -- <cartella> <specie> <gesto> [striscia|scena|lento]
  cinciallegra: volo (a scatti: raffica d'ali, poi chiusa come un sasso), appesa      pettirosso: saltelli (e inchini), volo
  rondine: presa (taglia la strada all'insetto), volo        cuculo: volo (ali sempre sotto la schiena), canto        gruccione: presa, batte
Il volo usa le stesse leggi di `moto_uccelli.py`: ampiezza e assetto del battito si cercano finche' l'aria regge il peso. In aria senza battere il corpo
segue la parabola; a terra i piedi non scivolano e le ossa delle gambe non si allungano. Posti in metri veri, moltiplicati per la scala di lavoro."""
import sys, os, math, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelletti import *
from moto_uccelli import Battito, plana, onda, scatti, batte, curva_l, GR
# chili, semiapertura, corda, battiti al secondo, velocita', velocita' in planata, resistenza del corpo, assetto del corpo
DATI = dict(cinciallegra=dict(m=.018, b=.115, c=.050, hz=17, v=8.0, vp=8, cd=.00022, inc=3, corpo=8), pettirosso=dict(m=.0165, b=.110, c=.050, hz=15, v=7.5, vp=7.5, cd=.00022, inc=3, corpo=8),
    rondine=dict(m=.0137, b=.138, c=.036, hz=8.5, v=9.5, vp=9, cd=.00014, inc=3, corpo=3), cuculo=dict(m=.110, b=.290, c=.082, hz=5.5, v=11, vp=10, cd=.0007, inc=3, corpo=3), gruccione=dict(m=.055, b=.225, c=.062, hz=6.5, v=10, vp=8.5, cd=.0004, inc=3, corpo=4))
g_ = math.degrees

def remata(b, t, giu=0, raccoglie=.75, k=1.0):
    """L'ala in quell'istante del battito: la mano arriva dopo il braccio, risalendo si raccoglie. `giu`: di quanto l'arco del battito e' spostato in basso."""
    fi = b.fi(t); ch = b.chiusa(t); ca = b.a(b.carico, t); lag = b.fi(t - .10*b.T); tm = b.torce(t)
    return dict(alza=(g_(fi) - giu)*k, polso=3 + g_(lag-fi)*.95 - 14*ch - giu*.25, piega=ch*raccoglie, porta=8*math.cos(2*math.pi*(b.fase(t)-.25)), torci=g_(tm(.35))*.7, torci_m=g_(tm(.8)-tm(.35))*.8, apri=.90 + .08*ca, carico=4.5*ca)
def mescola(a, b, k): return {n: lerp(a.get(n, ALA[n]), b.get(n, ALA[n]), k) for n in {*a, *b}}
CHIUSA = dict(piega=1, carico=0, alza=0, polso=0)

def gesto(chi, fa, u, mod):
    """Restituisce (durata, posa(t), dove guarda la macchina(t), larghezza in metri veri, note, insetto(t) o None)."""
    sp, S, V = DATI[chi], u.S, mod.VOLO; K = .001*S; casa = mod.posato(u); nc = len(casa['collo'])
    m3 = lambda *v: tuple(c*S for c in v)
    if fa == 'volo' and chi in ('cinciallegra', 'pettirosso'):
        TB, TC = (5/sp['hz'], .20) if chi == 'cinciallegra' else (7/sp['hz'], .11); su_ = 1 + TC/TB; b = Battito(dict(sp, m=sp['m']*su_, cd=sp['cd']*su_)); T = TB + TC; a = GR*TC/TB; v0 = -a*TB/2
        def quota(t): t %= T; return v0*t + a*t*t/2 if t < TB else -v0*(t-TB) - GR*(t-TB)**2/2                                        # spinta verso l'alto a raffica, poi parabola: si salda con se stessa
        def vz(t): t %= T; return v0 + a*t if t < TB else -v0 - GR*(t-TB)
        h = np.array([quota(i/200*T) for i in range(200)]); note = f"raffica di {round(TB*sp['hz'])} battiti in {TB:.2f} s, ala chiusa {TC:.2f} s; ampiezza {2*g_(b.amp):.0f} gradi; la traiettoria sale e scende di {(h.max()-h.min())*100:.0f} cm; aria/peso nella raffica {b.F[:,1].mean()/sp['m']/GR:.2f}, media sul giro {b.F[:,1].mean()/sp['m']/GR*TB/T:.2f}"
        def posa(t):
            q = t % T; ch = ss(TB-.02, TB+.03, q)*ss(T, T-.03, q) if q > TB-.02 else 0; be = g_(math.atan2(vz(t), sp['v']))
            return dict(V, pos=m3(sp['v']*t, 0, quota(t)), becc=sp['corpo']*(1-ch) + .9*be, collo=[6 + .4*be]*nc, testa=.3*be, coda=dict(apri=lerp(13, 4, ch), alza=-3*(1-ch)), ala=mescola(remata(b, q), dict(CHIUSA, alza=0), ch), palpebre=0)
        return T, posa, lambda t: m3(sp['v']*t, 0, (h.max()+h.min())/2 + .008), .25, note, None
    if fa == 'volo':
        b = Battito(sp); giu = {'cuculo': 20, 'rondine': 6, 'gruccione': 6}[chi]; n = {'cuculo': 1, 'rondine': 1, 'gruccione': 1}[chi]; alto = g_(b.fi(0)) - giu
        note = f"{sp['hz']} battiti al secondo, ampiezza {2*g_(b.amp):.0f} gradi, l'ala arriva a {alto:.0f} sopra e {-(g_(b.fi(b.giu*b.T))-giu):.0f} sotto l'orizzontale; aria/peso {b.F[:,1].mean()/sp['m']/GR:.3f}; il corpo oscilla di {(b.z.max()-b.z.min())*1000:.0f} mm"
        def posa(t): return dict(V, pos=m3(sp['v']*t + b.a(b.x, t), 0, b.a(b.z, t)), becc=sp['corpo'] + .6*g_(math.atan2(b.a(b.vz, t), sp['v'])), testa=-1, coda=dict(apri=8 if chi != 'rondine' else 11, alza=-2), ala=remata(b, t, giu, .70))
        return b.T*n, posa, lambda t: m3(sp['v']*t, 0, 0), dict(cuculo=.50, rondine=.24, gruccione=.37)[chi], note, None
    if fa == 'appesa':
        # Pancia al rametto e schiena in giu': cosi' il peso sta sotto i piedi. Il corpo dondola come un pendolo, lungo quanto la distanza dal rametto al baricentro.
        L = .045; f = math.sqrt(GR/L)/(2*math.pi)*.42; B = [.95, 1.18, 1.42]                              # le gambe piegate fanno da molla: il dondolio e' piu' lento del pendolo nudo
        colpo = lambda t: max([ss(q-.07, q, t)*ss(q+.10, q+.02, t) for q in B] + [0]); note = f"appesa: dondola a {f:.1f} al secondo attorno al rametto, tre beccate da .09 s, poi si riequilibra con le ali; il baricentro sta {L*1000:.0f} mm sotto i piedi"
        G = [(0,0),(.35,26),(.62,-8),(1.75,-34),(2.05,18),(2.65,0)]
        def posa(t):
            o = 7*math.exp(-.9*t)*math.sin(2*math.pi*f*t) + 6*math.exp(-1.6*max(0, t-2.15))*math.sin(2*math.pi*f*max(0, t-2.15)); c = colpo(t); cer = ss(.75, .9, t)*ss(1.65, 1.5, t); fl = ss(2.10, 2.16, t)*ss(2.62, 2.45, t); be = -120 + o - 12*cer
            r = rad(-88 + o); l = L - .004*cer; pos = (l*math.cos(r), 0, l*math.sin(r)); el = be + 22 - 62*cer
            return dict(pos=m3(*pos), becc=be, schiena=6 - 14*cer, collo=[el, lerp(el+8, el-12, cer), lerp(el+14, el-24, cer)], collo_lungo=1 + .35*c, gira=scatti(G, t, .05)*(1-cer), testa=lerp(-76, -204, cer) - 10*c, becco=9*c, coda=dict(apri=5 + 16*fl, alza=-4 + 8*fl), ala=mescola(CHIUSA, dict(piega=.42, alza=18 + 26*math.sin(2*math.pi*15*t), polso=0), fl),
                        zampa_s=dict(posto=m3(-.001, .0075, .0015), tarso=100), zampa_d=dict(posto=m3(.002, -.0075, .0015), tarso=94), zampa=dict(stringe=.95, apre=2), palpebre=batte(t, (.55, 1.9), .05))
        return 2.9, posa, lambda t: m3(-.004, 0, -.030), .185, note, None
    if fa == 'saltelli':
        P, VX = .075, .55; TA = P/VX; H = GR*TA*TA/8; SALTI = [.25, .62, .98]; X0 = [0, P, 2*P, 3*P]; fine = SALTI[-1]+TA; INCH = [1.62, 2.02]                                       # lunghezza del salto, e il tempo in aria che ne viene
        note = f"saltelli: {P*1000:.0f} mm in {TA:.3f} s, alti {H*1000:.0f} mm (la parabola di quel tempo); poi si alza dritto e s'inchina due volte"
        x0, z0 = casa['pos'][0]/S, casa['pos'][2]/S; px, py, pz = (casa['zampa_s']['posto'][i]/S for i in range(3)); G = [(0,0),(1.28,-30),(1.50,0),(2.35,34),(2.75,-12)]
        def piedi(t):
            n = sum(t >= q + TA for q in SALTI); q = next((q for q in SALTI if q <= t < q+TA), None); return (X0[n] + P*(t-q)/TA, 4*H*((t-q)/TA)*(1-(t-q)/TA), (t-q)/TA) if q is not None else (X0[n], 0, None)
        def molla(t):
            """Quanto e' accucciato: prima di spingere e mentre ammortizza."""
            return max([ss(q-.13, q-.05, t)*ss(q, q-.045, t) for q in SALTI] + [ss(q+TA, q+TA+.035, t)*ss(q+TA+.17, q+TA+.05, t)*.8 for q in SALTI] + [0])
        def posa(t):
            x, h, k = piedi(t); mo = molla(t); dr = ss(fine+.12, fine+.35, t); inc = max([ss(q-.10, q, t)*ss(q+.24, q+.08, t) for q in INCH]); av = ss(.10, .2, t)*(1-dr); racc = math.sin(math.pi*k) if k is not None else 0
            q = mod.posato(u); q.update(pos=m3(x + x0 + .003*mo + .004*av + .006*inc, 0, z0 + h - .008*mo - .004*av + .003*dr - .010*inc), becc=casa['becc'] - 14*av + 10*dr - 34*inc - 6*mo, collo=[e - 14*av + 6*dr - 16*inc for e in casa['collo']], testa=casa['testa'] + 2*dr - 8*inc, gira=scatti(G, t, .05),
                     coda=dict(apri=4 + 7*inc, alza=6 + 5*av + 26*inc + 5*mo), ala=dict(CHIUSA, piega=1 - .10*inc - .05*racc), palpebre=batte(t, (1.30, 2.36), .05))
            for z, s in LATI: q[f'zampa_{z}'] = dict(posto=m3(px + x - .006*racc, py*s, pz + h + .007*racc), tarso=casa['zampa']['tarso'] + 16*mo + 26*inc + 10*av + 32*racc, piede=-22*racc, stringe=.12 + .5*racc)
            return q
        return 2.9, posa, lambda t: m3(piedi(t)[0]*.9, 0, .034), .19, note, None
    if fa == 'canto':
        CU = [.55, 1.70, 2.85]; note = "canto: due note per volta (cu a .00 s, cu' a .33 s); a ogni nota s'inchina, gonfia la gola e tiene le ali cadenti sotto la coda"
        nota = lambda t: max([ss(q-.05, q+.03, t)*ss(q+.24, q+.10, t) for c in CU for q in (c, c+.33)] + [0]); dentro = lambda t: max([ss(c-.25, c-.05, t)*ss(c+.85, c+.6, t) for c in CU] + [0])
        def posa(t):
            n, d = nota(t), dentro(t); r = onda(t, (.5, .6, 0)); q = mod.posato(u); el = casa['collo']; gi = onda(t, (9, .31, .1))
            q.update(pos=(casa['pos'][0] + .004*S*d, 0, casa['pos'][2] - .004*S*d), becc=casa['becc'] - 12*d - 3*n + r, schiena=casa['schiena'] + 4*d, collo=[e - 16*d - 6*n for e in el], collo_lungo=1 + .05*n, testa=casa['testa'] - 6*d - 8*n, gira=gi*(1-d), becco=10*n, coda=dict(apri=4 + 9*d + gi*.1, alza=casa['coda']['alza'] + 16*d + 4*n, gira=4*math.sin(2*math.pi*.9*t)*d),
                     ala=dict(piega=1 - .10*d, carico=0, alza=-8*d, porta=-3*d), palpebre=batte(t, (1.55, 2.7), .08)); return q
        return 3.6, posa, lambda t: (-.045*S, 0, .035*S), .36, note, None
    if fa == 'presa':
        # Il punto d'incontro si decide prima: l'insetto va dritto per la sua strada, l'uccello piega verso dove sara'.
        R = chi == 'rondine'; b = Battito(sp); DU, TP = (1.5, .88) if R else (1.7, .95); ro = 44 if R else 30; v = sp['vp']; om = GR*math.tan(rad(ro))/v; p, cala = plana(sp)
        VI = (1.6, 1.1, .9) if R else (2.6, -1.6, .8); RO = [(0,-4),(.30,-6),(.62,ro),(TP,ro*.8),(TP+.28,-10),(DU,-4)]; n = int(DU*960); X_ = [[0., 0., 0.]]; th = [0.]; SU = [(0,-.5),(.45,-.6),(TP-.1,1.6),(TP+.10,1.1),(TP+.45,.2),(DU,0)]
        for i in range(n): a = th[-1] - GR*math.tan(rad(curva(RO, i/960)))/v/960; vz = curva(SU, i/960); X_.append([X_[-1][0] + math.cos(a)*v/960, X_[-1][1] + math.sin(a)*v/960, X_[-1][2] + vz/960]); th.append(a)
        X_ = np.array(X_); at = lambda V_, t: V_[min(n, max(0, int(round(t*960))))]; FL = [(0,0),(.18,0),(.24,1),(.50,1),(.58,0),(TP+.12,0),(TP+.2,1),(9,1)] if R else [(0,1),(.30,1),(.40,0),(TP+.16,0),(TP+.26,1),(9,1)]
        cerca = lambda t: ss(TP-.55, TP-.25, t)*ss(TP+.10, TP, t)
        def posa(t):
            a = g_(at(th, t)); r = curva(RO, t); vz = curva(SU, t); be = g_(math.atan2(vz, v)); f = curva(FL, t); ap = ss(TP-.09, TP-.03, t)*ss(TP+.035, TP+.005, t); c = cerca(t); pl = lambda q: dict(alza=(3 if R else 7) - q*1.5, polso=-3 if R else 1, torci=q*5*(curva(RO, t+.05)-r)/8, carico=6 + 5*abs(r)/40, apri=1 if not c*R else .96, piega=.10*c if R else 0)
            gi = curva([(0,0),(TP-.5,0),(TP-.35,-26 if R else -18),(TP,-4),(TP+.2,0),(9,0)], t); tl = -10*r/40 if R else -6*r/30
            return dict(V, pos=tuple(x*S for x in at(X_, t)), rotta=a, rollio=r, becc=sp['corpo'] + be, collo=[6 + be + 16*c*ss(TP-.12, TP, t)]*nc, collo_lungo=1 + .22*ss(TP-.07, TP, t)*ss(TP+.12, TP+.03, t), gira=gi, testa=be*.6 + 12*ap, inclina=-r*.55, becco=(38 if R else 24)*ap, coda=dict(apri=8 + 20*c, gira=tl, alza=3*c), ala={}, ala_s=mescola(pl(1), remata(b, t, 6), f), ala_d=mescola(pl(-1), remata(b, t, 6), f))
        G0 = u.posa(posa(TP)); dente = u.D['becco']['giu'][-1]; punta = np.array((G0['testa'].translation + u.capo @ Vector(((dente[0]*(.35 if R else .93))*K, 0, dente[1]*K)))/S)
        def insetto(t):
            if t <= TP: w = (t-TP); return Vector(tuple(punta + np.array(VI)*w + np.array([0, .006*math.sin(40*t), .008*math.sin(31*t)])*min(1, -w*8)))*S, math.atan2(VI[1], VI[0])
            if R: return None
            G_ = u.posa(posa(t)); return G_['testa'].translation + u.capo @ Vector((dente[0]*.93*K, 0, dente[1]*K)), at(th, t) + math.pi/2
        err = (Vector(punta) - Vector(tuple(insetto(TP)[0]/S))).length; note = f"presa: {v} m/s, vira inclinata fino a {ro} gradi (raggio {v/om:.1f} m); l'insetto va a {math.sqrt(sum(c*c for c in VI)):.1f} m/s, becco e insetto s'incontrano a {TP} s con {err*1000:.1f} mm di scarto; planando scende di {cala:.2f} m/s"
        return DU, posa, lambda t: tuple(x*S for x in at(X_, t)), (.31 if R else .46), note, insetto
    if fa == 'batte':
        CO = [.55, .80, 1.05, 1.34]; note = "batte l'ape: quattro colpi sul filo, alternando i lati; la strofina perche' perda il pungiglione, poi la lancia e la ingoia"; LA = 2.35
        colpo = lambda t: max([ss(q-.09, q, t)*ss(q+.10, q+.02, t) for q in CO] + [0]); carica = lambda t: max([ss(q-.16, q-.09, t)*ss(q, q-.05, t) for q in CO] + [0]); stro = lambda t: ss(1.50, 1.60, t)*ss(2.08, 1.95, t)
        def posa(t):
            c, k, s_ = colpo(t), carica(t), stro(t); lato = 1 if sum(t > q+.1 for q in CO) % 2 == 0 else -1; su_ = ss(2.18, 2.30, t)*ss(2.75, 2.58, t); q = mod.posato(u); ing = ss(LA+.10, LA+.14, t)*ss(LA+.42, LA+.3, t)
            q.update(becc=casa['becc'] - 15*c - 12*s_ + 5*k + 5*su_, pos=(casa['pos'][0] + (.002*c + .0015*s_)*S, 0, casa['pos'][2] - (.0055*c + .005*s_)*S), collo=[e - 62*c - 50*s_ + 10*k + 8*su_ for e in casa['collo']], collo_lungo=1 + .35*c + .2*s_, gira=lato*(34*c - 16*k) + 30*s_*math.sin(2*math.pi*5*t) + onda(t, (7,.5,0))*(1-max(c, s_, su_)),
                     testa=casa['testa'] - 44*c - 38*s_ + 14*k + 44*su_, inclina=lato*18*c, becco=1.5 + 20*ss(LA-.04, LA, t)*ss(LA+.12, LA+.07, t) + 6*ing*abs(math.sin(16*t)), coda=dict(apri=2.5 + 7*c, alza=2 - 8*c), ala=dict(CHIUSA, piega=1 - .08*c), palpebre=max(colpo(t)*.9, batte(t, (2.5,), .07)))
            return q
        dente = u.D['becco']['giu'][-1]; TL = .115                                                                            # lancio: il tempo che l'ape resta in aria
        def punta(t, k=.93): G_ = u.posa(posa(t)); return G_['testa'].translation + u.capo @ Vector((dente[0]*k*K, 0, dente[1]*K))
        def insetto(t):
            if t < LA: return punta(t), math.pi/2
            if t < LA+TL: w = (t-LA)/TL; p = punta(LA).lerp(punta(LA+TL, .45), w); return p + Z*(GR*TL*TL/2*w*(1-w)*S), math.pi/2*(1-w)
            return None
        return 3.0, posa, lambda t: (-.018*S, 0, .008*S), .27, note, insetto
    raise SystemExit(f'{chi} non sa fare {fa}')

def ape(S, moscerino=False):
    """Un'ape piccola piccola, o un effimero: quanto basta per vedere chi viene preso."""
    k = .001*S*(.62 if moscerino else 1); pz = [palla(Vector((-3.6,0,0))*k, (4.4,2.3,2.2), k), palla(Vector((1.6,0,.3))*k, (2.6,2.3,2.3), k), palla(Vector((4.7,0,-.1))*k, (1.3,1.7,1.5), k)]; o = unisci(pz, .28*k, 2); o.name = 'insetto'
    colora(o, lambda p, n: (.05,.04,.03) if moscerino else mix((.62,.36,.07), (.030,.018,.010), ss(.45, .6, .5+.5*math.sin(p.x/k*2.6))*(p.x < 0) + .55*(p.x > 3.4))); o.data.materials.append(materia('insetto', .6)); ve = materia('velo', .25, (.72,.74,.76)); al = []
    for q in (1, -1): a = maglia('ala', [Vector(v)*k for v in ((1.5,1.2*q,2),(-1,5*q,3.2),(-4,8.6*q,3.6),(-6,8.2*q,3.4),(-5.5,5*q,3),(-1.5,1.6*q,2.2))], [(0,1,2,3,4,5)]); a.data.materials.append(ve); a.parent = o; al.append(a)
    o.rotation_mode = 'XYZ'; return o

if __name__ == '__main__':
    CART, CHI, FA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]; mod = importlib.import_module(CHI); u = mod.costruisci(); luci(); u.manca = 0; S = u.S; K = .001*S
    durata, posa, segue, largo, note, insetto = gesto(CHI, FA, u, mod); print('NOTE', CHI, note); s = motore(); FERMI = FA in ('appesa', 'saltelli', 'canto', 'batte')
    if FA == 'saltelli':
        o = maglia('terra', [Vector(v)*S for v in ((-1,-1,0),(1.4,-1,0),(1.4,1,0),(-1,1,0))], [(0,1,2,3)]); o.data.materials.append(materia('terra', 1, (.20,.165,.11))); rn = random.Random(4); mf = [materia(f'foglia{i}', .9, c) for i, c in enumerate([(.30,.15,.06),(.22,.12,.05),(.36,.22,.09)])]
        for i in range(190):
            p = Vector((rn.uniform(-.14, .40), rn.uniform(-.12, .16), .0006)); l, w, a = rn.uniform(.012, .026), .38, rn.uniform(0, 6.3); d, e = Vector((math.cos(a), math.sin(a), rn.uniform(0, .12))), Vector((-math.sin(a), math.cos(a), rn.uniform(-.1, .1)))
            o = maglia('foglia', [(p + d*(l*x) + e*(l*w*y))*S for x, y in ((0,0),(.3,.9),(.65,.8),(1,0),(.65,-.8),(.3,-.9))], [(0,1,2,3,4,5)]); o.data.materials.append(mf[i % 3])
    elif FERMI: ramo(mod.RAMO if FA != 'appesa' else 1.9, K)
    bug = ape(S, CHI == 'rondine') if insetto else None
    def metti(t, fot=None):
        u.metti(posa(t), fot)
        if bug:
            r = insetto(t); bug.hide_render = r is None; [setattr(c, 'hide_render', r is None) for c in bug.children]
            if r: bug.location = r[0]; bug.rotation_euler = (0, 0, r[1])
            if fot is not None: bug.keyframe_insert('location', frame=fot); bug.keyframe_insert('rotation_euler', frame=fot); [c.keyframe_insert('hide_render', frame=fot) for c in (bug, *bug.children)]
    # ---- controlli: le gambe arrivano ai piedi, niente strappi
    pr, sal, peggio, manca_a = None, {}, 0, 0
    for i in range(round(durata*240)+1):
        G = u.posa(posa(i/240))
        if pr:
            for n in ('petto', 'testa', 'tibia.s', 'tarso.s', 'omero.s', 'coda'): a = g_(pr[n].to_quaternion().rotation_difference(G[n].to_quaternion()).angle); a = min(a, 360-a); sal[n] = max(sal.get(n, (0, 0)), (round(a, 1), round(i/240, 2)))
        pr = G
        if u.manca > peggio: peggio, manca_a = u.manca, round(i/240, 2)
    print('SCATTI massimi in 1/240 s, gradi (e quando):', sal)
    if FERMI: print('GAMBA che non arriva, mm veri:', round(u.manca/K, 2), 'al secondo', manca_a)
    if 'prova' in ALTRO: sys.exit()
    lato = {'appesa': Vector((.55, -1, .05)), 'saltelli': Vector((.10, -1, .16)), 'canto': Vector((.35, -1, .05)), 'batte': Vector((.45, -1, .10)), 'presa': Vector((.35, -1, .55 if CHI == 'rondine' else -.35)), 'volo': Vector((.38, -1, .22))}[FA].normalized()
    cam = macchina(); cam.data.ortho_scale = largo*S
    avanti = Vector((.025, 0, 0))*S if FA == 'presa' else Vector()
    def guarda(t, d=lato): cam.location = Vector(segue(t)) + avanti + d*5; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    if 'scena' in ALTRO or 'lento' in ALTRO:
        fps = 60*(6 if 'lento' in ALTRO else 1); N = round(durata*fps); s.render.fps = 60; s.frame_start, s.frame_end = 1, N
        for i in range(N): metti(i/fps, i+1); guarda(i/fps); cam.keyframe_insert('location', frame=i+1)
        nome = f"{CHI}-{FA}{'-lento' if 'lento' in ALTRO else ''}"; bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{nome}.blend'); print('NOTE fotogrammi', N, nome)
    else:
        w, h, n = 480, 400, 12; s.render.resolution_x, s.render.resolution_y = w, h; T0, T1 = {'canto': (.30, 1.55), 'saltelli': (.12, 2.3), 'batte': (.38, 2.62)}.get(FA, (0, durata)); pz = []
        fitti = [q + (0 if CHI == 'rondine' else .07) for q in (.45,.60,.72,.80,.83,.85,.867,.88,.90,.94,1.0,1.08)] if FA == 'presa' else None                # attorno alla presa il tempo va piu' piano
        for i in range(n): t = fitti[i] if fitti else lerp(T0, T1, i/(n if FA == 'volo' else n-1)); metti(t); guarda(t); pz.append(scatta(s, f'{CART}/{CHI}-{FA}-tmp.png'))
        scrivi(np.concatenate([np.concatenate(pz[i:i+4], 1) for i in (8, 4, 0)], 0), f'{CART}/{CHI}-{FA}.png'); os.remove(f'{CART}/{CHI}-{FA}-tmp.png')
