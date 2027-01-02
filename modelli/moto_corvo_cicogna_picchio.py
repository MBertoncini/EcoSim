"""Come si muovono corvo, cicogna e picchio. Uso: blender -b -P moto_corvo_cicogna_picchio.py -- <cartella> <specie> <gesto> [scena]
  corvo: passo, battito     cicogna: passo, becco, planata     picchio: tambura, onde
Senza `scena` fa una striscia di dodici istanti; con `scena` salva un .blend animato a 60 fotogrammi al secondo.
Niente e' disegnato a occhio dove c'e' una legge: il volo viene dal conto di `moto_uccelli.py` (l'aria regge il peso), il picchio ad ali chiuse cade
come un sasso, il piede a terra sta fermo nel mondo mentre il corpo gli passa sopra, e il becco arriva dove sta il suolo o la corteccia."""
import sys, os, math, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from uccelli_grandi import *
from moto_uccelli import Battito, plana, onda, batte, scatti, GR
SPECIE = dict(corvo=dict(m=1.15, b=.62, c=.20, hz=4.2, v=11.5, vp=10.5, cd=.0022, inc=3, corpo=5),
              cicogna=dict(m=3.4, b=1.03, c=.33, hz=2.4, v=12.0, vp=11.5, cd=.0060, inc=3, corpo=4),
              picchio=dict(m=.085, b=.19, c=.082, hz=11., v=9.5, vp=9., cd=.00045, inc=3, corpo=6))
PUNTA = dict(corvo=(97.4, -18.8), cicogna=(234, -12), picchio=(47, -3.1))        # la punta del becco, in millimetri dal capo
gradi = math.degrees
def punta(u, chi, q): t, a = PUNTA[chi]; M = u.posa(q)['testa']; R0 = u.R['testa']; return M @ (R0.inverted() @ (R0.translation + Vector((t, 0, a))*K))
def cerca(f, a, b, n=16):
    """Lo zero di f fra a e b, per bisezione: con quell'angolo il becco arriva dove deve."""
    sa = f(a) > 0
    for _ in range(n): m = (a+b)/2; a, b = (m, b) if (f(m) > 0) == sa else (a, m)
    return (a+b)/2

def volo_battuto(sp, b, VOLO, t, x0=0., z0=0., beta=0., chiude=0.):
    """La posa di chi batte le ali, dal battito gia' risolto. `chiude`: 1 con le ali serrate al corpo."""
    fi, ch, ca, lag, tm = b.fi(t), b.chiusa(t), b.a(b.carico, t), b.fi(t - .10*b.T), b.torce(t); s = 1-chiude
    return dict(VOLO, pos=(x0, 0, z0), becc=sp['corpo']*s + beta, collo=[e - 60*b.a(b.z, t)*s for e in VOLO['collo']], coda=dict(apri=lerp(15, 4, chiude), alza=-3 - 40*b.a(b.z, t - .06*b.T)*s),
        ala=dict(alza=gradi(fi)*s, polso=(4 + gradi(lag-fi)*1.05 - 16*ch)*s, piega=lerp(ch*.62, 1, chiude), porta=7*math.cos(2*math.pi*(b.fase(t)-.25))*s, torci=gradi(tm(.35))*.8*s, torci_m=gradi(tm(.8)-tm(.35))*.9*s, apri=.86 + .12*ca, carico=4.5*ca*s))

# ---------------------------------------------------------------- il passo
PASSI = dict(cicogna=dict(passo=.80, T=1.30, terra=.64, alto=.115, largo=.030, suolo=.0062, tarso=(-62,-118,-172,-96), piede=(4,-34,-82,-8), pos=.452, avanti=.045, dondola=.010),
             corvo=dict(passo=.25, T=.56, terra=.62, alto=.014, largo=.019, suolo=.0045, tarso=(-46,-92,-132,-72), piede=(4,-38,-80,-6), pos=.157, avanti=.042, dondola=.005))
def passo(chi, ferma, u):
    c = PASSI[chi]; v = c['passo']/c['T']; D = c['terra']; base = ferma(u); el0 = list(base['collo'])
    def piede(t, z, q):
        f = (t/c['T'] + (0 if z == 's' else .5)); n = math.floor(f); p = f-n; x = (n - (0 if z == 's' else .5))*c['passo'] + .5*D*c['passo'] + c['avanti']      # dove ha posato il piede
        ta, pi = c['tarso'], c['piede']
        if p < D: k = p/D; return (x, c['largo']*q, c['suolo']), lerp(ta[0], ta[1], ss(0, 1, k)*.35 + k*.65), lerp(pi[0], 0, ss(0, .12, k))*(1) + pi[1]*ss(.86, 1, k)*.35
        k = (p-D)/(1-D); e = k*k*(3-2*k); h = math.sin(math.pi*min(1, k**.85))**1.1
        return (x + c['passo']*e, c['largo']*q*(1 - .25*h), c['suolo'] + c['alto']*h), curva([(0,ta[1]),(.38,ta[2]),(.75,ta[3]),(1,ta[0])], k), curva([(0,pi[1]*.35),(.35,pi[2]),(.8,pi[3]),(1,pi[0])], k)
    def corpo(t, sporge=0):
        f = t/c['T']*2*math.pi; q = dict(base); z = base['pos'][2]*0 + c['pos'] + c['dondola']*math.cos(2*f - .9)
        q.update(pos=(v*t, .35*c['largo']*math.sin(f - .5), z), becc=base['becc'] - (9 if chi == 'cicogna' else 5) + 1.2*math.sin(2*f), rollio=2.2*math.sin(f - .5), rotta=1.5*math.cos(f), collo=[e + sporge*w for e, w in zip(el0, [1, 1, .9, .6, .3, 0, 0] if chi == 'cicogna' else [1, .8, .3])], testa=base['testa'], coda=dict(base['coda'], gira=3*math.sin(f)))
        for z_, s in LATI: P, ta, pi = piede(t, z_, s); q[f'zampa_{z_}'] = dict(posto=P, tarso=ta, piede=pi, stringe=.35*ss(.01, .05, P[2] - c['suolo']), apre=1)
        return q
    def posa(t):
        # la testa resta ferma nell'aria mentre il corpo avanza, poi scatta avanti: due volte per passo
        m = c['T']/2; n = math.floor(t/m); k = t/m - n; amp = (.5 if chi == 'cicogna' else .6)*c['passo']/2; fermo = -amp*(k-.5)*1.0 if k < .72 else lerp(-amp*.22, amp*.5, ss(.72, 1, k))
        x0 = u.posa(corpo(t))['testa'].translation.x; s = cerca(lambda a: u.posa(corpo(t, a))['testa'].translation.x - (x0 + fermo), 26, -40, 11); q = corpo(t, s); q['testa'] = base['testa'] - s*.15; q['palpebre'] = batte(t, (1.7,)); return q
    return 2*c['T'], posa, lambda t: (v*t, 0, c['pos']*.72), f"passo: {v:.2f} m/s, {c['passo']} m per ciclo, piede a terra il {D*100:.0f}% del tempo", (0, c['T'])

def becco(u, mod):
    """La cicogna a caccia: si china, mira, affonda il becco in due decimi, tira su e inghiotte a testa alta."""
    base = mod.ritta(u); el = base['collo']; mira = (24,40,52,40,12,-22,-50); giu = (-30,-42,-52,-62,-66,-66,-64); su = (46,70,92,98,92,82,70)
    def q_(t, da): k = curva([(0,0),(.9,1),(1.45,1)], t); g = ss(1.45, 1.63, t)*ss(2.18, 1.88, t); s = ss(2.0, 2.4, t)*ss(3.55, 3.2, t); q = mod.ritta(u); C = [lerp(a, b, k*(1 - ss(2.0, 2.5, t))) for a, b in zip(el, mira)]; C = [lerp(a, b + da, g) for a, b in zip(C, giu)]; C = [lerp(a, b, s) for a, b in zip(C, su)]; gol = math.sin(2*math.pi*(t-2.6)*2.2)*ss(2.6, 2.7, t)*ss(3.3, 3.2, t); q.update(collo=C, becc=lerp(30, 20, k*(1-s)) - 26*g, testa=lerp(lerp(lerp(-24, -38, k*(1-s)), -60, g), 26 + 5*gol, s), becco=curva([(0,0),(1.48,0),(1.60,15),(1.70,4),(2.4,4),(2.55,16),(2.72,2),(3.0,10),(3.2,0),(9,0)], t), coda=dict(apri=3, alza=3 + 4*g), pos=(.010*k + .045*g, 0, .478 - .012*k - .035*g), palpebre=batte(t, (.6, 1.66, 3.3), .09)); return q
    da = cerca(lambda a: punta(u, 'cicogna', q_(1.75, a)).z - .004, 40, -40); P = punta(u, 'cicogna', q_(1.75, da))
    v = max((punta(u, 'cicogna', q_(1.45 + (i+1)*.01, da)) - punta(u, 'cicogna', q_(1.45 + i*.01, da))).length/.01 for i in range(18))
    return 3.8, lambda t: q_(t, da), lambda t: (.14, 0, .42), f"becco: la punta arriva a {P.z*1000:.0f} mm dal suolo, {P.x*100:.0f} cm avanti ai piedi, a {v:.1f} m/s al massimo", (.5, 3.5)

# ---------------------------------------------------------------- il tronco
def tambura(u, mod):
    """Due saltelli su per il tronco, poi la raffica: quindici colpi in sei decimi, sempre piu' fitti e piu' corti."""
    N_, DA, DURA = 15, 1.55, .62; PASSO_ = .034; SALTI = (.25, .75)
    def colpo(t): x = min(max((t-DA)/DURA, 0), 1); f = N_*(x*.86 + x*x*.14); return f, lerp(1, .45, x)
    def salto(t): h = a = 0; [None for _ in ()]; r = [(ss(s, s+.13, t), math.sin(math.pi*min(max((t-s)/.13, 0), 1))) for s in SALTI]; return PASSO_*sum(x for x, _ in r), sum(y for _, y in r)
    def q_(t, s, k):
        """`k`: quanto la testa e' tirata indietro."""
        h, a = salto(t); q = mod.aggrappato(u); px = -.008 - .005*a; d = ss(DA-.35, DA-.05, t)*ss(DA+DURA+.4, DA+DURA+.1, t); collo = [lerp(e, b + s + c*k, d) for e, b, c in zip(q['collo'], (110,84,52), (4,13,20))]
        q.update(pos=(px, 0, h + .004*a), becc=109 - 7*a + .6*k*d, collo=collo, testa=lerp(18 - 8*a, 3, d), coda=dict(apri=9 + 4*a, alza=7 + 6*a), palpebre=max(batte(t, (1.0,)), .8*d*ss(DA-.03, DA, t)*ss(DA+DURA+.05, DA+DURA, t)), gira=scatti([(0,0),(.5,-24),(.62,18),(1.1,0),(2.6,0),(2.9,-30),(3.2,0)], t, .07))
        for z, s_ in LATI: q[f'zampa_{z}'] = dict(posto=(mod.TRONCO + .0012 - .006*a, .0175*s_, .023 + h - .004*s_), stringe=.34 - .25*a)
        return q
    s0 = cerca(lambda s: punta(u, 'picchio', q_(DA+.1, s, 0)).x - (mod.TRONCO + .0002), -60, 60)
    def posa(t):
        f, am = colpo(t); k = am*abs(math.sin(math.pi*f)) if DA < t < DA+DURA else ss(DA-.3, DA-.05, t)*ss(DA, DA-.02, t)*.8 if t <= DA else ss(DA+DURA, DA+DURA+.08, t)*.8; return q_(t, s0, k)
    X0 = max(punta(u, 'picchio', posa(DA + i*DURA/600)).x for i in range(600)) - mod.TRONCO; vm = max(abs(punta(u, 'picchio', posa(DA + (i+1)*DURA/600)).x - punta(u, 'picchio', posa(DA + i*DURA/600)).x)/(DURA/600) for i in range(600))
    return 3.4, posa, lambda t: (.0, 0, .035), f"tambura: {N_} colpi in {DURA} s ({N_/DURA:.0f} al secondo), la punta tocca la corteccia a meno di {abs(X0)*1000:.1f} mm e arriva a {vm:.1f} m/s; due saltelli da {PASSO_*100:.1f} cm", [.1, .31, .5, 1.2, 1.45] + [DA + .16 + i*.0115 for i in range(7)]

def onde(u, mod):
    """Il volo a onde: una raffica di battiti che spinge in su piu' del peso, poi le ali si chiudono e si cade lungo una parabola."""
    sp = SPECIE['picchio']; n = 5; TB = n/sp['hz']; TC = .50; T = TB+TC; b = Battito(dict(sp, m=sp['m']*T/TB, cd=sp['cd']*T/TB)); h = T/2000; v = z = 0; az = []
    for i in range(2000):
        t = i*h; w = ss(TB, TB-.04, t)*ss(0, .03, t); az.append(w)
    az = np.array(az); az = GR*(az/az.mean() - 1); V = np.cumsum(az)*h; V -= V.mean(); Z_ = np.cumsum(V)*h; Z_ -= Z_.mean(); el = lambda A, t: float(A[int((t % T)/h) % 2000])
    def posa(t):
        r = t % T; ch = ss(TB-.045, TB+.045, r)*ss(T, T-.09, r); rb = r if r < TB+.1 else r-TC   # ad ali chiuse il battito si rimette in fase: quando si riaprono non c'e' scatto
        q = volo_battuto(sp, b, mod.VOLO, rb, sp['v']*t, el(Z_, t), .9*gradi(math.atan2(el(V, t), sp['v'])), ch); q['zampa'] = dict(mod.VOLO['zampa'], stringe=.8); return q
    return 2*T, posa, lambda t: (sp['v']*t, 0, 0), f"onde: {n} battiti in {TB:.2f} s, poi {TC:.2f} s ad ali chiuse in caduta libera (accelerazione {az.min():.2f} m/s2); sale e scende di {(Z_.max()-Z_.min())*100:.0f} cm ogni {sp['v']*T:.1f} m; mentre batte l'aria da' {T/TB:.2f} volte il peso, pendenza massima {gradi(math.atan2(V.max(), sp['v'])):.0f} gradi", (0, T)

def gesto(chi, fa, u, mod):
    sp = SPECIE[chi]; VOLO = mod.VOLO
    if fa == 'passo': return passo(chi, mod.ritta if chi == 'cicogna' else mod.posato, u)
    if fa == 'becco': return becco(u, mod)
    if fa == 'tambura': return tambura(u, mod)
    if fa == 'onde': return onde(u, mod)
    if fa == 'battito':
        b = Battito(sp); note = f"battito: {sp['hz']} al secondo, ampiezza {2*gradi(b.amp):.0f} gradi, aria/peso medio {b.F[:,1].mean()/sp['m']/GR:.3f}, spinta media {b.F[:,0].mean():.3f} N, il corpo sale e scende di {(b.z.max()-b.z.min())*100:.1f} cm"
        return b.T*8, lambda t: volo_battuto(sp, b, VOLO, t, sp['v']*t + b.a(b.x, t), b.a(b.z, t), .8*gradi(math.atan2(b.a(b.vz, t), sp['v']))), lambda t: (sp['v']*t, 0, 0), note, (0, b.T)
    ro = 22; p, cala = plana(sp, ro); R = sp['vp']**2/(GR*math.tan(rad(ro))); om = sp['vp']/R
    def posa(t):
        r = onda(t, (1.8,.31,0), (.9,.83,.3)); th = om*t; ala = lambda q: dict(alza=5 + onda(t, (.9,.55,.1)) - q*r*.5, polso=4 + onda(t, (.7,.9,.4)), torci=q*r*.7, torci_m=q*r*.9, apri=1 + .02*onda(t, (1,.7,0)), carico=11 + onda(t, (1.3,2.3,.1), (.8,3.7,.5*q)), piega=.03)
        return dict(VOLO, pos=(R*math.sin(th), -R*(1-math.cos(th)), onda(t, (.01,.55,.2))), rotta=-gradi(th), rollio=ro + r, becc=gradi(p) + 1, testa=-6, gira=curva([(0,0),(1.2,0),(1.5,-20),(2.5,-20),(2.8,0),(9,0)], t), coda=dict(apri=24 + 3*onda(t, (1,.45,0)), gira=onda(t, (6,.36,.1))), ala={}, ala_s=ala(1), ala_d=ala(-1), palpebre=batte(t, (1.3, 3.1)))
    return 4.5, posa, lambda t: (R*math.sin(om*t), -R*(1-math.cos(om*t)), 0), f"planata: {sp['vp']} m/s, assetto {gradi(p):.1f} gradi, scende di {cala:.2f} m/s (efficienza {sp['vp']/cala:.0f}), vira inclinata di {ro} gradi con raggio {R:.0f} m", (0, 4.4)

def prato(x0, x1, largo, alto, quanti, seme=5):
    """Terra e fili d'erba: il piede ci passa in mezzo, e si vede se scivola."""
    rnd = random.Random(seme); o = maglia('terra', [Vector((x0-9, -9, 0)), Vector((x1+9, -9, 0)), Vector((x1+9, 9, 0)), Vector((x0-9, 9, 0))], [(0,1,2,3)]); o.data.materials.append(materia('terra', 1, (.155,.175,.085))); mu = Mucchio()
    for _ in range(quanti):
        x, y = rnd.uniform(x0, x1), rnd.uniform(-largo, largo); a = rnd.uniform(0, 6.3); h = alto*rnd.uniform(.45, 1); d = Vector((math.cos(a), math.sin(a), 0)); l = d.cross(Z); w = .0035*rnd.uniform(.6, 1.3)*alto/.1; c = mix((.13,.19,.055), (.30,.33,.13), rnd.random()); P, C = [], []
        for k, s in ((0,1),(.5,.8),(1,.1)): p = Vector((x, y, 0)) + d*(h*.45*k*k) + Z*(h*k); P.append([p - l*w*s, p + l*w*s]); C.append([tuple(v*(.55+.5*k) for v in c)]*2)
        mu.griglia(P, C, [[('x', 1)]]*3)
    return mu.oggetto('erba', materia('erba', .9))

if __name__ == '__main__':
    CART, CHI, FA, *ALTRO = sys.argv[sys.argv.index('--') + 1:]; mod = importlib.import_module(CHI); u = mod.costruisci(); luci(); u.manca = 0; cam = Camera()
    durata, posa, segue, note, QUANDO = gesto(CHI, FA, u, mod); print('NOTE', CHI, note); u.manca = 0
    # ---- controlli: niente scatti, gambe che arrivano, piedi che non scivolano
    pr = None; sal = {}; scivola = 0; n = round(durata*240); suolo = PASSI.get(CHI, {}).get('suolo', 0)
    for i in range(n+1):
        t = i/240; q = posa(t); G = u.posa(q)
        if pr:
            for o in ('petto','testa','femore.s','tibia.s','tarso.s','piede.s','omero.s','mano.s','coda'):
                a = gradi(pr[o].to_quaternion().rotation_difference(G[o].to_quaternion()).angle); a = min(a, 360-a); sal[o] = max(sal.get(o, (0, 0)), (round(a, 1), round(t, 2)))
            if FA == 'passo':
                for z, _ in LATI:
                    if q[f'zampa_{z}']['posto'][2] <= suolo + 1e-9 and G[f'piede.{z}'].translation.z < suolo + .0005 and pr[f'piede.{z}'].translation.z < suolo + .0005: scivola = max(scivola, (G[f'piede.{z}'].translation - pr[f'piede.{z}'].translation).length)
        pr = G
    print('SCATTI massimi in 1/240 s, gradi (e quando):', sal); print('GAMBA che non arriva, mm:', round(u.manca*1000, 1), '| PIEDE a terra che scivola, mm:', round(scivola*1000, 2))
    if FA in ('passo', 'becco'): prato(-.6, segue(durata)[0] + .9, .35 if CHI == 'cicogna' else .2, .085 if CHI == 'cicogna' else .035, 2600 if CHI == 'cicogna' else 3200)
    if FA == 'tambura': mod.corteccia(-.18, .26)
    VISTA = {'passo': (-74, 7, 1.25 if CHI == 'cicogna' else .62), 'becco': (-70, 8, 1.35), 'battito': (-62, 12, 1.0), 'planata': (-58, -16, 2.5), 'tambura': (-96, 3, .32), 'onde': (-90, 4, .94)}[FA]; giro, alza, largo = VISTA
    if 'scena' in ALTRO:
        sc = bpy.context.scene; N = round(durata*60); sc.render.fps = 60; sc.frame_start, sc.frame_end = 1, N
        for i in range(N): u.metti(posa(i/60), i+1)
        bpy.ops.wm.save_as_mainfile(filepath=f'{CART}/{CHI}-{FA}.blend'); print('FOTOGRAMMI', N)
    else:
        W_, H_ = (480, 480) if FA != 'battito' else (480, 400); pz = []
        for i in range(12): t = QUANDO[i] if len(QUANDO) == 12 else lerp(*QUANDO, i/(12 if FA in ('passo', 'battito', 'onde') else 11)); u.metti(posa(t)); pz.append(cam.scatta(Vector(segue(t)), giro - (gradi(t*SPECIE[CHI]['vp']/1e9) if FA == 'planata' else 0), alza, largo, W_, H_))
        salva(np.concatenate([np.concatenate(pz[i:i+4], 1) for i in (8, 4, 0)], 0), f'{CART}/{CHI}-{FA}.png')
    print('FATTO', CHI, FA)
