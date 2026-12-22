# EcoSim

Un prato vivo nel browser, con il suo bosco e i suoi stagni. Fiori, insetti e vertebrati nascono, si cercano, si mangiano ed evolvono, disegnati come una tavola naturalistica che ha preso vita.

Ogni immagine e ogni suono è generato dal codice: nel progetto non ci sono file grafici né audio.

## Avvio

```
npm install
npm run dev
```

Poi apri http://localhost:5183. `npm run build` crea in `dist/` un sito statico pubblicabile ovunque.

Il sito è su https://mbertoncini.github.io/EcoSim/. `npm run pubblica` lo aggiorna dal commit corrente, tramite il ramo `gh-pages`.

## Comandi

| Azione | Come |
| --- | --- |
| Spostarsi, avvicinarsi | trascina, rotella o pizzico, frecce, `+` e `-` |
| Attraversare il prato | clicca o trascina sulla mappa |
| Guardare dentro nidi, tane e rifugi | `R` |
| Aprire il quaderno dell'evoluzione | `E` |
| Salvare, riaprire o cominciare un prato | `P` |
| Conoscere e seguire un animale | clicca su di lui, o sulla sua specie nel censimento |
| Pausa e velocità | `spazio`, `1`, `2`, `3` |
| Nascondere l'interfaccia | `H` |
| Annullare | `Esc` |

Il codice del prato è nell'indirizzo (`#salvia-miele`): chi apre lo stesso link parte dallo stesso mondo. Il link porta sempre al primo giorno: interventi e anni trascorsi non ne fanno parte.

## Salvataggio

Il prato si salva da solo nel browser, una volta al minuto e quando lasci la pagina, e al ritorno riprende esattamente da lì. Il tempo non scorre mentre è chiuso. «Prati» (`P`) elenca quelli salvati e permette di esportarne uno in un file `.ecosim` per conservarlo o portarlo su un altro computer. Se lo stesso prato è aperto in due schede, si salva solo la prima.

## Chi vive nel prato

- **Fiori**: sei specie, ognuna con il suo suolo e il suo periodo di fioritura. Senza impollinatori fanno pochissimi semi. Il trifoglio arricchisce il terreno.
- **Api**: portano nettare all'alveare, si segnalano i fiori migliori. La regina depone, la covata passa da uovo a larva a pupa. Quando la colonia è forte la vecchia regina sciama e l'erede esce per il volo nuziale, dove i fuchi la aspettano. In autunno i fuchi vengono scacciati.
- **Farfalle**: uovo, bruco in cinque età, crisalide, adulto. Maschi più accesi, femmine più grandi. Il colore delle ali si eredita, e le cinciallegre vedono meglio chi stona con i fiori vicini.
- **Afidi, coccinelle, formiche**: le coccinelle mangiano gli afidi, e le loro larve ancora di più: se restano a digiuno divorano le sorelle. Le formiche proteggono gli afidi in cambio di melata e razziano uova e larve incustodite.
- **Ragni**: tessono tra i fiori più frequentati e crescono muta dopo muta. Il maschio attraversa il prato per una femmina, e a volte ne diventa il pasto. Le uova svernano in un bozzolo di seta.
- **Rane**: uova nello stagno, girini, ranocchi. Cacciano con la lingua lungo la riva e imparano a evitare le coccinelle, che sono amare.
- **Cinciallegre**: vivono in coppia nei cavi degli alberi. La femmina cova, poi entrambi portano bruchi e farfalle ai pulcini.
- **Topi selvatici**: escono di notte a cercare semi. Qualche scorta dimenticata germoglia lontano dalla pianta madre.
- **Lepri**: brucano, soprattutto trifoglio, e fuggono a zigzag.
- **Ricci**: setacciano l'erba di notte.
- **Volpi e allocchi**: i predatori in cima. La volpe si avvicina di soppiatto e scatta, l'allocco piomba dai rami senza rumore.
- **Calabrone asiatico** (*Vespa velutina*): arriva solo se lo introduci tu, e staziona davanti agli alveari.

Il maschio cerca e corteggia, la femmina sceglie: preferisce chi è in forze, grande e agile. I piccoli ereditano i geni di entrambi i genitori, tranne i fuchi, che hanno solo la madre. Il censimento mostra ogni stadio di vita, e nel diario «Chi mangia chi» conta le catture osservate.

I mammiferi portano avanti la gravidanza e allattano, gli uccelli covano e imbeccano. Quando il territorio è pieno i giovani partono; se una specie perde un sesso, prima o poi arriva qualcuno da oltre il bosco.

## L'evoluzione

Ogni animale ha quattro geni: colore, taglia, velocità e sensi. Il quaderno (`E`) mostra come cambiano negli anni e, per le farfalle, mette i colori delle ali accanto a quelli dei fiori aperti. La pagina «Famiglia» disegna nonni, genitori e figli di un animale; ci si arriva anche dal suo cartellino.

La selezione qui è vera ma lenta. Misurata su dodici mondi di quattro anni, la velocità delle farfalle cresce in media di circa il 4%, e in tutti e dodici le farfalle prese dalle cinciallegre stonavano con i fiori più di quelle in vita. In un prato solo, un tratto che si sposta di poco può essere un caso. Gli antenati morti da più di otto anni vengono dimenticati.

## L'inverno

Nessuno sparisce: ognuno ha il suo rifugio, e con `R` lo vedi.

- Le api si stringono in glomere attorno alla regina e tremano per scaldarla.
- Le formiche si fermano nelle camere profonde.
- Le coccinelle si raccolgono a grappoli sulla corteccia di pochi alberi.
- Le farfalle adulte restano immobili sui tronchi, tra l'edera; le crisalidi aspettano sugli steli, i bruchi sotto le foglie secche.
- I ragni stanno sotto la corteccia, le loro uova nel bozzolo.
- Le rane riposano sul fondo dello stagno, i ricci vanno in letargo.
- Topi, lepri, volpi, cinciallegre e allocchi restano attivi. Chi cammina lascia le orme sulla neve.

Il gelo si porta via una parte degli insetti; i calabroni muoiono tutti.

Il modello è verosimile, non scientifico: durate, numeri e dimensioni sono scelti perché le relazioni si vedano in pochi minuti.

## Struttura

- `src/sim/`: l'ecosistema, senza grafica e deterministico
- `src/render/`: WebGL 2, shader e figure disegnate a codice
- `src/sim/memoria.ts`: lo stato completo di un mondo, casualità compresa; se una modifica rende illeggibili i vecchi salvataggi va aumentato `SAVE`
- `src/ui/`: interfaccia, suoni e archivio
- `tests/`: dodici mondi simulati per quattro anni, più interventi, ereditarietà, cicli vitali, vertebrati, inverno, evoluzione e salvataggio (`npm test`)
- `scripts/bilancio.ts`: andamento delle popolazioni da terminale (`npm run bilancio -- 5 alfa beta`)
- `legacy/`: la prima versione in Python e pygame, del 2025
