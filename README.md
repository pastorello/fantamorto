# Fantamorto

Web app per giocare al fantamorto in leghe private tra amici. Next.js, React e Supabase.

Stato: tappa 6 di 6, la chiusura. Una lega si gioca per intero, dalla creazione al podio, e si ripete con lo stesso gruppo. Manca la copia settimanale del database, da decidere dove tenerla.

## Avviarla sul proprio computer

Servono Node.js 22 o successivo e Docker acceso.

```bash
npm ci
npx supabase start
cp .env.example .env.local   # poi compilalo come spiegato qui sotto
npm run dev
```

In `.env.local` metti i due valori di Supabase mostrati da `npx supabase status`, `EMAIL_SIGN_IN=1`, `APP_URL=http://localhost:3000` e come `APP_SECRET` il segreto finto di `supabase/seed.sql`.

L'app risponde su http://localhost:3000. Le email non partono davvero: i codici di accesso si leggono su http://localhost:54324.

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm run lint` e `npm run typecheck` | Controllano il codice |
| `npm test` | Test del codice |
| `npm run test:db` | Test del database e dei permessi |
| `npm run test:e2e` | Percorsi completi nel browser, dopo `npm run build` |
| `npm run tokens` | Aggiorna colori e misure da `design/tokens.json` |
| `npm run icons` | Rifà le icone dell'app dal cornetto in `src/components/illustrations/` |
| `npm run db:types` | Aggiorna i tipi dopo una migrazione |

## Metterla online

Le uniche variabili sono quelle di `.env.example`. L'app gira su Vercel oppure come immagine Docker:

```bash
docker build -t fantamorto .
docker run -p 3000:3000 --env-file .env.produzione fantamorto
```

Dietro un reverse proxy servono HTTPS e l'intestazione `Host` originale.

Nel progetto Supabase online:

- applica le migrazioni di `supabase/migrations`;
- crea nel Vault un segreto casuale di almeno 32 caratteri, di nome `app_secret`, e mettilo uguale in `APP_SECRET`: con questo il database riconosce l'app;
- crea nel Vault anche `app_url`, l'indirizzo pubblico dell'app senza barra finale: ogni ora di giorno il database chiama `/api/lavori/decessi`. Finché manca, il controllo dei decessi non parte;
- per gli avvisi via email metti in `BREVO_API_KEY` una chiave API di Brevo (non quella SMTP) e in `EMAIL_FROM` un mittente già verificato. Ogni 5 minuti, se c'è qualcosa da spedire, il database chiama `/api/lavori/avvisi`. Finché mancano, le email restano spente e il profilo non le nomina;
- in Authentication, imposta l'indirizzo dell'app e aggiungi `https://<indirizzo>/auth/callback` tra quelli permessi;
- per ora si entra solo con Google. Per riaccendere il codice via email metti `EMAIL_SIGN_IN=1` e segui i due punti qui sotto;
- in Authentication > Emails > SMTP Settings collega Brevo (`smtp-relay.brevo.com`, porta 587): nel piano gratuito, senza un SMTP proprio, i modelli delle email non si possono cambiare e i codici arrivano solo a chi fa parte del progetto;
- usa `supabase/templates/codice.html` per le email "Confirm signup" e "Magic link", con codici di 6 cifre validi 600 secondi;
- per entrare con Google, attiva il provider con le credenziali create su Google Cloud.

## Regole per chi scrive codice

Stanno in [AGENTS.md](AGENTS.md), per persone e assistenti AI. I caratteri in `src/app/fonts` hanno licenza SIL Open Font.
