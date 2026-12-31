"""Il volo retto dall'aria e dal peso. Uso: blender -b -P moto_uccelli.py -- <cartella> <aquila|allocco> <posato|battito|planata|presa> [striscia|scena|lento]
L'ala e' tagliata a strisce: di ognuna si calcola l'aria che incontra (velocita' del corpo piu' quella del battito), la portanza e la resistenza.
L'assetto e l'ampiezza del battito si cercano finche' in media l'aria regge il peso e spinge quanto la resistenza frena; quel che avanza in ogni
istante muove il corpo: per questo sale quando l'ala scende. Le stesse funzioni valgono per ogni uccello: cambiano solo le misure in `SPECIE`."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib
from uccelli import *
GR, ARIA = 9.81, 1.15
# chili, semiapertura, corda, battiti al secondo, velocita' di crociera e di planata, resistenza del corpo (m2), ampiezza di partenza
SPECIE = dict(aquila=dict(m=4.4, b=1.03, c=.31, hz=2.7, v=13.5, vp=12.5, cd=.0052, inc=3, corpo=5),
              allocco=dict(m=.47, b=.49, c=.165, hz=4.4, v=7.6, vp=7.0, cd=.0016, inc=3, corpo=6))
STRISCE = [(i+.5)/10 for i in range(10)]
corda = lambda s, r: s['c']*(1 if r < .62 else math.sqrt(max(.05, 1-((r-.62)/.40)**2)))

def polare(a, allung):
    """Portanza e resistenza a quell'angolo (radianti): lineare finche' il filo d'aria tiene, poi l'ala si comporta come una tavola."""
    lin = 2*math.pi*allung/(allung+2)*(a + .07); piatta = 2.1*math.sin(a)*math.cos(a); k = ss(.24, .42, abs(a))
    cl = lin*(1-k) + piatta*k; return cl, .016 + (min(abs(cl), 1.6)**2)/(math.pi*allung*.85) + 1.9*math.sin(a)**2*k
def aria(s, vx, vz, passo, fi, dfi, torce=lambda r: 0, aperta=1.0):
    """Forza (avanti, su) delle due ali e carico della punta, per un corpo che va a (vx, vz). `passo`: assetto dell'ala, radianti."""
    X_ = Z_ = pu = 0; al = 2*s['b']/s['c']*.95; db = s['b']*aperta/len(STRISCE)
    for r in STRISCE:
        w = vz + dfi*r*s['b']*aperta; v2 = vx*vx + w*w; incl = math.atan2(w, vx); a = passo + torce(r) - incl; cl, cd = polare(a, al); q = .5*ARIA*v2*corda(s, r)*db*2
        L, D = q*cl, q*cd; X_ += -L*math.sin(incl) - D*math.cos(incl); Z_ += (L*math.cos(incl) - D*math.sin(incl))*math.cos(fi); pu += (L if r > .65 else 0)
    return X_, Z_, pu
def resiste(s, vx, vz): v = math.hypot(vx, vz); return -.5*ARIA*v*s['cd']*vx, -.5*ARIA*v*s['cd']*vz

class Battito:
    """Un battito a regime: cerca assetto e ampiezza, poi integra cio' che resta."""
    N = 240
    def __init__(s, sp, svelto=1.0):
        s.sp = sp; s.T = 1/(sp['hz']*svelto); s.giu = .54                      # l'ala scende per il 54% del tempo
        lo, hi = .15, 1.15
        for _ in range(22):
            s.amp = (lo+hi)/2; s.passo = s._assetto(); fx = np.mean([f[0] for f in s._giro()]); lo, hi = (s.amp, hi) if fx < 0 else (lo, s.amp)
        F = np.array(s._giro()); s.F = F; h = s.T/s.N
        def due(a): a = a - a.mean(); v = np.cumsum(a)*h; v -= v.mean(); p = np.cumsum(v)*h; return p - p.mean(), v
        s.z, s.vz = due(F[:,1]/sp['m']); s.x, _ = due(F[:,0]/sp['m'])
        c = F[:,2]/max(1e-6, F[:,2].mean()); w, u, y, out = 2*math.pi*9, 0., 1., None   # le punte sono molle: arrivano dopo
        for g in range(6):
            out = []
            for k in c: u += h*(w*w*(k-y) - 2*.35*w*u); y += h*u; out.append(y)
        s.carico = np.array(out)
    def fase(s, t): t = (t/s.T) % 1; return .5*t/s.giu if t < s.giu else .5 + .5*(t-s.giu)/(1-s.giu)
    def fi(s, t): return .14 + s.amp*math.cos(2*math.pi*s.fase(t))             # radianti: parte dall'alto
    def dfi(s, t): h = s.T/400; return (s.fi(t+h)-s.fi(t-h))/(2*h)
    def chiusa(s, t): return .42*math.sin(math.pi*max(0, (s.fase(t)-.5)*2))**1.2       # risalendo l'ala si raccoglie, e pesa meno sull'aria
    def torce(s, t): d = s.dfi(t); return lambda r: .62*math.atan2(d*r*s.sp['b'], s.sp['v'])
    def _giro(s):
        r = []
        for i in range(0, s.N):
            t = i/s.N*s.T; X_, Z_, pu = aria(s.sp, s.sp['v'], 0, s.passo, s.fi(t), s.dfi(t), s.torce(t), 1-.45*s.chiusa(t)); dx, _ = resiste(s.sp, s.sp['v'], 0); r.append((X_+dx, Z_, pu))
        return r
    def _assetto(s):
        a, b = -.1, .4
        for _ in range(18):
            s.passo = (a+b)/2; z = np.mean([f[1] for f in s._giro()[::4]]); a, b = (s.passo, b) if z < s.sp['m']*GR else (a, s.passo)
        return s.passo
    def a(s, v, t): x = (t/s.T % 1)*s.N; i = int(x) % s.N; return float(v[i]*(1-x+int(x)) + v[(i+1) % s.N]*(x-int(x)))
def plana(sp, rollio=0):
    """Assetto, velocita' di discesa e carico d'ala di chi plana inclinato: l'aria regge il peso, la discesa paga la resistenza."""
    lo, hi = -.1, .4; cala = 0
    for _ in range(30):
        p = (lo+hi)/2
        for _ in range(4): vx = sp['vp']; X_, Z_, _ = aria(sp, vx, -cala, p, .1, 0); dx, _ = resiste(sp, vx, -cala); cala = max(0, min(4, cala - (X_+dx)/(sp['m']*GR)*vx*.8))
        lo, hi = (p, hi) if Z_*math.cos(rad(rollio)) < sp['m']*GR else (lo, p)
    return p, cala
def onda(t, *v): return sum(a*math.sin(2*math.pi*(f*t + p)) for a, f, p in v)

# ---------------------------------------------------------------- i gesti
def gesto(chi, fa, u, mod):
    """Restituisce (durata, posa(t), punto che la macchina da presa segue(t), note)."""
    sp = SPECIE[chi]; AQ = chi == 'aquila'; VOLO = mod.VOLO; g_ = math.degrees
    if fa == 'battito':
        b = Battito(sp); note = f"battito: {sp['hz']} al secondo, ampiezza {2*g_(b.amp):.0f} gradi, assetto {g_(b.passo):.1f}, aria/peso medio {b.F[:,1].mean()/sp['m']/GR:.3f}, spinta media {b.F[:,0].mean():.3f} N, il corpo sale e scende di {(b.z.max()-b.z.min())*100:.1f} cm"
        i0 = int(np.argmin(b.z)); fz = b.fase(i0/b.N*b.T); note += f"; punto piu' basso a {i0/b.N*100:.0f}% del battito, punto piu' alto a {int(np.argmax(b.z))/b.N*100:.0f}% (l'ala scende da 0 a {b.giu*100:.0f}%)"
        def posa(t):
            z, x = b.a(b.z, t), b.a(b.x, t); fi, d = b.fi(t), b.dfi(t); ch = b.chiusa(t); ca = b.a(b.carico, t); lag = b.fi(t - .10*b.T); tm = b.torce(t)
            beta = g_(math.atan2(b.a(b.vz, t), sp['v']))
            return dict(VOLO, pos=(x + sp['v']*t, 0, z), becc=sp['corpo'] + .8*beta, collo=[e - 60*z for e in VOLO['collo']], testa=-3, schiena=1.5 - 25*b.a(b.vz, t)/sp['v'], coda=dict(apri=13 if AQ else 16, alza=-3 - 40*(b.a(b.z, t-.06*b.T))),
                        ala=dict(alza=g_(fi), polso=4 + g_(lag-fi)*1.05 - 16*ch, piega=ch*.62, porta=7*math.cos(2*math.pi*(b.fase(t)-.25)) , torci=g_(tm(.35))*.8, torci_m=g_(tm(.8)-tm(.35))*.9, apri=.86 + .12*ca, carico=4.5*ca))
        return b.T*(8 if AQ else 10), posa, lambda t: (sp['v']*t, 0, 0), note
    if fa == 'planata':
        ro = 24 if AQ else 0; p, cala = plana(sp, ro); R = sp['vp']**2/(GR*math.tan(rad(ro))) if ro else None; om = sp['vp']/R if R else 0
        note = f"planata: {sp['vp']} m/s, assetto {g_(p):.1f} gradi, scende di {cala:.2f} m/s (efficienza {sp['vp']/cala:.0f})" + (f", vira inclinata di {ro} gradi con raggio {R:.0f} m" if ro else '')
        def posa(t):
            r = onda(t, (2.2,.31,0), (1.1,.83,.3)); h = onda(t, (.012,.55,.2), (.005,1.3,.6))*(1 if AQ else .5); th = om*t
            pos = (R*math.sin(th), -R*(1-math.cos(th)), -cala*t*.0 + h) if R else (sp['vp']*t, 0, h - (cala-.35)*t*.0)
            sguardo = curva([(0,0),(1.0,0),(1.35,-26),(2.3,-26),(2.6,8),(3.6,8),(3.9,0),(9,0)], t)
            def ala(q): return dict(alza=(7 if AQ else 4) + onda(t, (1.0,.55,.1)) - q*r*.5, polso=5 + onda(t, (.8,.9,.4)), torci=q*r*.7, torci_m=q*r*.9, apri=1 + .02*onda(t, (1,.7,0)), carico=(11 if AQ else 7) + onda(t, (1.3,2.3,.1), (.8,3.7,.5*q)), piega=.03 + .02*onda(t, (1,.4,q*.2)))
            return dict(VOLO, pos=pos, rotta=-g_(th), rollio=ro + r, becc=g_(p) + 1 + onda(t, (.8,.5,.4)), gira=sguardo*(1 if AQ else .7), testa=-10 if AQ else -14, inclina=0, coda=dict(apri=36 + 4*onda(t, (1,.45,0)) if AQ else 26, gira=onda(t, (9,.36,.1), (4,.9,.5)) if AQ else onda(t, (3,.6,0)), alza=onda(t, (1.5,.6,.2))),
                        ala={}, ala_s=ala(1), ala_d=ala(-1), palpebre=batte(t, (1.32, 3.88)))
        return 4.5, posa, (lambda t: (R*math.sin(om*t), -R*(1-math.cos(om*t)), 0)) if R else (lambda t: (sp['vp']*t, 0, 0)), note
    if fa == 'posato':
        ferma = mod.posata if AQ else mod.posato; tk = (lambda k, t: scatti(k, t, .11 if AQ else .16))
        G = [(0,0),(1.2,-38),(2.1,-22),(3.0,30),(4.3,62),(5.4,18),(6.4,0)] if AQ else [(0,0),(1.0,-55),(2.3,-125),(3.6,-172),(5.0,-60),(6.0,40),(7.0,0)]
        I = [(0,0),(2.1,7),(3.0,-4),(4.3,0),(5.4,-13),(6.4,0)] if AQ else [(0,0),(1.0,6),(2.3,0),(5.0,-22),(6.0,16),(7.0,0)]
        A_ = [(0,-3),(1.2,-8),(3.0,-4),(4.3,-16),(5.4,-26),(6.4,-3)] if AQ else [(0,0),(1.0,-8),(3.6,-4),(5.0,-18),(6.0,-14),(7.0,0)]; DU = 7.4 if AQ else 8.2; SC = (6.7, .55) if AQ else (99, 1)
        def posa(t):
            re = math.sin(2*math.pi*t/(2.6 if AQ else 2.1)); k = .004 if AQ else .0016; s_ = ss(SC[0]-.15, SC[0], t)*ss(SC[0]+SC[1]+.2, SC[0]+SC[1], t)*0; giro = tk(G, t); peso = onda(t, (.004 if AQ else .0012, .17, 0))
            nod = 0 if AQ else 1; cer = ss(5.1, 5.5, t)*ss(6.0, 5.7, t)*nod                         # l'allocco sposta la testa in tondo: cosi' misura la distanza
            q = ferma(u); el = list(q['collo']); q['collo'] = [e + 4*math.sin(9*t)*cer + 1.2*re*(i == 0) for i, e in enumerate(el)]; px, py, pz = q['pos']; cp = curva([(0,0),(4.2,0),(4.45,1),(6.2,1),(6.5,0)], t)*(1 if AQ else 0)
            q.update(pos=(px + peso + .014*cp, py + .4*peso, pz + k*re - .008*cp), becc=q['becc'] + .8*re - 7*cp, gira=giro, testa=tk(A_, t), inclina=tk(I, t), pupilla=.15 + .25*(.5+.5*math.sin(1.7*t)) if AQ else .25, sguardo=(0, 0),
                     palpebre=batte(t, (1.16, 2.95, 4.26, 6.35) if AQ else (.95, 3.5, 6.92), .09 if AQ else .2), ala=dict(piega=1, carico=0, alza=0), collo_lungo=q.get('collo_lungo', 1)*(1 + .12*cer*math.cos(9*t)), coda=dict(apri=3.5 + 1.2*re, alza=q['coda']['alza'] + 1.2*re)); return q
        return DU, posa, lambda t: (0, 0, 0), 'posato: fermo sui piedi, respira, guarda a scatti'
    if fa == 'presa':
        # Prima del contatto comanda l'aria; dopo, le gambe che si piegano sotto il peso. Il tempo zero e' il contatto.
        P0, DOPO = (1.7, 2.3) if AQ else (1.3, 1.9); V0, G0 = (16, -19) if AQ else (7.4, -26); F_ = .72 if AQ else .40      # quanto prima si apre per frenare
        BE = [(-9,-14 if AQ else -22),(-F_-.12,-14 if AQ else -22),(-F_*.45,36),(-.06,43),(.12,41),(.5,34),(1.1,38),(3,40)] if AQ else [(-9,-20),(-F_-.1,-20),(-F_*.4,40),(-.04,58),(.12,48),(.5,36),(1.1,34),(3,34)]
        PI = [(-9,.50 if AQ else .30),(-F_-.1,.50 if AQ else .30),(-F_*.55,.02),(.35,.03),(.9,.25),(1.5,.95),(1.7,1),(9,1)]; h = 1/960; n = int(P0/h); SCENDE = 1.7 if AQ else 1.5
        def vola(k):
            """Il volo fino al contatto. `k`: quanta portanza si lascia sfuggire frenando, coi colpi all'indietro e le dita aperte."""
            x, z, vx, vz = 0., 0., V0*math.cos(rad(G0)), V0*math.sin(rad(G0)); via = {}; g_max = 0
            for i in range(n+1):
                t = -P0 + i*h; via[i] = (x, z, vx, vz); ap = 1-.62*curva(PI, t); th = rad(curva(BE, t) + (6 if t > -F_ else 9)); X_, Z_, _ = aria(sp, vx, vz, th, .3, 0, lambda r: 0, ap); dx, dz = resiste(sp, vx, vz)
                fr = ss(-F_, -F_*.5, t); Z_ *= lerp(1, k, ss(-F_-.1, -F_*.7, t)); X_ -= fr*.5*ARIA*math.hypot(vx, vz)*vx*sp['c']*sp['b']*1.5              # la coda aperta e i colpi d'ala all'indietro frenano
                ax, az = (X_+dx)/sp['m'], (Z_+dz)/sp['m'] - GR; g_max = max(g_max, math.hypot(ax, az+GR)/GR); vx += ax*h; vz += az*h; x += vx*h; z += vz*h
            return via, g_max
        lo, hi = 0., 1.4
        for _ in range(12): k = (lo+hi)/2; via, g_max = vola(k); lo, hi = (k, hi) if via[n][3] < -SCENDE else (lo, k)
        x1, z1, ux, uz = via[n]; vf = math.hypot(ux, uz); preda = (0, 0, .085 if AQ else .022)
        GAMBE = dict(femore=[(-9,-14),(-F_,-14),(-F_*.35,-12),(0,-22)], tibia=[(-9,-177),(-F_,-177),(-F_*.35,-86),(0,-104)], tarso=[(-9,-181),(-F_,-181),(-F_*.35,-62),(0,-94)],
                     piede=[(-9,170 if AQ else 170),(-F_,170),(-F_*.3,70),(-.03,52),(.10,10),(.3,0),(3,0)], stringe=[(-9,.75),(-F_,.6),(-F_*.4,-.12),(-.012,-.12),(.05,.62),(.4,.5)])
        gamba = lambda t: {k: curva(v, t) for k, v in GAMBE.items()} | dict(apre=curva([(-F_,0),(-.05,7),(.2,4)], t))
        G0_ = u.posa(dict(pos=(0,0,0), becc=curva(BE, 0), zampa=gamba(0))); piede = {z_: G0_[f'piede.{z_}'].translation.copy() for z_ in 'sd'}; mez = (piede['s']+piede['d'])/2; OX, OZ = preda[0]-mez.x, preda[2]-mez.z      # dove sta il corpo nell'istante del contatto
        posti = {z_: tuple(piede[z_] + Vector((OX, 0, OZ))) for z_ in 'sd'}; ferma = (mod.posata if AQ else mod.posato)(u); casa = np.array([ferma['pos'][0]+.0, ferma['pos'][2] + preda[2]*.9])
        # dopo: le gambe sono una molla smorzata; si parte con la velocita' che il corpo aveva
        y, v = np.array([OX, OZ]), np.array([ux, uz])*(.55 if AQ else .3); dopo = []; w = 2*math.pi*(1.5 if AQ else 2.2)
        for i in range(int(DOPO/h)+2): dopo.append(y.copy()); v = v + h*(w*w*(casa-y) - 2*.8*w*v); y = y + h*v
        note = f"presa: arriva a {V0} m/s, frena in {F_} s fino a {vf:.1f} m/s (discesa {-uz:.1f}), al massimo {g_max:.1f} volte il peso, portanza tenuta {k:.2f}; apre gli artigli {F_*.35:.2f} s prima e li chiude in 0.05 s"
        def corpo_(t):
            if t <= 0: q = min(max((t+P0)/h, 0), n-.001); i = int(q); a, b = np.array(via[i][:2]), np.array(via[i+1][:2]); return (a*(1-q+i) + b*(q-i)) - np.array([x1, z1]) + np.array([OX, OZ])
            i = min(int(t/h), len(dopo)-2); k = t/h-i; return dopo[i]*(1-k) + dopo[i+1]*k
        def posa(T_):
            t = T_ - P0; c = corpo_(t); fr = ss(-F_, -F_*.4, t)*ss(.9, .25, t); pi = curva(PI, t); bat = math.sin(2*math.pi*(t+F_*.4)*(3.4 if AQ else 5))*fr*ss(.5, .1, t); mant = ss(.15, .5, t)*ss(1.5, .8, t)
            za = gamba(t); q = dict(pos=(float(c[0]), 0, float(c[1])), becc=curva(BE, t), schiena=curva([(-F_,0),(-.05,16),(.4,10),(1.4,5)], t), collo=[lerp(e, f, ss(-F_*.9, .9, t)) for e, f in zip(curva_l(VOLO['collo'], [-10]*5, ss(-F_, -F_-.3, t)), ferma['collo'])], collo_lungo=lerp(1, ferma.get('collo_lungo', 1), ss(0, 1.2, t)),
                testa=curva([(-9,-22),(-F_,-24),(-.05,-34),(.25,-42),(.8,-38),(1.25,2),(9,-3)], t), gira=0 if t < .95 else scatti([(0,0),(1.0,-24),(1.5,20),(2.0,0)], t, .11), becco=0, coda=dict(apri=curva([(-9,8),(-F_,10),(-F_*.4,58),(.2,50),(1.0,12),(1.7,3.5)], t), alza=curva([(-9,0),(-F_,0),(-F_*.4,-20),(-.05,-6),(.15,-2),(.8,6),(1.6,4)] if AQ else [(-9,0),(-F_,0),(-F_*.4,-20),(-.05,10),(.15,24),(.8,30),(1.6,30)], t)),
                ala=dict(piega=pi, alza=curva([(-9,14),(-F_,16),(-F_*.45,34),(0,40),(.3,24),(.9,4),(1.6,0)], t) + 21*bat, polso=6 + 10*fr - 12*mant - 9*math.sin(2*math.pi*(t+F_*.4-.045)*(3.4 if AQ else 5))*fr, porta=curva([(-9,2),(-F_,4),(-F_*.4,20),(.2,14),(.9,0)], t), torci=curva([(-9,2),(-F_,2),(-F_*.4,15),(.2,8),(.8,0)], t), torci_m=-10*bat, apri=1 + .10*fr, carico=(6 + 11*fr*(1 - .5*bat))*(1-pi), alula=30*fr),
                zampa=za, palpebre=max(batte(t, (1.02, 1.95)), 0 if AQ else ss(-.10, -.03, t)*ss(.30, .16, t)), pupilla=.05 if t < 0 else .3)
            if t > 0:
                for z_ in 'sd': q[f'zampa_{z_}'] = dict(posto=posti[z_], tarso=curva([(0,curva(GAMBE['tarso'], 0)+curva(BE, 0)),(.3,-66),(1.0,-78)], t))
            return q
        u.preda = preda; return P0 + DOPO, posa, lambda t: (float(corpo_(t-P0)[0])*ss(.1, -.5, t-P0) , 0, max(.12, float(corpo_(t-P0)[1])*.75)), note
def curva_l(a, b, k): return [lerp(x, b[i % len(b)], k) for i, x in enumerate(a)]
def batte(t, quando, dura=.07): return max(ss(q-dura*.5, q, t)*ss(q+dura*1.6, q+dura*.4, t) for q in quando)
def scatti(k, t, dura):
    """Gli uccelli non girano la testa piano: la spostano di colpo, poi la tengono ferma."""
    v = k[0][1]
    for (a, x), (b, y) in zip(k, k[1:]): d = dura*(1 + abs(y-x)/70); v = lerp(v, y, ss(b-d/2, b+d/2, t))
    return v

if __name__ == '__main__':
    CART, CHI, FA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]; mod = importlib.import_module(CHI); u = mod.costruisci(); AQ = CHI == 'aquila'; L = 1 if AQ else .47
    durata, posa, segue, note = gesto(CHI, FA, u, mod); print('NOTE', CHI, note); sc = bpy.context.scene; luci(); u.manca = 0
    LENTO = 'lento' in ALTRO; SCENA = 'scena' in ALTRO or LENTO; fps = 60*(4 if LENTO else 1); N = round(durata*fps); sc.render.fps = 60; sc.frame_start, sc.frame_end = 1, N
    # ---- prato a strisce, sasso o ramo, una sagoma di preda
    verde = [materia('s0', 1, (.20,.24,.13)), materia('s1', 1, (.235,.275,.155))]; terra = -.0 if FA == 'presa' else -.40 if FA == 'posato' else -5*L
    if FA != 'posato' or AQ:
        for i in range(-30, 70):
            w = 2.0*L if FA in ('battito', 'planata') else .5*L; yy = 60*L; o = maglia('prato', [Vector((i*w, -yy, terra)), Vector((i*w+w, -yy, terra)), Vector((i*w+w, yy, terra)), Vector((i*w, yy, terra))], [(0,1,2,3)]); o.data.materials.append(verde[i % 2])
    if FA == 'posato' and AQ:
        o = palla(Vector((-.03, 0, -.21)), (.34, .27, .212), 1); [setattr(v, 'co', v.co*(1 + .05*mod.macchia(v.co.x*7, v.co.y*7, v.co.z*7)*ss(.0, -.04, v.co.z))) for v in o.data.vertices]; colora(o, lambda p, n: mix((.25,.25,.23), (.34,.35,.27), .5 + mod.macchia(p.x*9, p.y*9, p.z*9))); o.data.materials.append(materia('sasso', .95)); liscio(o)
    if FA == 'posato' and not AQ:
        P = [(Vector((.012 + .010*math.sin(i*.9), -.45 + i*.075, -.013 + .006*math.sin(i*1.7))), .0165, .0165, Z) for i in range(13)]; o = lungo('ramo', P, 18); colora(o, lambda p, n: mix((.11,.085,.06), (.21,.18,.13), .5 + mod.macchia(p.x*60, p.y*9, p.z*60))); o.data.materials.append(materia('ramo', .95))
    if FA == 'presa':
        r = (.17, .085, .075) if AQ else (.042, .021, .019); o = palla(Vector((0, 0, r[2]*.92)), r, 1); colora(o, lambda p, n: mix((.23,.16,.10), (.40,.31,.20), .5 + mod.macchia(p.x*40/L, p.y*40/L, p.z*40/L))); m = materia('esca', 1); o.data.materials.append(m); liscio(o)
        ciocche(o, 2600, lambda p, n: (30*L, -X - Z*.3, .15, .2), pelame(), .001)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60
    sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 16; sc.view_settings.view_transform = 'Standard'
    d = {'posato': Vector((1.5, -2.0, .35)) if AQ else Vector((1.25, -.85, .16)), 'battito': Vector((1.5, -4.4, .9)), 'planata': Vector((1.8, -4.4, -.9)) if AQ else Vector((1.9, -4.0, .7)), 'presa': Vector((1.5, -3.6, .45))}[FA]*(L if FA != 'posato' or AQ else 1)
    if FA == 'posato': d = d*(1.15 if AQ else .82)
    def guarda(t, giro=None):
        c = Vector(segue(t)); v = d if giro is None else giro
        if FA == 'planata' and AQ and giro is None: v = Matrix.Rotation(-rad(12), 3, 'Z') @ d
        if FA == 'posato': c = Vector((-.02, 0, .20)) if AQ else Vector((-.01, 0, .085))
        cam.location = c + v; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    # ---- controlli: scatti e piedi
    if FA == 'presa' or FA == 'posato':
        pr = None; sal = []
        for i in range(0, round(durata*120)+1):
            G = u.posa(posa(i/120)); 
            if pr: sal += [(math.degrees((pr[n].to_quaternion().rotation_difference(G[n].to_quaternion())).angle), n, round(i/120, 2)) for n in ('petto','testa','femore.s','tibia.s','tarso.s','piede.s','omero.s','mano.s','coda')]
            pr = G
        sal = [((360-a) if a > 180 else a, n, t) for a, n, t in sal]; sal.sort(reverse=True); vi = {}; [vi.setdefault(n, (round(a, 1), t)) for a, n, t in sal]; print('SCATTI massimi in 1/120 s, gradi (e quando):', vi); print('GAMBA che non arriva, mm:', round(u.manca*1000, 1))
    if SCENA:
        for i in range(N): t = i/fps; u.metti(posa(t), i+1); guarda(t); cam.keyframe_insert('location', frame=i+1); cam.keyframe_insert('rotation_euler', frame=i+1)
        nome = f"{CHI}-{FA}{'-lento' if LENTO else ''}"; bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{nome}.blend'); print('FOTOGRAMMI', N, nome)
    else:
        w, h = 480, 400; sc.render.resolution_x, sc.render.resolution_y = w, h; cam.data.type = 'ORTHO'; pz = []; n = 12; T0, T1 = {'battito': (0, 1/SPECIE[CHI]['hz']), 'presa': (.75, 3.1) if AQ else (.7, 2.6)}.get(FA, (0, durata)); largo = {'battito': 2.35, 'planata': 2.4, 'presa': 2.1, 'posato': .95}[FA]*L; cam.data.ortho_scale = largo
        quali = [('lato', Vector((.001, -5, .35))), ('fronte', Vector((4.6, -1.6, .8)))] if FA in ('battito', 'presa') else [('sua', d.normalized()*5)]
        for q, v in quali:
            for i in range(n):
                t = lerp(T0, T1, i/(n if FA == 'battito' else n-1)); u.metti(posa(t)); guarda(t, v); sc.render.filepath = f'{CART}/tmp.png'; bpy.ops.render.render(write_still=True)
                im = bpy.data.images.load(sc.render.filepath, check_existing=False); a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); pz.append(a.reshape(h, w, 4)); bpy.data.images.remove(im)
        f = np.concatenate([np.concatenate(pz[i:i+4], 1) for i in range(len(pz)-4, -1, -4)], 0); im = bpy.data.images.new('striscia', f.shape[1], f.shape[0]); im.pixels.foreach_set(f.ravel()); im.filepath_raw = f'{CART}/{CHI}-{FA}.png'; im.file_format = 'PNG'; im.save()
