# EcoSim

Un prato vivo nel browser. Fiori e insetti nascono, si cercano, si mangiano ed evolvono, disegnati come una tavola naturalistica che ha preso vita.

Ogni immagine e ogni suono è generato dal codice: nel progetto non ci sono file grafici né audio.

## Avvio

```
npm install
npm run dev
```

Poi apri http://localhost:5183. `npm run build` crea in `dist/` un sito statico pubblicabile ovunque.

## Comandi

| Azione | Come |
| --- | --- |
| Spostarsi, avvicinarsi | trascina, rotella o pizzico, frecce, `+` e `-` |
| Conoscere e seguire un insetto | clicca su di lui, o sulla sua specie nel censimento |
| Pausa e velocità | `spazio`, `1`, `2`, `3` |
| Nascondere l'interfaccia | `H` |
| Annullare | `Esc` |

Il codice del prato è nell'indirizzo (`#salvia-miele`): chi apre lo stesso link parte dallo stesso mondo. Gli interventi del giocatore non fanno parte del link.

## Chi vive nel prato

- **Fiori**: sei specie, ognuna con il suo suolo e il suo periodo di fioritura. Senza impollinatori fanno pochissimi semi. Il trifoglio arricchisce il terreno.
- **Api**: portano nettare all'alveare, si segnalano i fiori migliori, sciamano quando la colonia è forte.
- **Farfalle**: bruco, crisalide, adulto. Il colore delle ali si eredita, e la cinciallegra vede meglio chi stona con i fiori vicini.
- **Afidi, coccinelle, formiche**: le coccinelle mangiano gli afidi, le formiche li proteggono in cambio di melata.
- **Ragni**: tessono tra i fiori più frequentati.
- **Calabrone asiatico** (*Vespa velutina*): arriva solo se lo introduci tu.

Il modello è verosimile, non scientifico: durate, numeri e dimensioni sono scelti perché le relazioni si vedano in pochi minuti.

## Struttura

- `src/sim/`: l'ecosistema, senza grafica e deterministico
- `src/render/`: WebGL 2, shader e figure disegnate a codice
- `src/ui/`: interfaccia e suoni
- `tests/`: dieci mondi simulati per quattro anni, più interventi ed ereditarietà (`npm test`)
- `scripts/bilancio.ts`: andamento delle popolazioni da terminale (`npm run bilancio -- 5 alfa beta`)
- `legacy/`: la prima versione in Python e pygame, del 2025
