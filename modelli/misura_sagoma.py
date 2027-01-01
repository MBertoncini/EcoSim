"""Le proporzioni della sagoma finale, pelo compreso, lette sulle viste di volpe.py e orso.py come si leggono sulla foto.
Uso: blender -b --factory-startup -P misura_sagoma.py -- <cartella> <volpe|orso> [vecchio]
Ogni misura e' divisa per l'altezza al garrese (o come indicato). Le righe e le colonne sono nei pixel del modello: garrese a 232 da terra."""
import bpy, sys, numpy as np
CART, CHI, *V = sys.argv[sys.argv.index('--')+1:]; VECCHIO = bool(V); ORSO = CHI == 'orso'
SC, LARGO, CX3, CZ3 = (232, 2.35, .05 if VECCHIO else .09, .54) if ORSO else (580, 1.0, -.02, .235)
def maschera(vista, zoom):
    i = bpy.data.images.load(f'{CART}/{CHI}-{vista}.png'); w, h = i.size; a = np.empty(w*h*4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3]
    return np.abs(a-a[3, 3]).max(2) > .035, LARGO*zoom/w*SC, w            # quanti pixel del modello vale un pixel dell'immagine
L, k, w = maschera('lato', .9 if ORSO else .95)
X = lambda x: int(round(((x-222)/SC-CX3)*SC/k + w/2)); Y = lambda y: int(round(w/2 - ((298-y)/SC-CZ3)*SC/k))
def tratto(v, da):
    """Il pezzo pieno che passa per `da`."""
    a = b = da
    while v[a-1]: a -= 1
    while v[b+1]: b += 1
    return a, b
def colonna(x, y): a, b = tratto(L[:, X(x)], Y(y)); return (b-a+1)*k, 298-((w/2-b)*k+CZ3*SC)
def riga(y, x): a, b = tratto(L[Y(y)], X(x)); return (b-a+1)*k, a, b
# dove si prende ogni misura: garrese, petto dietro il gomito, inguine, avambraccio, canna davanti, coscia, gamba, canna dietro
P = (dict(garrese=298, petto=(272,150), inguine=(194,150), ante=[(216,311),(262,319)], post=[(205,115 if VECCHIO else 139),(232,106 if VECCHIO else 127),(262,97 if VECCHIO else 120)], tronco=(118,172), fronte=(176,182)) if ORSO else
     dict(garrese=300, petto=(292,120), inguine=(171 if VECCHIO else 184,110), ante=[(202,321),(242,326)], post=[(160,138 if VECCHIO else 152),(198,132 if VECCHIO else 141),(250,109 if VECCHIO else 122)], tronco=(112,150), fronte=(146,152)))
H = colonna(P['garrese'], 110)[0]; top = np.argmax(L[:, X(P['garrese'])]); H = 298-(298-((w/2-top)*k+CZ3*SC))
petto, fondo = colonna(*P['petto']); ing, _ = colonna(*P['inguine'])
lung = max(riga(y, 300)[2] for y in P['fronte']) - min(riga(y, 200)[1] for y in range(P['tronco'][0]+(0 if ORSO else 6), P['tronco'][1]+1, 4)); lung *= k
R = {'altezza, px': H, 'petto/altezza': petto/H, 'zampa libera/altezza': (298-fondo)/H, "inguine/petto": ing/petto, 'corpo/altezza': lung/H}
for n, q in (('avambraccio', 'ante'), ('zampa dietro', 'post')):
    for y, x in P[q]: R[f'{n} a {298-y} px/altezza'] = riga(y, x)[0]/H
F, kf, wf = maschera('fronte', .6); yf = lambda y: int(round(wf/2 - ((298-y)/SC-CZ3)*SC/kf)); r_ = F[yf(178 if ORSO else 150)]; R['larghezza alle spalle/petto'] = (np.flatnonzero(r_).max()-np.flatnonzero(r_).min()+1)*kf/petto
# testa: dal dietro dell'orecchio alla punta del naso, in linea retta
n_ = np.flatnonzero(L.any(0)).max(); o_ = ((385,81) if VECCHIO else (395,81)) if ORSO else ((372,58) if VECCHIO else (370,50)); R['testa/corpo'] = float(np.hypot((n_-w/2)*k + CX3*SC + 222 - o_[0], 298-((w/2-np.flatnonzero(L[:, n_-1]).mean())*k+CZ3*SC) - o_[1]))/lung
for a, b in R.items(): print('MISURA', CHI, a, round(float(b), 3) if b < .4 or '/' not in a or a[:5] not in ('avamb', 'zampa') or 'libera' in a else 'nascosta nel tronco')
