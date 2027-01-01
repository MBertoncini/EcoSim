"""I fogli `*-confronto.jpg` di rana, lucertola, biscia e vipera: a sinistra la foto, a destra il modello nella posa piu vicina.
Uso (Python con Pillow, non Blender): python confronto_rettili.py <cartella dei quadri> <cartella delle foto> <dove scrivere> [specie]
I quadri vengono da moto_rettili.py con `quanti=1` e dalle viste `testa` di ogni modello; le foto sono elencate in fonti-rettili.md, una cartella per specie."""
import sys, os
from PIL import Image
QUADRI, FOTO, FUORI, *CHI = sys.argv[1:]; L, H = 620, 400
# foto, ritaglio in frazioni (sinistra, alto, destra, basso), quadro del modello, suo ritaglio
COPPIE = {
    'rana': [('alto', (.17,.28,.72,.92), 'rana-seduta-uno-alto.jpg', None), ('lato', None, 'rana-seduta-uno-fianco.jpg', None), ('erba', (.25,.2,.7,.9), 'rana-seduta-uno-vicino.jpg', None)],
    'lucertola': [('alto', None, 'lucertola-passo-uno-alto.jpg', (.30,.30,.82,.74)), ('fianco', (.05,.42,.80,.92), 'lucertola-passo-uno-vicino.jpg', None), ('intera', (.2,.3,.8,.95), 'lucertola-testa.png', None)],
    'biscia': [('sasso', None, 'biscia-striscia-uno-alto.jpg', (.45,.3,1,.85)), ('nuota', None, 'biscia-nuoto-uno-alto.jpg', None), ('collare', None, 'biscia-testa.png', None)],
    'vipera': [('arrotolata', None, 'vipera-spire-uno-vicino.jpg', None), ('alto', None, 'vipera-spire-uno-alto.jpg', (.2,.05,.8,.95)), ('testa', None, 'vipera-testa.png', None)]}
def prendi(f, t=None):
    """Ritaglia e riempie la casella senza deformare."""
    i = Image.open(f).convert('RGB'); w, h = i.size; i = i.crop(tuple(int(a*b) for a, b in zip(t, (w, h, w, h)))) if t else i; w, h = i.size; k = max(L/w, H/h); i = i.resize((round(w*k), round(h*k))); x, y = (i.width-L)//2, (i.height-H)//2; return i.crop((x, y, x+L, y+H))
for chi in CHI or COPPIE:
    righe = COPPIE[chi]; o = Image.new('RGB', (2*L+6, len(righe)*(H+6)-6), (255,)*3)
    for r, (f, t, m, tm) in enumerate(righe): o.paste(prendi(f'{FOTO}/{chi}/{f}.jpg', t), (0, r*(H+6))); o.paste(prendi(f'{QUADRI}/{m}', tm), (L+6, r*(H+6)))
    o.save(f'{FUORI}/{chi}-confronto.jpg', quality=82)
