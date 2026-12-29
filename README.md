# Il Grugno: ladro di Capodanno

![Tre telefoni vicini mostrano un’unica scena](anteprima.jpg)

**Si gioca qui: <https://digitarti.github.io/il-grugno/>**

Giochi da tavola per la notte di San Silvestro. Ognuno entra dal proprio telefono, li appoggiate vicini e diventano **un solo schermo**: palla, slitte e fuochi d'artificio passano da un telefono all'altro.

Web app statica: nessun server da gestire, nessuna dipendenza, nessuna compilazione.

## Pubblicarla

Questa repo è già online con GitHub Pages: ogni push su `main` aggiorna il gioco in un minuto o due. Dopo un aggiornamento, ricaricate la pagina su tutti i telefoni. Per farne una copia tua:

1. Metti questi file in una repo pubblica su GitHub.
2. *Settings → Pages → Deploy from a branch → main / (root)*.
3. L'indirizzo sarà `https://TUONOME.github.io/NOMEREPO/`. Serve https: aprire i file dal computer non basta.
4. In `index.html` cambia l'indirizzo nelle righe `og:url` e `og:image`: servono all'anteprima che appare quando condividi il link (l'immagine è `anteprima.jpg`).

## La serata, passo per passo

1. **Tutti sulla stessa rete Wi-Fi** (o sull'hotspot di qualcuno). Funziona anche su reti diverse, ma con più ritardo.
2. Tu apri la pagina e scegli **Apparecchia un nuovo tavolo**: il tuo telefono è il master. Tienilo in carica e con la pagina aperta.
3. Gli altri inquadrano il QR. Da fare subito su ogni telefono: **bloccare la rotazione**, alzare il volume, schermo intero (su iPhone: *Condividi → Aggiungi alla schermata Home*, poi si entra col codice di 4 lettere).
4. **Ci siamo tutti: unite i telefoni.** Sugli schermi non si striscia e non si tocca niente, a parte i pulsanti: da tre telefoni in su bastano **due foto**, e il gioco vi guida in quattro passi. Va bene qualsiasi disposizione: in fila, su due file di fronte, a croce con i telefoni ai lati girati di traverso.
   - **Passo 1, telefoni sul tavolo.** Tutti appoggiano il telefono vicino agli altri, a faccia in su. Il master resta sul tavolo; un ospite tiene in mano il suo e tocca **Faccio io la prima foto**.
   - **Passo 2, la prima foto.** Gli altri schermi mostrano ciascuno un disegno diverso; chi fotografa li inquadra dall'alto, tutti interi e senza riflessi. Il gioco ricava posizione, verso, distanza e grandezza vera di ogni telefono. Se un disegno non si legge il gioco dice di chi è e fa vedere in verde quelli riconosciuti: si rifà la foto.
   - **Passo 3, la seconda foto.** Chi ha fatto la prima appoggia il suo telefono sul tavolo. Un altro ospite (non il master) guarda bene dov'è il suo, lo prende, tocca **Faccio io la seconda foto** e fotografa: così si vede anche il telefono del primo.
   - **Passo 4.** Chi ha fatto la seconda foto rimette il telefono dov'era: le righe sullo sfondo e le frecce devono continuare da uno schermo all'altro.
   - **In due** le foto non servono: sul master si sceglie **Affiancati** o **Di fronte**, e si accostano i telefoni finché le righe continuano da uno schermo all'altro.
   - Perché niente dita: il dito che entra da un bordo è un gesto di sistema (notifiche, home, indietro) e su molti telefoni al gioco non arriva.
   - Arriva qualcuno dopo, o un telefono è stato spostato? Si rifanno le foto (**Rifacciamo le foto** su qualunque telefono ospite).
   - Le foto proprio non riescono? Chi fotografa tocca **Lascia stare le foto** e il master usa **Sistema a mano**: trascini i rettangoli come sono sul tavolo.
   - Su ogni passaggio compare una freccia col nome del telefono vicino. In due, se il telefono dell'ospite è capovolto basta **È al contrario**.
5. Quando le frecce sono giuste e la palla di prova passa bene ovunque: **Tutto a posto**. Ognuno propone un gioco, si vota (non il proprio), in pareggio decide il Grugno.

Il 31 dicembre, un minuto prima di mezzanotte, qualunque partita si ferma e parte il conto alla rovescia su tutto il tavolo. Ogni telefono ha la sua sfera di luce; chi non è unito agli altri brinda dal suo schermo (durante il conto non si aggiungono telefoni: si uniscono prima, con le foto). Negli ultimi 10 le sfere si fondono e allo zero parte il filmato di auguri, uno solo diviso tra tutti gli schermi: l’anno coi fuochi, la slitta che attraversa tutti i telefoni trainata dai giocatori, gli auguri col nome di ciascuno. Poi ricomincia, finché il master non passa alla classifica. Si prova dal menu ☰ e si può disattivare.

## I giochi

| Gioco | Categoria | In breve |
|---|---|---|
| Pacco Bomba | Azione | Lancia via il regalo prima che scoppi da te |
| Difendi l'Albero | Arcade | Pong con uno scudo che gira |
| Neve sul Grugno | Sparatutto | Palle di neve, anche di sponda |
| Ladri sui Tetti | Piattaforme | Si salta da un telefono all'altro |
| Serpentoni di Luci | Riflessi | Snake su tutto il tavolo |
| Acchiappa il Grugno | Prontezza | Colpiscilo quando passa da te |
| Profezia della Palla | Logica | Conta i rimbalzi, indovina dove si ferma |
| Lucine Impazzite | Memoria | Ripeti la sequenza vista sul tavolo |
| Quiz in Slitta | Trivia | Chi sa, corre |
| Curling di Mezzanotte | Precisione | Tirate tutti insieme |

Punti serata per posizione: 10, 7, 5, 4, 3, 2, poi 1. Da 1 a 10 telefoni, meglio da 3 in su.

## Punteggi su GitHub

Dal master: menu ☰ → **Punteggi su GitHub**.

1. Crea una repo per i punteggi, meglio **privata e separata** da quella del gioco.
2. Crea un token: *GitHub → Settings → Developer settings → Fine-grained tokens*, accesso **solo a quella repo**, permesso **Contents: Read and write**, scadenza di pochi giorni.
3. Inseriscilo sul tuo telefono. Ogni serata diventa `punteggi/DATA-CODICE.json` e `.md`, aggiornati dopo ogni partita.

Il token non viene mai mandato agli altri telefoni. Se scegli di ricordarlo resta nella memoria del browser: a festa finita usa *Dimentica il token* e revocalo.

## Come funziona

- La foto della calibrazione viene letta dal telefono che la scatta e non lascia quel telefono: al master arrivano solo gli angoli dei simboli.
- I telefoni si trovano tramite due broker MQTT pubblici (EMQX e HiveMQ), poi parlano direttamente con il master via WebRTC. Se il collegamento diretto non riesce, i broker fanno da ponte. Ci passano nomi, codice e dati di gioco: **usate soprannomi**.
- Il master tiene turni, voti e fa da arbitro per la fisica, così tutti vedono la stessa palla. Disegno, suoni ed effetti li fa ogni telefono per conto suo, con gli orologi sincronizzati.
- I muri a strisce sono il contorno dei soli telefoni calibrati e presenti: dove ne affianchi uno il muro si apre, dove lo togli si richiude. Se sposti un telefono, va riunito (menu ☰ → *Sistema i telefoni*, poi **L'ho spostato** su quel telefono): il browser non può accorgersi dello spostamento.
- Se un telefono si ricarica rientra da solo. Se si ricarica il master: **Riprendi il tuo tavolo**.

## Personalizzare e provare

- Domande e battute: `js/testi.js` (nelle domande la prima risposta è quella giusta).
- Simulatore con più telefoni finti: `python -m http.server 8123`, poi `http://localhost:8123/simulatore.html?n=4`. **Sposta i telefoni** li fa trascinare e girare a piacere (la disposizione resta salvata nel browser); **Calibra con due foto** crea due foto finte e storte del tavolo, da due telefoni diversi, e le usa; il riquadro **Vero e rilevato** confronta la posizione reale con quella calcolata. Il gioco considera i telefoni dritti e quasi a contatto: se sono storti o staccati, uno scarto è normale.
- Test: `node test/giochi.test.mjs`, `node test/muri.test.mjs`, `node test/legami.test.mjs`, `node test/stanza.test.mjs`, `node test/github.test.mjs`, `node test/foto.test.mjs`.
