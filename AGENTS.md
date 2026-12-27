# Fantamorto: istruzioni per l'assistente AI

Web app per giocare al fantamorto in leghe private tra amici. Ogni giocatore sceglie una squadra di personaggi famosi; quando uno muore, chi l'ha in squadra prende punti. Si usa soprattutto dal telefono, in italiano.

## Prima di scrivere codice

1. Leggi la richiesta e le user stories che cita.
2. Leggi i documenti che servono:
   - Product requirement, con i wireframe: https://claude.ai/artifact/SDYGYNmkBYa6pY9rwLtGDM
   - User stories: https://claude.ai/artifact/RhNJb5CxzoX938pZ8dqFEf
   - Specifiche tecniche: https://claude.ai/artifact/Pi4yKE3WmpwKT9okXEnrwK
   - Design system: https://claude.ai/artifact/Hu6TawZbKNZF5iibC8EYf8
3. Per Next.js usa la documentazione della versione installata, in `node_modules/next/dist/docs/`. Per Supabase usa quella ufficiale online. Non andare a memoria.
4. Se un documento non si apre, dillo. Non ricostruirne il contenuto.
5. Se due documenti si contraddicono, o manca una regola di gioco, chiedi. Non inventare regole.

Realizza solo ciò che la richiesta comprende. Fuori dalla prima versione: campionato pubblico, denaro e premi, punti per malattie o arresti, mercato in corso di stagione, votazioni, chat, notifiche push, app negli store.

## Stack

- Next.js 16 (almeno 16.5.2) con App Router, React, TypeScript in modalità `strict`, npm.
- Supabase: Auth, Postgres con RLS, Cron. Librerie `@supabase/supabase-js` e `@supabase/ssr`.
- Stile: CSS Modules e variabili CSS ricavate da `tokens.json` del design system. Nessuna libreria di componenti.
- Test: Vitest per il codice, pgTAP per il database, Playwright per i percorsi completi.
- Email: Brevo via SMTP. Personaggi e decessi: Wikidata.
- Pubblicazione: Vercel, piano Hobby. L'app deve poter passare su una VPS: niente servizi esclusivi di Vercel e la build Docker deve sempre riuscire.

Prima di aggiungere una dipendenza spiega perché serve e chiedi.

## Dove sta il codice

    src/app/              pagine, layout e azioni sul server
    src/components/       componenti del design system
    src/features/         logica per area: leghe, squadre, decessi, classifica, avvisi
    src/lib/supabase/     client per browser, server e lavori a orario
    src/lib/wikidata/     unico punto che parla con Wikidata
    src/messages/it.ts    tutti i testi dell'interfaccia
    supabase/migrations/  schema, permessi e funzioni
    supabase/tests/       test pgTAP
    e2e/                  test Playwright

Nomi di file, variabili, tabelle e funzioni in inglese. Testi dell'interfaccia, commit e pull request in italiano.

## Regole del gioco

### Fasi

`preparazione` → `iscrizioni` → `in corso` → `conclusa`. Non si torna indietro.

- Prima dell'avvio ognuno vede solo la propria squadra. L'amministratore vede quanti nomi ha scelto ciascuno, mai quali.
- All'avvio le squadre si bloccano e diventano visibili a tutta la lega.
- Una squadra incompleta gioca con i nomi che ha.
- Un nome morto prima dell'avvio esce dalla squadra e va sostituito.

### Regolamento della lega

| Regola | Valori | Proposta iniziale |
| --- | --- | --- |
| Nomi per squadra | da 3 a 20 | 10 |
| Punteggio | 100 meno l'età, oppure punti fissi | 100 meno l'età |
| Capitano | nessuno, oppure vale doppio | vale doppio |
| Nomi ripetuti tra squadre | ammessi o vietati | ammessi |
| Date | libere | 12 mesi dall'avvio |
| Bonus del gruppo | fino a 10, con nome e punti | nessuno |

- Se i nomi ripetuti sono vietati, il nome va a chi lo sceglie per primo. Gli altri leggono solo «non disponibile», senza sapere chi l'ha preso.
- Dopo l'avvio l'amministratore può cambiare tutto tranne il numero di nomi e la regola sui nomi ripetuti. Prima di salvare vede l'anteprima della classifica e scrive un motivo. Tutta la lega riceve regola vecchia, regola nuova e motivo.

### Punti

    base  = max(1, 100 - anni compiuti alla data del decesso), oppure i punti fissi
    punti = base × (2 se capitano, altrimenti 1) + bonus assegnati

- I bonus non raddoppiano. Li assegna a mano l'amministratore, alla conferma o anche dopo.
- Contano solo i decessi confermati, con data compresa tra avvio e fine della lega.
- Una notizia arrivata dopo la fine conta se è confermata entro 7 giorni dalla chiusura.
- A parità di punti vince chi ha più decessi indovinati, poi chi ha il punteggio singolo più alto.
- I punti non si salvano mai: li calcola un'unica funzione del database, usata sia dalla classifica sia dall'anteprima.
- Età e scadenze si calcolano sul calendario di `Europe/Rome`.

### Personaggi e decessi

- Si scelgono solo persone viventi, maggiorenni e con giorno di nascita completo su Wikidata. Nessuno si aggiunge a mano.
- Un controllo al giorno legge i nomi in gioco. Se trova una data di decesso, crea una proposta in ogni lega coinvolta e avvisa l'amministratore.
- L'amministratore conferma o respinge. Può anche segnalare un decesso che manca, con data e link a una fonte, o annullare una conferma.
- Dopo 7 giorni senza risposta si rilegge Wikidata: data ancora presente e completa, conferma automatica; data sparita, proposta chiusa; giorno mancante, decide l'amministratore.
- Ogni conferma, annullamento o cambio di regola resta in `league_log`, con autore e motivo.
- L'amministratore che lascia deve prima passare il ruolo a un altro giocatore.

## Database e sicurezza

Queste regole non hanno eccezioni.

- Lo schema cambia solo con una nuova migrazione. Non modificare una migrazione già applicata e non cambiare nulla dal pannello.
- RLS attiva su ogni tabella, nella stessa migrazione che la crea. Togli i permessi predefiniti ad `anon` e `authenticated` e concedi solo quelli necessari.
- Una policy per operazione, con `to` esplicito e `(select auth.uid())`. Indici sulle colonne usate dalle policy.
- Viste con `security_invoker = true`.
- Avvio, scelta dei nomi, conferme e cambi di regole passano da funzioni del database, in un'unica transazione.
- Le funzioni `security definer` stanno in uno schema non esposto, con `search_path = ''`. Controllano da sole chi le chiama e in quale fase è la lega.
- Sul server l'identità si verifica con `supabase.auth.getClaims()`, mai con `getSession()`. `proxy.ts` rinnova la sessione e basta: non è un controllo di accesso.
- Ogni azione sul server verifica identità e dati ricevuti, anche se la pagina lo ha già fatto.
- La chiave segreta di Supabase serve solo ai lavori a orario e non arriva mai al browser. Nessuna variabile segreta inizia con `NEXT_PUBLIC_`.
- Segreti mai nel codice, nei log o nei commit. `.env.example` elenca solo i nomi.
- L'indirizzo chiamato da Supabase Cron richiede un segreto. I lavori si possono ripetere senza creare doppioni.
- Un avviso si scrive prima in `notifications` e poi parte. Un avviso già inviato non riparte.
- Il link d'invito mostra solo nome della lega, chi invita e regole in breve. Il codice è casuale e si può disattivare.
- Raccogli solo i dati necessari: nome visibile, email, preferenza sugli avvisi. Niente dati personali nei log.

## Wikidata

- Si chiama solo dal server, tramite `src/lib/wikidata/`.
- Ricerca da almeno tre lettere, in italiano e poi in inglese. Campi: P31 persona, P569 nascita, P570 decesso, P106 professione.
- Massimo 50 entità per richiesta. Rispetta `Retry-After` e riprova più tardi.
- Lo `User-Agent` identifica l'app, senza dati personali.
- Controlla sempre la precisione delle date: un anno senza giorno non è una data completa.
- Nei test usa risposte registrate, mai la rete.
- In fondo alle pagine: «Dati di Wikidata».

## Interfaccia

- Parti dai wireframe per contenuti e ordine, dal design system per l'aspetto. Usa i suoi nomi (`viola`, `passo-4`, `titolo`) e nessun valore scritto a mano.
- Progetta da 360px. Bottoni e campi alti almeno 48px. Temi Giorno e Notte.
- Accessibilità WCAG 2.1 AA: tastiera, fuoco visibile, etichette, contrasto. Il colore non è mai l'unico segnale.
- Ogni schermata prevede attesa, stato vuoto ed errore.
- Illustrazioni provvisorie e marchio assente: tienili in un punto solo, facile da sostituire. Finché il marchio manca, scrivi il nome in Grenze Gotisch.

### Come parla l'app

- Dai del tu, con frasi brevi. Un bottone è un verbo: «Entra nella lega».
- L'ironia è sulla morte e sul gioco, mai sulla persona. L'annuncio di un decesso è sobrio: nome, data, età, fonte.
- Niente foto o battute su chi è morto. Niente emoji né punti esclamativi.
- Un errore dice cosa è successo e cosa fare.
- In esempi, test e dati di prova usa i personaggi dei Promessi sposi, mai persone vive.

## Comandi

    npm run dev         avvia l'app
    npm run lint        controlla lo stile del codice
    npm run typecheck   controlla i tipi
    npm test            Vitest
    npm run test:db     pgTAP su Supabase locale
    npm run test:e2e    Playwright
    npm run build       build di produzione

Se un comando non esiste ancora, crealo con questo nome.

## Come lavorare

- Un ramo e una pull request per user story, o per poche storie legate tra loro. Mai commit diretti su `main`.
- Prima di una modifica grande, scrivi un piano di poche righe.
- Scrivi il test insieme al codice. Per punti e permessi scrivilo prima.
- Non disattivare, saltare o indebolire un test per farlo passare.
- Nella pull request scrivi: storie coperte, cosa provare a mano, cosa resta fuori.
- Se cambia una regola o una scelta tecnica, segnala quale documento va aggiornato.

### È finito quando

- La colonna «È fatta quando» di ogni storia è vera, provata nell'app.
- `lint`, `typecheck`, `build` e tutti i test passano.
- Ogni tabella nuova ha test con giocatore, amministratore ed estraneo.
- Le schermate nuove sono state guardate a 360px, in tema Giorno e Notte.
- Se qualcosa non è stato provato, è scritto.

### Chiedi prima di

- unire su `main` o pubblicare;
- applicare migrazioni o toccare dati nel progetto Supabase vero;
- cancellare dati, tabelle o rami di altri;
- inviare email a persone reali;
- aggiungere dipendenze, servizi o costi;
- cambiare una regola del gioco, un permesso o queste istruzioni.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
