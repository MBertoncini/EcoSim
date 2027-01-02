"""Le proporzioni delle sagome finali, pelo compreso, contro quelle lette sulle foto: python modelli/misura_piccoli.py <cartella coi disegni>
I disegni `<specie>-foto.png` hanno la stessa posa e la stessa scala della foto. Di ognuno si cercano naso, groppa e terra, poi si taglia a quote fisse fra l'uno e l'altra.
Sulle foto i numeri sono letti a mano su una griglia di 40 px: l'errore e' circa il 3%. Sono rapporti con la lunghezza naso-groppa, coda esclusa."""
import sys
import numpy as np
from PIL import Image
# nome: (tagli, altezza); taglio = (nome, frazione della lunghezza dal naso, rapporto letto sulla foto)
SPECIE = {
    'topo': ([('muso', .07, .115), ('testa all\'occhio', .21, .206), ('tronco a meta\'', .74, .453)], .66),
    'riccio': ([('muso', .082, .152), ('testa all\'occhio', .19, .297), ('tronco, fra le zampe', .51, .49)], .71),
    'marmotta': ([('muso', .048, .133), ('testa all\'occhio', .146, .185), ('tronco a meta\'', .67, .423)], .54),
}
def pieno(v):
    """Il tratto pieno piu' lungo di una colonna: cosi' orecchie e zampe staccate non contano."""
    i = np.flatnonzero(np.diff(np.concatenate([[0], v.astype(int), [0]]))); return max(((b-a, a, b) for a, b in zip(i[::2], i[1::2])), default=(0, 0, 0))
def sagoma(f): return np.asarray(Image.open(f).convert('RGBA'))[..., 3] > 128
def misura(cartella, chi):
    tagli, alto = SPECIE[chi]; M = sagoma(f'{cartella}/{chi}-foto.png'); col = M.sum(0); naso = int(np.flatnonzero(col > 3).max()); terra = int(np.flatnonzero(M.any(1)).max())
    # la groppa e' dove finisce il tronco: piu' indietro la coda e' sottile
    s = np.array([pieno(M[:, x])[0] for x in range(naso+1)]); grosso = s[int(naso-.75*(naso-np.flatnonzero(s > 3).min())):].max()
    x0 = naso
    while x0 > 0 and not (s[x0] < .42*grosso and naso-x0 > 1.2*grosso): x0 -= 1
    L = naso-x0; R = {'altezza': ((terra - int(np.flatnonzero(M[:, x0+int(.1*L):naso-int(.45*L)].any(1)).min()))/L, alto)}
    for n, q, foto in tagli: R[n] = (pieno(M[:, int(naso-q*L)])[0]/L, foto)
    return R
RITTI = {'marmotta': ('ritta', [('collo', .20, .24), ('ventre', .70, .37)]), 'scoiattolo': ('ritto', [('vita', .58, .28), ('cosce', .72, .355)])}
def ritto(cartella, chi):
    """In piedi sulle zampe dietro: quanto e' largo rispetto a quanto e' alto, orecchie escluse. Qui si vede se e' grasso. La coda dello scoiattolo resta sotto."""
    posa, tagli = RITTI[chi]; M = sagoma(f'{cartella}/{chi}-{posa}.png'); righe = np.array([pieno(r)[0] for r in M]); a = int(np.flatnonzero(righe > .05*M.shape[1]).min())
    destra = M[:, int(.52*M.shape[1]):] if chi == 'scoiattolo' else M; z = int(np.flatnonzero(destra.any(1)).max()); H = z-a
    return {f'{posa}, {n}': (pieno(M[int(a+q*H)])[0]/H, f) for n, q, f in tagli}
if __name__ == '__main__':
    C = sys.argv[1]; peggio = 0
    for chi in ('topo', 'riccio', 'scoiattolo', 'marmotta'):
        for n, (m, f) in {**(misura(C, chi) if chi in SPECIE else {}), **(ritto(C, chi) if chi in RITTI else {})}.items():
            peggio = max(peggio, abs(m-f)); print(f'{chi:11} {n:18} modello {m:.3f}  foto {f:.3f}  {100*(m/f-1):+.0f}%')
    print(f'scarto peggiore: {peggio:.3f} della lunghezza')
