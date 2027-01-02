# EcoSim

Un prato vivo in un programma per Windows, con la sua foresta, le montagne, una terra arida, un altopiano carsico, il lago e i suoi torrenti. Fiori, insetti e vertebrati nascono, si cercano, si mangiano ed evolvono, disegnati come una tavola naturalistica che ha preso vita. Si guarda soltanto: chi osserva non può aggiungere né togliere nulla.

Ogni immagine e ogni suono è generato dal codice: nel progetto non ci sono file grafici né audio.

## Avvio

```
npm install
npm run dev
```

Poi apri http://localhost:5183. `npm run build` crea in `dist/` un sito statico pubblicabile ovunque.

Il sito è su https://mbertoncini.github.io/EcoSim/. `npm run pubblica` lo aggiorna dal commit corrente, tramite il ramo `gh-pages`.

### Il programma per Windows

```
npm run app
npm run programma
```

`npm run app` apre il gioco in una finestra sua, senza browser e senza rete. `npm run programma` crea in `programma/` l'installatore e, in `win-unpacked/`, la versione da avviare senza installarla. `F11` passa a schermo intero, `Alt` mostra il menu. Alla chiusura il prato si salva da solo; i salvataggi sono separati da quelli del browser, e si passano dall'uno all'altro con i file `.ecosim`.

Il paesaggio è in tre dimensioni e dipinto a olio: luce, ombre e cielo seguono l’ora, il tempo e la stagione. Se la scheda video fatica, il gioco riduce da solo la definizione della scena per restare fluido; le scritte restano nitide.

L’erba cede ai corpi che la attraversano, zampa per zampa, resta schiacciata sotto chi si corica e si rialza piano dietro chi è passato. Chi muore si accascia e resta lì con il suo volume, dalla carcassa allo scheletro.

`npm run misura` apre il gioco, visita sei viste e scrive per ognuna quanto lavorano scheda video e processore e quanti fotogrammi al secondo ne escono, a definizione piena. `npx electron . --misura --misure=2560x1440` sceglie la misura della finestra.

## Comandi

| Azione | Come |
| --- | --- |
| Spostarsi, avvicinarsi | trascina, rotella o pizzico, frecce, `+` e `-` |
| Girare intorno e inclinare lo sguardo | trascina col tasto destro (o `Maiusc` e trascina), `Q` e `W`; `N` rimette il nord in alto |
| Attraversare il prato | clicca o trascina sulla mappa |
| Vedere con gli occhi dell'animale scelto | l'occhio sul suo cartellino, o `O`; trascina o usa le frecce per girargli la testa, `Esc` per uscire |
| Guardare dentro nidi, tane e rifugi | `R` |
| Lasciare che la telecamera scelga da sola cosa guardare | `D`, o «Regia» |
| Vedere sul terreno paura, erba, zecche e sentieri | `M`, o i nomi sotto la mappa |
| Andare a vedere un fatto in corso o già successo | clicca su «Adesso» o su una voce del diario |
| Aprire le cronache: storie, anni, album, istantanee | `C` |
| Tenere un’istantanea di ciò che si vede | `F` |
| Aprire il quaderno dell'evoluzione | `E` |
| Salvare, riaprire o cominciare un prato | `P` |
| Sapere ambiente, quota e temperatura di un posto | clicca sul terreno libero |
| Conoscere e seguire un animale | clicca su di lui, o sulla sua specie nel censimento |
| Pausa e velocità | `spazio`, `1`, `2`, `3` |
| Nascondere l'interfaccia | `H` |
| Lasciare chi si segue | `Esc` |

Il codice del prato è nell'indirizzo (`#salvia-miele`): chi apre lo stesso link parte dallo stesso mondo. Il link porta sempre al primo giorno: gli anni trascorsi non ne fanno parte.

## Le storie

Il prato si racconta da solo. Chi narra osserva e basta: non sceglie al posto degli animali e non cambia nulla.

- **Protagonisti**: in ogni momento segue una o due vite, a partire da quella che un prato nuovo presenta all’apertura. Quando il protagonista muore la storia passa a un figlio, e finisce quando della famiglia non resta nessuno.
- **Crisi e ritorni**: se di una specie restano uno o due esemplari se ne racconta la fine, con le cause degli ultimi due anni, o il ritorno.
- **Rivali**: due maschi o due branchi che si battono più di una volta.
- **Una cosa tira l’altra**: alla fine di ogni stagione confronta il prato con un anno prima, e quando un cambiamento ne spiega un altro lo dice con i numeri. Se calano i lupi e salgono i caprioli, un paio d’anni dopo ci sono meno alberi giovani.
- **Anni**: alla fine di ognuno, un titolo e poche righe di bilancio.

Le novità compaiono in basso, una alla volta, e un clic porta sul posto. La regia preferisce chi è in una storia. In «Cronache» (`C`) si rilegge tutto; ci sono anche l’**album**, con le specie che hai visto davvero sullo schermo e ciò che facevano, e le **istantanee**: duelli e cacce si conservano da soli, e di ognuna si legge che ne è stato di chi c’è dentro. Album e istantanee valgono per tutti i tuoi prati e restano su questo computer.

## Il clima vero

In «Prati» (`P`) un prato nuovo può avere il clima misurato in un luogo reale, a partire da un anno tra il 1960 e il 2025:

- **Dolomiti**: il Feltrino, ai piedi delle montagne.
- **Carso**: l’altopiano sopra Trieste.
- **Maremma**: la costa toscana.

Una stagione dura tre mesi di calendario e due giorni del prato, e l’anno comincia a marzo. Di ogni mese contano la temperatura media, la pioggia caduta e l’acqua che l’aria poteva far evaporare: quando per due mesi piove meno del 35% di quella, è siccità. A fine stagione il diario dice se quella vera è stata fuori dal comune, rispetto alla media 1961-1990. Finiti i dati, si ripetono gli ultimi dieci anni.

Il luogo sta nel codice: `#salvia-miele@carso-2003` è la stessa terra di `#salvia-miele`, con gli stessi abitanti, sotto il clima del Carso dal marzo 2003. Così si può confrontare lo stesso prato in luoghi o decenni diversi.

**Le fioriture** seguono il caldo: ogni grado in più nei tre mesi prima anticipa fiori e bacche di quattro giorni, ogni grado in meno li ritarda. In Maremma si fiorisce due o tre settimane prima che nelle Dolomiti, in quota più tardi che a valle, e dagli anni Ottanta sempre un po’ prima. L’astro settembrino non si muove, perché segue la lunghezza del giorno. Il diario dice di quanto i primi papaveri sono in anticipo o in ritardo. I quattro giorni per grado sono un valore solo per tutte le specie; in natura ognuna ha il suo.

Di vero c’è solo il clima. La mappa e gli animali non sono quelli del posto, e l’alternarsi di giorno e notte e l’effetto della quota restano quelli del modello. Gli animali che si riproducono a date fisse, come uccelli e mammiferi, non anticipano.

I dati stanno nel progetto e non serve la rete. Vengono da [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), che li ricava dalle rianalisi ERA5 ed ERA5-Land di Copernicus/ECMWF: sono ricostruzioni su una griglia di 10-25 km, non letture di una stazione. `node scripts/clima.mjs` li riscarica.

## Salvataggio

Il prato si salva da solo, ogni mezzo minuto e quando chiudi il gioco, e al ritorno riprende esattamente da lì. Il tempo non scorre mentre è chiuso. «Prati» (`P`) elenca quelli salvati e permette di esportarne uno in un file `.ecosim` per conservarlo o portarlo su un altro computer. Se lo stesso prato è aperto in due finestre, si salva solo la prima.

## Chi vive nel prato

- **Fiori**: otto specie, dalla lavanda della terra arida alla genziana dei pascoli alti, ognuna con il suo suolo e il suo periodo di fioritura. Senza impollinatori fanno pochissimi semi. Il trifoglio arricchisce il terreno.
- **Api**: portano nettare all'alveare, si segnalano i fiori migliori. La regina depone, la covata passa da uovo a larva a pupa. Quando la colonia è forte la vecchia regina sciama e l'erede esce per il volo nuziale, dove i fuchi la aspettano. In autunno i fuchi vengono scacciati.
- **Farfalle**: uovo, bruco in cinque età, crisalide, adulto. Maschi più accesi, femmine più grandi. Il colore delle ali si eredita, e le cinciallegre vedono meglio chi stona con i fiori vicini.
- **Afidi, coccinelle, formiche**: le coccinelle mangiano gli afidi, e le loro larve ancora di più: se restano a digiuno divorano le sorelle. L'odore delle piante attaccate le richiama da lontano; quando gli afidi scarseggiano ripiegano sul polline. I maschi appena adulti volano lontano da dove sono nati, così non si accoppiano con le sorelle. Le femmine spargono poche uova per volta su tante piante, evitano quelle dove ci sono già larve e smettono di deporre quando le giornate si accorciano. Le formiche proteggono gli afidi in cambio di melata e razziano uova e larve incustodite.
- **Ragni**: tessono tra i fiori più frequentati e crescono muta dopo muta. Il maschio attraversa il prato per una femmina, e a volte ne diventa il pasto. Le uova svernano in un bozzolo di seta.
- **Rane**: uova nello stagno, girini, ranocchi. Cacciano con la lingua lungo la riva e imparano a evitare le coccinelle, che sono amare.
- **Cinciallegre**: vivono in coppia nei cavi degli alberi. La femmina cova, poi entrambi portano bruchi e farfalle ai pulcini.
- **Topi selvatici**: escono di notte a cercare semi. Qualche scorta dimenticata germoglia lontano dalla pianta madre.
- **Lepri**: brucano, soprattutto trifoglio, e fuggono a zigzag.
- **Ricci**: setacciano l'erba di notte.
- **Volpi e allocchi**: la volpe si avvicina di soppiatto e scatta, l'allocco piomba dai rami senza rumore.
- **Caprioli**: brucano foglie e germogli, e dove si fermano il bosco giovane non avanza. Metà di quelli che vivono vicino ai monti passa l’estate in quota e scende prima della neve. Di lupi e orsi hanno paura dalla nascita: se ne vedono uno smettono di brucare e si portano al largo, e se si avvicina fuggono.
- **Lupi**: uno o due branchi, ognuno con la sua tana, che cacciano insieme e ululano al crepuscolo.
- **Orsi**: mangiano quasi tutto, saccheggiano gli alveari e scacciano chiunque da una carcassa. In inverno dormono, ed è allora che nascono i piccoli.
- **Corvi**: trovano le carcasse dall'alto prima degli altri.
- **Picchi rossi**: scavano il nido nei tronchi morti; i cavi abbandonati servono alle cinciallegre.
- **Rondini riparie e cicogne**: arrivano in primavera e in autunno partono per l'Africa. Non tutte tornano, ma chi torna è proprio chi era partito.
- **Lucertole e bisce**: vivono al ritmo del sole. La lucertola può lasciare la coda al predatore, la biscia si finge morta.
- **Scardole**: vanno in banco e brucano le alghe. Dove sono tante l'acqua resta limpida.
- **Trote**: tengono la corrente nei torrenti e saltano per prendere le effimere. In autunno risalgono dal lago per deporre nella ghiaia, e l'orso le aspetta.
- **Lucci**: immobili tra le canne, scattano su scardole, piccole trote e rane.
- **Libellule**: la ninfa caccia sul fondo per mesi, poi si arrampica, cambia pelle e vola. Maschio blu, femmina bronzo.
- **Effimere**: le larve raschiano alghe dai sassi, poi in certe mattine tiepide escono tutte insieme. Da adulte vivono circa un giorno e non mangiano.
- **Gerridi**: pattinano sull'acqua e in inverno si riparano tra le foglie della riva.
- **Pipistrelli**: dormono tutti insieme nelle grotte e di notte cacciano effimere, cavallette e moscerini. Si accoppiano in autunno, ma il solo piccolo dell’anno nasce dopo il letargo.
- **Camosci**: pascolano in branco tra pascoli alti e pareti. Inseguiti dai lupi salgono sulla roccia nuda, dove nessuno li raggiunge.
- **Marmotte**: vivono in colonia nei pascoli alpini. Il fischio di una sola fa sparire sotto terra anche chi non ha visto il pericolo. Dormono da metà autunno alla primavera.
- **Aquile**: poche coppie, con il nido sulle rocce. Volteggiano senza battere le ali e prendono marmotte, lepri, scoiattoli e piccoli camosci.
- **Gruccioni**: tornano dall’Africa in primavera e scavano cunicoli nella terra arida. Mangiano cavallette, api e perfino calabroni asiatici.
- **Vipere**: stanno tra i sassi della terra arida e dell’altopiano. Non depongono uova: i piccoli nascono già formati.
- **Scoiattoli**: vivono sugli alberi: salgono e scendono aggrappati alla corteccia, anche a testa in giù. In autunno nascondono ghiande e pigne. Quelle dimenticate diventano querce e abeti.
- **Cinghiali**: rivoltano la terra col grugno in cerca di ghiande, radici e larve, e nella terra smossa germogliano semi. I più audaci tengono testa ai lupi.
- **Pettirossi**: nidificano bassi, tra i cespugli. Seguono i cinghiali per prendere ciò che la terra smossa scopre.
- **Cuculi**: non fanno il nido. La femmina scambia un uovo di pettirosso o cinciallegra con il suo; il piccolo nasce prima e spinge fuori gli altri.
- **Cavallette**: saltano via quando qualcosa si avvicina e aprono ali azzurre. Al gelo muoiono tutte: restano le uova, sotto terra, fino a primavera.
- **Calabrone asiatico** (*Vespa velutina*): vive solo nei prati salvati in cui era già arrivato, e staziona davanti agli alveari.

Il maschio cerca e corteggia, la femmina sceglie: preferisce chi è in forze, grande e agile. I piccoli ereditano i geni di entrambi i genitori, tranne i fuchi, che hanno solo la madre. Il censimento mostra ogni stadio di vita, e nel diario «Chi mangia chi» conta le catture osservate.

I mammiferi portano avanti la gravidanza e allattano, gli uccelli covano e imbeccano. Quando il territorio è pieno i giovani partono; se una specie perde un sesso, prima o poi arriva qualcuno da oltre il bosco.

## Il territorio

La mappa misura 4680 per 3120 e nasce dal codice del prato: le proporzioni si somigliano, i dettagli e il lato delle montagne cambiano. Gli animali sono pochi per tanto spazio: si può camminare a lungo senza incontrare nessuno.

- **Quota**: le vette arrivano intorno ai 2400 metri. Salendo la temperatura scende fino a 15 gradi sotto quella di pianura, e ognuno risponde al clima del punto in cui si trova.
- **Montagne**: rocce e ghiaioni in cima, poi pascoli alpini, poi abeti. Sopra il limite degli alberi il bosco non sale. D’estate la neve resta solo in alto, d’inverno scende verso valle: mentre in basso piove, in quota nevica.
- **Foresta**: copre circa un quarto della mappa, con querce e betulle in basso e abeti in alto.
- **Terra arida**: poca acqua, suolo magro, giorni caldi e notti fredde. Ci crescono lavanda, papaveri e ginepri, attorno a una sola pozza.
- **Altopiano carsico**: erba magra tra lastre di calcare, doline fresche e umide, grotte dove si rifugiano orsi, lupi, volpi e colonie di pipistrelli.
- **Il passo**: chi ha zampe segue il pendio vero. In salita rallenta e perde fiato, una discesa dolce lo aiuta, una ripida lo fa frenare; dove è troppo ripido taglia di traverso, e sulle pareti scivola. Camosci e marmotte salgono agili dove lupi e cinghiali arrancano. Nessuno parte o si ferma di colpo, e in corsa si gira largo, chi è pesante più degli altri: la lepre svolta molto più stretta del lupo.
- **Fatica**: la neve rallenta tutti; con il gelo i vertebrati consumano di più. Chi vaga evita i posti ostili e cerca il clima a cui è adatto.

I prati salvati prima degli ampliamenti restano grandi com’erano, 1200 per 800, 2080 per 1386 o 3120 per 2080: la mappa grande è dei prati nuovi.

## Prede e predatori

- **La vista**: chi caccia e chi scappa vedono davvero. Dagli occhi di uno al corpo dell’altro si tira una linea sul terreno: la fermano dossi, tronchi, massi, cespugli ed erba alta, e l’accorciano il buio, la pioggia e la nebbia. Un lupo scorge un capriolo allo scoperto da centinaia di passi, una lepre da molto meno, e alle spalle non vede; da vicino gli bastano naso e orecchie. Mettendosi al suo posto si vede quello che vede lui.
- **L'occhio**: sul cartellino di ogni animale c'è un occhio. Mette la telecamera all'altezza dei suoi, con lo stesso campo, la stessa erba davanti al muso e la stessa nebbia, e dice chi sta vedendo in quel momento secondo il conto con cui decide se cacciare o fuggire. Ai mammiferi manca il rosso, e il prato appare come appare a loro. Quando beve, lo sguardo scende con la testa: si vedono il muso e i cerchi che fa nell'acqua, e si sente lappare.
- **La nebbia**: si alza prima dell’alba, soprattutto d’autunno e d’inverno, ristagna in basso e si scioglie col sole.
- **Cosa caccia un lupo**: tutto, secondo la fame e il branco. Il capriolo piace sempre, il cinghiale adulto si affronta in compagnia, l’orso solo in quattro o più e con la fame; lepri e marmotte riempiono un buco, un topo si mangia quando non c’è altro. Se vede una preda la insegue anche se non era uscito a caccia, a meno che sia sazio o abbia una carcassa da finire. Nel branco basta che la veda uno.
- **La lotta**: una preda grande non muore al primo contatto. Il branco la insegue, la circonda e la azzanna ai fianchi e alle cosce; lei si divincola, il cinghiale si gira e colpisce con le zanne, l’orso si alza e mena zampate, il capriolo scalcia. Ogni morso rallenta e toglie fiato. Un lupo solo spesso ci rinuncia, chi viene colpito arretra zoppicando, e a volte la preda si libera e scappa ferita. Se cede, cade prima sulle ginocchia e poi su un fianco.
- **Il pasto**: il branco resta sulla preda, ognuno dal suo lato, finché è sazio; poi si lecca il muso lì accanto. Quel che avanza lo finiscono volpi, corvi e insetti. Le prede piccole muoiono in un morso e si mangiano poco lontano: la volpe le tiene tra i denti, l’aquila e l’allocco sotto gli artigli, la cicogna nel becco.
- **La carne alla tana**: con i cuccioli da sfamare, lupi e volpi staccano un pezzo e lo portano in bocca fino a casa. Entrano dalla bocca della tana, che non dà mai le spalle a chi guarda. I piccoli escono, se lo contendono e poi restano a giocare davanti alla tana. L’aquila, la cicogna e il corvo restano sul nido a fare a pezzi la preda per i pulcini.
- **Le ferite**: si vedono sul pelo e fanno zoppicare. Chi ne ha si ferma a leccarsele, e in qualche giorno guarisce, se non sono troppo profonde. Una madre di cinghiale, camoscio o orso accorre se le prendono il piccolo.
- **Nascondersi**: chiome, cespugli, canne ed erba alta coprono chi ci sta dentro; in pianura e sulla neve si è visti da lontano. Chi non è ancora stato scoperto a volte resta immobile.
- **Fuggire**: si corre verso il folto, finché c’è fiato. Il lupo è lento ma instancabile, la volpe vince solo allo scatto. La maggior parte delle cacce fallisce.
- **L’agguato**: ci si avvicina di soppiatto solo dove la preda non può vedere, dietro un dosso, i tronchi, i cespugli, le canne o l’erba alta davvero. Il lupo e la volpe scelgono la strada più coperta e, dove il riparo finisce, scattano se sono a tiro. Allo scoperto un capriolo li vede arrivare e fugge quando sono ancora lontani.
- **La paura**: caprioli, camosci, cinghiali, lepri e volpi si tengono alla larga dai loro predatori anche quando quelli non cacciano. Ognuno poi evita soprattutto i posti dove è stato inseguito lui, finché se ne ricorda, e lì l’erba ricresce. Chi ha paura mangia meno e si guarda più intorno.
- **I sentieri**: chi cammina preferisce l’erba già calpestata, così nascono piste che nessuno ha progettato.

## Nidi, tane e covi

- **Costruirli costa**: chi scava sta davanti alla terra o al tronco per tutto il tempo che serve; chi intreccia va a cercare rami, stecchi, foglie, muschio, fieno e piume dove ci sono davvero, e li porta in bocca un carico per volta. La casa cresce a vista, stecco dopo stecco. La scheda dell'animale dice a che punto è e quanti viaggi mancano.
- **Il tempo stringe**: gli uccelli non depongono finché il nido non è finito, e il compagno aiuta. Un parto invece non aspetta: chi non ha finito la tana partorisce in quella che c'è, e i piccoli hanno più freddo.
- **Si rovinano**: vento, pioggia e piccoli le consumano, e vanno riparate. Quando nessuno le abita restano in piedi per un po': altri le trovano e le adattano, che costa meno di farne una nuova.
- **I predoni**: volpi, orsi, cinghiali, corvi, aquile, bisce, scoiattoli e altri cercano le case degli altri. Le tradiscono l'odore, il viavai e i pigolii. Alcune vanno scavate, la biscia sale avvolta al tronco, e una casa a metà cede prima.
- **La difesa**: i genitori vicini tornano e si buttano contro chi assale, e a volte lo mettono in fuga. Se il posto non è più sicuro alcune madri traslocano, un piccolo per volta, in bocca.
- **Da dentro**: con l'occhio si guarda fuori dalla galleria, dal foro del picchio, dall'orlo del nido; il pipistrello vede il mondo capovolto. Se arriva un predone, dalla tana gli si vedono le zampe.

## Frutti, semi e funghi

- **Cespugli**: fioriscono, vengono impollinati, portano bacche acerbe e poi mature. Chi le mangia porta i semi lontano, e un clic su un cespuglio dice chi l’ha seminato.
- **Annate di ghianda**: in certi autunni le querce ne fanno moltissime, e l’anno dopo topi e cinghiali aumentano.
- **Funghi**: alcuni smontano il legno morto, altri sono legati alle radici degli alberi. Con `R` si vedono i fili con cui un albero grande nutre i piccoli della sua specie.

## Malattie e parassiti

La scheda «Salute» del censimento conta casi, morti e guariti; un clic porta da un malato.

- **Rogna, tularemia, chitridio e vaiolo aviario** passano da un animale all’altro. Il ceppo cambia nel tempo: può diventare più aggressivo o più mite. Chi guarisce resta immune, e un gene aiuta a difendersi ma costa energia ogni giorno.
- **Zecche**: aspettano dove passano i grandi mammiferi.
- **Distoma lanceolato**: il verme che di sera fa salire la formica in cima a uno stelo, perché venga brucata.
- **Cotesia**: una vespina che depone le uova dentro i bruchi.
- **Varroa**: un acaro che indebolisce gli alveari.

## Vita sociale

Lupi con una coppia che guida il branco, lepri che si prendono a pugni, maschi che si sfidano, piccoli che giocano. Pettirossi e cinciallegre imparano il canto dal padre, e le femmine preferiscono il dialetto che conoscono. Il cartellino di ogni vertebrato ha «La sua vita», con quello che gli è successo.

- **Duelli**: chi perde riconosce il vincitore e la volta dopo gli cede il passo. Chi passa di lì si ferma a guardare, e impara chi è il più forte senza prendere un colpo.
- **Piccole abitudini**: quando nessuno li disturba si grattano dietro l’orecchio, si stirano, si leccano il pelo, si lavano il muso. Il cinghiale si rotola nel fango, l’orso si alza in piedi ad annusare, la cicogna si liscia le penne. Chi esce dall’acqua si scrolla.
- **La faccia del lupo**: ha una bocca vera, con labbra, canini, ferini e lingua. Ringhia arricciando il labbro a orecchie dritte, le schiaccia quando ha paura, ansima con la lingua fuori dopo una corsa, beve raccogliendo l’acqua a cucchiaio, sbadiglia, ulula in piedi o seduto. Le orecchie girano una per volta verso i rumori, e se non capisce piega la testa. Viaggia al trotto con la testa bassa e le zampe quasi in fila; in caccia si butta al galoppo.
- **La faccia del capriolo**: niente incisivi di sopra, come tutti i ruminanti: strappa il germoglio con quelli di sotto e poi macina di lato. Quando riposa rumina a testa alta. Si passa la lingua lunga sulle narici, e il maschio in amore alza il muso e arriccia il labbro. Le orecchie girano ognuna per conto suo; se qualcosa non lo convince allunga il collo, abbassa e rialza la testa di scatto, batte lo zoccolo e abbaia. Al passo tiene la testa bassa, in fuga va a balzi con il bianco della groppa aperto a ventaglio.
- **La faccia dell’orso**: labbra e naso mobili come una piccola proboscide, canini grossi e molari piatti, lingua lunga, orecchie tonde che girano una per volta. Quando è teso soffia e schiocca le mascelle, se lo attaccano ruggisce, raccoglie le bacche con le labbra. Cammina con la testa bassa che ciondola, le spalle che rollano, i piedi girati in dentro e le unghie in vista; non trotta mai, allunga il passo o galoppa.
- **La faccia della lepre**: il naso freme di continuo e si ferma solo quando si nasconde. Sotto il labbro diviso ha incisivi, molari e lingua, e mastica di lato. Le orecchie lunghe girano una per volta, in corsa vanno indietro, quando si schiaccia a terra si stendono sul dorso. Per lavarsi si lecca le zampe, se le passa sul muso e tira giù un orecchio; per vedere lontano si alza in piedi. Va a piccoli balzi, e quando scappa si inarca e si distende al galoppo.
- **Branchi**: due branchi di lupi che si incontrano si affrontano. I meno numerosi si ritirano e ricordano dove passa il confine.
- **Piccoli al seguito**: usciti dalla tana, i giovani di otto specie di mammiferi seguono la madre in fila e imparano da lei i posti buoni e quelli pericolosi.
- **Lutto**: chi perde un compagno lo veglia, e se non lo trova più va a cercarlo dove l’ha visto l’ultima volta.

## Cosa vogliono

Gli istinti hanno un ordine, come lo descrissero Lorenz e Tinbergen: prima salvarsi la pelle, poi la prole, poi il corpo, poi la compagnia, e per ultimo l'ozio. Chi ha scelto una cosa la porta avanti: una cicogna diretta al nido non si ferma a cercare rane a un metro dalle uova. Più la meta è vicina, meno si lascia distrarre; appena arrivata, resta almeno un po'. Solo chi è allo stremo lascia tutto e mangia.

- **Quanto tiene duro** è in parte ereditato, con il gene della tenacia, e in parte imparato: chi porta a termine una cova o sfama i piccoli la volta dopo insiste di più, chi li ha lasciati a metà un po' meno.
- **Quando fame e paura si equivalgono**, un mammifero che esce dal nascondiglio non fa né l'una né l'altra cosa: si gratta. Gli etologi la chiamano attività di sostituzione.
- **Si legge sul cartellino**: «Vuole» dice cosa sta cercando di fare, e se lo fa nonostante la fame; «Indole» dice se è tenace o incostante e se è un genitore esperto.

## Il cervello

Il lupo, la lepre, il capriolo, il camoscio e il cinghiale non hanno mosse scritte in anticipo: quando uno caccia o un altro teme qualcuno, ci pensano.

- **Percepiscono**: di un altro sanno solo ciò che dicono occhi, naso, orecchie o i compagni di branco. Quando non lo percepiscono più, resta loro un'idea di dove potrebbe essere, che invecchia e può sbagliare.
- **Immaginano**: provano in testa tante direzioni, ognuna con sforzi diversi, e per ognuna prevedono come va a finire, con il corpo che sanno di avere, il fiato che resta e quello che si aspettano dall'altro. Il lupo può strisciare, aggirare, risparmiare fiato, scattare, aspettare o lasciar perdere; la lepre continuare a brucare, restare immobile, allontanarsi, correre nel folto o scartare. Sono i nomi di ciò che hanno scelto, non ordini.
- **Aquila e allocco**: immaginano anche la quota. L'aquila sale gratis dove l'aria è calda, prevede la picchiata e sa che sbagliare costa la risalita, quanto pesa la preda da portare al nido e quanto copre il bosco. L'allocco sta su un ramo e ascolta: di chi fruscia ha solo un posto vago, e aspetta che il rumore si ripeta o cambia albero.
- **Cinciallegra, pettirosso, rondine, cuculo e gruccione**: pensano in fretta, perché sono tanti e hanno sempre fame. Sentono quanto rende il posto dove sono e lo lasciano quando un altro promette di più. La cincia si appende ai rametti e davanti a un ladro grida o tace; il pettirosso canta, scaccia chi è più debole o segue il cinghiale che scava; la rondine e il gruccione tagliano la strada alla preda, e il gruccione batte l’ape sul ramo prima di ingoiarla. La femmina di cuculo ricorda i nidi visti, aspetta che il padrone si allontani e, se si infila lo stesso, può essere cacciata.
- **Gli ungulati** corrono in testa sul terreno vero, ognuno col suo piede e col suo fiato. Da lì vengono scelte diverse: il capriolo cerca il folto, avvisa gli altri aprendo lo specchio bianco e se ha un piccolo nascosto prova a tirarsi dietro il lupo; il camoscio sa che sulla roccia chi lo insegue sale peggio di lui, e ci sale; il cinghiale pesa quanti sono, quanto fiato e quante ferite ha e se ha i piccoli vicini, e poi scappa, tiene testa o carica. Anche senza nemici scelgono quando smettere di brucare per guardarsi intorno.
- **Imparano**: quanto corrono davvero, quanto è difficile quella preda e da quanto lontano si accorge di loro.
- **Topo, riccio, scoiattolo e marmotta** pesano alternative loro. Il topo sente un’ala e può gelare invece di correre, e mangia alla scorta che ricorda o allo scoperto; il riccio sceglie fra filarsela e chiudersi a palla, poi annusa prima di riaprirsi; lo scoiattolo valuta quale tronco raggiungere in tempo, gira dalla parte opposta al nemico e seppellisce ghiande; la marmotta decide quanto allontanarsi dalla tana, quando drizzarsi e se fischiare, che avvisa i parenti ma la fa notare.
- **Il pipistrello** non vede gli insetti: li trova dagli echi dei suoi gridi. Ogni eco porta distanza e direzione con un errore; rami e fogliame ne coprono alcune. Da quelle sceglie quale inseguire e dove passerà.
- **Gerride, libellula e ninfa** hanno cervelli piccoli, diversi da quelli dei mammiferi: niente futuro provato passo per passo, una cosa sola in mente e per pochi secondi. Ci ripensano una o due volte al secondo e prendono ciò che vale di più lì per lì. Il gerride sente l’acqua con le zampe: distingue chi si dibatte, un rivale, un pesce sotto; pioggia e corrente coprono le onde, e può sbagliarsi. Impara quanto rende il suo pezzo d’acqua, e solo se rende lo difende. La libellula vede ciò che si muove e punta dove la preda sarà; coi muscoli freddi si scalda prima di volare. La ninfa sa fin dove arriva la sua maschera: resta immobile, si avvicina di un passo o scatta.
- **La volpe**: sente i topi sotto l'erba e la neve, si accosta, ascolta e balza dove crede che il topo sarà. Pesa ogni boccone con il rischio di lupi e aquile, e rinuncia presto.
- **L'orso**: sceglie col naso fra frutti, carogne, pesci e prede. Davanti a una carcassa contesa guarda quanti sono i lupi, quanta fame ha e quanto rischia; la madre si mette fra i piccoli e il pericolo, e prima del letargo la fame pesa di più.
- **Corvo, cicogna e picchio**: tre modi di cercare da mangiare con le ali. Il corvo decide se rubare un boccone sotto il naso dei lupi, aspettare che finiscano, seguirli dall’alto, razziare un nido o fidarsi di una voce; a ogni colpo riuscito o fallito cambia quanto si fida. La cicogna cammina finché vede muoversi qualcosa e, quando il posto non rende, plana verso un’altra riva; con i piccoli conta anche la strada di ritorno. Il picchio non sa cosa c’è nel legno: batte, ascolta, insiste o cambia tronco, e se un’aquila punta verso di lui gira dall’altra parte del fusto.
- **Rana, lucertola, biscia e vipera** sono a sangue freddo: il sole dà o toglie forza ai muscoli, e da quello dipende quanto si fidano di uno scatto. Fredde si scaldano, calde cacciano, e se scottano cercano l’ombra. La rana vede solo ciò che si muove e ogni tanto lancia la lingua a una foglia; chi le viene addosso piano la sorprende. La lucertola pesa la fessura più vicina, e se la prendono può lasciare la coda. La biscia segue l’odore, entra in acqua se è abbastanza calda e da vicino può soffiare o fingersi morta. La vipera aspetta, dosa il veleno, lascia andare la preda morsa e poi ne segue la scia. Ricordano poco: un posto che rende e l’ultima cosa vista.
- **Si vede**: «Cervello» sul cartellino mostra il cervello della specie con le parti che si accendono, cosa arriva da dentro, dai simili, dalle altre specie e dal luogo, e le strade immaginate. Le stesse strade compaiono sul prato, con un cerchio dove crede che sia l'altro: più è largo, meno ne è sicuro. Per gli insetti d’acqua disegna una fila di gangli, e accanto quanto vale ogni possibilità che hanno pesato. Gli altri animali mostrano gli stimoli, ma scelgono ancora d'istinto.

## La memoria

Ogni vertebrato ha i suoi ricordi: inseguimenti, pasti, scorte sepolte, duelli, compagni, perdite. Quanti ne tiene dipende dalla specie (due una biscia, sedici un corvo) e da un gene. Sbiadiscono col tempo, si rinforzano se vengono confermati e, quando non c’è più posto, il più debole cade.

- **Riaffiorano** quando l’animale ripassa dal posto o rivede l’individuo o la specie. Sopra la sua testa compare una scenetta: il luogo, la stagione e l’ora di allora, con i protagonisti. I ricordi vecchi sono sbiaditi, quelli insegnati hanno il bordo tratteggiato.
- **Servono a vivere**: chi conosce un predatore se ne accorge prima, chi ha fame torna dove ha mangiato bene, topi e scoiattoli d’inverno ritrovano le scorte sepolte in autunno. Quelle scordate a volte germogliano.
- **Si vedono**: seguendo un animale, sul prato appaiono i posti che ricorda e un filo verso compagni e rivali. Nel cartellino, «Ricordi» apre l’album: un clic su una scenetta porta al posto o all’individuo.

## L’acqua

- **Il torrente** nasce tra le nevi, passa dal laghetto alpino e si getta nel lago. La portata segue pioggia e disgelo: in piena copre le sponde e lascia limo fertile, nella siccità si riduce a un filo.
- **La giornata**: dura un minuto a velocità normale, e il sole sta su per due terzi del tempo. Lupi, volpi, lepri e cinghiali escono al crepuscolo.
- **Il nuoto**: quasi tutti i mammiferi nuotano. Caprioli, lupi e cinghiali tagliano per il lago quando il giro a piedi sarebbe lungo, e chi scappa o insegue ci si butta senza pensarci; topi, ricci e marmotte solo dove l’acqua è stretta. Col gelo nessuno ne ha voglia.
- **Il guado**: chi cammina attraversa i corsi d’acqua più lentamente. In piena passano solo caprioli, camosci, lupi e orsi, gli altri aspettano sulla sponda. Dove l’acqua è bassa si vedono le zampe sul fondo; chi finisce in un lago nuota, con la schiena fuori, verso la riva più vicina.
- **Il fiume sotterraneo**: un ramo del torrente sparisce in un inghiottitoio. L’acqua riempie la falda e riemerge più a valle, alla risorgiva, che scorre anche quando non piove.
- **Il lago temporaneo**: quando la falda è piena l’acqua risale sull’altopiano e il prato torna lago; quando cala si svuota e sul fondo rispuntano i fiori.
- **La sete**: mammiferi e uccelli vanno a bere, ognuno in un punto suo della riva, e lì prede e predatori si incontrano. Il caldo e la corsa la fanno crescere, erba e bacche la calmano. Le rondini bevono in volo; a topi e rettili basta l’acqua che c’è nel cibo. Con la neve non serve. La scheda di ogni animale dice quanta sete ha.
- **Le alghe** crescono con luce e tepore e tingono l’acqua di verde. Le tengono a bada scardole e larve, che a loro volta finiscono a lucci e trote: chi caccia in cima decide il colore del lago.
- Un clic su acqua, grotte e doline racconta che cosa sono e in che stato si trovano.

## Il paesaggio

- **Alberi**: nascono dalle ghiande che topi e scoiattoli dimenticano e dai semi portati dal vento, crescono, invecchiano, muoiono in piedi e cadono, a volte per una tempesta. Il tronco a terra marcisce e nella radura torna la luce. Chi abitava nell'albero perde il nido.
- **Stagni**: si abbassano con la siccità e scoprono il fango, si riempiono con la pioggia.
- **Carcasse**: un animale grande che muore sfama lupi, orsi, volpi, corvi e formiche; poi restano le ossa, e la terra intorno diventa più fertile.

Un clic su un albero o su una carcassa dice che cos'è e chi ci abita.

## I parenti

In un prato isolato, prima o poi sono tutti cugini. I vertebrati evitano di solito i parenti stretti, ma se non c'è altro partner si accoppiano lo stesso: i figli vivono meno e una parte muore alla nascita. Quando una specie è troppo imparentata, ogni tanto un vagabondo arriva da lontano e porta geni nuovi.

## L'evoluzione

Ogni animale ha dieci geni: colore, taglia, velocità, sensi, resistenza al freddo, alla sete e alle malattie, audacia, memoria, tenacia. Un undicesimo gene non fa nulla e serve da confronto: cambia solo per caso. Nessuno è gratis: corpi grandi, veloci, attenti o ben protetti consumano di più, l’audacia si paga quando il predatore è più svelto, la tenacia quando si resta sul nido a pancia vuota, e chi è fatto per il gelo soffre prima il caldo. Sui monti e nella terra arida vince chi in pianura sarebbe svantaggiato. Chi è adatto al freddo è più scuro, chi è adatto alla sete ha il colore della sabbia.

Il quaderno (`E`) mostra come cambiano negli anni, dice se in quella specie ricordare di più ha portato più figli di un gene che non fa nulla (spesso, dopo pochi anni, non si distingue ancora dal caso) e, per le farfalle, mette i colori delle ali accanto a quelli dei fiori aperti. La pagina «Famiglia» disegna nonni, genitori e figli di un animale; ci si arriva anche dal suo cartellino.

### Varietà e specie nuove

Chi si accoppia preferisce chi gli somiglia, e i figli di genitori troppo diversi a volte non nascono. Così una popolazione può staccarsi dalle altre. La pagina «Specie» mostra i geni di ogni animale, dove vive e le forme nate finora.

- **Varietà**: chi vive sui monti o nella terra arida è diventato stabilmente diverso da chi vive in pianura.
- **Specie**: la varietà non si accoppia quasi più con le altre, e gli animali a metà strada sono spariti. Prende un nome scientifico suo.
- **Fine**: una varietà piccola può estinguersi, o rimescolarsi con le altre.

Le forme sono osservate, non decise: il programma misura le popolazioni e non spinge nessuno a separarsi. Sulla mappa più piccola della versione precedente, in dodici mondi di sette anni, sono nate 33 varietà, almeno una per mondo, e circa metà c’era ancora alla fine. Solo tre sono diventate specie, e una si è poi rimescolata: può succedere, ma non bisogna aspettarselo. Sono popolazioni piccole, quindi il caso conta molto. Gli animali che vivono o nascono in acqua non formano varietà.

La selezione qui è vera ma lenta. Misurata negli stessi dodici mondi, la velocità delle farfalle cresce in media di circa il 9%, e in undici su dodici le farfalle prese dalle cinciallegre stonavano con i fiori più di quelle in vita. In un prato solo, un tratto che si sposta di poco può essere un caso. Gli antenati morti da più di otto anni vengono dimenticati.

## L'inverno

Nessuno sparisce: ognuno ha il suo rifugio, e con `R` lo vedi.

- Le api si stringono in glomere attorno alla regina e tremano per scaldarla.
- Le formiche si fermano nelle camere profonde.
- Le coccinelle si ingrassano di afidi e polline, poi volano da tutto il prato verso pochi alberi, gli stessi ogni anno, e svernano a grappoli sulla corteccia.
- Le farfalle adulte restano immobili sui tronchi, tra l'edera; le crisalidi aspettano sugli steli, i bruchi sotto le foglie secche.
- I ragni stanno sotto la corteccia, le loro uova nel bozzolo.
- Le rane riposano sul fondo dello stagno, i ricci e gli orsi vanno in letargo, lucertole e bisce scendono sotto terra.
- I pesci stanno sul fondo, dove l'acqua non gela; le ninfe aspettano nel fango, i gerridi tra le foglie secche.
- I pipistrelli dormono appesi nelle grotte, le marmotte in fondo alla tana, le vipere tra i sassi. Delle cavallette restano solo le uova.
- Rondini, cicogne e gruccioni sono in Africa.
- Gli altri vertebrati restano attivi. Chi cammina lascia le orme sulla neve.

Il gelo si porta via una parte degli insetti; i calabroni muoiono tutti.

Il modello è verosimile, non scientifico: durate, numeri e dimensioni sono scelti perché le relazioni si vedano in pochi minuti.

## Struttura

- `src/sim/`: l'ecosistema, senza grafica e deterministico
- `src/sim/terra.ts`: rilievo, clima e ambienti, ricavati dal codice del prato
- `src/sim/rilievo.ts`: le quote esatte del terreno, le stesse per chi ci cammina e per chi lo dipinge
- `src/sim/passo.ts`: la fisica di chi cammina: slancio, curve, salite, scivolate
- `src/sim/clima.ts`: il clima dei luoghi veri; i dati sono in `clima-dati.ts`, generato da `scripts/clima.mjs`
- `src/sim/acqua.ts`: torrenti, lago, falda, doline e grotte
- `src/sim/pesci.ts`: alghe, pesci e insetti acquatici
- `src/sim/cavallette.ts`: la vita delle cavallette
- `src/sim/paura.ts`: paura, nascondigli, erba e sentieri
- `src/sim/istinto.ts`: cosa vuole ogni animale, quanto ci tiene e cosa gli insegna la vita
- `src/sim/mente.ts`: i ricordi di ogni animale, come nascono, sbiadiscono, riaffiorano e si insegnano
- `src/sim/cervello.ts`, `stimoli.ts`: come lupo e lepre percepiscono, immaginano e scelgono, e cosa arriva al cervello di ognuno
- `src/sim/cervelli/`: i cervelli degli altri. `insetti-acqua.ts` è di gerride, libellula e ninfa; `volpe-orso.ts` dice cosa mangiare e quando rischiare; `corvo-cicogna-picchio.ts` è dei tre uccelli che cercano; `uccelletti.ts` è di cinciallegra, pettirosso, rondine, cuculo e gruccione; `rapaci.ts` è di aquila e allocco, con il volo immaginato in quota; `ungulati.ts` è di capriolo, camoscio e cinghiale; `piccoli.ts` è di topo, riccio, scoiattolo e marmotta, `pipistrello.ts` del ferro di cavallo e dei suoi echi; `sangue-freddo.ts` è di rana, lucertola, biscia e vipera
- `scripts/acque.ts`, `volpe-orso.ts`, `rapaci.ts`, `ungulati.ts`, `uccelletti.ts`, `piccoli.ts`, `rettili.ts`: contano prede, fughe e morti di ogni gruppo
- `src/sim/frutti.ts`: cespugli, bacche, ghiande, funghi e semi portati dagli animali
- `src/sim/salute.ts`: malattie, parassiti e immunità
- `src/sim/geni.ts`: cosa fanno i geni al corpo, quanto costano e chi si sceglie
- `src/sim/forme.ts`: varietà e specie nuove, riconosciute osservando le popolazioni
- `src/sim/ostacoli.ts`: quanto spazio occupano i corpi, come si gira attorno ai tronchi e agli altri
- `src/sim/operaio.ts`, `ponte.ts`, `specchio.ts`: il prato vive in un thread a parte, su un altro core; a chi disegna arriva una copia aggiornata a ogni tratto, così un passo lento non ferma l'immagine
- `src/sim/lotta.ts`: morsi, ferite, difese e cedimento delle prede grandi
- `src/sim/volo.ts`: come l’aquila sale in cerchio nelle correnti calde
- `src/paesaggio/calpestio.ts`: l’erba che si piega al passaggio degli animali
- `src/render/zolle.ts`: terra, fili d’erba, gocce e ciuffi che gli animali sollevano
- `src/render/carcasse.ts`: carcasse e scheletri
- `src/paesaggio/`: il paesaggio dipinto in tre dimensioni, con Three.js: terreno e acqua (`terreno.ts`), alberi, erba, luce, ore e meteo (`luce.ts`), le pennellate su tutta la scena (`pittura.ts`); `misura.ts` è la prova di `npm run misura`
- `src/render/`: WebGL 2, shader e figure disegnate a codice, posate sul paesaggio
- `src/render/specie3d.ts`, `pelle3d.ts`, `moto3d.ts`, `pelliccia.ts`: i mammiferi in tre dimensioni, dalle misure dello scheletro al pelo; le pelli si costruiscono all’avvio in un thread a parte (`fucina.ts`)
- `src/render/muso.ts`, `smorfie.ts`: la testa del lupo con bocca, denti, lingua e occhi, e le espressioni che la muovono
- `src/render/lepre.ts`: la testa della lepre, le sue espressioni, le pose e il lavaggio
- `src/render/capriolo.ts`: la testa del capriolo, le sue espressioni e le sue pose
- `src/render/orso.ts`: la testa dell’orso, le sue espressioni e le unghie
- `src/render/forme3d.ts`, `vivi3d.ts`, `gesti.ts`: uccelli, rettili, rane, pesci e insetti in tre dimensioni, con penne, squame e ali trasparenti, e le loro pose; le uova e chi è troppo lontano restano figure piatte
- `modelli/uccelli.py`, `moto_uccelli.py`, `aquila.py`, `allocco.py`: gli uccelli in Blender, non ancora nel gioco: ali con ossa e penne vere, e il volo calcolato da aria e peso
- `modelli/corvo.py`, `cicogna.py`, `picchio.py`, con `uccelli_grandi.py` e `moto_corvo_cicogna_picchio.py`: altri tre uccelli, anche loro non ancora nel gioco: passo, colpo di becco, planata, tambureggiamento e volo a onde. `confronto_corvo_cicogna_picchio.py` li mette accanto alle foto e ne misura la sagoma; fonti in `modelli/giri/FONTI-corvo-cicogna-picchio.md`
- `modelli/uccelletti.py`, `piumaggio.py`, `moto_uccelletti.py`, `cinciallegra.py`, `pettirosso.py`, `rondine.py`, `cuculo.py`, `gruccione.py`: gli uccelli piccoli in Blender, non ancora nel gioco; `piumaggio.py` disegna barbe e orli delle penne; `confronto_uccelletti.py` li mette accanto alle foto, `misura_uccelletti.py` ne misura la sagoma, `foto-uccelletti.md` dice di chi sono le foto
- `modelli/piccoli.py`, `moto_piccoli.py`, `topo.py`, `riccio.py`, `scoiattolo.py`, `marmotta.py`, `pipistrello.py`: i piccoli mammiferi in Blender, non ancora nel gioco; `misura_piccoli.py` confronta le sagome con le foto. Foto e licenze in `giri/FONTI-piccoli.md`
- `modelli/rettili.py`, `rana.py`, `lucertola.py`, `biscia.py`, `vipera.py`, `moto_rettili.py`, `misura_rettili.py`: rana e rettili in Blender, non ancora nel gioco: squame una per una, corpi che seguono la propria traccia, proporzioni confrontate con le foto (`fonti-rettili.md`)
- `src/sim/casa.ts`, `razzia.ts`: costruire, riparare, ereditare e traslocare una casa; chi la saccheggia e chi la difende
- `src/sim/cronaca.ts`: chi racconta: protagonisti, crisi, rivali, cause e conseguenze, bilanci degli anni
- `src/render/operatore.ts`, `ritratti.ts`: chi muove la telecamera attorno a chi si segue, e i ritratti dipinti dai corpi veri
- `src/ui/cronache.ts`, `album.ts`, `voce.ts`, `invito.ts`: il libro del prato, ciò che si è visto, le frasi in basso e il benvenuto
- `src/sim/memoria.ts`: lo stato completo di un mondo, casualità compresa; se una modifica rende illeggibili i vecchi salvataggi va aumentato `SAVE`
- `src/ui/`: interfaccia, suoni e archivio; `ricordi.ts` disegna le scenette, `cervello.ts` il cervello e le strade immaginate, `cervello-insetti.ts` i gangli, `cervello-freddo.ts` le parole di rana e rettili
- `tests/`: dodici mondi simulati per quattro anni e tre con un clima vero, più territorio, la caccia grossa e i suoi pasti, le piccole abitudini, acqua, pesci, specie dei monti e delle grotte, ereditarietà, cicli vitali, vertebrati, inverno, migrazioni, paesaggio, consanguineità, evoluzione, adattamento, memoria degli animali, istinti e propositi, nidi, tane e predoni, ostacoli e corpi in tre dimensioni, salvataggio (`npm test`)
- `scripts/lunga.mjs`: dodici anni su tre mondi, per i declini lenti che quattro anni non mostrano (`npm run prova:lunga`, una decina di minuti)
- `scripts/bilancio.ts`: andamento delle popolazioni da terminale (`npm run bilancio -- 5 alfa beta`)
- `scripts/memoria.ts`: quanto rende il gene della memoria rispetto a quello neutro (`npm run memoria -- 3 4`: anni e numero di prati)
- `legacy/`: la prima versione in Python e pygame, del 2025
