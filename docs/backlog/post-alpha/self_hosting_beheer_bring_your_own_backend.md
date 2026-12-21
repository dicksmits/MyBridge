# Self-Hosting & Beheer (Bring Your Own Backend)

Uitgangspunt voor MyBridge is een **"Bring Your Own Backend"**-model: geen doorlopende hostingkosten, geen SLA-verplichtingen en geen verantwoordelijkheid voor accounts van anderen. Verenigingen of vriendengroepen die zelf tafels of toernooien willen draaien, zetten hun eigen gratis Cloudflare Worker / Durable Object op.

## 1. Waarom een gratis Cloudflare-account genoeg is

Durable Objects (met de SQLite-opslagbackend) zijn beschikbaar op het **Workers Free**-plan. Voor casual play en een clubavond kom je daarmee doorgaans ruimschoots uit, al gelden er harde daglimieten (reset om 00:00 UTC):

* **Workers Free:** 100.000 requests/dag (daarboven faalt de Worker tot de volgende dag).
* **Durable Objects (SQLite op Free):**
  * 13.000 GB-s/dag aan duration
  * 5 miljoen row reads/dag
  * 100.000 row writes/dag
  * 5 GB opslag

> **Let op voor `wrangler.toml`:** zorg dat de Durable Object-klasse op de **SQLite-backend** draait (`new_sqlite_classes`). Op het gratis plan is alleen SQLite beschikbaar; de oudere key-value backend is uitsluitend voor bestaande paid-namespaces.

## 2. Overdragen in één klik: "Deploy to Cloudflare"-knop

Anderen hoeven geen terminal, Node.js of Wrangler te installeren om hun eigen server op te zetten. Cloudflare biedt een officiële **Deploy to Cloudflare**-knop voor in de `README.md` of uitlegpagina:

* De gebruiker klikt op de knop, logt in op zijn eigen gratis Cloudflare-account en kiest een naam voor zijn Worker.
* Cloudflare kloont de openbare GitHub/GitLab-repository (of een subdirectory zoals `MyBridge-tables`), richt de Durable Object-bindings automatisch in en zet de server live.
* Door `ADMIN_KEY` als secret op te nemen (met een `.dev.vars.example` als voorbeeld), krijgt elke club direct zijn eigen afgeschermde server-URL (bijv. `https://mybridge-clubx.<naam>.workers.dev`).

## 3. Universeel "MyBridge Admin"-scherm (zonder centrale backend)

Er is geen centraal admin-platform nodig dat met andermans servers praat. De frontend blijft universeel, statisch en gratis (bijv. via GitHub Pages):

* **Eigen server koppelen:** op een tabblad **Beheer / Eigen server** vult de beheerder eenmalig twee gegevens in (lokaal opgeslagen in `localStorage` van zijn eigen browser):
  1. `Server URL` (de URL van de eigen deployed Worker)
  2. `Admin Key` (de sleutel die tijdens de eigen deploy is ingesteld)
* **Direct tafels & toernooien maken:** vanuit dat scherm roept de browser rechtstreeks `POST /tables` (en later `POST /tournaments`) op de *eigen* Worker aan. De beheerder krijgt direct de speellinks voor N/O/Z/W/spec (of de TD-link) terug om te kopiëren of als QR-code te delen.
* **Volledig gescheiden:** de `Admin Key` en het verkeer lopen nooit langs servers van MyBridge. Als een gratis daglimiet wordt bereikt, raakt dat alleen die specifieke club.

## 4. Korte checklist voor later

1. **`MyBridge-tables` openbaar op GitHub zetten** met een schone `wrangler.toml` (SQLite-migration) en een `.dev.vars.example` voor `ADMIN_KEY`.
2. **Een "Deploy to Cloudflare"-knop** toevoegen aan de `README.md`.
3. **Een klein admin-schermpje** bouwen in de MyBridge-frontend waar een beheerder zijn eigen `serverUrl` + `adminKey` kan invullen om tafels aan te maken.