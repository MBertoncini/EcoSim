"""Cio' che volpe e orso hanno in comune quando li si scolpisce: la testa col suo asse, orecchie, bocca che si apre, occhi, naso, confronto con la foto."""
import math, random
from base import *
import base
from mathutils import Matrix, noise
X, Y, Z = Vector((1,0,0)), Vector((0,1,0)), Vector((0,0,1))
GOLA, NERO = (.20,.045,.045), (.014,.011,.011)

def rumore(p, k=1.0): return noise.noise(Vector((p.x*16, p.y*45, p.z*45))*k)*.6 + noise.noise(Vector((p.x*45, p.y*120, p.z*110))*k)*.5
def solco(x, z, f, pts, l):
    """Quanto siamo dentro l'ombra fra due muscoli: una riga che sfuma ai capi."""
    k = 0
    for a, b in zip(pts, pts[1:]):
        if a[1] <= z <= b[1]: w = (z-a[1])/(b[1]-a[1]); k = max(k, ss(l, l*.2, abs(x - (a[0]+(b[0]-a[0])*w)) + f*2.5))
    return k*math.sin(math.pi*min(1, max(0, (z-pts[0][1])/(pts[-1][1]-pts[0][1]))))**.5
def tronco(F, tab):
    """x, dorso, ventre, mezza larghezza, quanto pesa in basso."""
    r = []
    for x, t, b, w, q in infittisci(tab, 5): h = (b-t)/2*F.k; r.append(sezione(F.p(x, (t+b)/2), Z, Y, h, h, w*F.k, 2.1, q))
    return tubo('tronco', r)
def zampa(F, st, q, piatte=0):
    """x, y, mezzo spessore da davanti a dietro, di lato, distanza dal centro."""
    return tubo('zampa', [sezione(F.p(x, y, l*q), X, Y, a*F.k, a*F.k, b*F.k, 2.1) for x,y,a,b,l in infittisci(st, 4)])
def coda(F, tab, piatta=.92):
    c = infittisci(tab, 4); r = []
    for i, (x, y, a) in enumerate(c):
        d = c[min(i+1, len(c)-1)] - c[max(i-1, 0)]; d = Vector((d[0], 0, -d[1])).normalized(); r.append(sezione(F.p(x, y), Y.cross(d), Y, a*F.k, a*F.k, a*F.k*piatta))
    return tubo('coda', r)

class Capo:
    """Il sistema della testa: t lungo l'asse dalla nuca al naso, u verso l'alto, l di lato."""
    def __init__(s, F, nuca, naso, scala=1.0):
        s.K, s.O = F.k*scala, F.p(*nuca); s.AV = (F.p(*naso)-s.O).normalized(); su = s.AV.cross(Y).normalized(); s.SU = su if su.z > 0 else -su
    def __call__(s, t, u, l=0.0): return s.O + s.AV*(t*s.K) + s.SU*(u*s.K) + Y*(l*s.K)
    def tu(s, p): d = p - s.O; return d.dot(s.AV)/s.K, d.dot(s.SU)/s.K
    def cranio(s, tab): return tubo('testa', [sezione(s(t,(u-d)/2), s.SU, Y, (u+d)/2*s.K, (u+d)/2*s.K, w*s.K, 2.2, q) for t,u,d,w,q in infittisci(tab, 5)])
    def mandibola(s, tab):
        o = unisci([tubo('mandibola', [sezione(s(t,(a+b)/2), s.SU, Y, (a-b)/2*s.K, (a-b)/2*s.K, w*s.K, 2.5) for t,a,b,w in infittisci(tab, 5)])], 2.3*s.K, 5); o.name = 'mandibola'; return o
    def orecchio(s, base_, cima, q, ST, apre=(.75, .62), spesso=2.2):
        b, c = s(*base_[:2], base_[2]*q), s(*cima[:2], cima[2]*q); asse = (c-b).normalized(); av = (s.AV*apre[0] + Y*apre[1]*q); av = (av - asse*av.dot(asse)).normalized(); lato = asse.cross(av); r = []
        for h, w, cc in infittisci(ST, 4):
            p = b + (c-b)*h; es, inn = [], []
            for j in range(13):
                a = -1 + j/6; g = cc*(1-a*a); es.append(p + lato*(a*w*s.K) - av*((g+spesso)*s.K)); inn.append(p + lato*(a*w*.9*s.K) - av*(g*s.K))
            r.append(es + inn[::-1])
        o = tubo('orecchio', r); liscio(o); return o, b, c, av
    def sfera(s, c, r, col, ruvido, nome): o = palla(c, r, s.K); liscio(o); o.data.materials.append(materia(nome, ruvido, col)); return o
    def bocca(s, cardine, pezzi, gradi):
        """Apre la bocca: mandibola, denti di sotto e lingua ruotano insieme."""
        c = s(*cardine); M = Matrix.Translation(c) @ Matrix.Rotation(math.radians(gradi), 4, 'Y') @ Matrix.Translation(-c)
        for o in pezzi: o.matrix_world = M
        bpy.context.view_layer.update()
class Denti:
    def __init__(s, capo): s.c, s.sotto, s.sopra, s.m = capo, [], [], materia('dente', .35, (.80,.74,.60))
    def __call__(s, giu, t, u, l, lungo, r, indietro=0):
        o = cono(s.c(t, u, l), s.c(t-indietro, u+lungo, l*.96), r*s.c.K); o.data.materials.append(s.m); (s.sotto if giu else s.sopra).append(o)
