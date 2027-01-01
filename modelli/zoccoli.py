"""Attrezzi per chi ha gli zoccoli: capriolo, camoscio, cinghiale. Ogni animale porta le sue misure, prese dalle foto; qui sta quello che hanno in comune.
Le ossa e i nomi degli oggetti sono quelli che si aspetta moto_ungulati.py."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from base import *
import base
from mathutils import noise, Matrix
X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
NERO = (.012,.010,.010)

class Bestia:
    """Un animale che si sta costruendo: la foto, l'asse della testa, i pezzi."""
    def __init__(s, nome, scala, terra, cx, nuca, naso, capo=(1, 1, 1)):
        """`capo`: quanto allungare, alzare e allargare la testa rispetto alle sue misure."""
        s.nome, s.F, s.terra, s.cx = nome, Foto(scala, terra, cx), terra, cx; s.K = s.F.k; s.p = s.F.p
        s.O, n = s.p(*nuca), s.p(*naso); s.AV = (n - s.O).normalized(); s.SU = -s.AV.cross(Y).normalized(); s.SU = s.SU if s.SU.z > 0 else -s.SU
        s.ct, s.cu, s.cl = capo; s.pezzi, s.oggetti = [], []; s.dentro = {}
    def capo(s, t, u, l=0.0): return s.O + s.AV*(t*s.ct*s.K) + s.SU*(u*s.cu*s.K) + Y*(l*s.cl*s.K)
    def tu(s, p): d = p - s.O; return d.dot(s.AV)/s.K/s.ct, d.dot(s.SU)/s.K/s.cu
    def px(s, p): return p.x/s.K + s.cx, abs(p.y)/s.K, s.terra - p.z/s.K          # x, distanza dal centro, y della foto
    def pal(s, c, r, giro=0.0): return palla(c, r, s.K, giro)

    def tronco(s, st, n=5):
        r = []
        for x, t, b, w, q in infittisci(st, n): r.append(sezione(s.p(x, (t+b)/2), Z, Y, (b-t)/2*s.K, (b-t)/2*s.K, w*s.K, 2.1, q))
        s.pezzi.append(tubo('tronco', r))
    def testa(s, st):
        s.pezzi.append(tubo('testa', [sezione(s.capo(t,(u-d)/2), s.SU, Y, (u+d)/2*s.K*s.cu, (u+d)/2*s.K*s.cu, w*s.K*s.cl, 2.2, q) for t,u,d,w,q in infittisci(st, 5)]))
    def arti(s, davanti, dietro):
        for q in (1, -1):
            for st in (davanti, dietro): s.pezzi.append(arto('zampa', st, s.F, q))
    def muscoli(s, lista):
        """x, y, distanza dal centro, raggi, giro: gonfiano appena la pelle da una parte e dall'altra."""
        for q in (1, -1):
            for x, y, l, r, g in lista: s.pezzi.append(s.pal(s.p(x, y, l*q), r, g))
    def zoccoli(s, piedi, lungo, largo, alto, stacco, speroni):
        """Due unghie per piede, a punta, piatte sotto; dietro il nodello i due speroni. `piedi`: nome, x del centro dell'unghia, distanza dal centro, (x, y) degli speroni."""
        m = materia('corno', .42, (.030,.024,.020)); K = s.K
        for nome, x, l, sp in piedi:
            for q in (1, -1):
                pz = []
                for d in (1, -1):
                    r = []
                    for h, k, dietro in ((0,.97,0),(.12,1,0),(.45,.93,.05),(.8,.84,.11),(1.0,.78,.15),(1.12,.70,.17),(1.2,.3,.17)):
                        a_ = []
                        for j in range(20):
                            a = 2*math.pi*j/20; ca, sa = math.cos(a), math.sin(a)
                            y = largo*sa*(1-.42*ca)*k; y = y*(.62 if y*d < 0 else 1)            # dalla parte interna l'unghia e' piatta
                            a_.append(s.p(x + lungo*(.5*ca*k - dietro), s.terra, 0) + Y*((l*q + d*stacco + y)*K) + Z*(alto*h*(.62+.38*(ca+1)/2)*K))
                        r.append(a_)
                    pz.append(tubo('unghia', r))
                    o = palla(s.p(*sp, l*q + d*stacco*.95), (speroni*.55, speroni*.5, speroni*.9), K, .45); pz.append(o)
                bpy.ops.object.select_all(action='DESELECT')
                for o in pz: o.select_set(True)
                bpy.context.view_layer.objects.active = pz[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = f'zoccolo_{nome}.{"sd"[q < 0]}'
                liscio(o); o.data.materials.clear(); o.data.materials.append(m)
    def fondi(s, voxel, lisci=10, mand=None, voxel2=None):
        s.corpo = unisci(s.pezzi, voxel, lisci); s.corpo.name = s.nome
        s.mandibola = unisci([tubo('mandibola', [sezione(s.capo(t,(a+b)/2), s.SU, Y, (a-b)/2*s.K*s.cu, (a-b)/2*s.K*s.cu, w*s.K*s.cl, 2.4) for t,a,b,w in infittisci(mand, 5)])], voxel2 or voxel*.6, 4); s.mandibola.name = 'mandibola'
    def orecchie(s, base_, cima, apre, st, dentro, fuori, orlo=None, curva=0.0):
        """Una foglia arrotolata. `base_` e `cima` in (t, u, lato); `apre` da che parte guarda la conca (avanti, lato, su); st: altezza 0..1, mezza larghezza, quanto e' profonda."""
        s.orec = {}
        for q in (1, -1):
            b, c = s.capo(base_[0], base_[1], base_[2]*q), s.capo(cima[0], cima[1], cima[2]*q); asse = (c-b).normalized()
            av = s.AV*apre[0] + Y*(apre[1]*q) + s.SU*apre[2]; av = (av - asse*av.dot(asse)).normalized(); lato = asse.cross(av); r = []
            for h, w, cc in infittisci(st, 4):
                m = b + (c-b)*h + av*(curva*math.sin(math.pi*max(0, h))*s.K); es, inn = [], []
                for j in range(15):
                    a = -1 + j/7; g = cc*(1 - a*a)
                    es.append(m + lato*(a*w*s.K) - av*((g + 2.6)*s.K)); inn.append(m + lato*(a*w*.88*s.K) - av*(g*s.K))
                r.append(es + inn[::-1])
            o = tubo('orecchio', r); liscio(o); o.name = f'orecchio.{"sd"[q < 0]}'; s.orec[q] = (o, b, c, av)
            def tinta(p, n, b=b, c=c, asse=asse, av=av):
                h = (p-b).dot(asse)/(c-b).length; k = mix(fuori, dentro, ss(.05, .5, n.dot(av)))
                return mix(k, orlo or fuori, ss(.80, .97, h)*(.85 if orlo else 0))
            colora(o, tinta)
    def tinge(s, pelo, pelo_mandibola):
        colora(s.corpo, pelo); colora(s.mandibola, pelo_mandibola); s.pelo = pelame()
        for o in [s.corpo, s.mandibola] + [v[0] for v in s.orec.values()]: o.data.materials.clear(); o.data.materials.append(s.pelo)
    def occhi(s, posto, guarda, raggio, colori, contorno, **altro):
        for q in (1, -1): base.occhio(q, s.capo(posto[0], posto[1], posto[2]*q), s.AV*guarda[0] + Y*(guarda[1]*q) + s.SU*guarda[2], raggio, s.AV, s.SU, s.K, s.pelo, colori, contorno, **altro)
    def sfera(s, c, r, col, ruvido, nome, giro=0.0):
        o = s.pal(c, r, giro); liscio(o); o.data.materials.append(materia(nome, ruvido, col)); o.name = nome; return o
    def pelliccia(s, quante, regola, orecchio=900, fine=1.0):
        """`fine` < 1: setole sottili invece di ciocche larghe."""
        o = ciocche(s.corpo, quante, regola, s.pelo, s.K); o.name = 'ciocche'
        if fine != 1:
            v = o.data.vertices
            for i in range(0, len(v), 5):
                for a in (i, i+2): m = (v[a].co + v[a+1].co)/2; d = (v[a+1].co - v[a].co)*(fine/2); v[a].co, v[a+1].co = m-d, m+d
        for q, (oo, b, c, av) in s.orec.items():
            su = (c-b).normalized(); lungo = (c-b).length
            def conca(p, n, su=su, b=b, av=av):
                h = (p-b).dot(su)/lungo
                if n.dot(av) < 0: return 5, su, .08, .13
                return (11 - 7*h, su + av*.2, .18, .13) if h < .6 else (4, su, .05, .1)
            o2 = ciocche(oo, orecchio, conca, s.pelo, s.K); o2.name = f'ciocche_orecchio.{"sd"[q < 0]}'
    def corno(s, nome, percorso, mat, fn=None, n=14, liscia=True):
        """Un corno o un ramo del palco: punti nello spazio con il raggio, che si assottigliano in punta."""
        P = infittisci([(*p, r) for p, r in percorso], 6); r = []; su = None
        for i, q in enumerate(P):
            c = Vector(q[:3]); d = (Vector(P[min(i+1, len(P)-1)][:3]) - Vector(P[max(i-1, 0)][:3])).normalized()
            su = (Y if su is None else su); su = (su - d*su.dot(d)).normalized(); la = d.cross(su); an = []
            for j in range(n):
                a = 2*math.pi*j/n; k = q[3]*(1 + (fn(i/(len(P)-1), a) if fn else 0)); an.append(c + (su*math.sin(a) + la*math.cos(a))*k)
            r.append(an)
        o = tubo(nome, r); liscio(o); o.data.materials.append(mat); return o
    def insieme(s, nome, oggetti):
        bpy.ops.object.select_all(action='DESELECT')
        for o in oggetti: o.select_set(True)
        bpy.context.view_layer.objects.active = oggetti[0]
        if len(oggetti) > 1: bpy.ops.object.join()
        o = bpy.context.object; o.name = nome; return o
    def rumore(s, p, a=16, b=45): return noise.noise(Vector((p.x*a, p.y*b, p.z*b)))*.6 + noise.noise(Vector((p.x*b, p.y*120, p.z*110)))*.5
    def scarto(s, foto, dx=2.5, gruppi=()):
        """Quanto il profilo dista da quello misurato sulla foto, in pixel."""
        P = np.array([(q.co.x/s.K + s.cx, s.terra - q.co.z/s.K) for o in (s.corpo, s.mandibola) for q in o.data.vertices]); err = []
        for x, (a, b) in foto.items():
            q = P[abs(P[:,0]-x) < dx][:,1]
            if a: err.append((x, 'su', round(q.min()-a, 1)))
            if b: err.append((x, 'giu', round(q.max()-b, 1)))
        m = lambda k: round(float(np.mean([abs(e[2]) for e in err if e[1] == k])), 2)
        print('SCARTO medio px: dorso', m('su'), 'ventre', m('giu'), 'su', round(s.terra-min(a for a, _ in foto.values() if a)), 'di altezza;', [e for e in err if abs(e[2]) > 6]); print('VERTICI', len(s.corpo.data.vertices), 'ciocche', len(bpy.data.objects['ciocche'].data.polygons)//2)
    def salva(s, fuori): bpy.ops.wm.save_as_mainfile(filepath=f'{fuori}/{s.nome}.blend')

def riga(t, u, a, b, l, f=0):
    """Vicinanza di (t, u) a un segmento: per dipingere strisce."""
    w = max(0, min(1, ((t-a[0])*(b[0]-a[0]) + (u-a[1])*(b[1]-a[1]))/((b[0]-a[0])**2 + (b[1]-a[1])**2))); return ss(l, l*.4, math.hypot(t-a[0]-w*(b[0]-a[0]), u-a[1]-w*(b[1]-a[1])) + f)
